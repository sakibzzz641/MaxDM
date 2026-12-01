import type { GrabberSettings, FilterState, Resource, Category, CrawlItem, CrawlState } from './types';
import { classifyResource } from './classifier';

let abortController: AbortController | null = null;
let activeFetches = 0;

// Alist API response types
interface AlistFile {
  name: string;
  path: string;
  size: number;
  is_dir: boolean;
  modified: string;
  sign?: string;
  thumb?: string;
}

interface AlistResponse {
  code: number;
  message: string;
  data: {
    content: AlistFile[];
    total: number;
    readme: string;
    write: boolean;
    provider: string;
    enable_sign: boolean;
  };
}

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
        if (abortController?.signal.aborted) break;
      }
      if (abortController?.signal.aborted) break;

      const item = queue.shift()!;
      const normalizedUrl = this.normalizeUrl(item.url);
      if (visited.has(normalizedUrl)) continue;
      visited.add(normalizedUrl);

      activeFetches++;
      try {
        const response = await this.fetchPageWithJson(item.url, settings.crawlTimeoutMs);
        const { html, json, contentType } = response;

        // Try to parse Alist JSON API response first
        if (json) {
          const alistFiles = this.extractFromAlistJson(json, item.url);
          for (const file of alistFiles) {
            if (file.is_dir) {
              // It's a directory - enqueue for crawling if depth allows
              if (item.depth < settings.maxDepth) {
                queue.push({ url: file.path, depth: item.depth + 1 });
              }
            } else {
              // It's a file - classify and add to results
              const candidate = classifyResource({
                url: file.path,
                size: file.size,
                filename: file.name,
                source: 'crawl',
                tabId: 0,
                detectedAt: Date.now(),
              });
              if (this.passesFilters(candidate, settings)) {
                results.push(candidate);
              }
            }
          }
        }

        // Also parse HTML for links (works for regular pages and Alist directory listings)
        if (html) {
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
          const links = this.extractLinks(html, item.url, settings.customExtensions);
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

            // Enqueue sub-links if depth allows
            if (item.depth < settings.maxDepth) {
              if (this.isSameDomain(link, settings.targetUrl, settings.includeSubdomains)) {
                queue.push({ url: link, depth: item.depth + 1 });
              }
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

  async fetchPageWithJson(url: string, timeoutMs: number): Promise<{ html: string | null; json: AlistResponse | null; contentType: string }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        credentials: 'include',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7',
        }
      });
      const contentType = res.headers.get('content-type') || '';
      let html: string | null = null;
      let json: AlistResponse | null = null;

      if (contentType.includes('application/json')) {
        json = await res.json();
      } else {
        html = await res.text();
      }

      return { html, json, contentType };
    } finally {
      clearTimeout(timeout);
    }
  },

  extractFromAlistJson(json: AlistResponse, baseUrl: string): { name: string; path: string; size: number; is_dir: boolean }[] {
    const files: { name: string; path: string; size: number; is_dir: boolean }[] = [];
    if (!json.data?.content) return files;

    const base = new URL(baseUrl);
    for (const file of json.data.content) {
      try {
        const absolutePath = new URL(file.path, base).toString();
        files.push({
          name: file.name,
          path: absolutePath,
          size: file.size,
          is_dir: file.is_dir,
        });
      } catch { /* ignore invalid */ }
    }
    return files;
  },

  extractLinks(html: string, baseUrl: string, customExtensions: string[] = []): string[] {
    const urls = new Set<string>();
    const base = new URL(baseUrl);

    // Media extensions to look for
    const mediaExtensions = [
      // Video
      '.m3u8', '.mpd', '.mp4', '.mkv', '.webm', '.mov', '.avi', '.ts', '.flv', '.f4v', '.mpeg', '.mpg', '.3gp', '.3g2',
      // Audio
      '.mp3', '.m4a', '.aac', '.ogg', '.wav', '.flac', '.opus', '.wma', '.mka',
      // Subtitle
      '.srt', '.vtt', '.ass', '.ssa', '.sub', '.sbv',
      // Document
      '.pdf', '.doc', '.docx', '.txt', '.rtf', '.xls', '.xlsx', '.ppt', '.pptx', '.md', '.csv',
      // Compressed/Archive
      '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.iso', '.tgz',
      // Program/Executable
      '.exe', '.apk', '.msi', '.dmg', '.deb', '.rpm', '.appimage', '.pkg',
      // Torrent
      '.torrent',
      ...customExtensions.map(ext => ext.startsWith('.') ? ext : '.' + ext),
    ];

    // Pattern 1: href/src attributes
    const attrPatterns = [
      /href\s*=\s*["']([^"']+)["']/gi,
      /src\s*=\s*["']([^"']+)["']/gi,
      /data-href\s*=\s*["']([^"']+)["']/gi,
      /data-url\s*=\s*["']([^"']+)["']/gi,
      /data-src\s*=\s*["']([^"']+)["']/gi,
      /data-path\s*=\s*["']([^"']+)["']/gi,
    ];

    for (const pattern of attrPatterns) {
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

    // Pattern 2: Direct media URLs in text (for JSON-embedded URLs, etc.)
    const mediaUrlPattern = new RegExp(`https?://[^\\s<>"']+\\.(${mediaExtensions.map(e => e.slice(1)).join('|')})(\\?[^\\s<>"']*)?`, 'gi');
    let mediaMatch;
    while ((mediaMatch = mediaUrlPattern.exec(html)) !== null) {
      urls.add(mediaMatch[0]);
    }

    // Pattern 3: Alist clickable rows - look for data attributes with file info
    const alistRowPattern = /<tr[^>]*data-(?:name|path|size|sign)="([^"]*)"[^>]*>/gi;
    let rowMatch;
    while ((rowMatch = alistRowPattern.exec(html)) !== null) {
      // The row might have multiple data attributes, try to find the path
      const rowHtml = rowMatch[0];
      const pathMatch = rowHtml.match(/data-path="([^"]*)"/i) || rowHtml.match(/data-url="([^"]*)"/i) || rowHtml.match(/href="([^"]*)"/i);
      if (pathMatch) {
        try {
          const absolute = new URL(pathMatch[1], base).toString();
          if (absolute.startsWith('http://') || absolute.startsWith('https://')) {
            urls.add(absolute);
          }
        } catch { /* ignore */ }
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