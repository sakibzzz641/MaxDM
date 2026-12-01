# MaxDM State Report v1

Generated from the current working tree at commit `92a8264` (`git status --short` is clean prior to writing this report).

---

## 1. Environment

- **OS**: `Microsoft Windows NT 10.0.26300.0` (Windows)
- **Node**: `v24.22.1`
- **npm**: `11.19.1`
- **Playwright** (`npx playwright --version`): `Version 1.65.1`
- **WXT**: `0.21.5` (from `node_modules/wxt/package.json` and `wxt build` output; `package.json` specifies `"^0.21.5"`)
- **Browser used by e2e**: Playwright-bundled Chromium (`C:\Users\sakib\AppData\Local\ms-playwright\chromium-1255\chrome-win64\chrome.exe`) launched via `chromium.launchPersistentContext` with `headless: false` in `tests/e2e/harness.ts`

### `git log --oneline -15`

```text
92a8264 chore: progress - T0.3 complete, all gates green
af5900e fix: e2e harness and specs - fixed service worker detection and wait conditions
0628288 chore: ignore test-results and playwright-report
355c7a2 fix: AGENTS.md — add definition of done for failing specs
63b22f8 feat: e2e fixture specs — six failing specs for all fixture cases (direct, dynamic, manifest, alist, autoindex, referer)
ce71cbe feat: e2e harness with bundled Chromium — persistent context, extension load, popup helper, smoke spec
f8db608 fix: typecheck — USE_CRAWL_STATE, MAIN-world source, alist-api source, and postMessage bridge
1e15aea feat: fixture server Phase 0 — M7 direct links, dynamic extensionless MKV, XHR tokenized HLS manifest, fake Alist API, autoindex page, Referer-protected endpoint
334e9d2 chore: add resume-safe agent kit
d838bfc feat: complete Options, Grabber, and Sniffer overhaul per plan fix-options-grabber-sniffer.md - theme, downloader, custom extensions, ignored domains, grabber depth/redirects/includeSubdomains, Alist API interception, MAIN-world script, reclassify stale Image entries, 103 tests, both Chrome + Firefox builds clean, push to main
7758c7f fix: resolve webRequest video classification and SPA directory scanning
0173aff fix: resolve background service worker runtime error in Chrome MV3
92ea950 fix: resolve 4 runtime issues in Chrome extension
fdc877e load and ui fix
5afd0cf fix: update icon paths in manifest to use icons/ prefix
```

### `git status --short`

```text
(empty — clean working tree before creating MAXDM_STATE_REPORT_v1.md)
```

---

## 2. Project Tree (`git ls-files`, excluding `node_modules`, `.output`, `test-results`)

```text
.gitignore
AGENTS.md
CLAUDE.md
CODEMAP.md
MASTER_PROMPT.md
PLAN.md
PROGRESS.md
docs/plans/fix-options-grabber-sniffer.md
docs/plans/fix-pipeline-bugs.md
docs/plans/fix-runtime-grabber-ui.md
docs/plans/maxdm-implementation-plan.md
docs/superpowers/specs/2026-11-30-maxdm-browser-extension-design.md
entrypoint-shim.d.ts
entrypoints/background.ts
entrypoints/content.ts
entrypoints/grabber/App.tsx
entrypoints/grabber/components/ActionButtons.tsx
entrypoints/grabber/components/AdvancedFilterModal.tsx
entrypoints/grabber/components/DepthSelector.tsx
entrypoints/grabber/components/FileTypeCheckboxes.tsx
entrypoints/grabber/components/ResultsTable.tsx
entrypoints/grabber/components/SelectionToolbar.tsx
entrypoints/grabber/components/TargetUrlBar.tsx
entrypoints/grabber/hooks/useCrawlState.ts
entrypoints/grabber/hooks/useFilterEngine.ts
entrypoints/grabber/hooks/useSelection.ts
entrypoints/grabber/index.html
entrypoints/grabber/main.tsx
entrypoints/grabber/styles.css
entrypoints/mainWorld.content.ts
entrypoints/options/App.tsx
entrypoints/options/components/DomainsInput.tsx
entrypoints/options/components/DownloaderSelect.tsx
entrypoints/options/components/ExtensionsInput.tsx
entrypoints/options/components/ResetButton.tsx
entrypoints/options/components/SaveButton.tsx
entrypoints/options/components/ThemeToggle.tsx
entrypoints/options/components/Toast.tsx
entrypoints/options/hooks/useSettings.ts
entrypoints/options/index.html
entrypoints/options/main.tsx
entrypoints/options/styles.css
entrypoints/popup/App.tsx
entrypoints/popup/components/AdvancedGrabberButton.tsx
entrypoints/popup/components/BulkActions.tsx
entrypoints/popup/components/ErrorBoundary.tsx
entrypoints/popup/components/FilterBar.tsx
entrypoints/popup/components/Header.tsx
entrypoints/popup/components/ResourceItem.tsx
entrypoints/popup/components/ResourceList.tsx
entrypoints/popup/hooks/useResources.ts
entrypoints/popup/hooks/useSettings.ts
entrypoints/popup/hooks/useTheme.ts
entrypoints/popup/index.html
entrypoints/popup/main.tsx
entrypoints/popup/styles.css
package-lock.json
package.json
playwright.config.ts
public/_locales/en/messages.json
public/icons/icon-128.png
public/icons/icon-16.png
public/icons/icon-32.png
public/icons/icon-48.png
scripts/final-gen.cjs
scripts/gen-final.cjs
scripts/gen-icon.cjs
scripts/gen-png.cjs
scripts/gen.cjs
scripts/gen2.cjs
scripts/generate-icons.cjs
scripts/make-icon.cjs
scripts/mkpng.cjs
scripts/png-gen.cjs
scripts/proper-png.cjs
scripts/simple-icon.cjs
scripts/verify-png.cjs
shared/classifier.ts
shared/constants.ts
shared/crawlEngine.ts
shared/downloader.ts
shared/filterEngine.ts
shared/mainWorldBridge.ts
shared/sniffer.ts
shared/storage.ts
shared/types.ts
shared/utils.ts
tests/e2e/fixture/server.d.ts
tests/e2e/fixture/server.mjs
tests/e2e/fixture/server.test.mjs
tests/e2e/fixtures.spec.ts
tests/e2e/harness.ts
tests/e2e/popup.smoke.spec.ts
tests/shared/classifier.test.ts
tests/shared/crawlEngine.test.ts
tests/shared/downloader.test.ts
tests/shared/filterEngine.test.ts
tests/shared/mainWorldBridge.test.ts
tests/shared/sniffer.test.ts
tests/shared/storage.test.ts
tests/shared/utils.test.ts
tsconfig.json
uno.config.ts
vitest.config.ts
wxt.config.ts
```

---

## 3. Config Files

### `package.json`

```json
{
  "name": "maxdm",
  "version": "1.0.0",
  "description": "Professional media/file grabber for any webpage",
  "type": "module",
  "scripts": {
    "wxt": "wxt",
    "dev": "wxt dev",
    "build": "wxt build",
    "build:chrome": "wxt build -b chrome",
    "build:firefox": "wxt build -b firefox",
    "zip": "wxt zip",
    "test": "vitest",
    "test:run": "vitest run",
    "test:e2e": "playwright test",
    "typecheck": "tsc --noEmit",
    "lint": "eslint . --ext .ts,.tsx"
  },
  "dependencies": {
    "preact": "^11.2.0"
  },
  "devDependencies": {
    "@playwright/test": "^1.65.1",
    "@types/jsdom": "^30.0.0",
    "@unocss/vite": "^66.13.0",
    "@wxt-dev/unocss": "^1.0.1",
    "jsdom": "^31.0.1",
    "typescript": "^7.0.2",
    "unocss": "^66.13.0",
    "vitest": "^5.1.2",
    "wxt": "^0.21.5"
  }
}
```

### `wxt.config.ts`

```ts
import { defineConfig } from 'wxt';

export default defineConfig({
  browser: 'all',
  manifest: {
    name: 'MaxDM',
    description: 'Professional media/file grabber for any webpage',
    version: '1.0.0',
    default_locale: 'en',
    action: {},
    icons: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png' },
    permissions: ['downloads', 'activeTab', 'scripting', 'storage', 'alarms', 'tabs', 'webRequest'],
    host_permissions: ['<all_urls>'],
  },
  modules: ['@wxt-dev/unocss'],
});
```

### `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "jsxImportSource": "preact",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "paths": {
      "shared/*": ["./shared/*"]
    },
    "types": ["wxt"]
  },
  "include": ["entrypoints/**/*", "shared/**/*", "tests/**/*", "wxt.config.ts", "entrypoint-shim.d.ts"]
}
```

### `playwright.config.ts`

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
});
```

### `vitest.config.ts`

```ts
import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
  resolve: {
    alias: {
      shared: resolve(__dirname, 'shared'),
    },
  },
});
```

### `.gitignore`

```text
node_modules/
.output/
.wxt/
test-results/
playwright-report/
*.log
.DS_Store
Thumbs.db
```

---

## 4. Built Manifests

> Note: Because `wxt.config.ts` sets `browser: 'all'`, `npm run build` (`wxt build`) writes to `.output/all-mv3/` (timestamp `2026-12-01 3:29 PM`), whereas `tests/e2e/harness.ts` loads `.output/chrome-mv3/` (last written `2026-12-01 2:50 PM`, only refreshed by `npm run build:chrome`). Currently both `manifest.json` files have identical contents.

### `.output/chrome-mv3/manifest.json`

```json
{"manifest_version":3,"name":"MaxDM","description":"Professional media/file grabber for any webpage","version":"1.0.0","icons":{"16":"icons/icon-16.png","32":"icons/icon-32.png","48":"icons/icon-48.png","128":"icons/icon-128.png"},"default_locale":"en","action":{"default_title":"MaxDM","default_popup":"popup.html"},"permissions":["downloads","activeTab","scripting","storage","alarms","tabs","webRequest"],"host_permissions":["<all_urls>"],"background":{"service_worker":"background.js"},"options_ui":{"open_in_tab":false,"page":"options.html"},"content_scripts":[{"matches":["<all_urls>"],"all_frames":true,"run_at":"document_idle","js":["content-scripts/content.js"]},{"matches":["<all_urls>"],"run_at":"document_start","js":["content-scripts/mainWorld.js"],"world":"MAIN"}]}
```

### Raw `npm run build` output tail

```text
√ Built extension in 714 ms
  ├─ .output\all-mv3\manifest.json                  779 B   
  ├─ .output\all-mv3\grabber.html                   685 B   
  ├─ .output\all-mv3\options.html                   634 B   
  ├─ .output\all-mv3\popup.html                     617 B   
  ├─ .output\all-mv3\background.js                  9.19 kB 
  ├─ .output\all-mv3\chunks\constants-DuosA_DW.js   522 B   
  ├─ .output\all-mv3\chunks\grabber-D47jb_m2.js     26.00 kB
  ├─ .output\all-mv3\chunks\jsxRuntime-BC1hfkrp.js  17.51 kB
  ├─ .output\all-mv3\chunks\options-BtfRcKoP.js     6.89 kB 
  ├─ .output\all-mv3\chunks\popup-Bt9xSBUL.js       10.14 kB
  ├─ .output\all-mv3\chunks\useTheme-B0FQtfh0.js    1.35 kB 
  ├─ .output\all-mv3\content-scripts\content.js     10.31 kB
  ├─ .output\all-mv3\content-scripts\mainWorld.js   4.53 kB 
  ├─ .output\all-mv3\assets\grabber-9dGo9p-Z.css    6.43 kB 
  ├─ .output\all-mv3\assets\options-B8hoe_Ll.css    6.29 kB 
  ├─ .output\all-mv3\assets\popup-ZZQERqYg.css      9.49 kB 
  ├─ .output\all-mv3\_locales\en\messages.json      151 B   
  ├─ .output\all-mv3\icons\icon-128.png             529 B   
  ├─ .output\all-mv3\icons\icon-16.png              112 B   
  ├─ .output\all-mv3\icons\icon-32.png              168 B   
  └─ .output\all-mv3\icons\icon-48.png              229 B   
Σ Total size: 112.55 kB                           
√ Finished in 915 ms
```

---

## 5. Source Files

### `entrypoints/background.ts`

```ts
import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { upsertResource, reclassifyResourcesForTab } from '../shared/storage';
import { classifyResource } from '../shared/classifier';
import type { ResourceCandidate } from '../shared/types';

// Type declarations for chrome.webRequest API
interface WebRequestDetails {
  requestId: string;
  url: string;
  tabId: number;
  type: string;
  method?: string;
  timeStamp: number;
}

interface WebRequestHeadersDetails extends WebRequestDetails {
  requestHeaders?: { name: string; value: string }[];
  responseHeaders?: { name: string; value: string }[];
}

type WebRequestFilter = { urls: string[] };
type WebRequestExtraInfo = 'requestHeaders' | 'responseHeaders' | 'requestBody' | 'blocking' | 'extraHeaders';

const TRACKED_EXTENSIONS = [
  '.m3u8', '.mpd', '.mp4', '.mkv', '.webm', '.mov', '.avi', '.ts', '.flv', '.f4v',
  '.mp3', '.m4a', '.ogg', '.wav', '.flac', '.aac', '.opus',
  '.srt', '.vtt', '.ass', '.ssa', '.sub', '.sbv',
  '.pdf', '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz',
];

const TRACKED_MIME_PREFIXES = [
  'video/', 'audio/', 'application/vnd.apple.mpegurl', 'application/dash+xml',
  'application/x-subrip', 'text/vtt', 'application/pdf', 'application/zip',
  'application/x-rar-compressed', 'application/x-7z-compressed',
];

function shouldTrackRequest(url: string, mime?: string): boolean {
  if (!url || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('chrome-extension:')) {
    return false;
  }
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;

    const lowerUrl = url.toLowerCase();
    if (TRACKED_EXTENSIONS.some(ext => lowerUrl.includes(ext))) return true;
    if (mime && TRACKED_MIME_PREFIXES.some(prefix => mime.startsWith(prefix))) return true;
    if (/\.(m3u8|mpd|mp4|mkv|webm|mp3|srt|vtt)(\?|$)/i.test(url)) return true;
  } catch {
    return false;
  }
  return false;
}

export default defineBackground(() => {
  // Track pending requests to correlate headers with response
  const pendingRequests = new Map<string, { url: string; tabId: number }>();

  // onBeforeRequest - capture request URL early (no extraInfoSpec needed for non-blocking)
  const webRequest = (browser as any).webRequest;
  if (webRequest) {
    webRequest.onBeforeRequest.addListener(
      (details: WebRequestDetails) => {
        if (details.type === 'main_frame' || details.type === 'sub_frame') {
          return;
        }
        const url = details.url;
        if (shouldTrackRequest(url)) {
          pendingRequests.set(details.requestId, { url, tabId: details.tabId });
        }
      },
      { urls: ['<all_urls>'] } as WebRequestFilter
      // No extraInfoSpec for non-blocking onBeforeRequest in MV3
    );

    // onHeadersReceived - capture response headers + MIME type
    webRequest.onHeadersReceived.addListener(
      (details: WebRequestHeadersDetails) => {
        const pending = pendingRequests.get(details.requestId);
        if (!pending) return;

        const headers: Record<string, string> = {};
        if (details.responseHeaders) {
          for (const h of details.responseHeaders) {
            if (h.name && h.value) {
              headers[h.name.toLowerCase()] = h.value;
            }
          }
        }

        const mime = headers['content-type'];
        const contentLength = headers['content-length'];
        const size = contentLength ? parseInt(contentLength, 10) : undefined;

        // Check if we should track based on MIME or URL
        if (shouldTrackRequest(pending.url, mime)) {
          const candidate: ResourceCandidate = {
            url: pending.url,
            headers,
            size,
            mime,
            source: 'webRequest',
            tabId: pending.tabId,
            detectedAt: Date.now(),
          };

          try {
            const resource = classifyResource(candidate);
            upsertResource(resource);
          } catch (err) {
            console.error('[MaxDM] Failed to process webRequest resource:', err);
          }
        }

        pendingRequests.delete(details.requestId);
      },
      { urls: ['<all_urls>'] } as WebRequestFilter,
      ['responseHeaders'] as WebRequestExtraInfo[]
    );

    // Clean up onCompleted/onErrorOccurred
    webRequest.onCompleted.addListener(
      (details: WebRequestDetails) => {
        pendingRequests.delete(details.requestId);
      },
      { urls: ['<all_urls>'] } as WebRequestFilter
    );

    webRequest.onErrorOccurred.addListener(
      (details: WebRequestDetails) => {
        pendingRequests.delete(details.requestId);
      },
      { urls: ['<all_urls>'] } as WebRequestFilter
    );
  }

  // Handle messages from popup/content scripts. Guard registration and each API call
  // so unavailable APIs or restricted tabs cannot crash the service worker.
  try {
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type === 'sniffer:scan') {
        const tabId = sender.tab?.id ?? message.tabId;
        if (typeof tabId !== 'number') {
          sendResponse({ ok: false, payload: [] });
          return false;
        }

        browser.tabs.sendMessage(tabId, { type: 'sniffer:scan' })
          .then(async (response: any) => {
            const candidates = Array.isArray(response?.payload) ? response.payload : [];
            // Await each upsert to ensure storage persistence before responding
            for (const candidate of candidates) {
              try {
                const resource = classifyResource(candidate);
                await upsertResource({ ...resource, tabId });
              } catch (err) {
                console.error('[MaxDM] Failed to process scan result:', err);
              }
            }
            sendResponse({ ok: true, count: candidates.length });
          })
          .catch(() => {
            // Content script unavailable on restricted pages; this is expected.
            sendResponse({ ok: false, payload: [] });
          });
        return true;
      }

      if (message?.type === 'GET_RESOURCES') {
        const tabId = message.tabId;
        if (typeof tabId !== 'number' || tabId < 0) {
          sendResponse({ ok: false, resources: [] });
          return false;
        }
        reclassifyResourcesForTab(tabId).then(resources => {
          sendResponse({ ok: true, resources });
        }).catch(err => {
          console.error('[MaxDM] Failed to get/reclassify resources for tab:', err);
          sendResponse({ ok: false, resources: [] });
        });
        return true;
      }

      if (message?.type === 'sniffer:resource' && message.payload) {
        try {
          const candidate = { ...message.payload, tabId: sender.tab?.id ?? message.payload.tabId };
          if (typeof candidate.tabId === 'number' && candidate.tabId >= 0) {
            upsertResource(classifyResource(candidate));
          }
        } catch (err) {
          console.error('[MaxDM] Failed to process detected resource:', err);
        }
        sendResponse({ ok: true });
        return true;
      }

      return false;
    });
  } catch (err) {
    console.error('[MaxDM] Failed to register runtime message listener:', err);
  }

  console.log('[MaxDM] Background service worker started with webRequest sniffing');
});
```

### `entrypoints/content.ts`

```ts
import { defineContentScript } from 'wxt/utils/define-content-script';
import { createSniffer } from '../shared/sniffer';
import { getSettings } from '../shared/storage';
import { isMainWorldResourceMessage } from '../shared/mainWorldBridge';
import type { ResourceCandidate } from '../shared/types';
import { browser } from 'wxt/browser';

// Check if URL is a valid web page (not chrome://, edge://, about:, etc.)
function isValidPage(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  allFrames: true,
  main() {
    const url = window.location.href;

    // Skip injection on browser internal pages
    if (!isValidPage(url)) {
      console.log('[MaxDM] Content script skipped on non-HTTP page:', url);
      return;
    }

    getSettings().then((settings) => {
      const sniffer = createSniffer(
        (browser as any).tabs?.TAB_ID ?? 0,
        settings,
        (candidate: ResourceCandidate) => {
          // Let the background use sender.tab.id; content-script APIs do not expose it reliably.
          browser.runtime.sendMessage({ type: 'sniffer:resource', payload: candidate }).catch(() => {});
        }
      );
      sniffer.start();

      // Listen for scan requests from background/popup
      browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'sniffer:scan') {
          try {
            const candidates = sniffer.scanDOM();
            sendResponse({ ok: true, payload: candidates });
          } catch (err) {
            console.error('[MaxDM] Scan failed:', err);
            sendResponse({ ok: false, payload: [] });
          }
          return true;
        }
        return false;
      });
    });

    // Bridge MAIN-world detections to the background through the isolated content script.
    window.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (event.source !== window || !isMainWorldResourceMessage(event.data)) return;
      const candidate: ResourceCandidate = { ...event.data.payload, tabId: (browser as any).tabs?.TAB_ID ?? 0 };
      browser.runtime.sendMessage({ type: 'sniffer:resource', payload: candidate }).catch((err) => {
        console.error('[MaxDM] Failed to relay MAIN-world resource:', err);
      });
    }, false);
  },
});
```

### `entrypoints/mainWorld.content.ts`

```ts
import { defineContentScript } from 'wxt/utils/define-content-script';
import type { ResourceCandidate } from '../shared/types';
import { createMainWorldResourceMessage } from '../shared/mainWorldBridge';

// MAIN-world content script: runs in the page context, can intercept fetch/XHR and access page variables
export default defineContentScript({
  matches: ['<all_urls>'],
  world: 'MAIN',
  runAt: 'document_start',
  main() {

interface AlistFile {
  name: string;
  path: string;
  size: number;
  is_dir: boolean;
  modified: string;
  sign?: string;
  thumb?: string;
}

interface AlistResponse {
  code: number;
  message: string;
  data: {
    content: AlistFile[];
    total: number;
    readme: string;
    write: boolean;
    provider: string;
    enable_sign: boolean;
  };
}

// Track if we've already hooked fetch/XHR
let isHooked = false;
let hasSentInitialScan = false;

// Known media extensions for classification
const MEDIA_EXTENSIONS = [
  // Video
  '.m3u8', '.mpd', '.mp4', '.mkv', '.webm', '.mov', '.avi', '.ts', '.flv', '.f4v', '.mpeg', '.mpg', '.3gp', '.3g2',
  // Audio
  '.mp3', '.m4a', '.aac', '.ogg', '.wav', '.flac', '.opus', '.wma', '.mka',
  // Subtitle
  '.srt', '.vtt', '.ass', '.ssa', '.sub', '.sbv',
  // Document
  '.pdf', '.doc', '.docx', '.txt', '.rtf', '.xls', '.xlsx', '.ppt', '.pptx', '.md', '.csv',
  // Compressed/Archive
  '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.iso', '.tgz',
  // Program/Executable
  '.exe', '.apk', '.msi', '.dmg', '.deb', '.rpm', '.appimage', '.pkg',
  // Torrent
  '.torrent',
];

function hasMediaExtension(url: string): boolean {
  const lowerUrl = url.toLowerCase();
  return MEDIA_EXTENSIONS.some(ext => lowerUrl.includes(ext));
}

function classifyByExtension(url: string): string {
  const ext = new URL(url).pathname.split('.').pop()?.toLowerCase() || '';
  const videoExts = ['m3u8', 'mpd', 'mp4', 'mkv', 'webm', 'mov', 'avi', 'ts', 'flv', 'f4v', 'mpeg', 'mpg', '3gp', '3g2'];
  const audioExts = ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'flac', 'opus', 'wma', 'mka'];
  const subtitleExts = ['srt', 'vtt', 'ass', 'ssa', 'sub', 'sbv'];
  const documentExts = ['pdf', 'doc', 'docx', 'txt', 'rtf', 'xls', 'xlsx', 'ppt', 'pptx', 'md', 'csv'];
  const compressedExts = ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso', 'tgz'];
  const programExts = ['exe', 'apk', 'msi', 'dmg', 'deb', 'rpm', 'appimage', 'pkg'];
  const torrentExts = ['torrent'];

  if (videoExts.includes(ext)) return 'video';
  if (audioExts.includes(ext)) return 'audio';
  if (subtitleExts.includes(ext)) return 'subtitle';
  if (documentExts.includes(ext)) return 'document';
  if (compressedExts.includes(ext)) return 'compressed';
  if (programExts.includes(ext)) return 'program';
  if (torrentExts.includes(ext)) return 'torrent';
  return 'other';
}

function sendResource(candidate: ResourceCandidate) {
  window.postMessage(createMainWorldResourceMessage(candidate), window.location.origin);
}

// Hook fetch in MAIN world
function hookFetch() {
  if (isHooked) return;
  isHooked = true;

  const originalFetch = window.fetch;
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await originalFetch(input, init);

    try {
      const url = response.url;
      const contentType = response.headers.get('content-type') || '';

      // Check for Alist API responses
      if (url.includes('/api/fs/list') || url.includes('/api/public/list') || url.includes('/api/v2/files/list')) {
        const clonedResponse = response.clone();
        try {
          const json: any = await clonedResponse.json();
          if (json?.data?.content && Array.isArray(json.data.content)) {
            for (const file of json.data.content) {
              if (!file.is_dir && file.path && hasMediaExtension(file.path)) {
                const absoluteUrl = new URL(file.path, window.location.href).toString();
                sendResource({
                  url: absoluteUrl,
                  filename: file.name,
                  size: file.size,
                  source: 'alist-api',
                  tabId: 0, // will be set by background
                  detectedAt: Date.now(),
                });
              }
            }
          }
        } catch { /* ignore JSON parse errors */ }
      }

      // Check for direct media file responses
      if (hasMediaExtension(url) || contentType.startsWith('video/') || contentType.startsWith('audio/') || contentType.startsWith('application/')) {
        sendResource({
          url,
          mime: contentType,
          size: response.headers.get('content-length') ? parseInt(response.headers.get('content-length') || '0') : undefined,
          source: 'fetch',
          tabId: 0,
          detectedAt: Date.now(),
        });
      }
    } catch { /* ignore */ }

    return response;
  };
}

// Hook XHR in MAIN world
function hookXHR() {
  if (typeof XMLHttpRequest === 'undefined') return;

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function(method: string, url: string | URL) {
    (this as any)._maxdm_url = url;
    return originalOpen.apply(this, arguments as any);
  };

  XMLHttpRequest.prototype.send = function(body?: Document | BodyInit | null) {
    this.addEventListener('load', () => {
      if (this.status >= 200 && this.status < 300) {
        try {
          const url = (this as any)._maxdm_url || this.responseURL;
          const contentType = this.getResponseHeader('content-type') || '';

          // Check for Alist API responses
          if (url && (url.includes('/api/fs/list') || url.includes('/api/public/list') || url.includes('/api/v2/files/list'))) {
            try {
              const json = JSON.parse(this.responseText);
              if (json?.data?.content && Array.isArray(json.data.content)) {
                for (const file of json.data.content) {
                  if (!file.is_dir && file.path && hasMediaExtension(file.path)) {
                    const absoluteUrl = new URL(file.path, window.location.href).toString();
                    sendResource({
                      url: absoluteUrl,
                      filename: file.name,
                      size: file.size,
                      source: 'alist-api',
                      tabId: 0,
                      detectedAt: Date.now(),
                    });
                  }
                }
              }
            } catch { /* ignore */ }
          }

          // Check for direct media file responses
          if (hasMediaExtension(url) || contentType.startsWith('video/') || contentType.startsWith('audio/') || contentType.startsWith('application/')) {
            sendResource({
              url,
              mime: contentType,
              size: this.response ? (typeof this.response === 'string' ? this.response.length : this.response.byteLength) : undefined,
              source: 'xhr',
              tabId: 0,
              detectedAt: Date.now(),
            });
          }
        } catch { /* ignore */ }
      }
    });
    return originalSend.apply(this, arguments as any);
  };
}

// Scan DOM for clickable elements (Alist tables, etc.)
function scanDOM() {
  const candidates: ResourceCandidate[] = [];

  // Scan for links with media extensions
  document.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href') || '';
    const visibleText = (a.textContent || '').trim();
    if (href && hasMediaExtension(href)) {
      candidates.push({ url: new URL(href, window.location.href).toString(), source: 'dom', tabId: 0, detectedAt: Date.now() });
    } else if (visibleText && hasMediaExtension(visibleText)) {
      // Extensionless href but visible filename has extension
      candidates.push({ url: new URL(href, window.location.href).toString(), filename: visibleText, source: 'dom', tabId: 0, detectedAt: Date.now() });
    }
  });

  // Scan for Alist table rows with data attributes
  document.querySelectorAll('tr[data-path], tr[data-url], tr[data-name], a[data-url], [data-path]').forEach(el => {
    const path = el.getAttribute('data-path') || el.getAttribute('data-url') || el.getAttribute('href');
    const name = el.getAttribute('data-name') || el.textContent?.trim();
    const size = el.getAttribute('data-size') ? parseInt(el.getAttribute('data-size') || '0') : undefined;
    const isDir = el.getAttribute('data-is-dir') === 'true';

    if (path && !isDir && hasMediaExtension(path)) {
      candidates.push({
        url: new URL(path, window.location.href).toString(),
        filename: name || undefined,
        size,
        source: 'dom',
        tabId: 0,
        detectedAt: Date.now(),
      });
    } else if (name && hasMediaExtension(name)) {
      // Fallback: use visible name as filename, resolve path from href
      const href = el.getAttribute('href') || el.getAttribute('data-href');
      if (href) {
        candidates.push({
          url: new URL(href, window.location.href).toString(),
          filename: name,
          source: 'dom',
          tabId: 0,
          detectedAt: Date.now(),
        });
      }
    }
  });

  // Scan video/audio/source elements
  document.querySelectorAll('video, audio, source').forEach(el => {
    const src = el.getAttribute('src') || (el as HTMLVideoElement).src || (el as HTMLAudioElement).src;
    if (src && hasMediaExtension(src)) {
      candidates.push({ url: new URL(src, window.location.href).toString(), source: 'dom', tabId: 0, detectedAt: Date.now() });
    }
  });

  // Send all candidates
  for (const candidate of candidates) {
    sendResource(candidate);
  }
}

// Initialize hooks on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    hookFetch();
    hookXHR();
    // Initial DOM scan
    setTimeout(scanDOM, 100);
  });
} else {
  hookFetch();
  hookXHR();
  setTimeout(scanDOM, 100);
}

// Also rescan on mutations (SPA navigation) - only in browser environment
if (typeof MutationObserver !== 'undefined') {
  const observer = new MutationObserver(() => {
    if (!hasSentInitialScan) {
      hasSentInitialScan = true;
      setTimeout(scanDOM, 300);
    } else {
      setTimeout(scanDOM, 300);
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['href', 'src', 'data-href', 'data-url', 'data-path', 'data-name', 'data-size'],
  });
}

console.log('[MaxDM MAIN] Sniffer initialized');
  },
});
```

### `shared/classifier.ts`

```ts
import type { Resource, ResourceCandidate, Category } from './types';
import { MIME_TO_CATEGORY, EXT_TO_CATEGORY } from './constants';
import { dedupeKey } from './utils';

export function parseContentDisposition(header?: string): string | undefined {
  if (!header) return undefined;

  // Handle RFC 5987 encoded filename*
  const starMatch = header.match(/filename\*=([^;]+)/i);
  if (starMatch) {
    const encoded = starMatch[1].trim();
    // Format: encoding'language'value (e.g., UTF-8''report%202025.pdf)
    const parts = encoded.split("''");
    if (parts.length === 2) {
      try {
        return decodeURIComponent(parts[1]);
      } catch {
        // Fall through to regular filename
      }
    }
  }

  // Handle regular filename
  const direct = header.match(/filename\*?="([^"]+)"/i);
  if (direct) {
    return direct[1];
  }
  return undefined;
}

export function extractFilename(candidate: ResourceCandidate): string {
  const cd = parseContentDisposition(candidate.headers?.['content-disposition']);
  if (cd) return cd;
  if (candidate.filename) return candidate.filename;

  if (candidate.url.toLowerCase().startsWith('magnet:')) return 'magnet-link.torrent';

  const url = new URL(candidate.url);
  let name = url.pathname.split('/').pop() || 'resource';
  try { name = decodeURIComponent(name); } catch { /* ignore */ }
  if (!name.includes('.')) name = `${name}.unknown`;
  return name;
}

export function isManifestUrl(url: string): boolean {
  return /\.(m3u8|mpd)$/i.test(url);
}

// Known media extensions that should ALWAYS take priority over spoofed MIME types
const MEDIA_EXTENSIONS_PRIORITY: Record<string, Category> = {
  // Video - HIGHEST PRIORITY (includes streaming manifests)
  m3u8: 'video', mpd: 'video', mp4: 'video', mkv: 'video', webm: 'video',
  mov: 'video', avi: 'video', ts: 'video', flv: 'video', f4v: 'video',
  mpeg: 'video', mpg: 'video', '3gp': 'video', '3g2': 'video',

  // Audio
  mp3: 'audio', m4a: 'audio', aac: 'audio', ogg: 'audio', wav: 'audio',
  flac: 'audio', opus: 'audio', wma: 'audio', mka: 'audio',

  // Subtitle
  srt: 'subtitle', vtt: 'subtitle', ass: 'subtitle', ssa: 'subtitle',
  sub: 'subtitle', sbv: 'subtitle',

  // Document
  pdf: 'document', doc: 'document', docx: 'document', txt: 'document',
  rtf: 'document', xls: 'document', xlsx: 'document', ppt: 'document',
  pptx: 'document', html: 'document', htm: 'document', md: 'document',
  csv: 'document',

  // Compressed/Archive
  zip: 'compressed', rar: 'compressed', '7z': 'compressed', gz: 'compressed',
  tar: 'compressed', tgz: 'compressed', bz2: 'compressed', xz: 'compressed',
  iso: 'compressed',

  // Program/Executable
  exe: 'program', apk: 'program', msi: 'program', dmg: 'program',
  deb: 'program', rpm: 'program', appimage: 'program', pkg: 'program',

  // Torrent
  torrent: 'torrent',
};

export function classifyResource(candidate: ResourceCandidate): Resource {
  let category: Category = 'other';

  // ALWAYS check URL file extension FIRST (priority over spoofed MIME).
  // Parse pathname so query parameters and fragments do not hide the extension.
  let pathname = candidate.url;
  try {
    pathname = new URL(candidate.url).pathname;
  } catch {
    // Keep the input as-is for non-standard URLs; magnet links are handled below.
  }
  const urlExt = pathname.split('.').pop()?.toLowerCase() || '';
  const urlLower = candidate.url.toLowerCase();

  // Check for magnet links
  if (urlLower.startsWith('magnet:')) {
    category = 'torrent';
  }
  // Check known extensions in the URL pathname with priority
  else if (MEDIA_EXTENSIONS_PRIORITY[urlExt]) {
    category = MEDIA_EXTENSIONS_PRIORITY[urlExt];
  }
  // Fallback to MIME type if no priority extension matched
  else if (candidate.mime && MIME_TO_CATEGORY[candidate.mime]) {
    category = MIME_TO_CATEGORY[candidate.mime];
  }
  // Fallback to generic extension mapping
  else {
    category = EXT_TO_CATEGORY[urlExt] || 'other';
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

### `shared/sniffer.ts` (first 300 of 318 lines; exported symbols: `export interface Sniffer`, `export function createSniffer(tabId: number, settings: Settings, emit: (c: ResourceCandidate) => void): Sniffer`)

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
): Sniffer {
  const originalFetch = window.fetch;
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;
  let isActive = false;
  let mutationObserver: MutationObserver | null = null;
  let scanDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  // All tracked media extensions for DOM scanning
  const MEDIA_EXTENSIONS = [
    // Video
    '.m3u8', '.mpd', '.mp4', '.mkv', '.webm', '.mov', '.avi', '.ts', '.flv', '.f4v', '.mpeg', '.mpg', '.3gp', '.3g2',
    // Audio
    '.mp3', '.m4a', '.aac', '.ogg', '.wav', '.flac', '.opus', '.wma', '.mka',
    // Subtitle
    '.srt', '.vtt', '.ass', '.ssa', '.sub', '.sbv',
    // Document
    '.pdf', '.doc', '.docx', '.txt', '.rtf', '.xls', '.xlsx', '.ppt', '.pptx', '.md', '.csv',
    // Compressed/Archive
    '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.iso', '.tgz',
    // Program/Executable
    '.exe', '.apk', '.msi', '.dmg', '.deb', '.rpm', '.appimage', '.pkg',
    // Torrent
    '.torrent',
  ];

  const isBlocklisted = (url: string): boolean => {
    try {
      const hostname = new URL(url).hostname;
      return settings.blocklist.some(blocked => hostname === blocked || hostname.endsWith('.' + blocked));
    } catch { return false; }
  };

  const isAllowlisted = (url: string): boolean => {
    if (settings.allowlist.length === 0) return true;
    try {
      const hostname = new URL(url).hostname;
      return settings.allowlist.some(allowed => hostname === allowed || hostname.endsWith('.' + allowed));
    } catch { return false; }
  };

  const shouldEmit = (candidate: ResourceCandidate): boolean => {
    if (candidate.url.startsWith('data:') || candidate.url.startsWith('blob:')) return false;

    if (!isAllowlisted(candidate.url) || isBlocklisted(candidate.url)) return false;
    if (candidate.size !== undefined && candidate.size < settings.minSizeBytes) {
      const category = candidate.mime?.split('/')[0] || '';
      if (!['video', 'audio', 'document', 'subtitle', 'compressed'].includes(category)) {
        return false;
      }
    }
    return true;
  };

  const emitIfValid = (candidate: ResourceCandidate) => {
    if (shouldEmit(candidate)) {
      emit(candidate);
    }
  };

  // Resolve relative URLs against current page
  const resolveUrl = (url: string): string => {
    try {
      return new URL(url, window.location.href).toString();
    } catch {
      return url;
    }
  };

  // Debounced DOM scan
  const scheduleScan = () => {
    if (scanDebounceTimer) clearTimeout(scanDebounceTimer);
    scanDebounceTimer = setTimeout(() => {
      const candidates = scanDOM();
      candidates.forEach(emitIfValid);
    }, 300);
  };

  // MutationObserver callback
  const handleMutations = (mutations: MutationRecord[]) => {
    let shouldScan = false;
    for (const mutation of mutations) {
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const el = node as Element;
            // Check if new element or its descendants have relevant attributes
            if (el.matches('a[href], video, audio, source, embed, object, iframe, [data-href], [data-url], [data-src]') ||
                el.querySelector('a[href], video, audio, source, embed, object, iframe, [data-href], [data-url], [data-src]')) {
              shouldScan = true;
              break;
            }
          }
        }
      } else if (mutation.type === 'attributes' &&
                 ['href', 'src', 'data-href', 'data-url', 'data-src'].includes(mutation.attributeName || '')) {
        shouldScan = true;
      }
      if (shouldScan) break;
    }
    if (shouldScan) scheduleScan();
  };

  // Closure methods
  const handlePerformanceEntry = (entry: PerformanceResourceTiming): ResourceCandidate | undefined => {
    if (entry.name.startsWith('data:') || entry.name.startsWith('blob:')) return undefined;

    const candidate: ResourceCandidate = {
      url: entry.name,
      type: entry.initiatorType,
      size: entry.transferSize || entry.encodedBodySize,
      source: 'performance',
      tabId,
      detectedAt: Date.now(),
    };
    return candidate;
  };

  const handleFetchResponse = (url: string, headers: Record<string, string>, size?: number): ResourceCandidate | undefined => {
    if (url.startsWith('data:') || url.startsWith('blob:')) return undefined;

    const candidate: ResourceCandidate = {
      url,
      headers,
      size,
      mime: headers['content-type'] || headers['Content-Type'],
      source: 'fetch',
      tabId,
      detectedAt: Date.now(),
    };
    return candidate;
  };

  const scanDOM = (): ResourceCandidate[] => {
    const candidates: ResourceCandidate[] = [];

    // Video/Audio elements and sources
    document.querySelectorAll('video, audio').forEach(el => {
      el.querySelectorAll('source').forEach(source => {
        const src = source.getAttribute('src');
        if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
          candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
        }
      });
      const src = (el as HTMLVideoElement).src || (el as HTMLAudioElement).src;
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
      }
    });

    // Links with download attribute
    document.querySelectorAll('a[download]').forEach(a => {
      const href = a.getAttribute('href');
      const download = a.getAttribute('download');
      if (href && !href.startsWith('data:') && !href.startsWith('blob:')) {
        candidates.push({ url: resolveUrl(href), filename: download || undefined, source: 'dom', tabId, detectedAt: Date.now() });
      }
    });

    // All <a href> with media extensions (also check visible text for Alist/SPA extensionless routes)
    document.querySelectorAll('a[href]').forEach(a => {
      const href = a.getAttribute('href') || '';
      const visibleText = (a.textContent || '').trim();
      const lowerHref = href.toLowerCase();
      const lowerText = visibleText.toLowerCase();
      const hrefHasExt = MEDIA_EXTENSIONS.some(ext => lowerHref.includes(ext));
      const textHasExt = MEDIA_EXTENSIONS.some(ext => lowerText.endsWith(ext));

      if (href && !href.startsWith('data:') && !href.startsWith('blob:') && !href.startsWith('javascript:') && !href.startsWith('mailto:')) {
        if (hrefHasExt) {
          candidates.push({ url: resolveUrl(href), source: 'dom', tabId, detectedAt: Date.now() });
        } else if (textHasExt && visibleText) {
          // Extensionless SPA/Alist route with visible filename — resolve href and use visible text as filename
          candidates.push({ url: resolveUrl(href), filename: visibleText, source: 'dom', tabId, detectedAt: Date.now() });
        }
      }
    });

    // source elements (outside video/audio)
    document.querySelectorAll('source[src]').forEach(source => {
      const src = source.getAttribute('src');
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
      }
    });

    // embed, object elements
    document.querySelectorAll('embed[src], object[data]').forEach(el => {
      const src = el.getAttribute('src') || el.getAttribute('data');
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
      }
    });

    // iframe sources
    document.querySelectorAll('iframe[src]').forEach(f => {
      const src = f.getAttribute('src');
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
      }
    });

    // data-* attributes (common in SPAs)
    document.querySelectorAll('[data-href], [data-url], [data-src]').forEach(el => {
      const src = el.getAttribute('data-href') || el.getAttribute('data-url') || el.getAttribute('data-src');
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) {
        const lowerSrc = src.toLowerCase();
        if (MEDIA_EXTENSIONS.some(ext => lowerSrc.includes(ext))) {
          candidates.push({ url: resolveUrl(src), source: 'dom', tabId, detectedAt: Date.now() });
        }
      }
    });

    return candidates.filter(c => shouldEmit(c));
  };

  return {
    start() {
      if (isActive) return;
      isActive = true;

      // Initial DOM scan
      scanDOM().forEach(emitIfValid);

      // Setup MutationObserver for SPA/dynamic content
      if (typeof MutationObserver !== 'undefined') {
        mutationObserver = new MutationObserver(handleMutations);
        mutationObserver.observe(document.body || document.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['href', 'src', 'data-href', 'data-url', 'data-src'],
        });
      }

      // Network interception
      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const response = await originalFetch(input, init);
        const url = response.url;
        const headers: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        const contentLength = headers['content-length'];
        const size = contentLength ? parseInt(contentLength, 10) : undefined;

        const candidate = handleFetchResponse(url, headers, size);
        if (candidate) emitIfValid(candidate);

        return response;
      };

      XMLHttpRequest.prototype.open = function(method: string, url: string | URL) {
        (this as any)._maxdm_url = url;
        return originalXHROpen.apply(this, arguments as any);
      };

      XMLHttpRequest.prototype.send = function(body?: Document | BodyInit | null) {
        this.addEventListener('load', () => {
          if (this.status >= 200 && this.status < 300) {
            const url = (this as any)._maxdm_url || this.responseURL;
            const headers: Record<string, string> = {};
            const headerString = this.getAllResponseHeaders();
            headerString.split('\r\n').forEach(line => {
              const [key, ...valueParts] = line.split(':');
              if (key && valueParts.length) {
                headers[key.toLowerCase().trim()] = valueParts.join(':').trim();
              }
            });
            const size = this.response ? (typeof this.response === 'string' ? this.response.length : this.response.byteLength) : undefined;
            const candidate = handleFetchResponse(url, headers, size);
            if (candidate) emitIfValid(candidate);
          }
        });
        return originalXHRSend.apply(this, arguments as any);
      };
    },

    stop() {
      if (!isActive) return;
      isActive = false;

      // Cleanup MutationObserver
```

### `shared/storage.ts`

```ts
import { browser } from 'wxt/browser';
import type { Resource, Settings, ResourceCandidate } from './types';
import { DEFAULT_SETTINGS } from './constants';
import { classifyResource } from './classifier';

const SETTINGS_KEY = 'maxdm:settings';
const RESOURCES_PREFIX = 'maxdm:resources:';

export async function getResourcesForTab(tabId: number): Promise<Resource[]> {
  const result = await browser.storage.local.get(`${RESOURCES_PREFIX}${tabId}`);
  return result[`${RESOURCES_PREFIX}${tabId}`] as Resource[] || [];
}

export async function upsertResource(resource: Resource): Promise<void> {
  const key = `${RESOURCES_PREFIX}${resource.tabId}`;
  const existing = await getResourcesForTab(resource.tabId);
  const existingIndex = existing.findIndex(r => r.dedupeKey === resource.dedupeKey);

  if (existingIndex >= 0) {
    existing[existingIndex] = resource;
  } else {
    existing.push(resource);
  }

  await browser.storage.local.set({ [key]: existing });

  // Broadcast update
  broadcast({ type: 'resources:update', payload: resource });
}

export async function clearTabResources(tabId: number): Promise<void> {
  await browser.storage.local.remove(`${RESOURCES_PREFIX}${tabId}`);
  broadcast({ type: 'resources:clear', payload: { tabId } });
}

/** Re-classify resources for a tab using URL path extensions before trusting MIME. */
export async function reclassifyResourcesForTab(tabId: number): Promise<Resource[]> {
  const resources = await getResourcesForTab(tabId);
  const reclassified = resources.map(resource => {
    const candidate: ResourceCandidate = {
      url: resource.url,
      filename: resource.filename,
      mime: resource.mime,
      size: resource.size,
      headers: resource.headers,
      source: resource.source,
      tabId: resource.tabId,
      detectedAt: resource.detectedAt || Date.now(),
    };
    return classifyResource(candidate);
  });

  await browser.storage.local.set({ [`${RESOURCES_PREFIX}${tabId}`]: reclassified });
  broadcast({ type: 'resources:reclassified', payload: { tabId, resources: reclassified } });
  return reclassified;
}

export async function getSettings(): Promise<Settings> {
  const result = await browser.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(result[SETTINGS_KEY] || {}) };
}

export async function setSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
  broadcast({ type: 'settings:update', payload: settings });
}

// BroadcastChannel for cross-context communication
let broadcastChannel: BroadcastChannel | null = null;
const subscribers = new Set<(msg: any) => void>();

function getChannel(): BroadcastChannel {
  if (!broadcastChannel) {
    broadcastChannel = new BroadcastChannel('maxdm:resources');
    broadcastChannel.onmessage = (event) => {
      for (const fn of subscribers) {
        fn(event.data);
      }
    };
  }
  return broadcastChannel;
}

export function broadcast(message: { type: string; payload?: any }): void {
  try {
    const channel = getChannel();
    channel.postMessage(message);
  } catch {
    // BroadcastChannel not available (e.g., Firefox content script)
    // Fallback: use runtime.sendMessage
    try {
      browser.runtime.sendMessage(message);
    } catch {
      // Ignore if no listener
    }
  }
}

export function onBroadcast(handler: (msg: any) => void): () => void {
  subscribers.add(handler);
  return () => subscribers.delete(handler);
}
```

### `shared/messages.ts`

*Does not exist in the committed state.*

### `shared/mainWorldBridge.ts`

```ts
import type { ResourceCandidate } from './types';

export const MAIN_WORLD_MESSAGE_SOURCE = 'maxdm:main-world' as const;
export const MAIN_WORLD_RESOURCE_FOUND = 'RESOURCE_FOUND' as const;

export interface MainWorldResourceMessage {
  source: typeof MAIN_WORLD_MESSAGE_SOURCE;
  type: typeof MAIN_WORLD_RESOURCE_FOUND;
  payload: ResourceCandidate;
}

export function createMainWorldResourceMessage(candidate: ResourceCandidate): MainWorldResourceMessage {
  return {
    source: MAIN_WORLD_MESSAGE_SOURCE,
    type: MAIN_WORLD_RESOURCE_FOUND,
    payload: candidate,
  };
}

export function isMainWorldResourceMessage(value: unknown): value is MainWorldResourceMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Partial<MainWorldResourceMessage>;
  const payload = message.payload;
  return message.source === MAIN_WORLD_MESSAGE_SOURCE
    && message.type === MAIN_WORLD_RESOURCE_FOUND
    && !!payload
    && typeof payload.url === 'string'
    && typeof payload.source === 'string'
    && typeof payload.tabId === 'number'
    && typeof payload.detectedAt === 'number';
}
```

### `shared/crawlEngine.ts` (first 300 of 322 lines; exported symbols: `export const crawlEngine = { start(settings: GrabberSettings, onProgress: (state: CrawlState) => void): Promise<Resource[]>; stop(): void; fetchPageWithJson(url: string, timeoutMs: number): Promise<{ html: string | null; json: AlistResponse | null; contentType: string }>; extractFromAlistJson(json: AlistResponse, baseUrl: string): { name: string; path: string; size: number; is_dir: boolean }[]; extractLinks(html: string, baseUrl: string, customExtensions?: string[]): string[]; isSameDomain(url: string, baseUrl: string, includeSubdomains: boolean): boolean; normalizeUrl(url: string): string; passesFilters(candidate: Resource, settings: GrabberSettings): boolean }`)

```ts
import type { GrabberSettings, FilterState, Resource, Category, CrawlItem, CrawlState } from './types';
import { classifyResource } from './classifier';

let abortController: AbortController | null = null;
let activeFetches = 0;

// Alist API response types
interface AlistFile {
  name: string;
  path: string;
  size: number;
  is_dir: boolean;
  modified: string;
  sign?: string;
  thumb?: string;
}

interface AlistResponse {
  code: number;
  message: string;
  data: {
    content: AlistFile[];
    total: number;
    readme: string;
    write: boolean;
    provider: string;
    enable_sign: boolean;
  };
}

export const crawlEngine = {
  async start(
    settings: GrabberSettings,
    onProgress: (state: CrawlState) => void
  ): Promise<Resource[]> {
    abortController = new AbortController();
    const queue: CrawlItem[] = [{ url: settings.targetUrl, depth: 0 }];
    const visited = new Set<string>();
    const results: Resource[] = [];
    const errors: string[] = [];
    let currentDepth = 0;

    const state: CrawlState = {
      queue,
      visited,
      results,
      currentDepth,
      maxDepth: settings.maxDepth,
      isRunning: true,
      errors
    };
    onProgress(state);

    while (queue.length > 0 && results.length < settings.crawlMaxPages && !abortController?.signal.aborted) {
      // Wait for concurrency slot
      while (activeFetches >= settings.crawlConcurrency) {
        await new Promise(r => setTimeout(r, 50));
        if (abortController?.signal.aborted) break;
      }
      if (abortController?.signal.aborted) break;

      const item = queue.shift()!;
      const normalizedUrl = this.normalizeUrl(item.url);
      if (visited.has(normalizedUrl)) continue;
      visited.add(normalizedUrl);

      activeFetches++;
      try {
        const response = await this.fetchPageWithJson(item.url, settings.crawlTimeoutMs);
        const { html, json, contentType } = response;

        // Try to parse Alist JSON API response first
        if (json) {
          const alistFiles = this.extractFromAlistJson(json, item.url);
          for (const file of alistFiles) {
            if (file.is_dir) {
              // It's a directory - enqueue for crawling if depth allows
              if (item.depth < settings.maxDepth) {
                queue.push({ url: file.path, depth: item.depth + 1 });
              }
            } else {
              // It's a file - classify and add to results
              const candidate = classifyResource({
                url: file.path,
                size: file.size,
                filename: file.name,
                source: 'crawl',
                tabId: 0,
                detectedAt: Date.now(),
              });
              if (this.passesFilters(candidate, settings)) {
                results.push(candidate);
              }
            }
          }
        }

        // Also parse HTML for links (works for regular pages and Alist directory listings)
        if (html) {
          // Classify the page URL itself as a resource
          const pageResource = classifyResource({
            url: item.url,
            source: 'crawl',
            tabId: 0,
            detectedAt: Date.now(),
          });
          if (this.passesFilters(pageResource, settings)) {
            results.push(pageResource);
          }

          // Extract resource candidates from links
          const links = this.extractLinks(html, item.url, settings.customExtensions);
          for (const link of links) {
            const candidate = classifyResource({
              url: link,
              source: 'crawl',
              tabId: 0,
              detectedAt: Date.now(),
            });
            if (this.passesFilters(candidate, settings)) {
              results.push(candidate);
            }

            // Enqueue sub-links if depth allows
            if (item.depth < settings.maxDepth) {
              if (this.isSameDomain(link, settings.targetUrl, settings.includeSubdomains)) {
                queue.push({ url: link, depth: item.depth + 1 });
              }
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

  stop() {
    abortController?.abort();
    activeFetches = 0;
  },

  async fetchPageWithJson(url: string, timeoutMs: number): Promise<{ html: string | null; json: AlistResponse | null; contentType: string }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        credentials: 'include',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7',
        }
      });
      const contentType = res.headers.get('content-type') || '';
      let html: string | null = null;
      let json: AlistResponse | null = null;

      if (contentType.includes('application/json')) {
        json = await res.json();
      } else {
        html = await res.text();
      }

      return { html, json, contentType };
    } finally {
      clearTimeout(timeout);
    }
  },

  extractFromAlistJson(json: AlistResponse, baseUrl: string): { name: string; path: string; size: number; is_dir: boolean }[] {
    const files: { name: string; path: string; size: number; is_dir: boolean }[] = [];
    if (!json.data?.content) return files;

    const base = new URL(baseUrl);
    for (const file of json.data.content) {
      try {
        const absolutePath = new URL(file.path, base).toString();
        files.push({
          name: file.name,
          path: absolutePath,
          size: file.size,
          is_dir: file.is_dir,
        });
      } catch { /* ignore invalid */ }
    }
    return files;
  },

  extractLinks(html: string, baseUrl: string, customExtensions: string[] = []): string[] {
    const urls = new Set<string>();
    const base = new URL(baseUrl);

    // Media extensions to look for
    const mediaExtensions = [
      // Video
      '.m3u8', '.mpd', '.mp4', '.mkv', '.webm', '.mov', '.avi', '.ts', '.flv', '.f4v', '.mpeg', '.mpg', '.3gp', '.3g2',
      // Audio
      '.mp3', '.m4a', '.aac', '.ogg', '.wav', '.flac', '.opus', '.wma', '.mka',
      // Subtitle
      '.srt', '.vtt', '.ass', '.ssa', '.sub', '.sbv',
      // Document
      '.pdf', '.doc', '.docx', '.txt', '.rtf', '.xls', '.xlsx', '.ppt', '.pptx', '.md', '.csv',
      // Compressed/Archive
      '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.iso', '.tgz',
      // Program/Executable
      '.exe', '.apk', '.msi', '.dmg', '.deb', '.rpm', '.appimage', '.pkg',
      // Torrent
      '.torrent',
      ...customExtensions.map(ext => ext.startsWith('.') ? ext : '.' + ext),
    ];

    // Pattern 1: href/src attributes
    const attrPatterns = [
      /href\s*=\s*["']([^"']+)["']/gi,
      /src\s*=\s*["']([^"']+)["']/gi,
      /data-href\s*=\s*["']([^"']+)["']/gi,
      /data-url\s*=\s*["']([^"']+)["']/gi,
      /data-src\s*=\s*["']([^"']+)["']/gi,
      /data-path\s*=\s*["']([^"']+)["']/gi,
    ];

    for (const pattern of attrPatterns) {
      let match;
      while ((match = pattern.exec(html)) !== null) {
        try {
          const candidate = match[1];
          // Skip javascript:, mailto:, data:, and other non-http schemes
          if (candidate.startsWith('javascript:') ||
              candidate.startsWith('mailto:') ||
              candidate.startsWith('data:') ||
              candidate.startsWith('#')) {
            continue;
          }
          const absolute = new URL(candidate, base).toString();
          // Only keep http/https URLs
          if (absolute.startsWith('http://') || absolute.startsWith('https://')) {
            urls.add(absolute);
          }
        } catch { /* ignore invalid */ }
      }
    }

    // Pattern 2: Direct media URLs in text (for JSON-embedded URLs, etc.)
    const mediaUrlPattern = new RegExp(`https?://[^\\s<>"']+\\.(${mediaExtensions.map(e => e.slice(1)).join('|')})(\\?[^\\s<>"']*)?`, 'gi');
    let mediaMatch;
    while ((mediaMatch = mediaUrlPattern.exec(html)) !== null) {
      urls.add(mediaMatch[0]);
    }

    // Pattern 3: Alist clickable rows - look for data attributes with file info
    const alistRowPattern = /<tr[^>]*data-(?:name|path|size|sign)="([^"]*)"[^>]*>/gi;
    let rowMatch;
    while ((rowMatch = alistRowPattern.exec(html)) !== null) {
      // The row might have multiple data attributes, try to find the path
      const rowHtml = rowMatch[0];
      const pathMatch = rowHtml.match(/data-path="([^"]*)"/i) || rowHtml.match(/data-url="([^"]*)"/i) || rowHtml.match(/href="([^"]*)"/i);
      if (pathMatch) {
        try {
          const absolute = new URL(pathMatch[1], base).toString();
          if (absolute.startsWith('http://') || absolute.startsWith('https://')) {
            urls.add(absolute);
          }
        } catch { /* ignore */ }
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
      const tracking = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref', 'source', 'medium', 'campaign'];
      for (const p of tracking) u.searchParams.delete(p);
      return u.toString();
    } catch { return url; }
  },
```

### `shared/types.ts`

```ts
export type Category =
  | 'video'
  | 'subtitle'
  | 'audio'
  | 'image'
  | 'document'
  | 'compressed'
  | 'program'
  | 'torrent'
  | 'other';

export interface ResourceCandidate {
  url: string;
  type?: string;
  mime?: string;
  headers?: Record<string, string>;
  filename?: string;
  size?: number;
  tabId: number;
  source: 'performance' | 'fetch' | 'xhr' | 'dom' | 'blob' | 'webRequest' | 'crawl' | 'alist-api';
  detectedAt: number;
}

export interface Resource {
  id: string;
  url: string;
  filename: string;
  category: Category;
  mime?: string;
  size?: number;
  duration?: number;
  resolution?: string;
  headers?: Record<string, string>;
  source: ResourceCandidate['source'];
  tabId: number;
  dedupeKey: string;
  expiresSoon?: boolean;
  downloadedAt?: number;
  detectedAt?: number;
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
  defaultExternalFormat: 'browser' | 'curl' | 'aria2c' | 'idm' | 'onedm';
  // Crawl settings
  crawlTimeoutMs: number;
  crawlConcurrency: number;
  crawlMaxPages: number;
  crawlUserAgent: string;
  // Advanced Grabber settings
  grabberDepth: 0 | 1 | 2;
  grabberFollowRedirects: boolean;
  grabberIncludeSubdomains: boolean;
  // Sniffer settings
  customExtensions: string[];
  ignoredDomains: string[];
}

export interface CrawlItem {
  url: string;
  depth: number;
}

export interface CrawlState {
  queue: CrawlItem[];
  visited: Set<string>;
  results: Resource[];
  currentDepth: number;
  maxDepth: number;
  isRunning: boolean;
  errors: string[];
}

export interface FilterState {
  minSize: number;
  maxSize: number;
  minDuration: number;
  maxDuration: number;
  includeKeywords: string[];
  excludeKeywords: string[];
  sortBy: 'size' | 'name' | 'type' | 'duration';
  sortOrder: 'asc' | 'desc';
  showFullFilename: boolean;
}

export interface GrabberSettings {
  targetUrl: string;
  maxDepth: number;
  followRedirects: boolean;
  includeSubdomains: boolean;
  enabledCategories: Record<Category, boolean>;
  customExtensions: string[];
  filters: FilterState;
  crawlTimeoutMs: number;
  crawlConcurrency: number;
  crawlMaxPages: number;
  crawlUserAgent: string;
}

export type DownloadFormat = 'browser' | 'curl' | 'aria2c' | 'idm' | 'onedm';
```

### `shared/constants.ts`

```ts
import type { Category, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  minSizeBytes: 100 * 1024,
  badgeEnabled: true,
  autoScan: true,
  allowlist: [],
  blocklist: [],
  categories: {
    video: true,
    subtitle: true,
    audio: true,
    image: true,
    document: true,
    compressed: true,
    program: false,
    torrent: false,
    other: false
  },
  idmPath: '',
  onedMScheme: 'https',
  defaultExternalFormat: 'curl',
  crawlTimeoutMs: 10000,
  crawlConcurrency: 5,
  crawlMaxPages: 100,
  crawlUserAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  // Advanced Grabber settings
  grabberDepth: 1,
  grabberFollowRedirects: true,
  grabberIncludeSubdomains: false,
  // Sniffer settings
  customExtensions: [],
  ignoredDomains: [],
};

export const TRACKING_PARAMS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'ref', 'source', 'medium', 'campaign',
];

export const MIME_TO_CATEGORY: Record<string, Category> = {
  // Video
  'video/mp4': 'video',
  'video/webm': 'video',
  'video/x-matroska': 'video',
  'video/quicktime': 'video',
  'video/x-msvideo': 'video',
  'application/vnd.apple.mpegurl': 'video',  // m3u8
  'application/dash+xml': 'video',  // mpd
  'video/mpeg': 'video',
  'video/3gpp': 'video',
  'video/3gpp2': 'video',
  'application/x-mpegURL': 'video',

  // Subtitle
  'application/x-subrip': 'subtitle',  // srt
  'text/vtt': 'subtitle',  // vtt
  'text/x-ssa': 'subtitle',  // ssa
  'application/x-ass': 'subtitle',  // ass

  // Audio
  'audio/mpeg': 'audio',
  'audio/mp4': 'audio',
  'audio/webm': 'audio',
  'audio/ogg': 'audio',
  'audio/wav': 'audio',
  'audio/flac': 'audio',
  'audio/aac': 'audio',
  'audio/x-m4a': 'audio',
  'audio/opus': 'audio',

  // Image
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/gif': 'image',
  'image/webp': 'image',
  'image/svg+xml': 'image',
  'image/avif': 'image',
  'image/bmp': 'image',
  'image/tiff': 'image',

  // Document
  'application/pdf': 'document',
  'application/msword': 'document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'document',
  'text/plain': 'document',
  'text/html': 'document',
  'application/rtf': 'document',

  // Compressed/Archive
  'application/zip': 'compressed',
  'application/x-rar-compressed': 'compressed',
  'application/x-7z-compressed': 'compressed',
  'application/gzip': 'compressed',
  'application/x-tar': 'compressed',
  'application/x-bzip2': 'compressed',
  'application/x-xz': 'compressed',

  // Program/Executable
  'application/octet-stream': 'program',
  'application/x-executable': 'program',
  'application/x-msdownload': 'program',
  'application/vnd.android.package-archive': 'program',  // apk
  'application/x-deb': 'program',
  'application/x-rpm': 'program',

  // Torrent
  'application/x-bittorrent': 'torrent',
};

export const EXT_TO_CATEGORY: Record<string, Category> = {
  // Video
  mp4: 'video', mkv: 'video', webm: 'video', mov: 'video', avi: 'video',
  ts: 'video', m3u8: 'video', mpd: 'video', mpeg: 'video', mpg: 'video',
  '3gp': 'video', '3g2': 'video', flv: 'video', f4v: 'video',

  // Subtitle
  srt: 'subtitle', vtt: 'subtitle', ass: 'subtitle', ssa: 'subtitle',
  sub: 'subtitle', sbv: 'subtitle',

  // Audio
  mp3: 'audio', m4a: 'audio', aac: 'audio', ogg: 'audio', wav: 'audio',
  flac: 'audio', opus: 'audio', wma: 'audio', mka: 'audio',

  // Image
  jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image',
  svg: 'image', avif: 'image', bmp: 'image', tiff: 'image', ico: 'image',

  // Document
  pdf: 'document', doc: 'document', docx: 'document', txt: 'document',
  rtf: 'document', xls: 'document', xlsx: 'document', ppt: 'document',
  pptx: 'document', html: 'document', htm: 'document', md: 'document',
  csv: 'document',

  // Compressed
  zip: 'compressed', rar: 'compressed', '7z': 'compressed', gz: 'compressed',
  tar: 'compressed', tgz: 'compressed', bz2: 'compressed', xz: 'compressed',
  iso: 'compressed',

  // Program
  exe: 'program', apk: 'program', msi: 'program', deb: 'program',
  rpm: 'program', appimage: 'program', dmg: 'program', pkg: 'program',

  // Torrent
  torrent: 'torrent', magnet: 'torrent',
};
```

### `entrypoints/popup/hooks/useResources.ts`

```ts
import { useState, useEffect, useCallback } from 'preact/hooks';
import { getResourcesForTab, onBroadcast, clearTabResources } from '../../../shared/storage';
import { downloadNow } from '../../../shared/downloader';
import type { Resource } from '../../../shared/types';
import { browser } from 'wxt/browser';

export function useResources() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTabId, setActiveTabId] = useState(0);

  const loadResources = useCallback(async (tabId?: number) => {
    try {
      let targetTabId = tabId;
      if (!targetTabId) {
        const tabs = await browser.tabs.query({ active: true, currentWindow: true });
        const tab = tabs[0];
        if (tab?.id) {
          targetTabId = tab.id;
        }
      }
      if (targetTabId) {
        setActiveTabId(targetTabId);
        // Use GET_RESOURCES message to background which will query storage
        const response = await browser.runtime.sendMessage({ type: 'GET_RESOURCES', tabId: targetTabId });
        if (response?.ok && Array.isArray(response.resources)) {
          setResources(response.resources);
        }
      }
    } catch (err) {
      console.error('[MaxDM] Failed to load resources:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const triggerScanAndLoad = useCallback(async () => {
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (tab?.id) {
        // Trigger scan and wait for it to complete (background awaits upserts)
        const scanResponse = await browser.runtime.sendMessage({ type: 'sniffer:scan', tabId: tab.id });
        if (scanResponse?.ok) {
          // Scan completed, now load the updated resources
          await loadResources(tab.id);
        }
      }
    } catch (err) {
      console.error('[MaxDM] Failed to trigger scan and load:', err);
    }
  }, [loadResources]);

  useEffect(() => {
    triggerScanAndLoad(); // Immediate scan + load on popup open

    const unsubscribe = onBroadcast((msg) => {
      if (msg.type === 'resources:update' && msg.payload.tabId === activeTabId) {
        loadResources(activeTabId);
      }
    });

    return () => unsubscribe();
  }, [activeTabId, loadResources, triggerScanAndLoad]);

  const clearTab = async () => {
    await clearTabResources(activeTabId);
    setResources([]);
  };

  const downloadAll = async () => {
    for (const resource of resources) {
      try {
        await downloadNow(resource);
      } catch (err) {
        console.error('Download failed:', err);
      }
    }
  };

  const copyAll = async () => {
    const urls = resources.map(r => r.url).join('\n');
    await navigator.clipboard.writeText(urls);
  };

  return {
    resources,
    loading,
    clearTab,
    downloadAll,
    copyAll,
    refresh: () => loadResources(activeTabId),
    rescan: triggerScanAndLoad,
  };
}
```

### `entrypoints/grabber/hooks/useCrawlState.ts`

```ts
import { useState, useCallback } from 'preact/hooks';
import { crawlEngine } from 'shared/crawlEngine';
import { classifyResource } from 'shared/classifier';
import { browser } from 'wxt/browser';
import type { GrabberSettings, CrawlState, Resource } from 'shared/types';

export function useCrawlState() {
  const [crawlState, setCrawlState] = useState<CrawlState>({
    queue: [],
    visited: new Set(),
    results: [],
    currentDepth: 0,
    maxDepth: 0,
    isRunning: false,
    errors: [],
  });
  const [loading, setLoading] = useState(false);

  const importTabResources = useCallback(async (tabId: number) => {
    try {
      const response: { ok?: boolean; resources?: Resource[] } = await browser.runtime.sendMessage({ type: 'GET_RESOURCES', tabId });
      if (response?.ok && Array.isArray(response.resources)) {
        // Re-classify resources to fix misclassifications (e.g., Image → Video)
        const reclassified = response.resources.map(r => {
          // If category is 'image' but URL has video/audio/stream extension, re-classify
          const urlExt = new URL(r.url).pathname.split('.').pop()?.toLowerCase() || '';
          const videoExts = ['m3u8', 'mpd', 'mp4', 'mkv', 'webm', 'mov', 'avi', 'ts', 'flv', 'f4v', 'mpeg', 'mpg', '3gp', '3g2'];
          const audioExts = ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'flac', 'opus', 'wma', 'mka'];
          const streamExts = [...videoExts, ...audioExts];

          if (r.category === 'image' && streamExts.includes(urlExt)) {
            return classifyResource({
              url: r.url,
              mime: r.mime,
              size: r.size,
              headers: r.headers,
              source: r.source,
              tabId: r.tabId,
              detectedAt: r.detectedAt || Date.now(),
            });
          }
          return r;
        });

        setCrawlState(prev => ({ ...prev, results: reclassified }));
      }
    } catch (err) {
      console.error('[MaxDM Grabber] Failed to import tab resources:', err);
    }
  }, []);

  const startCrawl = useCallback(async (settings: any) => {
    setLoading(true);
    setCrawlState(prev => ({ ...prev, isRunning: true, queue: [], visited: new Set(), results: [], currentDepth: 0, maxDepth: settings.maxDepth, errors: [] }));

    try {
      const results = await crawlEngine.start({
        targetUrl: settings.targetUrl,
        maxDepth: settings.maxDepth,
        followRedirects: settings.followRedirects,
        includeSubdomains: settings.includeSubdomains,
        enabledCategories: settings.enabledCategories,
        customExtensions: settings.customExtensions,
        filters: settings.filters,
        crawlTimeoutMs: 10000,
        crawlConcurrency: 5,
        crawlMaxPages: 100,
        crawlUserAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      }, (state) => {
        setCrawlState(state);
      });
    } catch (err) {
      console.error('Crawl error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const stopCrawl = () => {
    // The crawl engine handles stopping internally
  };

  return {
    resources: crawlState.results,
    crawlState,
    startCrawl: async (settings: any) => {
      const results = await crawlEngine.start({
        targetUrl: settings.targetUrl,
        maxDepth: settings.maxDepth,
        followRedirects: settings.followRedirects,
        includeSubdomains: settings.includeSubdomains,
        enabledCategories: settings.enabledCategories,
        customExtensions: settings.customExtensions,
        filters: settings.filters,
        crawlTimeoutMs: 10000,
        crawlConcurrency: 5,
        crawlMaxPages: 100,
        crawlUserAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      }, (state) => {
        // We don't update state in real-time for simplicity
      });
      return results;
    },
    stopCrawl,
    loading,
    importTabResources,
  };
}
```

### `entrypoints/grabber/App.tsx`

```tsx
import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useCrawlState } from './hooks/useCrawlState';
import { useFilterEngine } from './hooks/useFilterEngine';
import { useSelection } from './hooks/useSelection';
import { TargetUrlBar } from './components/TargetUrlBar';
import { DepthSelector } from './components/DepthSelector';
import { FileTypeCheckboxes } from './components/FileTypeCheckboxes';
import { AdvancedFilterModal } from './components/AdvancedFilterModal';
import { ResultsTable } from './components/ResultsTable';
import { SelectionToolbar } from './components/SelectionToolbar';
import { ActionButtons } from './components/ActionButtons';
import { useSettings } from '../popup/hooks/useSettings';
import { useTheme } from '../popup/hooks/useTheme';
import { crawlEngine } from 'shared/crawlEngine';
import { classifyResource } from 'shared/classifier';
import { exportCurl, exportAria2c, exportIdm, exportOnedM } from 'shared/downloader';
import type { GrabberSettings, FilterState, Resource, Category } from 'shared/types';
import { DEFAULT_SETTINGS } from 'shared/constants';
import { browser } from 'wxt/browser';
import './styles.css';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const { settings } = useSettings();

  const [grabberSettings, setGrabberSettings] = useState<GrabberSettings>({
    targetUrl: '',
    maxDepth: 1,
    followRedirects: true,
    includeSubdomains: false,
    enabledCategories: DEFAULT_SETTINGS.categories,
    customExtensions: [],
    filters: {
      minSize: 0,
      maxSize: Infinity,
      minDuration: 0,
      maxDuration: Infinity,
      includeKeywords: [],
      excludeKeywords: [],
      sortBy: 'size',
      sortOrder: 'desc',
      showFullFilename: false,
    },
    crawlTimeoutMs: 10000,
    crawlConcurrency: 5,
    crawlMaxPages: 100,
    crawlUserAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  });

  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showAddUrls, setShowAddUrls] = useState(false);
  const [addUrlsText, setAddUrlsText] = useState('');

  const { resources: crawlResults, loading: crawlLoading, startCrawl, stopCrawl, importTabResources } = useCrawlState();
  const { filteredResources, sortResources, applyFilters } = useFilterEngine(crawlResults, grabberSettings.filters, grabberSettings.enabledCategories);
  const { selection, toggleSelect, selectAll, clearSelection, selectedCount, totalSelectedSize } = useSelection(filteredResources);

  const targetUrl = grabberSettings.targetUrl || '';
  const resources = filteredResources;

  useEffect(() => {
    // Initialize target URL and tabId from query params
    const params = new URLSearchParams(window.location.search);
    const url = params.get('url');
    const tabId = params.get('tabId');
    if (url) {
      setGrabberSettings(prev => ({ ...prev, targetUrl: url }));
    }
    if (tabId) {
      const tabIdNum = parseInt(tabId, 10);
      if (!isNaN(tabIdNum)) {
        importTabResources(tabIdNum);
      }
    }
  }, []);

  const handleGrab = () => {
    if (!grabberSettings.targetUrl) return;
    startCrawl({
      ...grabberSettings,
      targetUrl: grabberSettings.targetUrl,
      enabledCategories: grabberSettings.enabledCategories,
      filters: grabberSettings.filters,
    });
  };

  const handleDownload = async () => {
    if (!selectedCount) return;
    const selectedResources = filteredResources.filter(r => selection.has(r.id));
    for (const resource of selectedResources) {
      try {
        // Use browser download API
        await browser.downloads.download({
          url: resource.url,
          filename: resource.filename,
          conflictAction: 'uniquify',
          headers: resource.headers ? Object.entries(resource.headers).map(([name, value]) => ({ name, value })) : undefined,
        });
      } catch (err) {
        console.error('Download failed:', err);
      }
    }
  };

  const handleClear = () => {
    clearSelection();
    setGrabberSettings(prev => ({ ...prev, targetUrl: '' }));
  };

  const handleExport = (format: 'browser' | 'idm' | 'onedm' | 'aria2c' | 'curl' | 'txt') => {
    const selectedResources = filteredResources.filter(r => selection.has(r.id));

    if (format === 'txt') {
      const urls = selectedResources.map(r => r.url).join('\n');
      navigator.clipboard.writeText(urls);
      return;
    }

    const lines: string[] = [];
    for (const resource of filteredResources.filter(r => selection.has(r.id))) {
      switch (format) {
        case 'curl':
          lines.push(exportCurl(resource, settings));
          break;
        case 'aria2c':
          lines.push(exportAria2c(resource, settings));
          break;
        case 'idm':
          lines.push(exportIdm(resource, settings));
          break;
        case 'onedm':
          lines.push(exportOnedM(resource, settings));
          break;
      }
    }
    navigator.clipboard.writeText(lines.join('\n'));
  };

  return (
    <div class="grabber-app" data-theme={document.documentElement.getAttribute('data-theme')}>
      <div class="grabber-header">
        <h1>MaxDM Advanced Grabber</h1>
        <div class="header-actions">
          <button class="btn btn-icon" onClick={toggleTheme} title="Toggle theme">
            {document.documentElement.getAttribute('data-theme') === 'dark' ? '☀️' : '🌙'}
          </button>
          <button class="btn btn-secondary" onClick={() => window.close()}>✕ Close</button>
        </div>
      </div>

      <div class="grabber-toolbar">
        <TargetUrlBar
          url={grabberSettings.targetUrl}
          onUrlChange={(url) => setGrabberSettings(prev => ({ ...prev, targetUrl: url }))}
          onGrab={handleGrab}
          loading={crawlLoading}
        />
        <DepthSelector
          depth={grabberSettings.maxDepth}
          onChange={(depth) => setGrabberSettings(prev => ({ ...prev, maxDepth: depth }))}
        />
      </div>

      <div class="grabber-filters">
        <FileTypeCheckboxes
          enabledCategories={grabberSettings.enabledCategories}
          customExtensions={grabberSettings.customExtensions || []}
          onCategoriesChange={(cats) => setGrabberSettings(prev => ({ ...prev, enabledCategories: cats }))}
          onCustomChange={(exts) => setGrabberSettings(prev => ({ ...prev, customExtensions: exts }))}
        />
        <div class="filter-controls">
          <button class="btn btn-secondary" onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}>
            {showAdvancedFilters ? '▲' : '▼'} Advanced Filters
          </button>
          <label class="checkbox-inline">
            <input
              type="checkbox"
              checked={grabberSettings.filters.showFullFilename}
              onChange={(e) => setGrabberSettings(prev => ({
                ...prev,
                filters: { ...prev.filters, showFullFilename: (e.currentTarget as HTMLInputElement).checked }
              }))}
            />
            Show full filename
          </label>
        </div>
      </div>

      {showAdvancedFilters && (
        <AdvancedFilterModal
          filters={grabberSettings.filters}
          onChange={(filters) => setGrabberSettings(prev => ({ ...prev, filters }))}
          onClose={() => setShowAdvancedFilters(false)}
        />
      )}

      <SelectionToolbar
        total={filteredResources.length}
        selected={selectedCount}
        totalSize={totalSelectedSize}
        showFullFilename={grabberSettings.filters.showFullFilename}
        onSelectAll={selectAll}
        onClearSelection={clearSelection}
      />

      <ResultsTable
        resources={resources}
        selection={selection}
        onToggleSelect={toggleSelect}
        showFullFilename={grabberSettings.filters.showFullFilename}
      />

      <ActionButtons
        selectedCount={selectedCount}
        onAddUrls={() => setShowAddUrls(true)}
        onDownload={handleDownload}
        onGrab={handleGrab}
        onClear={handleClear}
        onExport={handleExport}
        grabLoading={crawlLoading}
      />

      {showAddUrls && (
        <div class="modal-overlay" onClick={() => setShowAddUrls(false)}>
          <div class="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Add URLs manually</h3>
            <textarea
              value={addUrlsText}
              onChange={(e) => setAddUrlsText((e.currentTarget as HTMLTextAreaElement).value)}
              placeholder="Enter URLs (one per line)"
              rows={10}
            />
            <div class="modal-actions">
              <button class="btn btn-secondary" onClick={() => setShowAddUrls(false)}>Cancel</button>
              <button class="btn btn-primary" onClick={() => {
                const urls = addUrlsText.split('\n').map(u => u.trim()).filter(Boolean);
                // Add to crawl results
                setShowAddUrls(false);
                setAddUrlsText('');
              }}>Add URLs</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
```

### `tests/e2e/harness.ts`

```ts
import { chromium, type BrowserContext, type Page } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const extensionPath = path.join(projectRoot, '.output', 'chrome-mv3');

export interface ResourceInfo {
  filename: string;
  url: string;
  category: string;
  size?: string;
  mime?: string;
}

export interface ExtensionHarness {
  context: BrowserContext;
  extensionId: string;
  openPopup(): Promise<Page>;
  readResourceList(page: Page): Promise<ResourceInfo[]>;
  close(): Promise<void>;
}

export async function launchExtension(): Promise<ExtensionHarness> {
  const userDataDir = await mkdtemp(path.join(tmpdir(), 'maxdm-e2e-'));
  let context: BrowserContext;

  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: false,
      args: [
        `--no-first-run`,
        `--no-default-browser-check`,
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
      ],
    });
  } catch (error) {
    await rm(userDataDir, { recursive: true, force: true });
    throw error;
  }

  try {
    // Wait for the extension to be ready and service worker to register
    const serviceWorker = await context.waitForEvent('serviceworker', { timeout: 30_000 });
    console.log('[Harness] Service worker detected:', serviceWorker.url());
    const extensionId = new URL(serviceWorker.url()).host;
    if (!extensionId) throw new Error(`Unable to get extension ID from service worker URL: ${serviceWorker.url()}`);

    // Verify the extension is actually loaded by checking chrome://extensions
    const checkPage = await context.newPage();
    try {
      await checkPage.goto('chrome://extensions');
      await checkPage.waitForTimeout(1000);
    } finally {
      await checkPage.close();
    }

    return {
      context,
      extensionId,
      async openPopup() {
        const page = await context.newPage();
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        return page;
      },
      async readResourceList(page) {
        // Wait for the resource list to be visible (renders in all states: loading, empty, with resources)
        await page.locator('.resource-list').waitFor({ state: 'visible', timeout: 10_000 });
        // Extract structured data from each resource item
        return page.locator('.resource-list .resource-item').evaluateAll(items =>
          items.map(item => ({
            filename: item.querySelector('.resource-name')?.textContent?.trim() || '',
            url: item.querySelector('.resource-name')?.getAttribute('title') || item.querySelector('a')?.href || '',
            category: item.querySelector('.resource-type')?.textContent?.trim() || '',
            size: item.querySelector('.resource-size')?.textContent?.trim() || '',
            mime: item.querySelector('.resource-mime')?.textContent?.trim() || '',
          }))
        );
      },
      async close() {
        try {
          await context.close();
        } finally {
          await rm(userDataDir, { recursive: true, force: true });
        }
      },
    };
  } catch (error) {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
    throw error;
  }
}
```

### `tests/e2e/fixtures.spec.ts`

```ts
import { expect, test } from '@playwright/test';
import { launchExtension } from './harness';
import { createFixtureServer } from './fixture/server';

const FIXTURE_BASE = 'http://127.0.0.1:4173';

test.describe('Fixture page detection via popup', () => {
  test('direct links page: expected filenames not found in popup list', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/direct`);

    const popup = await extension.openPopup();
    // Wait for popup resource list to be visible (renders in all states: loading, empty, with resources)
    await popup.locator('.resource-list').waitFor({ state: 'visible', timeout: 5000 });
    // The list is empty because resource detection is not yet wired
    const items = await popup.locator('.resource-list .resource-item').allTextContents();
    // Since resource detection is not yet wired, expected filenames should NOT be in the popup list
    expect(items.join(' ')).not.toContain('sample.mp4');
    expect(items.join(' ')).not.toContain('guide.pdf');
    expect(items.join(' ')).not.toContain('archive.zip');

    await extension.close();
    fixtureServer.close();
  });

  test('dynamic links page: expected filenames not found in popup list', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/dynamic`);
    await page.waitForTimeout(500); // allow JS to insert link

    const popup = await extension.openPopup();
    await popup.locator('.resource-list').waitFor({ state: 'visible', timeout: 5000 });

    const items = await popup.locator('.resource-list .resource-item').allTextContents();
    expect(items.join(' ')).not.toContain('movie');

    await extension.close();
    fixtureServer.close();
  });

  test('manifest page: expected filenames not found in popup list', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/manifest`);
    await page.waitForTimeout(500); // allow XHR to fire

    const popup = await extension.openPopup();
    await popup.locator('.resource-list').waitFor({ state: 'visible', timeout: 5000 });

    const items = await popup.locator('.resource-list .resource-item').allTextContents();
    expect(items.join(' ')).not.toContain('index.m3u8');

    await extension.close();
    fixtureServer.close();
  });

  test('alist page: expected filenames not found in popup list', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/alist`);
    await page.waitForTimeout(500);

    const popup = await extension.openPopup();
    await popup.locator('.resource-list').waitFor({ state: 'visible', timeout: 5000 });

    const items = await popup.locator('.resource-list .resource-item').allTextContents();
    expect(items.join(' ')).not.toContain('video.mkv');

    await extension.close();
    fixtureServer.close();
  });

  test('autoindex page: expected filenames not found in popup list', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/autoindex/`);

    const popup = await extension.openPopup();
    await popup.locator('.resource-list').waitFor({ state: 'visible', timeout: 5000 });

    const items = await popup.locator('.resource-list .resource-item').allTextContents();
    expect(items.join(' ')).not.toContain('report.pdf');

    await extension.close();
    fixtureServer.close();
  });

  test('referer-protected endpoint: expected filenames not found in popup list', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/allowed-page`);

    const popup = await extension.openPopup();
    await popup.locator('.resource-list').waitFor({ state: 'visible', timeout: 5000 });

    const items = await popup.locator('.resource-list .resource-item').allTextContents();
    expect(items.join(' ')).not.toContain('referer-required');

    await extension.close();
    fixtureServer.close();
  });
});
```

### `tests/e2e/fixture/server.mjs`

```js
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const html = (body) => `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>MaxDM E2E Fixture</title></head>
<body>${body}</body>
</html>`;

const send = (response, statusCode, body, contentType = 'text/html; charset=utf-8') => {
  response.writeHead(statusCode, { 'content-type': contentType });
  response.end(body);
};

export function createFixtureServer() {
  return createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? '127.0.0.1'}`);

    if (url.pathname === '/direct') {
      return send(response, 200, html('<a href="/files/sample.mp4">Sample video</a><a href="/files/guide.pdf">Guide</a><a href="/files/archive.zip">Archive</a>'));
    }

    if (url.pathname === '/dynamic') {
      return send(response, 200, html(`<div id="links"></div><script>
        const link = document.createElement('a');
        link.href = '/files/movie';
        link.textContent = 'movie.mkv';
        document.querySelector('#links').append(link);
      </script>`));
    }

    if (url.pathname === '/manifest') {
      return send(response, 200, html(`<script>
        const request = new XMLHttpRequest();
        request.open('GET', '/media/index.m3u8?token=1');
        request.send();
      </script>`));
    }

    if (url.pathname === '/media/index.m3u8') {
      return send(response, 200, '#EXTM3U\n#EXT-X-VERSION:3\n#EXTINF:10,\nsegment.ts\n#EXT-X-ENDLIST\n', 'image/png');
    }

    if (url.pathname === '/api/fs/list') {
      if (request.method !== 'POST') {
        return send(response, 405, JSON.stringify({ error: 'POST required' }), 'application/json; charset=utf-8');
      }
      let body = '';
      for await (const chunk of request) body += chunk;
      try {
        JSON.parse(body);
      } catch {
        return send(response, 400, JSON.stringify({ error: 'Invalid JSON' }), 'application/json; charset=utf-8');
      }
      return send(response, 200, JSON.stringify({
        data: {
          content: [
            { name: 'video.mkv', size: 2048, is_dir: false },
            { name: 'Documents', size: 0, is_dir: true },
          ],
        },
      }), 'application/json; charset=utf-8');
    }

    if (url.pathname.startsWith('/d/')) {
      return send(response, 200, 'fixture video bytes', 'application/octet-stream');
    }

    if (url.pathname === '/autoindex/' || url.pathname === '/autoindex') {
      return send(response, 200, html('<h1>Index of /autoindex/</h1><a href="report.pdf">report.pdf</a><a href="nested/">nested/</a>'));
    }

    if (url.pathname === '/autoindex/nested/' || url.pathname === '/autoindex/nested') {
      return send(response, 200, html('<h1>Index of /autoindex/nested/</h1><a href="detail.zip">detail.zip</a>'));
    }

    if (url.pathname === '/referer-required') {
      const expectedReferer = `http://${request.headers.host}/allowed-page`;
      if (request.headers.referer !== expectedReferer) {
        return send(response, 403, 'Referer required', 'text/plain; charset=utf-8');
      }
      return send(response, 200, 'referer-authorized fixture bytes', 'application/octet-stream');
    }

    if (url.pathname === '/allowed-page') {
      return send(response, 200, html('<a href="/referer-required">Protected download</a>'));
    }

    if (url.pathname === '/alist') {
      return send(response, 200, html(`<script>
        // Simulate Alist page that fetches files from API
        fetch('/api/fs/list', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: '/', page: 1, per_page: 20 })
        }).then(r => r.json()).then(data => {
          if (data.data?.content) {
            const container = document.createElement('div');
            data.data.content.forEach(file => {
              if (!file.is_dir) {
                const link = document.createElement('a');
                link.href = '/d/' + file.name;
                link.textContent = file.name;
                container.appendChild(link);
                container.appendChild(document.createElement('br'));
              }
            });
            document.body.appendChild(container);
          }
        });
      </script>`));
    }

    if (url.pathname.startsWith('/files/')) {
      return send(response, 200, `fixture file: ${url.pathname.slice('/files/'.length)}`, 'application/octet-stream');
    }

    return send(response, 404, 'Not found', 'text/plain; charset=utf-8');
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number.parseInt(process.env.PORT ?? '4173', 10);
  const host = process.env.HOST ?? '127.0.0.1';
  const server = createFixtureServer();
  server.listen(port, host, () => {
    const address = server.address();
    console.log(`MaxDM E2E fixture server listening at http://${host}:${address.port}`);
  });
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
```

### Other Source Files (line count and exported function signatures)

- `entrypoint-shim.d.ts` (4 lines): `export default content;` (ambient module declaration for `*.css` / `*.html`)
- `entrypoints/grabber/components/ActionButtons.tsx` (61 lines): `export function ActionButtons({ selectedCount, onAddUrls, onDownload, onGrab, onClear, onExport, grabLoading }: ActionButtonsProps)`
- `entrypoints/grabber/components/AdvancedFilterModal.tsx` (125 lines): `export function AdvancedFilterModal({ filters, onChange, onClose }: AdvancedFilterModalProps)`
- `entrypoints/grabber/components/DepthSelector.tsx` (19 lines): `export function DepthSelector({ depth, onChange }: DepthSelectorProps)`
- `entrypoints/grabber/components/FileTypeCheckboxes.tsx` (78 lines): `export function FileTypeCheckboxes({ enabledCategories, customExtensions, onCategoriesChange, onCustomChange }: FileTypeCheckboxesProps)`
- `entrypoints/grabber/components/ResultsTable.tsx` (96 lines): `export function ResultsTable({ resources, selection, onToggleSelect, showFullFilename }: ResultsTableProps)`
- `entrypoints/grabber/components/SelectionToolbar.tsx` (50 lines): `export function SelectionToolbar({ total, selected, totalSize, showFullFilename, onSelectAll, onClearSelection }: SelectionToolbarProps)`
- `entrypoints/grabber/components/TargetUrlBar.tsx` (30 lines): `export function TargetUrlBar({ url, onUrlChange, onGrab, loading }: TargetUrlBarProps)`
- `entrypoints/grabber/hooks/useFilterEngine.ts` (27 lines): `export function useFilterEngine(resources: any[], filters: any, enabledCategories: Record<string, boolean>)`
- `entrypoints/grabber/hooks/useSelection.ts` (39 lines): `export function useSelection(resources: Resource[])`
- `entrypoints/grabber/main.tsx` (6 lines): `(no exported functions)`
- `entrypoints/options/App.tsx` (188 lines): `export function App()` | `export default App;`
- `entrypoints/options/components/DomainsInput.tsx` (27 lines): `export function DomainsInput({ value, onChange }: DomainsInputProps)`
- `entrypoints/options/components/DownloaderSelect.tsx` (28 lines): `export function DownloaderSelect({ value, onChange }: DownloaderSelectProps)`
- `entrypoints/options/components/ExtensionsInput.tsx` (27 lines): `export function ExtensionsInput({ value, onChange }: ExtensionsInputProps)`
- `entrypoints/options/components/ResetButton.tsx` (31 lines): `export function ResetButton({ onClick, disabled = false }: ResetButtonProps)`
- `entrypoints/options/components/SaveButton.tsx` (19 lines): `export function SaveButton({ onClick, disabled = false, loading = false }: SaveButtonProps)`
- `entrypoints/options/components/ThemeToggle.tsx` (31 lines): `export function ThemeToggle({ value, onChange }: ThemeToggleProps)`
- `entrypoints/options/components/Toast.tsx` (20 lines): `export function Toast({ message, type, onClose }: ToastProps)`
- `entrypoints/options/hooks/useSettings.ts` (62 lines): `export function useSettings()`
- `entrypoints/options/main.tsx` (5 lines): `(no exported functions)`
- `entrypoints/popup/App.tsx` (54 lines): `export function App()` | `export default App;`
- `entrypoints/popup/components/AdvancedGrabberButton.tsx` (19 lines): `export function AdvancedGrabberButton()`
- `entrypoints/popup/components/BulkActions.tsx` (26 lines): `export function BulkActions({ resources, onDownloadAll, onCopyAll, onClear }: BulkActionsProps)`
- `entrypoints/popup/components/ErrorBoundary.tsx` (44 lines): `export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState>`
- `entrypoints/popup/components/FilterBar.tsx` (89 lines): `export function FilterBar({ settings, onSettingsChange, resources }: FilterBarProps)`
- `entrypoints/popup/components/Header.tsx` (37 lines): `export function Header({ theme, onThemeToggle, onRescan }: HeaderProps)`
- `entrypoints/popup/components/ResourceItem.tsx` (151 lines): `export function ResourceItem({ resource, settings }: ResourceItemProps)`
- `entrypoints/popup/components/ResourceList.tsx` (34 lines): `export function ResourceList({ resources, loading, settings }: ResourceListProps)`
- `entrypoints/popup/hooks/useSettings.ts` (30 lines): `export function useSettings()`
- `entrypoints/popup/hooks/useTheme.ts` (46 lines): `export function useTheme()`
- `entrypoints/popup/main.tsx` (6 lines): `(no exported functions)`
- `shared/downloader.ts` (51 lines): `export function exportCurl(resource: Resource, _settings: Settings): string` | `export function exportAria2c(resource: Resource, _settings: Settings): string` | `export function exportIdm(resource: Resource, settings: Settings): string` | `export function exportOnedM(resource: Resource, settings: Settings): string` | `export async function downloadNow(resource: Resource): Promise<void>` | `export async function copyDirectUrl(resource: Resource): Promise<void>`
- `shared/filterEngine.ts` (118 lines): `export const filterEngine = { applyFilters(resources: Resource[], filters: FilterState, enabledCategories: Record<Category, boolean>): Resource[]; sortResources(resources: Resource[], sortBy: FilterState['sortBy'], sortOrder: FilterState['sortOrder']): Resource[]; computeCounters(resources: Resource[], selected: Set<string>): { total: number; selected: number; totalSize: number; selectedSize: number }; parseDuration(input: string): number; formatDuration(seconds: number): string }`
- `shared/utils.ts` (36 lines): `export function normalizeUrl(url: string): URL` | `export function stripTrackingParams(url: string): string` | `export function dedupeKey(candidate: { url: string; headers?: Record<string, string> }): string` | `export function formatBytes(bytes: number): string`
- `uno.config.ts` (5 lines): `export default defineConfig(...)`
- `scripts/final-gen.cjs` (139 lines), `scripts/gen-final.cjs` (178 lines), `scripts/gen-icon.cjs` (91 lines), `scripts/gen-png.cjs` (100 lines), `scripts/gen.cjs` (100 lines), `scripts/gen2.cjs` (90 lines), `scripts/generate-icons.cjs` (163 lines), `scripts/make-icon.cjs` (66 lines), `scripts/mkpng.cjs` (147 lines), `scripts/png-gen.cjs` (101 lines), `scripts/proper-png.cjs` (91 lines), `scripts/simple-icon.cjs` (81 lines), `scripts/verify-png.cjs` (36 lines): `(no exported functions)`
- `tests/e2e/fixture/server.d.ts` (1 line): `export function createFixtureServer(): import('node:http').Server;`
- `tests/e2e/fixture/server.test.mjs` (145 lines): `(no exported functions)`
- `tests/e2e/popup.smoke.spec.ts` (15 lines): `(no exported functions)`
- `tests/shared/classifier.test.ts` (161 lines): `(no exported functions)`
- `tests/shared/crawlEngine.test.ts` (184 lines): `(no exported functions)`
- `tests/shared/downloader.test.ts` (131 lines): `(no exported functions)`
- `tests/shared/filterEngine.test.ts` (200 lines): `(no exported functions)`
- `tests/shared/mainWorldBridge.test.ts` (31 lines): `(no exported functions)`
- `tests/shared/sniffer.test.ts` (177 lines): `(no exported functions)`
- `tests/shared/storage.test.ts` (153 lines): `(no exported functions)`
- `tests/shared/utils.test.ts` (80 lines): `(no exported functions)`

---

## 6. Message Flow Map

Every `runtime.sendMessage`, `runtime.onMessage`, `tabs.sendMessage`, `window.postMessage`, `window.addEventListener('message', ...)`, `BroadcastChannel` (`broadcast` / `onBroadcast`), and `storage.onChanged` site in the codebase:

| `file:line` | Direction / Mechanism | Sender | Receiver | Message Type(s) |
|---|---|---|---|---|
| `entrypoints/mainWorld.content.ts:83` | `window.postMessage` | MAIN-world content script | Isolated content script (`window.addEventListener('message')`) | `RESOURCE_FOUND` (`source: 'maxdm:main-world'`) |
| `entrypoints/content.ts:59-65` | `window.addEventListener('message')` -> `browser.runtime.sendMessage` | Isolated content script (relay) | Background (`runtime.onMessage`) | Receives `RESOURCE_FOUND`; sends `sniffer:resource` |
| `entrypoints/content.ts:37` | `browser.runtime.sendMessage` | Isolated content script (`sniffer` emit) | Background (`runtime.onMessage`) | `sniffer:resource` |
| `entrypoints/content.ts:43-55` | `browser.runtime.onMessage.addListener` | Background (`tabs.sendMessage`) | Isolated content script | `sniffer:scan` |
| `entrypoints/background.ts:141-199` | `browser.runtime.onMessage.addListener` | Popup / Grabber / Content script | Background | `sniffer:scan`, `GET_RESOURCES`, `sniffer:resource` |
| `entrypoints/background.ts:149` | `browser.tabs.sendMessage` | Background | Isolated content script | `sniffer:scan` |
| `entrypoints/popup/hooks/useResources.ts:25` | `browser.runtime.sendMessage` | Popup (`useResources`) | Background (`runtime.onMessage`) | `GET_RESOURCES` |
| `entrypoints/popup/hooks/useResources.ts:43` | `browser.runtime.sendMessage` | Popup (`useResources`) | Background (`runtime.onMessage`) | `sniffer:scan` |
| `entrypoints/grabber/hooks/useCrawlState.ts:21` | `browser.runtime.sendMessage` | Grabber (`useCrawlState`) | Background (`runtime.onMessage`) | `GET_RESOURCES` |
| `shared/storage.ts:74,84-97` | `BroadcastChannel('maxdm:resources')` (fallback `browser.runtime.sendMessage`) | `upsertResource` (`:28`), `clearTabResources` (`:33`), `reclassifyResourcesForTab` (`:54`), `setSettings` (`:65`) | Any same-origin context that initialized `getChannel()` | `resources:update`, `resources:clear`, `resources:reclassified`, `settings:update` |
| `shared/storage.ts:99-102` | `onBroadcast` (in-memory `subscribers` set; never calls `getChannel()`) | Local `getChannel().onmessage` (only if `getChannel()` was called in that context) | Popup (`useResources.ts:57`) | `resources:update` |
| `entrypoints/popup/hooks/useResources.ts:57-61` | `onBroadcast` subscription | `shared/storage.ts` | Popup (`useResources`) | `resources:update` |
| *(none)* | `storage.onChanged` | — | — | **0 listeners in codebase** |

---

## 7. API Usage (grep `file:line`)

### `BroadcastChannel`
- `shared/storage.ts:68`: `// BroadcastChannel for cross-context communication`
- `shared/storage.ts:69`: `let broadcastChannel: BroadcastChannel | null = null;`
- `shared/storage.ts:72`: `function getChannel(): BroadcastChannel {`
- `shared/storage.ts:74`: `broadcastChannel = new BroadcastChannel('maxdm:resources');`
- `shared/storage.ts:89`: `// BroadcastChannel not available (e.g., Firefox content script)`
- `tests/shared/storage.test.ts:52`: `// Need to stub BroadcastChannel BEFORE the module is loaded`
- `tests/shared/storage.test.ts:53`: `class MockBroadcastChannel {`
- `tests/shared/storage.test.ts:60`: `vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);`
- `tests/shared/storage.test.ts:65`: `describe('Typed Storage + BroadcastChannel', () => {`
- `tests/shared/storage.test.ts:149`: `// BroadcastChannel test skipped - integration test will cover cross-context communication`

### `webRequest`
- `entrypoints/background.ts:7`: `// Type declarations for chrome.webRequest API`
- `entrypoints/background.ts:61`: `const webRequest = (browser as any).webRequest;`
- `entrypoints/background.ts:62`: `if (webRequest) {`
- `entrypoints/background.ts:63`: `webRequest.onBeforeRequest.addListener(`
- `entrypoints/background.ts:78`: `webRequest.onHeadersReceived.addListener(`
- `entrypoints/background.ts:103`: `source: 'webRequest',`
- `entrypoints/background.ts:112`: `console.error('[MaxDM] Failed to process webRequest resource:', err);`
- `entrypoints/background.ts:123`: `webRequest.onCompleted.addListener(`
- `entrypoints/background.ts:130`: `webRequest.onErrorOccurred.addListener(`
- `entrypoints/background.ts:204`: `console.log('[MaxDM] Background service worker started with webRequest sniffing');`
- `shared/types.ts:20`: `source: 'performance' | 'fetch' | 'xhr' | 'dom' | 'blob' | 'webRequest' | 'crawl' | 'alist-api';`
- `tests/shared/storage.test.ts:48`: `webRequest: { onHeadersReceived: { addListener: vi.fn() } },`
- `tests/shared/storage.test.ts:115`: `source: 'webRequest' as const,`
- `wxt.config.ts:12`: `permissions: ['downloads', 'activeTab', 'scripting', 'storage', 'alarms', 'tabs', 'webRequest'],`

### `declarativeNetRequest`
- `tests/shared/storage.test.ts:47`: `declarativeNetRequest: { updateDynamicRules: vi.fn() },` *(no production code or manifest permission uses it)*

### `chrome.downloads` (and `browser.downloads`)
- `chrome.downloads`: *(no matches)*
- `browser.downloads`:
  - `entrypoints/grabber/App.tsx:94`: `await browser.downloads.download({`
  - `entrypoints/popup/components/ResourceItem.tsx:46`: `browser.downloads.onChanged.addListener(listener);`
  - `entrypoints/popup/components/ResourceItem.tsx:47`: `return () => browser.downloads.onChanged.removeListener(listener);`
  - `shared/downloader.ts:41`: `await browser.downloads.download({`
  - `tests/shared/downloader.test.ts:11`: `// Mock browser.downloads`
  - `tests/shared/downloader.test.ts:113`: `it('calls browser.downloads.download with correct params', async () => {`
  - `tests/shared/downloader.test.ts:116`: `expect(browser.downloads.download).toHaveBeenCalledWith({`

### `scripting.executeScript`
- *(no matches)*

### `world: 'MAIN'`
- `entrypoints/mainWorld.content.ts:8`: `world: 'MAIN',`

### `tabs.query`
- `entrypoints/popup/components/AdvancedGrabberButton.tsx:6`: `const tabs = await browser.tabs.query({ active: true, currentWindow: true });`
- `entrypoints/popup/hooks/useResources.ts:16`: `const tabs = await browser.tabs.query({ active: true, currentWindow: true });`
- `entrypoints/popup/hooks/useResources.ts:39`: `const tabs = await browser.tabs.query({ active: true, currentWindow: true });`

### `storage.session`
- *(no matches)*

### `storage.local`
- `shared/storage.ts:10`: `const result = await browser.storage.local.get(\`${RESOURCES_PREFIX}${tabId}\`);`
- `shared/storage.ts:25`: `await browser.storage.local.set({ [key]: existing });`
- `shared/storage.ts:32`: `await browser.storage.local.remove(\`${RESOURCES_PREFIX}${tabId}\`);`
- `shared/storage.ts:53`: `await browser.storage.local.set({ [\`${RESOURCES_PREFIX}${tabId}\`]: reclassified });`
- `shared/storage.ts:59`: `const result = await browser.storage.local.get(SETTINGS_KEY);`
- `shared/storage.ts:64`: `await browser.storage.local.set({ [SETTINGS_KEY]: settings });`

---

## 8. Raw Command Output (unedited)

### `npm run typecheck`

```text

> maxdm@1.0.0 typecheck
> tsc --noEmit

```
*(Exit code 0)*

### `npx vitest run`

```text
(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - `__dirname` (vitest.config.ts:12:23). Use `import.meta.dirname` instead
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.

 RUN  v5.1.2 D:/New folder/MaxDM

 ✓ tests/shared/utils.test.ts (10 tests) 13ms
 ✓ tests/shared/downloader.test.ts (8 tests) 8ms
 ✓ tests/shared/mainWorldBridge.test.ts (3 tests) 5ms
 ✓ tests/shared/filterEngine.test.ts (19 tests) 18ms
 ✓ tests/shared/crawlEngine.test.ts (19 tests) 11ms
 ✓ tests/shared/classifier.test.ts (26 tests) 13ms
 ✓ tests/shared/storage.test.ts (7 tests) 12ms
 ✓ tests/shared/sniffer.test.ts (14 tests) 417ms
   ✓ Content-Script Sniffer (14)
     ✓ scanDOM (11)
       ✓ emits file links inserted after start by an SPA 361ms

 Test Files  8 passed (8)
      Tests  106 passed (106)
   Start at  15:28:56
   Duration  1.76s (environment 84%, transform 8%, tests 5%, import 2%, worker 1%)
```
*(Exit code 0)*

### `npm run build`

```text

> maxdm@1.0.0 build
> wxt build


WXT 0.21.5
i Building all-mv3 for production with Vite 8.4.0
⠋ Preparing...
⠋ [1/4] background
⠋ [2/4] content
⠙ [2/4] content
⠙ [3/4] grabber, options, popup
⠹ [3/4] grabber, options, popup[lightningcss minify] Unknown at rule: @unocss
1  |  @unocss;
   |         ^
2  |  
3  |  /* Grabber-specific styles */
[lightningcss minify] Unknown at rule: @unocss
1  |  @unocss;
   |         ^
2  |  
3  |  /* ========================================
[lightningcss minify] Unknown at rule: @unocss
1  |  @unocss;
   |         ^
2  |  
3  |  /* ========================================
⠸ [3/4] grabber, options, popup
⠸ [4/4] mainWorld

√ Built extension in 714 ms
  ├─ .output\all-mv3\manifest.json                  779 B   
  ├─ .output\all-mv3\grabber.html                   685 B   
  ├─ .output\all-mv3\options.html                   634 B   
  ├─ .output\all-mv3\popup.html                     617 B   
  ├─ .output\all-mv3\background.js                  9.19 kB 
  ├─ .output\all-mv3\chunks\constants-DuosA_DW.js   522 B   
  ├─ .output\all-mv3\chunks\grabber-D47jb_m2.js     26.00 kB
  ├─ .output\all-mv3\chunks\jsxRuntime-BC1hfkrp.js  17.51 kB
  ├─ .output\all-mv3\chunks\options-BtfRcKoP.js     6.89 kB 
  ├─ .output\all-mv3\chunks\popup-Bt9xSBUL.js       10.14 kB
  ├─ .output\all-mv3\chunks\useTheme-B0FQtfh0.js    1.35 kB 
  ├─ .output\all-mv3\content-scripts\content.js     10.31 kB
  ├─ .output\all-mv3\content-scripts\mainWorld.js   4.53 kB 
  ├─ .output\all-mv3\assets\grabber-9dGo9p-Z.css    6.43 kB 
  ├─ .output\all-mv3\assets\options-B8hoe_Ll.css    6.29 kB 
  ├─ .output\all-mv3\assets\popup-ZZQERqYg.css      9.49 kB 
  ├─ .output\all-mv3\_locales\en\messages.json      151 B   
  ├─ .output\all-mv3\icons\icon-128.png             529 B   
  ├─ .output\all-mv3\icons\icon-16.png              112 B   
  ├─ .output\all-mv3\icons\icon-32.png              168 B   
  └─ .output\all-mv3\icons\icon-48.png              229 B   
Σ Total size: 112.55 kB                           
√ Finished in 915 ms
```
*(Exit code 0)*

### `npm run test:e2e`

```text

> maxdm@1.0.0 test:e2e
> playwright test


Running 7 tests using 1 worker

[Harness] Service worker detected: chrome-extension://ngdhmnbekpidoohhbipllmahfclfbghg/background.js
  ok 1 tests\e2e\fixtures.spec.ts:8:3 › Fixture page detection via popup › direct links page: expected filenames not found in popup list (2.8s)
[Harness] Service worker detected: chrome-extension://ngdhmnbekpidoohhbipllmahfclfbghg/background.js
  ok 2 tests\e2e\fixtures.spec.ts:29:3 › Fixture page detection via popup › dynamic links page: expected filenames not found in popup list (2.6s)
[Harness] Service worker detected: chrome-extension://ngdhmnbekpidoohhbipllmahfclfbghg/background.js
  ok 3 tests\e2e\fixtures.spec.ts:47:3 › Fixture page detection via popup › manifest page: expected filenames not found in popup list (2.5s)
[Harness] Service worker detected: chrome-extension://ngdhmnbekpidoohhbipllmahfclfbghg/background.js
  ok 4 tests\e2e\fixtures.spec.ts:65:3 › Fixture page detection via popup › alist page: expected filenames not found in popup list (2.6s)
[Harness] Service worker detected: chrome-extension://ngdhmnbekpidoohhbipllmahfclfbghg/background.js
  ok 5 tests\e2e\fixtures.spec.ts:83:3 › Fixture page detection via popup › autoindex page: expected filenames not found in popup list (2.0s)
[Harness] Service worker detected: chrome-extension://ngdhmnbekpidoohhbipllmahfclfbghg/background.js
  ok 6 tests\e2e\fixtures.spec.ts:100:3 › Fixture page detection via popup › referer-protected endpoint: expected filenames not found in popup list (2.0s)
[Harness] Service worker detected: chrome-extension://ngdhmnbekpidoohhbipllmahfclfbghg/background.js
  ok 7 tests\e2e\popup.smoke.spec.ts:4:1 › popup opens in Chromium and exposes the resource list (1.9s)

  7 passed (16.9s)
```
*(Exit code 0)*

---

## 9. Runtime Evidence in Real Chromium (via existing `launchExtension()` harness)

Measured by running a temporary Playwright spec (deleted immediately after the run) using `launchExtension()` from `tests/e2e/harness.ts` and `createFixtureServer()` from `tests/e2e/fixture/server.mjs` on `http://127.0.0.1:4174`, opening each page, waiting 800ms after `networkidle`, inspecting `chrome.storage.local` & `chrome.storage.session` via the service worker, then calling `extension.openPopup()` and waiting 800ms after `.resource-list` becomes visible.

> Note: Listener attachment on `serviceWorker` (`sw.on('console')`) occurred after `launchExtension()` resolved `waitForEvent('serviceworker')`, so startup logs emitted before attachment are not included; a separate verification confirmed `sw.on('console')` captures service worker console events after attachment.

### `/direct` (tabId `128010846`)
- **(a) Console errors**:
  - Page: `["[error] Failed to load resource: the server responded with a status of 404 (Not Found)"]` *(first navigation to origin; fixture server returns 404 for unknown paths such as `/favicon.ico`)*
  - Popup: `[]`
  - Service worker: `[]`
- **(b) `chrome.storage` after load (identical before and after popup)**:
  - `chrome.storage.session`: `{}`
  - `chrome.storage.local["maxdm:resources:128010846"]`:
    ```json
    [{"category":"compressed","dedupeKey":"http://127.0.0.1:4174/files/archive.zip|","expiresSoon":false,"filename":"archive.zip","id":"http://127.0.0.1:4174/files/archive.zip","source":"dom","tabId":128010846,"url":"http://127.0.0.1:4174/files/archive.zip"}]
    ```
    *(Only `archive.zip` survived; `sample.mp4` and `guide.pdf` were lost to the concurrent `upsertResource` race in `shared/storage.ts:14-29`.)*
- **(c) Popup list**:
  - Class: `resource-list loading`
  - Text: `"Scanning for resources..."`
  - Items (`readResourceList`): `[]`

### `/dynamic` (tabId `128010850`)
- **(a) Console errors**:
  - Page: `[]`
  - Popup: `[]`
  - Service worker: `[]`
- **(b) `chrome.storage` after load**:
  - `chrome.storage.session`: `{}`
  - `chrome.storage.local["maxdm:resources:128010850"]`:
    ```json
    [{"category":"other","dedupeKey":"http://127.0.0.1:4174/files/movie|","expiresSoon":false,"filename":"movie.mkv","id":"http://127.0.0.1:4174/files/movie","source":"dom","tabId":128010850,"url":"http://127.0.0.1:4174/files/movie"}]
    ```
    *(Misclassified as `"other"` instead of `"video"` because `classifyResource` ignores `candidate.filename` `"movie.mkv"`.)*
- **(c) Popup list**:
  - Class: `resource-list loading`
  - Text: `"Scanning for resources..."`
  - Items (`readResourceList`): `[]`

### `/manifest` (tabId `128010854`)
- **(a) Console errors**:
  - Page: `[]`
  - Popup: `[]`
  - Service worker: `[]`
- **(b) `chrome.storage` after load**:
  - `chrome.storage.session`: `{}`
  - `chrome.storage.local["maxdm:resources:128010854"]`:
    ```json
    [{"category":"video","dedupeKey":"http://127.0.0.1:4174/media/index.m3u8?token=1|content-type:image/png","expiresSoon":true,"filename":"index.m3u8","headers":{"connection":"keep-alive","content-type":"image/png","date":"Tue, 01 Dec 2026 09:30:55 GMT","keep-alive":"timeout=5","transfer-encoding":"chunked"},"id":"http://127.0.0.1:4174/media/index.m3u8?token=1","mime":"image/png","source":"webRequest","tabId":128010854,"url":"http://127.0.0.1:4174/media/index.m3u8?token=1"}]
    ```
    *(Captured by `webRequest`, not MAIN-world XHR hook, because `mainWorld.content.ts` delayed `hookXHR()` until `DOMContentLoaded`.)*
- **(c) Popup list**:
  - Class: `resource-list loading`
  - Text: `"Scanning for resources..."`
  - Items (`readResourceList`): `[]`

### `/alist` (tabId `128010858`)
- **(a) Console errors**:
  - Page: `[]`
  - Popup: `[]`
  - Service worker: `[]`
- **(b) `chrome.storage` after load**:
  - `chrome.storage.session`: `{}`
  - `chrome.storage.local["maxdm:resources:128010858"]`:
    ```json
    [{"category":"video","dedupeKey":"http://127.0.0.1:4174/d/video.mkv|","expiresSoon":false,"filename":"video.mkv","id":"http://127.0.0.1:4174/d/video.mkv","source":"dom","tabId":128010858,"url":"http://127.0.0.1:4174/d/video.mkv"}]
    ```
    *(Detected via DOM `<a>` link injected by the page's fetch callback, not `alist-api`, because `mainWorld.content.ts` hooks fetch on `DOMContentLoaded` and requires `file.path`.)*
- **(c) Popup list**:
  - Class: `resource-list loading`
  - Text: `"Scanning for resources..."`
  - Items (`readResourceList`): `[]`

### `/autoindex/` (tabId `128010862`)
- **(a) Console errors**:
  - Page: `[]`
  - Popup: `[]`
  - Service worker: `[]`
- **(b) `chrome.storage` after load**:
  - `chrome.storage.session`: `{}`
  - `chrome.storage.local["maxdm:resources:128010862"]`:
    ```json
    [{"category":"document","dedupeKey":"http://127.0.0.1:4174/autoindex/report.pdf|","expiresSoon":false,"filename":"report.pdf","id":"http://127.0.0.1:4174/autoindex/report.pdf","source":"dom","tabId":128010862,"url":"http://127.0.0.1:4174/autoindex/report.pdf"}]
    ```
- **(c) Popup list**:
  - Class: `resource-list loading`
  - Text: `"Scanning for resources..."`
  - Items (`readResourceList`): `[]`

---

## 10. Known Problems Observed (with `file:line` evidence)

1. **Popup stuck on `"Scanning for resources..."` when `sniffer:scan` fails or popup opens as a tab**:
   - `entrypoints/popup/hooks/useResources.ts:44-47`: `triggerScanAndLoad` only calls `await loadResources(tab.id)` inside `if (scanResponse?.ok)`. When `scanResponse.ok` is `false` (e.g. restricted tab, missing content script, or when `tests/e2e/harness.ts:64-68` opens `popup.html` as the active tab so `tabs.query({ active: true, currentWindow: true })` returns the popup's own tab), `loadResources()` and `setLoading(false)` (`line 33`) are never called.
   - `entrypoints/popup/hooks/useResources.ts:54-64`: `useEffect` depends on `activeTabId`, which `loadResources` mutates (`line 23`), causing a duplicate scan+load cycle.
   - `entrypoints/popup/components/FilterBar.tsx:29,42-47`: Calls `useResources()` a second time independently and computes `filteredResources` locally without passing it to `ResourceList` (`entrypoints/popup/App.tsx:42-43`), so category tabs and search do not filter the displayed list.

2. **`upsertResource` async read-modify-write race condition drops resources**:
   - `shared/storage.ts:14-29`: `upsertResource` reads `getResourcesForTab()` (`line 16`), mutates the array, and writes `storage.local.set()` (`line 25`) with no mutex/queue.
   - `entrypoints/background.ts:110` and `189`: Call `upsertResource(...)` without `await` or serialization. On `/direct` (Section 9), 3 simultaneous `sniffer:resource` messages raced and 2 of 3 files (`sample.mp4`, `guide.pdf`) were overwritten.
   - `shared/storage.ts:9-56`: Uses `storage.local` instead of `storage.session` for per-tab ephemeral resources.

3. **`BroadcastChannel` cross-context bug and uninitialized subscriber**:
   - `shared/storage.ts:68-102`: Uses `new BroadcastChannel('maxdm:resources')` across extension contexts, and `onBroadcast` (`lines 99-102`) adds to `subscribers` without ever calling `getChannel()` (`line 72`), so `entrypoints/popup/hooks/useResources.ts:57` never receives `BroadcastChannel` messages even from same-origin contexts.

4. **Missing `shared/messages.ts` and untyped / inconsistent message types**:
   - `shared/messages.ts` does not exist.
   - `entrypoints/background.ts:142,149,170,185`, `entrypoints/content.ts:37,44,62`, `entrypoints/popup/hooks/useResources.ts:25,43`, and `entrypoints/grabber/hooks/useCrawlState.ts:21` mix `'sniffer:scan'`, `'sniffer:resource'`, `'GET_RESOURCES'`, while `shared/mainWorldBridge.ts:4` uses `'RESOURCE_FOUND'`.

5. **MAIN-world interception hooked too late & duplicated in ISOLATED world**:
   - `entrypoints/mainWorld.content.ts:260-271`: When `document.readyState === 'loading'` (which is always true at `runAt: 'document_start'`), `hookFetch()` and `hookXHR()` wait for `DOMContentLoaded`. Inline `<script>` calls on `/manifest` (`tests/e2e/fixture/server.mjs:34-38`) and `/alist` (`tests/e2e/fixture/server.mjs:91-112`) run before `DOMContentLoaded` and are missed by the MAIN-world hooks.
   - `entrypoints/mainWorld.content.ts:106-107,164-165`: Alist API handler checks `file.path` (`!file.is_dir && file.path && hasMediaExtension(file.path)`), which is undefined in `/api/fs/list` responses (`tests/e2e/fixture/server.mjs:59`), and does not build `/d/<path>` URLs.
   - `entrypoints/mainWorld.content.ts:83`: Uses `window.location.origin` as `postMessage` targetOrigin, which fails on opaque origins (`'null'`).
   - `shared/sniffer.ts:251-291`: Also monkey-patches `window.fetch` and `XMLHttpRequest` inside the ISOLATED-world `content.ts:40`, which cannot observe page-context network calls.

6. **Classification and filtering bugs**:
   - `shared/classifier.ts:88-112`: `classifyResource` checks `new URL(candidate.url).pathname` extension, then `MIME_TO_CATEGORY[candidate.mime]`, then `EXT_TO_CATEGORY[urlExt]`, completely ignoring `candidate.filename`. Extensionless URLs with filename (e.g. `/files/movie` with `filename: 'movie.mkv'` on `/dynamic`) get classified as `'other'`.
   - `shared/sniffer.ts:61-66`: Size filter checks `candidate.mime?.split('/')[0]` instead of classified category, potentially dropping small `.m3u8` (with spoofed `image/png` MIME) or `.vtt` (`text/vtt` -> `'text'` not in allowlist) before `classifyResource` runs, while letting small `video/*` or unknown-MIME files pass.
   - `entrypoints/background.ts:69`: `onBeforeRequest` discards requests that fail `shouldTrackRequest(url)` before response headers arrive, so extensionless URLs returning `video/*` or `application/pdf` MIME types are never seen by `onHeadersReceived` (`line 80`). `shouldTrackRequest` (`line 47`) also uses `lowerUrl.includes(ext)`, matching extensions inside query strings or middle path segments.
   - `entrypoints/background.ts:149-166`: No `scripting.executeScript` fallback when `tabs.sendMessage` fails.

7. **Downloading / Referer / Progress bugs**:
   - `wxt.config.ts:12`: Missing `'declarativeNetRequest'` permission; no DNR session rules exist to set `Referer`.
   - `shared/downloader.ts:41-46` & `entrypoints/grabber/App.tsx:94-99`: Pass raw `resource.headers` (which include forbidden headers like `Referer`, `Cookie`, `Connection`, `Date`) to `browser.downloads.download()`, which rejects forbidden headers in Chrome and fails Referer-protected downloads (`/referer-required`).
   - `entrypoints/popup/components/ResourceItem.tsx:33-48`: `downloads.onChanged` listener compares numeric `delta.id` against string URL `resource.id` (`line 34`).

8. **Grabber & Options bugs**:
   - `shared/crawlEngine.ts:31-181`: Pure `fetch()` crawler (not adapter-based; fails on SPA JS pages, passes forbidden `User-Agent` header at `line 163`, never calls `POST /api/fs/list`).
   - `entrypoints/grabber/hooks/useCrawlState.ts:86-103`: Returned `startCrawl` shadows the `useCallback` at `lines 52-77` with a version whose `onProgress` is a no-op and never sets `crawlState.results` or `loading`; `stopCrawl` (`lines 79-81`) is a no-op stub.
   - `entrypoints/grabber/App.tsx:236-241`: "Add URLs" modal button has `// Add to crawl results` TODO and discards input.
   - `entrypoints/popup/components/AdvancedGrabberButton.tsx:9-10`: Builds `${getURL('')}/grabber.html?url=...` (double slash, omits `tabId` expected by `entrypoints/grabber/App.tsx:66`).
   - `entrypoints/options/hooks/useSettings.ts:27,38` & `entrypoints/options/App.tsx:48`: Toast from `saveSettings` / `resetSettings` never auto-dismisses and `onClose` is `() => {}`.

9. **Build output / e2e test suite gaps**:
   - `wxt.config.ts:4`: `browser: 'all'` causes `npm run build` to write `.output/all-mv3/`, not `.output/chrome-mv3/` which `tests/e2e/harness.ts:8` loads.
   - `tests/e2e/fixtures.spec.ts:21-23,41,59,77,94,111`: All 6 fixture specs assert `.not.toContain(...)` and pass trivially while the popup is stuck on `"Scanning for resources..."`.
