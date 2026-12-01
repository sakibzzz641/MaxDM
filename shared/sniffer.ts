import type { ResourceCandidate, Settings } from './types';
import { classifyResource } from './classifier';

export interface Sniffer {
  start(): void;
  stop(): void;
  scanDOM(): ResourceCandidate[];
  handlePerformanceEntry(entry: PerformanceResourceTiming): ResourceCandidate | undefined;
  handleFetchResponse(url: string, headers: Record<string, string>, size?: number): ResourceCandidate | undefined;
}

export function createSniffer(
  tabId: number,
  settings: Settings,
  emit: (c: ResourceCandidate) => void
): Sniffer {
  const originalFetch = window.fetch;
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;
  let isActive = false;
  let mutationObserver: MutationObserver | null = null;
  let scanDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  // All tracked media extensions for DOM scanning
  const MEDIA_EXTENSIONS = [
    // Video
    '.m3u8', '.mpd', '.mp4', '.mkv', '.webm', '.mov', '.avi', '.ts', '.flv', '.f4v', '.mpeg', '.mpg', '.3gp', '.3g2',
    // Audio
    '.mp3', '.m4a', '.aac', '.ogg', '.wav', '.flac', '.opus', '.wma', '.mka',
    // Subtitle
    '.srt', '.vtt', '.ass', '.ssa', '.sub', '.sbv',
    // Document
    '.pdf', '.doc', '.docx', '.txt', '.rtf', '.xls', '.xlsx', '.ppt', '.pptx', '.md', '.csv',
    // Compressed/Archive
    '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.iso', '.tgz',
    // Program/Executable
    '.exe', '.apk', '.msi', '.dmg', '.deb', '.rpm', '.appimage', '.pkg',
    // Torrent
    '.torrent',
  ];

  const isBlocklisted = (url: string): boolean => {
    try {
      const hostname = new URL(url).hostname;
      return settings.blocklist.some(blocked => hostname === blocked || hostname.endsWith('.' + blocked));
    } catch { return false; }
  };

  const isAllowlisted = (url: string): boolean => {
    if (settings.allowlist.length === 0) return true;
    try {
      const hostname = new URL(url).hostname;
      return settings.allowlist.some(allowed => hostname === allowed || hostname.endsWith('.' + allowed));
    } catch { return false; }
  };

  const shouldEmit = (candidate: ResourceCandidate): boolean => {
    if (candidate.url.startsWith('data:') || candidate.url.startsWith('blob:')) return false;

    if (!isAllowlisted(candidate.url) || isBlocklisted(candidate.url)) return false;
    if (candidate.size !== undefined && candidate.size < settings.minSizeBytes) {
      const category = candidate.mime?.split('/')[0] || '';
      if (!['video', 'audio', 'document', 'subtitle', 'compressed'].includes(category)) {
        return false;
      }
    }
    return true;
  };

  const emitIfValid = (candidate: ResourceCandidate) => {
    if (shouldEmit(candidate)) {
      emit(candidate);
    }
  };

  // Resolve relative URLs against current page
  const resolveUrl = (url: string): string => {
    try {
      return new URL(url, window.location.href).toString();
    } catch {
      return url;
    }
  };

  // Debounced DOM scan
  const scheduleScan = () => {
    if (scanDebounceTimer) clearTimeout(scanDebounceTimer);
    scanDebounceTimer = setTimeout(() => {
      const candidates = scanDOM();
      candidates.forEach(emitIfValid);
    }, 300);
  };

  // MutationObserver callback
  const handleMutations = (mutations: MutationRecord[]) => {
    let shouldScan = false;
    for (const mutation of mutations) {
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const el = node as Element;
            // Check if new element or its descendants have relevant attributes
            if (el.matches('a[href], video, audio, source, embed, object, iframe, [data-href], [data-url], [data-src]') ||
                el.querySelector('a[href], video, audio, source, embed, object, iframe, [data-href], [data-url], [data-src]')) {
              shouldScan = true;
              break;
            }
          }
        }
      } else if (mutation.type === 'attributes' &&
                 ['href', 'src', 'data-href', 'data-url', 'data-src'].includes(mutation.attributeName || '')) {
        shouldScan = true;
      }
      if (shouldScan) break;
    }
    if (shouldScan) scheduleScan();
  };

  // Closure methods
  const handlePerformanceEntry = (entry: PerformanceResourceTiming): ResourceCandidate | undefined => {
    if (entry.name.startsWith('data:') || entry.name.startsWith('blob:')) return undefined;

    const candidate: ResourceCandidate = {
      url: entry.name,
      type: entry.initiatorType,
      size: entry.transferSize || entry.encodedBodySize,
      source: 'performance',
      tabId,
      detectedAt: Date.now(),
    };
    return candidate;
  };

  const handleFetchResponse = (url: string, headers: Record<string, string>, size?: number): ResourceCandidate | undefined => {
    if (url.startsWith('data:') || url.startsWith('blob:')) return undefined;

    const candidate: ResourceCandidate = {
      url,
      headers,
      size,
      mime: headers['content-type'] || headers['Content-Type'],
      source: 'fetch',
      tabId,
      detectedAt: Date.now(),
    };
    return candidate;
  };

  const scanDOM = (): ResourceCandidate[] => {
    const candidates: ResourceCandidate[] = [];

    // Video/Audio elements and sources
    document.querySelectorAll('video, audio').forEach(el => {
      el.querySelectorAll('source').forEach(source => {
        const src = source.getAttribute('src');
        if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
          candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
        }
      });
      const src = (el as HTMLVideoElement).src || (el as HTMLAudioElement).src;
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
      }
    });

    // Links with download attribute
    document.querySelectorAll('a[download]').forEach(a => {
      const href = a.getAttribute('href');
      const download = a.getAttribute('download');
      if (href && !href.startsWith('data:') && !href.startsWith('blob:')) {
        candidates.push({ url: resolveUrl(href), filename: download || undefined, source: 'dom', tabId, detectedAt: Date.now() });
      }
    });

    // All <a href> with media extensions (also check visible text for Alist/SPA extensionless routes)
    document.querySelectorAll('a[href]').forEach(a => {
      const href = a.getAttribute('href') || '';
      const visibleText = (a.textContent || '').trim();
      const lowerHref = href.toLowerCase();
      const lowerText = visibleText.toLowerCase();
      const hrefHasExt = MEDIA_EXTENSIONS.some(ext => lowerHref.includes(ext));
      const textHasExt = MEDIA_EXTENSIONS.some(ext => lowerText.endsWith(ext));

      if (href && !href.startsWith('data:') && !href.startsWith('blob:') && !href.startsWith('javascript:') && !href.startsWith('mailto:')) {
        if (hrefHasExt) {
          candidates.push({ url: resolveUrl(href), source: 'dom', tabId, detectedAt: Date.now() });
        } else if (textHasExt && visibleText) {
          // Extensionless SPA/Alist route with visible filename — resolve href and use visible text as filename
          candidates.push({ url: resolveUrl(href), filename: visibleText, source: 'dom', tabId, detectedAt: Date.now() });
        }
      }
    });

    // source elements (outside video/audio)
    document.querySelectorAll('source[src]').forEach(source => {
      const src = source.getAttribute('src');
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
      }
    });

    // embed, object elements
    document.querySelectorAll('embed[src], object[data]').forEach(el => {
      const src = el.getAttribute('src') || el.getAttribute('data');
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
      }
    });

    // iframe sources
    document.querySelectorAll('iframe[src]').forEach(f => {
      const src = f.getAttribute('src');
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
      }
    });

    // data-* attributes (common in SPAs)
    document.querySelectorAll('[data-href], [data-url], [data-src]').forEach(el => {
      const src = el.getAttribute('data-href') || el.getAttribute('data-url') || el.getAttribute('data-src');
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        const lowerSrc = src.toLowerCase();
        if (MEDIA_EXTENSIONS.some(ext => lowerSrc.includes(ext))) {
          candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
        }
      }
    });

    return candidates.filter(c => shouldEmit(c));
  };

  return {
    start() {
      if (isActive) return;
      isActive = true;

      // Initial DOM scan
      scanDOM().forEach(emitIfValid);

      // Setup MutationObserver for SPA/dynamic content
      if (typeof MutationObserver !== 'undefined') {
        mutationObserver = new MutationObserver(handleMutations);
        mutationObserver.observe(document.body || document.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['href', 'src', 'data-href', 'data-url', 'data-src'],
        });
      }

      // Network interception
      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const response = await originalFetch(input, init);
        const url = response.url;
        const headers: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        const contentLength = headers['content-length'];
        const size = contentLength ? parseInt(contentLength, 10) : undefined;

        const candidate = handleFetchResponse(url, headers, size);
        if (candidate) emitIfValid(candidate);

        return response;
      };

      XMLHttpRequest.prototype.open = function(method: string, url: string | URL) {
        (this as any)._maxdm_url = url;
        return originalXHROpen.apply(this, arguments as any);
      };

      XMLHttpRequest.prototype.send = function(body?: Document | BodyInit | null) {
        this.addEventListener('load', () => {
          if (this.status >= 200 && this.status < 300) {
            const url = (this as any)._maxdm_url || this.responseURL;
            const headers: Record<string, string> = {};
            const headerString = this.getAllResponseHeaders();
            headerString.split('\r\n').forEach(line => {
              const [key, ...valueParts] = line.split(':');
              if (key && valueParts.length) {
                headers[key.toLowerCase().trim()] = valueParts.join(':').trim();
              }
            });
            const size = this.response ? (typeof this.response === 'string' ? this.response.length : this.response.byteLength) : undefined;
            const candidate = handleFetchResponse(url, headers, size);
            if (candidate) emitIfValid(candidate);
          }
        });
        return originalXHRSend.apply(this, arguments as any);
      };
    },

    stop() {
      if (!isActive) return;
      isActive = false;

      // Cleanup MutationObserver
      if (mutationObserver) {
        mutationObserver.disconnect();
        mutationObserver = null;
      }
      if (scanDebounceTimer) {
        clearTimeout(scanDebounceTimer);
        scanDebounceTimer = null;
      }

      window.fetch = originalFetch;
      XMLHttpRequest.prototype.open = originalXHROpen;
      XMLHttpRequest.prototype.send = originalXHRSend;
    },

    scanDOM,

    handlePerformanceEntry,
    handleFetchResponse,
  };
}