import { defineContentScript } from 'wxt/utils/define-content-script';
import type { ResourceCandidate } from '../shared/types';
import { createMainWorldResourceMessage } from '../shared/mainWorldBridge';

export default defineContentScript({
  matches: ['<all_urls>'],
  world: 'MAIN',
  runAt: 'document_start',
  main() {
    const MEDIA_EXTENSIONS = [
      '.m3u8', '.mpd', '.mp4', '.mkv', '.webm', '.mov', '.avi', '.ts', '.flv', '.f4v', '.mpeg', '.mpg', '.3gp', '.3g2',
      '.mp3', '.m4a', '.aac', '.ogg', '.wav', '.flac', '.opus', '.wma', '.mka',
      '.srt', '.vtt', '.ass', '.ssa', '.sub', '.sbv',
      '.pdf', '.doc', '.docx', '.txt', '.rtf', '.xls', '.xlsx', '.ppt', '.pptx', '.md', '.csv',
      '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.iso', '.tgz',
      '.exe', '.apk', '.msi', '.dmg', '.deb', '.rpm', '.appimage', '.pkg',
      '.torrent',
    ];

    function hasMediaExtension(value: string): boolean {
      const lower = value.toLowerCase();
      return MEDIA_EXTENSIONS.some(ext => lower.includes(ext));
    }

    function sendResource(candidate: ResourceCandidate) {
      window.postMessage(createMainWorldResourceMessage(candidate), window.location.origin);
    }

    function parseDirFromBody(body: unknown): string | null {
      if (!body) return null;
      try {
        if (typeof body === 'string') {
          const json = JSON.parse(body);
          return typeof json?.path === 'string' ? json.path : null;
        }
        if (body instanceof URLSearchParams) return body.get('path');
        if (body instanceof FormData) {
          const value = body.get('path');
          return typeof value === 'string' ? value : null;
        }
      } catch { /* ignore */ }
      return null;
    }

    function buildAlistDownloadUrl(dir: string, name: string): string {
      const cleanDir = dir.replace(/^\/+|\/+$/g, '');
      const cleanName = name.replace(/^\/+/, '');
      const path = cleanDir ? `/d/${cleanDir}/${cleanName}` : `/d/${cleanName}`;
      return new URL(path, window.location.origin).toString();
    }

    function handleAlistResponse(url: string, json: any, requestDir: string | null) {
      const content = json?.data?.content;
      if (!Array.isArray(content)) return;
      for (const file of content) {
        if (!file || file.is_dir || !file.name) continue;
        const hasKnownExt = hasMediaExtension(String(file.name)) || hasMediaExtension(String(file.path || ''));
        if (!hasKnownExt) continue;
        let absoluteUrl: string | null = null;
        if (typeof file.path === 'string' && file.path) {
          absoluteUrl = new URL(file.path, window.location.origin).toString();
        } else if (requestDir !== null) {
          absoluteUrl = buildAlistDownloadUrl(requestDir, String(file.name));
        }
        if (!absoluteUrl) continue;
        sendResource({
          url: absoluteUrl,
          filename: String(file.name),
          size: typeof file.size === 'number' ? file.size : undefined,
          source: 'alist-api',
          tabId: 0,
          detectedAt: Date.now(),
        });
      }
    }

    const originalFetch = window.fetch;
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const requestUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const requestDir = parseDirFromBody(init?.body);
      const response = await originalFetch(input, init);
      try {
        const url = response.url || requestUrl;
        const contentType = response.headers.get('content-type') || '';
        if (url.includes('/api/fs/list') || url.includes('/api/public/list') || url.includes('/api/v2/files/list')) {
          const cloned = response.clone();
          try {
            handleAlistResponse(url, await cloned.json(), requestDir);
          } catch { /* ignore */ }
        }
        if (hasMediaExtension(url) || contentType.startsWith('video/') || contentType.startsWith('audio/')) {
          const contentLength = response.headers.get('content-length');
          sendResource({
            url,
            mime: contentType || undefined,
            size: contentLength ? parseInt(contentLength, 10) : undefined,
            source: 'fetch',
            tabId: 0,
            detectedAt: Date.now(),
          });
        }
      } catch { /* ignore */ }
      return response;
    };

    if (typeof XMLHttpRequest !== 'undefined') {
      const originalOpen = XMLHttpRequest.prototype.open;
      const originalSend = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function(method: string, url: string | URL) {
        (this as any)._maxdm_url = typeof url === 'string' ? url : url.toString();
        return originalOpen.apply(this, arguments as any);
      };
      XMLHttpRequest.prototype.send = function(body?: Document | BodyInit | null) {
        (this as any)._maxdm_body = body;
        this.addEventListener('load', () => {
          if (this.status < 200 || this.status >= 300) return;
          try {
            const url = (this as any)._maxdm_url || this.responseURL || '';
            const contentType = this.getResponseHeader('content-type') || '';
            if (url.includes('/api/fs/list') || url.includes('/api/public/list') || url.includes('/api/v2/files/list')) {
              try {
                handleAlistResponse(url, JSON.parse(this.responseText), parseDirFromBody((this as any)._maxdm_body));
              } catch { /* ignore */ }
            }
            if (hasMediaExtension(url) || contentType.startsWith('video/') || contentType.startsWith('audio/')) {
              sendResource({
                url,
                mime: contentType || undefined,
                size: this.response ? (typeof this.response === 'string' ? this.response.length : (this.response as ArrayBuffer).byteLength) : undefined,
                source: 'xhr',
                tabId: 0,
                detectedAt: Date.now(),
              });
            }
          } catch { /* ignore */ }
        });
        return originalSend.apply(this, arguments as any);
      };
    }

    let hasSentInitialScan = false;
    function scanDOM() {
      const candidates: ResourceCandidate[] = [];
      document.querySelectorAll('a[href]').forEach(a => {
        const href = a.getAttribute('href') || '';
        const visibleText = (a.textContent || '').trim();
        if (!href || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('#')) return;
        const resolved = new URL(href, window.location.href).toString();
        if (hasMediaExtension(href)) {
          candidates.push({ url: resolved, source: 'dom', tabId: 0, detectedAt: Date.now() });
        } else if (visibleText && hasMediaExtension(visibleText)) {
          candidates.push({ url: resolved, filename: visibleText, source: 'dom', tabId: 0, detectedAt: Date.now() });
        }
      });

      document.querySelectorAll('video, audio, source').forEach(el => {
        const src = el.getAttribute('src') || (el as HTMLMediaElement).src;
        if (src && hasMediaExtension(src)) {
          candidates.push({ url: new URL(src, window.location.href).toString(), source: 'dom', tabId: 0, detectedAt: Date.now() });
        }
      });

      for (const c of candidates) sendResource(c);
    }

    const scheduleScan = () => setTimeout(scanDOM, 100);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', scheduleScan, { once: true });
    } else {
      scheduleScan();
    }

    if (typeof MutationObserver !== 'undefined') {
      const startObserver = () => {
        const observer = new MutationObserver(() => {
          if (!hasSentInitialScan) hasSentInitialScan = true;
          setTimeout(scanDOM, 300);
        });
        observer.observe(document.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['href', 'src', 'data-href', 'data-url', 'data-path', 'data-name', 'data-size'],
        });
      };
      if (document.documentElement) startObserver();
      else document.addEventListener('DOMContentLoaded', startObserver, { once: true });
    }

    console.log('[MaxDM MAIN] Sniffer initialized');
  },
});