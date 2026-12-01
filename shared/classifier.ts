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

  if (candidate.url.toLowerCase().startsWith('magnet:')) return 'magnet-link.torrent';

  const url = new URL(candidate.url);
  let name = url.pathname.split('/').pop() || 'resource';
  try { name = decodeURIComponent(name); } catch { /* ignore */ }
  if (!name.includes('.')) name = `${name}.unknown`;
  return name;
}

export function isManifestUrl(url: string): boolean {
  return /\.(m3u8|mpd)$/i.test(url);
}

// Known media extensions that should ALWAYS take priority over spoofed MIME types
const MEDIA_EXTENSIONS_PRIORITY: Record<string, Category> = {
  // Video - HIGHEST PRIORITY (includes streaming manifests)
  m3u8: 'video', mpd: 'video', mp4: 'video', mkv: 'video', webm: 'video',
  mov: 'video', avi: 'video', ts: 'video', flv: 'video', f4v: 'video',
  mpeg: 'video', mpg: 'video', '3gp': 'video', '3g2': 'video',

  // Audio
  mp3: 'audio', m4a: 'audio', aac: 'audio', ogg: 'audio', wav: 'audio',
  flac: 'audio', opus: 'audio', wma: 'audio', mka: 'audio',

  // Subtitle
  srt: 'subtitle', vtt: 'subtitle', ass: 'subtitle', ssa: 'subtitle',
  sub: 'subtitle', sbv: 'subtitle',

  // Document
  pdf: 'document', doc: 'document', docx: 'document', txt: 'document',
  rtf: 'document', xls: 'document', xlsx: 'document', ppt: 'document',
  pptx: 'document', html: 'document', htm: 'document', md: 'document',
  csv: 'document',

  // Compressed/Archive
  zip: 'compressed', rar: 'compressed', '7z': 'compressed', gz: 'compressed',
  tar: 'compressed', tgz: 'compressed', bz2: 'compressed', xz: 'compressed',
  iso: 'compressed',

  // Program/Executable
  exe: 'program', apk: 'program', msi: 'program', dmg: 'program',
  deb: 'program', rpm: 'program', appimage: 'program', pkg: 'program',

  // Torrent
  torrent: 'torrent',
};

export function classifyResource(candidate: ResourceCandidate): Resource {
  let category: Category = 'other';

  // ALWAYS check URL file extension FIRST (priority over spoofed MIME).
  // Parse pathname so query parameters and fragments do not hide the extension.
  let pathname = candidate.url;
  try {
    pathname = new URL(candidate.url).pathname;
  } catch {
    // Keep the input as-is for non-standard URLs; magnet links are handled below.
  }
  const urlExt = pathname.split('.').pop()?.toLowerCase() || '';
  const urlLower = candidate.url.toLowerCase();

  // Check for magnet links
  if (urlLower.startsWith('magnet:')) {
    category = 'torrent';
  }
  // Check known extensions in the URL pathname with priority
  else if (MEDIA_EXTENSIONS_PRIORITY[urlExt]) {
    category = MEDIA_EXTENSIONS_PRIORITY[urlExt];
  }
  // Fallback to MIME type if no priority extension matched
  else if (candidate.mime && MIME_TO_CATEGORY[candidate.mime]) {
    category = MIME_TO_CATEGORY[candidate.mime];
  }
  // Fallback to generic extension mapping
  else {
    category = EXT_TO_CATEGORY[urlExt] || 'other';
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