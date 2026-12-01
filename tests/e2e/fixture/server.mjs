import { createServer } from 'node:http';
import { createCipheriv } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const html = (body) => `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>MaxDM E2E Fixture</title></head>
<body>${body}</body>
</html>`;

const send = (response, statusCode, body, contentType = 'text/html; charset=utf-8') => {
  response.writeHead(statusCode, { 'content-type': contentType });
  response.end(body);
};

export function createFixtureServer() {
  return createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? '127.0.0.1'}`);

    if (url.pathname === '/direct') {
      return send(response, 200, html('<a href="/files/sample.mp4">Sample video</a><a href="/files/guide.pdf">Guide</a><a href="/files/archive.zip">Archive</a>'));
    }

    if (url.pathname === '/dynamic') {
      return send(response, 200, html(`<div id="links"></div><script>
        const link = document.createElement('a');
        link.href = '/files/movie';
        link.textContent = 'movie.mkv';
        document.querySelector('#links').append(link);
      </script>`));
    }

    if (url.pathname === '/manifest') {
      return send(response, 200, html(`<script>
        const request = new XMLHttpRequest();
        request.open('GET', '/media/index.m3u8?token=1');
        request.send();
      </script>`));
    }

    if (url.pathname === '/media/index.m3u8') {
      return send(response, 200, '#EXTM3U\n#EXT-X-VERSION:3\n#EXTINF:10,\nsegment.ts\n#EXT-X-ENDLIST\n', 'image/png');
    }

    if (url.pathname === '/api/fs/list') {
      if (request.method !== 'POST') {
        return send(response, 405, JSON.stringify({ error: 'POST required' }), 'application/json; charset=utf-8');
      }
      let body = '';
      for await (const chunk of request) body += chunk;
      try {
        JSON.parse(body);
      } catch {
        return send(response, 400, JSON.stringify({ error: 'Invalid JSON' }), 'application/json; charset=utf-8');
      }
      const req = JSON.parse(body || '{}');
      const dir = typeof req.path === 'string' ? req.path : '/';
      if (dir === '/Movies') {
        return send(response, 200, JSON.stringify({
          data: {
            content: [
              { name: 'video.mkv', size: 2048, is_dir: false },
              { name: 'notes.pdf', size: 512, is_dir: false },
            ],
          },
        }), 'application/json; charset=utf-8');
      }
      return send(response, 200, JSON.stringify({
        data: {
          content: [
            { name: 'video.mkv', size: 2048, is_dir: false },
            { name: 'Documents', size: 0, is_dir: true },
          ],
        },
      }), 'application/json; charset=utf-8');
    }

    if (url.pathname.startsWith('/d/')) {
      return send(response, 200, 'fixture video bytes', 'application/octet-stream');
    }

    if (url.pathname === '/autoindex/' || url.pathname === '/autoindex') {
      return send(response, 200, html('<h1>Index of /autoindex/</h1><a href="report.pdf">report.pdf</a><a href="nested/">nested/</a>'));
    }

    if (url.pathname === '/autoindex/nested/' || url.pathname === '/autoindex/nested') {
      return send(response, 200, html('<h1>Index of /autoindex/nested/</h1><a href="detail.zip">detail.zip</a>'));
    }

    if (url.pathname === '/referer-required') {
      const expectedReferer = `http://${request.headers.host}/allowed-page`;
      if (request.headers.referer !== expectedReferer) {
        return send(response, 403, 'Referer required', 'text/plain; charset=utf-8');
      }
      return send(response, 200, 'referer-authorized fixture bytes', 'application/octet-stream');
    }

    if (url.pathname === '/click-download') {
      return send(response, 200, html('<a href="/dl?cd=attachment">Download A</a><br><a href="/dl">Download B</a>'));
    }

    if (url.pathname === '/allowed-page') {
      return send(response, 200, html('<a href="/referer-required" download>Protected download</a>'));
    }

    if (url.pathname === '/alist') {
      return send(response, 200, html(`<script>
        // Simulate Alist page that fetches files from API
        fetch('/api/fs/list', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: '/', page: 1, per_page: 20 })
        }).then(r => r.json()).then(data => {
          if (data.data?.content) {
            const container = document.createElement('div');
            data.data.content.forEach(file => {
              if (!file.is_dir) {
                const link = document.createElement('a');
                link.href = '/d/' + file.name;
                link.textContent = file.name;
                container.appendChild(link);
                container.appendChild(document.createElement('br'));
              }
            });
            document.body.appendChild(container);
          }
        });
      </script>`));
    }

    if (url.pathname === '/alist-spa') {
      return send(response, 200, html(`<div id="app"></div><script>
        fetch('/api/fs/list', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: '/Movies', page: 1, per_page: 20 })
        }).then(r => r.json()).then(data => {
          const app = document.getElementById('app');
          const table = document.createElement('table');
          (data.data?.content || []).forEach(file => {
            if (file.is_dir) return;
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.textContent = file.name;
            tr.appendChild(td);
            tr.addEventListener('click', () => { window.__lastClick = file.name; });
            table.appendChild(tr);
          });
          app.appendChild(table);
        });
      </script>`));
    }

    if (url.pathname === '/noisy') {
      const links = Array.from({ length: 60 }, (_, i) => `<a href="/drama-list/${i}">Drama ${i}</a>`).join('');
      return send(response, 200, html(`
        <link rel="icon" href="/favicon.ico">
        <style>body { background-image: url('/bg.png'); }</style>
        ${links}
        <a href="/files/movie.mp4">Movie</a>
        <a href="/files/guide.pdf">Guide</a>
        <a href="/files/archive.zip">Archive</a>
        <script>
          const r = new XMLHttpRequest();
          r.open('GET', '/media/playlist.m3u8?token=1');
          r.send();
        </script>
      `));
    }

    if (url.pathname === '/media/playlist.m3u8') {
      return send(response, 200, '#EXTM3U\n#EXT-X-VERSION:3\n#EXTINF:10,\nseg.ts\n#EXT-X-ENDLIST\n', 'image/jpeg');
    }

    if (url.pathname === '/stream') {
      return send(response, 200, html(`<script>
        const r = new XMLHttpRequest();
        r.open('GET', '/stream/master.m3u8');
        r.send();
      </script>`));
    }

    if (url.pathname === '/stream/master.m3u8') {
      const host = request.headers.host;
      const base = `http://${host}`;
      const master = `#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,NAME="360p"
${base}/stream/v1.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=1600000,RESOLUTION=1280x720,NAME="720p"
${base}/stream/v2.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=3200000,RESOLUTION=1920x1080,NAME="1080p"
${base}/stream/v3.m3u8
`;
      return send(response, 200, master, 'image/jpeg');
    }

    if (url.pathname === '/stream/v1.m3u8' || url.pathname === '/stream/v2.m3u8' || url.pathname === '/stream/v3.m3u8') {
      const host = request.headers.host;
      const base = `http://${host}`;
      const segs = Array.from({ length: 5 }, (_, i) => `#EXTINF:4.0,\n${base}/stream/seg.ts?n=${i}\n`).join('');
      const pl = `#EXTM3U
#EXT-X-TARGETDURATION:4
#EXT-X-MEDIA-SEQUENCE:0
${segs}#EXT-X-ENDLIST
`;
      return send(response, 200, pl, 'image/jpeg');
    }

    if (url.pathname === '/stream/seg.ts') {
      const n = Number(url.searchParams.get('n') || '0');
      const buf = Buffer.alloc(188 * 4);
      for (let i = 0; i < 4; i++) {
        buf[i * 188] = 0x47;
        for (let j = 1; j < 188; j++) buf[i * 188 + j] = (n * 7 + i * 13 + j) & 0xff;
      }
      response.writeHead(200, { 'content-type': 'video/mp2t', 'content-length': buf.length });
      return response.end(buf);
    }

    if (url.pathname === '/stream/enc.m3u8') {
      const host = request.headers.host;
      const base = `http://${host}`;
      const pl = `#EXTM3U
#EXT-X-TARGETDURATION:4
#EXT-X-KEY:METHOD=AES-128,URI="${base}/stream/key.bin",IV=0x00000000000000000000000000000001
#EXTINF:4.0,
${base}/stream/encseg.ts
#EXT-X-ENDLIST
`;
      return send(response, 200, pl, 'image/jpeg');
    }

    if (url.pathname === '/stream/key.bin') {
      return send(response, 200, Buffer.from('0123456789abcdef0123456789abcdef', 'hex'), 'application/octet-stream');
    }

    if (url.pathname === '/stream/encseg.ts') {
      const n = Number(url.searchParams.get('n') || '0');
      const plain = Buffer.alloc(188 * 4);
      for (let i = 0; i < 4; i++) {
        plain[i * 188] = 0x47;
        for (let j = 1; j < 188; j++) plain[i * 188 + j] = (n * 7 + i * 13 + j) & 0xff;
      }
      const key = Buffer.from('0123456789abcdef0123456789abcdef', 'hex');
      const iv = Buffer.from('00000000000000000000000000000001', 'hex');
      const cipher = createCipheriv('aes-128-cbc', key, iv);
      const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
      response.writeHead(200, { 'content-type': 'video/mp2t', 'content-length': enc.length });
      return response.end(enc);
    }

    if (url.pathname === '/stream/fail.m3u8') {
      const host = request.headers.host;
      const base = `http://${host}`;
      const pl = `#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:4.0,\n${base}/stream/seg403.ts\n#EXT-X-ENDLIST\n`;
      return send(response, 200, pl, 'image/jpeg');
    }

    if (url.pathname === '/stream/seg403.ts') {
      return send(response, 403, 'Forbidden', 'text/plain; charset=utf-8');
    }

    if (url.pathname === '/dl') {
      const cd = url.searchParams.get('cd');
      if (cd === 'attachment') {
        response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="download.bin"' });
        return response.end('downloaded bytes');
      }
      // octet-stream without disposition
      response.writeHead(200, { 'content-type': 'application/octet-stream' });
      return response.end('downloaded bytes');
    }

    if (url.pathname.startsWith('/files/')) {
      return send(response, 200, `fixture file: ${url.pathname.slice('/files/'.length)}`, 'application/octet-stream');
    }

    return send(response, 404, 'Not found', 'text/plain; charset=utf-8');
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number.parseInt(process.env.PORT ?? '4173', 10);
  const host = process.env.HOST ?? '127.0.0.1';
  const server = createFixtureServer();
  server.listen(port, host, () => {
    const address = server.address();
    console.log(`MaxDM E2E fixture server listening at http://${host}:${address.port}`);
  });
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
