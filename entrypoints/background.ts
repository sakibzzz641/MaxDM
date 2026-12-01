import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { upsertResource, reclassifyResourcesForTab, getSettings, waitForTabQueue } from '../shared/storage';
import { classifyResource, parseContentDisposition } from '../shared/classifier';
import { DEFAULT_SETTINGS } from '../shared/constants';
import type { ResourceCandidate } from '../shared/types';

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

const TRACKED_EXTENSIONS = new Set([
  'm3u8', 'mpd', 'mp4', 'mkv', 'webm', 'mov', 'avi', 'ts', 'flv', 'f4v', 'mpeg', 'mpg', '3gp', '3g2',
  'mp3', 'm4a', 'aac', 'ogg', 'wav', 'flac', 'opus', 'wma', 'mka',
  'srt', 'vtt', 'ass', 'ssa', 'sub', 'sbv',
  'pdf', 'doc', 'docx', 'txt', 'rtf', 'xls', 'xlsx', 'ppt', 'pptx', 'md', 'csv',
  'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso', 'tgz',
  'exe', 'apk', 'msi', 'dmg', 'deb', 'rpm', 'appimage', 'pkg',
  'torrent',
]);

const TRACKED_MIME_PREFIXES = [
  'video/', 'audio/',
];

const TRACKED_MIME_EXACT = new Set([
  'application/vnd.apple.mpegurl',
  'application/x-mpegurl',
  'application/dash+xml',
  'application/x-subrip',
  'text/vtt',
  'application/pdf',
  'text/plain',
  'application/rtf',
  'application/zip',
  'application/x-rar-compressed',
  'application/x-7z-compressed',
  'application/gzip',
  'application/x-tar',
  'application/x-bzip2',
  'application/x-xz',
  'application/x-bittorrent',
  'application/vnd.android.package-archive',
  'application/x-msdownload',
  'application/x-executable',
]);

const MIN_SIZE_CATEGORIES = new Set(['video', 'audio', 'compressed']);

function getPathname(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

function getExtension(value: string | undefined): string {
  if (!value) return '';
  const clean = value.split(/[?#]/, 1)[0];
  const last = clean.split('/').pop() || clean;
  const dot = last.lastIndexOf('.');
  if (dot <= 0 || dot === last.length - 1) return '';
  return last.slice(dot + 1).toLowerCase();
}

function normalizeMime(mime: string | undefined): string | undefined {
  if (!mime) return undefined;
  const normalized = mime.split(';', 1)[0].trim().toLowerCase();
  return normalized || undefined;
}

function hasTrackedExtension(url: string, headers: Record<string, string>): boolean {
  const pathnameExt = getExtension(getPathname(url));
  if (pathnameExt && TRACKED_EXTENSIONS.has(pathnameExt)) return true;
  const cd = parseContentDisposition(headers['content-disposition']);
  const cdExt = getExtension(cd);
  return !!cdExt && TRACKED_EXTENSIONS.has(cdExt);
}

function hasTrackedMime(mime: string | undefined): boolean {
  const normalized = normalizeMime(mime);
  if (!normalized) return false;
  if (TRACKED_MIME_PREFIXES.some(prefix => normalized.startsWith(prefix))) return true;
  return TRACKED_MIME_EXACT.has(normalized);
}

function isIgnorableUrl(url: string): boolean {
  if (!url) return true;
  return url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('chrome-extension:') || url.startsWith('chrome:') || url.startsWith('edge:') || url.startsWith('about:') || url.startsWith('moz-extension:');
}

function shouldConsiderResponse(url: string, headers: Record<string, string>): boolean {
  if (isIgnorableUrl(url)) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  } catch {
    return false;
  }
  const mime = normalizeMime(headers['content-type']);
  return hasTrackedExtension(url, headers) || hasTrackedMime(mime);
}

async function getMinSizeBytes(): Promise<number> {
  try {
    const settings = await getSettings();
    return typeof settings.minSizeBytes === 'number' ? settings.minSizeBytes : DEFAULT_SETTINGS.minSizeBytes;
  } catch {
    return DEFAULT_SETTINGS.minSizeBytes;
  }
}

function shouldKeepByMinSize(category: string, size: number | undefined, minSizeBytes: number, source?: string): boolean {
  if (!MIN_SIZE_CATEGORIES.has(category)) return true;
  if (source === 'alist-api' || source === 'dom' || source === 'crawl') return true;
  if (typeof size !== 'number' || !Number.isFinite(size)) return true;
  return size >= minSizeBytes;
}

function isNonDownloadableNoise(category: string, mime: string | undefined): boolean {
  const normalized = normalizeMime(mime);
  if (category === 'other' && normalized === 'text/html') return true;
  return false;
}

async function injectContentScript(tabId: number): Promise<void> {
  const scripting = (browser as any).scripting;
  if (!scripting?.executeScript) return;
  await scripting.executeScript({
    target: { tabId, allFrames: true },
    files: ['/content-scripts/content.js'],
  });
}

export default defineBackground(() => {
  const webRequest = (browser as any).webRequest;
  const pendingRequests = new Set<string>();
  if (webRequest) {
    webRequest.onBeforeRequest.addListener(
      (details: WebRequestDetails) => {
        if (details.type === 'main_frame' || details.type === 'sub_frame') return;
        if (isIgnorableUrl(details.url)) return;
        pendingRequests.add(details.requestId);
      },
      { urls: ['<all_urls>'] } as WebRequestFilter
    );

    webRequest.onHeadersReceived.addListener(
      (details: WebRequestHeadersDetails) => {
        const wasPending = pendingRequests.delete(details.requestId);
        if (details.type === 'main_frame' || details.type === 'sub_frame') return;
        if (typeof details.tabId !== 'number' || details.tabId < 0) return;

        const headers: Record<string, string> = {};
        if (details.responseHeaders) {
          for (const h of details.responseHeaders) {
            if (h.name && h.value) headers[h.name.toLowerCase()] = h.value;
          }
        }

        const considered = shouldConsiderResponse(details.url, headers);
        if (!wasPending && !considered) return;

        void (async () => {
          try {
            const mime = normalizeMime(headers['content-type']);
            const contentLength = headers['content-length'];
            const size = contentLength ? parseInt(contentLength, 10) : undefined;
            const candidate: ResourceCandidate = {
              url: details.url,
              headers,
              size,
              mime,
              source: 'webRequest',
              tabId: details.tabId,
              detectedAt: Date.now(),
            };
            const resource = classifyResource(candidate);
            if (isNonDownloadableNoise(resource.category, resource.mime)) return;
            const tracked = hasTrackedExtension(details.url, headers) || hasTrackedMime(mime) || resource.category !== 'other';
            if (!tracked) return;
            const minSizeBytes = await getMinSizeBytes();
            if (!shouldKeepByMinSize(resource.category, resource.size, minSizeBytes, candidate.source)) return;
            await upsertResource(resource);
          } catch (err) {
            console.error('[MaxDM] Failed to process webRequest resource:', err);
          }
        })();
      },
      { urls: ['<all_urls>'] } as WebRequestFilter,
      ['responseHeaders'] as WebRequestExtraInfo[]
    );

    webRequest.onCompleted.addListener(
      (details: WebRequestDetails) => { pendingRequests.delete(details.requestId); },
      { urls: ['<all_urls>'] } as WebRequestFilter
    );
    webRequest.onErrorOccurred.addListener(
      (details: WebRequestDetails) => { pendingRequests.delete(details.requestId); },
      { urls: ['<all_urls>'] } as WebRequestFilter
    );
  }

  try {
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type === 'sniffer:scan') {
        const tabId = typeof message.tabId === 'number' ? message.tabId : sender.tab?.id;
        if (typeof tabId !== 'number') {
          sendResponse({ ok: false, payload: [] });
          return false;
        }

        void (async () => {
          try {
            let response: any;
            try {
              response = await browser.tabs.sendMessage(tabId, { type: 'sniffer:scan' });
            } catch {
              try {
                await injectContentScript(tabId);
                response = await browser.tabs.sendMessage(tabId, { type: 'sniffer:scan' });
              } catch (err) {
                console.warn('[MaxDM] Content script unavailable for scan:', err);
                sendResponse({ ok: false, payload: [] });
                return;
              }
            }

            const candidates = Array.isArray(response?.payload) ? response.payload : [];
            const minSizeBytes = await getMinSizeBytes();
            for (const candidate of candidates) {
              try {
                const resource = classifyResource({ ...candidate, tabId });
                if (isNonDownloadableNoise(resource.category, resource.mime)) continue;
                if (!shouldKeepByMinSize(resource.category, resource.size, minSizeBytes, resource.source)) continue;
                await upsertResource(resource);
              } catch (err) {
                console.error('[MaxDM] Failed to process scan result:', err);
              }
            }
            sendResponse({ ok: true, count: candidates.length });
          } catch (err) {
            console.error('[MaxDM] Scan failed:', err);
            sendResponse({ ok: false, payload: [] });
          }
        })();
        return true;
      }

      if (message?.type === 'GET_RESOURCES') {
        const tabId = message.tabId;
        if (typeof tabId !== 'number' || tabId < 0) {
          sendResponse({ ok: false, resources: [] });
          return false;
        }
        void (async () => {
          try {
            await waitForTabQueue(tabId);
            const resources = await reclassifyResourcesForTab(tabId);
            sendResponse({ ok: true, resources });
          } catch (err) {
            console.error('[MaxDM] Failed to get/reclassify resources for tab:', err);
            sendResponse({ ok: false, resources: [] });
          }
        })();
        return true;
      }

      if (message?.type === 'sniffer:resource' && message.payload) {
        void (async () => {
          try {
            const candidate = { ...message.payload, tabId: sender.tab?.id ?? message.payload.tabId };
            if (typeof candidate.tabId !== 'number' || candidate.tabId < 0) return;
            const resource = classifyResource(candidate);
            const minSizeBytes = await getMinSizeBytes();
            if (isNonDownloadableNoise(resource.category, resource.mime)) return;
            if (!shouldKeepByMinSize(resource.category, resource.size, minSizeBytes, candidate.source)) return;
            await upsertResource(resource);
          } catch (err) {
            console.error('[MaxDM] Failed to process detected resource:', err);
          }
        })();
        sendResponse({ ok: true });
        return true;
      }

      return false;
    });
  } catch (err) {
    console.error('[MaxDM] Failed to register runtime message listener:', err);
  }

  console.log('[MaxDM] Background service worker started');
});