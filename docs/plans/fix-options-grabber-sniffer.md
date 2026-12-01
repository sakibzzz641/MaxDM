# Fix Options, Advanced Grabber, and Sniffer Pipeline

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement task-by-task after plan approval.

**Goal:** Build a complete functional Options page, fix the Advanced Grabber to import sniffed resources and crawl/extract files properly, and enhance the sniffer for Alist/SPA file managers.

**Architecture:** Keep existing WXT + Preact + TypeScript stack. Extend `shared/storage.ts` settings model, add `options/` entrypoint UI, upgrade `grabber/` to import tab resources and crawl pages, enhance `background.ts` + `content.ts` + `sniffer.ts` for Alist JSON API interception and MAIN-world script injection.

**Tech Stack:** WXT, Preact, TypeScript, Vitest, JSDOM, Chrome Extension APIs (storage, tabs, scripting, webRequest, downloads).

**Spec:** User requirements dated 2026-12-01; three main areas: Options page, Advanced Grabber, Sniffer/Alist support.

## Global Constraints

- Preserve existing `webRequest → classifyResource() → upsertResource()` classification path.
- Use `new URL(href, window.location.href).href` for relative DOM links.
- Observe `document.documentElement` with `childList`, `subtree`, `attributes` (debounced).
- Popup `Re-scan` must purge stale misclassified entries and re-classify via URL pathname.
- Keep `grabber.html`, `popup.html`, and existing styling behavior intact.
- All settings persisted via `shared/storage.ts` → `chrome.storage.local`.

## Review Focus

- Options page saves/loads all settings correctly, toast feedback works.
- Grabber `?url=...&tabId=...` loads existing tab resources on open, clears stale `Image` misclassifications.
- Grabber GRAB engine finds links from HTML, JSON API responses, clickable rows; supports Depth 0–2.
- Alist `/api/fs/list` (or similar) JSON intercepted in MAIN world; clickable rows/anchors yield `.mkv`, `.mp4`, `.zip`, `.apk` files.
- Sniffer re-classifies by URL pathname on Re-scan; stale `Image` entries removed.
- Both `.output/chrome-mv3` and `.output/firefox-mv2` build cleanly; all 101+ tests pass.

---

## Root Cause Findings (Current State)

1. **Options page**: Only renders `<div>MaxDM Options</div>` — no settings UI, no storage integration.
2. **Grabber GRAB**: `crawlEngine.ts` only fetches HTML and regex-extracts `href`/`src`. Does not:
   - Load already-sniffed resources for `tabId` from query param.
   - Intercept Alist-style JSON API responses (`/api/fs/list`).
   - Scan clickable table rows/anchors for extensionless SPA routes.
   - Use `chrome.scripting.executeScript` for active tab DOM access on demand.
3. **Sniffer/Alist**: `content.ts` runs isolated; cannot read `fetch`/`XHR` JSON responses. No MAIN-world script. No JSON body parsing for file arrays.
4. **Popup Re-scan**: Calls `sniffer:scan` but doesn't purge/re-classify existing tab resources before loading.

---

## Implementation Tasks

### Task 1 — Extend Settings Model & Storage
- **Files:** `shared/types.ts` (extend `Settings`), `shared/constants.ts` (add defaults), `shared/storage.ts` (ensure `getSettings`/`setSettings` handle new fields).
- **Settings to add:**
  - `theme: 'system' | 'light' | 'dark'` (exists)
  - `defaultDownloader: 'browser' | 'idm' | 'aria2c' | 'curl' | 'onedm'` (exists as `defaultExternalFormat`)
  - `autoSniff: boolean`, `minSizeBytes: number` (exist as `autoScan`, `minSizeBytes`)
  - `customExtensions: string[]`, `ignoredDomains: string[]` (new — use existing `allowlist`/`blocklist` or add dedicated)
  - `grabberDepth: 0 | 1 | 2`, `grabberFollowRedirects`, `grabberIncludeSubdomains` (move from grabber local state to shared settings)
- **Test:** `tests/shared/storage.test.ts` — round-trip all new fields.

### Task 2 — Build Complete Options Page (`entrypoints/options/`)
- **Files:** Create `entrypoints/options/components/` (SettingsPanel, ThemeToggle, DownloaderSelect, ExtensionsInput, DomainsInput, SaveButton, ResetButton, Toast), rewrite `App.tsx`, add `styles.css` (reuse popup variables).
- **UI Sections:**
  1. **Appearance** — Theme (Light/Dark/System) radio/segmented control.
  2. **Downloader** — Default External Downloader dropdown (Browser, IDM, 1DM, aria2c, cURL).
  3. **Sniffer** — Auto-sniff toggle, Minimum file size (number input + KB/MB helper).
  4. **Advanced** — Custom extensions (comma-separated input), Ignored domains (comma-separated input).
  5. **Actions** — `[Save Settings]` (calls `setSettings`, shows toast), `[Reset Defaults]` (confirm modal, then `setSettings(DEFAULT_SETTINGS)`).
- **Persistence:** All inputs bound to `useSettings()` hook (create in `entrypoints/options/hooks/useSettings.ts` mirroring popup's).
- **Test:** `tests/options/App.test.tsx` — render, change inputs, click Save, verify `storage.set` called.

### Task 3 — Upgrade Grabber: Import Tab Resources on Open
- **Files:** `entrypoints/grabber/App.tsx`, `entrypoints/grabber/hooks/useCrawlState.ts` (add `importTabResources`).
- **Logic:** On mount, parse `?url=...&tabId=...` from `window.location.search`. If `tabId` present, call `browser.runtime.sendMessage({ type: 'GET_RESOURCES', tabId })`, classify results (re-run `classifyResource` to fix `Image` → `Video` misclassifications), seed `crawlState.results`.
- **Stale cleanup:** Before seeding, filter out resources where `category === 'image'` but URL extension is video/audio/stream (re-classify via `classifyResource`).
- **Test:** `tests/grabber/import-tab-resources.test.tsx` — mock `GET_RESOURCES`, verify seeded resources appear in table.

### Task 4 — Grabber GRAB Engine: Real Crawling + Extraction
- **Files:** `shared/crawlEngine.ts` (major upgrade), `entrypoints/grabber/hooks/useCrawlState.ts`.
- **Requirements:**
  - **Depth 0**: Fetch target URL (via `fetch` with credentials), parse HTML (`href`, `src`, `data-*`), extract all media/file URLs via regex + DOM parser (reuse `sniffer.ts` logic).
  - **Depth 1–2**: Crawl same-domain sub-pages/folders (Alist directories). Follow pagination/load-more links.
  - **Alist JSON API**: Detect `/api/fs/list` (or similar) responses in network interception; parse file arrays (`name`, `path`, `size`, `is_dir`).
  - **Live progress**: `onProgress` callback updates `crawlState` with `queue.length`, `visited.size`, `results.length`, `errors[]`.
  - **Dedupe**: By normalized URL (strip tracking params).
  - **Filters**: Respect `enabledCategories`, `minSize`/`maxSize`, `includeKeywords`/`excludeKeywords`, `customExtensions`.
- **Test:** `tests/shared/crawlEngine.test.ts` — mock `fetch` returning HTML with links, verify extracted resources; mock Alist JSON response.

### Task 5 — Alist/SPA Sniffer: MAIN-World Script + JSON Interception
- **Files:** `entrypoints/content.ts`, `shared/sniffer.ts`, `entrypoints/background.ts`, `wxt.config.ts` (add `mainWorld` content script).
- **Approach:** Add a second content script with `world: 'MAIN'` (`entrypoints/mainWorld.ts`) that:
  - Overrides `fetch`/`XMLHttpRequest` to capture JSON responses.
  - Detects Alist `/api/fs/list` (and similar) endpoints; parses `content.data.files[]` for file objects.
  - Sends `sniffer:resource` messages for each file (with `url`, `filename`, `size` from JSON).
  - Also scans clickable table rows (`tr[data-path]`, `a[data-url]`, etc.) for extensionless routes.
- **Isolated script** (`content.ts`): Keep existing DOM scanner + MutationObserver; add listener for `sniffer:scan` from background.
- **Background:** Route `sniffer:resource` from MAIN world; classify & upsert.
- **Test:** `tests/sniffer/main-world-alist.test.ts` — mock `fetch` interception returning Alist JSON, verify resources emitted.

### Task 6 — Popup Re-scan: Purge + Re-classify
- **Files:** `entrypoints/popup/hooks/useResources.ts`.
- **Logic:** `rescan()` → call `sniffer:scan` → on completion, call `GET_RESOURCES` → for each resource, if `category === 'image'` but URL extension ∈ video/audio/stream, re-classify via `classifyResource` and `upsertResource` before `setResources`.
- **Clear List**: Keep existing `clearTabResources` (removes all for tabId).
- **Test:** `tests/popup/rescan-reclassify.test.tsx` — seed tab with misclassified `Image` resources, trigger rescan, verify re-classified to `Video`.

### Task 7 — Grabber UI Polish: Filters, Selection, Export
- **Files:** `entrypoints/grabber/components/` — verify `AdvancedFilterModal` (Min/Max Size, Duration, Keywords), `SelectionToolbar` (SELECT ALL), `ActionButtons` (DOWNLOAD N, Export Links IDM/1DM/aria2c/cURL/TXT), `ResultsTable` (checkboxes, file size, category badge).
- **Integration:** Ensure `useFilterEngine` and `useSelection` correctly compute `selectedCount`, `totalSelectedSize`, `filteredResources`.
- **Download:** `handleDownload` uses `browser.downloads.download` with headers.
- **Export:** Generate IDM/1DM/aria2c/cURL/TXT lines for selected resources.
- **Test:** `tests/grabber/ui.test.tsx` — render with mock resources, interact with filters/selection/export.

### Task 8 — Full Verification & Delivery
- **Run:** `npx vitest run` (all 101+ tests pass).
- **Run:** `npm run typecheck` (0 errors).
- **Run:** `npm run build` + `npm run build:firefox` (both clean).
- **Manual smoke:** Load extension in Chrome, open Options (save/load), open popup (Re-scan works), open Grabber with `?url=...&tabId=...` on test page (resources import + GRAB finds files).
- **Commit:** `git add -A && git commit -m "feat: complete Options, fix Grabber crawl & import, enhance Alist sniffer"` + `git push origin main`.

---

## File Map (New/Modified)

```
shared/
├── types.ts                    # extend Settings, add GrabberSettings to shared
├── constants.ts                # new defaults for customExtensions, ignoredDomains, grabberDepth
├── storage.ts                  # no logic change, just handles new fields
├── sniffer.ts                  # add JSON API detection helper (export for MAIN world)
├── crawlEngine.ts              # major upgrade: Alist JSON, depth crawl, progress
├── filterEngine.ts             # verify filters work with new fields
entrypoints/
├── options/
│   ├── App.tsx                 # complete settings UI
│   ├── main.tsx                # unchanged
│   ├── index.html              # unchanged
│   ├── styles.css              # new (reuse popup variables)
│   ├── components/
│   │   ├── SettingsPanel.tsx
│   │   ├── ThemeToggle.tsx
│   │   ├── DownloaderSelect.tsx
│   │   ├── ExtensionsInput.tsx
│   │   ├── DomainsInput.tsx
│   │   ├── SaveButton.tsx
│   │   ├── ResetButton.tsx
│   │   └── Toast.tsx
│   └── hooks/
│       └── useSettings.ts      # mirrors popup hook
├── grabber/
│   ├── App.tsx                 # importTabResources on mount, use updated crawlEngine
│   ├── hooks/
│   │   ├── useCrawlState.ts    # add importTabResources(tabId)
│   │   ├── useFilterEngine.ts  # unchanged
│   │   └── useSelection.ts     # fix selectAll, totalSelectedSize
│   └── components/             # verify existing components work
├── popup/
│   └── hooks/useResources.ts   # rescan purges + re-classifies
├── background.ts               # route MAIN-world sniffer:resource, GET_RESOURCES
├── content.ts                  # isolated DOM scanner + MutationObserver
└── mainWorld.ts                # NEW: MAIN-world fetch/XHR interception for Alist JSON
tests/
├── shared/
│   ├── storage.test.ts         # new fields round-trip
│   ├── crawlEngine.test.ts     # HTML + Alist JSON extraction
│   └── filterEngine.test.ts
├── options/
│   └── App.test.tsx            # render + save
├── grabber/
│   ├── import-tab-resources.test.tsx
│   └── ui.test.tsx
├── popup/
│   └── rescan-reclassify.test.tsx
└── sniffer/
    └── main-world-alist.test.ts
```

---

## Task Dependencies

```
Task 1 (Settings model) → Task 2 (Options UI) → Task 3 (Grabber import) → Task 4 (Grabber GRAB)
                                    ↘ Task 5 (MAIN-world sniffer) → Task 6 (Popup re-scan) → Task 7 (Grabber UI)
Task 8 (Verification) depends on all above.
```

All tasks use existing test infrastructure (Vitest + JSDOM). No new tooling required.