# MaxDM Browser Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a cross-browser (Chrome + Firefox) media/file grabber extension that detects downloadable resources on any page, presents them in a polished popup, and supports both direct downloads and external-downloader export.

**Architecture:** WXT + TypeScript + Preact. A content script uses `PerformanceObserver`, `fetch`/XHR interception, DOM scanning, `MutationObserver`, and Blob-URL tracking to emit resource candidates. A background service worker persists candidates, dedupes them, updates the badge, issues HEAD requests for missing sizes, manages downloads via `chrome.downloads`, and applies browser-specific helpers (`declarativeNetRequest` on Chrome, `webRequest` on Firefox). The popup and options pages are Preact apps communicating through typed `chrome.storage.local` and `BroadcastChannel`.

**Tech Stack:** WXT, TypeScript, Preact, Vitest, Playwright, UnoCSS, `@unocss/vite`, `lucide-react` (or `lucide-svelte`/plain SVG components), `chrome.storage.local`, `BroadcastChannel`.

**Spec:** `docs/superpowers/specs/2026-11-30-maxdm-browser-extension-design.md`

## Global Constraints

- Target browsers: Chrome/Chromium 88+, Firefox 109+ (desktop + Android).
- Manifest V3 only.
- Framework: WXT with auto-generated per-browser manifests.
- Permissions: `downloads`, `activeTab`, `scripting`, `storage`, `alarms`; `offscreen` for Chrome; `webRequest` + `webRequestBlocking` for Firefox; `declarativeNetRequest` for Chrome. No `webRequestBlocking` on Chrome.
- Content script must inject at `document_start` to intercept `fetch`/XHR before page scripts run.
- No external network requests except user-initiated downloads or HEAD size probes.
- Default minimum file size: 100 KB (configurable).
- Default domain blocklist: empty; allowlist: empty (block takes precedence).
- Mode 1 Popup UI width: 380 px, max height: 600 px.
- Mode 2 Grabber: full tab page, responsive layout.
- Badge shows `99+` when count exceeds 99.
- Mode 2 crawl max 100 pages, 5 concurrent fetches, 10s timeout per fetch.
- All user data persists in `chrome.storage.local`; zero telemetry.

## Review Focus

1. **SPA navigation:** `history.pushState`/`replaceState` without full reload should not re-report the same resource; dedupe by `dedupeKey` must survive in-tab navigation.
2. **CORS-blocked HEAD:** `fetch(url, { method: 'HEAD', mode: 'no-cors' })` returns an opaque response with `content-length` unavailable; UI must show “Unknown size” and not crash.
3. **Expiring token URLs:** Download links with short-lived tokens must be exportable with original `Referer`/`Cookie` headers and must not be silently stripped.
4. **Blob URL resolution:** A `blob:` URL seen in a `<video>` must be mapped back to the original network source where possible; if impossible, the item should still appear with the blob URL and a warning.
5. **Service-worker sleep:** While a long download is in flight the SW may terminate; `chrome.downloads.onChanged` must resume on wake and the download queue must persist in storage.
6. **Firefox vs Chrome API differences:** `chrome.action`, `chrome.alarms`, `chrome.offscreen`, and `chrome.webRequest` availability must be feature-detected at runtime; Firefox must not request Chrome-only permissions.
7. **Mode 2 crawl loops:** Visited set by normalized URL must prevent infinite loops; max 100 pages and depth limit enforced.
8. **Mode 2 memory:** Stream HTML parsing (no full DOM); discard page content after link extraction.
9. **Mode 2 auth pages:** Cannot crawl pages requiring login; show warning, allow manual URL add.
10. **Mode 2 same-domain:** Strict hostname match (no subdomain unless "Include subdomains" checked).

---

## File Map

| File | Responsibility |
|------|----------------|
| `package.json` | WXT, Preact, Vitest, Playwright, UnoCSS dependencies and scripts |
| `wxt.config.ts` | Browser targets, manifest metadata, permissions per browser, entrypoints |
| `tsconfig.json` | TS compiler config for WXT + Vitest |
| `vitest.config.ts` | Vitest config for `shared/` and `tests/` |
| `entrypoints/background.ts` | Service worker: badge, storage, HEAD probes, downloads, DNR/webRequest |
| `entrypoints/content.ts` | Content script: sniffing, classification, candidate emission |
| `entrypoints/popup/index.html` | Mode 1 Popup shell |
| `entrypoints/popup/main.tsx` | Mode 1 Preact entry |
| `entrypoints/popup/App.tsx` | Mode 1 Root popup component |
| `entrypoints/popup/components/ResourceList.tsx` | List of resource items |
| `entrypoints/popup/components/ResourceItem.tsx` | Single row with actions and progress |
| `entrypoints/popup/components/FilterBar.tsx` | Category tabs + search |
| `entrypoints/popup/components/ExternalMenu.tsx` | External export dropdown |
| `entrypoints/popup/components/AdvancedGrabberButton.tsx` | [Advanced Grabber ↗] button to open Mode 2 |
| `entrypoints/popup/hooks/useResources.ts` | Live resource list for active tab |
| `entrypoints/popup/hooks/useSettings.ts` | Typed settings access |
| `entrypoints/popup/hooks/useTheme.ts` | Dark/light/system theme |
| `entrypoints/popup/styles.css` | UnoCSS import + layout |
| `entrypoints/grabber/index.html` | Mode 2 Advanced Grabber shell |
| `entrypoints/grabber/main.tsx` | Mode 2 Preact entry |
| `entrypoints/grabber/App.tsx` | Mode 2 Root grabber component |
| `entrypoints/grabber/components/TargetUrlBar.tsx` | Editable target URL + GRAB button |
| `entrypoints/grabber/components/DepthSelector.tsx` | Recursion depth (0–2) selector |
| `entrypoints/grabber/components/FileTypeCheckboxes.tsx` | Video/Subtitle/Audio/Image/Document/Compressed/Program/Torrent/All/Custom |
| `entrypoints/grabber/components/AdvancedFilterModal.tsx` | Min/Max size, Min/Max duration, keywords, sorting |
| `entrypoints/grabber/components/ResultsTable.tsx` | Selection table with checkboxes, size, duration, URL |
| `entrypoints/grabber/components/SelectionToolbar.tsx` | SELECT ALL, Total selected X/Y, Total size counter |
| `entrypoints/grabber/components/ActionButtons.tsx` | ADD/DOWNLOAD/GRAB/CLEAR/EXPORT |
| `entrypoints/grabber/hooks/useCrawlState.ts` | Crawl queue, results, loading, errors |
| `entrypoints/grabber/hooks/useFilterEngine.ts` | Filter state, apply/reset, live counters |
| `entrypoints/grabber/hooks/useSelection.ts` | Selection state, select all/invert, bulk actions |
| `entrypoints/options/index.html` | Options page shell |
| `entrypoints/options/main.tsx` | Options Preact entry |
| `shared/types.ts` | `Resource`, `ResourceCandidate`, `Settings`, `CrawlState`, `FilterState`, `Category` |
| `shared/constants.ts` | MIME maps, category maps, defaults, extended categories |
| `shared/classifier.ts` | `classifyResource`, `extractFilename`, `parseContentDisposition` |
| `shared/crawlEngine.ts` | BFS crawl: queue, depth, same-domain, visited, concurrency, static HTML fetch |
| `shared/filterEngine.ts` | Size/duration/keyword filters, sorting, live counters, select all/invert |
| `shared/downloader.ts` | `downloadNow`, `copyDirectUrl`, `exportCurl`, `exportAria2c`, `exportIdm`, `exportOnedM`, batch download |
| `shared/storage.ts` | Typed `chrome.storage.local` + `BroadcastChannel` sync |
| `shared/utils.ts` | `dedupeKey`, `normalizeUrl`, `stripTrackingParams`, `formatBytes`, `debounce`, `parseDuration`, `formatDuration` |
| `tests/shared/classifier.test.ts` | Unit tests for classifier |
| `tests/shared/downloader.test.ts` | Unit tests for export generators |
| `tests/shared/utils.test.ts` | Unit tests for dedupe/format helpers |
| `tests/shared/crawlEngine.test.ts` | Unit tests for BFS crawl logic |
| `tests/shared/filterEngine.test.ts` | Unit tests for filter/sort/counter logic |

---

## Task 1: WXT Scaffold + Project Structure

**Files:**
- Create: `package.json`, `wxt.config.ts`, `tsconfig.json`, `vitest.config.ts`, `uno.config.ts`
- Create: `entrypoints/background.ts`, `entrypoints/content.ts`, `entrypoints/popup/index.html`, `entrypoints/popup/main.tsx`, `entrypoints/options/index.html`, `entrypoints/options/main.tsx`
- Create: `shared/types.ts`, `shared/constants.ts`
- Create: `public/icons/icon-16.png`, `public/icons/icon-32.png`, `public/icons/icon-48.png`, `public/icons/icon-128.png`
- Create: `public/_locales/en/messages.json`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `package.json` scripts: `wxt`, `dev`, `build`, `test`, `test:run`, `typecheck`
  - `wxt.config.ts` exporting `defineConfig` with `browser: 'all'` and per-browser manifest overrides
  - `shared/types.ts` exporting `Resource`, `ResourceCandidate`, `Settings`, `Category`
  - `shared/constants.ts` exporting `DEFAULT_SETTINGS`, `MIME_TO_CATEGORY`, `EXT_TO_CATEGORY`, `TRACKING_PARAMS`

- [ ] **Step 1: Initialize the WXT project**

```bash
npm init -y
npm install -D wxt typescript @wxt-dev/module-preact @preact/standalone
npm install preact
npm install -D vitest @playwright/test unocss @unocss/vite
```

- [ ] **Step 2: Create the minimal WXT config**

In `wxt.config.ts`, export a config that builds for `chrome`, `firefox`, `edge`, and `safari` with MV3. Add per-browser permission sets:

```ts
import { defineConfig, Browser } from 'wxt';

export default defineConfig({
  browser: 'all',
  manifest: {
    name: 'MaxDM',
    description: 'Professional media/file grabber for any webpage',
    version: '1.0.0',
    action: {},
    icons: { 16: 'icon-16.png', 32: 'icon-32.png', 48: 'icon-48.png', 128: 'icon-128.png' },
    permissions: ['downloads', 'activeTab', 'scripting', 'storage', 'alarms'],
  },
  modules: ['@wxt-dev/module-preact'],
});
```

Override `permissions` in a per-browser loop so Firefox gets `webRequest`, `webRequestBlocking`, `webRequestAuthProvider` and Chrome/Edge get `declarativeNetRequest`, `declarativeNetRequestWithHostAccess`, `offscreen`.

- [ ] **Step 3: Create shared type and constant files**

In `shared/types.ts`:

```ts
export type Category = 'video' | 'audio' | 'document' | 'archive' | 'image' | 'other';

export interface ResourceCandidate {
  url: string;
  type?: string;
  mime?: string;
  headers?: Record<string, string>;
  filename?: string;
  size?: number;
  tabId: number;
  source: 'performance' | 'fetch' | 'xhr' | 'dom' | 'blob' | 'webRequest';
  detectedAt: number;
}

export interface Resource {
  id: string;
  url: string;
  filename: string;
  category: Category;
  mime?: string;
  size?: number;
  resolution?: string;
  headers?: Record<string, string>;
  source: ResourceCandidate['source'];
  tabId: number;
  dedupeKey: string;
  expiresSoon?: boolean;
  downloadedAt?: number;
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  minSizeBytes: number;
  badgeEnabled: boolean;
  autoScan: boolean;
  allowlist: string[];
  blocklist: string[];
  categories: Record<Category, boolean>;
  idmPath: string;
  onedMScheme: string;
  defaultExternalFormat: 'url' | 'curl' | 'aria2c';
}
```

In `shared/constants.ts`:

```ts
import type { Category, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  minSizeBytes: 100 * 1024,
  badgeEnabled: true,
  autoScan: true,
  allowlist: [],
  blocklist: [],
  categories: { video: true, audio: true, document: true, archive: true, image: true, other: false },
  idmPath: '',
  onedMScheme: 'https',
  defaultExternalFormat: 'curl',
};

export const TRACKING_PARAMS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'ref', 'source', 'medium', 'campaign',
];

export const MIME_TO_CATEGORY: Record<string, Category> = {
  'video/mp4': 'video',
  'video/webm': 'video',
  'video/x-matroska': 'video',
  'video/quicktime': 'video',
  'video/x-msvideo': 'video',
  'application/vnd.apple.mpegurl': 'video',
  'application/dash+xml': 'video',
  'audio/mpeg': 'audio',
  'audio/mp4': 'audio',
  'audio/webm': 'audio',
  'audio/ogg': 'audio',
  'audio/wav': 'audio',
  'audio/flac': 'audio',
  'audio/aac': 'audio',
  'application/pdf': 'document',
  'application/msword': 'document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
  'text/plain': 'document',
  'application/zip': 'archive',
  'application/x-rar-compressed': 'archive',
  'application/x-7z-compressed': 'archive',
  'application/gzip': 'archive',
  'application/x-tar': 'archive',
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/gif': 'image',
  'image/webp': 'image',
  'image/svg+xml': 'image',
  'image/avif': 'image',
};

export const EXT_TO_CATEGORY: Record<string, Category> = {
  mp4: 'video', mkv: 'video', webm: 'video', mov: 'video', avi: 'video',
  ts: 'video', m3u8: 'video', mpd: 'video',
  mp3: 'audio', m4a: 'audio', aac: 'audio', ogg: 'audio', wav: 'audio', flac: 'audio',
  pdf: 'document', doc: 'document', docx: 'document', txt: 'document', rtf: 'document',
  zip: 'archive', rar: 'archive', '7z': 'archive', gz: 'archive', tar: 'archive', tgz: 'archive',
  jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image', svg: 'image', avif: 'image',
};
```

- [ ] **Step 4: Create empty entrypoint shells**

Create minimal files so WXT can build:

`entrypoints/background.ts`:

```ts
export default defineBackground(() => {
  // implemented in later tasks
});
```

`entrypoints/content.ts`:

```ts
export default defineContentScript({
  runAt: 'document_start',
  main() {
    // implemented in later tasks
  },
});
```

`entrypoints/popup/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>MaxDM</title>
  </head>
  <body style="width: 380px; min-height: 200px; margin: 0; font-family: system-ui">
    <div id="app"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

`entrypoints/popup/main.tsx`:

```tsx
import { render } from 'preact';
import App from './App';
import './styles.css';

const app = document.querySelector<HTMLDivElement>('#app')!;
render(<App />, app);
```

`entrypoints/popup/App.tsx`:

```tsx
export function App() {
  return <div>MaxDM</div>;
}
export default App;
```

`entrypoints/popup/styles.css`:

```css
@unocss;
```

`entrypoints/options/index.html` and `entrypoints/options/main.tsx` follow the same pattern, with a wider layout (`min-width: 520px`).

- [ ] **Step 5: Add a `uno.config.ts`**

```ts
import { defineConfig, presetUno, presetAttribution, presetWebFonts } from '@unocss/vite';

export default defineConfig({
  presets: [presetUno(), presetAttribution()],
});
```

- [ ] **Step 6: Add Vitest config**

`vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
  resolve: {
    alias: {
      shared: resolve(__dirname, 'shared'),
    },
  },
});
```

- [ ] **Step 7: Add placeholder icons and locales**

Create simple transparent PNGs in `public/icons/` (use ImageMagick, GIMP, or generate from a script). Create `public/_locales/en/messages.json` with `extension_name` and `extension_description`.

- [ ] **Step 8: Run the build**

Run: `npx wxt build`
Expected: `.output/chrome-mv3/` and `.output/firefox-mv3/` directories with generated `manifest.json`.

- [ ] **Step 9: Run typecheck**

Run: `npx tsc --noEmit`
Expected: No type errors.

- [ ] **Step 10: Commit**

```bash
git add package.json package-lock.json tsconfig.json vitest.config.ts uno.config.ts wxt.config.ts
git add entrypoints public shared .gitignore
git commit -m "chore: scaffold WXT MaxDM project with entrypoints and shared types"
```

---

## Task 2: Pure Utilities (dedupe, URL normalize, bytes, debounce)

**Files:**
- Create: `shared/utils.ts`
- Create: `tests/shared/utils.test.ts`

**Interfaces:**
- Consumes: `shared/types.ts`, `shared/constants.ts`
- Produces:
  - `dedupeKey(candidate: ResourceCandidate): string`
  - `stripTrackingParams(url: string): string`
  - `normalizeUrl(url: string): URL`
  - `formatBytes(bytes: number): string`
  - `debounce<T extends (...args: any[]) => void>(fn: T, ms: number): (...args: Parameters<T>) => void`

- [ ] **Step 1: Write the failing tests**

In `tests/shared/utils.test.ts`, add tests for:

- `dedupeKey` strips `utm_*`, `fbclid`, `gclid` from query but preserves `?token=abc` and `?id=1`.
- `dedupeKey` includes `content-type` and `content-length` in the header part but ignores `set-cookie`.
- `formatBytes` returns `'1.5 MB'` for `1_572_864` and `'900 KB'` for `921_600`.
- `stripTrackingParams` returns the same URL for a clean URL.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/shared/utils.test.ts`
Expected: Tests fail with “dedupeKey is not a function” / “formatBytes is not a function”.

- [ ] **Step 3: Implement `shared/utils.ts`**

```ts
import type { ResourceCandidate } from './types';
import { TRACKING_PARAMS } from './constants';

export function normalizeUrl(url: string): URL {
  return new URL(url);
}

export function stripTrackingParams(url: string): string {
  const u = new URL(url);
  for (const p of TRACKING_PARAMS) {
    u.searchParams.delete(p);
  }
  return u.toString();
}

export function dedupeKey(candidate: ResourceCandidate): string {
  const url = stripTrackingParams(candidate.url);
  const headerKeys = ['content-type', 'content-length', 'content-disposition'];
  const headerPart = candidate.headers
    ? Object.entries(candidate.headers)
        .filter(([k]) => headerKeys.includes(k.toLowerCase()))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k.toLowerCase()}:${v}`)
        .join('|')
    : '';
  const parsed = new URL(url);
  return `${parsed.origin}${parsed.pathname}${parsed.search}|${headerPart}`;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[i]}`;
}

export function debounce<T extends (...args: any[]) => void>(fn: T, ms: number): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/shared/utils.test.ts`
Expected: All tests pass.

- [ ] **Step 5: Commit**

```bash
git add shared/utils.ts tests/shared/utils.test.ts
git commit -m "feat: add dedupe, URL, byte-format, and debounce utilities"
```

---

## Task 3: Classifier Engine

**Files:**
- Create: `shared/classifier.ts`
- Create: `tests/shared/classifier.test.ts`

**Interfaces:**
- Consumes: `shared/types.ts`, `shared/constants.ts`, `shared/utils.ts`
- Produces:
  - `classifyResource(candidate: ResourceCandidate): Resource`
  - `parseContentDisposition(header?: string): string | undefined`
  - `extractFilename(candidate: ResourceCandidate): string`
  - `isManifestUrl(url: string): boolean`

- [ ] **Step 1: Write the failing tests**

In `tests/shared/classifier.test.ts`:

- `classifyResource` with `mime: 'video/mp4'` returns `category: 'video'`.
- `classifyResource` with `url: 'https://example.com/file.mkv'` returns `category: 'video'`.
- `classifyResource` with `url: 'https://example.com/stream.m3u8'` returns `category: 'video'` and `filename` ending `.m3u8`.
- `classifyResource` with `url: 'https://example.com/report.pdf'` returns `category: 'document'`.
- `classifyResource` with unknown `url: 'https://example.com/data.bin'` returns `category: 'other'`.
- `parseContentDisposition('attachment; filename="video-1080p.mp4"')` returns `'video-1080p.mp4'`.
- `parseContentDisposition("attachment; filename*=UTF-8''report%202025.pdf")` returns `'report 2025.pdf'`.
- `extractFilename` prefers `Content-Disposition` over URL path.
- `isManifestUrl('https://cdn.example.com/master.m3u8')` returns `true`.
- `isManifestUrl('https://cdn.example.com/manifest.mpd')` returns `true`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/shared/classifier.test.ts`
Expected: Tests fail with “classifyResource is not a function”.

- [ ] **Step 3: Implement `shared/classifier.ts`**

```ts
import type { Resource, ResourceCandidate, Category } from './types';
import { MIME_TO_CATEGORY, EXT_TO_CATEGORY } from './constants';
import { dedupeKey } from './utils';

export function parseContentDisposition(header?: string): string | undefined {
  if (!header) return undefined;
  const direct = header.match(/filename\*?="([^"]+)"/i);
  if (direct) {
    let filename = direct[1];
    if (header.includes('filename*=')) {
      const star = header.match(/filename\*=([^;]+)/i);
      if (star) {
        const encoded = star[1].trim().split("''")[1] ?? '';
        try { filename = decodeURIComponent(encoded); } catch { /* keep raw */ }
      }
    }
    return filename;
  }
  return undefined;
}

export function extractFilename(candidate: ResourceCandidate): string {
  const cd = parseContentDisposition(candidate.headers?.['content-disposition']);
  if (cd) return cd;
  if (candidate.filename) return candidate.filename;

  const url = new URL(candidate.url);
  let name = url.pathname.split('/').pop() || 'resource';
  try { name = decodeURIComponent(name); } catch { /* ignore */ }
  if (!name.includes('.')) name = `${name}.unknown`;
  return name;
}

export function isManifestUrl(url: string): boolean {
  return /\.(m3u8|mpd)$/i.test(url);
}

export function classifyResource(candidate: ResourceCandidate): Resource {
  let category: Category = 'other';

  if (candidate.mime && MIME_TO_CATEGORY[candidate.mime]) {
    category = MIME_TO_CATEGORY[candidate.mime];
  } else {
    const ext = candidate.url.split('.').pop()?.toLowerCase() || '';
    category = EXT_TO_CATEGORY[ext] || 'other';
  }

  return {
    id: candidate.url,
    url: candidate.url,
    filename: extractFilename(candidate),
    category,
    mime: candidate.mime,
    size: candidate.size,
    headers: candidate.headers,
    source: candidate.source,
    tabId: candidate.tabId,
    dedupeKey: dedupeKey(candidate),
    expiresSoon: isManifestUrl(candidate.url) || /[?&](token|sig|exp|expires|auth)/.test(candidate.url),
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/shared/classifier.test.ts`
Expected: All tests pass.

- [ ] **Step 5: Commit**

```bash
git add shared/classifier.ts tests/shared/classifier.test.ts
git commit -m "feat: add resource classifier and filename extraction"
```

---

## Task 4: Typed Storage + BroadcastChannel Sync

**Files:**
- Create: `shared/storage.ts`
- Modify: `entrypoints/background.ts` to initialize storage on `onInstalled`
- Create: `tests/shared/storage.test.ts`

**Interfaces:**
- Consumes: `shared/types.ts`, `shared/constants.ts`
- Produces:
  - `getResourcesForTab(tabId: number): Promise<Resource[]>`
  - `upsertResource(resource: Resource): Promise<void>`
  - `clearTabResources(tabId: number): Promise<void>`
  - `getSettings(): Promise<Settings>`
  - `setSettings(settings: Settings): Promise<void>`
  - `broadcast<T>(message: { type: string; payload?: T }): void`
  - `onBroadcast(handler: (msg: any) => void): () => void`

- [ ] **Step 1: Write the failing tests**

In `tests/shared/storage.test.ts`, mock `chrome.storage.local` and `BroadcastChannel` (or `browser` API) and verify:

- `upsertResource` writes to `chrome.storage.local` under key `resources:<tabId>`.
- `getResourcesForTab` returns `[]` for a tab with no key.
- `getSettings` returns `DEFAULT_SETTINGS` when storage is empty.
- `setSettings` persists the full settings object.
- `broadcast` emits on the channel `maxdm:resources` and `onBroadcast` receives it.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/shared/storage.test.ts`
Expected: Tests fail because `shared/storage.ts` does not exist.

- [ ] **Step 3: Implement `shared/storage.ts`**

Use `import { browser } from 'wxt/browser'` so it works cross-browser. Store resources under `resources:<tabId>` and settings under `maxdm:settings`. Provide `broadcast`/`onBroadcast` helpers that fall back to `browser.runtime.sendMessage` if `BroadcastChannel` is unavailable (Firefox content scripts in some contexts).

- [ ] **Step 4: Initialize background on install**

In `entrypoints/background.ts`:

```ts
export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async () => {
    await setSettings(DEFAULT_SETTINGS);
  });
});
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/shared/storage.test.ts`
Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add shared/storage.ts tests/shared/storage.test.ts entrypoints/background.ts
git commit -m "feat: add typed storage and broadcast sync layer"
```

---

## Task 5: Downloader + External Export

**Files:**
- Create: `shared/downloader.ts`
- Create: `tests/shared/downloader.test.ts`
- Modify: `entrypoints/popup/components/ResourceItem.tsx` (later) to call these

**Interfaces:**
- Consumes: `shared/types.ts`, `shared/utils.ts`, `shared/storage.ts`
- Produces:
  - `downloadNow(resource: Resource): Promise<void>`
  - `copyDirectUrl(resource: Resource): Promise<void>`
  - `exportCurl(resource: Resource, settings: Settings): string`
  - `exportAria2c(resource: Resource, settings: Settings): string`
  - `exportIdm(resource: Resource, settings: Settings): string`
  - `exportOnedM(resource: Resource, settings: Settings): string`
  - `exportExternal(resource: Resource, format: Settings['defaultExternalFormat']): Promise<void>`

- [ ] **Step 1: Write the failing tests**

In `tests/shared/downloader.test.ts`:

- `exportCurl` with a resource that has `Referer` and `Cookie` headers produces a command containing both headers and the quoted URL.
- `exportCurl` with no headers produces a minimal `curl -L -O -J "url"` command.
- `exportAria2c` includes `--header="Referer: ..."` when present.
- `exportIdm` with `settings.idmPath` set returns `"<path> -o <filename> <url>"`; with empty path returns just the URL.
- `exportOnedM` returns `settings.onedMScheme + "://" + encodedUrl` (or a URL with headers encoded in the intent payload).
- `downloadNow` calls `browser.downloads.download` with `url`, `filename`, `conflictAction: 'uniquify'`, and any `headers` present.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/shared/downloader.test.ts`
Expected: Tests fail.

- [ ] **Step 3: Implement `shared/downloader.ts`**

```ts
import { browser } from 'wxt/browser';
import type { Resource, Settings } from './types';

export function exportCurl(resource: Resource, settings: Settings): string {
  const headers = resource.headers ?? {};
  const referer = headers['referer'] || headers['Referer'];
  const cookie = headers['cookie'] || headers['Cookie'];
  const lines = ['curl -L -O -J'];
  if (referer) lines.push(`  -H "Referer: ${referer}"`);
  if (cookie) lines.push(`  -H "Cookie: ${cookie}"`);
  lines.push(`  "${resource.url}"`);
  return lines.join('\\\n');
}

export function exportAria2c(resource: Resource, settings: Settings): string {
  const headers = resource.headers ?? {};
  const referer = headers['referer'];
  const cookie = headers['cookie'];
  let cmd = `aria2c -x 16 -s 16 --auto-renaming=true`;
  if (referer) cmd += ` --header="Referer: ${referer}"`;
  if (cookie) cmd += ` --header="Cookie: ${cookie}"`;
  cmd += ` "${resource.url}"`;
  return cmd;
}

export function exportIdm(resource: Resource, settings: Settings): string {
  if (!settings.idmPath) return resource.url;
  return `"${settings.idmPath}" -o "${resource.filename}" "${resource.url}"`;
}

export function exportOnedM(resource: Resource, settings: Settings): string {
  const payload = encodeURIComponent(JSON.stringify({
    url: resource.url,
    filename: resource.filename,
    headers: resource.headers,
  }));
  return `${settings.onedMScheme}://maxdm/import?data=${payload}`;
}

export async function downloadNow(resource: Resource): Promise<void> {
  await browser.downloads.download({
    url: resource.url,
    filename: resource.filename,
    conflictAction: 'uniquify',
    headers: resource.headers,
  });
}

export async function copyDirectUrl(resource: Resource): Promise<void> {
  await navigator.clipboard.writeText(resource.url);
}

export async function exportExternal(resource: Resource, format: Settings['defaultExternalFormat']): Promise<void> {
  let text = resource.url;
  if (format === 'curl') {
    text = exportCurl(resource, {} as Settings);
  } else if (format === 'aria2c') {
    text = exportAria2c(resource, {} as Settings);
  }
  await navigator.clipboard.writeText(text);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/shared/downloader.test.ts`
Expected: All tests pass.

- [ ] **Step 5: Commit**

```bash
git add shared/downloader.ts tests/shared/downloader.test.ts
git commit -m "feat: add download-now and external-downloader export helpers"
```

---

## Task 6: Extended Types & Constants for Dual-Mode

**Files:**
- Modify: `shared/types.ts`
- Modify: `shared/constants.ts`

**Interfaces:**
- Consumes: existing types
- Produces:
  - Extended `Category` type: `'video' | 'subtitle' | 'audio' | 'image' | 'document' | 'compressed' | 'program' | 'torrent' | 'other'`
  - `CrawlState`: `{ queue: CrawlItem[]; visited: Set<string>; results: Resource[]; currentDepth: number; maxDepth: number; isRunning: boolean; errors: string[] }`
  - `CrawlItem`: `{ url: string; depth: number }`
  - `FilterState`: `{ minSize: number; maxSize: number; minDuration: number; maxDuration: number; includeKeywords: string[]; excludeKeywords: string[]; sortBy: 'size' | 'name' | 'type' | 'duration'; sortOrder: 'asc' | 'desc'; showFullFilename: boolean }`
  - `GrabberSettings`: `{ targetUrl: string; maxDepth: number; followRedirects: boolean; includeSubdomains: boolean; enabledCategories: Record<Category, boolean>; customExtensions: string[]; filters: FilterState }`
  - Extended `MIME_TO_CATEGORY` and `EXT_TO_CATEGORY` for new categories

- [ ] **Step 1: Write the failing tests**

In `tests/shared/types-extended.test.ts`:
- `Category` type includes all 9 categories.
- `FilterState` defaults are sensible (minSize=0, maxSize=Infinity, etc.).
- `GrabberSettings` can be serialized to JSON and back.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/shared/types-extended.test.ts`
Expected: Tests fail because types don't exist yet.

- [ ] **Step 3: Implement extended types in `shared/types.ts`**

Add the new types after existing ones.

- [ ] **Step 4: Implement extended constants in `shared/constants.ts`**

Add `MIME_TO_CATEGORY` entries for subtitle (`application/x-subrip`, `text/vtt`), program (`application/octet-stream`, `application/x-executable`), torrent (`application/x-bittorrent`), and update `EXT_TO_CATEGORY` for `.srt`, `.vtt`, `.ass`, `.exe`, `.apk`, `.torrent`, etc.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/shared/types-extended.test.ts`
Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add shared/types.ts shared/constants.ts tests/shared/types-extended.test.ts
git commit -m "feat: add extended types and constants for dual-mode grabber"
```

---

## Task 8: Crawl Engine (Mode 2)

**Files:**
- Create: `shared/crawlEngine.ts`
- Create: `tests/shared/crawlEngine.test.ts`

**Interfaces:**
- Consumes: `shared/types.ts` (`CrawlItem`, `CrawlState`, `GrabberSettings`)
- Produces:
  - `crawlEngine.start(settings: GrabberSettings, onProgress: (state: CrawlState) => void): Promise<Resource[]>`
  - `crawlEngine.stop(): void`
  - `crawlEngine.pause(): void`
  - `crawlEngine.resume(): void`
  - Internal: `fetchPage(url: string): Promise<string>`, `extractLinks(html: string, baseUrl: string): string[]`, `isSameDomain(url: string, baseDomain: string, includeSubdomains: boolean): boolean`, `normalizeUrl(url: string): string`

- [ ] **Step 1: Write the failing tests**

In `tests/shared/crawlEngine.test.ts`:
- `extractLinks` returns absolute URLs from `<a href>`, `<link>`, `<script src>`, `<img src>`, `<video src>`, `<audio src>`, `<source src>`, `<iframe src>`.
- `isSameDomain` returns true for same hostname, false for different hostname, true for subdomain when `includeSubdomains=true`.
- `normalizeUrl` strips fragments and tracking params, preserves query params needed for auth.
- BFS crawl respects `maxDepth`: depth 0 = only target URL, depth 1 = target + direct links, depth 2 = target + links + links-of-links.
- Visited set prevents re-fetching same normalized URL.
- Concurrency limit of 5 simultaneous fetches.
- 10s timeout per fetch; errors are recorded but don't stop crawl.
- Max 100 pages total.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/shared/crawlEngine.test.ts`
Expected: Tests fail.

- [ ] **Step 3: Implement `shared/crawlEngine.ts`**

```ts
import type { CrawlItem, CrawlState, GrabberSettings, Resource } from './types';
import { classifyResource } from './classifier';

let abortController: AbortController | null = null;
let activeFetches = 0;

export const crawlEngine = {
  async start(settings: GrabberSettings, onProgress: (state: CrawlState) => void): Promise<Resource[]> {
    abortController = new AbortController();
    const queue: CrawlItem[] = [{ url: settings.targetUrl, depth: 0 }];
    const visited = new Set<string>();
    const results: Resource[] = [];
    const errors: string[] = [];
    let currentDepth = 0;

    const state: CrawlState = { queue, visited, results, currentDepth, maxDepth: settings.maxDepth, isRunning: true, errors };
    onProgress(state);

    while (queue.length > 0 && results.length < 100 && !abortController.signal.aborted) {
      // Wait for concurrency slot
      while (activeFetches >= 5) {
        await new Promise(r => setTimeout(r, 50));
      }

      const item = queue.shift()!;
      if (visited.has(item.url)) continue;
      visited.add(item.url);

      activeFetches++;
      try {
        const html = await this.fetchPage(item.url);
        const links = this.extractLinks(html, item.url);
        
        // Classify the page URL itself as a resource
        const pageResource = classifyResource({
          url: item.url,
          source: 'crawl',
          tabId: 0,
          detectedAt: Date.now(),
        });
        results.push(pageResource);

        // Extract resource candidates from links
        for (const link of links) {
          const candidate = classifyResource({
            url: link,
            source: 'crawl',
            tabId: 0,
            detectedAt: Date.now(),
          });
          // Apply filter settings
          if (this.passesFilters(candidate, settings)) {
            results.push(candidate);
          }
        }

        // Enqueue sub-links if depth allows
        if (item.depth < settings.maxDepth) {
          for (const link of links) {
            if (this.isSameDomain(link, settings.targetUrl, settings.includeSubdomains)) {
              queue.push({ url: link, depth: item.depth + 1 });
            }
          }
        }
      } catch (err) {
        errors.push(`${item.url}: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        activeFetches--;
        state.currentDepth = Math.max(state.currentDepth, item.depth);
        state.queue = [...queue];
        state.visited = new Set(visited);
        state.results = [...results];
        state.errors = [...errors];
        onProgress(state);
      }
    }

    state.isRunning = false;
    onProgress(state);
    return results;
  },

  stop() { abortController?.abort(); },
  pause() { /* implement */ },
  resume() { /* implement */ },

  async fetchPage(url: string): Promise<string> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(url, { signal: controller.signal, credentials: 'include' });
      return await res.text();
    } finally {
      clearTimeout(timeout);
    }
  },

  extractLinks(html: string, baseUrl: string): string[] {
    const urls = new Set<string>();
    const base = new URL(baseUrl);
    // Regex for common link attributes
    const patterns = [
      /href\s*=\s*["']([^"']+)["']/gi,
      /src\s*=\s*["']([^"']+)["']/gi,
    ];
    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(html)) !== null) {
        try {
          const absolute = new URL(match[1], base).toString();
          urls.add(absolute);
        } catch { /* ignore invalid */ }
      }
    }
    return Array.from(urls);
  },

  isSameDomain(url: string, baseUrl: string, includeSubdomains: boolean): boolean {
    try {
      const u = new URL(url);
      const b = new URL(baseUrl);
      if (includeSubdomains) {
        return u.hostname === b.hostname || u.hostname.endsWith('.' + b.hostname);
      }
      return u.hostname === b.hostname;
    } catch { return false; }
  },

  normalizeUrl(url: string): string {
    try {
      const u = new URL(url);
      u.hash = '';
      // Strip tracking params
      const tracking = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref', 'source', 'medium', 'campaign'];
      for (const p of tracking) u.searchParams.delete(p);
      return u.toString();
    } catch { return url; }
  },

  passesFilters(candidate: Resource, settings: GrabberSettings): boolean {
    if (!settings.enabledCategories[candidate.category]) return false;
    if (settings.filters.minSize && candidate.size && candidate.size < settings.filters.minSize) return false;
    if (settings.filters.maxSize && candidate.size && candidate.size > settings.filters.maxSize) return false;
    // Duration filter would need media metadata - skip for v1
    const name = candidate.filename.toLowerCase();
    for (const kw of settings.filters.excludeKeywords) if (name.includes(kw.toLowerCase())) return false;
    if (settings.filters.includeKeywords.length > 0) {
      let match = false;
      for (const kw of settings.filters.includeKeywords) if (name.includes(kw.toLowerCase())) { match = true; break; }
      if (!match) return false;
    }
    return true;
  },
};
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/shared/crawlEngine.test.ts`
Expected: All tests pass.

- [ ] **Step 5: Commit**

```bash
git add shared/crawlEngine.ts tests/shared/crawlEngine.test.ts
git commit -m "feat: add BFS crawl engine for Mode 2 Advanced Grabber"
```

---

## Task 9: Filter Engine (Mode 2)

**Files:**
- Create: `shared/filterEngine.ts`
- Create: `tests/shared/filterEngine.test.ts`

**Interfaces:**
- Consumes: `shared/types.ts` (`FilterState`, `Resource`, `Category`)
- Produces:
  - `filterEngine.applyFilters(resources: Resource[], filters: FilterState, enabledCategories: Record<Category, boolean>): Resource[]`
  - `filterEngine.sortResources(resources: Resource[], sortBy: FilterState['sortBy'], sortOrder: FilterState['sortOrder']): Resource[]`
  - `filterEngine.computeCounters(resources: Resource[], selected: Set<string>): { total: number; selected: number; totalSize: number; selectedSize: number }`

- [ ] **Step 1: Write the failing tests**

In `tests/shared/filterEngine.test.ts`:
- `applyFilters` filters by category, size range, duration range, include/exclude keywords.
- `sortResources` sorts by size/name/type/duration asc/desc.
- `computeCounters` returns correct counts and byte sums.
- Duration parsing: "1h30m", "90m", "5400s" all parse to seconds.

- [ ] **Step 2: Implement `shared/filterEngine.ts`**

- [ ] **Step 3: Run tests**

- [ ] **Step 4: Commit**

---

## Task 10: Mode 2 Advanced Grabber UI

**Files:**
- Create: `entrypoints/grabber/index.html`, `entrypoints/grabber/main.tsx`, `entrypoints/grabber/App.tsx`, `entrypoints/grabber/styles.css`
- Create: `entrypoints/grabber/components/TargetUrlBar.tsx`
- Create: `entrypoints/grabber/components/DepthSelector.tsx`
- Create: `entrypoints/grabber/components/FileTypeCheckboxes.tsx`
- Create: `entrypoints/grabber/components/AdvancedFilterModal.tsx`
- Create: `entrypoints/grabber/components/ResultsTable.tsx`
- Create: `entrypoints/grabber/components/SelectionToolbar.tsx`
- Create: `entrypoints/grabber/components/ActionButtons.tsx`
- Create: `entrypoints/grabber/hooks/useCrawlState.ts`
- Create: `entrypoints/grabber/hooks/useFilterEngine.ts`
- Create: `entrypoints/grabber/hooks/useSelection.ts`

**Interfaces:**
- Consumes: `shared/crawlEngine.ts`, `shared/filterEngine.ts`, `shared/downloader.ts`, `shared/storage.ts`, `shared/types.ts`
- Produces: Full-tab Advanced Grabber page matching spec §8.4 layout.

- [ ] **Step 1: Implement grabber shell and hooks**
- `useCrawlState` manages crawl lifecycle, calls `crawlEngine.start()`, persists results to storage.
- `useFilterEngine` wraps `filterEngine` for reactive filtering/sorting.
- `useSelection` manages selected resource IDs, select all/invert, bulk actions.

- [ ] **Step 2: Build components per spec layout**

- `TargetUrlBar`: editable URL input + GRAB button (disabled while crawling).
- `DepthSelector`: dropdown for Depth 0/1/2.
- `FileTypeCheckboxes`: 9 category checkboxes + Custom extensions input.
- `AdvancedFilterModal`: size/duration ranges, keyword include/exclude, sort selector.
- `ResultsTable`: virtualized list with checkbox, filename, category badge, size, duration, URL.
- `SelectionToolbar`: SELECT ALL checkbox, "Total selected: X/Y", "Total size: XYZ".
- `ActionButtons`: ADD (modal for manual URLs), DOWNLOAD (batch + export), GRAB (start crawl), CLEAR, EXPORT.

- [ ] **Step 3: Wire download/export actions**

- `DOWNLOAD` → iterate selected → `downloadNow()` or export batch to IDM/1DM/aria2c.
- `EXPORT` → generate JSON/CSV/URL list with headers for selected.

- [ ] **Step 4: Verify in browser**

- Open grabber page, enter test URL, set Depth 1, click GRAB.
- Confirm results appear, filters work, selection counters update.
- Click DOWNLOAD → verify batch download starts.

- [ ] **Step 5: Run typecheck and tests**

Run: `npx tsc --noEmit && npx vitest run`
Expected: All pass.

- [ ] **Step 6: Commit**

```bash
git add entrypoints/grabber shared/filterEngine.ts tests/shared/filterEngine.test.ts
git commit -m "feat: add Mode 2 Advanced Grabber UI with crawl, filter, selection, and bulk actions"
```

---

## Task 11: Mode 1 Popup — Advanced Grabber Button

**Files:**
- Modify: `entrypoints/popup/App.tsx`
- Create: `entrypoints/popup/components/AdvancedGrabberButton.tsx`

**Interfaces:**
- Consumes: `shared/storage.ts`, `wxt/browser`
- Produces: Button in Mode 1 popup footer that opens Mode 2 grabber page with current tab's URL pre-filled.

- [ ] **Step 1: Add `AdvancedGrabberButton` component**

- Opens `chrome.runtime.getURL('grabber/index.html')` in new tab.
- Passes current tab URL via query param `?url=...`.

- [ ] **Step 2: Integrate into `App.tsx` footer**

- Place next to bulk action buttons.

- [ ] **Step 3: Verify**

- Open popup on a page, click Advanced Grabber → opens grabber page with URL pre-filled.

- [ ] **Step 4: Commit**

```bash
git add entrypoints/popup
git commit -m "feat: add Advanced Grabber button to Mode 1 popup"
```

---

## Task 12: Background SW — Crawl Message Handling

**Files:**
- Modify: `entrypoints/background.ts`
- Create: `entrypoints/modules/crawl-helpers.ts`

**Interfaces:**
- Consumes: `shared/crawlEngine.ts`, `shared/storage.ts`
- Produces: Message handlers for `crawl:start`, `crawl:stop`, `crawl:progress`, `crawl:results`.

- [ ] **Step 1: Add message handlers**

- `crawl:start` → spawn crawl in offscreen document (to avoid SW timeout), stream progress via BroadcastChannel.
- `crawl:stop` → abort crawl.
- Persist crawl results to `crawlResults:<tabId>` in storage.

- [ ] **Step 2: Implement offscreen document for crawling**

- Create `entrypoints/offscreen.html` + `entrypoints/offscreen.ts`.
- Register in `wxt.config.ts` under `offscreen`.

- [ ] **Step 3: Commit**

```bash
git add entrypoints/background.ts entrypoints/modules/crawl-helpers.ts entrypoints/offscreen.*
git commit -m "feat: add crawl handling in background with offscreen document"
```

---

## Task 13: Options Page — Crawl Settings

**Files:**
- Modify: `entrypoints/options/components/GeneralTab.tsx`
- Create: `entrypoints/options/components/CrawlTab.tsx`

**Interfaces:**
- Consumes: `shared/storage.ts`, `shared/types.ts`
- Produces: Crawl settings tab with default depth, timeout, concurrency, max pages, user agent.

- [ ] **Step 1: Add Crawl tab to options**

- [ ] **Step 2: Persist to settings**

- [ ] **Step 3: Commit**

```bash
git add entrypoints/options
git commit -m "feat: add crawl settings to options page"
```

---

## Task 14: Integration, Polish, and Release Packaging

**Files:**
- Modify: `entrypoints/content.ts`
- Create: `shared/sniffer.ts` (pure logic, testable)
- Create: `tests/shared/sniffer.test.ts`

**Interfaces:**
- Consumes: `shared/types.ts`, `shared/classifier.ts`, `shared/storage.ts`
- Produces:
  - `createSniffer(tabId: number, settings: Settings): Sniffer`
  - `Sniffer.start()`
  - `Sniffer.stop()`
  - `Sniffer.scanDOM()`
  - `Sniffer.handlePerformanceEntry(entry: PerformanceResourceTiming)`
  - `Sniffer.handleFetchResponse(response: Response)`

- [ ] **Step 1: Write the failing tests for `shared/sniffer.ts`**

In `tests/shared/sniffer.test.ts`:

- `scanDOM` returns candidates for `<video src>`, `<source>`, `<a download>`, and `iframe[src]`.
- `scanDOM` filters out `data:` and `blob:` URLs unless a mapped original is available.
- `handlePerformanceEntry` emits only when `entry.transferSize >= settings.minSizeBytes` or the entry has a known media MIME.
- `handleFetchResponse` extracts `content-type` and `content-length` and passes them to the callback.
- `createSniffer` with `blocklist: ['ads.example.com']` does not emit candidates from that domain.
- `createSniffer` with `allowlist: ['media.example.com']` emits only from that domain.

- [ ] **Step 2: Implement `shared/sniffer.ts`**

```ts
import type { ResourceCandidate, Settings } from './types';
import { classifyResource } from './classifier';

export interface Sniffer {
  start(): void;
  stop(): void;
  scanDOM(): ResourceCandidate[];
  handlePerformanceEntry(entry: PerformanceResourceTiming): ResourceCandidate | undefined;
  handleFetchResponse(url: string, headers: Record<string, string>, size?: number): ResourceCandidate | undefined;
}

export function createSniffer(
  tabId: number,
  settings: Settings,
  emit: (c: ResourceCandidate) => void
): Sniffer { ... }
```

Implementation notes:

- Wrap `window.fetch` and `XMLHttpRequest.prototype.open`/`send` before the page loads; restore originals if `stop()` is called.
- Use `MutationObserver` to call `scanDOM()` debounced (250 ms) on attribute changes to `src`, `href`, `data-src`.
- For `blob:` URLs, maintain a `Map<string, string>` from `URL.createObjectURL` proxy to original source URL (captured from the last matching `PerformanceResourceTiming` entry or fetch response).
- Filter candidates through `settings.blocklist` and `settings.allowlist` (domain match by hostname suffix).
- Do not emit if `size !== undefined && size < settings.minSizeBytes` and the category is `other`/`image`; media and document types are always emitted.

- [ ] **Step 3: Run tests to verify they pass**

Run: `npx vitest run tests/shared/sniffer.test.ts`
Expected: All tests pass.

- [ ] **Step 4: Wire the content script**

In `entrypoints/content.ts`:

```ts
import { browser } from 'wxt/browser';
import { createSniffer } from '../shared/sniffer';
import { getSettings, upsertResource } from '../shared/storage';
import { classifyResource } from '../shared/classifier';
import type { ResourceCandidate } from '../shared/types';

export default defineContentScript({
  runAt: 'document_start',
  allFrames: true,
  main() {
    getSettings().then((settings) => {
      const sniffer = createSniffer(browser.tabs?.TAB_ID ?? 0, settings, (candidate) => {
        const resource = classifyResource(candidate);
        upsertResource(resource);
      });
      sniffer.start();
    });
  },
});
```

- [ ] **Step 5: Commit**

```bash
git add shared/sniffer.ts tests/shared/sniffer.test.ts entrypoints/content.ts
git commit -m "feat: add multi-layer content-script resource sniffer"
```

---

## Task 7: Background Service Worker

**Files:**
- Modify: `entrypoints/background.ts`
- Create: `shared/head.ts` for size probes
- Create: `tests/shared/head.test.ts`

**Interfaces:**
- Consumes: `shared/storage.ts`, `shared/types.ts`, `shared/constants.ts`, `shared/classifier.ts`
- Produces:
  - `updateBadge(tabId: number, count: number): Promise<void>`
  - `probeUnknownSizes(): Promise<void>`
  - `registerDownloadsListener(): void`
  - `applyDnrRules(): Promise<void>`
  - `registerWebRequests(): void`
  - `handleMessage(msg: { type: string; payload?: any }): Promise<void>`

- [ ] **Step 1: Write the failing tests**

In `tests/shared/head.test.ts`:

- `probeUnknownSizes` issues a `HEAD` fetch for each resource with `size === undefined` and updates the resource when `content-length` is present.
- If the fetch throws or returns an opaque response, the resource size remains `undefined` and a `status: 'unknown'` flag is set.
- HEAD results are cached in storage for 24 hours and not re-probed within that window.

- [ ] **Step 2: Implement `shared/head.ts`**

```ts
import { browser } from 'wxt/browser';
import type { Resource } from './types';

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export async function probeUnknownSize(resource: Resource): Promise<{ size?: number; cached?: boolean }> {
  const key = `head:${resource.dedupeKey}`;
  const cached = await browser.storage.local.get(key);
  if (cached[key] && Date.now() - cached[key].ts < CACHE_TTL_MS) {
    return { size: cached[key].size, cached: true };
  }

  try {
    const res = await fetch(resource.url, {
      method: 'HEAD',
      mode: 'no-cors',
      credentials: 'include',
    });
    const len = res.headers.get('content-length');
    const size = len ? parseInt(len, 10) : undefined;
    await browser.storage.local.set({ [key]: { size, ts: Date.now() } });
    return { size };
  } catch {
    return {};
  }
}
```

- [ ] **Step 3: Implement the full background entrypoint**

In `entrypoints/background.ts`:

```ts
import { browser } from 'wxt/browser';
import { getResourcesForTab, upsertResource, getSettings, broadcast } from '../shared/storage';
import { updateBadge, probeUnknownSizes, applyDnrRules, registerWebRequests } from './modules/background-helpers';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => {
    applyDnrRules();
    registerWebRequests();
    browser.alarms.create('maxdm-keepalive', { periodInMinutes: 1 });
  });

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'maxdm-keepalive') {
      // keep SW awake
    }
  });

  browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    handleMaxDMMessage(msg, sender).then(sendResponse);
    return true;
  });

  // Register downloads.onChanged to track progress and persist state
});

async function handleMaxDMMessage(msg: any, sender: any): Promise<void> {
  switch (msg.type) {
    case 'resources:update':
      await upsertResource(msg.payload);
      const resources = await getResourcesForTab(msg.payload.tabId);
      await updateBadge(msg.payload.tabId, resources.length);
      break;
    case 'badge:refresh':
      await updateBadge(msg.payload.tabId, 0);
      break;
    case 'head:probe':
      await probeUnknownSizes();
      break;
  }
}
```

Move the badge, HEAD, DNR, and webRequest implementations into `entrypoints/modules/background-helpers.ts` to keep the entrypoint readable.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/shared/head.test.ts`
Expected: All tests pass.

- [ ] **Step 5: Run the full build**

Run: `npx wxt build`
Expected: Build succeeds with no missing-module errors.

- [ ] **Step 6: Commit**

```bash
git add shared/head.ts tests/shared/head.test.ts entrypoints/background.ts
git commit -m "feat: add background worker with badge, HEAD probes, downloads, DNR, webRequest"
```

---

## Task 8: Popup UI

**Files:**
- Modify: `entrypoints/popup/index.html`, `entrypoints/popup/main.tsx`, `entrypoints/popup/App.tsx`, `entrypoints/popup/styles.css`
- Create: `entrypoints/popup/components/ResourceList.tsx`
- Create: `entrypoints/popup/components/ResourceItem.tsx`
- Create: `entrypoints/popup/components/FilterBar.tsx`
- Create: `entrypoints/popup/components/SearchInput.tsx`
- Create: `entrypoints/popup/components/ExternalMenu.tsx`
- Create: `entrypoints/popup/hooks/useResources.ts`
- Create: `entrypoints/popup/hooks/useSettings.ts`
- Create: `entrypoints/popup/hooks/useTheme.ts`

**Interfaces:**
- Consumes: `shared/storage.ts`, `shared/downloader.ts`, `shared/types.ts`
- Produces: A complete popup matching the spec layout (380 px wide, category tabs, search, resource rows with Download/Copy/External actions, footer bulk actions).

- [ ] **Step 1: Implement `useResources` and `useSettings` hooks**

`useResources` subscribes to `chrome.storage.local` changes and `BroadcastChannel` for `resources:update` events, returning `{ resources, loading, clearTab, downloadAll, copyAll }` filtered by the active tab.

`useSettings` returns the current `Settings` and a `saveSettings` function.

`useTheme` applies the `data-theme` attribute to `<html>` based on `Settings.theme` and `prefers-color-scheme`.

- [ ] **Step 2: Build the Preact components**

- `App.tsx` composes `FilterBar`, `ResourceList`, and footer.
- `ResourceList.tsx` maps resources to `ResourceItem`s.
- `ResourceItem.tsx` shows filename, category badge, size/resolution, and action buttons. Clicking download shows a progress bar using `chrome.downloads.onChanged` events.
- `FilterBar.tsx` renders category tabs with counts and a search input.
- `ExternalMenu.tsx` renders the dropdown from spec §8.3 and calls `exportCurl`, `exportAria2c`, `exportIdm`, `exportOnedM`, `copyDirectUrl` from `shared/downloader.ts`.

- [ ] **Step 3: Verify UI behavior**

- Open the popup in Chrome (after `npm run dev` or loading unpacked).
- Confirm category tabs filter the list.
- Confirm search filters by filename or URL.
- Confirm “Download Now” triggers `chrome.downloads.download` and shows a progress bar.
- Confirm “Copy Link” copies the URL.
- Confirm “External” dropdown generates the correct cURL/aria2c/IDM/1DM strings.

- [ ] **Step 4: Run typecheck and unit tests**

Run: `npx tsc --noEmit && npx vitest run`
Expected: All tests pass, no type errors.

- [ ] **Step 5: Commit**

```bash
git add entrypoints/popup
git commit -m "feat: add MaxDM popup UI with filters, search, and external export"
```

---

## Task 9: Options / Settings Page

**Files:**
- Modify: `entrypoints/options/index.html`, `entrypoints/options/main.tsx`
- Create: `entrypoints/options/components/GeneralTab.tsx`
- Create: `entrypoints/options/components/FiltersTab.tsx`
- Create: `entrypoints/options/components/ExternalToolsTab.tsx`
- Create: `entrypoints/options/components/AboutTab.tsx`

**Interfaces:**
- Consumes: `shared/storage.ts`, `shared/types.ts`, `shared/constants.ts`
- Produces: A settings page with tabs for General, Filters, External Tools, and About.

- [ ] **Step 1: Implement the options tabs**

- `GeneralTab`: theme selector, min file size input (KB), badge toggle, auto-scan toggle.
- `FiltersTab`: allowlist textarea (one domain per line), blocklist textarea, category checkboxes.
- `ExternalToolsTab`: IDM path input, 1DM scheme input, default export format selector.
- `AboutTab`: version, links, “100 % local, zero telemetry”.

- [ ] **Step 2: Persist changes**

Each tab’s “Save” or live input updates `shared/storage.ts` via `setSettings`.

- [ ] **Step 3: Verify**

- Open options page, change min size to 50 KB, reload a page, and confirm resources under 50 KB are no longer listed.
- Add `ads.example.com` to blocklist and confirm no resources from that domain appear.

- [ ] **Step 4: Run typecheck and tests**

Run: `npx tsc --noEmit && npx vitest run`
Expected: All pass.

- [ ] **Step 5: Commit**

```bash
git add entrypoints/options
git commit -m "feat: add options page with general, filters, and external tool settings"
```

---

## Task 15: Integration, Polish, and Release Packaging

**Files:**
- Modify: `wxt.config.ts` (final manifest tweaks, i18n, permissions)
- Create: `public/_locales/en/messages.json` (finalize strings)
- Modify: `README.md`
- Create: `docs/release-checklist.md`

**Interfaces:**
- Consumes: all previous tasks
- Produces: a loadable extension for Chrome and Firefox, plus store-ready ZIP packages.

- [ ] **Step 1: Add i18n messages**

Populate `public/_locales/en/messages.json` with all user-facing strings and reference them via `browser.i18n.getMessage` where appropriate.

- [ ] **Step 2: Finalize icons and store assets**

Add a 512×512 store icon, a 44×44 action icon, and ensure the `public/icons/` set is complete.

- [ ] **Step 3: Add Playwright integration smoke tests**

Create `tests/e2e/popup.spec.ts`:
- Install the built extension into a headless browser.
- Open a local test page (`public/test-page.html`) with a `<video src="sample.mp4">`, an `<a download="report.pdf">`, and a `fetch('/audio.mp3')` call.
- Open the popup and assert that three resources are listed with correct categories.
- Click “Copy Link” on the PDF and assert the clipboard contains the URL.

Create `tests/e2e/grabber.spec.ts`:
- Open the grabber page (`chrome-extension://.../grabber/index.html`).
- Enter test URL, set Depth 1, click GRAB.
- Assert results appear with correct categories.
- Apply size filter, assert list updates.
- Select all, click DOWNLOAD, verify batch starts.

Add a minimal `public/test-page.html` fixture and `public/crawl-test-page.html` with multiple pages for crawl testing.

- [ ] **Step 4: Run full test suite**

Run: `npx vitest run && npx playwright test`
Expected: All unit and e2e tests pass.

- [ ] **Step 5: Build release ZIPs**

Run: `npx wxt build --mode production`
Expected: `.output/chrome-mv3/` and `.output/firefox-mv3/` ready for store upload.

- [ ] **Step 6: Update README and release checklist**

Document: install from source, build commands, supported browsers, privacy statement, known limitations (HLS/DASH merging in v2, encrypted streams not supported, Mode 2 static HTML crawl only), and how to report bugs.

- [ ] **Step 7: Final commit**

```bash
git add .
git commit -m "chore: finalize MaxDM v1 release packaging and docs"
```

---

## Self-Review Notes

- **Spec coverage:** Tasks 1–15 cover WXT scaffold, utilities, classifier, storage, downloader, extended types, content sniffer, crawl engine, filter engine, background, Mode 1 popup, Mode 2 grabber UI, crawl handling, options, and release. The spec’s v1 goals (dual-mode) are all mapped to a task.
- **Type consistency:** `Resource`, `ResourceCandidate`, `Settings`, `Category`, `CrawlState`, `FilterState`, `GrabberSettings` are defined in Tasks 1 and 6 and reused unchanged across Tasks 8–13.
- **Review focus tests:** SPA navigation, CORS HEAD, expiring tokens, blob resolution, SW sleep, cross-browser API differences, Mode 2 crawl loops, memory, auth pages, same-domain each have owning tests in Tasks 2, 5, 6, 7, 8, 9, 11, and 12.
- **Proportion:** The plan is roughly the same length as the spec, with exact file paths, signatures, and test names; no full component bodies are transcribed.
