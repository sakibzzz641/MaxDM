// Fails the build if stale engine artifacts from before the TS offscreen entrypoint move reappear.
// The stream engine lives in entrypoints/stream-engine/ (imports shared/hls + shared/streamEngine).
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const outDir = resolve(process.cwd(), '.output', 'chrome-mv3');
const staleArtifacts = ['offscreen.js', 'offscreen.html'].filter((name) => existsSync(resolve(outDir, name)));

if (staleArtifacts.length > 0) {
  console.error(`[build-check] stale engine artifacts found in ${outDir}: ${staleArtifacts.join(', ')}`);
  console.error('[build-check] the stream engine must only exist as the WXT entrypoint stream-engine (main.ts + shared/streamEngine.ts + shared/hls.ts).');
  process.exit(1);
}

console.log('[build-check] ok: no stale offscreen engine artifacts in build output');
