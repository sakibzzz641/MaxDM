import { browser } from 'wxt/browser';
import type { Resource, Settings, ResourceCandidate } from './types';
import { DEFAULT_SETTINGS } from './constants';
import { classifyResource } from './classifier';

const SETTINGS_KEY = 'maxdm:settings';
const RESOURCES_PREFIX = 'maxdm:resources:';
const upsertQueues = new Map<number, Promise<void>>();

export function waitForTabQueue(tabId: number): Promise<void> {
  return (upsertQueues.get(tabId) ?? Promise.resolve()).catch(() => {});
}

function resourceStorage(): any {
  return (browser.storage as any).session ?? browser.storage.local;
}

function resourceKey(tabId: number): string {
  return `${RESOURCES_PREFIX}${tabId}`;
}

export async function getResourcesForTab(tabId: number): Promise<Resource[]> {
  const key = resourceKey(tabId);
  const storage = resourceStorage();
  const result = await storage.get(key);
  if (result?.[key]) return result[key] as Resource[];
  // Migrate legacy local storage if present.
  const legacy = await browser.storage.local.get(key);
  const resources = (legacy?.[key] as Resource[] | undefined) || [];
  if (resources.length > 0 && storage !== browser.storage.local) {
    await storage.set({ [key]: resources });
    await browser.storage.local.remove(key);
  }
  return resources;
}

async function upsertResourceInternal(resource: Resource): Promise<void> {
  const key = resourceKey(resource.tabId);
  const storage = resourceStorage();
  const existing = await getResourcesForTab(resource.tabId);
  const existingIndex = existing.findIndex(r => r.dedupeKey === resource.dedupeKey || r.url === resource.url);

  if (existingIndex >= 0) {
    existing[existingIndex] = resource;
  } else {
    existing.push(resource);
  }

  await storage.set({ [key]: existing });
  broadcast({ type: 'resources:update', payload: resource });
}

export function upsertResource(resource: Resource): Promise<void> {
  const tabId = resource.tabId;
  const prev = upsertQueues.get(tabId) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(() => upsertResourceInternal(resource));
  upsertQueues.set(tabId, next);
  return next.finally(() => {
    if (upsertQueues.get(tabId) === next) upsertQueues.delete(tabId);
  });
}

async function clearTabResourcesInternal(tabId: number): Promise<void> {
  const key = resourceKey(tabId);
  await resourceStorage().remove(key);
  await browser.storage.local.remove(key);
  broadcast({ type: 'resources:clear', payload: { tabId } });
}

export function clearTabResources(tabId: number): Promise<void> {
  const prev = upsertQueues.get(tabId) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(() => clearTabResourcesInternal(tabId));
  upsertQueues.set(tabId, next);
  return next.finally(() => {
    if (upsertQueues.get(tabId) === next) upsertQueues.delete(tabId);
  });
}

async function reclassifyResourcesForTabInternal(tabId: number): Promise<Resource[]> {
  const key = resourceKey(tabId);
  const storage = resourceStorage();
  const resources = await getResourcesForTab(tabId);
  const minSizeBytes = DEFAULT_SETTINGS.minSizeBytes;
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
    const r = classifyResource(candidate);
    if (resource.variants) r.variants = resource.variants;
    if (resource.duration) r.duration = resource.duration;
    return r;
  }).filter(r => !(r.category === 'other' && (r.mime || '').split(';', 1)[0].trim().toLowerCase() === 'text/html'));

  await storage.set({ [key]: reclassified });
  broadcast({ type: 'resources:reclassified', payload: { tabId, resources: reclassified } });
  return reclassified;
}

/** Re-classify resources for a tab using URL path extensions before trusting MIME. */
export function reclassifyResourcesForTab(tabId: number): Promise<Resource[]> {
  const prev = upsertQueues.get(tabId) ?? Promise.resolve();
  let result: Resource[] = [];
  const next = prev.catch(() => {}).then(async () => {
    result = await reclassifyResourcesForTabInternal(tabId);
  });
  upsertQueues.set(tabId, next);
  return next.then(() => result).finally(() => {
    if (upsertQueues.get(tabId) === next) upsertQueues.delete(tabId);
  });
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