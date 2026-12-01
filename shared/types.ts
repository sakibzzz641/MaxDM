export type Category =
  | 'video'
  | 'subtitle'
  | 'audio'
  | 'image'
  | 'document'
  | 'compressed'
  | 'program'
  | 'torrent'
  | 'other';

export interface ResourceCandidate {
  url: string;
  type?: string;
  mime?: string;
  headers?: Record<string, string>;
  filename?: string;
  size?: number;
  tabId: number;
  source: 'performance' | 'fetch' | 'xhr' | 'dom' | 'blob' | 'webRequest' | 'crawl' | 'alist-api';
  detectedAt: number;
}

export interface Resource {
  id: string;
  url: string;
  filename: string;
  category: Category;
  mime?: string;
  size?: number;
  duration?: number;
  resolution?: string;
  variants?: Array<{ resolution?: string; bandwidth: number; estimatedSize?: number; playlistUrl: string }>;
  isLive?: boolean;
  protected?: boolean;
  headers?: Record<string, string>;
  source: ResourceCandidate['source'];
  tabId: number;
  dedupeKey: string;
  expiresSoon?: boolean;
  downloadedAt?: number;
  detectedAt?: number;
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  minSizeBytes: number;
  badgeEnabled: boolean;
  autoScan: boolean;
  allowlist: string[];
  blocklist: string[];
  categories: Record<Category, boolean>;
  idmPath: string;
  onedMScheme: string;
  defaultExternalFormat: 'browser' | 'curl' | 'aria2c' | 'idm' | 'onedm';
  // Crawl settings
  crawlTimeoutMs: number;
  crawlConcurrency: number;
  crawlMaxPages: number;
  crawlUserAgent: string;
  // Advanced Grabber settings
  grabberDepth: 0 | 1 | 2;
  grabberFollowRedirects: boolean;
  grabberIncludeSubdomains: boolean;
  // Sniffer settings
  customExtensions: string[];
  ignoredDomains: string[];
}

export interface CrawlItem {
  url: string;
  depth: number;
}

export interface CrawlState {
  queue: CrawlItem[];
  visited: Set<string>;
  results: Resource[];
  currentDepth: number;
  maxDepth: number;
  isRunning: boolean;
  errors: string[];
}

export interface FilterState {
  minSize: number;
  maxSize: number;
  minDuration: number;
  maxDuration: number;
  includeKeywords: string[];
  excludeKeywords: string[];
  sortBy: 'size' | 'name' | 'type' | 'duration';
  sortOrder: 'asc' | 'desc';
  showFullFilename: boolean;
}

export interface GrabberSettings {
  targetUrl: string;
  maxDepth: number;
  followRedirects: boolean;
  includeSubdomains: boolean;
  enabledCategories: Record<Category, boolean>;
  customExtensions: string[];
  filters: FilterState;
  crawlTimeoutMs: number;
  crawlConcurrency: number;
  crawlMaxPages: number;
  crawlUserAgent: string;
}

export type DownloadFormat = 'browser' | 'curl' | 'aria2c' | 'idm' | 'onedm';