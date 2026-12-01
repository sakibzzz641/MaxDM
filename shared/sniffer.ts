import type { ResourceCandidate, Settings } from './types';
import { classifyResource, isManifestUrl } from './classifier';

export interface Sniffer {
  start(): void;
  stop(): void;
  scanDOM(): ResourceCandidate[];
  scanPerformance(): ResourceCandidate[];
  handlePerformanceEntry(entry: PerformanceResourceTiming): ResourceCandidate | undefined;
  handleFetchResponse(url: string, headers: Record<string, string>, size?: number): ResourceCandidate | undefined;
}

export function createSniffer(
  tabId: number,
  settings: Settings,
  emit: (c: ResourceCandidate) => void
): Sniffer {
  let isActive = false;
  let mutationObserver: MutationObserver | null = null;
  let performanceObserver: PerformanceObserver | null = null;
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

  const MIN_SIZE_CATEGORIES = new Set(['video', 'audio', 'compressed']);

  const shouldEmit = (candidate: ResourceCandidate): boolean => {
    if (candidate.url.startsWith('data:') || candidate.url.startsWith('blob:')) return false;
    if (!isAllowlisted(candidate.url) || isBlocklisted(candidate.url)) return false;

    const classified = classifyResource(candidate);
    if (classified.category === 'other' && classified.mime?.split(';', 1)[0].trim().toLowerCase() === 'text/html') {
      return false;
    }

    if (
      candidate.size !== undefined &&
      candidate.size < settings.minSizeBytes &&
      MIN_SIZE_CATEGORIES.has(classified.category) &&
      !isManifestUrl(candidate.url)
    ) {
      return false;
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

  const isTrackedMediaUrl = (url: string): boolean => {
    try {
      const u = new URL(url);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
      const path = u.pathname.toLowerCase();
      return MEDIA_EXTENSIONS.some(ext => path.includes(ext));
    } catch {
      return false;
    }
  };

  const scanPerformance = (): ResourceCandidate[] => {
    if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') return [];
    const entries = performance.getEntriesByType('resource') as Array<PerformanceResourceTiming | { name?: string; initiatorType?: string; transferSize?: number; encodedBodySize?: number }>;
    const candidates: ResourceCandidate[] = [];
    const seen = new Set<string>();
    for (const entry of entries) {
      const name = (entry as any)?.name;
      if (typeof name !== 'string' || !name || seen.has(name)) continue;
      seen.add(name);
      if (name.startsWith('data:') || name.startsWith('blob:')) continue;
      if (!isTrackedMediaUrl(name)) continue;
      const candidate: ResourceCandidate = {
        url: name,
        type: (entry as any).initiatorType,
        size: (entry as any).transferSize || (entry as any).encodedBodySize || undefined,
        source: 'performance',
        tabId,
        detectedAt: Date.now(),
      };
      if (shouldEmit(candidate)) candidates.push(candidate);
    }
    return candidates;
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

      if (!href || href.startsWith('data:') || href.startsWith('blob:') || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('#')) return;
      const resolved = resolveUrl(href);
      if (hrefHasExt) {
        candidates.push({ url: resolved, source: 'dom', tabId, detectedAt: Date.now() });
      } else if (textHasExt && visibleText) {
        // Extensionless SPA/Alist route with visible filename
        candidates.push({ url: resolved, filename: visibleText, source: 'dom', tabId, detectedAt: Date.now() });
      } else {
        // Extensionless direct-download endpoints (no page extension, no trailing slash).
        try {
          const u = new URL(resolved);
          if (u.origin === window.location.origin) {
            const path = u.pathname;
            const last = path.split('/').pop() || '';
            const hasExt = /\.[a-z0-9]{1,8}$/i.test(last);
            const pageLike = /\.(html?|php|asp|aspx|jsp|cgi)$/i.test(last);
            if (!hasExt && !pageLike && !path.endsWith('/') && last.length > 0) {
              candidates.push({ url: resolved, source: 'dom', tabId, detectedAt: Date.now() });
            }
          }
        } catch { /* ignore */ }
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

      // Recover requests made before extension/service worker was ready.
      // PerformanceObserver is buffered; scanPerformance() also provides a direct snapshot on popup scan.
      if (typeof PerformanceObserver !== 'undefined') {
        try {
          const perfObserver = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const name = (entry as any)?.name;
              if (typeof name !== 'string' || !isTrackedMediaUrl(name)) continue;
              const candidate: ResourceCandidate = {
                url: name,
                type: (entry as any).initiatorType,
                size: (entry as any).transferSize || (entry as any).encodedBodySize || undefined,
                source: 'performance',
                tabId,
                detectedAt: Date.now(),
              };
              emitIfValid(candidate);
            }
          });
          perfObserver.observe({ type: 'resource', buffered: true } as any);
          performanceObserver = perfObserver;
        } catch { /* ignore */ }
      }
      scanPerformance().forEach(emitIfValid);
    },

    stop() {
      if (!isActive) return;
      isActive = false;

      // Cleanup observers
      if (mutationObserver) {
        mutationObserver.disconnect();
        mutationObserver = null;
      }
      if (performanceObserver) {
        try { performanceObserver.disconnect(); } catch { /* ignore */ }
        performanceObserver = null;
      }
      if (scanDebounceTimer) {
        clearTimeout(scanDebounceTimer);
        scanDebounceTimer = null;
      }
    },

    scanDOM,
    scanPerformance,
    handlePerformanceEntry,
    handleFetchResponse,
  };
}