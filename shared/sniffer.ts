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

  return {
    start() {
      if (isActive) return;
      isActive = true;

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
      window.fetch = originalFetch;
      XMLHttpRequest.prototype.open = originalXHROpen;
      XMLHttpRequest.prototype.send = originalXHRSend;
    },

    scanDOM(): ResourceCandidate[] {
      const candidates: ResourceCandidate[] = [];

      document.querySelectorAll('video, audio').forEach(el => {
        el.querySelectorAll('source').forEach(source => {
          const src = source.getAttribute('src');
          if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
            candidates.push({ url: src, source: 'dom', tabId, detectedAt: Date.now() });
          }
        });
        const src = (el as HTMLVideoElement).src || (el as HTMLAudioElement).src;
        if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
          candidates.push({ url: src, source: 'dom', tabId, detectedAt: Date.now() });
        }
      });

      document.querySelectorAll('a[download]').forEach(a => {
        const href = a.getAttribute('href');
        const download = a.getAttribute('download');
        if (href && !href.startsWith('data:') && !href.startsWith('blob:')) {
          candidates.push({ url: href, filename: download || undefined, source: 'dom', tabId, detectedAt: Date.now() });
        }
      });

      const mediaExtensions = ['.mp4', '.mkv', '.webm', '.mov', '.avi', '.ts', '.m3u8', '.mpd', '.mp3', '.m4a', '.ogg', '.wav', '.flac', '.pdf', '.zip', '.rar', '.7z'];
      document.querySelectorAll('a[href]').forEach(a => {
        const href = a.getAttribute('href') || '';
        if (href && !href.startsWith('data:') && !href.startsWith('blob:') && mediaExtensions.some(ext => href.toLowerCase().includes(ext))) {
          candidates.push({ url: href, source: 'dom', tabId, detectedAt: Date.now() });
        }
      });

      document.querySelectorAll('iframe[src]').forEach(f => {
        const src = f.getAttribute('src');
        if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
          candidates.push({ url: src, source: 'dom', tabId, detectedAt: Date.now() });
        }
      });

      return candidates.filter(c => shouldEmit(c));
    },

    handlePerformanceEntry,
    handleFetchResponse,
  };
}