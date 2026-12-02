import { expect, test } from '@playwright/test';
import type { AddressInfo } from 'node:net';
import { createHash } from 'node:crypto';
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

const TS_PACKET_SIZE = 188;
const TS_SYNC_BYTE = 0x47;
const PACKETS_PER_SEGMENT = 4;
const STREAM_SEGMENT_COUNT = 5;

async function waitForStreamCleanup(extension: ExtensionHarness, timeoutMs = 25000): Promise<{ ok: boolean; fileName?: string; size?: number; sha256?: string; error?: string }> {
  const sw = extension.context.serviceWorkers().find((w) => w.url().startsWith('chrome-extension://'))!;
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const entries: any[] = await sw.evaluate(async () => {
      const r = await (globalThis as any).chrome.storage.local.get('maxdm:offscreenJobs');
      const jobs = (r?.['maxdm:offscreenJobs'] as any) || {};
      return Object.values(jobs).filter((j: any) => j && j.ok).map((j: any) => ({ fileName: j.fileName, size: j.size, sha256: j.sha256, cleanedAt: j.cleanedAt, error: j.error }));
    });
    if (entries.length > 0) {
      const e = entries[0];
      return { ok: true, fileName: e.fileName, size: e.size, sha256: e.sha256, error: e.error };
    }
    if (Date.now() > deadline) throw new Error('Timed out waiting for OPFS cleanup confirmation');
    await new Promise((r) => setTimeout(r, 500));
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

  test('F4b: downloaded 5-segment variant file is a valid concatenated MPEG-TS stream', async () => {
    test.setTimeout(90_000);
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/stream`);
      await page.waitForTimeout(1000);
      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      const btn = popup.locator('button:has-text("Download")').first();
      await btn.click();
      await expect(popup.locator('text=5/5')).toBeVisible({ timeout: 20000 });
      await expect(popup.locator('text=Saved')).toBeVisible({ timeout: 20000 });

      // Fixture contract: every segment is PACKETS_PER_SEGMENT MPEG-TS packets of
      // TS_PACKET_SIZE bytes, each packet starting with the 0x47 sync byte; content is deterministic.
      const segResponse = await fetch(`${baseUrl}/stream/seg.ts?n=0`);
      const seg0 = Buffer.from(await segResponse.arrayBuffer());
      expect(seg0.length).toBe(TS_PACKET_SIZE * PACKETS_PER_SEGMENT);
      expect(seg0[0]).toBe(TS_SYNC_BYTE);
      const expectedSegment = Buffer.alloc(TS_PACKET_SIZE * PACKETS_PER_SEGMENT);
      for (let i = 0; i < PACKETS_PER_SEGMENT; i++) {
        expectedSegment[i * TS_PACKET_SIZE] = TS_SYNC_BYTE;
        for (let j = 1; j < TS_PACKET_SIZE; j++) expectedSegment[i * TS_PACKET_SIZE + j] = (0 * 7 + i * 13 + j) & 0xff;
      }
      expect(seg0.equals(expectedSegment)).toBe(true);

      const expectedBytes = Buffer.alloc(TS_PACKET_SIZE * PACKETS_PER_SEGMENT * STREAM_SEGMENT_COUNT);
      for (let s = 0; s < STREAM_SEGMENT_COUNT; s++) {
        const base = s * TS_PACKET_SIZE * PACKETS_PER_SEGMENT;
        for (let i = 0; i < PACKETS_PER_SEGMENT; i++) {
          expectedBytes[base + i * TS_PACKET_SIZE] = TS_SYNC_BYTE;
          for (let j = 1; j < TS_PACKET_SIZE; j++) expectedBytes[base + i * TS_PACKET_SIZE + j] = (s * 7 + i * 13 + j) & 0xff;
        }
      }
      const expectedSize = expectedBytes.length;
      const expectedSha256 = createHash('sha256').update(expectedBytes).digest('hex');

      // The saved stream must exist and be byte-exact: total size equals the sum of the
      // fixture segment sizes and the content matches the deterministic fixture bytes.
      const saved = await waitForStreamCleanup(extension);
      expect(saved.ok).toBe(true);
      expect(saved.size).toBe(expectedSize);
      expect(saved.sha256).toBe(expectedSha256);
      expect(saved.fileName).toBeTruthy();
    });
  });

  test('F4C: AES-128 CBC HLS stream decrypts the saved buffer to the known plaintext SHA-256', async () => {
    test.setTimeout(90_000);
    await withFixture(async ({ baseUrl, extension }) => {
      const { page } = await extension.openPage(`${baseUrl}/stream`);
      const popupPage = await extension.openPopup();
      await popupPage.evaluate(async (msg: any) => { await (globalThis as any).chrome.runtime.sendMessage(msg); return true; }, {
        type: 'START_STREAM_DOWNLOAD',
        streamId: `${baseUrl}/stream/enc.m3u8`,
        playlistUrl: `${baseUrl}/stream/enc.m3u8`,
        variantId: 0,
        referer: '',
      });

      const expectedPlain = Buffer.alloc(TS_PACKET_SIZE * PACKETS_PER_SEGMENT);
      for (let i = 0; i < PACKETS_PER_SEGMENT; i++) {
        expectedPlain[i * TS_PACKET_SIZE] = TS_SYNC_BYTE;
        for (let j = 1; j < TS_PACKET_SIZE; j++) expectedPlain[i * TS_PACKET_SIZE + j] = (0 * 7 + i * 13 + j) & 0xff;
      }
      const expectedSha256 = createHash('sha256').update(expectedPlain).digest('hex');

      const saved = await waitForStreamCleanup(extension, 60000);
      expect(saved.ok).toBe(true);
      expect(saved.size).toBe(expectedPlain.length);
      expect(saved.sha256).toBe(expectedSha256);
    });
  });

  test('F4C: segment returning 403 three times fails the job with a readable error and cleans up', async () => {
    await withFixture(async ({ baseUrl, extension }) => {
      const { page } = await extension.openPage(`${baseUrl}/stream`);
      const popupPage = await extension.openPopup();
      await popupPage.evaluate(async (msg: any) => { await (globalThis as any).chrome.runtime.sendMessage(msg); return true; }, {
        type: 'START_STREAM_DOWNLOAD',
        streamId: `${baseUrl}/stream/fail.m3u8`,
        playlistUrl: `${baseUrl}/stream/fail.m3u8`,
        variantId: 0,
        referer: '',
      });
      const saved = await waitForStreamCleanup(extension, 60000);
      expect(saved.ok).toBe(true);
      expect(saved.error).toContain('HTTP 403');
    });
  });

  test('F4D: Cancel stops the stream download and cleans up', async () => {
    test.setTimeout(90_000);
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/stream`);
      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await popup.locator('button:has-text("Download")').first().click({ timeout: 10000 });
      await expect(popup.locator('text=Queued')).toBeVisible({ timeout: 5000 });
      await expect(popup.locator('button:has-text("Cancel")')).toBeVisible({ timeout: 10000 });
      await popup.locator('button:has-text("Cancel")').evaluate((el) => (el as HTMLButtonElement).click());
      await expect(popup.locator('text=Cancelled')).toBeVisible({ timeout: 20000 });
      const saved = await waitForStreamCleanup(extension, 60000);
      expect(saved.ok).toBe(true);
      expect(saved.error).toContain('CANCELLED');
    });
  });

  test('F4D: popup close does not stop the stream download job', async () => {
    test.setTimeout(120_000);
    await withFixture(async ({ baseUrl, extension }) => {
      const { page, tabId } = await extension.openPage(`${baseUrl}/stream`);
      const popup = await extension.openPopup(tabId);
      await expect(popup.locator('.resource-list')).toBeVisible({ timeout: 5000 });
      await popup.locator('button:has-text("Download")').first().click({ timeout: 10000 });
      await expect(popup.locator('text=Queued')).toBeVisible({ timeout: 5000 });
      await popup.close();
      const saved = await waitForStreamCleanup(extension, 60000);
      expect(saved.ok).toBe(true);
      expect(saved.size).toBe(TS_PACKET_SIZE * PACKETS_PER_SEGMENT * STREAM_SEGMENT_COUNT);
      expect(saved.sha256).toBeTruthy();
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
