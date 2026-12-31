import { execFileSync } from 'node:child_process';
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from 'node:fs';
import path from 'node:path';

import { dump as dumpYaml, load as parseYaml } from 'js-yaml';
import { Window } from 'happy-dom';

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

/** A new directory in the temporary directory of the run (test/temp.ts). */
function makeTestTemp(prefix: string): string {
	const root = process.env.AGENTERA_TEST_TEMP;
	if (!root) {
		throw new Error('AGENTERA_TEST_TEMP is not set: run the tests with vitest');
	}
	return mkdtempSync(path.join(root, prefix));
}

/**
 * Build the site from a content directory, into its own output and cache
 * directories, so a test build never touches `content/` or `dist/`.
 *
 * The build never inherits a Google Analytics ID from the machine: the ID is
 * empty unless the test asks for one, so the day the owner fills the
 * constant in, the tests still build the site without Google Analytics.
 */
export function buildSite(
	contentDir: string,
	outDir?: string,
	extraEnv: Record<string, string> = {},
): BuildResult {
	const target = outDir ?? makeTestTemp('out-');
	const cacheDir = makeTestTemp('cache-');
	const env = {
		...process.env,
		AGENTERA_CONTENT_DIR: contentDir,
		// The picks of the test live beside the entries of the test.
		AGENTERA_PICKS_DIR: path.join(contentDir, 'picks'),
		// The topics of the test live beside the entries of the test.
		AGENTERA_TOPICS_FILE: path.join(contentDir, 'topics.json'),
		AGENTERA_OUT_DIR: target,
		AGENTERA_CACHE_DIR: cacheDir,
		AGENTERA_GA_MEASUREMENT_ID: '',
		...extraEnv,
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
	const dir = makeTestTemp('content-');
	copyTree(FIXTURE_CONTENT, dir);
	return dir;
}

/**
 * A page, in a browser of its own.
 *
 * The scripts of the page do not run, so this is the page as it is served:
 * what the reader sees before any script fills it. A test that wants the
 * script to run calls the script itself, with the document of this browser.
 *
 * The types of happy-dom are not the types of a browser, so the document is
 * seen as the document of a browser.
 */
export function browserPage(
	html: string,
	url: string,
): {
	document: Document;
	KeyboardEvent: typeof KeyboardEvent;
} {
	const window = new Window({ url });
	window.document.write(html);
	return {
		document: window.document as unknown as Document,
		KeyboardEvent: window.KeyboardEvent as unknown as typeof KeyboardEvent,
	};
}

/**
 * A fresh copy of the fixture content, with three more picks in each
 * language.
 *
 * The list of the most liked appears only when five picks have three votes,
 * so a test of that list needs more picks than the fixtures have.
 */
export function contentWithMorePicks(): string {
	const dir = copyFixtures();
	for (const lang of ['zh', 'en']) {
		for (const slug of ['third-article', 'fourth-article', 'fifth-article']) {
			writePick(dir, lang, slug, {
				title: `Another article: ${slug}`,
				author: 'D. Writer',
				url: `https://example.com/${lang}-${slug}`,
				archive: `https://web.archive.org/web/20261203000000/https://example.com/${lang}-${slug}`,
				language: 'en',
				published: '2026-10',
				topic: 'understand',
				level: 'anyone',
				kind: 'opinion',
				summary: 'It says what an agent is good at.',
				checked: new Date('2026-12-30'),
				added: new Date('2026-12-30'),
			});
		}
	}
	return dir;
}

/** Copy a directory and everything in it, so the picks travel with the entries. */
function copyTree(from: string, to: string): void {
	mkdirSync(to, { recursive: true });
	for (const item of readdirSync(from, { withFileTypes: true })) {
		const source = path.join(from, item.name);
		const target = path.join(to, item.name);
		if (item.isDirectory()) {
			copyTree(source, target);
		} else {
			writeFileSync(target, readFileSync(source));
		}
	}
}

/**
 * Change the front matter of one entry of a content directory.
 *
 * The directory holds the entries of the site; the picks live in the
 * `picks` directory of the same content, so a pick is broken with
 * `breakEntry(path.join(contentDir, 'picks'), ...)`.
 */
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

/** One topic of the file of the topics, as a test changes it. */
export interface TopicFile {
	topics: { id: string; name: { zh: string; en: string }; start: string[] }[];
}

/**
 * Change the file of the topics of a content directory.
 *
 * The topics live beside the entries of the content, in `topics.json`.
 */
export function breakTopics(
	contentDir: string,
	mutate: (topics: TopicFile) => void,
): string {
	const file = path.join(contentDir, 'topics.json');
	const topics = JSON.parse(readFileSync(file, 'utf8')) as TopicFile;
	mutate(topics);
	writeFileSync(file, `${JSON.stringify(topics, null, 2)}\n`);
	return file;
}

/** Write a pick with the given front matter into the picks of a content directory. */
export function writePick(
	contentDir: string,
	lang: string,
	slug: string,
	data: Record<string, unknown>,
): string {
	return writeEntry(path.join(contentDir, 'picks'), lang, slug, data);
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

/**
 * The stylesheets of a built page, in the order the page holds them.
 *
 * Astro keeps a small stylesheet inside the page and writes a big one to a
 * file of its own; the tests read whichever the build produced. A page may
 * carry more than one — the styles of the site, and the styles of a pick —
 * so every one of them is read.
 */
export function readStyles(outDir: string, ...parts: string[]): string {
	const html = readFileSync(path.join(outDir, ...parts), 'utf8');
	const styles: string[] = [];
	for (const match of html.matchAll(
		/<link rel="stylesheet" href="([^"]+)"\s*\/?>|<style>([\s\S]*?)<\/style>/g,
	)) {
		if (match[1] !== undefined) {
			styles.push(readFileSync(path.join(outDir, match[1].replace(/^\//, '')), 'utf8'));
		} else {
			styles.push(match[2] ?? '');
		}
	}
	return styles.join('\n');
}

/**
 * The custom properties of the stylesheet: the light theme and the dark one.
 *
 * The stylesheet declares `:root` once for the light theme and once inside
 * the `prefers-color-scheme: dark` query, so the first block is the light
 * theme and the second the dark one.
 */
export function readThemeVariables(css: string): {
	light: Record<string, string>;
	dark: Record<string, string>;
} {
	const blocks = [...css.matchAll(/:root\{([^}]*)\}/g)].map((match) => match[1]);
	if (blocks.length < 2) {
		throw new Error('the stylesheet has no dark theme');
	}
	const variables = (block: string) => {
		const found: Record<string, string> = {};
		for (const declaration of block.split(';')) {
			const colon = declaration.indexOf(':');
			if (colon === -1) continue;
			found[declaration.slice(0, colon).trim()] = declaration.slice(colon + 1).trim();
		}
		return found;
	};
	return { light: variables(blocks[0]), dark: variables(blocks[1]) };
}

/**
 * Every page of a built site: the path of each `index.html`, from the root,
 * and the 404 page, which has a name of its own.
 */
export function listPages(outDir: string): string[] {
	const pages: string[] = [];
	const walk = (dir: string, prefix: string) => {
		for (const item of readdirSync(dir, { withFileTypes: true })) {
			if (item.isDirectory()) {
				walk(path.join(dir, item.name), `${prefix}/${item.name}`);
			} else if (item.name === 'index.html') {
				pages.push(`${prefix}/index.html`);
			}
		}
	};
	walk(outDir, '');
	if (existsSync(path.join(outDir, '404.html'))) {
		pages.push('/404.html');
	}
	return pages.sort();
}

/** The contrast of two colours, as the WCAG counts it. */
export function contrastRatio(foreground: string, background: string): number {
	const channels = (colour: string) => {
		let hex = colour.replace('#', '').trim();
		if (hex.length === 3) {
			hex = hex
				.split('')
				.map((character) => character + character)
				.join('');
		}
		return [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
	};
	const luminance = (colour: string) => {
		const [red, green, blue] = channels(colour).map((channel) =>
			channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4),
		);
		return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
	};
	const first = luminance(foreground);
	const second = luminance(background);
	const lighter = Math.max(first, second);
	const darker = Math.min(first, second);
	return (lighter + 0.05) / (darker + 0.05);
}
