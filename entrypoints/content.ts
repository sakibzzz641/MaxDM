import { defineContentScript } from 'wxt/utils/define-content-script';
import { createSniffer } from '../shared/sniffer';
import { getSettings, upsertResource } from '../shared/storage';
import { classifyResource } from '../shared/classifier';
import type { ResourceCandidate } from '../shared/types';

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  allFrames: true,
  main() {
    getSettings().then((settings) => {
      const sniffer = createSniffer(
        (browser as any).tabs?.TAB_ID ?? 0,
        settings,
        (candidate: ResourceCandidate) => {
          const resource = classifyResource(candidate);
          upsertResource(resource);
        }
      );
      sniffer.start();
    });
  },
});