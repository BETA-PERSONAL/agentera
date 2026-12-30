import { rmSync } from 'node:fs';

import { makeBuildTemp } from '../scripts/build-temp.mjs';

/** One temporary directory for the whole run, removed when the tests are over. */
export function setup(): () => void {
	const dir = makeBuildTemp('test-');
	process.env.AGENTERA_TEST_TEMP = dir;
	return () => rmSync(dir, { recursive: true, force: true });
}
