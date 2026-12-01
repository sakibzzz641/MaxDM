# Phase F - Stream (HLS) downloader (IDM-style "download this video")
Why: today a detected `.m3u8` is shown as a raw playlist link. A playlist is a small text file that
points to hundreds of video segments, so downloading the link itself gives a useless text file.
IDM-style behavior = detect the stream, show it as a downloadable VIDEO with quality choices,
fetch all segments, and save one playable file.
This replaces the old Non-Goal "no HLS merging". DRM (Widevine/PlayReady/FairPlay) stays unsupported.
Order of work: Phase B -> Phase F -> Phase C -> D -> E.
Rule: failing test first; use local fixtures (a generated HLS fixture served from 127.0.0.1); paste raw e2e output.

## F1 - Playlist parser (pure module, unit tests only)
- [ ] `shared/hls.ts`: parse master playlists (EXT-X-STREAM-INF: BANDWIDTH, RESOLUTION, CODECS, NAME,
      relative URI resolution) and media playlists (TARGETDURATION, EXTINF, EXT-X-MAP init segment,
      EXT-X-KEY METHOD=AES-128 with URI and IV, EXT-X-BYTERANGE, ENDLIST vs live, discontinuities).
- [ ] Helpers: estimate size = bandwidth * duration / 8; total duration; detect live (no ENDLIST).
      Acceptance: vitest cases for master, media, encrypted, byte-range, live, relative/absolute URIs.

## F2 - Fetching playlists correctly
- [ ] Background fetches the manifest with the page's Referer/Origin (declarativeNetRequest session
      rule, same mechanism as D1). Never send forbidden headers directly.
- [ ] Classify and GROUP: a master playlist and its variant playlists become ONE stream item.
      Hide raw `.ts`/`.m4s` segment requests from the list. Dedupe the same stream seen on
      several hostnames when the playlist content is identical.
- [ ] Do not list HTML pages (text/html) or other non-downloadable noise as "document".
      Acceptance: fixture page with a master playlist -> exactly one stream item with its variants.

## F3 - Popup UI for streams
- [ ] A stream item shows: title, duration, quality list (e.g. 1080p / 720p / 480p with estimated size),
      a primary [Download] button for the chosen quality, [Copy yt-dlp command], [Copy ffmpeg command],
      and the existing "Expires soon" warning for tokenized URLs.
- [ ] Live streams: show "Live stream (not downloadable yet)" with the external-tool commands only.

## F4 - Download engine (runs outside the service worker)
- [ ] Engine lives in an extension page or offscreen document (the MV3 service worker cannot hold
      long tasks). Segments are fetched with concurrency 4-6, retries with backoff, and a per-host
      limit. Persist the job queue so it survives restarts.
- [ ] AES-128 decryption through WebCrypto (fetch the key, apply IV or segment sequence number).
- [ ] Write segments to the Origin Private File System (OPFS) in order so memory stays flat, then
      hand the finished file to `chrome.downloads.download` using an object URL, then delete the
      OPFS file. Verify this approach in real Chromium; if it fails, record the exact error.
- [ ] Progress (segments done/total, speed, ETA), pause, resume, cancel, retry failed segments.
      Acceptance (e2e, local HLS fixture): download completes, output file exists and its size equals
      the sum of the fixture segments; an AES-128 fixture decrypts correctly.

## F5 - Output format
- [ ] First release: save as `.ts` (plays in VLC and most players).
- [ ] Next: remux MPEG-TS to MP4 in the browser (for example with mux.js). Keep `.ts` as fallback.
- [ ] fMP4/CMAF playlists (EXT-X-MAP): concatenate init + segments into `.mp4`.

## F6 - Later
- [ ] DASH (`.mpd`) support, separate audio+video tracks merge.
- [ ] Floating "Download video" button on the page (IDM-style).
- [ ] Not supported, say so in the UI: DRM-protected streams.

## Real-site acceptance (manual, owner runs it with `npm run dev:browser`)
Open a normal public HLS test stream and a site the owner uses; the stream appears as ONE video item
with qualities; Download produces a playable file. Record results in PROGRESS.md.
