import { expect, test } from '@playwright/test';
import { launchExtension } from './harness';

test('popup opens in Chromium and exposes the resource list', async () => {
  const extension = await launchExtension();
  try {
    const popup = await extension.openPopup();
    // Wait for the stable resource list element (renders in all states: loading, empty, with resources)
    await popup.locator('.resource-list').waitFor({ state: 'visible', timeout: 5000 });
    const resources = await extension.readResourceList(popup);
    expect(Array.isArray(resources)).toBe(true);
  } finally {
    await extension.close();
  }
});