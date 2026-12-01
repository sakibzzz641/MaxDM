export interface HlsVariant {
  bandwidth: number;
  resolution?: string;
  codecs?: string;
  name?: string;
  uri: string;
}

export interface HlsKey {
  method: string;
  uri?: string;
  iv?: string;
}

export interface HlsSegment {
  uri: string;
  duration: number;
  title?: string;
  key?: HlsKey;
  byteRange?: { length: number; offset?: number };
  discontinuity?: boolean;
  map?: { uri: string; byteRange?: { length: number; offset?: number } };
}

export interface HlsMediaPlaylist {
  targetDuration?: number;
  mediaSequence?: number;
  playlistType?: string;
  segments: HlsSegment[];
  endList: boolean;
  totalDuration: number;
  isLive: boolean;
}

export interface HlsMasterPlaylist {
  variants: HlsVariant[];
  mediaPlaylists?: HlsMediaPlaylist[];
}

export type HlsPlaylist = { type: 'master'; data: HlsMasterPlaylist } | { type: 'media'; data: HlsMediaPlaylist };

function resolveUri(uri: string, baseUrl: string): string {
  try {
    return new URL(uri, baseUrl).toString();
  } catch {
    return uri;
  }
}

function parseAttributes(str: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  // Handle quoted values
  const regex = /([A-Z0-9-]+)=(?:"([^"]*)"|([^,]*))/g;
  let m;
  while ((m = regex.exec(str)) !== null) {
    attrs[m[1]] = m[2] !== undefined ? m[2] : m[3];
  }
  return attrs;
}

export function parseMasterPlaylist(text: string, baseUrl: string): HlsMasterPlaylist {
  const lines = text.split(/\r?\n/);
  const variants: HlsVariant[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (line.startsWith('#EXT-X-STREAM-INF:')) {
      const attrs = parseAttributes(line.slice('#EXT-X-STREAM-INF:'.length));
      // find next non-empty, non-comment URI line
      let uri = '';
      let j = i + 1;
      while (j < lines.length) {
        const l = lines[j].trim();
        if (l && !l.startsWith('#')) { uri = l; break; }
        j++;
      }
      variants.push({
        bandwidth: parseInt(attrs['BANDWIDTH'] || '0', 10),
        resolution: attrs['RESOLUTION'],
        codecs: attrs['CODECS'],
        name: attrs['NAME'],
        uri: resolveUri(uri, baseUrl),
      });
      i = j;
    }
    i++;
  }
  return { variants };
}

export function parseMediaPlaylist(text: string, baseUrl: string): HlsMediaPlaylist {
  const lines = text.split(/\r?\n/);
  const segments: HlsSegment[] = [];
  let targetDuration: number | undefined;
  let mediaSequence: number | undefined;
  let playlistType: string | undefined;
  let currentKey: HlsKey | undefined;
  let currentMap: HlsSegment['map'] | undefined;
  let pendingDiscontinuity = false;
  let pendingByteRange: HlsSegment['byteRange'] | undefined;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (line === '') { i++; continue; }
    if (line.startsWith('#EXT-X-TARGETDURATION:')) {
      targetDuration = parseFloat(line.slice('#EXT-X-TARGETDURATION:'.length));
    } else if (line.startsWith('#EXT-X-MEDIA-SEQUENCE:')) {
      mediaSequence = parseInt(line.slice('#EXT-X-MEDIA-SEQUENCE:'.length), 10);
    } else if (line.startsWith('#EXT-X-PLAYLIST-TYPE:')) {
      playlistType = line.slice('#EXT-X-PLAYLIST-TYPE:'.length).trim();
    } else if (line.startsWith('#EXT-X-KEY:')) {
      const attrs = parseAttributes(line.slice('#EXT-X-KEY:'.length));
      currentKey = { method: attrs['METHOD'] || 'NONE', uri: attrs['URI'] ? resolveUri(attrs['URI'], baseUrl) : undefined, iv: attrs['IV'] };
    } else if (line.startsWith('#EXT-X-MAP:')) {
      const attrs = parseAttributes(line.slice('#EXT-X-MAP:'.length));
      const uri = attrs['URI'] ? resolveUri(attrs['URI'], baseUrl) : '';
      let br: { length: number; offset?: number } | undefined;
      if (attrs['BYTERANGE']) {
        const parts = attrs['BYTERANGE'].split('@');
        br = { length: parseInt(parts[0], 10), offset: parts[1] ? parseInt(parts[1], 10) : undefined };
      }
      currentMap = { uri, byteRange: br };
    } else if (line.startsWith('#EXT-X-BYTERANGE:')) {
      const val = line.slice('#EXT-X-BYTERANGE:'.length).trim();
      const parts = val.split('@');
      pendingByteRange = { length: parseInt(parts[0], 10), offset: parts[1] ? parseInt(parts[1], 10) : undefined };
    } else if (line === '#EXT-X-DISCONTINUITY') {
      pendingDiscontinuity = true;
    } else if (line.startsWith('#EXTINF:')) {
      const rest = line.slice('#EXTINF:'.length);
      const commaIdx = rest.indexOf(',');
      const durStr = commaIdx >= 0 ? rest.slice(0, commaIdx) : rest;
      const title = commaIdx >= 0 ? rest.slice(commaIdx + 1).trim() : undefined;
      const duration = parseFloat(durStr);
      // find next URI line
      let uri = '';
      let j = i + 1;
      while (j < lines.length) {
        const l = lines[j].trim();
        if (l && !l.startsWith('#')) { uri = l; break; }
        // handle byterange on following line
        if (l.startsWith('#EXT-X-BYTERANGE:')) {
          const val = l.slice('#EXT-X-BYTERANGE:'.length).trim();
          const parts = val.split('@');
          pendingByteRange = { length: parseInt(parts[0], 10), offset: parts[1] ? parseInt(parts[1], 10) : undefined };
        }
        j++;
      }
      const seg: HlsSegment = {
        uri: resolveUri(uri, baseUrl),
        duration,
        title: title || undefined,
        key: currentKey && currentKey.method !== 'NONE' ? { ...currentKey } : undefined,
        byteRange: pendingByteRange,
        discontinuity: pendingDiscontinuity || undefined,
        map: currentMap,
      };
      segments.push(seg);
      pendingDiscontinuity = false;
      pendingByteRange = undefined;
      i = j;
    }
    i++;
  }
  const totalDuration = segments.reduce((sum, s) => sum + (Number.isFinite(s.duration) ? s.duration : 0), 0);
  const endList = text.includes('#EXT-X-ENDLIST');
  const isLive = !endList;
  return { targetDuration, mediaSequence, playlistType, segments, endList, totalDuration, isLive };
}

export function parsePlaylist(text: string, baseUrl: string): HlsPlaylist {
  if (text.includes('#EXT-X-STREAM-INF')) {
    return { type: 'master', data: parseMasterPlaylist(text, baseUrl) };
  }
  return { type: 'media', data: parseMediaPlaylist(text, baseUrl) };
}

export function totalDuration(playlist: HlsMediaPlaylist): number {
  return playlist.totalDuration;
}

export function estimatedSizeBytes(bandwidth: number, durationSeconds: number): number {
  return Math.round((bandwidth * durationSeconds) / 8);
}

export function isLive(playlist: HlsMediaPlaylist): boolean {
  return playlist.isLive;
}