import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		include: ['test/**/*.test.ts'],
		globalSetup: ['test/temp.ts'],
		// A build of the site takes a few seconds.
		testTimeout: 120_000,
		hookTimeout: 120_000,
		// The builds share the project, so they run one after another.
		fileParallelism: false,
	},
});
