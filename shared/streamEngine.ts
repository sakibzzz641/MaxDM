import { parsePlaylist } from './hls';

export interface Segment {
  url: string;
  map?: { uri: string };
  byteRange?: { length: number; offset?: number };
}

export interface Fetcher { (url: string, init?: any): Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer> }>; }
export interface Writer { write(chunk: ArrayBuffer): Promise<void>; close(): Promise<void>; }

export interface EngineProgress { segmentsDone: number; segmentsTotal: number; bytesDone: number; }

export interface EngineOptions {
  fetch: Fetcher;
  writer: Writer;
  concurrency?: number;
  maxRetries?: number;
  onProgress?: (p: EngineProgress) => void;
  signal?: { cancelled: boolean };
  decrypt?: (data: ArrayBuffer) => Promise<ArrayBuffer>;
}

export function parseSegments(text: string, baseUrl: string): Segment[] {
  const lines = text.split(/\r?\n/);
  const segs: Segment[] = [];
  let pendingDuration = 0;
  let map: { uri: string } | undefined;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith('#EXT-X-MAP:')) {
      const m = line.match(/URI="([^"]+)"/);
      if (m) map = { uri: new URL(m[1], baseUrl).href };
    } else if (line.startsWith('#EXTINF:')) {
      pendingDuration = parseFloat(line.slice(8).split(',')[0]);
    } else if (!line.startsWith('#')) {
      const url = new URL(line, baseUrl).href;
      segs.push({ url, map });
      pendingDuration = 0;
    }
  }
  return segs;
}

export async function fetchWithRetry(fetcher: Fetcher, url: string, init: any, maxRetries = 3): Promise<ArrayBuffer> {
  let lastErr: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      const res = await fetcher(url, init);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.arrayBuffer();
    } catch (e) {
      lastErr = e;
      if (i < maxRetries - 1) await new Promise(r => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw lastErr;
}

export async function runEngine(segments: Segment[], opts: EngineOptions): Promise<{ ok: boolean; bytes: number[] }> {
  const concurrency = opts.concurrency ?? 4;
  const maxRetries = opts.maxRetries ?? 3;
  const results: (ArrayBuffer | null)[] = new Array(segments.length).fill(null);
  let idx = 0;
  let segmentsDone = 0;
  let bytesDone = 0;
  const signal = opts.signal || { cancelled: false };

  async function worker() {
    while (true) {
      if (signal.cancelled) return;
      const i = idx++;
      if (i >= segments.length) return;
      const seg = segments[i];
      // init segment
      if (seg.map && i === 0) {
        // fetch init segment first (handled by caller prepending); here we just fetch segment
      }
      const buf = await fetchWithRetry(opts.fetch, seg.url, {}, maxRetries);
      const data = opts.decrypt ? await opts.decrypt(buf) : buf;
      results[i] = data;
      segmentsDone++;
      bytesDone += data.byteLength;
      opts.onProgress?.({ segmentsDone, segmentsTotal: segments.length, bytesDone });
    }
  }
  const workers = [];
  for (let w = 0; w < concurrency; w++) workers.push(worker());
  await Promise.all(workers);

  if (signal.cancelled) {
    return { ok: false, bytes: [] };
  }

  // ordered write
  for (let i = 0; i < results.length; i++) {
    if (results[i]) await opts.writer.write(results[i]!);
  }
  await opts.writer.close();
  return { ok: true, bytes: results.map(b => b?.byteLength || 0) };
}
