export function normalizeUrl(url: string): URL {
  return new URL(url);
}

export function stripTrackingParams(url: string): string {
  const u = new URL(url);
  if (u.protocol === 'magnet:') return url;
  const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
    'fbclid', 'gclid', 'ref', 'source', 'medium', 'campaign'];
  for (const p of trackingParams) {
    u.searchParams.delete(p);
  }
  return u.origin + u.pathname + u.search;
}

export function dedupeKey(candidate: { url: string; headers?: Record<string, string> }): string {
  const url = stripTrackingParams(candidate.url);
  const headerKeys = ['content-type', 'content-length', 'content-disposition'];
  const headerPart = candidate.headers
    ? Object.entries(candidate.headers)
        .filter(([k]) => headerKeys.includes(k.toLowerCase()))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k.toLowerCase()}:${v}`)
        .join('|')
    : '';
  const parsed = new URL(url);
  return `${parsed.origin}${parsed.pathname}${parsed.search}|${headerPart}`;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[i]}`;
}

export function isHttpUrl(url: string): boolean {
  if (typeof url !== 'string' || !url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}