import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockQuery = vi.fn();

vi.mock('wxt/browser', () => ({
  browser: {
    tabs: {
      query: (...args: any[]) => mockQuery(...args),
    },
    runtime: {
      sendMessage: vi.fn().mockResolvedValue({ ok: true, resources: [] }),
    },
  },
}));

import { parseTabIdFromSearch, resolveTargetTabId } from '../../entrypoints/popup/hooks/useResources';

describe('popup tabId query parameter', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  it('parses valid positive integer tabId from search string', () => {
    expect(parseTabIdFromSearch('?tabId=42')).toBe(42);
    expect(parseTabIdFromSearch('?foo=1&tabId=123&bar=2')).toBe(123);
  });

  it('returns undefined when tabId is missing or invalid', () => {
    expect(parseTabIdFromSearch('')).toBeUndefined();
    expect(parseTabIdFromSearch('?foo=1')).toBeUndefined();
    expect(parseTabIdFromSearch('?tabId=abc')).toBeUndefined();
    expect(parseTabIdFromSearch('?tabId=0')).toBeUndefined();
    expect(parseTabIdFromSearch('?tabId=-5')).toBeUndefined();
  });

  it('uses query tabId without calling tabs.query when valid', async () => {
    const tabId = await resolveTargetTabId('?tabId=77');
    expect(tabId).toBe(77);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it('falls back to active tab via tabs.query when tabId is absent', async () => {
    mockQuery.mockResolvedValue([{ id: 99 }]);
    const tabId = await resolveTargetTabId('');
    expect(mockQuery).toHaveBeenCalledWith({ active: true, currentWindow: true });
    expect(tabId).toBe(99);
  });
});
