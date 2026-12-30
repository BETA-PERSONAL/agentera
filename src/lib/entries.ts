import { getCollection } from 'astro:content';

import { CONTENT_DIR } from '../config/content';
import {
	fileFor,
	formatErrors,
	langOf,
	must,
	slugOf,
	validateEntries,
	type EntryData,
	type EntryRecord,
	type PickGroup,
	type Source,
} from './validate';
import { getPickRecords } from './picks';
import { getTopics, validateTopicPages } from './topics';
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
	/** The topic the entry belongs to. */
	topic: string;
	sources: Source[];
	/** The works the entry recommends, in groups. */
	picks: PickGroup[];
	checked: Date;
	related: string[];
	/** The day the entry was added to the site. */
	added: Date;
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

	// The topics are read here as well, so that an entry of an unknown
	// topic, or a "start here" page that is not a page of its topic, stops
	// the build with every other entry.
	const topics = getTopics();
	const topicIds = topics.map((topic) => topic.id);

	// The picks are read here as well, so that an entry naming a pick that
	// does not exist stops the build with every other entry.
	const errors = validateEntries(records, await getPickRecords(), topicIds);
	if (errors.length > 0) {
		throw new Error(formatErrors(errors));
	}

	const topicErrors = validateTopicPages(topics, records);
	if (topicErrors.length > 0) {
		throw new Error(formatErrors(topicErrors, 'topics'));
	}

	return collection.map((entry) => {
		const data = entry.data as EntryData;
		const file = fileFor(CONTENT_DIR, entry.id);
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
			topic: must(data.topic, file, 'frontmatter.topic'),
			sources: sources.map((source) => ({
				...source,
				title: typographic(source.title),
			})),
			picks: data.picks ?? [],
			checked: must(data.checked, file, 'frontmatter.checked'),
			related: data.related ?? [],
			added: must(data.added, file, 'frontmatter.added'),
		};
	});
}

/** The same entry in the other language, if it exists. */
export function counterpart(entry: Entry, entries: Entry[]): Entry | undefined {
	return entries.find((other) => other.lang !== entry.lang && other.slug === entry.slug);
}
