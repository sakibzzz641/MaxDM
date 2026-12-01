import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { upsertResource, reclassifyResourcesForTab, getSettings, waitForTabQueue } from '../shared/storage';
import { classifyResource, parseContentDisposition } from '../shared/classifier';
import { isHttpUrl } from '../shared/utils';
import { parsePlaylist } from '../shared/hls';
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

const MIN_SIZE_CATEGORIES = new Set(['video', 'audio', 'compressed', 'image']);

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

function shouldKeepByMinSize(category: string, size: number | undefined, minSizeBytes: number, source?: string, url?: string): boolean {
  if (!MIN_SIZE_CATEGORIES.has(category)) return true;
  if (source === 'alist-api' || source === 'dom' || source === 'crawl') return true;
  if (url && /\.(m3u8|mpd)(?:[?#]|$)/i.test(url)) return true;
  if (url && /favicon/i.test(url)) return false;
  if (typeof size !== 'number' || !Number.isFinite(size)) {
    if (category === 'image' && source === 'webRequest') return false;
    return true;
  }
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

const pendingBuilds = new Map<number, Promise<void>>();

export default defineBackground(() => {
  const webRequest = (browser as any).webRequest;
  if (webRequest) {
    webRequest.onHeadersReceived.addListener(
      (details: WebRequestHeadersDetails) => {
        const headers: Record<string, string> = {};
        if (details.responseHeaders) {
          for (const h of details.responseHeaders) {
            if (h.name && h.value) headers[h.name.toLowerCase()] = h.value;
          }
        }

        if (details.type === 'main_frame' || details.type === 'sub_frame') {
          // Record click-triggered downloads (CD attachment or octet-stream).
          const cd = headers['content-disposition'] || '';
          const isAttachment = /attachment/i.test(cd);
          const mime = normalizeMime(headers['content-type']);
          if (!isAttachment && mime !== 'application/octet-stream') return;
          if (typeof details.tabId !== 'number' || details.tabId < 0) return;
          const resource: any = {
            id: 'dl:' + details.url,
            url: details.url,
            filename: (cd.match(/filename="?([^";]+)"?/i)?.[1]) || details.url.split('/').pop()?.split('?')[0] || 'download',
            category: 'other',
            mime,
            headers,
            source: 'webRequest',
            tabId: details.tabId,
            dedupeKey: 'dl:' + details.url,
            detectedAt: Date.now(),
          };
          const classified = classifyResource({ url: details.url, headers, mime, source: 'webRequest', tabId: details.tabId, detectedAt: Date.now() });
          resource.category = classified.category === 'other' ? 'program' : classified.category;
          void upsertResource(resource);
          return;
        }
        if (typeof details.tabId !== 'number' || details.tabId < 0) return;

        const considered = shouldConsiderResponse(details.url, headers);
        if (!considered) return;

        void (async () => {
          try {
            // Hide raw .ts/.m4s segment requests.
            if (/\.(ts|m4s)(?:[?#]|$)/i.test(details.url)) return;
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
            // webRequest hits classified 'other' are kept only for octet-stream or attachment CD.
            if (resource.category === 'other') {
              const cd = headers['content-disposition'] || '';
              const isAttachment = /attachment/i.test(cd);
              if (mime !== 'application/octet-stream' && !isAttachment) return;
            }
            const tracked = hasTrackedExtension(details.url, headers) || hasTrackedMime(mime) || resource.category !== 'other';
            if (!tracked) return;
            const minSizeBytes = await getMinSizeBytes();
            if (!shouldKeepByMinSize(resource.category, resource.size, minSizeBytes, candidate.source, resource.url)) return;
            await upsertResource(resource);

          } catch (err) {
            console.error('[MaxDM] Failed to process webRequest resource:', err);
          }
        })();
      },
      { urls: ['<all_urls>'] } as WebRequestFilter,
      ['responseHeaders'] as WebRequestExtraInfo[]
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
            const candidates: any[] = [];
            try {
              const response: any = await browser.tabs.sendMessage(tabId, { type: 'sniffer:scan' });
              if (Array.isArray(response?.payload)) candidates.push(...response.payload);
            } catch {
              try {
                await injectContentScript(tabId);
                const response: any = await browser.tabs.sendMessage(tabId, { type: 'sniffer:scan' });
                if (Array.isArray(response?.payload)) candidates.push(...response.payload);
              } catch (err) {
                console.warn('[MaxDM] Content script unavailable for scan:', err);
              }
            }

            // Startup-race recovery: read performance entries directly from page.
            let perfCount = 0;
            try {
              const scripting = (browser as any).scripting;
              if (scripting?.executeScript) {
                const results = await scripting.executeScript({
                  target: { tabId, allFrames: true },
                  func: () => {
                    const exts = ['.m3u8','.mpd','.mp4','.mkv','.webm','.mov','.avi','.ts','.flv','.f4v','.mpeg','.mpg','.3gp','.3g2','.mp3','.m4a','.aac','.ogg','.wav','.flac','.opus','.wma','.mka','.srt','.vtt','.ass','.ssa','.sub','.sbv','.pdf','.doc','.docx','.txt','.rtf','.xls','.xlsx','.ppt','.pptx','.md','.csv','.zip','.rar','.7z','.tar','.gz','.bz2','.xz','.iso','.tgz','.exe','.apk','.msi','.dmg','.deb','.rpm','.appimage','.pkg','.torrent'];
                    const out: Array<{ url: string; type?: string; size?: number; source: string; detectedAt: number }> = [];
                    const seen = new Set<string>();
                    const entries = (globalThis.performance?.getEntriesByType?.('resource') || []) as any[];
                    for (const e of entries) {
                      const name = e?.name;
                      if (typeof name !== 'string' || !name || seen.has(name)) continue;
                      seen.add(name);
                      if (name.startsWith('data:') || name.startsWith('blob:')) continue;
                      let p = '';
                      try { p = new URL(name).pathname.toLowerCase(); } catch { continue; }
                      if (!exts.some(ext => p.includes(ext))) continue;
                      out.push({ url: name, type: e.initiatorType, size: e.transferSize || e.encodedBodySize || undefined, source: 'performance', detectedAt: Date.now() });
                    }
                    return out;
                  },
                });
                for (const r of Array.isArray(results) ? results : []) {
                  if (Array.isArray(r?.result)) { perfCount += r.result.length; candidates.push(...r.result); }
                }
              }
            } catch (err) {
              console.warn('[MaxDM] Performance scan fallback failed:', err);
            }
            const minSizeBytes = await getMinSizeBytes();
            for (const candidate of candidates) {
              try {
                const resource = classifyResource({ ...candidate, tabId });
                if (isNonDownloadableNoise(resource.category, resource.mime)) continue;
                if (!shouldKeepByMinSize(resource.category, resource.size, minSizeBytes, resource.source, resource.url)) continue;
                await upsertResource(resource);
              } catch (err) {
                console.error('[MaxDM] Failed to process scan result:', err);
              }
            }
            const manifestUrls = [...new Set(candidates.map((c) => c.url).filter((u) => /\.(m3u8|mpd)(?:[?#]|$)/i.test(u)))];
            for (const murl of manifestUrls) {
              try {
                const origin = (function () { try { return new URL(murl).origin; } catch { return ''; } })();
                const fetchOpts: any = { headers: {} };
                if (origin) fetchOpts.headers['Origin'] = origin;
                const res = await fetch(murl, fetchOpts);
                const text = await res.text();
                const pl = parsePlaylist(text, murl);
                if (pl.type === 'master') {
                  const variants = [];
                  let totalDur = 0;
                  let isLive = false;
                  let protectedStream = false;
                  for (const v of pl.data.variants) {
                    let dur = 0;
                    try {
                      const vr = await fetch(v.uri, fetchOpts);
                      const vtext = await vr.text();
                      const vpl = parsePlaylist(vtext, v.uri);
                      if (vpl.type === 'media') {
                        dur = vpl.data.totalDuration;
                        if (vpl.data.isLive) isLive = true;
                        for (const seg of vpl.data.segments) {
                          if (seg.key && seg.key.method && seg.key.method !== 'AES-128' && seg.key.method !== 'NONE') protectedStream = true;
                        }
                      }
                    } catch { }
                    variants.push({ resolution: v.resolution, bandwidth: v.bandwidth, estimatedSize: dur > 0 ? Math.round((v.bandwidth * dur) / 8) : undefined, playlistUrl: v.uri });
                    if (dur > totalDur) totalDur = dur;
                  }
                  const streamResource = {
                    id: 'stream:' + murl,
                    url: murl,
                    filename: (murl.split('/').pop() || 'stream').split('?')[0],
                    category: 'video' as any,
                    mime: 'application/vnd.apple.mpegurl',
                    size: undefined,
                    duration: totalDur || undefined,
                    isLive,
                    protected: protectedStream,
                    variants,
                    source: 'webRequest' as any,
                    tabId,
                    dedupeKey: 'stream:' + murl,
                    detectedAt: Date.now(),
                  };
                  await upsertResource(streamResource);
                }
              } catch (err) {
                console.error('[MaxDM] Failed to build stream:', err);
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

      if (message?.type === 'START_STREAM_DOWNLOAD') {
        (async () => {
          try {
            const offscreen = (globalThis as any).chrome.offscreen;
            if (offscreen) {
              const exists = await offscreen.hasDocument?.();
              if (!exists) await offscreen.createDocument({ url: 'stream-engine.html', reasons: ['WORKERS'], justification: 'stream download host' });
            }
            // Build segment list from stored resource.
            const tabId = message.tabId;
            // Find resource across tabs if needed; use message.streamId.
            const jobs: any[] = [];
            // We'll just forward; offscreen fetches master itself. Pass streamId + variantId + a fetch URL by looking up storage.
            let playlistUrl = message.streamId;
            // Try to find the stream resource in all tabs.
            setTimeout(() => { (globalThis as any).chrome.runtime.sendMessage(message).catch(() => {}); }, 500);
          } catch { /* ignore */ }
        })();
        sendResponse({ ok: true, queued: true });
        return false;
      }

      if (message?.type === 'ENSURE_OFFSCREEN') {
        (async () => {
          try {
            const offscreen = ((globalThis as any).chrome as any).offscreen;
            if (offscreen) {
              const exists = await offscreen.hasDocument?.();
              if (!exists) {
                await offscreen.createDocument({ url: 'stream-engine.html', reasons: ['WORKERS'], justification: 'stream download host' });
              }
            }
            sendResponse({ ok: true });
          } catch (err) {
            sendResponse({ ok: false, error: String(err) });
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
            if (typeof candidate.url !== 'string' || !isHttpUrl(candidate.url)) return;
            const resource = classifyResource(candidate);
            const minSizeBytes = await getMinSizeBytes();
            if (isNonDownloadableNoise(resource.category, resource.mime)) return;
            if (!shouldKeepByMinSize(resource.category, resource.size, minSizeBytes, candidate.source, resource.url)) return;
            await upsertResource(resource);
          } catch (err) {
            console.error('[MaxDM] Failed to process detected resource:', err, message?.payload?.url);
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

  // Ensure offscreen host exists for long-running jobs.
  try {
    const offscreen = ((globalThis as any).chrome as any).offscreen;
    if (offscreen) {
      (async () => {
        try {
          const exists = await offscreen.hasDocument?.();
          if (!exists) {
            await offscreen.createDocument({ url: 'stream-engine.html', reasons: ['WORKERS'], justification: 'stream download host' });
          } else {
            console.log('[MaxDM] offscreen exists');
          }
        } catch (e) {
          console.log('[MaxDM] offscreen err', String(e));
        }
      })();
    } else {
      console.log('[MaxDM] offscreen API missing');
    }
  } catch { /* ignore */ }

  // Handle offscreen loaded/ticks.
  try {
    browser.runtime.onMessage.addListener((message: any) => {
      if (message?.type === 'OFFSCREEN_LOADED') {
        console.log('[MaxDM] offscreen loaded');
        return false;
      }
      if (message?.type === 'OFFSCREEN_JOB_START') {
        console.log('[MaxDM] job start', message.streamId);
        return false;
      }
      if (message?.type === 'OFFSCREEN_SEGMENTS') {
        return false;
      }
      if (message?.type === 'JOB_PROGRESS' || message?.type === 'JOB_COMPLETE' || message?.type === 'JOB_FAILED') {
        return false;
      }
      if (message?.type === 'DOWNLOAD_READY') {
        try {
          (globalThis as any).chrome.downloads.download({ url: message.url, filename: 'stream.ts', saveAs: false }, () => {});
        } catch (e) {
          console.log('[MaxDM] download err', String(e));
        }
        return false;
      }
      return false;
    });
  } catch { /* ignore */ }
  try {
    browser.runtime.onMessage.addListener((message: any) => {
      if (message?.type === 'OFFSCREEN_TICK') {
        (globalThis as any).chrome.storage.local.set({ 'maxdm:offscreenTicks': message.ticks, 'maxdm:offscreenLastTick': Date.now() }).catch(() => {});
        return false;
      }
      return false;
    });
  } catch { /* ignore */ }

  console.log('[MaxDM] Background service worker started');
});