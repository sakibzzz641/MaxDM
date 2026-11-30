import type { GrabberSettings, FilterState, Resource, Category, CrawlItem, CrawlState } from './types';
import { classifyResource } from './classifier';

let abortController: AbortController | null = null;
let activeFetches = 0;

export const crawlEngine = {
  async start(
    settings: GrabberSettings,
    onProgress: (state: CrawlState) => void
  ): Promise<Resource[]> {
    abortController = new AbortController();
    const queue: CrawlItem[] = [{ url: settings.targetUrl, depth: 0 }];
    const visited = new Set<string>();
    const results: Resource[] = [];
    const errors: string[] = [];
    let currentDepth = 0;

    const state: CrawlState = {
      queue,
      visited,
      results,
      currentDepth,
      maxDepth: settings.maxDepth,
      isRunning: true,
      errors
    };
    onProgress(state);

    while (queue.length > 0 && results.length < settings.crawlMaxPages && !abortController?.signal.aborted) {
      // Wait for concurrency slot
      while (activeFetches >= settings.crawlConcurrency) {
        await new Promise(r => setTimeout(r, 50));
      }

      const item = queue.shift()!;
      const normalizedUrl = this.normalizeUrl(item.url);
      if (visited.has(normalizedUrl)) continue;
      visited.add(normalizedUrl);

      activeFetches++;
      try {
        const html = await this.fetchPage(item.url, settings.crawlTimeoutMs);

        // Classify the page URL itself as a resource
        const pageResource = classifyResource({
          url: item.url,
          source: 'crawl',
          tabId: 0,
          detectedAt: Date.now(),
        });
        if (this.passesFilters(pageResource, settings)) {
          results.push(pageResource);
        }

        // Extract resource candidates from links
        const links = this.extractLinks(html, item.url);
        for (const link of links) {
          const candidate = classifyResource({
            url: link,
            source: 'crawl',
            tabId: 0,
            detectedAt: Date.now(),
          });
          if (this.passesFilters(candidate, settings)) {
            results.push(candidate);
          }
        }

        // Enqueue sub-links if depth allows
        if (item.depth < settings.maxDepth) {
          for (const link of links) {
            if (this.isSameDomain(link, settings.targetUrl, settings.includeSubdomains)) {
              queue.push({ url: link, depth: item.depth + 1 });
            }
          }
        }
      } catch (err) {
        errors.push(`${item.url}: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        activeFetches--;
        state.currentDepth = Math.max(state.currentDepth, item.depth);
        state.queue = [...queue];
        state.visited = new Set(visited);
        state.results = [...results];
        state.errors = [...errors];
        onProgress(state);
      }
    }

    state.isRunning = false;
    onProgress(state);
    return results;
  },

  stop() {
    abortController?.abort();
    activeFetches = 0;
  },

  async fetchPage(url: string, timeoutMs: number): Promise<string> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        credentials: 'include',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        }
      });
      return await res.text();
    } finally {
      clearTimeout(timeout);
    }
  },

  extractLinks(html: string, baseUrl: string): string[] {
    const urls = new Set<string>();
    const base = new URL(baseUrl);
    const patterns = [
      /href\s*=\s*["']([^"']+)["']/gi,
      /src\s*=\s*["']([^"']+)["']/gi,
    ];
    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(html)) !== null) {
        try {
          const candidate = match[1];
          // Skip javascript:, mailto:, data:, and other non-http schemes
          if (candidate.startsWith('javascript:') ||
              candidate.startsWith('mailto:') ||
              candidate.startsWith('data:') ||
              candidate.startsWith('#')) {
            continue;
          }
          const absolute = new URL(candidate, base).toString();
          // Only keep http/https URLs
          if (absolute.startsWith('http://') || absolute.startsWith('https://')) {
            urls.add(absolute);
          }
        } catch { /* ignore invalid */ }
      }
    }
    return Array.from(urls);
  },

  isSameDomain(url: string, baseUrl: string, includeSubdomains: boolean): boolean {
    try {
      const u = new URL(url);
      const b = new URL(baseUrl);
      if (includeSubdomains) {
        return u.hostname === b.hostname || u.hostname.endsWith('.' + b.hostname);
      }
      return u.hostname === b.hostname;
    } catch { return false; }
  },

  normalizeUrl(url: string): string {
    try {
      const u = new URL(url);
      u.hash = '';
      const tracking = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref', 'source', 'medium', 'campaign'];
      for (const p of tracking) u.searchParams.delete(p);
      return u.toString();
    } catch { return url; }
  },

  passesFilters(candidate: Resource, settings: GrabberSettings): boolean {
    if (!settings.enabledCategories[candidate.category]) return false;
    if (settings.filters.minSize && candidate.size && candidate.size < settings.filters.minSize) return false;
    if (settings.filters.maxSize && candidate.size && candidate.size > settings.filters.maxSize) return false;

    const name = candidate.filename.toLowerCase();
    for (const kw of settings.filters.excludeKeywords) {
      if (name.includes(kw.toLowerCase())) return false;
    }
    if (settings.filters.includeKeywords.length > 0) {
      let match = false;
      for (const kw of settings.filters.includeKeywords) {
        if (name.includes(kw.toLowerCase())) { match = true; break; }
      }
      if (!match) return false;
    }
    return true;
  },
};