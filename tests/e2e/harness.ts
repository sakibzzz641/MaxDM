import { chromium, type BrowserContext, type Page } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const extensionPath = path.join(projectRoot, '.output', 'chrome-mv3');

export interface ExtensionHarness {
  context: BrowserContext;
  extensionId: string;
  openPopup(): Promise<Page>;
  readResourceList(page: Page): Promise<string[]>;
  close(): Promise<void>;
}

export async function launchExtension(): Promise<ExtensionHarness> {
  const userDataDir = await mkdtemp(path.join(tmpdir(), 'maxdm-e2e-'));
  let context: BrowserContext;

  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: false,
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
      ],
    });
  } catch (error) {
    await rm(userDataDir, { recursive: true, force: true });
    throw error;
  }

  try {
    const serviceWorker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 15_000 });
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
        await page.locator('.resource-list').waitFor({ state: 'visible' });
        return page.locator('.resource-list .resource-item').allTextContents();
      },
      async close() {
        await context.close();
        await rm(userDataDir, { recursive: true, force: true });
      },
    };
  } catch (error) {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
    throw error;
  }
}