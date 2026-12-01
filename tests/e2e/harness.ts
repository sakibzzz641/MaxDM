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
  userDataDir: string;
  downloadsPath: string;
  openPage(url: string): Promise<{ page: Page; tabId: number }>;
  openPopup(tabId?: number): Promise<Page>;
  readResourceList(page: Page): Promise<ResourceInfo[]>;
  close(): Promise<void>;
}

export async function launchExtension(): Promise<ExtensionHarness> {
  const userDataDir = await mkdtemp(path.join(tmpdir(), 'maxdm-e2e-'));
  let context: BrowserContext | undefined;
  let cleaned = false;
  const cleanup = async () => {
    if (cleaned) return;
    cleaned = true;
    try {
      if (context) await context.close();
    } finally {
      await rm(userDataDir, { recursive: true, force: true });
    }
  };

  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: false,
      acceptDownloads: true,
      args: [
        '--no-first-run',
        '--no-default-browser-check',
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
        `--download-default-directory=${userDataDir}`,
      ],
    });
  } catch (error) {
    await cleanup();
    throw error;
  }

  try {
    const existing = context.serviceWorkers().find((sw) => sw.url().startsWith('chrome-extension://'));
    const serviceWorker = existing ?? await context.waitForEvent('serviceworker', {
      predicate: (sw) => sw.url().startsWith('chrome-extension://'),
      timeout: 10_000,
    });
    const extensionId = new URL(serviceWorker.url()).host;
    if (!extensionId) {
      throw new Error(`Unable to derive extension ID from service worker URL: ${serviceWorker.url()}`);
    }


    return {
      context,
      extensionId,
      userDataDir,
      downloadsPath: path.join(userDataDir, 'Downloads'),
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
        await page.locator('.resource-list').waitFor({ state: 'visible', timeout: 10_000 });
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
        await cleanup();
      },
    };
  } catch (error) {
    await cleanup();
    if (error instanceof Error && /Timeout|serviceworker/i.test(error.message)) {
      throw new Error(
        'No chrome-extension:// service worker appeared within 10s. Foreign service workers are ignored; ensure MaxDM loaded from .output/chrome-mv3.',
        { cause: error }
      );
    }
    throw error;
  }
}
