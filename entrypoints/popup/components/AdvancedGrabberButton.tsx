import { h } from 'preact';
import { browser } from 'wxt/browser';

export function AdvancedGrabberButton() {
  const handleClick = async () => {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    const url = tab?.url ? encodeURIComponent(tab.url) : '';
    const grabberUrl = browser.runtime.getURL(`grabber/index.html${url ? `?url=${url}` : ''}`);
    await browser.tabs.create({ url: grabberUrl });
  };

  return (
    <button class="btn btn-secondary advanced-grabber-btn" onClick={handleClick} title="Open Advanced Site Grabber">
      🔍 Advanced Grabber
    </button>
  );
}