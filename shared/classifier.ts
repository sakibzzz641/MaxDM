import type { Resource, ResourceCandidate, Category } from './types';
import { MIME_TO_CATEGORY, EXT_TO_CATEGORY } from './constants';
import { dedupeKey } from './utils';

export function parseContentDisposition(header?: string): string | undefined {
  if (!header) return undefined;

  // Handle RFC 5987 encoded filename*
  const starMatch = header.match(/filename\*=([^;]+)/i);
  if (starMatch) {
    const encoded = starMatch[1].trim();
    // Format: encoding'language'value (e.g., UTF-8''report%202025.pdf)
    const parts = encoded.split("''");
    if (parts.length === 2) {
      try {
        return decodeURIComponent(parts[1]);
      } catch {
        // Fall through to regular filename
      }
    }
  }

  // Handle regular filename
  const direct = header.match(/filename\*?="([^"]+)"/i);
  if (direct) {
    return direct[1];
  }
  return undefined;
}

export function extractFilename(candidate: ResourceCandidate): string {
  const cd = parseContentDisposition(candidate.headers?.['content-disposition']);
  if (cd) return cd;
  if (candidate.filename) return candidate.filename;

  const url = new URL(candidate.url);
  let name = url.pathname.split('/').pop() || 'resource';
  try { name = decodeURIComponent(name); } catch { /* ignore */ }
  if (!name.includes('.')) name = `${name}.unknown`;
  return name;
}

export function isManifestUrl(url: string): boolean {
  return /\.(m3u8|mpd)$/i.test(url);
}

export function classifyResource(candidate: ResourceCandidate): Resource {
  let category: Category = 'other';

  if (candidate.mime && MIME_TO_CATEGORY[candidate.mime]) {
    category = MIME_TO_CATEGORY[candidate.mime];
  } else {
    const ext = candidate.url.split('.').pop()?.toLowerCase() || '';
    category = EXT_TO_CATEGORY[ext] || 'other';
  }

  return {
    id: candidate.url,
    url: candidate.url,
    filename: extractFilename(candidate),
    category,
    mime: candidate.mime,
    size: candidate.size,
    headers: candidate.headers,
    source: candidate.source,
    tabId: candidate.tabId,
    dedupeKey: dedupeKey(candidate),
    expiresSoon: isManifestUrl(candidate.url) || /[?&](token|sig|exp|expires|auth)/.test(candidate.url),
  };
}