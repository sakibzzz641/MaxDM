# MaxDM Browser Extension — Design Specification

**Version:** 2.0  
**Date:** 2026-11-30  
**Status:** Approved for Implementation

---

## 1. Intent & Why

Build a professional, cross-browser (Chrome + Firefox) media/file grabber extension inspired by IDM and 1DM. MaxDM operates in **two modes**:

- **Mode 1 — Automatic Quick-Sniffer (Popup):** Auto-detects media/files on the active tab with a live badge counter, category tabs, search, and per-item `[Download]`, `[Copy Link]`, `[External (IDM/1DM/curl/aria2)]`, plus an `[Advanced Grabber ↗]` button to launch Mode 2.
- **Mode 2 — Full-Page Advanced Site Grabber (1DM-style):** A dedicated tab/page with editable target URL bar, grabber recursion level (Depth 0 = current page, Depth 1–2 = crawl same-domain sub-links), granular file-type checkboxes, advanced filter modal (size/duration ranges, keywords, sorting), live selection counters, and bulk actions (ADD manual URLs, DOWNLOAD batch, GRAB crawl).

MaxDM detects downloadable resources (video, audio, documents, archives, HLS manifests, subtitles, programs, torrents) on any webpage via multi-layer sniffing, presents them in a polished UI with type badges, file sizes, and resolutions, and offers both direct browser downloads and external-downloader-ready links with full headers.

**Core philosophy:** Local-first, zero telemetry, extensible architecture for v2 HLS/DASH segment merging.

---

## 2. Goals, Non-Goals, Anti-Goals

### Goals (v1)
- ✅ Cross-browser: Chrome MV3 + Firefox MV3 (desktop + Android) from single codebase
- ✅ **Dual-mode architecture:** Mode 1 (Quick-Sniffer Popup) + Mode 2 (Advanced Site Grabber page)
- ✅ Multi-layer sniffing: PerformanceObserver + fetch/XHR intercept + DOM scan + MutationObserver
- ✅ File classification: Video/Subtitle/Audio/Image/Document/Compressed/Program/Torrent/Other with MIME + extension fallback
- ✅ **Mode 1 Popup:** Badge counter, category tabs, search, per-item Download / Copy Link / External, [Advanced Grabber ↗] button
- ✅ **Mode 2 Advanced Grabber:** Editable URL bar, recursion depth (0–2), granular file-type checkboxes, advanced filter modal (min/max size, min/max duration, keywords, sorting), full filename toggle, live counters (Total selected X/Y, Total size), SELECT ALL, ADD/ DOWNLOAD/ GRAB actions
- ✅ External downloader export: IDM (Windows), 1DM/1DM+ (Android intent), curl, aria2c with headers
- ✅ Deduplication: URL + normalized headers hash; size filter (default ≥100KB)
- ✅ Domain allow/block list, configurable min file size, dark/light theme
- ✅ 100% local-only, no network calls except user-initiated downloads

### Non-Goals (v1)
- ❌ Full HLS/DASH segment merging (detect `.m3u8`/`.mpd` links only)
- ❌ Encrypted stream decryption (Widevine, AES-128)
- ❌ Cloud sync, accounts, or telemetry
- ❌ Video preview/playback in popup
- ❌ Cross-domain crawling (Mode 2 stays same-domain only)
- ❌ JavaScript-rendered page crawling (Mode 2 uses static HTML fetch + link extraction)

### Anti-Goals (would make this a failure)
- 🚫 Slow popup (>200ms open) or janky scrolling
- 🚫 Misses obvious media files that IDM catches
- 🚫 Duplicate spam in list
- 🚫 Breaks on SPA navigation or lazy-loaded content
- 🚫 Requires excessive permissions (no `<all_urls>` if avoidable)
- 🚫 Mode 2 crawl consumes excessive memory/CPU or blocks UI
- 🚫 Mode 2 re-fetches already-crawled pages on retry

---

## 3. Constraints

| Constraint | Detail |
|------------|--------|
| **Manifest** | MV3 only (Chrome requirement); Firefox MV3 supported |
| **Framework** | WXT (single codebase, TypeScript, Vite, auto-manifest) |
| **Permissions** | Minimal: `downloads`, `activeTab`, `scripting`, `storage`, `alarms`, `offscreen`; host permissions requested at runtime. Mode 2 requires `host_permissions` for target domains or `<all_urls>` if user enables "Auto-scan all pages". |
| **Performance** | Content script < 50KB gzipped; background SW < 30KB; Mode 2 crawl max 100 pages, 5 concurrent fetches |
| **Privacy** | Zero external requests; all data in `chrome.storage.local` |
| **Browser Support** | Chrome 88+, Firefox 109+, Edge 88+, Safari 15.4+ (later) |

---

## 4. Approaches Considered

| Approach | Trade-offs | Decision |
|----------|------------|----------|
| **Raw WebExtension API** | Full control, but manual manifest per browser, no HMR, boilerplate | ❌ Rejected |
| **Plasmo** | React-first, opinionated, larger bundle, lock-in | ❌ Rejected |
| **WXT** | Framework-agnostic, tiny, HMR, cross-browser manifests, active maintenance | ✅ **Chosen** |
| **webRequest (blocking)** | Full header/body access; Chrome MV3 deprecated, Firefox only | ⚠️ Firefox-only fallback |
| **declarativeNetRequest (DNR)** | Chrome-native, performant; no response body/headers | ⚠️ Chrome filtering only |
| **Hybrid (Content Script + DNR/webRequest)** | Best of both: content script sees all resources via PerformanceObserver + DOM; background handles downloads + dedupe | ✅ **Chosen** |

---

## 5. Architecture

### 5.1 High-Level Component Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
|                              MAXDM EXTENSION                                  |
├─────────────────────────────────────────────────────────────────────────────┤
|                                                                              |
|  ┌──────────────┐    ┌──────────────────┐    ┌──────────────────────────┐  |
|  │ MODE 1 POPUP │◄───│  BACKGROUND SW   │◄───│  CONTENT SCRIPT (per    │  |
|  │ (Quick-Snif) │    │  (Service Worker)│    │   tab, all frames)       │  |
|  └──────┬───────┘    └────────┬─────────┘    └───────────┬──────────────┘  |
|         │                     │                          │                  |
|         │  BroadcastChannel   │  chrome.runtime.sendMsg  │                  |
|         │  "maxdm:ui"         │  "maxdm:bg"              │                  |
|         ▼                     ▼                          ▼                  |
|  ┌──────────────────────────────────────────────────────────────────────┐  |
|  │                     SHARED STATE (chrome.storage.local)               │  |
|  │  • detectedResources[]  • settings  • downloadQueue  • domainRules   │  |
|  │  • crawlQueue[]  • crawlResults[]  • crawlState                      │  |
|  └──────────────────────────────────────────────────────────────────────┘  |
|         │                     │                          │                  |
|         │                     │         ┌────────────────┴────────────┐    |
|         │                     │         ▼                             ▼    |
|         │                     │  ┌───────────┐                 ┌───────────┐ |
|         │                     │  │  OFFSCREEN │                 │  DNR /    │ |
|         │                     │  │  DOCUMENT  │                 │  webRequest│ |
|         │                     │  │ (large DL,  │                 │ (FF only) │ |
|         │                     │  │  HLS parse)│                 └───────────┘ |
|         │                     │  └───────────┘                       │       |
|         └─────────────────────┼──────────────────────────────────────┘       |
|                               │                                              |
|  ┌──────────────────────────────────────────────────────────────────────┐  |
|  │                    MODE 2 ADVANCED GRABBER PAGE                       │  |
|  │  ┌──────────────────────┐  ┌──────────────────────────────────────┐  │  |
|  │  │  CRAWL ENGINE        │  │  ADVANCED FILTER ENGINE              │  │  |
|  │  │  - URL queue (BFS)   │  │  - Size/Duration range filters       │  │  |
|  │  │  - Depth tracking    │  │  - Keyword include/exclude           │  │  |
|  │  │  - Same-domain check │  │  - Sorting (size, name, type, date)  │  │  |
|  │  │  - Visited set       │  │  - Live counters (selected/total)    │  │  |
|  │  │  - Concurrency limit │  │  - Select all / invert selection     │  │  |
|  │  └──────────────────────┘  └──────────────────────────────────────┘  │  |
|  │  ┌────────────────────────────────────────────────────────────────┐  │  |
|  │  │  GRABBER UI: URL bar, Depth selector, Type checkboxes,         │  │  |
|  │  │  Filter modal, Selection table, ADD/DOWNLOAD/GRAB buttons      │  │  |
|  │  └────────────────────────────────────────────────────────────────┘  │  |
|  └──────────────────────────────────────────────────────────────────────┘  |
|                               │                                              |
|                    ┌──────────┴──────────┐                                  |
|                    │   CLASSIFIER ENGINE  │                                  |
|                    │  (pure functions,    │                                  |
|                    │   testable, shared)  │                                  |
|                    └──────────────────────┘                                  |
└─────────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Data Flow: Resource Detection → Popup

```
Page Load / Navigation
        │
        ▼
┌───────────────────┐
│ Content Script    │──► PerformanceObserver (Resource Timing API)
│ Initialization    │       → entries: name, type, size, duration
└─────────┬─────────┘
          │
          ▼
┌───────────────────┐     ┌───────────────────┐
│ DOM Scan          │     │ fetch/XHR Intercept│
│ - video/audio     │     │ - wrap fetch()     │
│ - source[src]     │     │ - wrap XHR         │
│ - a[download]     │     │ - capture response │
│ - iframe          │     │   headers + URL    │
└─────────┬─────────┘     └─────────┬─────────┘
          │                         │
          ▼                         ▼
┌─────────────────────────────────────────────┐
│ MutationObserver (subtree, attributes)      │
│ → Re-scan on DOM changes (SPA, lazy-load)   │
└─────────┬───────────────────────────────────┘
          │
          ▼
┌───────────────────┐
│ Blob URL Tracker  │
│ - Proxy createObjectURL/revokeObjectURL    │
│ - Map blob: URL → original source           │
└─────────┬─────────┘
          │
          ▼
┌─────────────────────────────────────────────┐
│ Candidate Normalization & Classification    │
│ - MIME type → category                      │
│ - Extension fallback                        │
│ - Content-Disposition → filename            │
│ - Size filter (≥ minSize)                   │
│ - Dedupe: hash(URL + normalized headers)    │
└─────────┬─────────┘
          │
          ▼
┌───────────────────┐
│ BroadcastChannel  │
│ "maxdm:resources" │──► Background SW receives
└─────────┬─────────┘         │
          │                   ▼
          │          ┌───────────────────┐
          │          │ Background SW     │
          │          │ - Persist to      │
          │          │   storage.local   │
          │          │ - Update badge    │
          │          │ - HEAD requests   │
          │          │   for size (opt)  │
          └────────►│ - Notify popup    │
                     └───────────────────┘
```

### 5.3 Key Modules

| Module | Location | Responsibility |
|--------|----------|----------------|
| `classifier.ts` | `shared/` | Pure functions: `classifyResource()`, `extractFilename()`, `dedupeKey()`, `parseContentDisposition()` |
| `sniffer.ts` | `content/` | PerformanceObserver, fetch/XHR intercept, DOM scan, MutationObserver, Blob tracker |
| `background.ts` | `background/` | Storage persistence, badge mgmt, download queue, HEAD requests, DNR rules (Chrome), webRequest (FF) |
| `popup.tsx` | `popup/` | Mode 1 Preact UI: list, filters, search, actions, theme toggle, [Advanced Grabber ↗] button |
| `grabber.tsx` | `grabber/` | Mode 2 Advanced Grabber page: URL bar, depth, type checkboxes, filter modal, selection table, actions |
| `crawlEngine.ts` | `shared/` | BFS crawl: URL queue, depth tracking, same-domain check, visited set, concurrency limit, static HTML fetch + link extraction |
| `filterEngine.ts` | `shared/` | Size/duration range filters, keyword include/exclude, sorting, live counters, select all/invert |
| `downloader.ts` | `shared/` | `downloadNow()`, `copyLink()`, `exportExternal()` (curl/aria2c/IDM/1DM), batch download |
| `storage.ts` | `shared/` | Typed wrappers for `chrome.storage.local` + BroadcastChannel sync |
| `settings.ts` | `options/` | Domain allow/block, minSize, theme, external downloader prefs, crawl defaults |

---

## 6. Detection Strategy Detail

### 6.1 PerformanceObserver (Primary Signal)

```typescript
// Content script
const observer = new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    if (entry.entryType === 'resource') {
      const res = entry as PerformanceResourceTiming;
      // res.name = URL, res.transferSize, res.encodedBodySize
      // res.initiatorType: "img", "script", "link", "fetch", "xmlhttprequest", "video", "audio", "other"
      candidates.push(normalizeResource(res));
    }
  }
});
observer.observe({ type: 'resource', buffered: true });
```

**Catches:** All network resources loaded by browser (including `<video src>`, `<source>`, CSS fonts, XHR, fetch).  
**Misses:** Response headers, `Content-Disposition`, auth cookies.

### 6.2 fetch/XHR Intercept (Headers + API Responses)

```typescript
// Wrap before page scripts run (document_start)
const origFetch = window.fetch;
window.fetch = async (input, init) => {
  const response = await origFetch(input, init);
  const cloned = response.clone();
  // Capture: URL, headers (via response.headers), Content-Type
  candidates.push({ url: response.url, headers: [...cloned.headers], ... });
  return response;
};
```

**Catches:** API calls, GraphQL, dynamic media manifests, authenticated requests.  
**Misses:** Direct `<video src="...">` loads (not fetch).

### 6.3 DOM Scanner (Media Elements + Links)

```typescript
function scanDOM(): ResourceCandidate[] {
  const candidates: ResourceCandidate[] = [];
  // Video/Audio elements
  document.querySelectorAll('video, audio').forEach(el => {
    el.querySelectorAll('source').forEach(s => candidates.push({ url: s.src, type: 'video' }));
    if (el.src) candidates.push({ url: el.src, type: el.tagName.toLowerCase() });
  });
  // Download links
  document.querySelectorAll('a[download], a[href$=".mp4"], a[href$=".mkv"]...').forEach(a => {
    candidates.push({ url: a.href, filename: a.getAttribute('download') || undefined });
  });
  // Iframes (embedded players)
  document.querySelectorAll('iframe[src]').forEach(f => candidates.push({ url: f.src, type: 'iframe' }));
  return candidates;
}
```

### 6.4 MutationObserver (Dynamic Content)

```typescript
const mutObserver = new MutationObserver((mutations) => {
  let shouldRescan = false;
  for (const m of mutations) {
    if (m.type === 'childList' && m.addedNodes.length) shouldRescan = true;
    if (m.type === 'attributes' && ['src', 'href', 'data-src'].includes(m.attributeName)) shouldRescan = true;
  }
  if (shouldRescan) debouncedScanDOM();
});
mutObserver.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'href', 'data-src'] });
```

### 6.5 Blob URL Tracker

```typescript
const blobMap = new Map<string, string>(); // blob:url → original
const origCreateObjectURL = URL.createObjectURL;
URL.createObjectURL = (obj) => {
  const blobUrl = origCreateObjectURL(obj);
  if (obj instanceof MediaSource || obj instanceof Blob) {
    // Try to find source via PerformanceObserver entry matching blob size
    blobMap.set(blobUrl, findOriginalSource(obj));
  }
  return blobUrl;
};
```

### 6.6 Firefox: webRequest (Supplementary)

```typescript
// background.ts (Firefox only)
browser.webRequest.onHeadersReceived.addListener(
  (details) => {
    const headers = details.responseHeaders?.reduce((acc, h) => { acc[h.name.toLowerCase()] = h.value; return acc; }, {});
    if (isMediaType(headers['content-type'])) {
      candidates.push({ url: details.url, headers, tabId: details.tabId });
    }
  },
  { urls: ['<all_urls>'], types: ['main_frame', 'sub_frame', 'xmlhttprequest', 'other'] },
  ['responseHeaders', 'extraHeaders']
);
```

### 6.7 Chrome: DNR (Request Filtering Only)

```json
// wxt.config.ts → manifest.dynamicRules
{
  "id": 1,
  "priority": 1,
  "action": { "type": "allow" },
  "condition": {
    "resourceTypes": ["media", "other"],
    "urlFilter": "||*.mp4|*.mkv|*.webm|*.mp3|*.m3u8|*.mpd|*.pdf|*.zip|*.rar|*.7z"
  }
}
```
Used only to reduce noise; primary detection remains content script.

---

## 7. Classification & Deduplication

### 7.1 MIME → Category Mapping

| Category | MIME Types | Extensions |
|----------|------------|------------|
| **Video** | `video/mp4`, `video/webm`, `video/x-matroska`, `video/quicktime`, `video/x-msvideo`, `application/vnd.apple.mpegurl` (m3u8), `application/dash+xml` (mpd) | `.mp4`, `.mkv`, `.webm`, `.mov`, `.avi`, `.ts`, `.m3u8`, `.mpd` |
| **Audio** | `audio/mpeg`, `audio/mp4`, `audio/webm`, `audio/ogg`, `audio/wav`, `audio/flac`, `audio/aac` | `.mp3`, `.m4a`, `.webm`, `.ogg`, `.wav`, `.flac`, `.aac` |
| **Document** | `application/pdf`, `application/msword`, `application/vnd.openxmlformats-officedocument.*`, `text/plain` | `.pdf`, `.doc`, `.docx`, `.txt`, `.rtf` |
| **Archive** | `application/zip`, `application/x-rar-compressed`, `application/x-7z-compressed`, `application/gzip`, `application/x-tar` | `.zip`, `.rar`, `.7z`, `.gz`, `.tar`, `.tgz` |
| **Image** | `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `image/svg+xml`, `image/avif` | `.jpg`, `.png`, `.gif`, `.webp`, `.svg`, `.avif` |
| **Other** | Everything else | — |

### 7.2 Filename Extraction Priority

1. `Content-Disposition: attachment; filename="..."` (RFC 5987 encoded)
2. `Content-Disposition: inline; filename="..."`
3. URL pathname (last segment, decoded)
4. `<a download="...">` attribute
5. `<video>/<audio>` title or aria-label
6. Fallback: `resource-{hash}.{ext}`

### 7.3 Deduplication Key

```typescript
function dedupeKey(candidate: ResourceCandidate): string {
  const url = new URL(candidate.url);
  // Strip tracking params
  const trackingParams = ['utm_', 'fbclid', 'gclid', 'ref', 'source', 'medium', 'campaign'];
  trackingParams.forEach(p => url.searchParams.delete(p));
  // Normalize headers for key (only relevant ones)
  const headerHash = candidate.headers
    ? Object.entries(candidate.headers)
        .filter(([k]) => ['content-type', 'content-length', 'content-disposition'].includes(k.toLowerCase()))
        .sort()
        .map(([k, v]) => `${k}:${v}`)
        .join('|')
    : '';
  return `${url.origin}${url.pathname}?${url.searchParams}|${headerHash}`;
}
```

---

## 8. UI/UX Specification

### 8.1 Mode 1 — Quick-Sniffer Popup Layout (380px width, max 600px height)

```
┌────────────────────────────────────────────────────────────┐
│ MaxDM                          [🌙/☀️] [⚙] [✕]              │
├────────────────────────────────────────────────────────────┤
│ 🔍 Search resources...                    [▼ All ▼]        │
├────────────────────────────────────────────────────────────┤
│  🎬 Video (2)   🎵 Audio (1)   📄 Docs (1)   📦 Archives  │
├────────────────────────────────────────────────────────────┤
│ ┌────────────────────────────────────────────────────────┐ │
│ │ ▼ video-1080p.mp4                    🎬 45.2 MB 1080p  │ │
│ │    https://cdn.example.com/video-1080p.mp4              │ │
│ │    [⬇ Download] [📋 Copy] [📤 External ▼]              │ │
│ ├────────────────────────────────────────────────────────┤ │
│ │ ▼ audio-track.mp3                      🎵  3.4 MB      │ │
│ │    https://cdn.example.com/audio-track.mp3              │ │
│ │    [⬇ Download] [📋 Copy] [📤 External ▼]              │ │
│ └────────────────────────────────────────────────────────┘ │
├────────────────────────────────────────────────────────────┤
│ [⬇ Download All Visible] [🗑 Clear List] [📋 Copy All]     │
└────────────────────────────────────────────────────────────┘
```

### 8.2 Item States

| State | Visual |
|-------|--------|
| **Detected** | Default, click to expand |
| **HEAD pending** | Spinner next to size |
| **Size known** | Size + resolution badge |
| **Downloading** | Progress bar (0-100%), cancel button |
| **Completed** | Green check, "Open folder" |
| **Failed** | Red alert, retry button |
| **Duplicate** | Hidden (count in parent) |

### 8.3 External Downloader Menu

```
[📤 External ▼]
├── 📋 Copy Direct URL
├── 📋 Copy cURL Command
├── 📋 Copy aria2c Command
├── 🪟 Send to IDM (Windows)
├── 📱 Send to 1DM/1DM+ (Android)
└── ⚙️ Configure External Tools
```

**cURL Export Example:**
```bash
curl -L -O -J \
  -H "Referer: https://example.com/page" \
  -H "User-Agent: Mozilla/5.0 ..." \
  -H "Cookie: session=abc123" \
  "https://cdn.example.com/video-1080p.mp4"
```

### 8.4 Mode 2 — Advanced Site Grabber Page Layout (Full tab, responsive)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ MaxDM Advanced Grabber                                    [🌙/☀️] [⚙] [✕]     │
├──────────────────────────────────────────────────────────────────────────────┤
│  Target URL: [https://example.com/page__________________________] [GRAB ▼]  │
│  Recursion: [Depth 0 ▼]  [☐ Follow redirects]  [☐ Include subdomains]       │
├──────────────────────────────────────────────────────────────────────────────┤
│  File Types:  [☑] Video  [☑] Subtitle  [☑] Audio  [☑] Image  [☑] Document  │
│               [☑] Compressed  [☐] Program  [☐] Torrent  [☐] All  [☐] Custom │
│               Custom: [.srt,.vtt,.ass______________________________________] │
│  [Advanced Filters ▼]  [Show full filename ▼]  [Sort: Size ▼]               │
├──────────────────────────────────────────────────────────────────────────────┤
│  ▼ Advanced Filters Modal                                                    │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ Size:   Min [____] KB  Max [____] MB    Duration: Min [__]s Max [__]m │  │
│  │ Keywords: Include [video,1080p___]  Exclude [ad,tracker,banner______]  │  │
│  │ Sort by: [Size desc ▼]   [☐ Group by type]                             │  │
│  │ [Apply]  [Reset]  [Close]                                              │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
├──────────────────────────────────────────────────────────────────────────────┤
│  [☑] SELECT ALL    Total selected: 12 / 47    Total size (Approx): 342.5 MB  │
├──────────────────────────────────────────────────────────────────────────────┤
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │☑ video-1080p.mp4      🎬 125.4 MB  00:12:34  https://cdn.../video.mp4   │ │
│ │☑ audio-track.mp3      🎵  12.3 MB  00:04:20  https://cdn.../audio.mp3   │ │
│ │☐ subtitle-en.vtt      📝   0.1 MB  —        https://cdn.../sub.vtt      │ │
│ │☑ document.pdf         📄   2.1 MB  —        https://cdn.../doc.pdf      │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────────────────┤
│ [ADD URLs]    [DOWNLOAD ▼]    [GRAB]    [Clear]    [Export Links ▼]         │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Mode 2 Action Buttons:**
- **ADD URLs** — Opens modal for pasting manual/bulk URLs (one per line)
- **DOWNLOAD** — Batch download selected via browser API or export to IDM/1DM/aria2c
- **GRAB** — Start/re-run crawl from Target URL with current depth and filters
- **CLEAR** — Reset selection, keep crawl results
- **EXPORT LINKS** — Copy selected as JSON/CSV/URL list with headers

### 8.5 Settings Page (Options)

Tabs: General | Filters | External Tools | About

**General:** Theme (System/Light/Dark), Min file size (default 100KB), Badge enabled, Auto-scan on navigation  
**Filters:** Domain allowlist, Domain blocklist, Category toggles (Video/Audio/Doc/Archive/Img)  
**External Tools:** IDM path, 1DM scheme, Default export format, Custom headers template

---

## 9. Background Service Worker Responsibilities

| Task | Implementation |
|------|----------------|
| **Badge Counter** | `chrome.action.setBadgeText({ text: count > 99 ? '99+' : count.toString() })` |
| **Storage Persistence** | `chrome.storage.local.set({ resources: [...] })` per tab |
| **HEAD Requests** | Batch HEAD for unknown sizes (concurrency: 3); cache results 24h |
| **Download Queue** | `chrome.downloads.download({ url, filename, headers, conflictAction: 'uniquify' })` |
| **Progress Tracking** | `chrome.downloads.onChanged.addListener(updatePopup)` |
| **DNR Rules (Chrome)** | Update dynamic rules on settings change |
| **webRequest (Firefox)** | Register listener on install; capture headers |
| **Offscreen Document** | For large downloads (>2GB) + future HLS merging |
| **Keep-Alive** | `chrome.alarms.create('keepalive', { periodInMinutes: 1 })` |

---

## 10. Permissions Matrix

| Permission | Chrome | Firefox | Justification |
|------------|--------|---------|---------------|
| `downloads` | ✅ | ✅ | Core feature |
| `activeTab` | ✅ | ✅ | Scan current tab on click |
| `scripting` | ✅ | ✅ | Inject content script dynamically |
| `storage` | ✅ | ✅ | Settings + resource cache |
| `alarms` | ✅ | ✅ | SW keep-alive + crawl scheduling |
| `offscreen` | ✅ | ❌ (later) | Large downloads, HLS v2 |
| `webRequest` | ❌ | ✅ | Firefox header capture |
| `webRequestBlocking` | ❌ | ✅ | Firefox header capture |
| `declarativeNetRequest` | ✅ | ✅ | Chrome request filtering |
| `host_permissions` | Runtime | Runtime | Mode 1: per domain on first scan. Mode 2: `<all_urls>` when user enables "Auto-scan all pages" or enters arbitrary target URL. |

**Mode 1 Host Permissions:** Request `*://*/*` only when user clicks "Scan This Page" or enable "Auto-scan". Default: none.
**Mode 2 Host Permissions:** Request `<all_urls>` when user first opens Advanced Grabber and enters a URL outside current tab, or enable "Allow any URL". Can be narrowed to specific domains via allowlist.

---

## 11. Edge Case Handling (v1 Scope)

| Edge Case | v1 Handling |
|-----------|-------------|
| **CORS / No HEAD access** | Try `fetch(url, { method: 'HEAD', mode: 'no-cors' })`; if opaque, show "Unknown size" |
| **Expiring tokens** | Warn in UI: "Link may expire soon — download now"; export headers for external tools |
| **Blob URLs** | Track via `URL.createObjectURL` proxy; resolve to original via PerformanceObserver |
| **SW Sleep** | `alarms` keep-alive + persist queue to storage; restore on SW wake |
| **HLS/DASH** | Detect `.m3u8`/`.mpd` links; classify as Video; show "Manifest link — HLS/DASH (v2 will merge)" |
| **SPA Navigation** | `MutationObserver` + `PerformanceObserver.buffered` + `history.pushState` wrap |
| **Large Files (>2GB)** | Use offscreen document + File System Access API (v1: warn, use browser download) |
| **Auth Required** | Capture `Cookie` + `Referer` in fetch intercept; include in external export |
| **Redirects** | Follow via `fetch` intercept; final URL used for download |
| **Mode 2 Crawl loops** | Visited set by normalized URL; max 100 pages; depth limit enforced |
| **Mode 2 Memory** | Stream HTML parsing (no full DOM); discard page content after link extraction |
| **Mode 2 Slow pages** | 10s fetch timeout; skip on error; show in results as "Failed to fetch" |
| **Mode 2 Auth pages** | Cannot crawl pages requiring login; show warning, allow manual URL add |
| **Mode 2 Same-domain** | Strict hostname match (no subdomain unless "Include subdomains" checked) |

---

## 12. File Structure (WXT)

```
maxdm/
├── .wxt/                    # WXT config
├── docs/
│   └── superpowers/specs/
│       └── 2026-11-30-maxdm-browser-extension-design.md
├── entrypoints/
│   ├── background.ts        # Service Worker
│   ├── content.ts           # Content script (document_start)
│   ├── popup/
│   │   ├── index.html
│   │   ├── main.tsx         # Preact app (Mode 1)
│   │   ├── components/
│   │   │   ├── ResourceList.tsx
│   │   │   ├── ResourceItem.tsx
│   │   │   ├── FilterBar.tsx
│   │   │   ├── SearchInput.tsx
│   │   │   ├── ExternalMenu.tsx
│   │   │   └── Badge.tsx
│   │   ├── hooks/
│   │   │   ├── useResources.ts
│   │   │   ├── useSettings.ts
│   │   │   └── useTheme.ts
│   │   └── styles.css
│   ├── grabber/             # Mode 2 Advanced Grabber
│   │   ├── index.html
│   │   ├── main.tsx
│   │   ├── components/
│   │   │   ├── TargetUrlBar.tsx
│   │   │   ├── DepthSelector.tsx
│   │   │   ├── FileTypeCheckboxes.tsx
│   │   │   ├── AdvancedFilterModal.tsx
│   │   │   ├── ResultsTable.tsx
│   │   │   ├── SelectionToolbar.tsx
│   │   │   └── ActionButtons.tsx
│   │   ├── hooks/
│   │   │   ├── useCrawlState.ts
│   │   │   ├── useFilterEngine.ts
│   │   │   └── useSelection.ts
│   │   └── styles.css
│   └── options/
│       ├── index.html
│       ├── main.tsx
│       └── components/
├── shared/
│   ├── classifier.ts        # Pure classification logic
│   ├── crawlEngine.ts       # BFS crawl: queue, depth, same-domain, visited, concurrency
│   ├── filterEngine.ts      # Size/duration/keyword filters, sorting, live counters
│   ├── downloader.ts        # Download + export functions
│   ├── storage.ts           # Typed storage + BroadcastChannel
│   ├── types.ts             # Shared TypeScript interfaces
│   ├── utils.ts             # Helpers (dedupe, filename, headers)
│   └── constants.ts         # MIME maps, categories, defaults
├── public/
│   ├── icon-16.png
│   ├── icon-32.png
│   ├── icon-48.png
│   ├── icon-128.png
│   └── _locales/
│       └── en/messages.json
├── wxt.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

---

## 13. Testing Strategy

| Layer | Tool | Coverage |
|-------|------|----------|
| **Unit** | Vitest | `classifier.ts`, `downloader.ts`, `utils.ts` (100% pure functions) |
| **Integration** | Playwright + WXT | Content script injection, background communication, popup open |
| **E2E** | Playwright | Real sites: YouTube (m3u8 detect), Vimeo, generic MP4/PDF/ZIP |
| **Manual** | Checklist | Chrome + Firefox, light/dark, Android Firefox, offline |

---

## 14. Milestones & Delivery

| Milestone | Deliverable |
|-----------|-------------|
| **M1: Foundation** | WXT scaffold, TypeScript config, shared types, storage layer, build scripts |
| **M2: Core Detection** | Content script: PerformanceObserver, fetch/XHR intercept, DOM scan, MutationObserver, Blob tracker |
| **M3: Classification** | Classifier engine, dedupe, MIME/ext mapping, filename extraction, size filter |
| **M4: Background** | SW: storage persistence, badge, HEAD requests, download queue, DNR (Chrome), webRequest (FF) |
| **M5: Popup UI** | Preact app: list, filters, search, item actions, progress, theme |
| **M6: External Export** | cURL, aria2c, IDM, 1DM link generation with headers |
| **M7: Settings** | Options page: domain rules, min size, theme, external tools |
| **M8: Polish** | Icons, i18n, error states, empty states, animations, performance |
| **M9: Release** | Chrome Web Store + Firefox Add-ons packaging, changelog |

---

## 15. What's Left to Builder

- Exact Preact component composition (hooks vs signals)
- UnoCSS vs Tailwind (both work; UnoCSS lighter)
- Specific icon set (Lucide vs Tabler)
- Playwright test fixtures for real sites
- Store listing assets (screenshots, descriptions)

---

**Approval:** This design is approved for implementation. Proceed to `/superpowers:write-plan`.