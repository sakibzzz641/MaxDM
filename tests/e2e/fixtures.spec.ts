import { expect, test } from '@playwright/test';
import { launchExtension } from './harness';
import { createFixtureServer } from './fixture/server';

const FIXTURE_BASE = 'http://127.0.0.1:4173';

test.describe('Fixture page detection via popup', () => {
  test('direct links page: detects MP4, PDF, ZIP anchors', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/direct`);

    const popup = await extension.openPopup();
    await expect(popup.locator('.resource-list:not(.loading)')).toBeVisible({ timeout: 5000 });

    const resources = await extension.readResourceList(popup);
    const urls = resources.map(r => r.url).filter(Boolean);

    expect(urls).toContain(`${FIXTURE_BASE}/files/sample.mp4`);
    expect(urls).toContain(`${FIXTURE_BASE}/files/guide.pdf`);
    expect(urls).toContain(`${FIXTURE_BASE}/files/archive.zip`);

    await extension.close();
    fixtureServer.close();
  });

  test('dynamic links page: detects JS-inserted extensionless MKV link', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/dynamic`);
    await page.waitForTimeout(500); // allow JS to insert link

    const popup = await extension.openPopup();
    await expect(popup.locator('.resource-list:not(.loading)')).toBeVisible({ timeout: 5000 });

    const resources = await extension.readResourceList(popup);
    const urls = resources.map(r => r.url).filter(Boolean);

    expect(urls).toContain(`${FIXTURE_BASE}/files/movie`);

    await extension.close();
    fixtureServer.close();
  });

  test('manifest page: detects XHR-fetched HLS manifest with spoofed MIME', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/manifest`);
    await page.waitForTimeout(500); // allow XHR to fire

    const popup = await extension.openPopup();
    await expect(popup.locator('.resource-list:not(.loading)')).toBeVisible({ timeout: 5000 });

    const resources = await extension.readResourceList(popup);
    const urls = resources.map(r => r.url).filter(Boolean);

    expect(urls).toContain(`${FIXTURE_BASE}/media/index.m3u8?token=1`);

    await extension.close();
    fixtureServer.close();
  });

  test('Alist page: detects files from API list and /d/ endpoints', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/alist`);
    await page.waitForTimeout(500);

    const popup = await extension.openPopup();
    await expect(popup.locator('.resource-list:not(.loading)')).toBeVisible({ timeout: 5000 });

    const resources = await extension.readResourceList(popup);
    const urls = resources.map(r => r.url).filter(Boolean);

    expect(urls).toContain(`${FIXTURE_BASE}/d/video.mkv`);

    await extension.close();
    fixtureServer.close();
  });

  test('autoindex page: detects file and subdirectory links', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/autoindex/`);

    const popup = await extension.openPopup();
    await expect(popup.locator('.resource-list:not(.loading)')).toBeVisible({ timeout: 5000 });

    const resources = await extension.readResourceList(popup);
    const urls = resources.map(r => r.url).filter(Boolean);

    expect(urls).toContain(`${FIXTURE_BASE}/autoindex/report.pdf`);

    await extension.close();
    fixtureServer.close();
  });

  test('referer-protected endpoint: requires correct Referer for download', async () => {
    const fixtureServer = createFixtureServer();
    await new Promise<void>((resolve) => fixtureServer.listen(4173, '127.0.0.1', resolve));
    const extension = await launchExtension();
    const page = await extension.context.newPage();
    await page.goto(`${FIXTURE_BASE}/allowed-page`);

    const popup = await extension.openPopup();
    await expect(popup.locator('.resource-list:not(.loading)')).toBeVisible({ timeout: 5000 });

    const resources = await extension.readResourceList(popup);
    const urls = resources.map(r => r.url).filter(Boolean);

    expect(urls).toContain(`${FIXTURE_BASE}/referer-required`);

    await extension.close();
    fixtureServer.close();
  });
});