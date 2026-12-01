import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';

const mockDownload = vi.fn();
let onChangedListener: ((delta: any) => void) | null = null;

vi.mock('wxt/browser', () => ({
  browser: {
    downloads: {
      download: (...args: any[]) => mockDownload(...args),
      onChanged: {
        addListener: (fn: (delta: any) => void) => {
          onChangedListener = fn;
        },
        removeListener: (fn: (delta: any) => void) => {
          if (onChangedListener === fn) onChangedListener = null;
        },
      },
    },
  },
}));

import { ResourceItem } from '../../entrypoints/popup/components/ResourceItem';

describe('ResourceItem downloads.onChanged', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    mockDownload.mockReset();
    onChangedListener = null;
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    render(null, container);
    container.remove();
  });

  it('tracks download completion by numeric download id, not resource.id', async () => {
    mockDownload.mockResolvedValue(42);
    const resource = {
      id: 'https://example.com/sample.mp4',
      url: 'https://example.com/sample.mp4',
      filename: 'sample.mp4',
      category: 'video',
    };

    await act(async () => {
      render(h(ResourceItem, { resource, settings: {} }), container);
    });

    // Expand item to reveal Download Now button
    const header = container.querySelector('.resource-header') as HTMLElement;
    await act(async () => {
      header.click();
    });

    const downloadBtn = container.querySelector('.actions .btn-primary') as HTMLButtonElement;
    await act(async () => {
      downloadBtn.click();
      await Promise.resolve();
    });

    expect(downloadBtn.disabled).toBe(true);
    expect(onChangedListener).toBeTypeOf('function');

    // Unrelated download id must be ignored
    await act(async () => {
      onChangedListener?.({ id: 999, state: { current: 'complete' } });
    });
    expect(downloadBtn.disabled).toBe(true);

    // Matching numeric download id completes download
    await act(async () => {
      onChangedListener?.({ id: 42, state: { current: 'complete' } });
    });
    expect(downloadBtn.disabled).toBe(false);
  });
});
