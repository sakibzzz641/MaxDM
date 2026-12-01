import { test, expect } from '@playwright/test';
import { launchExtension } from './harness';

test('offscreen host stays alive for 60s while dummy job ticks', async () => {
  test.setTimeout(120000);
  const extension = await launchExtension();
  try {
    const sw = extension.context.serviceWorkers().find(w => w.url().startsWith('chrome-extension://'))!;
    await new Promise(r => setTimeout(r, 60000));
    const ticks = await sw.evaluate(async () => {
      const r = await (globalThis as any).chrome.storage.local.get('maxdm:offscreenTicks');
      return r?.['maxdm:offscreenTicks'] ?? 0;
    });
    expect(ticks).toBeGreaterThanOrEqual(55);
  } finally {
    await extension.close();
  }
});
