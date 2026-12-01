# PROGRESS.md - Resume Point and Handoff
Update at the end of EVERY task and whenever stopping (token limit, blocker, end of session).

## Resume point
- Phase: F part 1 + F3 + F4a + F4b complete. Referer regression fixed. Engine moved to TS offscreen entrypoint importing shared/hls.ts + shared/streamEngine.ts (no duplicate parser). Engine unit tests (137 vitest) + F4b e2e spec (5 segments, 0x47) green. F4c/F4d not started.
- Current task: F0/F1/F2 done; awaiting next instruction. Do not start Phase C.
- Last green commit: 094c498
- Branch: main
- B4 complete: classifier prefers pathname/filename/content-disposition extension before MIME; plain `text/html` no longer classified as downloadable document noise; background uses `onHeadersReceived` decisioning with tracked ext/MIME/non-other guard, min-size only for `video/audio/archive` and only when size is known (alist/dom/crawl exempt), and scan fallback via `scripting.executeScript`.
- B1 complete: per-tab serialized upsert/clear/reclassify queue in `shared/storage.ts`, all upserts awaited in background paths, per-tab resources moved to `storage.session` with legacy local migration; `GET_RESOURCES` now waits for tab queue before reclassifying. **B1 status: done.**
- B5 complete: `/alist-spa` fixture/spec added (fails before B5 behavior, passes after); MAIN-world hooks installed at `document_start` and Alist handler builds `/d/<dir>/<name>` from request path + `name` when response lacks `path`; fetch/XHR patching removed from `shared/sniffer.ts`.
- Phase F appended to `PLAN.md` with order `B -> F -> C -> D -> E`; no Phase F implementation started.

## Handoff note (replace each time)
B3 complete: popup no longer gets stuck on "Scanning for resources...", FilterBar filters `ResourceList` from a single `useResources()` instance, `ResourceItem` tracks numeric `downloadId` in `downloads.onChanged`, and `background.ts` honors explicit `message.tabId` on `sniffer:scan`. Four fixture specs (`direct`, `manifest`, `Alist`, `autoindex`) turned green alongside `smoke` and `guard`.

Next action: B1 serialize `upsertResource` per tab through one promise queue in the background, await every upsert, and move per-tab resources to `storage.session`.

## Task log (append one line per finished task)
| Date | Task | Commit | Verified by |
|---|---|---|---|
| 2026-12-01 | T0.1 fixture server | 1e15aea | Node fixture tests 7/7; standalone curl verified all six fixture cases; vitest 103/103; build passed |
| 2026-12-01 | T0.0 typecheck fixes | f8db608 | typecheck 0/0; build clean; vitest 106/106 (new mainWorldBridge test) |
| 2026-12-01 | T0.2 e2e harness | ce71cbe | Playwright bundled Chromium smoke test 1/1; typecheck clean; vitest 106/106; build clean |
| 2026-12-01 | T0.3 e2e fixture specs (fixed) | 0166445 | typecheck clean; vitest 110/110; build & build:chrome clean; test:e2e: smoke 1/1 pass, guard 1/1 expected fail, 6/6 fixture specs fail on `toContain` |
| 2026-12-01 | A1 build pipeline | ecd186f | removed `browser: 'all'` in `wxt.config.ts`, added `pretest:e2e` in `package.json`; `npm run build` outputs only `.output/chrome-mv3`; typecheck clean; vitest 110/110 |
| 2026-12-01 | B3 popup scan/filter/downloadId | d072052 | typecheck clean; vitest 114/114; build:chrome clean; test:e2e 6/8 passed |
| 2026-12-01 | Harness/dev browser isolation | 5dd07b8 | typecheck clean; vitest 114/114; build:chrome clean; test:e2e 6/8 (dynamic+referer fail) |
| 2026-12-01 | B4 classifier/background decisioning | 1dba70a | typecheck clean; vitest 118/118; build:chrome clean; e2e dynamic/referer turned green in subsequent runs |
| 2026-12-01 | B1 per-tab queue + session storage | fecb7cb | typecheck clean; vitest 118/118; build:chrome clean |
| 2026-12-01 | B5 alist-spa + main-world hooks | a12da15 | alist-spa spec passed isolated; typecheck clean; vitest 118/118; build:chrome clean |
| 2026-12-01 | Phase F plan append | 1a3b9fd | PLAN.md updated to `B -> F -> C -> D -> E`; no Phase F implementation |
| 2026-12-01 | Manifest flake root-cause fix | 094c498 | Removed in-memory `pendingRequests` gate; `onHeadersReceived` decides from details alone; added `performance.getEntriesByType` recovery in scan path; exempted manifests from min-size filter; 5x full e2e 9 passed each; typecheck clean; vitest 121/121; build clean |

## Blockers
- T0.0 typecheck gate is green; no blocking diagnostics.
- T0.2 harness uses Playwright-bundled Chromium and passes; system Chrome was not used.
- T0.3 e2e failure lines (`npm run test:e2e`):
  - `direct links page`: `Error: expect(received).toContain(expected) // Expected value: "http://127.0.0.1:49911/files/sample.mp4", Received array: []`
  - `dynamic links page`: `Error: expect(received).toContain(expected) // Expected value: "http://127.0.0.1:49914/files/movie", Received array: []`
  - `manifest page`: `Error: expect(received).toContain(expected) // Expected value: "http://127.0.0.1:49919/media/index.m3u8?token=1", Received array: []`
  - `Alist page`: `Error: expect(received).toContain(expected) // Expected value: "http://127.0.0.1:58757/d/video.mkv", Received array: []`
  - `autoindex page`: `Error: expect(received).toContain(expected) // Expected value: "http://127.0.0.1:49613/autoindex/report.pdf", Received array: []`
  - `referer-protected endpoint`: `Error: expect(received).toContain(expected) // Expected value: "http://127.0.0.1:51276/referer-required", Received array: []`

## Review notes
- T0.1 review: no actionable findings. Dynamic-link script execution, exact nginx rendering, and fetching every direct-link file were considered outside the fixture-server task; browser behavior is deferred to T0.2/T0.3.

## Decisions
- Chrome first, Firefox in Phase 6.
- Pure-extension architecture (chrome.downloads + external export). Native host is a possible later phase.
- The /allowed-page fixture anchor carries a `download` attribute because plain extensionless anchors are treated as navigation (F0 noise rule). Click-triggered downloads are recorded via main_frame/sub_frame Content-Disposition attachment or octet-stream, and/or chrome.downloads.onCreated.
- GRAB is adapter-based.

## Parked ideas (do not build now)
- Native messaging host with own multi-connection engine.
- HLS/DASH segment merging.
