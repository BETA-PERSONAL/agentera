import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { FIXTURE_CONTENT, breakEntry, buildSite, copyFixtures, rewriteEntry } from './helpers';

let outDir = '';

beforeAll(() => {
	const build = buildSite(FIXTURE_CONTENT);
	expect(build.ok, build.output).toBe(true);
	outDir = build.outDir;
});

function page(...parts: string[]): string {
	return readFileSync(path.join(outDir, ...parts), 'utf8');
}

/** A build of the fixtures with one entry broken by `mutate`. */
function buildBroken(mutate: (data: Record<string, unknown>) => void) {
	const contentDir = copyFixtures();
	breakEntry(contentDir, 'zh', 'what-is-an-agent', mutate);
	return buildSite(contentDir);
}

describe('an entry page', () => {
	const html = () => page('zh', 'what-is-an-agent', 'index.html');

	it('shows the title, the summary and the body', () => {
		expect(html()).toContain('什么是 agent：和聊天机器人差在哪');
		expect(html()).toContain('聊天机器人回答问题，agent 自己动手把事情做完。');
		expect(html()).toContain('聊天机器人答话，agent 做事');
	});

	it('shows what we tried, with the tool and the cost', () => {
		expect(html()).toContain('我们试过');
		expect(html()).toContain('Claude Code 2.1.353');
		expect(html()).toContain('订阅之内，没有单独计费');
	});

	it('shows the date somebody last confirmed the entry', () => {
		expect(html()).toContain('2026-12-30');
	});

	it('shows every source with its author, its title, its link and its archive', () => {
		expect(html()).toContain('Building effective agents');
		expect(html()).toContain('Anthropic');
		expect(html()).toContain('https://www.anthropic.com/engineering/building-effective-agents');
		expect(html()).toContain(
			'https://web.archive.org/web/20261019054858/https://www.anthropic.com/engineering/building-effective-agents',
		);
	});

	it('marks a paid source as sponsored and never marks a source as nofollow', () => {
		expect(html()).toContain('rel="sponsored"');
		expect(html()).not.toContain('nofollow');
	});

	it('links the related entries of the same language', () => {
		expect(html()).toContain('/zh/context-window/');
		expect(html()).toContain('/zh/first-terminal-agent/');
		expect(html()).not.toContain('/en/context-window/');
	});

	it('has the language, the canonical link and the counterpart in its head', () => {
		expect(html()).toContain('<html lang="zh"');
		expect(html()).toContain('<link rel="canonical" href="https://agentera.link/zh/what-is-an-agent/">');
		expect(html()).toContain('hreflang="zh"');
		expect(html()).toContain('hreflang="en"');
		expect(html()).toContain('href="https://agentera.link/en/what-is-an-agent/"');
	});

	it('styles the content the layout passes through', () => {
		// The rules of the layout have to reach the entry, not only the
		// elements of the layout itself.
		expect(html()).toMatch(/\.panel\{/);
		expect(html()).not.toMatch(/\.panel\[data-astro-cid/);
	});

	it('links the other language only when that entry exists', () => {
		const withoutCounterpart = page('zh', 'context-window', 'index.html');
		expect(withoutCounterpart).not.toContain('hreflang="en"');
		expect(withoutCounterpart).not.toContain('/en/context-window/');
	});
});

describe('the language home', () => {
	it('lists the groups in outline order', () => {
		const html = page('zh', 'index.html');
		expect(html.indexOf('基础')).toBeLessThan(html.indexOf('起步'));
	});

	it('lists the entries of a group in reading order, not in file name order', () => {
		const html = page('zh', 'index.html');
		expect(html.indexOf('/zh/what-is-an-agent/')).toBeLessThan(html.indexOf('/zh/context-window/'));
	});
});

describe('the site', () => {
	it('leads to a language from the front page', () => {
		const html = page('index.html');
		expect(html).toContain('href="/zh/"');
		expect(html).toContain('href="/en/"');
	});

	it('has a sitemap', () => {
		const sitemap = page('sitemap-0.xml');
		expect(sitemap).toContain('https://agentera.link/zh/what-is-an-agent/');
	});
});

describe('the feed of a language', () => {
	it('gives every item a title, a summary, a date and a link', () => {
		const feed = page('zh', 'rss.xml');
		expect(feed).toContain('<title>什么是 agent：和聊天机器人差在哪</title>');
		expect(feed).toContain('<description>聊天机器人回答问题，agent 自己动手把事情做完。</description>');
		expect(feed).toContain('<pubDate>Wed, 30 Dec 2026 00:00:00 GMT</pubDate>');
		expect(feed).toContain('<link>https://agentera.link/zh/what-is-an-agent/</link>');
	});

	it('never carries the body of an entry', () => {
		for (const lang of ['zh', 'en']) {
			const feed = page(lang, 'rss.xml');
			expect(feed).not.toContain('content:encoded');
			expect(feed).not.toContain('This fixture sentence must never appear in a feed');
		}
	});
});

describe('the build', () => {
	it('fails and names the file and the field when an entry has no sources', () => {
		const build = buildBroken((data) => {
			delete data.sources;
		});
		expect(build.ok).toBe(false);
		expect(build.output).toContain('what-is-an-agent.md');
		expect(build.output).toContain('frontmatter.sources');
	});

	it('fails and names the file and the field when an entry has no checked date', () => {
		const build = buildBroken((data) => {
			delete data.checked;
		});
		expect(build.ok).toBe(false);
		expect(build.output).toContain('what-is-an-agent.md');
		expect(build.output).toContain('frontmatter.checked');
	});

	it('fails and names the file and the field when an entry has an unknown group', () => {
		const build = buildBroken((data) => {
			data.group = 'whatever';
		});
		expect(build.ok).toBe(false);
		expect(build.output).toContain('what-is-an-agent.md');
		expect(build.output).toContain('frontmatter.group');
	});

	it('fails and names the file and the field when a related entry does not exist', () => {
		const build = buildBroken((data) => {
			data.related = ['check-done'];
		});
		expect(build.ok).toBe(false);
		expect(build.output).toContain('what-is-an-agent.md');
		expect(build.output).toContain('frontmatter.related');
	});

	it('fails and names the file and the field when the checked date is blank', () => {
		const contentDir = copyFixtures();
		rewriteEntry(contentDir, 'zh', 'what-is-an-agent', (text) =>
			text.replace(/^checked:.*$/m, 'checked:'),
		);
		const build = buildSite(contentDir);
		expect(build.ok).toBe(false);
		expect(build.output).toContain('what-is-an-agent.md');
		expect(build.output).toContain('frontmatter.checked');
	});
});
