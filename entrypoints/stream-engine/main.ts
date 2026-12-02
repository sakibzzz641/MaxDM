import { parsePlaylist } from '../../shared/hls';
import { parseSegments, runEngine } from '../../shared/streamEngine';

let ticks = 0;
setInterval(() => {
  ticks++;
  try { (globalThis as any).chrome.runtime.sendMessage({ type: 'OFFSCREEN_TICK', ticks }); } catch (e) {}
}, 1000);

async function runJob(msg: any, signal: { cancelled: boolean }) {
  const { streamId, playlistUrl, referer } = msg;
  const headers: any = referer ? { Referer: referer } : {};
  const fetcher = (url: string, init?: any) => fetch(url, { ...init, headers: { ...headers, ...(init?.headers || {}) } }).then(r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r;
  });
  let res = await fetch(playlistUrl, { headers });
  let text = await res.text();
  let resolvedUrl = playlistUrl;
  let pl = parsePlaylist(text, resolvedUrl);
  if (pl.type === 'master') {
    const variants = pl.data.variants.map((v: any) => v.uri);
    const vi = msg.variantId || 0;
    const vurl = variants[vi] || variants[0];
    res = await fetch(vurl, { headers });
    text = await res.text();
    resolvedUrl = vurl;
    pl = parsePlaylist(text, resolvedUrl);
  }
  const segments = pl.type === 'media' ? pl.data.segments.map((s: any) => ({ url: s.uri, map: s.map, key: s.key })) : [];

  let decrypt: ((data: ArrayBuffer) => Promise<ArrayBuffer>) | undefined;
  const encSeg = segments.find((s: any) => s.key && s.key.method === 'AES-128');
  if (encSeg) {
    const keyUri = encSeg.key.uri || '';
    const keyRes = await fetch(keyUri, { headers });
    const keyData = new Uint8Array(await keyRes.arrayBuffer());
    const ivHex = String(encSeg.key.iv || '00000000000000000000000000000001').replace(/^0x/, '');
    const iv = new Uint8Array(16);
    for (let i = 0; i < 16; i++) iv[i] = parseInt(ivHex.slice(i * 2, i * 2 + 2) || '0', 16);
    const key = await crypto.subtle.importKey('raw', keyData, { name: 'AES-CBC', length: 128, iv } as any, false, ['decrypt']);
    decrypt = async (data: ArrayBuffer) => (await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, key, data)) as ArrayBuffer;
  } else {
    decrypt = undefined;
  }

  const root = await navigator.storage.getDirectory();
  const fileName = 'stream_' + Date.now() + '.ts';
  const fileHandle = await root.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  const writer = { write: (c: ArrayBuffer) => writable.write(c), close: () => writable.close() };
  try {
    const result = await runEngine(segments, {
      fetch: fetcher as any,
      writer,
      concurrency: 4,
      maxRetries: 3,
      onProgress: (p) => { (globalThis as any).chrome.runtime.sendMessage({ type: 'JOB_PROGRESS', streamId, segmentsDone: p.segmentsDone, segmentsTotal: p.segmentsTotal, bytesDone: p.bytesDone }).catch(() => {}); },
      signal,
      decrypt,
    });
    if (!result.ok || signal.cancelled) {
      const error = signal.cancelled ? 'CANCELLED' : 'STREAM_FAILED';
      try { await root.removeEntry(fileName); } catch { /* ignore */ }
      (globalThis as any).chrome.runtime.sendMessage({ type: 'OFFSCREEN_JOB_CLEANED', streamId, fileName, ok: true, error }).catch(() => {});
      (globalThis as any).chrome.runtime.sendMessage({ type: 'JOB_FAILED', streamId, error }).catch(() => {});
      return;
    }
  } catch (e) {
    try { await root.removeEntry(fileName); } catch { /* ignore */ }
    (globalThis as any).chrome.runtime.sendMessage({ type: 'OFFSCREEN_JOB_CLEANED', streamId, fileName, ok: true, error: String(e) }).catch(() => {});
    (globalThis as any).chrome.runtime.sendMessage({ type: 'JOB_FAILED', streamId, error: String(e) }).catch(() => {});
    return;
  }
  const file = await fileHandle.getFile();
  const url = URL.createObjectURL(file);
  const buf = new Uint8Array(await file.arrayBuffer());
  const digest = await crypto.subtle.digest('SHA-256', buf);
  const sha256 = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  (globalThis as any).chrome.runtime.sendMessage({ type: 'DOWNLOAD_READY', streamId, url, fileName, size: buf.byteLength, sha256 }).catch(() => {});
  setTimeout(async () => {
    try {
      await URL.revokeObjectURL(url);
      await root.removeEntry(fileName);
      (globalThis as any).chrome.runtime.sendMessage({ type: 'OFFSCREEN_JOB_CLEANED', streamId, fileName, ok: true }).catch(() => {});
    } catch (e) {
      (globalThis as any).chrome.runtime.sendMessage({ type: 'OFFSCREEN_JOB_CLEANED', streamId, fileName, ok: false }).catch(() => {});
    }
  }, 15000);
  (globalThis as any).chrome.runtime.sendMessage({ type: 'JOB_COMPLETE', streamId }).catch(() => {});
}

let activeJobSignal: { cancelled: boolean } | null = null;

(globalThis as any).chrome.runtime.onMessage.addListener((msg: any) => {
  if (msg && msg.type === 'START_STREAM_DOWNLOAD') {
    const signal = { cancelled: false };
    activeJobSignal = signal;
    runJob(msg, signal).catch((e: any) => {
      (globalThis as any).chrome.runtime.sendMessage({ type: 'JOB_FAILED', streamId: msg.streamId, error: String(e) }).catch(() => {});
    });
    return false;
  }
  if (msg && msg.type === 'CANCEL_STREAM_DOWNLOAD') {
    if (activeJobSignal) activeJobSignal.cancelled = true;
    return false;
  }
  return false;
});
