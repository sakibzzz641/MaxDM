import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createFixtureServer } from './server.mjs';

let server;
let baseUrl;

before(async () => {
  server = createFixtureServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('direct-links fixture serves MP4, PDF, and ZIP anchors', async () => {
  const response = await fetch(`${baseUrl}/direct`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /href="\/files\/sample\.mp4"/);
  assert.match(html, /href="\/files\/guide\.pdf"/);
  assert.match(html, /href="\/files\/archive\.zip"/);
});

test('dynamic-links fixture inserts extensionless MKV links after load', async () => {
  const response = await fetch(`${baseUrl}/dynamic`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /createElement\('a'\)/);
  assert.match(html, /\/files\/movie\s*['"]?/);
  assert.match(html, /movie\.mkv/);
});

test('manifest fixture requests a tokenized HLS URL with spoofed image MIME', async () => {
  const response = await fetch(`${baseUrl}/manifest`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /XMLHttpRequest/);
  assert.match(html, /\/media\/index\.m3u8\?token=1/);
  const manifest = await fetch(`${baseUrl}/media/index.m3u8?token=1`);
  assert.equal(manifest.status, 200);
  assert.equal(manifest.headers.get('content-type'), 'image/png');
  assert.match(await manifest.text(), /#EXTM3U/);
});

test('Alist fixture accepts a list request and serves a file endpoint', async () => {
  const response = await fetch(`${baseUrl}/api/fs/list`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ path: '/', page: 1, per_page: 20 }),
  });
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(payload, {
    data: {
      content: [
        { name: 'video.mkv', size: 2048, is_dir: false },
        { name: 'Documents', size: 0, is_dir: true },
      ],
    },
  });
  const file = await fetch(`${baseUrl}/d/video.mkv`);
  assert.equal(file.status, 200);
  assert.equal(await file.text(), 'fixture video bytes');
});

test('autoindex fixture exposes a file and a subdirectory', async () => {
  const response = await fetch(`${baseUrl}/autoindex/`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /href="report\.pdf"/);
  assert.match(html, /href="nested\/"/);
});

test('direct execution starts the fixture server and prints its listening URL', async () => {
  const portProbe = createFixtureServer();
  await new Promise((resolve) => portProbe.listen(0, '127.0.0.1', resolve));
  const port = portProbe.address().port;
  await new Promise((resolve, reject) => portProbe.close((error) => error ? reject(error) : resolve()));

  const child = spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });

  try {
    const deadline = Date.now() + 3000;
    let response;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) break;
      try {
        response = await fetch(`http://127.0.0.1:${port}/direct`);
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }

    assert.ok(response, `server did not accept requests; exit=${child.exitCode}; stderr=${stderr}`);
    assert.equal(response.status, 200);
    assert.match(stdout, new RegExp(`http://127\\.0\\.0\\.1:${port}`));
  } finally {
    child.kill('SIGTERM');
    await new Promise((resolve) => {
      if (child.exitCode !== null) resolve();
      else {
        child.once('exit', resolve);
        setTimeout(() => {
          if (child.exitCode === null) child.kill('SIGKILL');
        }, 1000).unref();
      }
    });
  }
});

test('referer-protected endpoint rejects missing or incorrect Referer', async () => {
  const withoutReferer = await fetch(`${baseUrl}/referer-required`);
  const incorrectReferer = await fetch(`${baseUrl}/referer-required`, {
    headers: { referer: `${baseUrl}/wrong-page` },
  });
  const correctReferer = await fetch(`${baseUrl}/referer-required`, {
    headers: { referer: `${baseUrl}/allowed-page` },
  });

  assert.equal(withoutReferer.status, 403);
  assert.equal(incorrectReferer.status, 403);
  assert.equal(correctReferer.status, 200);
  assert.equal(await correctReferer.text(), 'referer-authorized fixture bytes');
});
