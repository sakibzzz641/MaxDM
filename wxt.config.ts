import { defineConfig } from 'wxt';

export default defineConfig({
  browser: 'all',
  manifest: {
    name: 'MaxDM',
    description: 'Professional media/file grabber for any webpage',
    version: '1.0.0',
    default_locale: 'en',
    action: {},
    icons: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png' },
    permissions: ['downloads', 'activeTab', 'scripting', 'storage', 'alarms'],
    host_permissions: ['<all_urls>'],
    overwrite_browser_specific: {
      chrome: {
        manifest: {},
      },
      firefox: {
        manifest: { version: 3 },
      },
    },
  },
  modules: ['@wxt-dev/unocss'],
});