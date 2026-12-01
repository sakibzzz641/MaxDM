# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: fixtures.spec.ts >> Fixture page detection via popup >> referer-protected endpoint: requires correct Referer for download
- Location: tests\e2e\fixtures.spec.ts:108:3

# Error details

```
TimeoutError: browserContext.waitForEvent: Timeout 20000ms exceeded while waiting for event "serviceworker"
```

# Test source

```ts
  1  | import { chromium, type BrowserContext, type Page } from '@playwright/test';
  2  | import { mkdtemp, rm } from 'node:fs/promises';
  3  | import { tmpdir } from 'node:os';
  4  | import path from 'node:path';
  5  | import { fileURLToPath } from 'node:url';
  6  | 
  7  | const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
  8  | const extensionPath = path.join(projectRoot, '.output', 'chrome-mv3');
  9  | 
  10 | export interface ResourceInfo {
  11 |   filename: string;
  12 |   url: string;
  13 |   category: string;
  14 |   size?: string;
  15 |   mime?: string;
  16 | }
  17 | 
  18 | export interface ExtensionHarness {
  19 |   context: BrowserContext;
  20 |   extensionId: string;
  21 |   openPopup(): Promise<Page>;
  22 |   readResourceList(page: Page): Promise<ResourceInfo[]>;
  23 |   close(): Promise<void>;
  24 | }
  25 | 
  26 | export async function launchExtension(): Promise<ExtensionHarness> {
  27 |   const userDataDir = await mkdtemp(path.join(tmpdir(), 'maxdm-e2e-'));
  28 |   let context: BrowserContext;
  29 | 
  30 |   try {
  31 |     context = await chromium.launchPersistentContext(userDataDir, {
  32 |       headless: process.env.HEADLESS !== 'false',
  33 |       args: [
  34 |         `--no-first-run`,
  35 |         `--no-default-browser-check`,
  36 |         `--disable-extensions-except=${extensionPath}`,
  37 |         `--load-extension=${extensionPath}`,
  38 |       ],
  39 |     });
  40 |   } catch (error) {
  41 |     await rm(userDataDir, { recursive: true, force: true });
  42 |     throw error;
  43 |   }
  44 | 
  45 |   try {
> 46 |     const serviceWorker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 20_000 });
     |                                                                        ^ TimeoutError: browserContext.waitForEvent: Timeout 20000ms exceeded while waiting for event "serviceworker"
  47 |     const extensionId = new URL(serviceWorker.url()).host;
  48 |     if (!extensionId) throw new Error(`Unable to get extension ID from service worker URL: ${serviceWorker.url()}`);
  49 | 
  50 |     return {
  51 |       context,
  52 |       extensionId,
  53 |       async openPopup() {
  54 |         const page = await context.newPage();
  55 |         await page.goto(`chrome-extension://${extensionId}/popup.html`);
  56 |         return page;
  57 |       },
  58 |       async readResourceList(page) {
  59 |         // Wait for the resource list to be visible and not in loading state
  60 |         await page.locator('.resource-list:not(.loading)').waitFor({ state: 'visible', timeout: 10_000 });
  61 |         // Extract structured data from each resource item
  62 |         return page.locator('.resource-list .resource-item').evaluateAll(items =>
  63 |           items.map(item => ({
  64 |             filename: item.querySelector('.resource-name')?.textContent?.trim() || '',
  65 |             url: item.querySelector('.resource-name')?.getAttribute('title') || item.querySelector('a')?.href || '',
  66 |             category: item.querySelector('.resource-type')?.textContent?.trim() || '',
  67 |             size: item.querySelector('.resource-size')?.textContent?.trim() || '',
  68 |             mime: item.querySelector('.resource-mime')?.textContent?.trim() || '',
  69 |           }))
  70 |         );
  71 |       },
  72 |       async close() {
  73 |         try {
  74 |           await context.close();
  75 |         } finally {
  76 |           await rm(userDataDir, { recursive: true, force: true });
  77 |         }
  78 |       },
  79 |     };
  80 |   } catch (error) {
  81 |     await context.close();
  82 |     await rm(userDataDir, { recursive: true, force: true });
  83 |     throw error;
  84 |   }
  85 | }
```