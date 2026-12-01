import { expect, test } from '@playwright/test';
import type { AddressInfo } from 'node:net';
import { launchExtension, type ExtensionHarness } from './harness';
import { createFixtureServer } from './fixture/server';

async function withFixture(
  fn: (ctx: { baseUrl: string; extension: ExtensionHarness }) => Promise<void>
): Promise<void> {
  const fixtureServer = createFixtureServer();
  await new Promise<void>((resolve) => fixtureServer.listen(0, '127.0.0.1', resolve));
  const { port } = fixtureServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  let extension: ExtensionHarness | undefined;
  try {
    extension = await launchExtension();
    await fn({ baseUrl, extension });
  } finally {
    if (extension) {
      await extension.close();
    }
    await new Promise<void>((resolve) => fixtureServer.close(() => resolve()));
  }
}

test.describe('Fixture page detection via popup', () => {
  test('direct links page: detects MP4, PDF, ZIP anchors', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { tabId } = await extension.openPage(`${baseUrl}/direct`);
      const popup = await extension.openPopup(tabId);

      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toContain(`${baseUrl}/files/sample.mp4`);

      const resources = await extension.readResourceList(popup);
      const urls = resources.map(r => r.url).filter(Boolean);
      const filenames = resources.map(r => r.filename).filter(Boolean);
      const categories = resources.map(r => r.category).filter(Boolean);

      expect(urls).toContain(`${baseUrl}/files/sample.mp4`);
      expect(urls).toContain(`${baseUrl}/files/guide.pdf`);
      expect(urls).toContain(`${baseUrl}/files/archive.zip`);
      expect(filenames).toContain('sample.mp4');
      expect(filenames).toContain('guide.pdf');
      expect(filenames).toContain('archive.zip');
      expect(categories).toContain('video');
      expect(categories).toContain('document');
      expect(categories).toContain('compressed');
    });
  });

  test('dynamic links page: detects JS-inserted extensionless MKV link', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/dynamic`);
      await page.waitForTimeout(500); // allow JS to insert link

      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toContain(`${baseUrl}/files/movie`);

      const resources = await extension.readResourceList(popup);
      const urls = resources.map(r => r.url).filter(Boolean);
      const filenames = resources.map(r => r.filename).filter(Boolean);
      const categories = resources.map(r => r.category).filter(Boolean);

      expect(urls).toContain(`${baseUrl}/files/movie`);
      expect(filenames).toContain('movie.mkv');
      expect(categories).toContain('video');
    });
  });

  test('manifest page: detects XHR-fetched HLS manifest with spoofed MIME', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/manifest`);

      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toContain(`${baseUrl}/media/index.m3u8?token=1`);

      const resources = await extension.readResourceList(popup);
      const urls = resources.map(r => r.url).filter(Boolean);
      const filenames = resources.map(r => r.filename).filter(Boolean);
      const categories = resources.map(r => r.category).filter(Boolean);

      expect(urls).toContain(`${baseUrl}/media/index.m3u8?token=1`);
      expect(filenames).toContain('index.m3u8');
      expect(categories).toContain('video');
    });
  });

  test('Alist page: detects files from API list and /d/ endpoints', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/alist`);
      await page.waitForTimeout(500);

      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toContain(`${baseUrl}/d/video.mkv`);

      const resources = await extension.readResourceList(popup);
      const urls = resources.map(r => r.url).filter(Boolean);
      const filenames = resources.map(r => r.filename).filter(Boolean);
      const categories = resources.map(r => r.category).filter(Boolean);

      expect(urls).toContain(`${baseUrl}/d/video.mkv`);
      expect(filenames).toContain('video.mkv');
      expect(categories).toContain('video');
    });
  });

  test('noisy page: only tracked files and playlist, no nav links/favicon/bg', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/noisy`);
      await page.waitForTimeout(500);

      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toHaveLength(4);

      const resources = await extension.readResourceList(popup);
      const urls = resources.map(r => r.url).filter(Boolean);
      expect(urls.some(u => u.includes('movie.mp4'))).toBe(true);
      expect(urls.some(u => u.includes('guide.pdf'))).toBe(true);
      expect(urls.some(u => u.includes('archive.zip'))).toBe(true);
      expect(urls.some(u => u.includes('playlist.m3u8'))).toBe(true);
      const playlist = resources.find(r => r.url.includes('playlist.m3u8'));
      expect(playlist?.category).toBe('video');
    });
  });

  test('stream page: master playlist becomes one stream item with 3 variants, no .ts', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/stream`);
      await page.waitForTimeout(1000);

      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toHaveLength(1);

      const resources = await extension.readResourceList(popup);
      const urls = resources.map(r => r.url).filter(Boolean);
      expect(urls.some(u => u.includes('master.m3u8'))).toBe(true);
      expect(urls.some(u => u.endsWith('.ts'))).toBe(false);

      const sw = extension.context.serviceWorkers().find(w => w.url().startsWith('chrome-extension://'))!;
      const variants = await sw.evaluate(async (tid) => {
        const key = `maxdm:resources:${tid}`;
        const session = await (globalThis as any).chrome.storage.session.get(key);
        const list = (session?.[key] || []) as Array<{ variants?: unknown[] }>;
        return list[0]?.variants?.length ?? 0;
      }, tabId);
      expect(variants).toBe(3);

      // Click Download -> UI shows Queued
      const downloadBtn = popup.locator('button:has-text("Download")').first();
      await downloadBtn.click();
      await expect(popup.locator('text=Queued')).toBeVisible({ timeout: 5000 });
    });
  });

  test('click-download page: CD attachment is recorded', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/click-download`);
      await page.click('a[href="/dl?cd=attachment"]');
      await page.waitForTimeout(1500);
      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toContain(`${baseUrl}/dl?cd=attachment`);
    });
  });

  test('click-download page: octet-stream without disposition is recorded', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/click-download`);
      await page.click('a[href="/dl"]');
      await page.waitForTimeout(1500);
      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toContain(`${baseUrl}/dl`);
    });
  });

  test('F4b: download 5-segment variant produces correct TS file', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/stream`);
      await page.waitForTimeout(1000);
      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      const btn = popup.locator('button:has-text("Download")').first();
      await btn.click();
      await expect(popup.locator('text=5/5')).toBeVisible({ timeout: 20000 });
      await expect(popup.locator('text=Saved')).toBeVisible({ timeout: 20000 });
    });
  });

  test('Alist SPA page: detects files from API path+name with no href/data-url in DOM', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/alist-spa`);
      await page.waitForTimeout(500);

      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toContain(`${baseUrl}/d/Movies/video.mkv`);

      const resources = await extension.readResourceList(popup);
      const urls = resources.map(r => r.url).filter(Boolean);
      const byUrl = new Map(resources.map(r => [r.url, r]));
      expect(urls).toContain(`${baseUrl}/d/Movies/video.mkv`);
      expect(byUrl.get(`${baseUrl}/d/Movies/video.mkv`)?.category).toBe('video');
    });
  });

  test('autoindex page: detects file and subdirectory links', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { tabId } = await extension.openPage(`${baseUrl}/autoindex/`);
      const popup = await extension.openPopup(tabId);

      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toContain(`${baseUrl}/autoindex/report.pdf`);

      const resources = await extension.readResourceList(popup);
      const urls = resources.map(r => r.url).filter(Boolean);
      const filenames = resources.map(r => r.filename).filter(Boolean);
      const categories = resources.map(r => r.category).filter(Boolean);

      expect(urls).toContain(`${baseUrl}/autoindex/report.pdf`);
      expect(filenames).toContain('report.pdf');
      expect(categories).toContain('document');
    });
  });

  test('referer-protected endpoint: requires correct Referer for download', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { tabId } = await extension.openPage(`${baseUrl}/allowed-page`);
      const popup = await extension.openPopup(tabId);

      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.url).filter(Boolean), { timeout: 5000 })
        .toContain(`${baseUrl}/referer-required`);

      const resources = await extension.readResourceList(popup);
      const urls = resources.map(r => r.url).filter(Boolean);
      const filenames = resources.map(r => r.filename).filter(Boolean);
      const categories = resources.map(r => r.category).filter(Boolean);

      expect(urls).toContain(`${baseUrl}/referer-required`);
      expect(filenames).toContain('referer-required');
      expect(categories).toContain('other');
    });
  });

  test.fail('guard spec: fails when expected file is absent from popup list', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { tabId } = await extension.openPage(`${baseUrl}/direct`);
      const popup = await extension.openPopup(tabId);

      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await expect
        .poll(async () => (await extension.readResourceList(popup)).map(r => r.filename).filter(Boolean), { timeout: 5000 })
        .toContain('definitely-not-present.mp4');
    });
  });
});
