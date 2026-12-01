import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';

const mockSendMessage = vi.fn();

vi.mock('wxt/browser', () => ({
  browser: {
    tabs: {
      query: vi.fn().mockResolvedValue([{ id: 10 }]),
    },
    runtime: {
      sendMessage: (...args: any[]) => mockSendMessage(...args),
      openOptionsPage: vi.fn(),
      getURL: (p: string) => `chrome-extension://id/${p}`,
    },
    storage: {
      local: {
        get: vi.fn().mockResolvedValue({}),
        set: vi.fn().mockResolvedValue(undefined),
        remove: vi.fn().mockResolvedValue(undefined),
      },
    },
    downloads: {
      download: vi.fn().mockResolvedValue(1),
      onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
    },
  },
}));

import { App } from '../../entrypoints/popup/App';

describe('Popup App single useResources and FilterBar filtering', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })));
    mockSendMessage.mockReset();
    mockSendMessage.mockImplementation(async (msg: any) => {
      if (msg.type === 'sniffer:scan') return { ok: true, count: 2 };
      if (msg.type === 'GET_RESOURCES') {
        return {
          ok: true,
          resources: [
            { id: 'v1', url: 'https://example.com/movie.mp4', filename: 'movie.mp4', category: 'video', source: 'dom', tabId: 10, dedupeKey: 'v1|' },
            { id: 'd1', url: 'https://example.com/guide.pdf', filename: 'guide.pdf', category: 'document', source: 'dom', tabId: 10, dedupeKey: 'd1|' },
          ],
        };
      }
      return { ok: false };
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    window.history.replaceState({}, '', '/popup.html?tabId=10');
  });

  afterEach(() => {
    render(null, container);
    container.remove();
  });

  it('calls sniffer:scan once and filters ResourceList when category tab or search changes', async () => {
    await act(async () => {
      render(h(App, {}), container);
    });
    await act(async () => {
      await new Promise(r => setTimeout(r, 20));
    });

    const scanCalls = mockSendMessage.mock.calls.filter(([m]) => m.type === 'sniffer:scan');
    expect(scanCalls).toHaveLength(1);

    expect(container.querySelectorAll('.resource-item')).toHaveLength(2);

    const videoTab = Array.from(container.querySelectorAll('.category-tab')).find(el =>
      el.textContent?.includes('Video')
    ) as HTMLButtonElement;
    await act(async () => {
      videoTab.click();
    });

    const visibleAfterTab = Array.from(container.querySelectorAll('.resource-item .resource-name')).map(el => el.textContent);
    expect(visibleAfterTab).toEqual(['movie.mp4']);

    const allTab = Array.from(container.querySelectorAll('.category-tab')).find(el =>
      el.textContent?.includes('All')
    ) as HTMLButtonElement;
    await act(async () => {
      allTab.click();
    });

    const searchInput = container.querySelector('.search-input') as HTMLInputElement;
    await act(async () => {
      searchInput.value = 'guide';
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const visibleAfterSearch = Array.from(container.querySelectorAll('.resource-item .resource-name')).map(el => el.textContent);
    expect(visibleAfterSearch).toEqual(['guide.pdf']);
  });
});
