import { describe, it, expect } from 'vitest';
import { parsePlaylist, parseMasterPlaylist, parseMediaPlaylist, estimatedSizeBytes } from 'shared/hls';

describe('HLS parser', () => {
  it('parses master playlist with variants', () => {
    const text = `#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=1280000,RESOLUTION=1280x720,CODECS="avc1.64001f,mp4a.40.2",NAME="720p"
variant_720.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=640000,RESOLUTION=640x360
variant_360.m3u8?token=abc
`;
    const pl = parseMasterPlaylist(text, 'https://example.com/master.m3u8');
    expect(pl.variants).toHaveLength(2);
    expect(pl.variants[0].bandwidth).toBe(1280000);
    expect(pl.variants[0].resolution).toBe('1280x720');
    expect(pl.variants[0].codecs).toBe('avc1.64001f,mp4a.40.2');
    expect(pl.variants[0].name).toBe('720p');
    expect(pl.variants[0].uri).toBe('https://example.com/variant_720.m3u8');
    expect(pl.variants[1].uri).toBe('https://example.com/variant_360.m3u8?token=abc');
  });

  it('parses media playlist with segments', () => {
    const text = `#EXTM3U
#EXT-X-TARGETDURATION:10
#EXT-X-MEDIA-SEQUENCE:0
#EXTINF:10.0,
seg1.ts
#EXTINF:9.5,
seg2.ts
#EXT-X-ENDLIST
`;
    const pl = parseMediaPlaylist(text, 'https://example.com/v.m3u8');
    expect(pl.targetDuration).toBe(10);
    expect(pl.mediaSequence).toBe(0);
    expect(pl.segments).toHaveLength(2);
    expect(pl.segments[0].duration).toBe(10);
    expect(pl.segments[0].uri).toBe('https://example.com/seg1.ts');
    expect(pl.endList).toBe(true);
    expect(pl.isLive).toBe(false);
    expect(pl.totalDuration).toBeCloseTo(19.5);
  });

  it('parses encrypted variant with key', () => {
    const text = `#EXTM3U
#EXT-X-KEY:METHOD=AES-128,URI="key.bin",IV=0x00000000000000000000000000000001
#EXTINF:4.0,
enc.ts
#EXT-X-ENDLIST
`;
    const pl = parseMediaPlaylist(text, 'https://example.com/v.m3u8');
    expect(pl.segments[0].key?.method).toBe('AES-128');
    expect(pl.segments[0].key?.uri).toBe('https://example.com/key.bin');
    expect(pl.segments[0].key?.iv).toBe('0x00000000000000000000000000000001');
  });

  it('parses byte-range', () => {
    const text = `#EXTM3U
#EXT-X-TARGETDURATION:4
#EXT-X-BYTERANGE:1024@0
#EXTINF:4.0,
seg.ts
#EXT-X-ENDLIST
`;
    const pl = parseMediaPlaylist(text, 'https://example.com/v.m3u8');
    expect(pl.segments[0].byteRange).toEqual({ length: 1024, offset: 0 });
  });

  it('detects live playlist', () => {
    const text = `#EXTM3U
#EXT-X-TARGETDURATION:4
#EXTINF:4.0,
seg.ts
`;
    const pl = parseMediaPlaylist(text, 'https://example.com/v.m3u8');
    expect(pl.endList).toBe(false);
    expect(pl.isLive).toBe(true);
  });

  it('parses EXT-X-MAP init segment', () => {
    const text = `#EXTM3U
#EXT-X-MAP:URI="init.mp4",BYTERANGE="912@0"
#EXTINF:4.0,
seg.m4s
#EXT-X-ENDLIST
`;
    const pl = parseMediaPlaylist(text, 'https://example.com/v.m3u8');
    expect(pl.segments[0].map?.uri).toBe('https://example.com/init.mp4');
    expect(pl.segments[0].map?.byteRange).toEqual({ length: 912, offset: 0 });
  });

  it('handles discontinuity', () => {
    const text = `#EXTM3U
#EXTINF:4.0,
a.ts
#EXT-X-DISCONTINUITY
#EXTINF:4.0,
b.ts
#EXT-X-ENDLIST
`;
    const pl = parseMediaPlaylist(text, 'https://example.com/v.m3u8');
    expect(pl.segments[1].discontinuity).toBe(true);
  });

  it('keeps query tokens on segment URLs', () => {
    const text = `#EXTM3U
#EXTINF:4.0,
seg.ts?token=xyz
#EXT-X-ENDLIST
`;
    const pl = parseMediaPlaylist(text, 'https://example.com/v.m3u8?tok=1');
    expect(pl.segments[0].uri).toBe('https://example.com/seg.ts?token=xyz');
  });

  it('estimatedSizeBytes', () => {
    expect(estimatedSizeBytes(1280000, 10)).toBe(1600000);
  });

  it('parsePlaylist detects master vs media', () => {
    const master = `#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=100\nv.m3u8\n`;
    const media = `#EXTM3U\n#EXTINF:4,\ns.ts\n#EXT-X-ENDLIST\n`;
    expect(parsePlaylist(master, 'https://x.com/m.m3u8').type).toBe('master');
    expect(parsePlaylist(media, 'https://x.com/m.m3u8').type).toBe('media');
  });
});