import { useState, useEffect, useCallback } from 'preact/hooks';
import { crawlEngine } from '../../../shared/crawlEngine';
import type { GrabberSettings, Resource, CrawlState } from '../../../shared/types';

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
    loading: crawlState.isRunning,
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
  };
}