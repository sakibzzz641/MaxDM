import { defineContentScript } from 'wxt/utils/define-content-script';
import type { ResourceCandidate } from '../shared/types';

// MAIN-world content script: runs in the page context, can intercept fetch/XHR and access page variables
export default defineContentScript({
  matches: ['<all_urls>'],
  world: 'MAIN',
  runAt: 'document_start',
  main() {

interface AlistFile {
  name: string;
  path: string;
  size: number;
  is_dir: boolean;
  modified: string;
  sign?: string;
  thumb?: string;
}

interface AlistResponse {
  code: number;
  message: string;
  data: {
    content: AlistFile[];
    total: number;
    readme: string;
    write: boolean;
    provider: string;
    enable_sign: boolean;
  };
}

// Track if we've already hooked fetch/XHR
let isHooked = false;
let hasSentInitialScan = false;

// Known media extensions for classification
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

function hasMediaExtension(url: string): boolean {
  const lowerUrl = url.toLowerCase();
  return MEDIA_EXTENSIONS.some(ext => lowerUrl.includes(ext));
}

function classifyByExtension(url: string): string {
  const ext = new URL(url).pathname.split('.').pop()?.toLowerCase() || '';
  const videoExts = ['m3u8', 'mpd', 'mp4', 'mkv', 'webm', 'mov', 'avi', 'ts', 'flv', 'f4v', 'mpeg', 'mpg', '3gp', '3g2'];
  const audioExts = ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'flac', 'opus', 'wma', 'mka'];
  const subtitleExts = ['srt', 'vtt', 'ass', 'ssa', 'sub', 'sbv'];
  const documentExts = ['pdf', 'doc', 'docx', 'txt', 'rtf', 'xls', 'xlsx', 'ppt', 'pptx', 'md', 'csv'];
  const compressedExts = ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso', 'tgz'];
  const programExts = ['exe', 'apk', 'msi', 'dmg', 'deb', 'rpm', 'appimage', 'pkg'];
  const torrentExts = ['torrent'];

  if (videoExts.includes(ext)) return 'video';
  if (audioExts.includes(ext)) return 'audio';
  if (subtitleExts.includes(ext)) return 'subtitle';
  if (documentExts.includes(ext)) return 'document';
  if (compressedExts.includes(ext)) return 'compressed';
  if (programExts.includes(ext)) return 'program';
  if (torrentExts.includes(ext)) return 'torrent';
  return 'other';
}

function sendResource(candidate: ResourceCandidate) {
  chrome.runtime.sendMessage({ type: 'sniffer:resource', payload: candidate });
}

// Hook fetch in MAIN world
function hookFetch() {
  if (isHooked) return;
  isHooked = true;

  const originalFetch = window.fetch;
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await originalFetch(input, init);

    try {
      const url = response.url;
      const contentType = response.headers.get('content-type') || '';

      // Check for Alist API responses
      if (url.includes('/api/fs/list') || url.includes('/api/public/list') || url.includes('/api/v2/files/list')) {
        const clonedResponse = response.clone();
        try {
          const json: any = await clonedResponse.json();
          if (json?.data?.content && Array.isArray(json.data.content)) {
            for (const file of json.data.content) {
              if (!file.is_dir && file.path && hasMediaExtension(file.path)) {
                const absoluteUrl = new URL(file.path, window.location.href).toString();
                sendResource({
                  url: absoluteUrl,
                  filename: file.name,
                  size: file.size,
                  source: 'alist-api',
                  tabId: 0, // will be set by background
                  detectedAt: Date.now(),
                });
              }
            }
          }
        } catch { /* ignore JSON parse errors */ }
      }

      // Check for direct media file responses
      if (hasMediaExtension(url) || contentType.startsWith('video/') || contentType.startsWith('audio/') || contentType.startsWith('application/')) {
        sendResource({
          url,
          mime: contentType,
          size: response.headers.get('content-length') ? parseInt(response.headers.get('content-length') || '0') : undefined,
          source: 'fetch',
          tabId: 0,
          detectedAt: Date.now(),
        });
      }
    } catch { /* ignore */ }

    return response;
  };
}

// Hook XHR in MAIN world
function hookXHR() {
  if (typeof XMLHttpRequest === 'undefined') return;

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function(method: string, url: string | URL) {
    (this as any)._maxdm_url = url;
    return originalOpen.apply(this, arguments as any);
  };

  XMLHttpRequest.prototype.send = function(body?: Document | BodyInit | null) {
    this.addEventListener('load', () => {
      if (this.status >= 200 && this.status < 300) {
        try {
          const url = (this as any)._maxdm_url || this.responseURL;
          const contentType = this.getResponseHeader('content-type') || '';

          // Check for Alist API responses
          if (url && (url.includes('/api/fs/list') || url.includes('/api/public/list') || url.includes('/api/v2/files/list'))) {
            try {
              const json = JSON.parse(this.responseText);
              if (json?.data?.content && Array.isArray(json.data.content)) {
                for (const file of json.data.content) {
                  if (!file.is_dir && file.path && hasMediaExtension(file.path)) {
                    const absoluteUrl = new URL(file.path, window.location.href).toString();
                    sendResource({
                      url: absoluteUrl,
                      filename: file.name,
                      size: file.size,
                      source: 'alist-api',
                      tabId: 0,
                      detectedAt: Date.now(),
                    });
                  }
                }
              }
            } catch { /* ignore */ }
          }

          // Check for direct media file responses
          if (hasMediaExtension(url) || contentType.startsWith('video/') || contentType.startsWith('audio/') || contentType.startsWith('application/')) {
            sendResource({
              url,
              mime: contentType,
              size: this.response ? (typeof this.response === 'string' ? this.response.length : this.response.byteLength) : undefined,
              source: 'xhr',
              tabId: 0,
              detectedAt: Date.now(),
            });
          }
        } catch { /* ignore */ }
      }
    });
    return originalSend.apply(this, arguments as any);
  };
}

// Scan DOM for clickable elements (Alist tables, etc.)
function scanDOM() {
  const candidates: ResourceCandidate[] = [];

  // Scan for links with media extensions
  document.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href') || '';
    const visibleText = (a.textContent || '').trim();
    if (href && hasMediaExtension(href)) {
      candidates.push({ url: new URL(href, window.location.href).toString(), source: 'dom', tabId: 0, detectedAt: Date.now() });
    } else if (visibleText && hasMediaExtension(visibleText)) {
      // Extensionless href but visible filename has extension
      candidates.push({ url: new URL(href, window.location.href).toString(), filename: visibleText, source: 'dom', tabId: 0, detectedAt: Date.now() });
    }
  });

  // Scan for Alist table rows with data attributes
  document.querySelectorAll('tr[data-path], tr[data-url], tr[data-name], a[data-url], [data-path]').forEach(el => {
    const path = el.getAttribute('data-path') || el.getAttribute('data-url') || el.getAttribute('href');
    const name = el.getAttribute('data-name') || el.textContent?.trim();
    const size = el.getAttribute('data-size') ? parseInt(el.getAttribute('data-size') || '0') : undefined;
    const isDir = el.getAttribute('data-is-dir') === 'true';

    if (path && !isDir && hasMediaExtension(path)) {
      candidates.push({
        url: new URL(path, window.location.href).toString(),
        filename: name || undefined,
        size,
        source: 'dom',
        tabId: 0,
        detectedAt: Date.now(),
      });
    } else if (name && hasMediaExtension(name)) {
      // Fallback: use visible name as filename, resolve path from href
      const href = el.getAttribute('href') || el.getAttribute('data-href');
      if (href) {
        candidates.push({
          url: new URL(href, window.location.href).toString(),
          filename: name,
          source: 'dom',
          tabId: 0,
          detectedAt: Date.now(),
        });
      }
    }
  });

  // Scan video/audio/source elements
  document.querySelectorAll('video, audio, source').forEach(el => {
    const src = el.getAttribute('src') || (el as HTMLVideoElement).src || (el as HTMLAudioElement).src;
    if (src && hasMediaExtension(src)) {
      candidates.push({ url: new URL(src, window.location.href).toString(), source: 'dom', tabId: 0, detectedAt: Date.now() });
    }
  });

  // Send all candidates
  for (const candidate of candidates) {
    sendResource(candidate);
  }
}

// Initialize hooks on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    hookFetch();
    hookXHR();
    // Initial DOM scan
    setTimeout(scanDOM, 100);
  });
} else {
  hookFetch();
  hookXHR();
  setTimeout(scanDOM, 100);
}

// Also rescan on mutations (SPA navigation) - only in browser environment
if (typeof MutationObserver !== 'undefined') {
  const observer = new MutationObserver(() => {
    if (!hasSentInitialScan) {
      hasSentInitialScan = true;
      setTimeout(scanDOM, 300);
    } else {
      setTimeout(scanDOM, 300);
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['href', 'src', 'data-href', 'data-url', 'data-path', 'data-name', 'data-size'],
  });
}

// Listen for scan requests from background
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'sniffer:scan') {
    scanDOM();
    sendResponse({ ok: true });
    return true;
  }
  return false;
});

console.log('[MaxDM MAIN] Sniffer initialized');
  },
});