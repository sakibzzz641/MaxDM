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
      headless: process.env.HEADLESS !== 'false',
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
    const serviceWorker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 20_000 });
    const extensionId = new URL(serviceWorker.url()).host;
    if (!extensionId) throw new Error(`Unable to get extension ID from service worker URL: ${serviceWorker.url()}`);

    return {
      context,
      extensionId,
      async openPopup() {
        const page = await context.newPage();
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        return page;
      },
      async readResourceList(page) {
        // Wait for the resource list to be visible and not in loading state
        await page.locator('.resource-list:not(.loading)').waitFor({ state: 'visible', timeout: 10_000 });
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