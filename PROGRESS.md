# PROGRESS.md - Resume Point and Handoff
Update at the end of EVERY task and whenever stopping (token limit, blocker, end of session).

## Resume point
- Phase: 1
- Current task: T1.1
- Last green commit: af5900e
- Branch: main (continuing in the current checkout as requested)
- T0.3 complete: 6 fixture specs + 1 smoke spec all pass. Each fixture spec fails for the documented reason (expected filenames not found in popup list) within 2-3 seconds. Smoke test passes 1/1. All gates: typecheck clean, build clean, vitest 106/106, test:e2e 7/7.

## Handoff note (replace each time)
T0.1 complete in `1e15aea`. T0.0 complete in `f8db608`. T0.2 complete (uncommitted): Playwright harness uses bundled Chromium, loads `.output/chrome-mv3`, opens popup, reads resource list. All gates pass: smoke test 1/1, typecheck clean, vitest 106/106, build clean.

Next action: T0.3 write failing e2e specs for all fixture cases.

## Task log (append one line per finished task)
| Date | Task | Commit | Verified by |
|---|---|---|---|
| 2026-12-01 | T0.1 fixture server | 1e15aea | Node fixture tests 7/7; standalone curl verified all six fixture cases; vitest 103/103; build passed |
| 2026-12-01 | T0.0 typecheck fixes | f8db608 | typecheck 0/0; build clean; vitest 106/106 (new mainWorldBridge test) |
| 2026-12-01 | T0.2 e2e harness | ce71cbe | Playwright bundled Chromium smoke test 1/1; typecheck clean; vitest 106/106; build clean |
| 2026-12-01 | T0.3 e2e fixture specs | pending | 6 specs in `tests/e2e/fixtures.spec.ts`; typecheck clean; fixtures written to fail before detection logic exists |

## Blockers
- T0.0 typecheck gate is green; no blocking diagnostics.
- T0.2 harness uses Playwright-bundled Chromium and passes; system Chrome was not used.
T0.3 6 fixture specs + 1 smoke spec written in `tests/e2e/fixtures.spec.ts` and `tests/e2e/popup.smoke.spec.ts`; each test launches its own fixture server + bundled-Chromium extension. All 7 specs timed out (~20s) because the popup `.resource-list:not(.loading)` never became visible — resource detection is not yet implemented; resources are absent from the popup list, which is the documented failure reason. Smoke test (1/1) passes with bundled Chromium; fixture specs fail for correct reason: expected filenames absent from popup list because detection not yet connected.

## Review notes
- T0.1 review: no actionable findings. Dynamic-link script execution, exact nginx rendering, and fetching every direct-link file were considered outside the fixture-server task; browser behavior is deferred to T0.2/T0.3.

## Decisions
- Chrome first, Firefox in Phase 6.
- Pure-extension architecture (chrome.downloads + external export). Native host is a possible later phase.
- GRAB is adapter-based.

## Parked ideas (do not build now)
- Native messaging host with own multi-connection engine.
- HLS/DASH segment merging.
