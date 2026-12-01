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
  return name;
}

function getPathname(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

function getExtension(value: string | undefined): string {
  if (!value) return '';
  const clean = value.split(/[?#]/, 1)[0];
  const last = clean.split('/').pop() || clean;
  const dot = last.lastIndexOf('.');
  if (dot <= 0 || dot === last.length - 1) return '';
  return last.slice(dot + 1).toLowerCase();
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

function normalizeMime(mime: string | undefined): string | undefined {
  if (!mime) return undefined;
  const normalized = mime.split(';', 1)[0].trim().toLowerCase();
  return normalized || undefined;
}

function isDownloadableDocumentMime(mime: string | undefined): boolean {
  return mime === 'application/pdf' || mime === 'text/plain' || mime === 'application/rtf';
}

export function classifyResource(candidate: ResourceCandidate): Resource {
  let category: Category = 'other';

  const pathname = getPathname(candidate.url);
  const urlExt = getExtension(pathname);
  const filenameExt = getExtension(candidate.filename);
  const contentDispositionExt = getExtension(parseContentDisposition(candidate.headers?.['content-disposition']));
  const ext = urlExt || filenameExt || contentDispositionExt;
  const mime = normalizeMime(candidate.mime);
  const urlLower = candidate.url.toLowerCase();

  if (urlLower.startsWith('magnet:')) {
    category = 'torrent';
  } else if (ext && MEDIA_EXTENSIONS_PRIORITY[ext]) {
    category = MEDIA_EXTENSIONS_PRIORITY[ext];
  } else if (ext && EXT_TO_CATEGORY[ext]) {
    category = EXT_TO_CATEGORY[ext];
  } else if (mime && MIME_TO_CATEGORY[mime]) {
    const mimeCategory = MIME_TO_CATEGORY[mime];
    // Never classify plain HTML pages as downloadable document noise.
    // Only treat document MIME as a document when it is a direct downloadable type.
    if (mimeCategory !== 'document' || isDownloadableDocumentMime(mime)) {
      category = mimeCategory;
    }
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