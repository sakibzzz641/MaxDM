import type { Category, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  minSizeBytes: 100 * 1024,
  badgeEnabled: true,
  autoScan: true,
  allowlist: [],
  blocklist: [],
  categories: {
    video: true,
    subtitle: true,
    audio: true,
    image: true,
    document: true,
    compressed: true,
    program: false,
    torrent: false,
    other: false
  },
  idmPath: '',
  onedMScheme: 'https',
  defaultExternalFormat: 'curl',
  crawlTimeoutMs: 10000,
  crawlConcurrency: 5,
  crawlMaxPages: 100,
  crawlUserAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  // Advanced Grabber settings
  grabberDepth: 1,
  grabberFollowRedirects: true,
  grabberIncludeSubdomains: false,
  // Sniffer settings
  customExtensions: [],
  ignoredDomains: [],
};

export const TRACKING_PARAMS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'ref', 'source', 'medium', 'campaign',
];

export const MIME_TO_CATEGORY: Record<string, Category> = {
  // Video
  'video/mp4': 'video',
  'video/webm': 'video',
  'video/x-matroska': 'video',
  'video/quicktime': 'video',
  'video/x-msvideo': 'video',
  'application/vnd.apple.mpegurl': 'video',  // m3u8
  'application/dash+xml': 'video',  // mpd
  'video/mpeg': 'video',
  'video/3gpp': 'video',
  'video/3gpp2': 'video',
  'application/x-mpegURL': 'video',

  // Subtitle
  'application/x-subrip': 'subtitle',  // srt
  'text/vtt': 'subtitle',  // vtt
  'text/x-ssa': 'subtitle',  // ssa
  'application/x-ass': 'subtitle',  // ass

  // Audio
  'audio/mpeg': 'audio',
  'audio/mp4': 'audio',
  'audio/webm': 'audio',
  'audio/ogg': 'audio',
  'audio/wav': 'audio',
  'audio/flac': 'audio',
  'audio/aac': 'audio',
  'audio/x-m4a': 'audio',
  'audio/opus': 'audio',

  // Image
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/gif': 'image',
  'image/webp': 'image',
  'image/svg+xml': 'image',
  'image/avif': 'image',
  'image/bmp': 'image',
  'image/tiff': 'image',

  // Document
  'application/pdf': 'document',
  'application/msword': 'document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'document',
  'text/plain': 'document',
  'text/html': 'document',
  'application/rtf': 'document',

  // Compressed/Archive
  'application/zip': 'compressed',
  'application/x-rar-compressed': 'compressed',
  'application/x-7z-compressed': 'compressed',
  'application/gzip': 'compressed',
  'application/x-tar': 'compressed',
  'application/x-bzip2': 'compressed',
  'application/x-xz': 'compressed',

  // Program/Executable
  'application/octet-stream': 'program',
  'application/x-executable': 'program',
  'application/x-msdownload': 'program',
  'application/vnd.android.package-archive': 'program',  // apk
  'application/x-deb': 'program',
  'application/x-rpm': 'program',

  // Torrent
  'application/x-bittorrent': 'torrent',
};

export const EXT_TO_CATEGORY: Record<string, Category> = {
  // Video
  mp4: 'video', mkv: 'video', webm: 'video', mov: 'video', avi: 'video',
  ts: 'video', m3u8: 'video', mpd: 'video', mpeg: 'video', mpg: 'video',
  '3gp': 'video', '3g2': 'video', flv: 'video', f4v: 'video',

  // Subtitle
  srt: 'subtitle', vtt: 'subtitle', ass: 'subtitle', ssa: 'subtitle',
  sub: 'subtitle', sbv: 'subtitle',

  // Audio
  mp3: 'audio', m4a: 'audio', aac: 'audio', ogg: 'audio', wav: 'audio',
  flac: 'audio', opus: 'audio', wma: 'audio', mka: 'audio',

  // Image
  jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image',
  svg: 'image', avif: 'image', bmp: 'image', tiff: 'image', ico: 'image',

  // Document
  pdf: 'document', doc: 'document', docx: 'document', txt: 'document',
  rtf: 'document', xls: 'document', xlsx: 'document', ppt: 'document',
  pptx: 'document', html: 'document', htm: 'document', md: 'document',
  csv: 'document',

  // Compressed
  zip: 'compressed', rar: 'compressed', '7z': 'compressed', gz: 'compressed',
  tar: 'compressed', tgz: 'compressed', bz2: 'compressed', xz: 'compressed',
  iso: 'compressed',

  // Program
  exe: 'program', apk: 'program', msi: 'program', deb: 'program',
  rpm: 'program', appimage: 'program', dmg: 'program', pkg: 'program',

  // Torrent
  torrent: 'torrent', magnet: 'torrent',
};