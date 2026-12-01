import { parsePlaylist } from '../../shared/hls';
import { parseSegments, runEngine } from '../../shared/streamEngine';

(globalThis as any).chrome.runtime.sendMessage({ type: 'OFFSCREEN_LOADED' }).catch(() => {});
let ticks = 0;
setInterval(() => {
  ticks++;
  try { (globalThis as any).chrome.runtime.sendMessage({ type: 'OFFSCREEN_TICK', ticks }); } catch (e) {}
}, 1000);

async function runJob(msg: any) {
  (globalThis as any).chrome.runtime.sendMessage({ type: 'OFFSCREEN_JOB_START', streamId: msg.streamId }).catch(() => {});
  const { streamId, playlistUrl, referer } = msg;
  const headers: any = referer ? { Referer: referer } : {};
  const fetcher = (url: string, init?: any) => fetch(url, { ...init, headers: { ...headers, ...(init?.headers || {}) } }).then(r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r;
  });
  let res = await fetch(playlistUrl, { headers });
  let text = await res.text();
  let resolvedUrl = playlistUrl;
  if (text.includes('#EXT-X-STREAM-INF')) {
    const variants: string[] = [];
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('#EXT-X-STREAM-INF')) {
        let j = i + 1;
        while (j < lines.length && (lines[j].trim() === '' || lines[j].trim().startsWith('#'))) j++;
        if (j < lines.length) variants.push(new URL(lines[j].trim(), playlistUrl).href);
      }
    }
    const vi = msg.variantId || 0;
    const vurl = variants[vi] || variants[0];
    res = await fetch(vurl, { headers });
    text = await res.text();
    resolvedUrl = vurl;
  }
  const pl = parsePlaylist(text, resolvedUrl);
  const segments = pl.type === 'media' ? pl.data.segments.map((s: any) => ({ url: s.uri, map: s.map })) : [];

  const root = await navigator.storage.getDirectory();
  const fileName = 'stream_' + Date.now() + '.ts';
  const fileHandle = await root.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  const writer = { write: (c: ArrayBuffer) => writable.write(c), close: () => writable.close() };
  const signal = { cancelled: false };
  await runEngine(segments, {
    fetch: fetcher as any,
    writer,
    concurrency: 4,
    maxRetries: 3,
    onProgress: (p) => { (globalThis as any).chrome.runtime.sendMessage({ type: 'JOB_PROGRESS', streamId, segmentsDone: p.segmentsDone, segmentsTotal: p.segmentsTotal, bytesDone: p.bytesDone }).catch(() => {}); },
    signal,
  });
  const file = await fileHandle.getFile();
  const url = URL.createObjectURL(file);
  (globalThis as any).chrome.runtime.sendMessage({ type: 'DOWNLOAD_READY', streamId, url, fileName }).catch(() => {});
  setTimeout(() => { URL.revokeObjectURL(url); root.removeEntry(fileName).catch(() => {}); }, 15000);
  (globalThis as any).chrome.runtime.sendMessage({ type: 'JOB_COMPLETE', streamId }).catch(() => {});
}

(globalThis as any).chrome.runtime.onMessage.addListener((msg: any) => {
  if (msg && msg.type === 'START_STREAM_DOWNLOAD') {
    runJob(msg).catch((e: any) => {
      (globalThis as any).chrome.runtime.sendMessage({ type: 'JOB_FAILED', streamId: msg.streamId, error: String(e) }).catch(() => {});
    });
    return false;
  }
  return false;
});
