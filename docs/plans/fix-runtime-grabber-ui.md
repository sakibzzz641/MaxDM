# Fix Runtime Grabber & UI Issues

## Root Cause Summary (from systematic debugging)

| # | Issue | Root Cause |
|---|-------|------------|
| 1 | Advanced Grabber `ERR_FILE_NOT_FOUND` | `AdvancedGrabberButton.tsx` uses `browser.runtime.getURL('grabber/index.html')` but WXT outputs `grabber.html` at root |
| 2 | Popup unstyled (CSS missing) | `entrypoints/popup/styles.css` is only `@unocss;` (8 bytes) — no utility classes used in JSX, so UnoCSS generates nothing. Popup uses semantic classes (`app`, `btn`, `header`) with zero CSS rules. |
| 3 | Auto-Grab detects 0 on streaming/directory sites | (a) Content script `allFrames: true` ✓ already set. (b) **Missing MAIN-world sniffer** — isolated content script cannot intercept page's `fetch`/`XHR`. Need `webRequest` API in background + `webRequest` permission. (c) No scan trigger when popup opens. |
| 4 | Chrome runtime errors ("Could not establish connection") | `background.ts` is empty. No `webRequest` listener. Content script may not inject on `chrome://` pages → `browser.tabs.sendMessage` fails silently. |

---

## Fix Plan

### Phase 1: Fix Advanced Grabber URL (Issue #1)
- [ ] **Edit `entrypoints/popup/components/AdvancedGrabberButton.tsx`**: Change `grabber/index.html` → `grabber.html`
- [ ] Verify rebuild opens Advanced Grabber correctly

### Phase 2: Fix Popup & Grabber Styling (Issue #2)
- [ ] **Option A (Recommended)**: Add UnoCSS utility classes to popup JSX (`flex`, `p-4`, `bg-base-100`, etc.) so UnoCSS generates utility CSS
- [ ] **Option B (Fallback)**: Write hand-crafted CSS like grabber (`styles.css` with semantic rules + CSS variables for theming)
- [ ] Ensure popup dimensions: `width: 420px`, `min-height: 480px` (currently 380×200)
- [ ] Apply same dark/light theme variables as grabber (`--bg-primary`, `--text-primary`, `--border-color`, `--accent-color`)
- [ ] Verify rebuild shows styled popup in both themes

### Phase 3: Fix Auto-Grab Detection (Issue #3)
- [ ] **Add `webRequest` permission** to manifest (already has `host_permissions: ['<all_urls>']`)
- [ ] **Implement `webRequest` listeners in `background.ts`** for `onBeforeRequest` / `onHeadersReceived` to capture real network requests per `tabId` (`.m3u8`, `.mpd`, `.mp4`, `.mkv`, `.webm`, `.mp3`, `.srt`, `.vtt`, direct downloads)
- [ ] **Emit captured candidates to storage** per tabId (reuse `upsertResource`)
- [ ] **Add content script trigger**: When popup opens, send message to active tab to run `scanDOM()` immediately (already onBroadcast exists)
- [ ] **Add `all_frames: true`** — already present in manifest ✓

### Phase 4: Eliminate Runtime Errors (Issue #4)
- [ ] **Implement `background.ts`**: Add `webRequest` listeners + `browser.runtime.onMessage` handler for popup→content communication
- [ ] **Add error guards** in popup `useResources.ts`: catch `browser.tabs.query` / `browser.tabs.sendMessage` errors on `chrome://` pages
- [ ] **Add content script guard**: Skip sniffer initialization on `chrome://`, `edge://`, `about:` URLs

### Phase 5: Build & Verify
- [ ] `npm run build:chrome` → clean build
- [ ] `npm run build:firefox` → clean build
- [ ] `npm run test:run` → all tests pass
- [ ] Manual smoke test: load extension, open popup, click Advanced Grabber, verify resources detected on test page
- [ ] `git add -A && git commit -m "fix: ..." && git push origin main`

---

## Testing Strategy (TDD)

| Test File | What to Add/Update |
|-----------|-------------------|
| `tests/popup/AdvancedGrabberButton.test.tsx` | New: test URL construction points to `grabber.html` |
| `tests/shared/sniffer.test.ts` | Extend: test MAIN-world sniffing via `webRequest` mock |
| `tests/integration/grabber-detection.test.ts` | New: integration test for streaming/directory detection |
| `tests/shared/storage.test.ts` | Extend: verify per-tabId isolation works with webRequest |

---

## Files to Modify

```
entrypoints/popup/components/AdvancedGrabberButton.tsx   # Fix #1
entrypoints/popup/styles.css                              # Fix #2
entrypoints/popup/index.html                              # Fix #2 (dimensions)
entrypoints/popup/App.tsx / components/*.tsx              # Fix #2 (utility classes)
entrypoints/background.ts                                 # Fix #3, #4
wxt.config.ts                                             # Fix #3 (webRequest permission)
entrypoints/content.ts                                    # Fix #3, #4 (guards)
entrypoints/popup/hooks/useResources.ts                   # Fix #3, #4 (trigger scan, guards)
```

---

## Acceptance Criteria

1. **Advanced Grabber** opens at `chrome-extension://<id>/grabber.html?url=...` with zero errors
2. **Popup** renders with modern dark/light styling, `420×480px`, all buttons styled
3. **Advanced Grabber** renders with existing hand-crafted styling (already works)
4. **Auto-Grab** detects `.m3u8`, `.mpd`, `.mp4`, `.mkv`, `.webm`, `.mp3`, `.srt`, `.vtt`, direct downloads on streaming sites and directory indexes
5. **Zero** "Could not establish connection" errors in console on any page
6. Both `.output/chrome-mv3` and `.output/firefox-mv2` rebuild cleanly
7. All tests pass (`npm run test:run`)
8. Changes pushed to `origin main`