import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FIXTURE_CONTENT, readEntry } from './helpers';
import {
	validateEntries,
	validatePicks,
	type EntryRecord,
	type PickRecord,
} from '../src/lib/validate';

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
	const { data } = readEntry(file);
	return { id: `${lang}/${slug}`, file, data: data as R['data'] } as R;
}

function entryRecord(lang: string, slug: string): EntryRecord {
	return record<EntryRecord>(FIXTURE_CONTENT, lang, slug);
}

function pickRecord(lang: string, slug: string): PickRecord {
	return record<PickRecord>(path.join(FIXTURE_CONTENT, 'picks'), lang, slug);
}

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

describe('the editorial rules the site refuses to build without', () => {
	it('accepts the sample entries', () => {
		expect(validateEntries(records())).toEqual([]);
	});

	it('refuses an entry without sources and without picks', () => {
		const entries = records();
		delete entries[0].data.sources;

		const errors = validateEntries(entries, pickRecords());

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.sources');
	});

	it('accepts an entry with picks and without sources', () => {
		const entries = records();
		delete entries[0].data.sources;
		entries[0].data.picks = [{ heading: '先读这一篇', items: ['first-article'] }];

		const errors = validateEntries(entries, pickRecords());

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

		const errors = validateEntries(entries, pickRecords());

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

		const errors = validateEntries(entries, picks);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('en/what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.picks');
		expect(errors[0].message).toContain('second-article');
	});

	it('refuses an entry that names the same pick twice', () => {
		const entries = records();
		entries[0].data.picks = [
			{ heading: '先读这一篇', items: ['first-article'] },
			{ heading: '再读这些', items: ['first-article'] },
		];

		const errors = validateEntries(entries, pickRecords());

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.picks');
		expect(errors[0].message).toContain('first-article');
	});

	it('refuses an entry without a checked date', () => {
		const entries = records();
		delete entries[0].data.checked;

		const errors = validateEntries(entries);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.checked');
	});

	it('refuses an entry of an unknown group', () => {
		const entries = records();
		entries[0].data.group = 'whatever';

		const errors = validateEntries(entries);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.group');
		expect(errors[0].message).toContain('whatever');
	});

	it('refuses an entry that relates to an entry that does not exist', () => {
		const entries = records();
		entries[0].data.related = ['check-done'];

		const errors = validateEntries(entries);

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

		const errors = validateEntries(entries);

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
				group: 'basics',
				sources: [
					{
						title: 'A source',
						author: 'A person',
						url: 'https://example.com',
						archive: 'https://web.archive.org/web/1/https://example.com',
					},
				],
				checked: new Date(),
			},
		});

		const errors = validateEntries(entries);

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
				group: 'basics',
				sources: [
					{
						title: 'A source',
						author: 'A person',
						url: 'https://example.com',
						archive: 'https://web.archive.org/web/1/https://example.com',
					},
				],
				checked: new Date(),
			},
		});

		const errors = validateEntries(entries);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('privacy.md');
		expect(errors[0].field).toBe('file name');
		expect(errors[0].message).toContain('privacy');
	});
});

describe('the rules of a pick', () => {
	it('accepts the sample picks', () => {
		expect(validatePicks(pickRecords())).toEqual([]);
	});

	it('refuses a pick without a field it cannot do without', () => {
		const picks = pickRecords();
		delete picks[0].data.worth;

		const errors = validatePicks(picks);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('frontmatter.worth');
	});

	it('refuses a pick whose language is not one we know', () => {
		const picks = pickRecords();
		picks[0].data.language = 'fr';

		const errors = validatePicks(picks);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('frontmatter.language');
		expect(errors[0].message).toContain('fr');
	});

	it('refuses a pick whose month is not written as YYYY-MM', () => {
		const picks = pickRecords();
		picks[0].data.published = '2026-11-03';

		const errors = validatePicks(picks);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('first-article.md');
		expect(errors[0].field).toBe('frontmatter.published');
		expect(errors[0].message).toContain('YYYY-MM');
	});
});
