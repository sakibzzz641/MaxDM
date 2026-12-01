import type { ResourceCandidate } from './types';

export const MAIN_WORLD_MESSAGE_SOURCE = 'maxdm:main-world' as const;
export const MAIN_WORLD_RESOURCE_FOUND = 'RESOURCE_FOUND' as const;

export interface MainWorldResourceMessage {
  source: typeof MAIN_WORLD_MESSAGE_SOURCE;
  type: typeof MAIN_WORLD_RESOURCE_FOUND;
  payload: ResourceCandidate;
}

export function createMainWorldResourceMessage(candidate: ResourceCandidate): MainWorldResourceMessage {
  return {
    source: MAIN_WORLD_MESSAGE_SOURCE,
    type: MAIN_WORLD_RESOURCE_FOUND,
    payload: candidate,
  };
}

export function isMainWorldResourceMessage(value: unknown): value is MainWorldResourceMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Partial<MainWorldResourceMessage>;
  const payload = message.payload;
  return message.source === MAIN_WORLD_MESSAGE_SOURCE
    && message.type === MAIN_WORLD_RESOURCE_FOUND
    && !!payload
    && typeof payload.url === 'string'
    && typeof payload.source === 'string'
    && typeof payload.tabId === 'number'
    && typeof payload.detectedAt === 'number';
}
