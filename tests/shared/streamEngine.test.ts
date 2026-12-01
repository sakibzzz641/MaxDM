import { describe, it, expect, vi } from 'vitest';
import { runEngine, fetchWithRetry, parseSegments } from 'shared/streamEngine';

describe('streamEngine', () => {
  it('writes segments in order even when they finish out of order', async () => {
    const segments = [{ url: 'a' }, { url: 'b' }, { url: 'c' }];
    const written: number[] = [];
    const writer = { write: async (c: ArrayBuffer) => { written.push(c.byteLength); }, close: async () => {} };
    const fetcher = async (url: string) => {
      const delay = url === 'a' ? 50 : url === 'b' ? 0 : 10;
      await new Promise(r => setTimeout(r, delay));
      return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(url.charCodeAt(0)) };
    };
    const res = await runEngine(segments as any, { fetch: fetcher as any, writer, concurrency: 4 });
    expect(res.ok).toBe(true);
    // ordered by segment index: a(97), b(98), c(99)
    expect(written).toEqual([97, 98, 99]);
  });

  it('retries with backoff then succeeds', async () => {
    let calls = 0;
    const fetcher = async () => {
      calls++;
      if (calls < 3) throw new Error('fail');
      return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(5) };
    };
    const buf = await fetchWithRetry(fetcher as any, 'u', {}, 3);
    expect(buf.byteLength).toBe(5);
    expect(calls).toBe(3);
  });

  it('fails after 3 tries', async () => {
    const fetcher = async () => { throw new Error('boom'); };
    await expect(fetchWithRetry(fetcher as any, 'u', {}, 3)).rejects.toThrow('boom');
  });

  it('reports progress counters', async () => {
    const segments = [{ url: 'a' }, { url: 'b' }];
    const writer = { write: async () => {}, close: async () => {} };
    const fetcher = async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(1) });
    const progress: any[] = [];
    await runEngine(segments as any, { fetch: fetcher as any, writer, onProgress: (p) => progress.push(p) });
    expect(progress[progress.length - 1].segmentsDone).toBe(2);
    expect(progress[progress.length - 1].segmentsTotal).toBe(2);
  });

  it('cancel stops scheduling', async () => {
    const segments = [{ url: 'a' }, { url: 'b' }, { url: 'c' }];
    const writer = { write: async () => {}, close: async () => {} };
    const signal = { cancelled: true };
    const fetcher = async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(1) });
    const res = await runEngine(segments as any, { fetch: fetcher as any, writer, signal });
    expect(res.ok).toBe(false);
  });

  it('parses segments from media playlist', () => {
    const text = '#EXTM3U\n#EXTINF:4,\nseg1.ts\n#EXTINF:4,\nseg2.ts\n';
    const segs = parseSegments(text, 'https://x.com/v.m3u8');
    expect(segs).toHaveLength(2);
    expect(segs[0].url).toBe('https://x.com/seg1.ts');
  });
});
