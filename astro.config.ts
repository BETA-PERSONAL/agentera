import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

import { SITE_URL } from './src/config/site';

// Test builds get their own output and cache directories so parallel or
// repeated builds never share Astro's data store.
const outDir = process.env.AGENTERA_OUT_DIR ?? './dist';
const cacheDir = process.env.AGENTERA_CACHE_DIR ?? './node_modules/.astro';

export default defineConfig({
	site: SITE_URL,
	trailingSlash: 'always',
	outDir,
	cacheDir,
	integrations: [sitemap()],
});
