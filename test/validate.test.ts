import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FIXTURE_CONTENT, readEntry } from './helpers';
import {
	validateEntries,
	validatePicks,
	type EntryRecord,
	type PickRecord,
} from '../src/lib/validate';
import { validateTopicPages, type Topic } from '../src/lib/topics';

/**
 * One fixture file, read as the record the validator sees.
 *
 * The entries live in the fixture directory itself and the picks in the
 * `picks` directory of the same, so the base directory says which kind of
 * file is read and the type says what is expected of it.
 */
function record<R extends { id: string; file: string; data: unknown }>(
	base: string,
	lang: string,
	slug: string,
): R {
	const file = path.join(base, lang, `${slug}.md`);
	const { data, body } = readEntry(file);
	return { id: `${lang}/${slug}`, file, data: data as R['data'], note: body } as unknown as R;
}

function entryRecord(lang: string, slug: string): EntryRecord {
	return record<EntryRecord>(FIXTURE_CONTENT, lang, slug);
}

function pickRecord(lang: string, slug: string): PickRecord {
	return record<PickRecord>(path.join(FIXTURE_CONTENT, 'picks'), lang, slug);
}

/**
 * The topics of the fixtures.
 *
 * The validator does not read the file of the topics itself: the topics it
 * knows are given to it, so that the rules stay in one place.
 */
const TOPIC_IDS: string[] = (
	JSON.parse(readFileSync(path.join(FIXTURE_CONTENT, 'topics.json'), 'utf8')) as {
		topics: { id: string }[];
	}
).topics.map((topic) => topic.id);

function records(): EntryRecord[] {
	return [
		entryRecord('zh', 'what-is-an-agent'),
		entryRecord('zh', 'context-window'),
		entryRecord('zh', 'first-terminal-agent'),
		entryRecord('en', 'what-is-an-agent'),
		entryRecord('en', 'first-terminal-agent'),
	];
}

function pickRecords(): PickRecord[] {
	return [
		pickRecord('zh', 'first-article'),
		pickRecord('zh', 'second-article'),
		pickRecord('en', 'first-article'),
		pickRecord('en', 'second-article'),
	];
}

/** A pick of the same language, with a file name and an address of its own. */
function pickOf(lang: string, slug: string, url: string, data: PickRecord['data']): PickRecord {
	return {
		id: `${lang}/${slug}`,
		file: path.join(FIXTURE_CONTENT, 'picks', lang, `${slug}.md`),
		data: { ...data, url },
		note: 'A note.',
	};
}

describe('the editorial rules the site refuses to build without', () => {
	it('accepts the sample entries', () => {
		expect(validateEntries(records(), pickRecords(), TOPIC_IDS)).toEqual([]);
	});

	it('refuses an entry without sources and without picks', () => {
		const entries = records();
		delete entries[0].data.sources;

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.sources');
	});

	it('accepts an entry with picks and without sources', () => {
		const entries = records();
		delete entries[0].data.sources;
		entries[0].data.picks = [{ heading: '先读这一篇', items: ['first-article'] }];

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toEqual([]);
	});

	it('refuses an entry whose groups of picks are all empty', () => {
		const entries = records();
		// A group with nothing in it recommends nothing, so the entry
		// recommends nothing at all.
		delete entries[0].data.sources;
		entries[0].data.picks = [
			{ heading: '先读这一篇', items: [] },
			{ heading: '再读这些', items: [] },
		];

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.picks');
	});

	it('refuses an entry that names a pick of another language', () => {
		const entries = records();
		// `second-article` has a note in Chinese, but not in English.
		const picks = pickRecords().filter((pick) => pick.id !== 'en/second-article');
		const english = entries.find((entry) => entry.id === 'en/what-is-an-agent');
		english!.data.picks = [{ heading: 'Read this one first', items: ['second-article'] }];

		const errors = validateEntries(entries, picks, TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('en/what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.picks');
	});

	it('refuses an entry that names the same pick twice', () => {
		const entries = records();
		const chinese = entries.find((entry) => entry.id === 'zh/what-is-an-agent');
		chinese!.data.picks = [
			{ heading: '先读这一篇', items: ['first-article'] },
			{ heading: '再读这些', items: ['first-article'] },
		];

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('zh/what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.picks');
	});

	it('refuses an entry without a checked date', () => {
		const entries = records();
		delete entries[0].data.checked;

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.checked');
	});

	it('refuses an entry without the day it was added', () => {
		const entries = records();
		delete entries[0].data.added;

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.added');
	});

	it('refuses an entry of an unknown topic', () => {
		const entries = records();
		entries[0].data.topic = 'whatever';

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.topic');
		expect(errors[0].message).toContain('whatever');
	});

	it('refuses a page that names more than seven picks', () => {
		const entries = records();
		const picks = pickRecords();
		const many = Array.from({ length: 8 }, (_, index) =>
			pickOf('zh', `pick-${index}`, `https://example.com/pick-${index}`, picks[0].data),
		);
		entries[0].data.picks = [
			{ heading: '先读这些', items: many.map((_, index) => `pick-${index}`) },
		];

		const errors = validateEntries(entries, [...picks, ...many], TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.picks');
		expect(errors[0].message).toContain('7 picks');
	});

	it('refuses an entry that relates to an entry that does not exist', () => {
		const entries = records();
		entries[0].data.related = ['check-done'];

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.related');
		expect(errors[0].message).toContain('check-done');
	});

	it('refuses an entry that relates to an entry of another language', () => {
		const entries = records();
		const english = entries.find((entry) => entry.id === 'en/what-is-an-agent');
		// `context-window` exists, but only in Chinese.
		english!.data.related = ['context-window'];

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('en/what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.related');
		expect(errors[0].message).toContain('context-window');
	});

	it('refuses an entry named "about", because the About page has that name', () => {
		const entries = records();
		entries.push({
			id: 'zh/about',
			file: path.join(FIXTURE_CONTENT, 'zh', 'about.md'),
			data: {
				title: '关于本站',
				summary: '关于本站',
				topic: 'understand',
				sources: [
					{
						title: 'A source',
						author: 'A person',
						url: 'https://example.com',
						archive: 'https://web.archive.org/web/1/https://example.com',
					},
				],
				checked: new Date(),
				added: new Date(),
			},
		});

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('about.md');
		expect(errors[0].field).toBe('file name');
		expect(errors[0].message).toContain('about');
	});

	it('refuses an entry named "privacy", because the privacy page has that name', () => {
		const entries = records();
		entries.push({
			id: 'zh/privacy',
			file: path.join(FIXTURE_CONTENT, 'zh', 'privacy.md'),
			data: {
				title: '隐私说明',
				summary: '隐私说明',
				topic: 'understand',
				sources: [
					{
						title: 'A source',
						author: 'A person',
						url: 'https://example.com',
						archive: 'https://web.archive.org/web/1/https://example.com',
					},
				],
				checked: new Date(),
				added: new Date(),
			},
		});

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('privacy.md');
		expect(errors[0].field).toBe('file name');
		expect(errors[0].message).toContain('privacy');
	});

	it('refuses an entry named "topic", because the topic pages have that name', () => {
		const entries = records();
		entries.push({
			id: 'zh/topic',
			file: path.join(FIXTURE_CONTENT, 'zh', 'topic.md'),
			data: {
				title: '主题',
				summary: '主题',
				topic: 'understand',
				sources: [
					{
						title: 'A source',
						author: 'A person',
						url: 'https://example.com',
						archive: 'https://web.archive.org/web/1/https://example.com',
					},
				],
				checked: new Date(),
				added: new Date(),
			},
		});

		const errors = validateEntries(entries, pickRecords(), TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('topic.md');
		expect(errors[0].field).toBe('file name');
		expect(errors[0].message).toContain('topic');
	});
});

describe('the rules of a pick', () => {
	it('accepts the sample picks', () => {
		expect(validatePicks(pickRecords(), TOPIC_IDS)).toEqual([]);
	});

	it('refuses a pick without a field it cannot do without', () => {
		const picks = pickRecords();
		delete picks[0].data.summary;

		const errors = validatePicks(picks, TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('frontmatter.summary');
	});

	it('refuses a pick with nothing under its front matter', () => {
		const picks = pickRecords();
		picks[0].note = ' \n';

		const errors = validatePicks(picks, TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('body');
	});

	it('refuses a pick whose language is not one we know', () => {
		const picks = pickRecords();
		picks[0].data.language = 'fr';

		const errors = validatePicks(picks, TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('frontmatter.language');
		expect(errors[0].message).toContain('fr');
	});

	it('refuses a pick whose month is not written as YYYY-MM', () => {
		const picks = pickRecords();
		picks[0].data.published = '2026-11-03';

		const errors = validatePicks(picks, TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('frontmatter.published');
		expect(errors[0].message).toContain('YYYY-MM');
	});

	it('refuses a pick of an unknown topic', () => {
		const picks = pickRecords();
		picks[0].data.topic = 'whatever';

		const errors = validatePicks(picks, TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('frontmatter.topic');
		expect(errors[0].message).toContain('whatever');
	});

	it('refuses a pick of an unknown level', () => {
		const picks = pickRecords();
		picks[0].data.level = 'wizard';

		const errors = validatePicks(picks, TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('frontmatter.level');
		expect(errors[0].message).toContain('wizard');
	});

	it('refuses a pick of an unknown kind', () => {
		const picks = pickRecords();
		picks[0].data.kind = 'blogpost';

		const errors = validatePicks(picks, TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('frontmatter.kind');
		expect(errors[0].message).toContain('blogpost');
	});

	it('refuses a pick without the day it was added', () => {
		const picks = pickRecords();
		delete picks[0].data.added;

		const errors = validatePicks(picks, TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('frontmatter.added');
	});

	it('refuses the same address twice in one language', () => {
		const picks = pickRecords();
		picks.push(
			pickOf('zh', 'the-same-again', 'https://example.com/first-article', picks[0].data),
		);

		const errors = validatePicks(picks, TOPIC_IDS);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('the-same-again.md');
		expect(errors[0].field).toBe('frontmatter.url');
	});

	it('accepts the same address in two languages', () => {
		// The Chinese note and the English note of one work share the
		// address of the work itself.
		expect(validatePicks(pickRecords(), TOPIC_IDS)).toEqual([]);
	});
});

describe('the rules of the topics', () => {
	/** One topic, as the file of the topics writes it. */
	function topic(id: string, start: string[]): Topic {
		return {
			id,
			name: { zh: id, en: id },
			description: { zh: id, en: id },
			start,
		};
	}

	it('accepts the topics of the fixtures', () => {
		expect(validateTopicPages([topic('understand', ['what-is-an-agent'])], records())).toEqual(
			[],
		);
	});

	it('refuses a topic that puts more than five pages in front', () => {
		const start = ['a', 'b', 'c', 'd', 'e', 'f'];

		const errors = validateTopicPages([topic('understand', start)], records());

		const tooMany = errors.find((error) => error.message.includes('at most 5'));
		expect(tooMany?.field).toBe('topics[understand].start');
	});

	it('refuses a start page that is not a page of the site', () => {
		const errors = validateTopicPages([topic('understand', ['nothing-here'])], records());

		expect(errors).toHaveLength(1);
		expect(errors[0].field).toBe('topics[understand].start');
		expect(errors[0].message).toContain('nothing-here');
	});

	it('refuses a start page that is a page of another topic', () => {
		// `first-terminal-agent` belongs to the topic `start`.
		const errors = validateTopicPages(
			[topic('understand', ['first-terminal-agent'])],
			records(),
		);

		expect(errors).toHaveLength(1);
		expect(errors[0].field).toBe('topics[understand].start');
		expect(errors[0].message).toContain('first-terminal-agent');
	});
});
