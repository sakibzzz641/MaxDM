# AGENTS.md - MaxDM Rules (read first, every session)

## Mission
Make the MaxDM Chrome extension (WXT + Preact + TypeScript, MV3) actually work in a real browser:
detect media/files, GRAB them from SPA/Alist/directory sites, and download them.
"Tests pass" is NOT done. "Works in real Chrome against the e2e fixture" is done.

## Session start (mandatory, in order)
1. Read AGENTS.md, PROGRESS.md, then PLAN.md. Read CODEMAP.md only for files you will touch.
2. Do NOT re-read the whole codebase. Use CODEMAP.md.
3. Run `git status` and `git log --oneline -5`. If the tree is dirty, finish or stash before starting.
4. Continue from the "Resume point" in PROGRESS.md.

## Skill routing (use the superpowers skill when the trigger matches)
| Trigger | Skill |
|---|---|
| Starting a new task whose design is unclear | superpowers:brainstorming |
| Turning a design into steps | superpowers:writing-plans |
| Implementing a task from PLAN.md | superpowers:executing-plans |
| Task has independent sub-parts | superpowers:subagent-driven-development |
| Writing any new behavior or fixing a bug | superpowers:test-driven-development |
| Any bug, failing test, or "it does not work" | superpowers:systematic-debugging |
| About to say "done" / commit / push | superpowers:verification-before-completion |
| Finished a task or phase | superpowers:requesting-code-review |
| Phase complete, ready to merge | superpowers:finishing-a-development-branch |
| Need isolation for risky work | superpowers:using-git-worktrees |
| 2+ unrelated failures at once | superpowers:dispatching-parallel-agents |
If a skill is not installed, follow the same discipline manually and note it in PROGRESS.md.

## Architecture rules (hard constraints)
- Content script runs in the ISOLATED world. It cannot wrap page fetch/XHR.
  Page-level interception MUST be a separate script with `world: 'MAIN'`, run_at document_start.
- MAIN world -> isolated content script: `window.postMessage` with a unique source tag.
  Isolated content script -> background: `browser.runtime.sendMessage`.
  NEVER use BroadcastChannel between content script and background/popup (different origins).
- Detection uses non-blocking `webRequest.onHeadersReceived` in Chrome too (MV3 allows non-blocking).
- Classification: extension from `new URL(url).pathname` first, then filename, then Content-Type.
  Never classify from webRequest `details.type`.
- Mode 2 (GRAB) is adapter-based: ActiveTab DOM adapter, Alist API adapter, Directory-index adapter,
  generic static-HTML adapter. A page-fetch-only crawler is NOT acceptable for SPA sites.
- `chrome.downloads.download` cannot set Referer/Cookie headers. Use a DNR session rule
  (`modifyHeaders`) to set Referer before the download starts. Cookies are sent by the browser.
- Size probing runs in the background with host permissions (no `no-cors`). Use HEAD, fall back to
  `Range: bytes=0-0` and parse `Content-Range`.
- Min-size filter applies only to video, audio, archive. Never hide subtitles, manifests, small docs.
- If the content script is missing in a tab, fall back to `scripting.executeScript`.
  Never let a missing receiver throw "Could not establish connection".
- Target Chrome only until Phase 6 is done. Firefox comes after.

## Definition of done (per task)
1. Failing test written first (unit and/or e2e), seen failing.
2. Minimal code to pass.
3. `npx vitest run` green, `npm run typecheck` clean, `npm run build` clean.
4. For anything user-visible: `npm run test:e2e` green against the real-Chrome fixture.
5. PROGRESS.md and CODEMAP.md updated.
6. One git commit per task: `type(scope): message`. Do not push unless PLAN.md says so.

## Hard rules
- All project files (code, comments, docs, README, commit messages) are in English only.
- No scope creep. Do only the current task in PLAN.md. Park ideas in PROGRESS.md "Parked ideas".
- Never delete tests to make them pass. Never mock away the thing the task is about.
- If blocked twice on the same error, stop, write the blocker in PROGRESS.md, and follow
  superpowers:systematic-debugging. Do not guess-patch.
- Never reuse a file name for a rewritten helper script; create a new versioned file.
- Never push. Only commit locally.

Definition of done: A task that only adds failing specs is complete only when the specs run and fail for the documented reason.