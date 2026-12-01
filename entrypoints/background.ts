import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { upsertResource } from '../shared/storage';
import { classifyResource } from '../shared/classifier';
import type { ResourceCandidate } from '../shared/types';

// Type declarations for chrome.webRequest API
interface WebRequestDetails {
  requestId: string;
  url: string;
  tabId: number;
  type: string;
  method?: string;
  timeStamp: number;
}

interface WebRequestHeadersDetails extends WebRequestDetails {
  requestHeaders?: { name: string; value: string }[];
  responseHeaders?: { name: string; value: string }[];
}

type WebRequestFilter = { urls: string[] };
type WebRequestExtraInfo = 'requestHeaders' | 'responseHeaders' | 'requestBody' | 'blocking' | 'extraHeaders';

const TRACKED_EXTENSIONS = [
  '.m3u8', '.mpd', '.mp4', '.mkv', '.webm', '.mov', '.avi', '.ts', '.flv', '.f4v',
  '.mp3', '.m4a', '.ogg', '.wav', '.flac', '.aac', '.opus',
  '.srt', '.vtt', '.ass', '.ssa', '.sub', '.sbv',
  '.pdf', '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz',
];

const TRACKED_MIME_PREFIXES = [
  'video/', 'audio/', 'application/vnd.apple.mpegurl', 'application/dash+xml',
  'application/x-subrip', 'text/vtt', 'application/pdf', 'application/zip',
  'application/x-rar-compressed', 'application/x-7z-compressed',
];

function shouldTrackRequest(url: string, mime?: string): boolean {
  if (!url || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('chrome-extension:')) {
    return false;
  }
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;

    const lowerUrl = url.toLowerCase();
    if (TRACKED_EXTENSIONS.some(ext => lowerUrl.includes(ext))) return true;
    if (mime && TRACKED_MIME_PREFIXES.some(prefix => mime.startsWith(prefix))) return true;
    if (/\.(m3u8|mpd|mp4|mkv|webm|mp3|srt|vtt)(\?|$)/i.test(url)) return true;
  } catch {
    return false;
  }
  return false;
}

export default defineBackground(() => {
  // Track pending requests to correlate headers with response
  const pendingRequests = new Map<string, { url: string; tabId: number }>();

  // onBeforeRequest - capture request URL early (no extraInfoSpec needed for non-blocking)
  const webRequest = (browser as any).webRequest;
  if (webRequest) {
    webRequest.onBeforeRequest.addListener(
      (details: WebRequestDetails) => {
        if (details.type === 'main_frame' || details.type === 'sub_frame') {
          return;
        }
        const url = details.url;
        if (shouldTrackRequest(url)) {
          pendingRequests.set(details.requestId, { url, tabId: details.tabId });
        }
      },
      { urls: ['<all_urls>'] } as WebRequestFilter
      // No extraInfoSpec for non-blocking onBeforeRequest in MV3
    );

    // onHeadersReceived - capture response headers + MIME type
    webRequest.onHeadersReceived.addListener(
      (details: WebRequestHeadersDetails) => {
        const pending = pendingRequests.get(details.requestId);
        if (!pending) return;

        const headers: Record<string, string> = {};
        if (details.responseHeaders) {
          for (const h of details.responseHeaders) {
            if (h.name && h.value) {
              headers[h.name.toLowerCase()] = h.value;
            }
          }
        }

        const mime = headers['content-type'];
        const contentLength = headers['content-length'];
        const size = contentLength ? parseInt(contentLength, 10) : undefined;

        // Check if we should track based on MIME or URL
        if (shouldTrackRequest(pending.url, mime)) {
          const candidate: ResourceCandidate = {
            url: pending.url,
            headers,
            size,
            mime,
            source: 'webRequest',
            tabId: pending.tabId,
            detectedAt: Date.now(),
          };

          try {
            const resource = classifyResource(candidate);
            upsertResource(resource);
          } catch (err) {
            console.error('[MaxDM] Failed to process webRequest resource:', err);
          }
        }

        pendingRequests.delete(details.requestId);
      },
      { urls: ['<all_urls>'] } as WebRequestFilter,
      ['responseHeaders'] as WebRequestExtraInfo[]
    );

    // Clean up onCompleted/onErrorOccurred
    webRequest.onCompleted.addListener(
      (details: WebRequestDetails) => {
        pendingRequests.delete(details.requestId);
      },
      { urls: ['<all_urls>'] } as WebRequestFilter
    );

    webRequest.onErrorOccurred.addListener(
      (details: WebRequestDetails) => {
        pendingRequests.delete(details.requestId);
      },
      { urls: ['<all_urls>'] } as WebRequestFilter
    );
  }

  // Handle messages from popup/content scripts. Guard registration and each API call
  // so unavailable APIs or restricted tabs cannot crash the service worker.
  try {
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type === 'sniffer:scan') {
        const tabId = sender.tab?.id ?? message.tabId;
        if (typeof tabId !== 'number') {
          sendResponse({ ok: false, payload: [] });
          return false;
        }

        browser.tabs.sendMessage(tabId, { type: 'sniffer:scan' })
          .then(async (response: any) => {
            const candidates = Array.isArray(response?.payload) ? response.payload : [];
            // Await each upsert to ensure storage persistence before responding
            for (const candidate of candidates) {
              try {
                const resource = classifyResource(candidate);
                await upsertResource({ ...resource, tabId });
              } catch (err) {
                console.error('[MaxDM] Failed to process scan result:', err);
              }
            }
            sendResponse({ ok: true, count: candidates.length });
          })
          .catch(() => {
            // Content script unavailable on restricted pages; this is expected.
            sendResponse({ ok: false, payload: [] });
          });
        return true;
      }

      if (message?.type === 'GET_RESOURCES') {
        const tabId = message.tabId;
        if (typeof tabId !== 'number' || tabId < 0) {
          sendResponse({ ok: false, resources: [] });
          return false;
        }
        // Dynamic import for storage function
        import('../shared/storage').then(({ getResourcesForTab }) => {
          getResourcesForTab(tabId).then(resources => {
            sendResponse({ ok: true, resources });
          }).catch(err => {
            console.error('[MaxDM] Failed to get resources for tab:', err);
            sendResponse({ ok: false, resources: [] });
          });
        }).catch(err => {
          console.error('[MaxDM] Failed to import storage:', err);
          sendResponse({ ok: false, resources: [] });
        });
        return true;
      }

      if (message?.type === 'sniffer:resource' && message.payload) {
        try {
          const candidate = { ...message.payload, tabId: sender.tab?.id ?? message.payload.tabId };
          if (typeof candidate.tabId === 'number' && candidate.tabId >= 0) {
            upsertResource(classifyResource(candidate));
          }
        } catch (err) {
          console.error('[MaxDM] Failed to process detected resource:', err);
        }
        sendResponse({ ok: true });
        return true;
      }

      return false;
    });
  } catch (err) {
    console.error('[MaxDM] Failed to register runtime message listener:', err);
  }

  console.log('[MaxDM] Background service worker started with webRequest sniffing');
});