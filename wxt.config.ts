import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  manifest: ({ manifestVersion }) => ({
    name: 'PinTab',
    description: 'Custom new tab with search engines and shortcuts.',
    version: '0.3.0',
    permissions: ['storage'],
    ...(manifestVersion === 3
      ? {
          optional_host_permissions: ['https://*/*', 'http://localhost/*', 'http://127.0.0.1/*'],
        }
      : {
          optional_permissions: ['https://*/*', 'http://localhost/*', 'http://127.0.0.1/*'],
        }),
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
  }),
});
