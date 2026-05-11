import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
	manifest: {
		name: 'xtab',
		description: 'Custom new tab with search engines and shortcuts.',
		version: '0.1.0',
		permissions: ['storage'],
		chrome_url_overrides: {
			newtab: 'newtab.html',
		},
		options_ui: {
			page: 'options.html',
			open_in_tab: true,
		},
	},
});
