import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { dump as dumpYaml, load as parseYaml } from 'js-yaml';

export const PROJECT_ROOT = path.resolve(import.meta.dirname, '..');
export const FIXTURE_CONTENT = path.join(PROJECT_ROOT, 'test/fixtures/content');

const ASTRO_BIN = path.join(PROJECT_ROOT, 'node_modules', '.bin', 'astro');

export interface ParsedEntry {
	data: Record<string, unknown>;
	body: string;
}

/** Split a Markdown file into its front matter and its body. */
export function parseEntry(text: string): ParsedEntry {
	const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
	if (!match) {
		throw new Error('the file has no front matter');
	}
	return { data: parseYaml(match[1]) as Record<string, unknown>, body: match[2] };
}

export function readEntry(file: string): ParsedEntry {
	return parseEntry(readFileSync(file, 'utf8'));
}

/** Write an entry with the given front matter and body into a content directory. */
export function writeEntry(
	contentDir: string,
	lang: string,
	slug: string,
	data: Record<string, unknown>,
	body = '正文。\n',
): string {
	const dir = path.join(contentDir, lang);
	mkdirSync(dir, { recursive: true });
	const file = path.join(dir, `${slug}.md`);
	const front = dumpYaml(data, { lineWidth: -1, noRefs: true }).trimEnd();
	writeFileSync(file, `---\n${front}\n---\n\n${body}`);
	return file;
}

export interface BuildResult {
	ok: boolean;
	outDir: string;
	output: string;
}

/**
 * Build the site from a content directory, into its own output and cache
 * directories, so a test build never touches `content/` or `dist/`.
 */
export function buildSite(contentDir: string, outDir?: string): BuildResult {
	const target = outDir ?? mkdtempSync(path.join(tmpdir(), 'agentera-out-'));
	const cacheDir = mkdtempSync(path.join(tmpdir(), 'agentera-cache-'));
	const env = {
		...process.env,
		AGENTERA_CONTENT_DIR: contentDir,
		AGENTERA_OUT_DIR: target,
		AGENTERA_CACHE_DIR: cacheDir,
	};
	try {
		const stdout = execFileSync(ASTRO_BIN, ['build'], {
			cwd: PROJECT_ROOT,
			env,
			encoding: 'utf8',
			stdio: 'pipe',
		});
		return { ok: true, outDir: target, output: stdout };
	} catch (error) {
		const failure = error as { stdout?: string; stderr?: string };
		return {
			ok: false,
			outDir: target,
			output: `${failure.stdout ?? ''}\n${failure.stderr ?? ''}`,
		};
	}
}

/** A fresh copy of the fixture content, so a test can break one entry in it. */
export function copyFixtures(): string {
	const dir = mkdtempSync(path.join(tmpdir(), 'agentera-content-'));
	for (const lang of readdirSync(FIXTURE_CONTENT)) {
		mkdirSync(path.join(dir, lang), { recursive: true });
		for (const file of readdirSync(path.join(FIXTURE_CONTENT, lang))) {
			writeFileSync(
				path.join(dir, lang, file),
				readFileSync(path.join(FIXTURE_CONTENT, lang, file)),
			);
		}
	}
	return dir;
}

/** Change the front matter of one entry in a content directory. */
export function breakEntry(
	contentDir: string,
	lang: string,
	slug: string,
	mutate: (data: Record<string, unknown>) => void,
): string {
	const file = path.join(contentDir, lang, `${slug}.md`);
	const { data, body } = parseEntry(readFileSync(file, 'utf8'));
	mutate(data);
	const front = dumpYaml(data, { lineWidth: -1, noRefs: true }).trimEnd();
	writeFileSync(file, `---\n${front}\n---\n\n${body}`);
	return file;
}

/** Change the raw text of one entry in a content directory. */
export function rewriteEntry(
	contentDir: string,
	lang: string,
	slug: string,
	rewrite: (text: string) => string,
): string {
	const file = path.join(contentDir, lang, `${slug}.md`);
	writeFileSync(file, rewrite(readFileSync(file, 'utf8')));
	return file;
}
