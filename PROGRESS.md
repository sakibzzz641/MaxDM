# PROGRESS.md - Resume Point and Handoff
Update at the end of EVERY task and whenever stopping (token limit, blocker, end of session).

## Resume point
- Phase: 0
- Current task: T0.2 (not started)
- Last green commit: (pending task/phase commit)
- Branch: main (continuing in the current checkout as requested)

## Handoff note (replace each time)
T0.1 implemented: the fixture server serves direct MP4/PDF/ZIP links, dynamically inserted extensionless MKV links, an XHR-requested tokenized HLS manifest with spoofed image/png MIME, fake Alist list/file endpoints, an autoindex page, and a Referer-protected endpoint. `node --test tests/e2e/fixture/server.test.mjs` passes 7 tests; standalone `curl` requests verified all six cases.

Verification snapshot: `npx vitest run` passes (103 tests) and `npm run build` passes. `npm run typecheck` fails with seven diagnostics in existing untouched files (`entrypoints/grabber/hooks/useCrawlState.ts` and `entrypoints/mainWorld.content.ts`); these are not attributed to T0.1.
Next action: implement T0.2 Playwright persistent-context harness and popup resource-list helper.

## Task log (append one line per finished task)
| Date | Task | Commit | Verified by |
|---|---|---|---|
| 2026-12-01 | T0.1 fixture server | pending | Node fixture tests 7/7; standalone curl verified all six fixture cases; vitest 103/103; Chrome build passed; typecheck fails on seven diagnostics in untouched files |

## Blockers
- T0.2 is blocked by managed system Chrome policy: `chrome://extensions` reports Developer mode is disabled by an administrator, and the extension is not loaded despite Playwright's `--load-extension` arguments. Do not attempt to bypass the policy; resume when an authorized test browser/profile is available.
Phase gate `npm run typecheck` fails with seven diagnostics in existing files (`entrypoints/grabber/hooks/useCrawlState.ts` and `entrypoints/mainWorld.content.ts`); these are not attributed to T0.1. T0.1 acceptance, tests, and build are all green.

## Review notes
- T0.1 review: no actionable findings. Dynamic-link script execution, exact nginx rendering, and fetching every direct-link file were considered outside the fixture-server task; browser behavior is deferred to T0.2/T0.3.

## Decisions
- Chrome first, Firefox in Phase 6.
- Pure-extension architecture (chrome.downloads + external export). Native host is a possible later phase.
- GRAB is adapter-based.

## Parked ideas (do not build now)
- Native messaging host with own multi-connection engine.
- HLS/DASH segment merging.
