import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  manifest: {
    name: 'PinTab',
    description: 'Custom new tab with search engines and shortcuts.',
    version: '0.2.1',
    permissions: ['storage'],
    browser_specific_settings: {
      gecko: {
        id: '@pintab-lurenyang',
        strict_min_version: '142.0',
        data_collection_permissions: {
          required: ['searchTerms'],
        },
      },
    },
    chrome_url_overrides: {
      newtab: 'newtab.html',
    },
  },
});
