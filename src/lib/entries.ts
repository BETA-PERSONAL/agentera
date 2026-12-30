import { getCollection } from 'astro:content';

import { CONTENT_DIR } from '../config/content';
import {
	fileFor,
	formatErrors,
	GROUPS,
	langOf,
	must,
	slugOf,
	validateEntries,
	type EntryData,
	type EntryRecord,
	type Group,
	type PickGroup,
	type Source,
} from './validate';
import { getPickRecords } from './picks';
import { typographic } from './typography';

export const LANGS = ['zh', 'en'] as const;

export type Lang = (typeof LANGS)[number];

export interface Entry {
	id: string;
	lang: Lang;
	slug: string;
	/** Where the entry lives, for messages. */
	file: string;
	title: string;
	summary: string;
	group: Group;
	sources: Source[];
	/** The works the entry recommends, in groups. */
	picks: PickGroup[];
	checked: Date;
	related: string[];
	order?: number;
}

/** The path of an entry: `/zh/context-window/`. */
export function entryPath(lang: Lang, slug: string): string {
	return `/${lang}/${slug}/`;
}

export function languageHomePath(lang: Lang): string {
	return `/${lang}/`;
}

/** A date as it was written, in UTC so the day never shifts with the build machine. */
export function formatDate(date: Date): string {
	const year = date.getUTCFullYear();
	const month = String(date.getUTCMonth() + 1).padStart(2, '0');
	const day = String(date.getUTCDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

/**
 * Every entry of the collection, checked against the editorial rules.
 *
 * The check runs while the site is built, so an entry that breaks a rule
 * stops the build and says which file and which field to fix.
 */
export async function getEntries(): Promise<Entry[]> {
	const collection = await getCollection('entries');
	const records: EntryRecord[] = collection.map((entry) => ({
		id: entry.id,
		file: fileFor(CONTENT_DIR, entry.id),
		data: entry.data as EntryData,
	}));

	// The picks are read here as well, so that an entry naming a pick that
	// does not exist stops the build with every other entry.
	const errors = validateEntries(records, await getPickRecords());
	if (errors.length > 0) {
		throw new Error(formatErrors(errors));
	}

	return collection.map((entry) => {
		const data = entry.data as EntryData;
		const file = fileFor(CONTENT_DIR, entry.id);
		const group = must(data.group, file, 'frontmatter.group') as Group;
		const sources: Source[] = data.sources ?? [];
		return {
			id: entry.id,
			lang: langOf(entry.id) as Lang,
			slug: slugOf(entry.id),
			file,
			// The body is rendered by the Markdown engine, which gives it
			// typographic punctuation. These three never go through the
			// Markdown renderer, so they get the same treatment here — once,
			// for every reader of an entry: the title on the page, the title
			// in the browser tab, the summary in the search result, the
			// title of a source, the title in the feed.
			title: typographic(must(data.title, file, 'frontmatter.title')),
			summary: typographic(must(data.summary, file, 'frontmatter.summary')),
			group,
			sources: sources.map((source) => ({
				...source,
				title: typographic(source.title),
			})),
			picks: data.picks ?? [],
			checked: must(data.checked, file, 'frontmatter.checked'),
			related: data.related ?? [],
			order: data.order,
		};
	});
}

/** The entries of one language, in outline order: groups first, reading order inside a group. */
export function sortEntries(entries: Entry[]): Entry[] {
	return [...entries].sort((a, b) => {
		const byGroup = GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group);
		if (byGroup !== 0) return byGroup;
		// `order` is the number of the entry in `docs/outline.md`. Entries
		// without one come last, in file name order.
		const byOrder =
			(a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);
		if (byOrder !== 0) return byOrder;
		return a.slug.localeCompare(b.slug);
	});
}

/** The same entry in the other language, if it exists. */
export function counterpart(entry: Entry, entries: Entry[]): Entry | undefined {
	return entries.find((other) => other.lang !== entry.lang && other.slug === entry.slug);
}

export const GROUP_LABELS: Record<Lang, Record<Group, string>> = {
	zh: {
		basics: '基础',
		start: '起步',
		daily: '日常',
		safety: '安全',
		many: '进阶',
	},
	en: {
		basics: 'Basics',
		start: 'Getting started',
		daily: 'Everyday use',
		safety: 'Safety',
		many: 'Going further',
	},
};
