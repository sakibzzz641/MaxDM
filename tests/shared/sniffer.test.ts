import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSniffer } from 'shared/sniffer';
import type { ResourceCandidate, Settings } from 'shared/types';
import { classifyResource } from 'shared/classifier';

// Mock browser APIs
const mockBroadcast = vi.fn();
const mockSettings: Settings = {
  theme: 'system',
  minSizeBytes: 100 * 1024,
  badgeEnabled: true,
  autoScan: true,
  allowlist: [],
  blocklist: ['ads.example.com'],
  categories: { video: true, audio: true, subtitle: true, image: true, document: true, compressed: true, program: false, torrent: false, other: false },
  idmPath: '',
  onedMScheme: 'https',
  defaultExternalFormat: 'curl',
  crawlTimeoutMs: 10000,
  crawlConcurrency: 5,
  crawlMaxPages: 100,
  crawlUserAgent: 'Mozilla/5.0',
  grabberDepth: 1,
  grabberFollowRedirects: true,
  grabberIncludeSubdomains: false,
  customExtensions: [],
  ignoredDomains: [],
};

describe('Content-Script Sniffer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  describe('scanDOM', () => {
    it('returns candidates for video src', () => {
      document.body.innerHTML = '<video src="https://example.com/video.mp4"></video>';
      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidates = sniffer.scanDOM();
      expect(candidates.some(c => c.url.includes('video.mp4'))).toBe(true);
    });

    it('returns candidates for source elements', () => {
      document.body.innerHTML = '<video><source src="https://example.com/video.webm"></video>';
      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidates = sniffer.scanDOM();
      expect(candidates.some(c => c.url.includes('video.webm'))).toBe(true);
    });

    it('returns candidates for a[download]', () => {
      document.body.innerHTML = '<a href="https://example.com/file.pdf" download="report.pdf"></a>';
      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidates = sniffer.scanDOM();
      expect(candidates.some(c => c.url.includes('file.pdf') && c.filename === 'report.pdf')).toBe(true);
    });

    it('detects relative .mkv directory links and resolves them against the current page', () => {
      document.body.innerHTML = '<table><tbody><tr><td><a href="Film.mkv">Film</a></td></tr></tbody></table>';
      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidates = sniffer.scanDOM();
      expect(candidates.some(c => c.url.endsWith('/Film.mkv'))).toBe(true);
      expect(new URL(candidates.find(c => c.url.endsWith('/Film.mkv'))!.url).protocol).toBe('http:');
    });

    it('detects file URLs from data-href attributes', () => {
      document.body.innerHTML = '<div data-href="/Movies/Film.mkv"></div>';
      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidates = sniffer.scanDOM();
      expect(candidates.some(c => c.url.endsWith('/Movies/Film.mkv'))).toBe(true);
      expect(new URL(candidates.find(c => c.url.endsWith('/Movies/Film.mkv'))!.url).protocol).toBe('http:');
    });

    it('emits file links inserted after start by an SPA', async () => {
      document.body.innerHTML = '<main id="listing"></main>';
      const emit = vi.fn();
      const sniffer = createSniffer(1, mockSettings, emit);
      sniffer.start();
      const link = document.createElement('a');
      link.href = '/Movies/late.mkv';
      link.textContent = 'late file';
      document.querySelector('#listing')!.append(link);

      await new Promise(resolve => setTimeout(resolve, 350));

      expect(emit).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('/Movies/late.mkv') }));
      sniffer.stop();
    });

    it('detects extensionless href when visible anchor text ends with a known extension', () => {
      document.body.innerHTML = '<a href="/d/abc123">Nando.Between.Two.Worlds.2026.1080p.WEB-DL.mkv</a>';
      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidates = sniffer.scanDOM();
      const found = candidates.find(c => c.url.includes('abc123') && c.filename?.includes('.mkv'));
      expect(found).toBeDefined();
      expect(found!.filename).toContain('.mkv');
    });

    it('detects file links from data-url attribute on extensionless anchors', () => {
      document.body.innerHTML = '<a href="/d/xyz" data-url="/Movies/Film.mkv">Film</a>';
      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidates = sniffer.scanDOM();
      expect(candidates.some(c => c.url.endsWith('/Movies/Film.mkv'))).toBe(true);
    });

    it('filters out data: and blob: URLs', () => {
      document.body.innerHTML = '<video src="data:video/mp4;base64,abc"></video>';
      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidates = sniffer.scanDOM();
      expect(candidates.length).toBe(0);
    });

    it('filters out blocklisted domains', () => {
      document.body.innerHTML = '<video src="https://ads.example.com/ad.mp4"></video>';
      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidates = sniffer.scanDOM();
      expect(candidates.length).toBe(0);
    });

    it('only emits from allowlisted domains when allowlist is set', () => {
      const settings = { ...mockSettings, allowlist: ['media.example.com'], blocklist: [] };
      document.body.innerHTML = '<video src="https://media.example.com/video.mp4"></video>';
      const sniffer = createSniffer(1, settings, mockBroadcast);
      const candidates = sniffer.scanDOM();
      expect(candidates.length).toBe(1);

      // Different domain should be filtered
      document.body.innerHTML = '<video src="https://other.com/video.mp4"></video>';
      const candidates2 = sniffer.scanDOM();
      expect(candidates2.length).toBe(0);
    });
  });

  describe('handlePerformanceEntry', () => {
    it('returns candidate entry with transferSize >= minSizeBytes', () => {
      const entry = {
        name: 'https://example.com/large.mp4',
        transferSize: 200 * 1024,
        encodedBodySize: 200 * 1024,
        initiatorType: 'video',
      } as PerformanceResourceTiming;

      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidate = sniffer.handlePerformanceEntry(entry);
      expect(candidate).toBeDefined();
      expect(candidate?.url).toBe('https://example.com/large.mp4');
    });

    it('returns candidate even for small entries (filtering happens at emit)', () => {
      const entry = {
        name: 'https://example.com/tiny.png',
        transferSize: 50 * 1024,
        encodedBodySize: 50 * 1024,
        initiatorType: 'img',
      } as PerformanceResourceTiming;

      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidate = sniffer.handlePerformanceEntry(entry);
      expect(candidate).toBeDefined();
      expect(candidate?.url).toBe('https://example.com/tiny.png');
    });
  });

  describe('handleFetchResponse', () => {
    it('extracts content-type and content-length', () => {
      const sniffer = createSniffer(1, mockSettings, mockBroadcast);
      const candidate = sniffer.handleFetchResponse(
        'https://example.com/api/video.mp4',
        { 'content-type': 'video/mp4', 'content-length': '5000000' },
        5000000
      );
      expect(candidate).toBeDefined();
      expect(candidate?.mime).toBe('video/mp4');
      expect(candidate?.size).toBe(5000000);
    });
  });

  describe('scanPerformance', () => {
    it('returns tracked media resources from performance entries', () => {
      const original = (globalThis.performance as any).getEntriesByType;
      (globalThis.performance as any).getEntriesByType = vi.fn((type: string) => {
        if (type !== 'resource') return [];
        return [
          { name: 'https://example.com/media/index.m3u8?token=1', initiatorType: 'xmlhttprequest', transferSize: 0, encodedBodySize: 0 },
          { name: 'https://example.com/app.js', initiatorType: 'script', transferSize: 1000, encodedBodySize: 1000 },
          { name: 'https://example.com/video.mp4', initiatorType: 'fetch', transferSize: 5000000, encodedBodySize: 5000000 },
        ];
      });
      try {
        const sniffer = createSniffer(1, mockSettings, mockBroadcast);
        const candidates = sniffer.scanPerformance();
        expect(candidates.some(c => c.url.includes('index.m3u8?token=1'))).toBe(true);
        expect(candidates.some(c => c.url.includes('video.mp4'))).toBe(true);
        expect(candidates.some(c => c.url.endsWith('app.js'))).toBe(false);
        expect(candidates.find(c => c.url.includes('index.m3u8'))?.source).toBe('performance');
      } finally {
        (globalThis.performance as any).getEntriesByType = original;
      }
    });
  });
});