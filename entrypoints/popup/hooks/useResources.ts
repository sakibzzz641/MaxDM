import { useState, useEffect, useCallback } from 'preact/hooks';
import { getResourcesForTab, onBroadcast, clearTabResources } from '../../../shared/storage';
import { downloadNow } from '../../../shared/downloader';
import type { Resource } from '../../../shared/types';
import { browser } from 'wxt/browser';

export function useResources() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTabId, setActiveTabId] = useState(0);

  const loadResources = useCallback(async (tabId?: number) => {
    try {
      let targetTabId = tabId;
      if (!targetTabId) {
        const tabs = await browser.tabs.query({ active: true, currentWindow: true });
        const tab = tabs[0];
        if (tab?.id) {
          targetTabId = tab.id;
        }
      }
      if (targetTabId) {
        setActiveTabId(targetTabId);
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
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (tab?.id) {
        // Trigger scan and wait for it to complete (background awaits upserts)
        const scanResponse = await browser.runtime.sendMessage({ type: 'sniffer:scan', tabId: tab.id });
        if (scanResponse?.ok) {
          // Scan completed, now load the updated resources
          await loadResources(tab.id);
        }
      }
    } catch (err) {
      console.error('[MaxDM] Failed to trigger scan and load:', err);
    }
  }, [loadResources]);

  useEffect(() => {
    triggerScanAndLoad(); // Immediate scan + load on popup open

    const unsubscribe = onBroadcast((msg) => {
      if (msg.type === 'resources:update' && msg.payload.tabId === activeTabId) {
        loadResources(activeTabId);
      }
    });

    return () => unsubscribe();
  }, [activeTabId, loadResources, triggerScanAndLoad]);

  const clearTab = async () => {
    await clearTabResources(activeTabId);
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
    refresh: () => loadResources(activeTabId),
    rescan: triggerScanAndLoad,
  };
}