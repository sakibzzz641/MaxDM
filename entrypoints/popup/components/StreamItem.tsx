import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import type { Resource } from '../../../shared/types';
import { browser } from 'wxt/browser';

interface Props {
  resource: any;
}

export function StreamItem({ resource }: Props) {
  const variants = (resource.variants || []) as Array<{ resolution?: string; bandwidth: number; estimatedSize?: number; playlistUrl: string }>;
  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [segments, setSegments] = useState({ done: 0, total: 0 });
  const isLive = !resource.endList && (resource.duration == null || resource.duration === 0) && !resource.variants?.length ? false : (resource.isLive ?? false);
  // Live detection: no ENDLIST. We store isLive on resource if present; fallback false.
  const live = resource.isLive === true;
  const protectedStream = resource.protected === true;

  useEffect(() => {
    const listener = (msg: any) => {
      if (msg?.type === 'JOB_PROGRESS' && msg.streamId === resource.id) {
        setSegments({ done: msg.segmentsDone, total: msg.segmentsTotal });
        setProgress(msg.segmentsTotal ? Math.round((msg.segmentsDone / msg.segmentsTotal) * 100) : 0);
      }
      if (msg?.type === 'JOB_COMPLETE' && msg.streamId === resource.id) {
        setStatus('Saved');
        setProgress(100);
      }
      if (msg?.type === 'JOB_FAILED' && msg.streamId === resource.id) {
        setStatus('Failed: ' + (msg.error || 'unknown'));
      }
    };
    browser.runtime.onMessage.addListener(listener);
    return () => browser.runtime.onMessage.removeListener(listener);
  }, [resource.id]);

  const handleDownload = async () => {
    setStatus('Queued');
    try {
      const v = variants[selected];
      await browser.runtime.sendMessage({ type: 'START_STREAM_DOWNLOAD', streamId: resource.id, variantId: selected, playlistUrl: v?.playlistUrl || resource.url, referer: resource.headers?.['referer'] || resource.headers?.['Referer'] || '' });
    } catch (err) {
      setStatus('Failed to queue');
    }
  };

  const handleCopy = async (tool: 'ytdlp' | 'ffmpeg') => {
    const v = variants[selected];
    const url = v?.playlistUrl || resource.url;
    const referer = resource.headers?.['referer'] || resource.headers?.['Referer'] || '';
    const origin = (() => { try { return new URL(url).origin; } catch { return ''; } })();
    const ua = 'Mozilla/5.0';
    let cmd = '';
    if (tool === 'ytdlp') {
      cmd = `yt-dlp "${url}"`;
      if (referer) cmd += ` --referer "${referer}"`;
      if (origin) cmd += ` --add-header "Origin: ${origin}"`;
      cmd += ` --user-agent "${ua}"`;
    } else {
      cmd = `ffmpeg -i "${url}"`;
      if (referer) cmd += ` -headers "Referer: ${referer}"`;
      if (origin) cmd += ` -headers "Origin: ${origin}"`;
      cmd += ` -user_agent "${ua}"`;
      cmd += ` -c copy output.ts`;
    }
    await navigator.clipboard.writeText(cmd);
  };

  const formatSize = (b?: number) => (b ? `${(b / 1024 / 1024).toFixed(1)} MB` : '-');
  const formatDur = (d?: number) => {
    if (!d) return live ? 'Live' : '-';
    const m = Math.floor(d / 60);
    const s = Math.round(d % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <li class="resource-item stream-item" data-url={resource.url} data-category="video">
      <div class="resource-header">
        <span class="resource-icon">🎬</span>
        <div class="resource-info">
          <span class="resource-name" title={resource.filename}>{resource.filename}</span>
          <span class="resource-url" title={resource.url}>{resource.url}</span>
        </div>
        <div class="resource-meta">
          <span class="resource-type">stream</span>
          {resource.expiresSoon && <span class="expires-badge">⚠ Expires soon</span>}
        </div>
      </div>
      <div class="stream-details">
        <div>Duration: {formatDur(resource.duration)}</div>
        {live && <div>Live stream</div>}
        {protectedStream && <div>Protected stream - cannot be downloaded in the browser</div>}
        {!live && !protectedStream && (
          <>
            <select value={selected} onChange={(e) => setSelected(Number((e.target as HTMLSelectElement).value))}>
              {variants.map((v, i) => (
                <option value={i}>{v.resolution || '?'} · {Math.round(v.bandwidth / 1000)} kbps · {formatSize(v.estimatedSize)}</option>
              ))}
            </select>
            <button class="btn btn-primary" onClick={handleDownload}>⬇ Download</button>
            {segments.total > 0 && <span>{segments.done}/{segments.total} {progress}%</span>}
            {status && <span>{status}</span>}
          </>
        )}
        <button class="btn btn-secondary" onClick={() => handleCopy('ytdlp')}>Copy yt-dlp</button>
        <button class="btn btn-secondary" onClick={() => handleCopy('ffmpeg')}>Copy ffmpeg</button>
        {resource.expiresSoon && <span class="expires-badge">⚠ Expires soon</span>}
        <details>
          <summary>Details</summary>
          <div>Playlist URL: {resource.url}</div>
          <div>Server MIME: {resource.mime}</div>
        </details>
      </div>
    </li>
  );
}
