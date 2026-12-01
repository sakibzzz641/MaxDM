import { defineContentScript } from 'wxt/utils/define-content-script';
import { createSniffer } from '../shared/sniffer';
import { getSettings } from '../shared/storage';
import { isMainWorldResourceMessage } from '../shared/mainWorldBridge';
import type { ResourceCandidate } from '../shared/types';
import { browser } from 'wxt/browser';

// Check if URL is a valid web page (not chrome://, edge://, about:, etc.)
function isValidPage(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  allFrames: true,
  main() {
    const url = window.location.href;

    // Skip injection on browser internal pages
    if (!isValidPage(url)) {
      console.log('[MaxDM] Content script skipped on non-HTTP page:', url);
      return;
    }

    getSettings().then((settings) => {
      const sniffer = createSniffer(
        (browser as any).tabs?.TAB_ID ?? 0,
        settings,
        (candidate: ResourceCandidate) => {
          // Let the background use sender.tab.id; content-script APIs do not expose it reliably.
          browser.runtime.sendMessage({ type: 'sniffer:resource', payload: candidate }).catch(() => {});
        }
      );
      sniffer.start();

      // Listen for scan requests from background/popup
      browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'sniffer:scan') {
          try {
            const candidates = [...sniffer.scanPerformance(), ...sniffer.scanDOM()];
            sendResponse({ ok: true, payload: candidates });
          } catch (err) {
            console.error('[MaxDM] Scan failed:', err);
            sendResponse({ ok: false, payload: [] });
          }
          return true;
        }
        return false;
      });
    });

    // Bridge MAIN-world detections to the background through the isolated content script.
    window.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (event.source !== window || !isMainWorldResourceMessage(event.data)) return;
      const candidate: ResourceCandidate = { ...event.data.payload, tabId: (browser as any).tabs?.TAB_ID ?? 0 };
      browser.runtime.sendMessage({ type: 'sniffer:resource', payload: candidate }).catch((err) => {
        console.error('[MaxDM] Failed to relay MAIN-world resource:', err);
      });
    }, false);
  },
});