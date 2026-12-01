import { useState, useEffect, useCallback } from 'preact/hooks';
import { getResourcesForTab, onBroadcast, clearTabResources } from '../../../shared/storage';
import { downloadNow, copyDirectUrl } from '../../../shared/downloader';
import type { Resource } from '../../../shared/types';
import { browser } from 'wxt/browser';

export function useResources() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTabId, setActiveTabId] = useState(0);

  const loadResources = useCallback(async () => {
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (tab?.id) {
        setActiveTabId(tab.id);
        const res = await getResourcesForTab(tab.id);
        setResources(res);
      }
    } catch (err) {
      console.error('[MaxDM] Failed to load resources:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const triggerScan = useCallback(async () => {
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (tab?.id) {
        // Try to trigger content script scan
        await browser.tabs.sendMessage(tab.id, { type: 'sniffer:scan' })
          .catch(() => {
            // Content script not available (chrome://, etc.)
            // Fallback: ask background to scan via webRequest
            browser.runtime.sendMessage({ type: 'sniffer:scan' }).catch(() => {});
          });
      }
    } catch (err) {
      console.error('[MaxDM] Failed to trigger scan:', err);
    }
  }, []);

  useEffect(() => {
    loadResources();
    triggerScan(); // Immediate scan on popup open

    const unsubscribe = onBroadcast((msg) => {
      if (msg.type === 'resources:update' && msg.payload.tabId === activeTabId) {
        loadResources();
      }
    });

    return () => unsubscribe();
  }, [activeTabId, loadResources, triggerScan]);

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
    refresh: loadResources,
  };
}