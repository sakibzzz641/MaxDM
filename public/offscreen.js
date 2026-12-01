let ticks = 0;
setInterval(() => {
  ticks++;
  try { chrome.runtime.sendMessage({ type: 'OFFSCREEN_TICK', ticks }); } catch (e) {}
}, 1000);

function parseSegments(text, baseUrl) {
  const lines = text.split(/\r?\n/);
  const segs = [];
  let pendingDuration = 0;
  let map = null;
  let key = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith('#EXT-X-MAP:')) {
      const m = line.match(/URI="([^"]+)"/);
      if (m) map = { uri: new URL(m[1], baseUrl).href };
    } else if (line.startsWith('#EXT-X-KEY:')) {
      const m = line.match(/METHOD=([^,]+)/);
      const u = line.match(/URI="([^"]+)"/);
      key = { method: m ? m[1] : 'NONE', uri: u ? new URL(u[1], baseUrl).href : null };
    } else if (line.startsWith('#EXTINF:')) {
      pendingDuration = parseFloat(line.slice(8).split(',')[0]);
    } else if (line.startsWith('#EXT-X-BYTERANGE:')) {
      // attach to next segment
    } else if (!line.startsWith('#')) {
      const url = new URL(line, baseUrl).href;
      segs.push({ url, duration: pendingDuration, map, key });
      pendingDuration = 0;
    }
  }
  return segs;
}

async function fetchWithRetry(url, opts, tries = 3) {
  for (let i = 0; i < tries; i++) {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(url, { ...opts, signal: controller.signal });
      clearTimeout(t);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res;
    } catch (e) {
      clearTimeout(t);
      if (i === tries - 1) throw e;
      await new Promise(r => setTimeout(r, 500 * (i + 1)));
    }
  }
}

async function runJob(msg) {
  const { streamId, playlistUrl, referer } = msg;
  const headers = referer ? { Referer: referer } : {};
  // fetch playlist
  let res = await fetchWithRetry(playlistUrl, { headers });
  let text = await res.text();
  // if master, pick first variant (or by variantId)
  if (text.includes('#EXT-X-STREAM-INF')) {
    const variants = [];
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('#EXT-X-STREAM-INF')) {
        let j = i + 1;
        while (j < lines.length && (lines[j].trim() === '' || lines[j].trim().startsWith('#'))) j++;
        if (j < lines.length) variants.push(new URL(lines[j].trim(), playlistUrl).href);
      }
    }
    const vi = msg.variantId || 0;
    const vurl = variants[vi] || variants[0];
    res = await fetchWithRetry(vurl, { headers });
    text = await res.text();
    playlistUrl = vurl;
  }
  const segments = parseSegments(text, playlistUrl);
  const total = segments.length;
  const root = await navigator.storage.getDirectory();
  const fileName = 'stream_' + Date.now() + '.ts';
  const fileHandle = await root.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  const results = new Array(total);
  let idx = 0;
  let segmentsDone = 0;
  let bytesDone = 0;
  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= segments.length) return;
      const seg = segments[i];
      const r = await fetchWithRetry(seg.url, { headers });
      const buf = await r.arrayBuffer();
      results[i] = buf;
      segmentsDone++;
      bytesDone += buf.byteLength;
      chrome.runtime.sendMessage({ type: 'JOB_PROGRESS', streamId, segmentsDone, segmentsTotal: total, bytesDone }).catch(() => {});
    }
  }
  const workers = [];
  for (let w = 0; w < 4; w++) workers.push(worker());
  await Promise.all(workers);
  for (let i = 0; i < results.length; i++) {
    if (segments[i].map) {
      // write init segment first if not already
    }
    await writable.write(results[i]);
  }
  await writable.close();
  const file = await fileHandle.getFile();
  const url = URL.createObjectURL(file);
  chrome.downloads.download({ url, filename: 'stream.ts', saveAs: false }, (id) => {
    setTimeout(() => { URL.revokeObjectURL(url); root.removeEntry(fileName).catch(() => {}); }, 10000);
  });
  chrome.runtime.sendMessage({ type: 'JOB_COMPLETE', streamId }).catch(() => {});
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'START_STREAM_DOWNLOAD') {
    runJob(msg).catch((e) => {
      chrome.runtime.sendMessage({ type: 'JOB_FAILED', streamId: msg.streamId, error: String(e) }).catch(() => {});
    });
    return false;
  }
  return false;
});
