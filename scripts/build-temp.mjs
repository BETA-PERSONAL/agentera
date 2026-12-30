// The temporary output and cache directories of a build.
//
// Astro moves the assets of the prerendered pages from `.astro/` of the project
// into the output directory with a rename, and a rename cannot cross file
// systems (EXDEV). `/tmp` is often another file system than the project, so
// these directories live in `.tmp/` of the project, which Git ignores.

import { mkdirSync, mkdtempSync } from 'node:fs';
import path from 'node:path';

const BUILD_TEMP = path.resolve(import.meta.dirname, '..', '.tmp');

/** Make a new directory whose name begins with the prefix, and return its path. */
export function makeBuildTemp(prefix) {
	mkdirSync(BUILD_TEMP, { recursive: true });
	return mkdtempSync(path.join(BUILD_TEMP, prefix));
}
