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
});