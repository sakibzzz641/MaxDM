import { describe, it, expect, vi, beforeEach } from 'vitest';
import { exportCurl, exportAria2c, exportIdm, exportOnedM, downloadNow, copyDirectUrl } from 'shared/downloader';
import type { Resource, Settings } from 'shared/types';

// Mock navigator.clipboard
const mockWriteText = vi.fn().mockResolvedValue(undefined);
vi.stubGlobal('navigator', {
  clipboard: { writeText: mockWriteText },
});

// Mock browser.downloads
vi.mock('wxt/browser', () => ({
  browser: {
    downloads: {
      download: vi.fn().mockResolvedValue(123),
    },
  },
}));

describe('Downloader + External Export', () => {
  const baseResource: Resource = {
    id: 'test',
    url: 'https://example.com/video-1080p.mp4',
    filename: 'video-1080p.mp4',
    category: 'video',
    mime: 'video/mp4',
    size: 45_200_000,
    resolution: '1920x1080',
    headers: {
      referer: 'https://example.com/page',
      cookie: 'session=abc123',
    },
    source: 'performance',
    tabId: 1,
    dedupeKey: 'dedupe-key',
    expiresSoon: false,
    downloadedAt: undefined,
  };

  const baseSettings: Settings = {
    theme: 'system',
    minSizeBytes: 100 * 1024,
    badgeEnabled: true,
    autoScan: true,
    allowlist: [],
    blocklist: [],
    categories: { video: true, audio: true, subtitle: true, image: true, document: true, compressed: true, program: false, torrent: false, other: false },
    idmPath: 'C:\\Program Files\\Internet Download Manager\\IDMan.exe',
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

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('exportCurl', () => {
    it('produces command with Referer and Cookie headers', () => {
      const result = exportCurl(baseResource, baseSettings);
      expect(result).toContain('-H "Referer: https://example.com/page"');
      expect(result).toContain('-H "Cookie: session=abc123"');
      expect(result).toContain('"https://example.com/video-1080p.mp4"');
    });

    it('produces minimal command when no headers', () => {
      const resource = { ...baseResource, headers: {} };
      const result = exportCurl(resource, baseSettings);
      expect(result).toBe('curl -L -O -J\\\n  "https://example.com/video-1080p.mp4"');
    });
  });

  describe('exportAria2c', () => {
    it('includes headers when present', () => {
      const result = exportAria2c(baseResource, baseSettings);
      expect(result).toContain('--header="Referer: https://example.com/page"');
      expect(result).toContain('--header="Cookie: session=abc123"');
    });
  });

  describe('exportIdm', () => {
    it('returns IDM command when path is set', () => {
      const result = exportIdm(baseResource, baseSettings);
      expect(result).toContain('IDMan.exe');
      expect(result).toContain('-o "video-1080p.mp4"');
      expect(result).toContain('https://example.com/video-1080p.mp4');
    });

    it('returns just URL when path is empty', () => {
      const settings = { ...baseSettings, idmPath: '' };
      const result = exportIdm(baseResource, settings);
      expect(result).toBe('https://example.com/video-1080p.mp4');
    });
  });

  describe('exportOnedM', () => {
    it('returns 1DM scheme URL with encoded payload', () => {
      const result = exportOnedM(baseResource, baseSettings);
      expect(result).toContain('https://maxdm/import?data=');
      expect(result).toContain('video-1080p.mp4');
    });
  });

  describe('downloadNow', () => {
    it('calls browser.downloads.download with correct params', async () => {
      await downloadNow(baseResource);
      const { browser } = await import('wxt/browser');
      expect(browser.downloads.download).toHaveBeenCalledWith({
        url: 'https://example.com/video-1080p.mp4',
        filename: 'video-1080p.mp4',
        conflictAction: 'uniquify',
        headers: baseResource.headers ? Object.entries(baseResource.headers).map(([name, value]) => ({ name, value })) : undefined,
      });
    });
  });

  describe('copyDirectUrl', () => {
    it('copies URL to clipboard', async () => {
      await copyDirectUrl(baseResource);
      expect(mockWriteText).toHaveBeenCalledWith('https://example.com/video-1080p.mp4');
    });
  });
});