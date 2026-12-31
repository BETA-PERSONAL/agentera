import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import {
	FIXTURE_CONTENT,
	PROJECT_ROOT,
	breakEntry,
	breakTopics,
	browserPage,
	buildSite,
	contrastRatio,
	copyFixtures,
	listPages,
	parseEntry,
	readStyles,
	readThemeVariables,
	rewriteEntry,
	writeEntry,
	writePick,
} from './helpers';

let outDir = '';
let gaOutDir = '';

beforeAll(() => {
	const build = buildSite(FIXTURE_CONTENT);
	expect(build.ok, build.output).toBe(true);
	outDir = build.outDir;
});

function pageOf(dir: string, ...parts: string[]): string {
	return readFileSync(path.join(dir, ...parts), 'utf8');
}

function page(...parts: string[]): string {
	return pageOf(outDir, ...parts);
}

/**
 * A built page, as a browser reads it.
 *
 * The scripts of the page do not run, so this is the page as it is served:
 * what the reader sees before any script fills it.
 */
function dom(...parts: string[]): Document {
	return browserPage(
		page(...parts),
		`https://agentera.link/${parts.join('/')}`,
	).document;
}

/** The parts of the file name of a page of `listPages`. */
function parts(file: string): string[] {
	return file.split('/').filter(Boolean);
}

/** The language of a page, from its path. The front page and the 404 page are in Chinese. */
function langOf(file: string): 'zh' | 'en' {
	return file.startsWith('/en/') ? 'en' : 'zh';
}

/** The things the "latest additions" of a home page shows. */
function latestItems(html: string): string[] {
	const start = html.indexOf('id="latest"');
	const section = html.slice(start, html.indexOf('</section>', start));
	return section.match(/<li>/g) ?? [];
}

/** The date of each item of a feed, by the link of the item. */
function feedDates(feed: string): Map<string, string> {
	const dates = new Map<string, string>();
	for (const item of feed.match(/<item>[\s\S]*?<\/item>/g) ?? []) {
		const link = /<link>([^<]+)<\/link>/.exec(item)?.[1];
		const date = /<pubDate>([^<]+)<\/pubDate>/.exec(item)?.[1];
		if (link && date) dates.set(link, date);
	}
	return dates;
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

	it.each(['zh', 'en'])('omits trial details on the %s entry page', (lang) => {
		const entry = page(lang, 'what-is-an-agent', 'index.html');
		expect(entry).not.toMatch(/我们试过|What we tried|试过:|Tried:/);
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
		// elements of the layout itself. The stylesheet may sit inside the
		// page or in a file of its own, so the test reads both.
		const css = readStyles(outDir, 'zh', 'what-is-an-agent', 'index.html');
		expect(css).toMatch(/\.facts\{/);
		expect(css).not.toMatch(/\.facts\[data-astro-cid/);
	});

	it('links the other language only when that entry exists', () => {
		const withoutCounterpart = page('zh', 'context-window', 'index.html');
		// The `hreflang` of the head says which languages the entry exists
		// in; the switch in the header may still point at the other home.
		const head = withoutCounterpart.slice(0, withoutCounterpart.indexOf('</head>'));
		expect(head).not.toContain('hreflang="en"');
		expect(withoutCounterpart).not.toContain('/en/context-window/');
	});
});

const editBase = 'https://github.com/BETA-PERSONAL/agentera/edit/master/';

function checkEditFiles(dir: string) {
	for (const file of listPages(dir)) {
		const html = pageOf(dir, file);
		for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
			if (!href.startsWith(editBase)) continue;
			const source = decodeURIComponent(href.slice(editBase.length));
			expect(existsSync(path.join(PROJECT_ROOT, source)), href).toBe(true);
		}
	}
}

describe('an entry with picks', () => {
	const picked = (lang: string) => page(lang, 'picked', 'index.html');

	/** The block of one pick on a page: the pick itself, nothing else. */
	const pickOf = (html: string, slug: string): string => {
		const start = html.indexOf(`id="pick-${slug}"`);
		expect(start, `the page has no pick ${slug}`).toBeGreaterThan(-1);
		const end = html.indexOf('</article>', start);
		return html.slice(start, end === -1 ? undefined : end);
	};

	it('links to existing Markdown files in the repository', () => {
		checkEditFiles(outDir);
	});

	it.each(['zh', 'en'])('links each %s note and entry to its own GitHub editor', (lang) => {
		const label = lang === 'zh' ? '改进这段（需要 GitHub 账号）' : 'Improve this text (GitHub account required)';
		const base = editBase + 'test/fixtures/content/';
		const entry = picked(lang);
		const topic = page(lang, 'topic', 'understand', 'index.html');
		for (const slug of ['first-article', 'second-article', 'loose-article']) {
			const note = pickOf(slug === 'loose-article' ? topic : entry, slug);
			expect(note).toContain(`href="${base}picks/${lang}/${slug}.md">${label}</a>`);
		}
		expect(entry).toContain(`href="${base}${lang}/picked.md">${label}</a>`);
	});

	it.each(['zh', 'en'])('shows the picks before the body of the %s entry', (lang) => {
		const html = picked(lang);
		expect(html.indexOf('id="picks"')).toBeLessThan(html.indexOf('<article>'));
	});

	it.each(['zh', 'en'])('gives every pick of the %s entry the anchor of its file name', (lang) => {
		const html = picked(lang);
		expect(html).toContain('id="pick-first-article"');
		expect(html).toContain('id="pick-second-article"');
	});

	it.each(['zh', 'en'])('shows the groups of the %s entry in the order they are written', (lang) => {
		const html = picked(lang);
		const first = lang === 'zh' ? '先读这一篇' : 'Read this one first';
		const second = lang === 'zh' ? '再读这些' : 'Then these';
		expect(html).toContain(first);
		expect(html).toContain(second);
		expect(html.indexOf(first)).toBeLessThan(html.indexOf(second));
	});

	it('shows the title, the author, the language, the date and the archive of a pick', () => {
		const html = picked('zh');
		expect(html).toContain('怎样做一个能把活干完的 agent');
		expect(html).toContain('A. Writer');
		// The work is in English, the note is in Chinese.
		expect(html).toContain('英文');
		expect(html).toContain('2026-11');
		expect(html).toContain('2026-12-30');
		expect(html).toContain(
			'https://web.archive.org/web/20261201000000/https://example.com/first-article',
		);
	});

	it.each([
		['zh', '怎样做一个能把活干完的 agent'],
		['en', 'How to build an agent that finishes the job'],
	])('links the title of the %s pick to the work itself', (lang, title) => {
		const html = pickOf(picked(lang), 'first-article');
		// The address of the work is inside the address of its archive, so
		// the link of the title has to be found by its own href: the whole
		// page would answer for the address of the work even if the title
		// were not a link at all.
		expect(html).toContain(`<a href="https://example.com/first-article">${title}</a>`);
		// The archive of the work is a link as well.
		expect(html).toContain(
			'href="https://web.archive.org/web/20261201000000/https://example.com/first-article"',
		);
	});

	it('links the translation of a pick when the pick has one', () => {
		const html = pickOf(picked('zh'), 'first-article');
		expect(html).toContain('<a href="https://example.com/first-article-zh">译者甲</a>');
		// The English note of the same work has no translation.
		expect(pickOf(picked('en'), 'first-article')).not.toContain(
			'href="https://example.com/first-article-zh"',
		);
	});

	it('shows the note of a pick as plain text, with no labels in it', () => {
		const html = picked('zh');
		expect(html).toContain('一篇讲 agent 怎么搭的文章，从头到尾读了一遍。');
		expect(html).toContain('里面的例子都是 Python，换别的语言要自己改。');
		expect(html).toContain('我们和它的关系');
		expect(html).toContain('我们自己照着做过一次。');
		expect(html).not.toContain('值得读的理由');
		expect(html).not.toContain('要注意的地方');
	});

	it('shows the reading time and the translation when the pick has them', () => {
		const html = picked('zh');
		expect(html).toContain('18 分钟');
		expect(html).toContain('译本');
		expect(html).toContain('译者甲');
		expect(html).toContain('https://example.com/first-article-zh');
	});

	it('leaves out what a pick does not have', () => {
		const html = picked('zh');
		// The second pick has no reading time, no translation and no stake.
		const second = html.slice(html.indexOf('id="pick-second-article"'));
		expect(second).not.toContain('分钟');
		expect(second).not.toContain('译本');
		expect(second).not.toContain('我们和它的关系');
	});

	it('shows the picks in English too', () => {
		const html = picked('en');
		expect(html).toContain('How to build an agent that finishes the job');
		expect(html).toContain('Our stake');
		expect(html).toContain('18 min');
		// The second work is in Chinese, the note is in English.
		expect(html).toContain('Chinese');
	});

	it('shows the number of picks and no sources section when the entry has no sources', () => {
		const html = picked('zh');
		expect(html).toContain('<a href="#picks">2 个推荐</a>');
		expect(html).not.toContain('id="sources"');
		// The facts line counts the picks and nothing else: there is no
		// source to count, and no link to a section that is not there.
		expect(html).not.toContain('个出处');
		expect(html).not.toContain('href="#sources"');
	});
});

describe('the build that refuses', () => {
	it('refuses a pick without a field it cannot do without', () => {
		const contentDir = copyFixtures();
		breakEntry(path.join(contentDir, 'picks'), 'zh', 'first-article', (data) => {
			delete data.summary;
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('picks/zh/first-article.md');
		expect(build.output).toContain('frontmatter.summary');
	});

	it('refuses an entry that names a pick missing in its own language', () => {
		const contentDir = copyFixtures();
		// The work has a note in English, but not in Chinese.
		rmSync(path.join(contentDir, 'picks', 'zh', 'first-article.md'));

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('zh/picked.md');
		expect(build.output).toContain('frontmatter.picks');
		expect(build.output).toContain('first-article');
	});

	it('refuses an entry that names the same pick twice', () => {
		const contentDir = copyFixtures();
		breakEntry(contentDir, 'zh', 'picked', (data) => {
			data.picks = [
				{ heading: '先读这一篇', items: ['first-article'] },
				{ heading: '再读这些', items: ['first-article'] },
			];
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('zh/picked.md');
		expect(build.output).toContain('frontmatter.picks');
		expect(build.output).toContain('first-article');
	});

	it('refuses an entry with neither sources nor picks', () => {
		const contentDir = copyFixtures();
		breakEntry(contentDir, 'zh', 'picked', (data) => {
			delete data.picks;
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('zh/picked.md');
		expect(build.output).toContain('frontmatter.sources');
	});

	it('refuses an entry whose groups of picks are all empty', () => {
		const contentDir = copyFixtures();
		breakEntry(contentDir, 'zh', 'picked', (data) => {
			data.picks = [
				{ heading: '先读这一篇', items: [] },
				{ heading: '再读这些', items: [] },
			];
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('zh/picked.md');
		expect(build.output).toContain('frontmatter.picks');
	});
});

describe('the topic pages', () => {
	it('puts the "start here" pages first, then the other pages, then the picks on no page', () => {
		const html = page('zh', 'topic', 'understand', 'index.html');
		const start = html.indexOf('/zh/what-is-an-agent/');
		const other = html.indexOf('/zh/context-window/');
		const pick = html.indexOf('id="pick-loose-article"');
		expect(start).toBeGreaterThan(-1);
		expect(start).toBeLessThan(other);
		expect(other).toBeLessThan(pick);
	});

	it('shows the whole note of a pick that is on no page', () => {
		const html = page('zh', 'topic', 'understand', 'index.html');
		expect(html).toContain('id="pick-loose-article"');
		expect(html).toContain('作者自己最长也只跑过一天。');
		expect(html).toContain('一篇还没有被站内任何页面推荐的文章。');
	});

	it('shows no pick that a page of the site already shows', () => {
		// `first-article` is on the page of the entry `picked`.
		const html = page('zh', 'topic', 'understand', 'index.html');
		expect(html).not.toContain('id="pick-first-article"');
	});

	it('has no page in a language where the topic has nothing', () => {
		// `safety` has a page in English only.
		expect(() => page('zh', 'topic', 'safety', 'index.html')).toThrow();
	});

	it('sends the language switch to the same topic, or to the home of that language', () => {
		expect(page('zh', 'topic', 'understand', 'index.html')).toContain('href="/en/topic/understand/"');
		const one = page('en', 'topic', 'safety', 'index.html');
		expect(one).toContain('href="/zh/"');
		expect(one).not.toContain('href="/zh/topic/safety/"');
	});

	it('shows the topic of an entry and links to the page of the topic', () => {
		const html = page('en', 'what-is-an-agent', 'index.html');
		expect(html).toContain('href="/en/topic/understand/"');
		expect(html).toContain('Understand it');
	});

	it('leaves out a "start here" page that has no translation', () => {
		// `everyday` is in English only, so the Chinese page of the topic
		// has no "start here" list at all.
		const en = page('en', 'topic', 'everyday', 'index.html');
		expect(en).toContain('Start here');
		expect(en).toContain('What you can do without writing code');
		const zh = page('zh', 'topic', 'everyday', 'index.html');
		expect(zh).not.toContain('Start here');
		expect(zh).toContain('不写代码的人，一天能做什么');
	});
});

describe('a pick that only one language names', () => {
	// A pick is written for the reader of one language, and a page names
	// the pick of its own language only. A pick that no page of a language
	// names is a pick on no page there.
	const contentDir = copyFixtures();
	let outDir = '';

	beforeAll(() => {
		// The pick is in both languages, but only the English page names
		// it.
		for (const lang of ['en', 'zh'] as const) {
			writePick(contentDir, lang, 'named-in-english', {
				title: lang === 'en' ? 'A work about agents' : '一篇讲 agent 的文章',
				author: 'A person',
				url: `https://example.com/named-in-english-${lang}`,
				archive: `https://web.archive.org/web/1/https://example.com/named-in-english-${lang}`,
				language: lang,
				published: '2026-11',
				topic: 'understand',
				level: 'user',
				kind: 'guide',
				summary: 'What the reader gets.',
				checked: new Date('2026-12-30'),
				added: new Date('2026-12-30'),
			});
		}
		breakEntry(contentDir, 'en', 'picked', (data) => {
			data.picks = [{ heading: 'Read this one first', items: ['named-in-english'] }];
		});
		rewriteEntry(contentDir, 'en', 'picked', (text) => text.split('\n---\n')[0] + '\n---\n  \n');

		const build = buildSite(contentDir);
		expect(build.ok, build.output).toBe(true);
		outDir = build.outDir;
	});

	it('offers only the note for editing when the entry has no body', () => {
		const html = pageOf(outDir, 'en', 'picked', 'index.html');
		expect(html.split(editBase)).toHaveLength(2);
		expect(html).toContain('/picks/en/named-in-english.md"');
	});

	it('shows it as a pick on no page in the language that names it nowhere', () => {
		// The English page of `picked` names it, so the English topic page
		// does not list it again.
		const en = pageOf(outDir, 'en', 'topic', 'understand', 'index.html');
		expect(en).not.toContain('id="pick-named-in-english"');
		// No Chinese page names it, so it is a pick on no page there.
		const zh = pageOf(outDir, 'zh', 'topic', 'understand', 'index.html');
		expect(zh).toContain('id="pick-named-in-english"');
	});
});

describe('the day a thing was added', () => {
	it('orders a topic by the day it was added, not by the day it was checked', () => {
		const contentDir = copyFixtures();
		// The two pages were added in one order and checked in the other.
		const sources = [
			{
				title: 'A source',
				author: 'A person',
				url: 'https://example.com/source',
				archive: 'https://web.archive.org/web/1/https://example.com/source',
			},
		];
		writeEntry(contentDir, 'zh', 'recheck-a', {
			title: 'Added early, checked late',
			summary: 'A page of the fixtures.',
			topic: 'understand',
			sources,
			checked: new Date('2026-12-30'),
			added: new Date('2026-12-01'),
		});
		writeEntry(contentDir, 'zh', 'recheck-b', {
			title: 'Added late, checked early',
			summary: 'A page of the fixtures.',
			topic: 'understand',
			sources,
			checked: new Date('2026-12-05'),
			added: new Date('2026-12-20'),
		});

		const build = buildSite(contentDir);
		expect(build.ok, build.output).toBe(true);
		const html = pageOf(build.outDir, 'zh', 'topic', 'understand', 'index.html');
		// `recheck-b` was added later, so it comes first, even though it was
		// checked earlier.
		expect(html.indexOf('/zh/recheck-b/')).toBeGreaterThan(-1);
		expect(html.indexOf('/zh/recheck-b/')).toBeLessThan(html.indexOf('/zh/recheck-a/'));
	});
});

describe('the order of a topic', () => {
	// The order of a topic is the order of the hand for the pages of "start
	// here", and the day a thing was added for the rest. A topic with one
	// page of "start here" and one pick on no page cannot tell the two
	// apart.
	const contentDir = copyFixtures();
	let outDir = '';

	beforeAll(() => {
		// Two pages of "start here", in the order the hand puts them. The
		// file names go the other way, so a list that sorts them by name
		// shows them the wrong way round.
		breakTopics(contentDir, (topics) => {
			const topic = topics.topics.find((candidate) => candidate.id === 'everyday');
			topic!.start = ['zeta-start', 'alpha-start'];
		});
		const sources = [
			{
				title: 'A source',
				author: 'A person',
				url: 'https://example.com/source',
				archive: 'https://web.archive.org/web/1/https://example.com/source',
			},
		];
		for (const slug of ['zeta-start', 'alpha-start']) {
			writeEntry(contentDir, 'zh', slug, {
				title: `The page ${slug}`,
				summary: 'A page of the fixtures.',
				topic: 'everyday',
				sources,
				checked: new Date('2026-12-30'),
				added: new Date('2026-12-30'),
			});
		}
		// Four picks on no page: one newer, two on the same day, and one
		// older. The two of the same day fall back to the file name.
		for (const [slug, added] of [
			['loose-new', '2026-12-20'],
			['loose-tie-a', '2026-12-10'],
			['loose-tie-b', '2026-12-10'],
			['loose-old', '2026-01-01'],
		]) {
			writePick(contentDir, 'zh', slug, {
				title: `The pick ${slug}`,
				author: 'A person',
				url: `https://example.com/${slug}`,
				archive: `https://web.archive.org/web/1/https://example.com/${slug}`,
				language: 'zh',
				published: '2026-11',
				topic: 'everyday',
				level: 'user',
				kind: 'guide',
				summary: 'What the reader gets.',
				checked: new Date('2026-12-30'),
				added: new Date(added),
			});
		}
		// Enough things for a second list page.
		for (let index = 0; index < 26; index += 1) {
			writeEntry(contentDir, 'zh', `filler-${String(index).padStart(2, '0')}`, {
				title: `Filler ${index}`,
				summary: 'A page of the fixtures.',
				topic: 'everyday',
				sources,
				checked: new Date('2026-12-30'),
				added: new Date('2026-12-30'),
			});
		}

		const build = buildSite(contentDir);
		expect(build.ok, build.output).toBe(true);
		outDir = build.outDir;
	});

	const topicPage = (...parts: string[]) => pageOf(outDir, 'zh', 'topic', 'everyday', ...parts);

	it('puts the pages of "start here" in the order of the hand', () => {
		const html = topicPage('index.html');
		expect(html.indexOf('/zh/zeta-start/')).toBeGreaterThan(-1);
		expect(html.indexOf('/zh/zeta-start/')).toBeLessThan(html.indexOf('/zh/alpha-start/'));
	});

	it('puts the picks on no page newest first, and the file name settles a tie', () => {
		// The newest pick is the last thing on the first list page.
		const first = topicPage('index.html');
		expect(first.indexOf('id="pick-loose-new"')).toBeGreaterThan(-1);
		expect(first).not.toContain('id="pick-loose-tie-a"');
		// The rest are on the next list page: the two of the same day
		// first, by their file names, and the oldest last.
		const second = topicPage('page', '2', 'index.html');
		expect(second.indexOf('id="pick-loose-tie-a"')).toBeGreaterThan(-1);
		expect(second.indexOf('id="pick-loose-tie-a"')).toBeLessThan(
			second.indexOf('id="pick-loose-tie-b"'),
		);
		expect(second.indexOf('id="pick-loose-tie-b"')).toBeLessThan(
			second.indexOf('id="pick-loose-old"'),
		);
	});
});

describe('a topic with more than thirty things', () => {
	// The topic pages of the site will hold thousands of things, so the
	// thirty of a list page have to be enough to write a test with.
	const contentDir = copyFixtures();
	let manyOutDir = '';

	beforeAll(() => {
		for (let index = 0; index < 35; index += 1) {
			writeEntry(contentDir, 'en', `page-${String(index).padStart(2, '0')}`, {
				title: `Page ${index}`,
				summary: 'A page of the fixtures.',
				topic: 'understand',
				sources: [
					{
						title: 'A source',
						author: 'A person',
						url: 'https://example.com/source',
						archive: 'https://web.archive.org/web/1/https://example.com/source',
					},
				],
				checked: new Date('2026-12-30'),
				added: new Date('2026-12-30'),
			});
		}
		const build = buildSite(contentDir);
		expect(build.ok, build.output).toBe(true);
		manyOutDir = build.outDir;
	});

	const many = (...parts: string[]) => pageOf(manyOutDir, ...parts);

	it('holds the first thirty things on the page of the topic', () => {
		const html = many('en', 'topic', 'understand', 'index.html');
		// The "start here" page comes first, then the other pages in the
		// order of their file names, because they were all added on the
		// same day.
		expect(html.indexOf('/en/what-is-an-agent/')).toBeLessThan(html.indexOf('/en/page-00/'));
		expect(html.indexOf('/en/page-00/')).toBeLessThan(html.indexOf('/en/page-01/'));
		expect(html).toContain('href="/en/topic/understand/page/2/"');
		expect(html).toContain('/en/page-28/');
		expect(html).not.toContain('/en/page-29/');
	});

	it('shows the latest additions on the home page, not the whole list', () => {
		const html = many('en', 'index.html');
		// The language has many more pages and picks on no page; the home
		// page shows ten of them. They were all added on the same day, so
		// the file name decides the order.
		expect(latestItems(html)).toHaveLength(10);
		expect(html).toContain('/en/page-06/');
		expect(html).not.toContain('/en/page-07/');
	});

	it('holds the rest of the topic on the next list page', () => {
		const html = many('en', 'topic', 'understand', 'page', '2', 'index.html');
		expect(html).toContain('/en/page-29/');
		expect(html).toContain('/en/page-34/');
		expect(html).toContain('id="pick-loose-article"');
		expect(html).not.toContain('/en/page-28/');
	});
});

describe('the build that refuses a topic', () => {
	it('refuses an entry of an unknown topic', () => {
		const build = buildBroken((data) => {
			data.topic = 'whatever';
		});
		expect(build.ok).toBe(false);
		expect(build.output).toContain('what-is-an-agent.md');
		expect(build.output).toContain('frontmatter.topic');
	});

	it('refuses an entry without the day it was added', () => {
		const build = buildBroken((data) => {
			delete data.added;
		});
		expect(build.ok).toBe(false);
		expect(build.output).toContain('what-is-an-agent.md');
		expect(build.output).toContain('frontmatter.added');
	});

	it('refuses a page that names a pick the other language has only', () => {
		const contentDir = copyFixtures();
		// The pick is in English only.
		writePick(contentDir, 'en', 'english-only', {
			title: 'A work in English only',
			author: 'A person',
			url: 'https://example.com/english-only',
			archive: 'https://web.archive.org/web/1/https://example.com/english-only',
			language: 'en',
			published: '2026-11',
			topic: 'understand',
			level: 'user',
			kind: 'guide',
			summary: 'What the reader gets.',
			checked: new Date('2026-12-30'),
			added: new Date('2026-12-30'),
		});
		breakEntry(contentDir, 'zh', 'picked', (data) => {
			data.picks = [{ heading: '先读这些', items: ['english-only'] }];
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('english-only');
		expect(build.output).toContain('is not a pick in zh');
	});

	it('refuses the retired group of an entry', () => {
		const build = buildBroken((data) => {
			data.group = 'basics';
		});
		expect(build.ok).toBe(false);
		expect(build.output).toContain('what-is-an-agent.md');
		expect(build.output).toContain('group');
	});

	it('refuses a pick of an unknown level', () => {
		const contentDir = copyFixtures();
		breakEntry(path.join(contentDir, 'picks'), 'zh', 'first-article', (data) => {
			data.level = 'wizard';
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('first-article.md');
		expect(build.output).toContain('frontmatter.level');
	});

	it('refuses a pick of an unknown kind', () => {
		const contentDir = copyFixtures();
		breakEntry(path.join(contentDir, 'picks'), 'zh', 'first-article', (data) => {
			data.kind = 'blogpost';
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('first-article.md');
		expect(build.output).toContain('frontmatter.kind');
	});

	it('refuses a pick of an unknown topic', () => {
		const contentDir = copyFixtures();
		breakEntry(path.join(contentDir, 'picks'), 'zh', 'first-article', (data) => {
			data.topic = 'whatever';
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('first-article.md');
		expect(build.output).toContain('frontmatter.topic');
	});

	it('refuses a pick without the day it was added', () => {
		const contentDir = copyFixtures();
		breakEntry(path.join(contentDir, 'picks'), 'zh', 'first-article', (data) => {
			delete data.added;
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('first-article.md');
		expect(build.output).toContain('frontmatter.added');
	});

	it('refuses a page that names more than seven picks', () => {
		const contentDir = copyFixtures();
		const items = Array.from({ length: 8 }, (_, index) => `pick-${index}`);
		for (const item of items) {
			writePick(contentDir, 'zh', item, {
				title: `A work ${item}`,
				author: 'A person',
				url: `https://example.com/${item}`,
				archive: `https://web.archive.org/web/1/https://example.com/${item}`,
				language: 'zh',
				published: '2026-11',
				topic: 'understand',
				level: 'user',
				kind: 'guide',
				summary: 'What the reader gets.',
				checked: new Date('2026-12-30'),
				added: new Date('2026-12-30'),
			});
		}
		breakEntry(contentDir, 'zh', 'picked', (data) => {
			data.picks = [{ heading: '先读这些', items }];
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('picked.md');
		expect(build.output).toContain('frontmatter.picks');
		expect(build.output).toContain('at most 7 picks');
	});

	it('refuses a topic that puts more than five pages in front', () => {
		const contentDir = copyFixtures();
		for (const slug of ['page-a', 'page-b', 'page-c']) {
			writeEntry(contentDir, 'zh', slug, {
				title: 'A page',
				summary: 'A page of the fixtures.',
				topic: 'understand',
				sources: [
					{
						title: 'A source',
						author: 'A person',
						url: 'https://example.com/source',
						archive: 'https://web.archive.org/web/1/https://example.com/source',
					},
				],
				checked: new Date('2026-12-30'),
				added: new Date('2026-12-30'),
			});
		}
		breakTopics(contentDir, (topics) => {
			const topic = topics.topics.find((candidate) => candidate.id === 'understand');
			topic!.start = ['what-is-an-agent', 'context-window', 'picked', 'page-a', 'page-b', 'page-c'];
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('topics.json');
		expect(build.output).toContain('at most 5');
	});

	it('refuses a start page that is a page of another topic', () => {
		const contentDir = copyFixtures();
		breakTopics(contentDir, (topics) => {
			const topic = topics.topics.find((candidate) => candidate.id === 'understand');
			// `first-terminal-agent` belongs to the topic `start`.
			topic!.start = ['first-terminal-agent'];
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('topics.json');
		expect(build.output).toContain('first-terminal-agent');
	});

	it('refuses a start page whose translation is in another topic', () => {
		const contentDir = copyFixtures();
		// The English page of `what-is-an-agent` is in the topic
		// `understand`, the Chinese one in the topic `choose`. The English
		// one matches, so the Chinese one would vanish from the list of the
		// topic without a word.
		breakEntry(contentDir, 'zh', 'what-is-an-agent', (data) => {
			data.topic = 'choose';
		});
		breakTopics(contentDir, (topics) => {
			const topic = topics.topics.find((candidate) => candidate.id === 'understand');
			topic!.start = ['what-is-an-agent'];
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('topics.json');
		expect(build.output).toContain('what-is-an-agent');
		expect(build.output).toContain('zh/what-is-an-agent.md');
	});

	it('refuses the same address twice in one language', () => {
		const contentDir = copyFixtures();
		writePick(contentDir, 'zh', 'the-same-again', {
			title: 'The same work',
			author: 'A. Writer',
			url: 'https://example.com/first-article',
			archive: 'https://web.archive.org/web/1/https://example.com/first-article',
			language: 'en',
			published: '2026-11',
			topic: 'understand',
			level: 'user',
			kind: 'guide',
			summary: 'What the reader gets.',
			checked: new Date('2026-12-30'),
			added: new Date('2026-12-30'),
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('the-same-again.md');
		expect(build.output).toContain('frontmatter.url');
	});

	it('refuses an entry named "topic", because the topic pages have that name', () => {
		const contentDir = copyFixtures();
		writeEntry(contentDir, 'zh', 'topic', {
			title: '主题',
			summary: '主题',
			topic: 'understand',
			sources: [
				{
					title: 'A source',
					author: 'A person',
					url: 'https://example.com/source',
					archive: 'https://web.archive.org/web/1/https://example.com/source',
				},
			],
			checked: new Date('2026-12-30'),
			added: new Date('2026-12-30'),
		});

		const build = buildSite(contentDir);

		expect(build.ok).toBe(false);
		expect(build.output).toContain('topic.md');
		expect(build.output).toContain('file name');
	});
});

describe('the published entries', () => {
	// The site of the repository, not the fixtures.
	const published = path.join(PROJECT_ROOT, 'content');
	let publishedOutDir = '';

	beforeAll(() => {
		const build = buildSite(published);
		expect(build.ok, build.output).toBe(true);
		publishedOutDir = build.outDir;
	});

	const withoutPicks = ['check-done', 'context-window', 'tokens-and-quota', 'what-it-can-touch'];
	const entries = [...withoutPicks, 'what-is-an-agent'];

	it('links published entries to their Markdown files in the repository', () => {
		checkEditFiles(publishedOutDir);
		for (const lang of ['zh', 'en']) {
			for (const slug of entries) {
				const html = pageOf(publishedOutDir, lang, slug, 'index.html');
				expect(html).toContain(`href="${editBase}content/${lang}/${slug}.md"`);
			}
		}
	});

	it.each(entries)('keeps the address of the %s entry', (slug) => {
		const pages = listPages(publishedOutDir);
		for (const lang of ['zh', 'en']) {
			expect(pages).toContain(`/${lang}/${slug}/index.html`);
		}
	});

	it.each(withoutPicks)('shows nothing of the picks on the %s entry', (slug) => {
		for (const lang of ['zh', 'en']) {
			const html = pageOf(publishedOutDir, lang, slug, 'index.html');
			expect(html).not.toContain('id="picks"');
			expect(html).not.toContain('id="pick-');
			expect(html).not.toContain('href="#picks"');
			// The facts line and the sources of the entry are the ones
			// before the picks came.
			expect(html).toContain('id="sources"');
			expect(html).toContain('<a href="#sources">');
			expect(html).not.toContain('个推荐');
			const facts = html.match(/<p class="facts">[\s\S]*?<\/p>/)?.[0] ?? '';
			expect(facts).toContain('href="#sources"');
			expect(facts).not.toContain('href="#picks"');
		}
	});

	it.each(['zh', 'en'])('shows every pick of the what-is-an-agent entry in %s', (lang) => {
		const html = pageOf(publishedOutDir, lang, 'what-is-an-agent', 'index.html');
		const file = path.join(published, lang, 'what-is-an-agent.md');
		const groups = parseEntry(readFileSync(file, 'utf8')).data.picks as { items: string[] }[];
		const listed = groups.flatMap((group) => group.items);
		expect(listed.length).toBeGreaterThan(0);
		for (const pick of listed) {
			expect(html).toContain(`id="pick-${pick}"`);
		}
		const facts = html.match(/<p class="facts">[\s\S]*?<\/p>/)?.[0] ?? '';
		expect(facts).toContain('href="#picks"');
	});
});

describe('the header and the footer', () => {
	it('puts the site name and the language switch on every page', () => {
		for (const file of listPages(outDir)) {
			const html = page(file);
			expect(html, file).toContain('<header class="site-header">');
			expect(html, file).toContain('class="site-name"');
			expect(html, file).toContain('class="site-switch"');
			expect(html, file).toContain('<footer class="site-footer">');
		}
	});

	it('sends the site name to the home of the language of the page', () => {
		expect(page('zh', 'index.html')).toContain('<a class="site-name" href="/zh/">');
		expect(page('en', 'index.html')).toContain('<a class="site-name" href="/en/">');
		expect(page('index.html')).toContain('<a class="site-name" href="/zh/">');
	});

	it('sends the language switch to the same entry in the other language', () => {
		expect(page('zh', 'what-is-an-agent', 'index.html')).toContain(
			'<a href="/en/what-is-an-agent/" hreflang="en" lang="en" data-lang="en">',
		);
		expect(page('en', 'what-is-an-agent', 'index.html')).toContain(
			'<a href="/zh/what-is-an-agent/" hreflang="zh" lang="zh" data-lang="zh">',
		);
	});

	it('sends the language switch to the other home when the entry has no counterpart', () => {
		expect(page('zh', 'context-window', 'index.html')).toContain(
			'<a href="/en/" hreflang="en" lang="en" data-lang="en">',
		);
	});

	it('links the footer to About, the feed, the repository, a mistake and the license', () => {
		const html = page('zh', 'index.html');
		expect(html).toContain('href="/zh/about/"');
		expect(html).toContain('href="/zh/rss.xml"');
		expect(html).toContain('href="https://github.com/BETA-PERSONAL/agentera"');
		expect(html).toContain('href="https://github.com/BETA-PERSONAL/agentera/issues/new?title=');
		expect(html).toContain('href="https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode"');
	});

	it('puts the address of the entry in the title of the new issue', () => {
		const title = encodeURIComponent(
			'Report a mistake: https://agentera.link/en/said-done/',
		);
		const html = page('en', 'said-done', 'index.html');
		expect(html).toContain(`issues/new?title=${title}`);
	});

	it('fills the new issue of the footer with the address of the page', () => {
		const html = page('zh', 'index.html');
		const found = /href="(https:\/\/github\.com\/BETA-PERSONAL\/agentera\/issues\/new[^"]*)"/.exec(
			html,
		);
		expect(found).not.toBeNull();
		const url = new URL((found as RegExpExecArray)[1].replace(/&amp;/g, '&'));
		expect(url.searchParams.get('title')).toBe('报告错误: https://agentera.link/zh/');
		// No text was selected, so the body asks where the mistake is.
		expect(url.searchParams.get('body')).toBe(
			'页面: https://agentera.link/zh/\n\n哪里不对:\n',
		);
	});
});

describe('the button that reports the text the reader selected', () => {
	it('is on every page, in the language of the page', () => {
		for (const file of listPages(outDir)) {
			const html = pageOf(outDir, ...parts(file));
			expect(html, file).toContain('id="report-selection"');
			// The button waits for a selection.
			expect(html, file).toMatch(/id="report-selection"[^>]*hidden/);
			expect(html, file).toContain(langOf(file) === 'en' ? 'Report this' : '报告这段');
		}
	});

	it('is written into the page, so the site asks for no script file', () => {
		for (const file of listPages(outDir)) {
			const html = pageOf(outDir, ...parts(file));
			expect(html, file).toContain('<script type="module">');
		}
	});
});

describe('the trust facts under the title', () => {
	it('puts the summary and the facts before the body', () => {
		const html = page('en', 'said-done', 'index.html');
		expect(html.indexOf('class="summary"')).toBeLessThan(html.indexOf('<article>'));
		expect(html.indexOf('class="facts"')).toBeLessThan(html.indexOf('<article>'));
	});

	it('shows the checked date and the number of sources', () => {
		const html = page('en', 'said-done', 'index.html');
		expect(html).toContain('Last checked: 2026-12-30');
		expect(html).toContain('<a href="#sources">1 source</a>');
		expect(html).toContain('id="sources"');
	});

	it('counts the sources of the entry', () => {
		expect(page('zh', 'what-is-an-agent', 'index.html')).toContain(
			'<a href="#sources">2 个出处</a>',
		);
	});
});

describe('the about pages', () => {
	it('renders both languages from the Markdown files of the repository', () => {
		const zh = page('zh', 'about', 'index.html');
		expect(zh).toContain('三个承诺');
		expect(zh).toContain('谁在写');
		expect(zh).toContain('一页怎么核对');
		expect(zh).toContain('怎么投稿');

		const en = page('en', 'about', 'index.html');
		expect(en).toContain('Three promises');
		expect(en).toContain('Who makes it');
		expect(en).toContain('How a page is checked');
		expect(en).toContain('How to contribute');
	});

	it('sends the language switch to the About page of the other language', () => {
		expect(page('zh', 'about', 'index.html')).toContain('<a href="/en/about/" hreflang="en"');
	});
});

describe('the stylesheet', () => {
	const css = () => readStyles(outDir, 'zh', 'index.html');

	it('keeps every text colour at 4.5:1 against the surface it sits on', () => {
		const { light, dark } = readThemeVariables(css());
		const themes: [string, Record<string, string>][] = [
			['light', light],
			['dark', dark],
		];
		for (const [name, theme] of themes) {
			for (const colour of ['fg', 'muted', 'link']) {
				for (const surface of ['bg', 'panel']) {
					const ratio = contrastRatio(theme[`--${colour}`], theme[`--${surface}`]);
					expect(ratio, `${colour} on ${surface}, ${name}`).toBeGreaterThanOrEqual(4.5);
				}
			}
		}
	});

	it('sets the body text at 17 pixels or more', () => {
		const { light } = readThemeVariables(css());
		expect(parseFloat(light['--size-body']) * 16).toBeGreaterThanOrEqual(17);
	});

	it('puts the Latin families before the system font, for the English pages', () => {
		const { light } = readThemeVariables(css());
		const stack = light['--font-latin'];
		for (const family of [
			'Noto Sans',
			'Liberation Sans',
			'DejaVu Sans',
			'Segoe UI',
			'Helvetica Neue',
			'Arial',
			'Roboto',
		]) {
			expect(stack, family).toContain(family);
		}
		// `system-ui` and `sans-serif` both resolve to Noto Sans CJK on a
		// Linux box, so they have to come after the named Latin families.
		expect(stack.indexOf('Arial')).toBeLessThan(stack.indexOf('system-ui'));
		expect(stack.indexOf('Roboto')).toBeLessThan(stack.indexOf('system-ui'));
		expect(stack.indexOf('system-ui')).toBeLessThan(stack.indexOf('sans-serif'));
	});

	it('keeps a line within about 38 Chinese characters and 70 Latin letters', () => {
		const { light, dark } = readThemeVariables(css());
		expect(light['--measure']).toBe('34em');
		expect(light['--measure-en']).toBe('29em');
		// The dark theme changes the colours, not the measure.
		expect(dark['--bg']).not.toBe(light['--bg']);
	});

	it('gives the language by the attribute, so the code keeps its own font', () => {
		const style = css();
		// `:lang()` matches every element and is stronger than `code`, so the
		// code of a page would lose its own font. The rule has to name only
		// the elements that declare a language; the rest inherits from them.
		expect(style).not.toContain(':lang(');
		expect(style).toMatch(/\[lang=['"]?zh['"]?\]/);
		expect(style).toMatch(/\[lang=['"]?en['"]?\]/);
		// The body must not name a font of its own, or the English page would
		// get the Chinese one.
		expect(style).not.toMatch(/body\{[^}]*font-family/);
		// The code and the pre keep the monospace font.
		expect(style).toMatch(/code,\s*pre\{[^}]*font-family:\s*var\(--font-mono\)/);
	});
});

describe('the language home', () => {
	it('lists the topics that have content, in the order of the file', () => {
		const html = page('zh', 'index.html');
		expect(html).toContain('href="/zh/topic/understand/"');
		expect(html).toContain('href="/zh/topic/start/"');
		// A topic without content in this language has no page here.
		expect(html).not.toContain('href="/zh/topic/safety/"');
		expect(html.indexOf('/zh/topic/understand/')).toBeLessThan(html.indexOf('/zh/topic/start/'));
	});

	it('lists the latest additions', () => {
		const html = page('zh', 'index.html');
		expect(html).toContain('href="/zh/what-is-an-agent/"');
		expect(html).toContain('href="/zh/context-window/"');
	});

	it('shows a pick on no page as a title and one line', () => {
		const html = page('zh', 'index.html');
		expect(html).toContain('它用一个下午的阅读，说清 agent 擅长什么。');
		// The rest of the note is on the page of the topic.
		expect(html).not.toContain('作者自己最长也只跑过一天。');
		expect(html).not.toContain('id="pick-');
	});

	it('leaves out a pick that a page already shows', () => {
		const html = page('zh', 'index.html');
		expect(html).toContain('href="/zh/picked/"');
		expect(html).not.toContain('它讲清楚了 agent 和一段普通脚本差在哪里。');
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

	it('has the topic pages in the sitemap', () => {
		const sitemap = page('sitemap-0.xml');
		expect(sitemap).toContain('https://agentera.link/zh/topic/understand/');
		expect(sitemap).toContain('https://agentera.link/en/topic/start/');
		// A topic without content in a language has no page there.
		expect(sitemap).not.toContain('https://agentera.link/zh/topic/safety/');
	});

	it('runs only the script it ships, and loads nothing from another server', () => {
		for (const file of listPages(outDir)) {
			const html = page(file);
			// The script of the selection is written into the page: the site
			// asks for no script file.
			expect(html, file).not.toMatch(/<script[^>]*\ssrc=/);
			expect(html, file).not.toMatch(/<link[^>]*rel="stylesheet"[^>]*href="https?:/);
			expect(html, file).not.toMatch(/<img[^>]*src="https?:/);
			expect(html, file).not.toMatch(/<link[^>]*rel="preconnect"/);
		}
	});

	it('uses no font from another server and no analytics', () => {
		const css = readStyles(outDir, 'zh', 'index.html');
		expect(css).not.toContain('@import');
		expect(css).not.toContain('fonts.googleapis');
		for (const file of listPages(outDir)) {
			const html = page(file);
			expect(html, file).not.toContain('googletagmanager');
			expect(html, file).not.toContain('google-analytics');
		}
	});
});

describe('the privacy page', () => {
	it('exists in both languages, and the sitemap knows them', () => {
		expect(page('zh', 'privacy', 'index.html')).toContain('隐私说明');
		expect(page('en', 'privacy', 'index.html')).toContain('Privacy');
		const sitemap = page('sitemap-0.xml');
		expect(sitemap).toContain('https://agentera.link/zh/privacy/');
		expect(sitemap).toContain('https://agentera.link/en/privacy/');
	});

	it('is in the footer of every page, in the language of the page', () => {
		for (const file of listPages(outDir)) {
			const html = pageOf(outDir, ...parts(file));
			expect(html, file).toContain(`href="/${langOf(file)}/privacy/"`);
		}
	});

	it('says what the site collects, and that it asks for nothing', () => {
		expect(page('zh', 'privacy', 'index.html')).toContain('Cloudflare Web Analytics');
		expect(page('zh', 'privacy', 'index.html')).toContain('不设账号');
		expect(page('en', 'privacy', 'index.html')).toContain('Cloudflare Web Analytics');
		expect(page('en', 'privacy', 'index.html')).toContain('no accounts');
	});
});

describe('the site without a Google Analytics ID', () => {
	it('asks nothing, and loads nothing from Google', () => {
		for (const file of listPages(outDir)) {
			const html = pageOf(outDir, ...parts(file));
			expect(html, file).not.toContain('googletagmanager');
			expect(html, file).not.toContain('data-ga-id');
			expect(html, file).not.toContain('id="ga-question"');
			expect(html, file).not.toContain('data-ga=');
		}
	});

	it('says on the privacy page that Google Analytics is not in use', () => {
		expect(page('zh', 'privacy', 'index.html')).toContain('本站现在没有使用 Google Analytics。');
		expect(page('en', 'privacy', 'index.html')).toContain(
			'This site does not use Google Analytics.',
		);
	});

	it('says nothing about a choice the site does not ask for', () => {
		for (const file of ['zh', 'en']) {
			const html = page(file, 'privacy', 'index.html');
			// The site asks for the language of the reader, so the page
			// speaks of the browser that keeps it; it asks for no consent
			// of Google Analytics, and says nothing about one.
			expect(html, file).not.toContain('agentera:ga-consent');
			expect(html, file).not.toContain('id="ga-control"');
		}
		expect(page('zh', 'privacy', 'index.html')).not.toContain('你的选择');
		expect(page('zh', 'privacy', 'index.html')).not.toContain('在哪里改');
		expect(page('en', 'privacy', 'index.html')).not.toContain('Your choice');
		expect(page('en', 'privacy', 'index.html')).not.toContain('Where to change it');
	});
});

describe('the site with a Google Analytics ID', () => {
	beforeAll(() => {
		const build = buildSite(FIXTURE_CONTENT, undefined, {
			AGENTERA_GA_MEASUREMENT_ID: 'G-TEST123456',
		});
		expect(build.ok, build.output).toBe(true);
		gaOutDir = build.outDir;
	});

	it('asks on every page, in the language of the page', () => {
		for (const file of listPages(gaOutDir)) {
			const html = pageOf(gaOutDir, ...parts(file));
			const words = langOf(file) === 'en' ? ['Allow', 'Refuse'] : ['允许', '拒绝'];
			for (const word of words) {
				expect(html, file).toContain(word);
			}
			expect(html, file).toContain(`href="/${langOf(file)}/privacy/"`);
			// The question waits for the script: it ships hidden.
			expect(html, file).toMatch(/id="ga-question"[^>]*hidden/);
		}
	});

	it('never asks for the Google script from the HTML', () => {
		for (const file of listPages(gaOutDir)) {
			const html = pageOf(gaOutDir, ...parts(file));
			// The script is asked for by the script, after the reader allows
			// it. The HTML never carries a `src` of its own.
			expect(html, file).not.toMatch(/<script[^>]+src=/);
		}
	});

	it('offers the control on the privacy page, and says the permission', () => {
		const zh = pageOf(gaOutDir, 'zh', 'privacy', 'index.html');
		expect(zh).toContain('id="ga-control"');
		expect(zh).toContain('只有在你允许之后才会加载');
		expect(zh).toContain('localStorage');
		const en = pageOf(gaOutDir, 'en', 'privacy', 'index.html');
		expect(en).toContain('id="ga-control"');
		expect(en).toContain('only after you allow it');
		expect(en).toContain('localStorage');
	});
});

describe('the typographic quotes of the plain text', () => {
	it('gives the title and the summary the same quotes as the body', () => {
		const html = page('en', 'said-done', 'index.html');
		expect(html).toContain('<h1>It says it’s done</h1>');
		expect(html).toContain('<p class="summary">Don’t take “done” on trust.</p>');
		expect(html).toContain('<title>It says it’s done · Agentera</title>');
	});

	it('gives the feed the same quotes', () => {
		const feed = page('en', 'rss.xml');
		expect(feed).toContain('<title>It says it’s done</title>');
		expect(feed).toContain('<description>Don’t take “done” on trust.</description>');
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

	it('orders the items by the day they were added, and dates them by it', () => {
		const contentDir = copyFixtures();
		breakEntry(contentDir, 'zh', 'what-is-an-agent', (data) => {
			data.checked = new Date('2026-01-01');
			data.added = new Date('2026-12-30');
		});
		breakEntry(contentDir, 'zh', 'context-window', (data) => {
			data.checked = new Date('2026-12-30');
			data.added = new Date('2026-01-01');
		});

		const build = buildSite(contentDir);
		expect(build.ok, build.output).toBe(true);

		const feed = pageOf(build.outDir, 'zh', 'rss.xml');
		// The page that was added last comes first.
		expect(feed.indexOf('/zh/what-is-an-agent/')).toBeLessThan(feed.indexOf('/zh/context-window/'));
		// The date of an item is the day it was added, not the day it was
		// last checked. The two pages carry their two dates the other way
		// round, so the date of an item has to be read inside the item of
		// that link.
		const dates = feedDates(feed);
		expect(dates.get('https://agentera.link/zh/what-is-an-agent/')).toBe(
			'Wed, 30 Dec 2026 00:00:00 GMT',
		);
		expect(dates.get('https://agentera.link/zh/context-window/')).toBe(
			'Thu, 01 Jan 2026 00:00:00 GMT',
		);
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
	it('rejects the retired tried field', () => {
		const build = buildBroken((data) => {
			data.tried = { date: new Date('2026-12-29'), with: 'Tool', cost: 'Free' };
		});
		expect(build.ok).toBe(false);
		expect(build.output).toContain('what-is-an-agent.md');
		expect(build.output).toContain('tried');
	});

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

	it('fails and names the file and the field when an entry has an unknown topic', () => {
		const build = buildBroken((data) => {
			data.topic = 'whatever';
		});
		expect(build.ok).toBe(false);
		expect(build.output).toContain('what-is-an-agent.md');
		expect(build.output).toContain('frontmatter.topic');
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

describe('what the host serves beside the pages', () => {
	it('has its own page for an address that does not exist', () => {
		const html = page('404.html');
		expect(html).toContain('没有这一页');
		expect(html).toContain('There is no page here.');
		expect(page('sitemap-0.xml')).not.toContain('404');
	});

	it('names the sitemap in robots.txt, and the sitemap is there', () => {
		const sitemap = /^Sitemap: https:\/\/agentera\.link\/(\S+)$/m.exec(page('robots.txt'));
		expect(sitemap).not.toBeNull();
		expect(page(sitemap![1])).toContain('<sitemapindex');
	});

	it('has the icon every page links to', () => {
		expect(page('zh', 'index.html')).toContain('href="/favicon.svg"');
		expect(page('favicon.svg')).toContain('<svg');
	});
});

describe('the votes', () => {
	it('leaves an empty slot for the vote of every pick', () => {
		const html = page('zh', 'picked', 'index.html');
		expect(html).toContain('class="vote-slot" data-pick="first-article" hidden');
		expect(html).toContain('class="vote-slot" data-pick="second-article" hidden');
		// Without the browser there is no button and no number of votes.
		// The page is read as a browser reads it, so the script of the
		// vote does not fill the slot.
		const doc = dom('zh', 'picked', 'index.html');
		expect(doc.querySelectorAll('.vote-slot')).toHaveLength(2);
		expect(doc.querySelector('.vote-button')).toBeNull();
		expect(doc.querySelector('[aria-pressed]')).toBeNull();
		expect(doc.querySelector('.vote-count')).toBeNull();
	});

	it('leaves a hidden list of the most liked picks on the home page', () => {
		expect(page('zh', 'index.html')).toContain('<section id="most-liked" hidden>');
		expect(page('zh', 'index.html')).toContain('最近最受欢迎');
		expect(page('en', 'index.html')).toContain('Most liked lately');
	});

	it('publishes the picks of the site with the page they are on', () => {
		const picks = JSON.parse(page('picks.json')) as {
			slug: string;
			lang: string;
			title: string;
			href: string;
		}[];
		expect(picks.length).toBeGreaterThan(0);
		for (const pick of picks) {
			expect(pick.title).not.toBe('');
			const [where, anchor] = pick.href.split('#');
			expect(where.startsWith(`/${pick.lang}/`)).toBe(true);
			const html = pageOf(outDir, ...where.replace(/^\//, '').split('/'), 'index.html');
			expect(html).toContain(`id="${anchor}"`);
		}
	});

	it('gives the same name to a pick in both languages, so both share the count', () => {
		const picks = JSON.parse(page('picks.json')) as {
			slug: string;
			lang: string;
		}[];
		const zh = picks.filter((pick) => pick.lang === 'zh').map((pick) => pick.slug);
		const en = picks.filter((pick) => pick.lang === 'en').map((pick) => pick.slug);
		expect(zh.filter((slug) => en.includes(slug)).length).toBeGreaterThan(0);
	});

	it('says what a vote keeps, in both languages', () => {
		expect(page('zh', 'privacy', 'index.html')).toContain('地址本身从不记下');
		expect(page('zh', 'privacy', 'index.html')).toContain('三十天');
		expect(page('en', 'privacy', 'index.html')).toContain('The address itself is never kept');
		expect(page('en', 'privacy', 'index.html')).toContain('thirty days');
	});

	it('says that a vote keeps the pick, the time and the hash', () => {
		// The row holds the time of the vote to the millisecond, so the
		// page says the date and the time, not the day alone.
		expect(page('zh', 'privacy', 'index.html')).toContain('这条推荐');
		expect(page('zh', 'privacy', 'index.html')).toContain('投票的日期和时间');
		expect(page('zh', 'privacy', 'index.html')).toContain('哈希值');
		expect(page('en', 'privacy', 'index.html')).toContain('keeps the pick');
		expect(page('en', 'privacy', 'index.html')).toContain(
			'the date and the time of the vote',
		);
		expect(page('en', 'privacy', 'index.html')).toContain('a hash made of that pick');
	});
});
