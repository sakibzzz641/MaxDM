# PLAN_v2.md - Evidence-based plan (replaces PLAN.md)
Source of truth: MAXDM_STATE_REPORT_v1.md (commit 92a8264). Every task cites the evidence line.
Rule for every task: write a failing test first, see it fail, fix, see it pass, commit locally.
Gates before every commit: typecheck, vitest, build:chrome, test:e2e (real output pasted in PROGRESS.md).

## Status facts (from the report, do not re-debate)
- Detection partly works: storage holds DOM/webRequest hits for every fixture page.
- Popup is the main visible failure: stuck on "Scanning for resources..." (Problem 1).
- Resources are lost by a read-modify-write race in upsertResource (Problem 2).
- GRAB does nothing: the returned `startCrawl` in useCrawlState.ts shadows the real one with a
  no-op onProgress, and the crawler is fetch-only (Problem 8).
- The 6 fixture specs are inverted (`not.toContain`) and pass trivially (Problem 9).
- `browser: 'all'` builds to .output/all-mv3 while e2e loads a stale .output/chrome-mv3 (Problem 9).

## Phase A - Make the tests honest (do first, nothing else)
- [ ] A1 Build pipeline: remove `browser: 'all'` from wxt.config.ts (Chrome only for now). Add
      `"pretest:e2e": "wxt build -b chrome"` so e2e always tests a fresh build. Keep build:firefox.
      Acceptance: after editing any source file, `npm run test:e2e` loads the new code.
- [ ] A2 Restore the ORIGINAL positive assertions from commit 63b22f8 in tests/e2e/fixtures.spec.ts
      (expect URL and category toContain). Restore original test names. Use a per-test random port
      and try/finally teardown. Add a guard spec expecting `definitely-not-present.mp4` marked
      `test.fail()`.
- [ ] A3 Popup `?tabId=<n>` query parameter (when absent, behave exactly as today). Harness opens the
      fixture page, gets its tabId via the service worker, opens popup.html?tabId=<n>.
      Wait condition = popup root renders in every state; never weaken assertions.
      Acceptance: smoke passes, guard passes, fixture specs FAIL for a documented reason
      (resource missing from list). Record each failure line in PROGRESS.md.

## Phase B - Core data path (each task turns specific e2e specs green)
- [ ] B1 Storage race (Problem 2): serialize upserts per tab through one writer (promise queue in
      the background); await every upsert; use storage.session for per-tab resources.
      Acceptance: /direct shows sample.mp4, guide.pdf and archive.zip (3 of 3).
- [ ] B2 Messaging (Problem 3,4): create shared/messages.ts (RESOURCE_FOUND, SCAN_NOW,
      GET_RESOURCES, CLEAR_TAB) and migrate all senders/receivers from the 'sniffer:*' strings.
      Delete BroadcastChannel from storage.ts. Popup live-updates through storage.onChanged
      (or a runtime message), not BroadcastChannel.
- [ ] B3 Popup (Problem 1,7): triggerScanAndLoad always ends loading even when scan fails;
      remove the activeTabId effect loop; FilterBar receives the filtered list from one single
      useResources instance so tabs/search really filter; fix ResourceItem downloads.onChanged
      (compare download id, not resource.id).
- [ ] B4 Classifier (Problem 6): fall back to candidate.filename extension; apply the min-size filter
      to the CLASSIFIED category (video/audio/archive only; never hide subtitles, manifests,
      small documents). Background: decide in onHeadersReceived using URL pathname extension OR
      Content-Type (do not drop at onBeforeRequest); use pathname-based extension checks, not
      `lowerUrl.includes('.ts')`. Add scripting.executeScript fallback when the content script
      is missing. Acceptance: /dynamic movie.mkv = video; /manifest m3u8 = video.
- [ ] B5 MAIN world (Problem 5): install fetch/XHR hooks immediately at document_start (no
      DOMContentLoaded wait). Alist handler: build `/d/<dir>/<name>` URLs from the request path +
      `name` (the response has no `path`); postMessage target origin must work on opaque
      origins. Remove fetch/XHR patching from shared/sniffer.ts (isolated world cannot see
      page traffic). Acceptance: /alist produces source 'alist-api' resources.
- [ ] B6 Fixture specs for dynamic, manifest, alist, autoindex, direct all green.

## Phase C - GRAB (Problem 8)
- [ ] C1 useCrawlState: delete the shadowing no-op `startCrawl`; return the real one that updates
      crawlState via onProgress and sets loading; implement stopCrawl (abort signal).
      AdvancedGrabberButton: correct URL (no double slash) and pass `tabId`.
      "ADD URLs" modal must actually add URLs.
- [ ] C2 Adapters (shared/adapters/): activeTab (scripting.executeScript on the source tab + import
      already-sniffed resources), alist (POST {origin}/api/fs/list, recurse by depth 0-2,
      `/d/<path>` URLs), directoryIndex (autoindex <a href>), staticHtml (last resort).
      Remove the forbidden `User-Agent` header from fetch. Verify the Alist API shape against the
      user's real Alist and record it in PROGRESS.md.
      Acceptance: e2e GRAB on /alist, /autoindex/, /dynamic returns the expected files at depth 0-2.

## Phase D - Downloads (Problem 7)
- [ ] D1 Never pass stored response headers to downloads.download. Add declarativeNetRequest
      permission and a session rule that sets Referer per download; clean up after.
      Acceptance: /referer-required downloads only through the rule.
- [ ] D2 Background size probe (HEAD, then Range bytes=0-0), concurrency 3.
- [ ] D3 Export IDM/1DM/aria2c/cURL/TXT with safe headers.

## Phase E - Polish
- [ ] E1 Options toast auto-dismiss and working onClose (Problem 8).
- [ ] E2 Floating download button, ad blocker, proxy support.
- [ ] E3 Firefox build.

## Test honesty rules (also copy into AGENTS.md)
1. Specs assert presence, never absence (`not.toContain` is forbidden for detection).
2. A spec may only be made stricter. Any change to an assertion needs a PROGRESS.md note with the reason.
3. Do not claim "pass" without pasting the raw output.
4. `test.fail()` is allowed only for the single guard spec.
