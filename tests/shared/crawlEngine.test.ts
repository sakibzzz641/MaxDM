import { describe, it, expect, vi, beforeEach } from 'vitest';
import { crawlEngine } from 'shared/crawlEngine';
import type { GrabberSettings, FilterState, Resource, Category } from 'shared/types';
import { classifyResource } from 'shared/classifier';

describe('Crawl Engine', () => {
  const baseSettings: GrabberSettings = {
    targetUrl: 'https://example.com/page',
    maxDepth: 1,
    followRedirects: true,
    includeSubdomains: false,
    enabledCategories: {
      video: true, subtitle: true, audio: true, image: true,
      document: true, compressed: true, program: false, torrent: false, other: false
    },
    customExtensions: [],
    filters: {
      minSize: 0,
      maxSize: Infinity,
      minDuration: 0,
      maxDuration: Infinity,
      includeKeywords: [],
      excludeKeywords: [],
      sortBy: 'size',
      sortOrder: 'desc',
      showFullFilename: false,
    },
    crawlTimeoutMs: 10000,
    crawlConcurrency: 5,
    crawlMaxPages: 100,
    crawlUserAgent: 'Mozilla/5.0',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('extractLinks', () => {
    it('extracts absolute URLs from href attributes', () => {
      const html = '<a href="/page1.html">Page 1</a><a href="https://example.com/page2.html">Page 2</a>';
      const links = crawlEngine.extractLinks(html, 'https://example.com/');
      expect(links).toContain('https://example.com/page1.html');
      expect(links).toContain('https://example.com/page2.html');
    });

    it('extracts URLs from src attributes', () => {
      const html = '<img src="/image.png"><video src="/video.mp4"><iframe src="/embed.html"></iframe>';
      const links = crawlEngine.extractLinks(html, 'https://example.com/');
      expect(links).toContain('https://example.com/image.png');
      expect(links).toContain('https://example.com/video.mp4');
      expect(links).toContain('https://example.com/embed.html');
    });

    it('extracts URLs from source tags', () => {
      const html = '<video><source src="/video.webm"></video>';
      const links = crawlEngine.extractLinks(html, 'https://example.com/');
      expect(links).toContain('https://example.com/video.webm');
    });

    it('deduplicates URLs', () => {
      const html = '<a href="/page.html">Link 1</a><a href="/page.html">Link 2</a>';
      const links = crawlEngine.extractLinks(html, 'https://example.com/');
      expect(links.filter(l => l === 'https://example.com/page.html').length).toBe(1);
    });

    it('ignores invalid URLs', () => {
      const html = '<a href="javascript:void(0)">JS</a><a href="mailto:test@test.com">Email</a><a href="data:text/plain,test">Data</a><a href="#section">Anchor</a>';
      const links = crawlEngine.extractLinks(html, 'https://example.com/');
      expect(links.length).toBe(0);
    });
  });

  describe('extractFromAlistJson', () => {
    it('extracts file metadata from an Alist API response', () => {
      const result = crawlEngine.extractFromAlistJson({
        code: 200,
        message: 'success',
        data: {
          content: [
            { name: 'Film.mkv', path: '/Movies/Film.mkv', size: 987654321, is_dir: false, modified: '' },
            { name: 'Season 1', path: '/Movies/Season 1', size: 0, is_dir: true, modified: '' },
          ],
          total: 2,
          readme: '',
          write: false,
          provider: 'Local',
          enable_sign: false,
        },
      }, 'https://cdn.example.com/Movies/');

      expect(result).toContainEqual({
        name: 'Film.mkv',
        path: 'https://cdn.example.com/Movies/Film.mkv',
        size: 987654321,
        is_dir: false,
      });
      expect(result[1].is_dir).toBe(true);
    });
  });

  describe('isSameDomain', () => {
    it('returns true for same hostname', () => {
      expect(crawlEngine.isSameDomain('https://example.com/page', 'https://example.com/', false)).toBe(true);
    });

    it('returns false for different hostname', () => {
      expect(crawlEngine.isSameDomain('https://other.com/page', 'https://example.com/', false)).toBe(false);
    });

    it('returns true for subdomain when includeSubdomains=true', () => {
      expect(crawlEngine.isSameDomain('https://sub.example.com/page', 'https://example.com/', true)).toBe(true);
    });

    it('returns false for subdomain when includeSubdomains=false', () => {
      expect(crawlEngine.isSameDomain('https://sub.example.com/page', 'https://example.com/', false)).toBe(false);
    });
  });

  describe('normalizeUrl', () => {
    it('strips fragment', () => {
      expect(crawlEngine.normalizeUrl('https://example.com/page#section')).toBe('https://example.com/page');
    });

    it('strips tracking params', () => {
      expect(crawlEngine.normalizeUrl('https://example.com/page?utm_source=test&id=123')).toBe('https://example.com/page?id=123');
    });

    it('preserves auth params', () => {
      expect(crawlEngine.normalizeUrl('https://example.com/page?token=abc&sig=xyz')).toBe('https://example.com/page?token=abc&sig=xyz');
    });
  });

  describe('passesFilters', () => {
    const createResource = (category: Category, size: number, filename: string): Resource => {
      return {
        id: `https://example.com/${filename}`,
        url: `https://example.com/${filename}`,
        filename,
        category,
        size,
        source: 'crawl',
        tabId: 0,
        dedupeKey: `https://example.com/${filename}`,
        detectedAt: Date.now(),
      };
    };

    it('filters by enabled category', () => {
      const resource = createResource('video', 1000000, 'video.mp4');
      const settings = { ...baseSettings, enabledCategories: { ...baseSettings.enabledCategories, video: false } };
      expect(crawlEngine.passesFilters(resource, settings)).toBe(false);
    });

    it('filters by minSize', () => {
      const resource = createResource('video', 50000, 'small.mp4');
      const settings = { ...baseSettings, filters: { ...baseSettings.filters, minSize: 100000 } };
      expect(crawlEngine.passesFilters(resource, settings)).toBe(false);
    });

    it('filters by maxSize', () => {
      const resource = createResource('video', 200000, 'large.mp4');
      const settings = { ...baseSettings, filters: { ...baseSettings.filters, maxSize: 100000 } };
      expect(crawlEngine.passesFilters(resource, settings)).toBe(false);
    });

    it('filters by excludeKeywords', () => {
      const resource = createResource('video', 1000000, 'ad_video.mp4');
      const settings = { ...baseSettings, filters: { ...baseSettings.filters, excludeKeywords: ['ad', 'banner'] } };
      expect(crawlEngine.passesFilters(resource, settings)).toBe(false);
    });

    it('filters by includeKeywords', () => {
      const resource = createResource('video', 1000000, 'video.mp4');
      const settings = { ...baseSettings, filters: { ...baseSettings.filters, includeKeywords: ['movie'] } };
      expect(crawlEngine.passesFilters(resource, settings)).toBe(false);
    });

    it('passes when includeKeywords matches', () => {
      const resource = createResource('video', 1000000, 'movie_trailer.mp4');
      const settings = { ...baseSettings, filters: { ...baseSettings.filters, includeKeywords: ['movie'] } };
      expect(crawlEngine.passesFilters(resource, settings)).toBe(true);
    });
  });
});