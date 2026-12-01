import { describe, expect, it } from 'vitest';
import { createMainWorldResourceMessage, isMainWorldResourceMessage } from 'shared/mainWorldBridge';
import type { ResourceCandidate } from 'shared/types';

const candidate: ResourceCandidate = {
  url: 'https://example.com/video.mkv',
  source: 'alist-api',
  tabId: 0,
  detectedAt: 123,
};

describe('MAIN-world resource bridge messages', () => {
  it('wraps a resource candidate with the bridge source tag and type', () => {
    expect(createMainWorldResourceMessage(candidate)).toEqual({
      source: 'maxdm:main-world',
      type: 'RESOURCE_FOUND',
      payload: candidate,
    });
  });

  it('accepts a well-formed MAIN-world resource message', () => {
    expect(isMainWorldResourceMessage(createMainWorldResourceMessage(candidate))).toBe(true);
  });

  it('rejects unrelated or malformed page messages', () => {
    expect(isMainWorldResourceMessage({ source: 'other', type: 'RESOURCE_FOUND', payload: candidate })).toBe(false);
    expect(isMainWorldResourceMessage({ source: 'maxdm:main-world', type: 'RESOURCE_FOUND', payload: { url: 123 } })).toBe(false);
    expect(isMainWorldResourceMessage(null)).toBe(false);
  });
});
