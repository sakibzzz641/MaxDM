import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';

const mockQuery = vi.fn();
const mockSendMessage = vi.fn();

vi.mock('wxt/browser', () => ({
  browser: {
    tabs: {
      query: (...args: any[]) => mockQuery(...args),
    },
    runtime: {
      sendMessage: (...args: any[]) => mockSendMessage(...args),
    },
    storage: {
      local: {
        get: vi.fn().mockResolvedValue({}),
        set: vi.fn().mockResolvedValue(undefined),
        remove: vi.fn().mockResolvedValue(undefined),
      },
    },
  },
}));

import { parseTabIdFromSearch, resolveTargetTabId, useResources } from '../../entrypoints/popup/hooks/useResources';

describe('popup tabId query parameter and useResources', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    mockQuery.mockReset();
    mockSendMessage.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    window.history.replaceState({}, '', '/popup.html');
  });

  afterEach(() => {
    render(null, container);
    container.remove();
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

  it('uses ?tabId for both scan and load without calling tabs.query and avoids effect loop', async () => {
    window.history.replaceState({}, '', '/popup.html?tabId=55');
    mockSendMessage.mockImplementation(async (msg: any) => {
      if (msg.type === 'sniffer:scan') return { ok: true, count: 1 };
      if (msg.type === 'GET_RESOURCES') {
        return {
          ok: true,
          resources: [{ id: 'u1', url: 'https://example.com/a.mp4', filename: 'a.mp4', category: 'video', source: 'dom', tabId: 55, dedupeKey: 'u1|' }],
        };
      }
      return { ok: false };
    });

    let latest: ReturnType<typeof useResources> | undefined;
    function Probe() {
      latest = useResources();
      return h('div', null, latest.loading ? 'loading' : String(latest.resources.length));
    }

    await act(async () => {
      render(h(Probe, {}), container);
    });
    await act(async () => {
      await new Promise(r => setTimeout(r, 20));
    });

    expect(mockQuery).not.toHaveBeenCalled();
    expect(mockSendMessage).toHaveBeenCalledTimes(2);
    expect(mockSendMessage).toHaveBeenNthCalledWith(1, { type: 'sniffer:scan', tabId: 55 });
    expect(mockSendMessage).toHaveBeenNthCalledWith(2, { type: 'GET_RESOURCES', tabId: 55 });
    expect(latest?.loading).toBe(false);
    expect(latest?.resources).toHaveLength(1);
  });

  it('ends loading even when sniffer:scan fails', async () => {
    window.history.replaceState({}, '', '/popup.html?tabId=56');
    mockSendMessage.mockImplementation(async (msg: any) => {
      if (msg.type === 'sniffer:scan') return { ok: false, payload: [] };
      if (msg.type === 'GET_RESOURCES') return { ok: true, resources: [] };
      return { ok: false };
    });

    let latest: ReturnType<typeof useResources> | undefined;
    function Probe() {
      latest = useResources();
      return h('div', null, latest.loading ? 'loading' : 'done');
    }

    await act(async () => {
      render(h(Probe, {}), container);
    });
    await act(async () => {
      await new Promise(r => setTimeout(r, 20));
    });

    expect(latest?.loading).toBe(false);
    expect(mockSendMessage).toHaveBeenCalledWith({ type: 'GET_RESOURCES', tabId: 56 });
  });
});
