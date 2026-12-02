import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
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
  const [speedBps, setSpeedBps] = useState<number | null>(null);
  const [etaSeconds, setEtaSeconds] = useState<number | null>(null);
  const bytesRef = useRef(0);
  const lastSampleRef = useRef<{ t: number; b: number } | null>(null);
  const jobStartedRef = useRef(false);
  const isLive = !resource.endList && (resource.duration == null || resource.duration === 0) && !resource.variants?.length ? false : (resource.isLive ?? false);
  // Live detection: no ENDLIST. We store isLive on resource if present; fallback false.
  const live = resource.isLive === true;
  const protectedStream = resource.protected === true;

  useEffect(() => {
    const listener = (msg: any) => {
      if (msg?.type === 'JOB_PROGRESS' && msg.streamId === resource.id) {
        const bytesDone = typeof msg.bytesDone === 'number' ? msg.bytesDone : 0;
        const segmentsDone = typeof msg.segmentsDone === 'number' ? msg.segmentsDone : 0;
        const segmentsTotal = typeof msg.segmentsTotal === 'number' ? msg.segmentsTotal : 0;
        bytesRef.current = bytesDone;
        const v = variants[selected];
        const totalBytes = (v?.estimatedSize ?? resource.size) || 0;
        const pct = segmentsTotal > 0 ? Math.round((segmentsDone / segmentsTotal) * 100) : (totalBytes > 0 && bytesDone > 0 ? Math.min(100, Math.round((bytesDone / totalBytes) * 100)) : 0);
        setSegments({ done: segmentsDone, total: segmentsTotal });
        setProgress(pct);
        const now = Date.now();
        const prev = lastSampleRef.current;
        if (prev && now - prev.t > 250 && bytesDone > prev.b) {
          const dt = (now - prev.t) / 1000;
          const inst = (bytesDone - prev.b) / dt;
          setSpeedBps(inst > 0 ? inst : null);
          setEtaSeconds(totalBytes > bytesDone && inst > 0 ? Math.max(0, (totalBytes - bytesDone) / inst) : 0);
        }
        lastSampleRef.current = { t: now, b: bytesDone };
        return;
      }
      if (msg?.type === 'JOB_COMPLETE' && msg.streamId === resource.id) {
        jobStartedRef.current = false;
        setStatus('Saved');
        setProgress(100);
        setSpeedBps(null);
        setEtaSeconds(null);
      }
      if (msg?.type === 'JOB_FAILED' && msg.streamId === resource.id) {
        jobStartedRef.current = false;
        setStatus(msg.error === 'CANCELLED' ? 'Cancelled' : 'Failed: ' + (msg.error || 'unknown'));
      }
    };
    browser.runtime.onMessage.addListener(listener);
    return () => browser.runtime.onMessage.removeListener(listener);
  }, [resource.id, selected, variants]);

  const handleDownload = async () => {
    jobStartedRef.current = true;
    setStatus('Queued');
    setProgress(0);
    setSpeedBps(null);
    setEtaSeconds(null);
    bytesRef.current = 0;
    lastSampleRef.current = null;
    try {
      const v = variants[selected];
      await browser.runtime.sendMessage({ type: 'START_STREAM_DOWNLOAD', streamId: resource.id, variantId: selected, playlistUrl: v?.playlistUrl || resource.url, referer: resource.headers?.['referer'] || resource.headers?.['Referer'] || '' });
    } catch (err) {
      setStatus('Failed to queue');
    }
  };

  const handleCancel = async () => {
    setStatus('Cancelling');
    try {
      const v = variants[selected];
      await browser.runtime.sendMessage({ type: 'CANCEL_STREAM_DOWNLOAD', streamId: resource.id, playlistUrl: v?.playlistUrl || resource.url, referer: resource.headers?.['referer'] || resource.headers?.['Referer'] || '' });
    } catch { }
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
  const formatSpeed = (bps: number | null) => (bps && bps > 0 ? `${(bps / 1024 / 1024).toFixed(2)} MB/s` : '-');
  const formatEta = (s: number | null) => {
    if (s == null || !isFinite(s) || s < 0) return '-';
    if (s < 60) return `${Math.round(s)}s`;
    const m = Math.floor(s / 60);
    const sec = Math.round(s % 60);
    return `${m}m ${sec.toString().padStart(2, '0')}s`;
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
            {status === 'Saved' ? (
              <span class="saved-badge">✅ Saved</span>
            ) : status ? (
              <span>{status}</span>
            ) : null}
            {(status === 'Queued' || status === 'Cancelling') && (
              <button class="btn btn-secondary" onClick={handleCancel}>Cancel</button>
            )}
            {status === 'Queued' || status === 'Cancelling' || status === 'Saved' ? (
              <div class="stream-progress">
                <div class="progress-track"><div class="progress-fill" style={{ width: `${progress}%` }} /></div>
                <span class="progress-text">{segments.total > 0 ? `${segments.done}/${segments.total} ${progress}%` : `${progress}%`}</span>
                {speedBps != null && speedBps > 0 && <span class="progress-speed">{formatSpeed(speedBps)}</span>}
                {etaSeconds != null && etaSeconds >= 0 && <span class="progress-eta">ETA: {formatEta(etaSeconds)}</span>}
              </div>
            ) : null}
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
