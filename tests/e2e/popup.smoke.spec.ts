import { expect, test } from '@playwright/test';
import { launchExtension } from './harness';

test('popup opens in Chromium and exposes the resource list', async () => {
  const extension = await launchExtension();
  try {
    const popup = await extension.openPopup();
    await expect(popup.locator('.resource-list')).toBeVisible();
    const resources = await extension.readResourceList(popup);
    expect(Array.isArray(resources)).toBe(true);
  } finally {
    await extension.close();
  }
});