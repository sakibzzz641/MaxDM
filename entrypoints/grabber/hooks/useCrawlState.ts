import { useState, useCallback } from 'preact/hooks';
import { crawlEngine } from 'shared/crawlEngine';
import { classifyResource } from 'shared/classifier';
import { browser } from 'wxt/browser';
import type { GrabberSettings, CrawlState, Resource } from 'shared/types';

export function useCrawlState() {
  const [crawlState, setCrawlState] = useState<CrawlState>({
    queue: [],
    visited: new Set(),
    results: [],
    currentDepth: 0,
    maxDepth: 0,
    isRunning: false,
    errors: [],
  });
  const [loading, setLoading] = useState(false);

  const importTabResources = useCallback(async (tabId: number) => {
    try {
      const response: { ok?: boolean; resources?: Resource[] } = await browser.runtime.sendMessage({ type: 'GET_RESOURCES', tabId });
      if (response?.ok && Array.isArray(response.resources)) {
        // Re-classify resources to fix misclassifications (e.g., Image → Video)
        const reclassified = response.resources.map(r => {
          // If category is 'image' but URL has video/audio/stream extension, re-classify
          const urlExt = new URL(r.url).pathname.split('.').pop()?.toLowerCase() || '';
          const videoExts = ['m3u8', 'mpd', 'mp4', 'mkv', 'webm', 'mov', 'avi', 'ts', 'flv', 'f4v', 'mpeg', 'mpg', '3gp', '3g2'];
          const audioExts = ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'flac', 'opus', 'wma', 'mka'];
          const streamExts = [...videoExts, ...audioExts];

          if (r.category === 'image' && streamExts.includes(urlExt)) {
            return classifyResource({
              url: r.url,
              mime: r.mime,
              size: r.size,
              headers: r.headers,
              source: r.source,
              tabId: r.tabId,
              detectedAt: r.detectedAt || Date.now(),
            });
          }
          return r;
        });

        setCrawlState(prev => ({ ...prev, results: reclassified }));
      }
    } catch (err) {
      console.error('[MaxDM Grabber] Failed to import tab resources:', err);
    }
  }, []);

  const startCrawl = useCallback(async (settings: any) => {
    setLoading(true);
    setCrawlState(prev => ({ ...prev, isRunning: true, queue: [], visited: new Set(), results: [], currentDepth: 0, maxDepth: settings.maxDepth, errors: [] }));

    try {
      const results = await crawlEngine.start({
        targetUrl: settings.targetUrl,
        maxDepth: settings.maxDepth,
        followRedirects: settings.followRedirects,
        includeSubdomains: settings.includeSubdomains,
        enabledCategories: settings.enabledCategories,
        customExtensions: settings.customExtensions,
        filters: settings.filters,
        crawlTimeoutMs: 10000,
        crawlConcurrency: 5,
        crawlMaxPages: 100,
        crawlUserAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      }, (state) => {
        setCrawlState(state);
      });
    } catch (err) {
      console.error('Crawl error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const stopCrawl = () => {
    // The crawl engine handles stopping internally
  };

  return {
    resources: crawlState.results,
    crawlState,
    startCrawl: async (settings: any) => {
      const results = await crawlEngine.start({
        targetUrl: settings.targetUrl,
        maxDepth: settings.maxDepth,
        followRedirects: settings.followRedirects,
        includeSubdomains: settings.includeSubdomains,
        enabledCategories: settings.enabledCategories,
        customExtensions: settings.customExtensions,
        filters: settings.filters,
        crawlTimeoutMs: 10000,
        crawlConcurrency: 5,
        crawlMaxPages: 100,
        crawlUserAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      }, (state) => {
        // We don't update state in real-time for simplicity
      });
      return results;
    },
    stopCrawl,
    loading,
    importTabResources,
  };
}