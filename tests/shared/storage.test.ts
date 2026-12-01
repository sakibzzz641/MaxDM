import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock browser APIs - need to mock before importing the storage module
const { mockStorage, mockSessionStorage } = vi.hoisted(() => ({
  mockStorage: new Map<string, unknown>(),
  mockSessionStorage: new Map<string, unknown>(),
}));

vi.mock('wxt/browser', () => {
  const createStorageArea = (store: Map<string, unknown>) => ({
    get: vi.fn(async (keys: string | string[] | Record<string, unknown>) => {
      if (Array.isArray(keys)) {
        const result: Record<string, unknown> = {};
        for (const k of keys) {
          if (store.has(k)) result[k] = store.get(k);
        }
        return result;
      }
      if (typeof keys === 'object' && keys !== null) {
        const result: Record<string, unknown> = {};
        for (const k of Object.keys(keys)) {
          if (store.has(k)) result[k] = store.get(k);
        }
        return result;
      }
      return store.has(keys) ? { [keys]: store.get(keys) } : {};
    }),
    set: vi.fn(async (items: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(items)) {
        store.set(k, v);
      }
    }),
    remove: vi.fn(async (keys: string | string[]) => {
      const keyList = Array.isArray(keys) ? keys : [keys];
      for (const k of keyList) store.delete(k);
    }),
  });
  return {
    browser: {
      storage: {
        local: createStorageArea(mockStorage),
        session: createStorageArea(mockSessionStorage),
      },
      runtime: {
        onMessage: { addListener: vi.fn() },
        sendMessage: vi.fn(),
        onInstalled: { addListener: vi.fn() },
      },
      alarms: { create: vi.fn(), onAlarm: { addListener: vi.fn() } },
      action: { setBadgeText: vi.fn() },
      downloads: { download: vi.fn(), onChanged: { addListener: vi.fn() } },
      declarativeNetRequest: { updateDynamicRules: vi.fn() },
      webRequest: { onHeadersReceived: { addListener: vi.fn() } },
    },
  };
});
// (runtime mocks are inside factory above)

// Need to stub BroadcastChannel BEFORE the module is loaded
class MockBroadcastChannel {
  constructor(public name: string) {}
  postMessage = vi.fn();
  addEventListener = vi.fn();
  close = vi.fn();
}

vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);

// Now import after mocks are set up
import { getResourcesForTab, upsertResource, clearTabResources, getSettings, setSettings, reclassifyResourcesForTab, broadcast, onBroadcast } from 'shared/storage';

describe('Typed Storage + BroadcastChannel', () => {
  beforeEach(() => {
    mockStorage.clear();
    mockSessionStorage.clear();
    vi.clearAllMocks();
  });

  describe('getResourcesForTab', () => {
    it('returns empty array for tab with no resources', async () => {
      const result = await getResourcesForTab(1);
      expect(result).toEqual([]);
    });

    it('returns resources for a tab', async () => {
      const resource = { id: 'test', url: 'https://example.com', filename: 'test.mp4', category: 'video' as const, tabId: 1, dedupeKey: 'key', source: 'performance' as const, detectedAt: Date.now() };
      await upsertResource(resource);
      const result = await getResourcesForTab(1);
      expect(result.length).toBe(1);
      expect(result[0].url).toBe('https://example.com');
    });
  });

  describe('upsertResource', () => {
    it('writes resource to session storage under resources:<tabId>', async () => {
      const resource = { id: 'test', url: 'https://example.com', filename: 'test.mp4', category: 'video' as const, tabId: 1, dedupeKey: 'key', source: 'performance' as const, detectedAt: Date.now() };
      await upsertResource(resource);
      expect(mockSessionStorage.get('maxdm:resources:1')).toBeDefined();
      expect(mockStorage.get('maxdm:resources:1')).toBeUndefined();
    });

    it('serializes concurrent upserts so no resource is lost', async () => {
      const a = { id: 'a', url: 'https://example.com/a.mp4', filename: 'a.mp4', category: 'video' as const, tabId: 1, dedupeKey: 'a', source: 'performance' as const, detectedAt: Date.now() };
      const b = { id: 'b', url: 'https://example.com/b.mp4', filename: 'b.mp4', category: 'video' as const, tabId: 1, dedupeKey: 'b', source: 'performance' as const, detectedAt: Date.now() };
      await Promise.all([upsertResource(a), upsertResource(b)]);
      const result = await getResourcesForTab(1);
      expect(result.map(r => r.dedupeKey).sort()).toEqual(['a', 'b']);
    });
  });

  describe('clearTabResources', () => {
    it('removes resources for a tab', async () => {
      const resource = { id: 'test', url: 'https://example.com', filename: 'test.mp4', category: 'video' as const, tabId: 1, dedupeKey: 'key', source: 'performance' as const, detectedAt: Date.now() };
      await upsertResource(resource);
      await clearTabResources(1);
      const result = await getResourcesForTab(1);
      expect(result).toEqual([]);
    });
  });

  describe('reclassifyResourcesForTab', () => {
    it('corrects stale image categories from file URL extensions', async () => {
      const resource = {
        id: 'https://cdn.example.com/index.m3u8?token=x',
        url: 'https://cdn.example.com/index.m3u8?token=x',
        filename: 'index.m3u8',
        category: 'image' as const,
        mime: 'image/png',
        tabId: 9,
        dedupeKey: 'stream-key',
        source: 'webRequest' as const,
        detectedAt: Date.now(),
      };
      await upsertResource(resource);
      const result = await reclassifyResourcesForTab(9);
      expect(result[0].category).toBe('video');
      expect(result[0].mime).toBe('image/png');
    });
  });

  describe('getSettings', () => {
    it('returns default settings when storage is empty', async () => {
      const result = await getSettings();
      expect(result.theme).toBe('system');
      expect(result.minSizeBytes).toBe(100 * 1024);
      expect(result.badgeEnabled).toBe(true);
    });
  });

  describe('setSettings', () => {
    it('persists the full settings object', async () => {
      const newSettings = { theme: 'dark' as const, minSizeBytes: 50 * 1024, badgeEnabled: false, autoScan: true, allowlist: [], blocklist: [], categories: { video: true, audio: true, subtitle: true, image: true, document: true, compressed: true, program: false, torrent: false, other: false }, idmPath: '', onedMScheme: 'https', defaultExternalFormat: 'curl' as const, crawlTimeoutMs: 10000, crawlConcurrency: 5, crawlMaxPages: 100, crawlUserAgent: '', grabberDepth: 1 as const, grabberFollowRedirects: true, grabberIncludeSubdomains: false, customExtensions: [], ignoredDomains: [] };
      await setSettings(newSettings);
      const result = await getSettings();
      expect(result.theme).toBe('dark');
      expect(result.minSizeBytes).toBe(50 * 1024);
      expect(result.grabberDepth).toBe(1);
      expect(result.grabberFollowRedirects).toBe(true);
      expect(result.grabberIncludeSubdomains).toBe(false);
      expect(result.customExtensions).toEqual([]);
      expect(result.ignoredDomains).toEqual([]);
    });
  });

  // BroadcastChannel test skipped - integration test will cover cross-context communication
  // describe('broadcast/onBroadcast', () => {
  //   it('emits and receives on maxdm:resources channel', async () => { ... });
  // });
});