import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { FIXTURE_CONTENT, buildSite, listPages } from './helpers';

let outDir = '';

beforeAll(() => {
	const build = buildSite(FIXTURE_CONTENT);
	expect(build.ok, build.output).toBe(true);
	outDir = build.outDir;
});

function pageOf(file: string): string {
	return readFileSync(path.join(outDir, ...file.split('/').filter(Boolean)), 'utf8');
}

describe('the front page', () => {
	it('carries the script that sends the reader to the language they asked for', () => {
		const html = pageOf('/index.html');
		expect(html).toContain('agentera:lang');
		expect(html).toContain('navigator.languages');
		expect(html).toContain('location.replace');
	});

	it('sends the reader on before the stylesheet is read', () => {
		const html = pageOf('/index.html');
		const head = html.slice(0, html.indexOf('</head>'));
		// The stylesheet is written into the page while it is small enough;
		// a bigger one is a file of its own, and a link to it.
		const style = head.search(/<style>|<link rel="stylesheet"/);
		expect(style).toBeGreaterThan(-1);
		expect(head.indexOf('location.replace')).toBeLessThan(style);
	});

	it('offers both languages, and says which language each link is', () => {
		const html = pageOf('/index.html');
		expect(html).toContain('<a href="/zh/" hreflang="zh" lang="zh" data-lang="zh">');
		expect(html).toContain('<a href="/en/" hreflang="en" lang="en" data-lang="en">');
	});
});

describe('every link that leads to another language', () => {
	it('says which language it leads to, on every page', () => {
		for (const file of listPages(outDir)) {
			const html = pageOf(file);
			const anchors = html.match(/<a [^>]*hreflang="(?:zh|en)"[^>]*>/g) ?? [];
			expect(anchors.length, file).toBeGreaterThan(0);
			for (const anchor of anchors) {
				const lang = /hreflang="(zh|en)"/.exec(anchor)?.[1];
				expect(anchor, file).toContain(`data-lang="${lang}"`);
			}
		}
	});
});

describe('the privacy page', () => {
	it('says that the language the reader picked is kept in the browser', () => {
		expect(pageOf('/zh/privacy/index.html')).toContain('agentera:lang');
		expect(pageOf('/en/privacy/index.html')).toContain('agentera:lang');
	});

	it('tells the reader that every link that changes the language keeps it', () => {
		const zh = pageOf('/zh/privacy/index.html');
		const en = pageOf('/en/privacy/index.html');
		expect(zh).toContain('换语言的链接');
		expect(en).toContain('link that changes the language');
		// The choice is not the header link alone: the links of the front
		// page and of the page that is not there keep it too.
		expect(zh).not.toContain('页首');
		expect(en).not.toContain('in the header');
	});
});

describe('the site', () => {
	it('asks for no script file', () => {
		for (const file of listPages(outDir)) {
			expect(pageOf(file), file).not.toMatch(/<script[^>]*\ssrc=/);
		}
	});
});
