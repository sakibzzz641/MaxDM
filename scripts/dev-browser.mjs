import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const extensionPath = path.join(projectRoot, '.output', 'chrome-mv3');
const userDataDir = path.join(projectRoot, '.dev-profile');

function run(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32', ...options });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function main() {
  await run('npm', ['exec', 'wxt', 'build', '-b', 'chrome'], { cwd: projectRoot });
  await mkdir(userDataDir, { recursive: true });

  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    args: [
      '--no-first-run',
      '--no-default-browser-check',
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });

  const existing = context.serviceWorkers().find((sw) => sw.url().startsWith('chrome-extension://'));
  const serviceWorker = existing ?? await context.waitForEvent('serviceworker', {
    predicate: (sw) => sw.url().startsWith('chrome-extension://'),
    timeout: 30_000,
  });
  const extensionId = new URL(serviceWorker.url()).host;
  console.log(`[MaxDM dev:browser] Extension loaded: chrome-extension://${extensionId}/`);
  console.log(`[MaxDM dev:browser] Profile: ${userDataDir}`);
  console.log('[MaxDM dev:browser] Close the browser window to exit.');

  await new Promise((resolve) => {
    context.on('close', () => resolve());
  });
}

main().catch((error) => {
  console.error('[MaxDM dev:browser] Failed:', error);
  process.exitCode = 1;
});
