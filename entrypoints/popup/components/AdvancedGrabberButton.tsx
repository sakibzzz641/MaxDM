import { h } from 'preact';
import { browser } from 'wxt/browser';

export function AdvancedGrabberButton() {
  const handleClick = async () => {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    const url = tab?.url ? encodeURIComponent(tab.url) : '';
    const baseUrl = `${(browser.runtime as any).getURL('')}/grabber.html`;
    const grabberUrl = url ? `${baseUrl}?url=${url}` : baseUrl;
    await browser.tabs.create({ url: grabberUrl });
  };

  return (
    <button class="btn btn-secondary advanced-grabber-btn" onClick={handleClick} title="Open Advanced Site Grabber">
      🔍 Advanced Grabber
    </button>
  );
}