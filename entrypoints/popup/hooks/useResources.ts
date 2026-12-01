import { useState, useEffect, useCallback, useRef } from 'preact/hooks';
import { onBroadcast, clearTabResources } from '../../../shared/storage';
import { downloadNow } from '../../../shared/downloader';
import type { Resource } from '../../../shared/types';
import { browser } from 'wxt/browser';

export function parseTabIdFromSearch(search: string): number | undefined {
  const raw = new URLSearchParams(search).get('tabId');
  if (!raw || !/^\d+$/.test(raw.trim())) return undefined;
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export async function resolveTargetTabId(
  search: string = typeof window !== 'undefined' ? window.location.search : ''
): Promise<number | undefined> {
  const queryTabId = parseTabIdFromSearch(search);
  if (queryTabId !== undefined) return queryTabId;
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  return tabs[0]?.id;
}

export function useResources() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const activeTabIdRef = useRef(0);

  const loadResources = useCallback(async (tabId?: number) => {
    try {
      const targetTabId = tabId ?? await resolveTargetTabId();
      if (targetTabId) {
        activeTabIdRef.current = targetTabId;
        // Use GET_RESOURCES message to background which will query storage
        const response = await browser.runtime.sendMessage({ type: 'GET_RESOURCES', tabId: targetTabId });
        if (response?.ok && Array.isArray(response.resources)) {
          setResources(response.resources);
        }
      }
    } catch (err) {
      console.error('[MaxDM] Failed to load resources:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const triggerScanAndLoad = useCallback(async () => {
    try {
      const targetTabId = await resolveTargetTabId();
      if (targetTabId) {
        activeTabIdRef.current = targetTabId;
        try {
          await browser.runtime.sendMessage({ type: 'sniffer:scan', tabId: targetTabId });
        } catch (err) {
          console.error('[MaxDM] Scan request failed:', err);
        }
        await loadResources(targetTabId);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error('[MaxDM] Failed to trigger scan and load:', err);
      setLoading(false);
    }
  }, [loadResources]);

  useEffect(() => {
    triggerScanAndLoad(); // Single scan + load on popup open

    const unsubscribe = onBroadcast((msg) => {
      if (msg.type === 'resources:update' && msg.payload?.tabId === activeTabIdRef.current) {
        loadResources(activeTabIdRef.current);
      }
    });

    return () => unsubscribe();
  }, [loadResources, triggerScanAndLoad]);

  const clearTab = async () => {
    const targetTabId = activeTabIdRef.current || await resolveTargetTabId();
    if (targetTabId) {
      await clearTabResources(targetTabId);
    }
    setResources([]);
  };

  const downloadAll = async () => {
    for (const resource of resources) {
      try {
        await downloadNow(resource);
      } catch (err) {
        console.error('Download failed:', err);
      }
    }
  };

  const copyAll = async () => {
    const urls = resources.map(r => r.url).join('\n');
    await navigator.clipboard.writeText(urls);
  };

  return {
    resources,
    loading,
    clearTab,
    downloadAll,
    copyAll,
    refresh: () => loadResources(activeTabIdRef.current || undefined),
    rescan: triggerScanAndLoad,
  };
}