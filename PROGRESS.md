# PROGRESS.md - Resume Point and Handoff
Update at the end of EVERY task and whenever stopping (token limit, blocker, end of session).

## Resume point
- Phase: B (v2 plan)
- Current task: B1
- Last green commit: ecd186f
- Branch: main (continuing in the current checkout as requested)
- B3 complete: popup `?tabId` scan+load, always-end loading, removed `activeTabId` effect loop, single `useResources` instance + working `FilterBar`, `ResourceItem` `downloads.onChanged` numeric download id compare, and `ResourceItem` URL/category DOM attributes. Gates: typecheck clean, vitest 114/114, build:chrome clean, test:e2e 6/8 passed (direct, manifest, Alist, autoindex turned green; guard + smoke pass; dynamic fails on `"video"` vs `["other"]`; referer-protected fails on `[]`).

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
| 2026-12-01 | B3 popup scan/filter/downloadId | pending | typecheck clean; vitest 114/114; build:chrome clean; test:e2e 6/8 passed (direct, manifest, Alist, autoindex turned green; dynamic fails `other` vs `video`; referer fails `[]`) |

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
- GRAB is adapter-based.

## Parked ideas (do not build now)
- Native messaging host with own multi-connection engine.
- HLS/DASH segment merging.
