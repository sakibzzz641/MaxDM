import { describe, it, expect } from 'vitest';
import { filterEngine } from 'shared/filterEngine';
import type { Resource, Category, FilterState } from 'shared/types';

describe('Filter Engine', () => {
  const createResource = (category: Category, size: number, filename: string, duration?: number): Resource => {
    return {
      id: `https://example.com/${filename}`,
      url: `https://example.com/${filename}`,
      filename,
      category,
      size,
      duration,
      source: 'crawl',
      tabId: 0,
      dedupeKey: `https://example.com/${filename}`,
      detectedAt: Date.now(),
    };
  };

  const defaultFilters: FilterState = {
    minSize: 0,
    maxSize: Infinity,
    minDuration: 0,
    maxDuration: Infinity,
    includeKeywords: [],
    excludeKeywords: [],
    sortBy: 'size',
    sortOrder: 'desc',
    showFullFilename: false,
  };

  const enabledCategories: Record<Category, boolean> = {
    video: true, subtitle: true, audio: true, image: true,
    document: true, compressed: true, program: false, torrent: false, other: false
  };

  describe('applyFilters', () => {
    it('filters by category', () => {
      const resources = [
        createResource('video', 1000000, 'video.mp4'),
        createResource('audio', 500000, 'audio.mp3'),
      ];
      const filters = { ...defaultFilters };
      const result = filterEngine.applyFilters(resources, filters, { ...enabledCategories, audio: false });
      expect(result.length).toBe(1);
      expect(result[0].category).toBe('video');
    });

    it('filters by minSize', () => {
      const resources = [
        createResource('video', 50000, 'small.mp4'),
        createResource('video', 200000, 'large.mp4'),
      ];
      const filters = { ...defaultFilters, minSize: 100000 };
      const result = filterEngine.applyFilters(resources, filters, enabledCategories);
      expect(result.length).toBe(1);
      expect(result[0].size).toBe(200000);
    });

    it('filters by maxSize', () => {
      const resources = [
        createResource('video', 50000, 'small.mp4'),
        createResource('video', 200000, 'large.mp4'),
      ];
      const filters = { ...defaultFilters, maxSize: 100000 };
      const result = filterEngine.applyFilters(resources, filters, enabledCategories);
      expect(result.length).toBe(1);
      expect(result[0].size).toBe(50000);
    });

    it('filters by minDuration', () => {
      const resources = [
        createResource('video', 1000000, 'short.mp4', 30),
        createResource('video', 1000000, 'long.mp4', 300),
      ];
      const filters = { ...defaultFilters, minDuration: 60 };
      const result = filterEngine.applyFilters(resources, filters, enabledCategories);
      expect(result.length).toBe(1);
      expect(result[0].duration).toBe(300);
    });

    it('filters by maxDuration', () => {
      const resources = [
        createResource('video', 1000000, 'short.mp4', 30),
        createResource('video', 1000000, 'long.mp4', 300),
      ];
      const filters = { ...defaultFilters, maxDuration: 100 };
      const result = filterEngine.applyFilters(resources, filters, enabledCategories);
      expect(result.length).toBe(1);
      expect(result[0].duration).toBe(30);
    });

    it('filters by excludeKeywords', () => {
      const resources = [
        createResource('video', 1000000, 'video.mp4'),
        createResource('video', 1000000, 'ad_banner.mp4'),
      ];
      const filters = { ...defaultFilters, excludeKeywords: ['ad', 'banner'] };
      const result = filterEngine.applyFilters(resources, filters, enabledCategories);
      expect(result.length).toBe(1);
      expect(result[0].filename).toBe('video.mp4');
    });

    it('filters by includeKeywords', () => {
      const resources = [
        createResource('video', 1000000, 'movie_trailer.mp4'),
        createResource('video', 1000000, 'random.mp4'),
      ];
      const filters = { ...defaultFilters, includeKeywords: ['movie'] };
      const result = filterEngine.applyFilters(resources, filters, enabledCategories);
      expect(result.length).toBe(1);
      expect(result[0].filename).toBe('movie_trailer.mp4');
    });
  });

  describe('sortResources', () => {
    const resources = [
      createResource('video', 100000, 'a.mp4'),
      createResource('video', 300000, 'c.mp4'),
      createResource('video', 200000, 'b.mp4'),
    ];

    it('sorts by size desc', () => {
      const result = filterEngine.sortResources([...resources], 'size', 'desc');
      expect(result[0].size).toBe(300000);
      expect(result[2].size).toBe(100000);
    });

    it('sorts by size asc', () => {
      const result = filterEngine.sortResources([...resources], 'size', 'asc');
      expect(result[0].size).toBe(100000);
      expect(result[2].size).toBe(300000);
    });

    it('sorts by name', () => {
      const result = filterEngine.sortResources([...resources], 'name', 'asc');
      expect(result[0].filename).toBe('a.mp4');
      expect(result[2].filename).toBe('c.mp4');
    });

    it('sorts by type', () => {
      const resources = [
        createResource('audio', 100000, 'a.mp3'),
        createResource('video', 100000, 'b.mp4'),
      ];
      const result = filterEngine.sortResources([...resources], 'type', 'asc');
      expect(result[0].category).toBe('audio');
    });
  });

  describe('computeCounters', () => {
    const resources = [
      createResource('video', 100000, 'a.mp4'),
      createResource('video', 200000, 'b.mp4'),
      createResource('audio', 50000, 'c.mp3'),
    ];
    const selected = new Set(['https://example.com/a.mp4', 'https://example.com/c.mp3']);

    it('computes correct counters', () => {
      const counters = filterEngine.computeCounters(resources, selected);
      expect(counters.total).toBe(3);
      expect(counters.selected).toBe(2);
      expect(counters.totalSize).toBe(350000);
      expect(counters.selectedSize).toBe(150000);
    });
  });

  describe('parseDuration', () => {
    it('parses seconds', () => {
      expect(filterEngine.parseDuration('90s')).toBe(90);
    });

    it('parses minutes', () => {
      expect(filterEngine.parseDuration('5m')).toBe(300);
    });

    it('parses hours', () => {
      expect(filterEngine.parseDuration('2h')).toBe(7200);
    });

    it('parses combined', () => {
      expect(filterEngine.parseDuration('1h30m')).toBe(5400);
    });
  });

  describe('formatDuration', () => {
    it('formats seconds', () => {
      expect(filterEngine.formatDuration(90)).toBe('1m 30s');
    });

    it('formats minutes', () => {
      expect(filterEngine.formatDuration(300)).toBe('5m');
    });

    it('formats hours', () => {
      expect(filterEngine.formatDuration(7200)).toBe('2h');
    });
  });
});