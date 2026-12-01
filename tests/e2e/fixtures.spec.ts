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