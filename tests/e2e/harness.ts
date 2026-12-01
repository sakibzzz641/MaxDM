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
  openPage(url: string): Promise<{ page: Page; tabId: number }>;
  openPopup(tabId?: number): Promise<Page>;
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
      async openPage(url: string) {
        const page = await context.newPage();
        await page.goto(url);
        const finalUrl = page.url();
        const tabId = await serviceWorker.evaluate(async (targetUrl) => {
          const tabs = await (globalThis as any).chrome.tabs.query({}) as Array<{ id?: number; url?: string }>;
          return tabs.find(t => t.url === targetUrl)?.id;
        }, finalUrl);
        if (typeof tabId !== 'number') {
          throw new Error(`Unable to resolve tabId via service worker for URL: ${finalUrl}`);
        }
        return { page, tabId };
      },
      async openPopup(tabId?: number) {
        const page = await context.newPage();
        const query = tabId !== undefined ? `?tabId=${tabId}` : '';
        await page.goto(`chrome-extension://${extensionId}/popup.html${query}`);
        return page;
      },
      async readResourceList(page) {
        // Wait for the resource list to be visible (renders in all states: loading, empty, with resources)
        await page.locator('.resource-list').waitFor({ state: 'visible', timeout: 10_000 });
        // Extract structured data from each resource item
        return page.locator('.resource-list .resource-item').evaluateAll(items =>
          items.map(item => ({
            filename: item.querySelector('.resource-name')?.textContent?.trim() || '',
            url: item.getAttribute('data-url') || item.querySelector('.resource-url')?.getAttribute('title') || item.querySelector('a')?.href || '',
            category: item.getAttribute('data-category') || item.querySelector('.resource-type')?.textContent?.trim() || '',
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
