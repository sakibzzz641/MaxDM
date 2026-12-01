# PLAN.md - Task Checklist
Mark `[x]` only when the task's acceptance line is verified. One commit per task.

Execution order (v2): **B -> F -> C -> D -> E**. Phase F is planned here but not implemented yet.

## Phase 0 - Real-browser test harness (do this first)
- [x] T0.0 Fix all typecheck errors (`entrypoints/grabber/hooks/useCrawlState.ts`, `entrypoints/mainWorld.content.ts`).
  Acceptance: `npm run typecheck` passes with zero diagnostics before any further task or commit.
- [x] T0.1 Fixture server `tests/e2e/fixture/server.mjs` serving: (a) page with direct `.mp4`/`.pdf`/`.zip` links, (b) page where JS inserts extensionless links whose visible text ends in `.mkv`, (c) page that fetches `index.m3u8?token=1` via XHR with spoofed `image/png` MIME, (d) fake Alist: `POST /api/fs/list` returning `{data:{content:[{name,size,is_dir}]}}` plus `/d/<path>` file endpoints, (e) nginx-style autoindex page, (f) endpoint requiring a Referer header.
  Acceptance: `node tests/e2e/fixture/server.mjs` serves all six; curl proves each.
- [x] T0.2 Playwright harness `tests/e2e/harness.ts` using `launchPersistentContext` with `--load-extension=.output/chrome-mv3`; helper to open popup page and read the resource list.
  Acceptance: a smoke test opens the popup in real Chrome and passes in CI-less local run via `npm run test:e2e`.
- [x] T0.3 Write the failing e2e specs for every fixture case (they must fail now).
  Acceptance: specs exist, run, and fail for the right reasons (recorded in PROGRESS.md).

## Phase 1 - Messaging and manifest foundation
- [ ] T1.1 Remove every BroadcastChannel use between content/background/popup. Add typed message module `shared/messages.ts` (types: RESOURCE_FOUND, SCAN_NOW, GET_RESOURCES, CLEAR_TAB).
- [ ] T1.2 Add `entrypoints/mainWorld.ts` (`world: 'MAIN'`, document_start) that posts candidates via `window.postMessage`; isolated `content.ts` relays to background.
- [ ] T1.3 Background guards: missing receiver fallback via `scripting.executeScript`; skip `chrome://`, `edge://`, `about:`, Web Store pages; no unhandled rejections.
  Acceptance: zero "Could not establish connection" in any console during e2e; fixture (b) and (c) detected in popup.

## Phase 2 - Detection
- [ ] T2.1 `webRequest.onHeadersReceived` (non-blocking) in background; permissions `webRequest` + host permissions in manifest.
- [ ] T2.2 `shared/classifier.ts`: pathname extension -> filename -> Content-Type; magnet handling kept; regression tests for spoofed `.m3u8?token=` with `image/png`.
- [ ] T2.3 Per-tab store in `storage.session`; dedupe by normalized URL; badge count.
- [ ] T2.4 Size policy: min-size applies only to video/audio/archive.
  Acceptance: e2e (a),(b),(c) show correct categories; `.vtt` under 100KB still listed.

## Phase 3 - GRAB engine (adapter-based)
- [ ] T3.1 `shared/adapters/types.ts` + adapter registry + progress callback (queue, visited, results, errors).
- [ ] T3.2 ActiveTab adapter: `scripting.executeScript` extracts DOM links, media elements, data attributes, anchors whose visible text has a known extension; merges already-sniffed tab resources (import on open via `?url=&tabId=`).
- [ ] T3.3 Alist adapter: detect Alist, call `POST {origin}/api/fs/list` with `{path,page,per_page}`, recurse folders by depth (0-2), build `/d/<path>` URLs (append sign if present). Verify the API shape against the user's real Alist version and record it in PROGRESS.md.
- [ ] T3.4 Directory-index adapter: parse autoindex `<a href>` lists, recurse same-origin folders.
- [ ] T3.5 Generic static adapter as last resort. Limits: 100 pages, 5 concurrent, 10s timeout, visited set.
  Acceptance: e2e GRAB on fixtures (b),(d),(e) returns the expected files at depth 0, 1, 2.

## Phase 4 - Downloading
- [ ] T4.1 `shared/downloader.ts`: `chrome.downloads` with filename sanitizing; batch queue persisted in storage.
- [ ] T4.2 DNR session rule to set Referer per download; cleanup after completion.
- [ ] T4.3 Background size probe (HEAD, then `Range: bytes=0-0`), concurrency 3, 24h cache.
- [ ] T4.4 Export: IDM, 1DM, aria2c, cURL, TXT with headers.
  Acceptance: e2e downloads from fixture (f) succeed only with the Referer rule; sizes shown for (a),(d).

## Phase 5 - UI completion
- [ ] T5.1 Popup: styled 420x480, Re-scan (scan then load), per-item actions, theme.
- [ ] T5.2 Grabber page: URL bar, depth, type checkboxes, filter modal, select all, totals, ADD/DOWNLOAD/GRAB/CLEAR/EXPORT.
- [ ] T5.3 Options page: theme, default exporter, auto-scan, min size, custom extensions, ignored domains, Save/Reset with toast.
  Acceptance: e2e covers popup re-scan, grabber GRAB+download, options save/load.

## Phase 6 - Product features and Firefox
- [ ] T6.1 Floating download button over videos/links (MAIN-safe, draggable).
- [ ] T6.2 Ad blocker via DNR static rules with toggle.
- [ ] T6.3 Proxy support (`chrome.proxy`) with per-profile settings.
- [ ] T6.4 Firefox build (feature-detect APIs), verify manifests.
- [ ] T6.5 Release: README, changelog, store ZIPs.

## Final gates (every phase end)
`npx vitest run` | `npm run typecheck` | `npm run build` | `npm run test:e2e` all green, then request code review.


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

