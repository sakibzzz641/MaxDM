import { describe, it, expect } from 'vitest';
import { normalizeUrl, stripTrackingParams, dedupeKey, formatBytes, isHttpUrl } from 'shared/utils';

describe('Pure Utilities', () => {
  describe('normalizeUrl', () => {
    it('parses a URL string into a URL object', () => {
      const url = normalizeUrl('https://example.com/path?query=1');
      expect(url.origin).toBe('https://example.com');
      expect(url.pathname).toBe('/path');
      expect(url.search).toBe('?query=1');
    });
  });

  describe('stripTrackingParams', () => {
    it('strips utm_* params from URL', () => {
      const result = stripTrackingParams('https://example.com?utm_source=test&fbclid=abc');
      // URL class normalizes to include trailing slash
      expect(result).toBe('https://example.com/');
    });

    it('preserves non-tracking params', () => {
      const result = stripTrackingParams('https://example.com?token=abc&id=123');
      expect(result).toContain('token=abc');
      expect(result).toContain('id=123');
    });

    it('returns same URL for clean URL', () => {
      const result = stripTrackingParams('https://example.com');
      // URL class normalizes to include trailing slash
      expect(result).toBe('https://example.com/');
    });
  });

  describe('dedupeKey', () => {
    it('strips utm params and includes content-type header', () => {
      const candidate = {
        url: 'https://example.com/video.mp4?utm_source=test',
        headers: { 'content-type': 'video/mp4', 'content-length': '12345' },
        source: 'performance',
        tabId: 1,
        detectedAt: Date.now(),
      };
      const key = dedupeKey(candidate);
      expect(key).toContain('example.com/video.mp4');
      expect(key).toContain('content-type:video/mp4');
      expect(key).not.toContain('utm_source');
    });

    it('handles URL without tracking params', () => {
      const candidate = {
        url: 'https://example.com/audio.mp3',
        headers: {},
        source: 'fetch',
        tabId: 1,
        detectedAt: Date.now(),
      };
      const key = dedupeKey(candidate);
      expect(key).toContain('example.com/audio.mp3');
    });
  });

  describe('formatBytes', () => {
    it('formats 0 as 0 B', () => {
      expect(formatBytes(0)).toBe('0 B');
    });

    it('formats 1572864 as 1.5 MB', () => {
      expect(formatBytes(1572864)).toBe('1.5 MB');
    });

    it('formats 921600 as 900 KB', () => {
      expect(formatBytes(921600)).toBe('900 KB');
    });

    it('formats large bytes correctly', () => {
      // 1200000000 bytes = 1.117 GB approximately, rounds to 1.1 GB with our formatting
      expect(formatBytes(1200000000)).toBe('1.1 GB');
    });
  });

  describe('isHttpUrl', () => {
    it('accepts http and https URLs', () => {
      expect(isHttpUrl('https://example.com/a.mp4')).toBe(true);
      expect(isHttpUrl('http://example.com/a.mp4')).toBe(true);
    });

    it('rejects invalid or non-http URLs', () => {
      expect(isHttpUrl('')).toBe(false);
      expect(isHttpUrl('not-a-url')).toBe(false);
      expect(isHttpUrl('chrome-extension://abc/page')).toBe(false);
      expect(isHttpUrl('javascript:alert(1)')).toBe(false);
      expect(isHttpUrl('data:text/plain,hi')).toBe(false);
    });
  });
});