# PROGRESS.md - Resume Point and Handoff
Update at the end of EVERY task and whenever stopping (token limit, blocker, end of session).

## Resume point
- Phase: 0
- Current task: T0.1 (not started)
- Last green commit: (fill after first commit)
- Branch: main (use a worktree for risky tasks)

## Handoff note (replace each time)
Project state: extension builds and 101+ unit tests pass, but GRAB does not work in real Chrome.
Known root causes (from analysis, not yet fixed):
1. Mode 2 relied on static HTML fetch; SPA/Alist pages are JS-rendered.
2. Fetch/XHR wrapping was attempted from the isolated content script.
3. BroadcastChannel used between content script and background.
4. webRequest was excluded for Chrome.
5. Tests only use JSDOM mocks, so real-browser failures were invisible.
Next action: build the fixture server and e2e harness (Phase 0).

## Task log (append one line per finished task)
| Date | Task | Commit | Verified by |
|---|---|---|---|

## Blockers
(none)

## Decisions
- Chrome first, Firefox in Phase 6.
- Pure-extension architecture (chrome.downloads + external export). Native host is a possible later phase.
- GRAB is adapter-based.

## Parked ideas (do not build now)
- Native messaging host with own multi-connection engine.
- HLS/DASH segment merging.
