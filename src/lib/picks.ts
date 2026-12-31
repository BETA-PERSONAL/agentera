import { existsSync, readdirSync } from 'node:fs';

import { getCollection } from 'astro:content';

import { PICKS_DIR } from '../config/content';
import {
	fileFor,
	formatErrors,
	langOf,
	must,
	slugOf,
	validatePicks,
	type PickData,
	type PickRecord,
} from './validate';
import { getTopics } from './topics';
import { typographic } from './typography';

import type { Entry, Lang } from './entries';

/**
 * One work somebody else wrote, with our note on it.
 *
 * The `lang` of a pick is the language of the note: the folder it lives in.
 * The `language` of a pick is the language of the work itself. The two are
 * independent: a Chinese note on an English work is the ordinary case.
 */
export interface Pick {
	id: string;
	/** The language of the note: the folder the pick lives in. */
	lang: Lang;
	slug: string;
	/** Where the pick lives, for messages. */
	file: string;
	title: string;
	author: string;
	url: string;
	archive: string;
	/** The language of the work itself. */
	language: string;
	/** The month the work was published, as `YYYY-MM`. */
	published: string;
	/** The topic the pick belongs to. */
	topic: string;
	/** The reader the pick is written for. */
	level: string;
	/** The kind of work the pick names. */
	kind: string;
	/** The day the pick was added to the site. */
	added: Date;
	/** Why the work is worth reading. */
	worth: string;
	/** What to watch out for in the work. */
	watch: string;
	/** The day somebody last confirmed the work. */
	checked: Date;
	/** How long the work takes to read, in minutes. */
	minutes?: number;
	/** A faithful translation of the work, if there is one. */
	translation?: {
		by: string;
		url: string;
	};
	/** Our own interest in the work. */
	stake?: string;
}

/**
 * The Markdown files of the picks, if the site has any.
 *
 * The published site has no picks yet: the works themselves are written in
 * another issue. Astro warns about a collection that holds no file at all,
 * and there is nothing to check while there is no file.
 */
function pickFiles(): string[] {
	if (!existsSync(PICKS_DIR)) return [];
	return readdirSync(PICKS_DIR, { recursive: true, encoding: 'utf8' }).filter((file) =>
		file.endsWith('.md'),
	);
}

/** The picks of the site, as the validator sees them. */
export async function getPickRecords(): Promise<PickRecord[]> {
	if (pickFiles().length === 0) return [];
	const collection = await getCollection('picks');
	return collection.map((pick) => ({
		id: pick.id,
		file: fileFor(PICKS_DIR, pick.id),
		data: pick.data as PickData,
	}));
}

/**
 * Every pick of the collection, checked against the editorial rules.
 *
 * The check runs while the site is built, so a pick that breaks a rule
 * stops the build and says which file and which field to fix.
 */
export async function getPicks(): Promise<Pick[]> {
	const records = await getPickRecords();

	// The topics are read here as well, so that a pick of an unknown topic
	// stops the build with every other pick.
	const topicIds = getTopics().map((topic) => topic.id);

	const errors = validatePicks(records, topicIds);
	if (errors.length > 0) {
		throw new Error(formatErrors(errors, 'picks'));
	}

	return records.map((record) => {
		const { data } = record;
		const file = record.file;
		return {
			id: record.id,
			lang: langOf(record.id) as Lang,
			slug: slugOf(record.id),
			file,
			// The title, the reason to read the work and the warning travel
			// as plain text, so they get the same punctuation the Markdown
			// renderer gives the body.
			title: typographic(must(data.title, file, 'frontmatter.title')),
			author: typographic(must(data.author, file, 'frontmatter.author')),
			url: must(data.url, file, 'frontmatter.url'),
			archive: must(data.archive, file, 'frontmatter.archive'),
			language: must(data.language, file, 'frontmatter.language'),
			published: must(data.published, file, 'frontmatter.published'),
			topic: must(data.topic, file, 'frontmatter.topic'),
			level: must(data.level, file, 'frontmatter.level'),
			kind: must(data.kind, file, 'frontmatter.kind'),
			added: must(data.added, file, 'frontmatter.added'),
			worth: typographic(must(data.worth, file, 'frontmatter.worth')),
			watch: typographic(must(data.watch, file, 'frontmatter.watch')),
			checked: must(data.checked, file, 'frontmatter.checked'),
			minutes: data.minutes,
			translation: data.translation,
			stake: data.stake === undefined ? undefined : typographic(data.stake),
		};
	});
}

/** One group of an entry, with the picks it names. */
export interface ResolvedPickGroup {
	heading: string;
	items: Pick[];
}

/**
 * The groups of an entry, with the picks they name.
 *
 * A pick is written for the reader of one language, so only the picks of the
 * language of the entry are looked at. A group that names no pick is left
 * out: a heading with nothing under it tells the reader nothing.
 */
export function picksOf(entry: Entry, picks: Pick[]): ResolvedPickGroup[] {
	const ofLang = picks.filter((pick) => pick.lang === entry.lang);
	return entry.picks
		.map((group) => ({
			heading: group.heading,
			items: group.items
				.map((slug) => ofLang.find((pick) => pick.slug === slug))
				.filter((pick) => pick !== undefined),
		}))
		.filter((group) => group.items.length > 0);
}
