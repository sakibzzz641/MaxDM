# Runtime Pipeline Bug Fix Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement task-by-task after plan approval.

**Goal:** Ensure spoofed request metadata cannot misclassify known file extensions, and dynamically rendered Alist/SPA file links are detected and visible after popup scans.

**Architecture:** Keep the existing background → content script → sniffer → classifier → storage → popup flow. Parse extensions from URL pathnames (and detected filenames when an SPA href is extensionless), never derive categories from webRequest request type, await scan persistence, then load resources for the active tab.

**Tech Stack:** TypeScript, WXT browser APIs, Preact, Vitest, JSDOM.

**Spec:** User request dated 2026-12-01; end-to-end bugs: spoofed `.m3u8` classification and Alist/SPA directory scanning.

## Global Constraints

- Preserve the existing `webRequest → classifyResource() → upsertResource()` classification path.
- Use `new URL(href, window.location.href).href` for relative DOM links.
- Observe `document.documentElement` with `childList`, `subtree`, and `attributes`, using a debounce.
- On popup open and manual re-scan, scan the active tab before refreshing that tab’s stored resources.
- Keep `grabber.html` and existing popup styling behavior intact.

## Review Focus

- URL extension followed by query/fragment and spoofed image/octet MIME → extension category must win.
- Extensionless Alist href with visible filename ending in a known extension → candidate carries resolved href and filename, and is classified by filename extension.
- Relative links must resolve against the current page URL; invalid/non-HTTP links must not become resources.
- Repeated mutations must debounce and observer cleanup must prevent scans after stop.
- Restricted active tabs or missing content scripts must not crash the popup or background.

---

## Root Cause Findings

1. `classifyResource()` currently splits the entire URL on `.`. For `index.m3u8?token=…`, its extension key is `m3u8?token=…`, so it falls back to spoofed `image/png` MIME and produces `image`.
2. `background.ts` passes network candidates through `classifyResource()` and does not currently use `details.type` for category. Keep this invariant and add a regression case with `type: 'image'` plus spoofed image MIME.
3. `shared/sniffer.ts` examines file extensions in href strings and resolves them, but misses anchors whose route href is extensionless while visible filename text ends in a known extension. Popup scan/load is also not sequenced: it starts a scan but may refresh storage before the scan’s upserts finish.

## Implementation Tasks

### Task 1 — URL/filename extension classification
- Add Vitest cases in `tests/shared/classifier.test.ts` for webRequest-like `.m3u8?…` with `type: 'image'` and `mime: 'image/png'`, plus an extensionless route whose filename is `…mkv`.
- Verify the cases fail before the production fix.
- In `shared/classifier.ts`, extract the final extension from `new URL(candidate.url).pathname`; fall back to `candidate.filename` extension when the URL has none. Preserve magnet URL handling and MIME fallback for unknown extensions.
- Run the focused classifier tests.

### Task 2 — Alist/SPA DOM extraction
- Add JSDOM tests in `tests/shared/sniffer.test.ts` for relative `.mkv` hrefs, extension-bearing visible anchor text with extensionless href, data attributes, and async node insertion after `start()`.
- Verify the new missing-behavior tests fail before changing `shared/sniffer.ts`.
- Scan anchors when either href or trimmed visible text ends with a supported extension; resolve hrefs against `window.location.href`, preserve the visible filename in the candidate, and inspect existing media/data attributes.
- Observe `document.documentElement` with debounced rescans; disconnect observer and cancel timer on `stop()`.
- Run focused sniffer tests.

### Task 3 — Reliable popup/background scan round trip
- Change popup/background scan messages to explicit `SCAN_NOW` and `GET_RESOURCES` requests containing active `tabId`.
- Background sends `SCAN_NOW` to the content script, classifies and awaits all resulting upserts, and safely returns an empty result for inaccessible tabs. `GET_RESOURCES` returns stored resources for the specified tab.
- On popup open and `[↻ Re-scan]`, await `SCAN_NOW`, then request `GET_RESOURCES` and update the visible list. Keep the button in the popup header.
- Add test coverage for scan-before-load sequencing where the current test harness supports the browser message boundary; otherwise keep message behavior testable through extracted helpers.

### Task 4 — Full verification and delivery
- Run `npx vitest run`.
- Run `npm run typecheck` and resolve all errors.
- Run `npm run build` and `npm run build:firefox`; verify both output manifests and popup/grabber HTML assets.
- Check `git status`, review the complete diff (including pre-existing pending edits), then stage all changes, commit as `fix: resolve webRequest video classification and SPA directory scanning`, and push `origin main` only if the full verification gates pass.
