import { describe, it, expect } from 'vitest';
import { classifyResource, parseContentDisposition, extractFilename, isManifestUrl } from 'shared/classifier';
import type { ResourceCandidate } from 'shared/types';

describe('Classifier Engine', () => {
  const baseCandidate: ResourceCandidate = {
    url: 'https://example.com/video.mp4',
    headers: {},
    source: 'performance',
    tabId: 1,
    detectedAt: Date.now(),
  };

  describe('classifyResource', () => {
    it('returns video category for video/mp4 mime', () => {
      const candidate = { ...baseCandidate, mime: 'video/mp4' };
      const result = classifyResource(candidate);
      expect(result.category).toBe('video');
    });

    it('returns video category for .mkv extension', () => {
      const candidate = { ...baseCandidate, url: 'https://example.com/file.mkv' };
      const result = classifyResource(candidate);
      expect(result.category).toBe('video');
    });

    it('returns video category for .m3u8 manifest', () => {
      const candidate = { ...baseCandidate, url: 'https://example.com/stream.m3u8' };
      const result = classifyResource(candidate);
      expect(result.category).toBe('video');
    });

    it('classifies .m3u8 as video when the CDN spoofs image/png MIME', () => {
      const candidate = {
        ...baseCandidate,
        url: 'https://stream.example.com/index.m3u8?token=abc',
        mime: 'image/png',
      };
      expect(classifyResource(candidate).category).toBe('video');
    });

    it('classifies directory .mkv links as video despite generic MIME', () => {
      const candidate = {
        ...baseCandidate,
        url: 'https://cdn.example.com/Movies/Film.mkv?download=1',
        mime: 'application/octet-stream',
      };
      expect(classifyResource(candidate).category).toBe('video');
    });

    it('classifies extension from URL pathname when a query follows it', () => {
      const candidate = {
        ...baseCandidate,
        url: 'https://cdn.example.com/Movies/Film.mkv?token=secret',
        mime: 'image/png',
      };
      expect(classifyResource(candidate).category).toBe('video');
    });

    it('returns document category for .pdf', () => {
      const candidate = { ...baseCandidate, url: 'https://example.com/report.pdf' };
      const result = classifyResource(candidate);
      expect(result.category).toBe('document');
    });

    it('returns audio category for .mp3', () => {
      const candidate = { ...baseCandidate, url: 'https://example.com/audio.mp3' };
      const result = classifyResource(candidate);
      expect(result.category).toBe('audio');
    });

    it('returns compressed category for .zip', () => {
      const candidate = { ...baseCandidate, url: 'https://example.com/archive.zip' };
      const result = classifyResource(candidate);
      expect(result.category).toBe('compressed');
    });

    it('returns image category for .png', () => {
      const candidate = { ...baseCandidate, url: 'https://example.com/image.png' };
      const result = classifyResource(candidate);
      expect(result.category).toBe('image');
    });

    it('returns subtitle category for .srt', () => {
      const candidate = { ...baseCandidate, url: 'https://example.com/sub.srt' };
      const result = classifyResource(candidate);
      expect(result.category).toBe('subtitle');
    });

    it('returns other category for unknown extension', () => {
      const candidate = { ...baseCandidate, url: 'https://example.com/data.bin' };
      const result = classifyResource(candidate);
      expect(result.category).toBe('other');
    });

    it.each([
      ['audio', 'track.flac'],
      ['subtitle', 'captions.vtt'],
      ['compressed', 'archive.iso'],
      ['program', 'installer.pkg'],
      ['torrent', 'share.torrent'],
    ] as const)('classifies %s extension despite image MIME', (category, filename) => {
      const candidate = { ...baseCandidate, url: `https://cdn.example.com/${filename}`, mime: 'image/png' };
      expect(classifyResource(candidate).category).toBe(category);
    });

    it('classifies magnet: links as torrent', () => {
      const candidate = { ...baseCandidate, url: 'magnet:?xt=urn:btih:abcdef', mime: undefined };
      expect(classifyResource(candidate).category).toBe('torrent');
    });

    it('falls back to candidate filename extension when URL path has no extension', () => {
      const candidate = {
        ...baseCandidate,
        url: 'https://example.com/files/movie',
        filename: 'movie.mkv',
        mime: undefined,
      };
      expect(classifyResource(candidate).category).toBe('video');
    });

    it('prefers URL pathname extension over filename extension', () => {
      const candidate = {
        ...baseCandidate,
        url: 'https://example.com/files/report.pdf',
        filename: 'report.txt',
        mime: undefined,
      };
      expect(classifyResource(candidate).category).toBe('document');
    });

    it('does not classify plain HTML pages as downloadable documents', () => {
      const candidate = {
        ...baseCandidate,
        url: 'https://example.com/page',
        mime: 'text/html',
      };
      expect(classifyResource(candidate).category).toBe('other');
    });
  });

  describe('parseContentDisposition', () => {
    it('extracts filename from attachment header', () => {
      const result = parseContentDisposition('attachment; filename="video-1080p.mp4"');
      expect(result).toBe('video-1080p.mp4');
    });

    it('extracts filename from UTF-8 encoded header', () => {
      const result = parseContentDisposition("attachment; filename*=UTF-8''report%202025.pdf");
      expect(result).toBe('report 2025.pdf');
    });

    it('returns undefined for missing header', () => {
      const result = parseContentDisposition(undefined);
      expect(result).toBeUndefined();
    });
  });

  describe('extractFilename', () => {
    it('prefers Content-Disposition over URL', () => {
      const candidate = {
        ...baseCandidate,
        url: 'https://example.com/ignored.mp4',
        headers: { 'content-disposition': 'attachment; filename="real-name.mp4"' },
      };
      const result = extractFilename(candidate);
      expect(result).toBe('real-name.mp4');
    });

    it('falls back to URL path when no Content-Disposition', () => {
      const candidate = { ...baseCandidate, url: 'https://example.com/video-720p.mp4' };
      const result = extractFilename(candidate);
      expect(result).toBe('video-720p.mp4');
    });
  });

  describe('isManifestUrl', () => {
    it('returns true for .m3u8', () => {
      expect(isManifestUrl('https://cdn.example.com/master.m3u8')).toBe(true);
    });

    it('returns true for .mpd', () => {
      expect(isManifestUrl('https://cdn.example.com/manifest.mpd')).toBe(true);
    });

    it('returns false for .mp4', () => {
      expect(isManifestUrl('https://cdn.example.com/video.mp4')).toBe(false);
    });
  });
});