import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FIXTURE_CONTENT, readEntry } from './helpers';
import { validateEntries, type EntryRecord } from '../src/lib/validate';

function record(lang: string, slug: string): EntryRecord {
	const file = path.join(FIXTURE_CONTENT, lang, `${slug}.md`);
	const { data } = readEntry(file);
	return { id: `${lang}/${slug}`, file, data: data as EntryRecord['data'] };
}

function records(): EntryRecord[] {
	return [
		record('zh', 'what-is-an-agent'),
		record('zh', 'context-window'),
		record('zh', 'first-terminal-agent'),
		record('en', 'what-is-an-agent'),
		record('en', 'first-terminal-agent'),
	];
}

describe('the editorial rules the site refuses to build without', () => {
	it('accepts the sample entries', () => {
		expect(validateEntries(records())).toEqual([]);
	});

	it('refuses an entry without sources', () => {
		const entries = records();
		delete entries[0].data.sources;

		const errors = validateEntries(entries);

		expect(errors).toHaveLength(1);
		expect(errors[0].file).toContain('what-is-an-agent.md');
		expect(errors[0].field).toBe('frontmatter.sources');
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
