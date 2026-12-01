import { browser } from 'wxt/browser';
import type { Resource, Settings, ResourceCandidate } from './types';
import { DEFAULT_SETTINGS } from './constants';
import { classifyResource } from './classifier';

const SETTINGS_KEY = 'maxdm:settings';
const RESOURCES_PREFIX = 'maxdm:resources:';

export async function getResourcesForTab(tabId: number): Promise<Resource[]> {
  const result = await browser.storage.local.get(`${RESOURCES_PREFIX}${tabId}`);
  return result[`${RESOURCES_PREFIX}${tabId}`] as Resource[] || [];
}

export async function upsertResource(resource: Resource): Promise<void> {
  const key = `${RESOURCES_PREFIX}${resource.tabId}`;
  const existing = await getResourcesForTab(resource.tabId);
  const existingIndex = existing.findIndex(r => r.dedupeKey === resource.dedupeKey);

  if (existingIndex >= 0) {
    existing[existingIndex] = resource;
  } else {
    existing.push(resource);
  }

  await browser.storage.local.set({ [key]: existing });

  // Broadcast update
  broadcast({ type: 'resources:update', payload: resource });
}

export async function clearTabResources(tabId: number): Promise<void> {
  await browser.storage.local.remove(`${RESOURCES_PREFIX}${tabId}`);
  broadcast({ type: 'resources:clear', payload: { tabId } });
}

/** Re-classify resources for a tab using URL path extensions before trusting MIME. */
export async function reclassifyResourcesForTab(tabId: number): Promise<Resource[]> {
  const resources = await getResourcesForTab(tabId);
  const reclassified = resources.map(resource => {
    const candidate: ResourceCandidate = {
      url: resource.url,
      filename: resource.filename,
      mime: resource.mime,
      size: resource.size,
      headers: resource.headers,
      source: resource.source,
      tabId: resource.tabId,
      detectedAt: resource.detectedAt || Date.now(),
    };
    return classifyResource(candidate);
  });

  await browser.storage.local.set({ [`${RESOURCES_PREFIX}${tabId}`]: reclassified });
  broadcast({ type: 'resources:reclassified', payload: { tabId, resources: reclassified } });
  return reclassified;
}

export async function getSettings(): Promise<Settings> {
  const result = await browser.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(result[SETTINGS_KEY] || {}) };
}

export async function setSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
  broadcast({ type: 'settings:update', payload: settings });
}

// BroadcastChannel for cross-context communication
let broadcastChannel: BroadcastChannel | null = null;
const subscribers = new Set<(msg: any) => void>();

function getChannel(): BroadcastChannel {
  if (!broadcastChannel) {
    broadcastChannel = new BroadcastChannel('maxdm:resources');
    broadcastChannel.onmessage = (event) => {
      for (const fn of subscribers) {
        fn(event.data);
      }
    };
  }
  return broadcastChannel;
}

export function broadcast(message: { type: string; payload?: any }): void {
  try {
    const channel = getChannel();
    channel.postMessage(message);
  } catch {
    // BroadcastChannel not available (e.g., Firefox content script)
    // Fallback: use runtime.sendMessage
    try {
      browser.runtime.sendMessage(message);
    } catch {
      // Ignore if no listener
    }
  }
}

export function onBroadcast(handler: (msg: any) => void): () => void {
  subscribers.add(handler);
  return () => subscribers.delete(handler);
}