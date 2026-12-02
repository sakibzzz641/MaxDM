# CODEMAP.md - File Index
Keep one line per file. Update when you create, move, or change the purpose of a file.
Verify against the real tree (`git ls-files`) on first run and fix any mismatch.

## Entrypoints
- entrypoints/background.ts - service worker: webRequest onHeadersReceived classification/min-size gating, scan fallback via scripting.executeScript, message router, GET_RESOURCES waits for per-tab queue; START/CANCEL_STREAM_DOWNLOAD -> offscreen engine host; job state in storage.maxdm:offscreenJobs
- entrypoints/content.ts - isolated content script: DOM scan, MutationObserver, relay from MAIN world
- entrypoints/mainWorld.ts - (NEW, Phase 1) MAIN-world fetch/XHR interception
- entrypoints/popup/ - Mode 1 quick sniffer UI
- entrypoints/popup/components/StreamItem.tsx - stream item UI (quality selector, copy commands, queued status, progress bar + speed/ETA, Cancel, Saved)
- entrypoints/grabber/ - Mode 2 Advanced Grabber UI (output file: grabber.html)
- entrypoints/options/ - settings UI
- entrypoints/stream-engine/ - (NEW, Phase F) TS offscreen host (main.ts) importing shared/hls.ts + shared/streamEngine.ts; HLSL segment fetch -> OPFS write -> chrome.downloads handoff; sends DOWN/OPFS messages to background; AES-128 CBC decrypt via WebCrypto injected from playlist key; CANCEL_STREAM_DOWNLOAD flips engine signal

## Shared
- shared/types.ts - Resource, ResourceCandidate, Settings, CrawlState, FilterState, Category
- shared/constants.ts - MIME/extension maps, defaults
- shared/classifier.ts - classifyResource, extractFilename, parseContentDisposition
- shared/hls.ts - pure HLS playlist parser (master/media), variants, segments, estimatedSize
- shared/sniffer.ts - DOM extraction helpers
- shared/crawlEngine.ts - crawl orchestration (to be refactored onto adapters)
- shared/adapters/ - (NEW, Phase 3) activeTab, alist, directoryIndex, staticHtml
- shared/filterEngine.ts - size/duration/keyword filters, sorting, counters
- shared/downloader.ts - download and export generators
- shared/storage.ts - per-tab serialized upsert/clear/reclassify queue; per-tab resources in storage.session with legacy local migration
- shared/messages.ts - (NEW, Phase 1) typed runtime messages
- shared/utils.ts - dedupeKey, normalizeUrl, formatBytes, debounce
- shared/streamEngine.ts - (NEW, Phase F) pure stream engine: parseSegments, runEngine (concurrency/retry/ordered writes/progress/cancel, decrypt hook for AES-128 CBC), fetchWithRetry

## Tests
- tests/shared/ - unit tests for pure modules
- tests/popup/useResources.test.ts - unit tests for popup `?tabId=<n>` query resolution, scan/load lifecycle
- tests/popup/ResourceItem.test.ts - unit tests for `downloads.onChanged` numeric download ID tracking
- tests/popup/App.test.ts - unit tests for single `useResources` instance and `FilterBar` filtering
- tests/e2e/fixture/server.mjs - Phase 0 local HTTP fixture server (AES-128 encrypted /stream/encseg.ts + /stream/key.bin, 403 /stream/seg403.ts via /stream/fail.m3u8)
- tests/e2e/fixture/server.test.mjs - Node-native acceptance tests for fixture routes and direct startup
- tests/e2e/harness.ts - Phase 0 Playwright persistent-context harness (bundled Chromium, `openPage` tabId lookup, `openPopup(tabId)`)
- tests/e2e/popup.smoke.spec.ts - Phase 0 e2e smoke spec
- tests/e2e/stream-engine.spec.ts - Phase F renamed keep-alive spec: offscreen host stays alive (stream-engine) for 60s while dummy job ticks
- tests/e2e/fixtures.spec.ts - Phase F e2e specs: F4b (saved stream size/content/SHA-256/OPFS cleanup), F4C (AES sha256, 403 fail), F4D (cancel, popup close)
- tests/e2e/*.spec.ts - real-browser specs (positive assertions + `test.fail()` guard spec)

## Scripts
- scripts/check-build-output.mjs - fails build when stale pre-TS `offscreen` engine artifacts reappear in `.output/chrome-mv3`

## Docs
- docs/superpowers/specs/2026-11-30-maxdm-browser-extension-design.md - original spec (partly wrong, see AGENTS.md architecture rules)
- AGENTS.md / PLAN.md / PROGRESS.md / CODEMAP.md - this kit
