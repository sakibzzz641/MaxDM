# PROGRESS.md - Resume Point and Handoff
Update at the end of EVERY task and whenever stopping (token limit, blocker, end of session).

## Resume point
- Phase: 0
- Current task: T0.0 (typecheck errors; in progress)
- Last green commit: 1e15aea
- Branch: main (continuing in the current checkout as requested)

## Handoff note (replace each time)
T0.1 remains complete in commit `1e15aea`. Current task T0.0 is to resolve all seven TypeScript diagnostics before any further commits. Root causes identified: the `GET_RESOURCES` response crosses the runtime messaging boundary without preserved resource typing; the MAIN-world script calls `chrome.runtime` despite the project rule that MAIN-world code must communicate only through `window.postMessage`; Alist candidates use a source literal omitted from `ResourceCandidate['source']`.

T0.2 previously failed under managed system Chrome. Per user correction, do not use that browser; use Playwright-bundled Chromium installed with `npx playwright install chromium`, and report the exact error if it refuses to load the extension.
Next action: test-first fixes for T0.0; no commit until `npm run typecheck` passes.

## Task log (append one line per finished task)
| Date | Task | Commit | Verified by |
|---|---|---|---|
| 2026-12-01 | T0.1 fixture server | 1e15aea | Node fixture tests 7/7; standalone curl verified all six fixture cases; vitest 103/103; build passed |

## Blockers
- T0.2 system-Chrome attempt is superseded: user directed that only Playwright-bundled Chromium be used. Do not use or bypass managed system Chrome policy.
- T0.0 typecheck is a hard gate: `npm run typecheck` currently fails with seven diagnostics in `entrypoints/grabber/hooks/useCrawlState.ts` and `entrypoints/mainWorld.content.ts`. No further commits until it passes.

## Review notes
- T0.1 review: no actionable findings. Dynamic-link script execution, exact nginx rendering, and fetching every direct-link file were considered outside the fixture-server task; browser behavior is deferred to T0.2/T0.3.

## Decisions
- Chrome first, Firefox in Phase 6.
- Pure-extension architecture (chrome.downloads + external export). Native host is a possible later phase.
- GRAB is adapter-based.

## Parked ideas (do not build now)
- Native messaging host with own multi-connection engine.
- HLS/DASH segment merging.
