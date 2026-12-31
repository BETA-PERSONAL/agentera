import { readFileSync } from 'node:fs';

import { TOPICS_FILE } from '../config/content';
import {
	byAdded,
	formatErrors,
	isMissing,
	MAX_START_PAGES,
	slugOf,
	type EntryRecord,
	type ValidationError,
} from './validate';

import type { Entry } from './entries';
import type { Pick } from './picks';

/**
 * One shelf of the site: the pages and the picks that answer one kind of
 * question.
 *
 * The topics are written down in one file, `content/topics.json`, and the
 * build reads it. The names and the descriptions are in both languages, so
 * that a topic page says its name in the language of the reader.
 */
export interface Topic {
	/** The name of the topic in the address: `/zh/topic/understand/`. */
	id: string;
	/** The name of the topic, in both languages. */
	name: { zh: string; en: string };
	/** One line that says what the topic holds, in both languages. */
	description: { zh: string; en: string };
	/** The pages of "start here", in the order they are read. */
	start: string[];
}

/** How many things one list page holds. */
export const ITEMS_PER_PAGE = 30;

/** The file of the topics, as it should be named in an error. */
function topicsFile(): string {
	return TOPICS_FILE.replace(/\/+$/, '').replace(/^\.\//, '');
}

/**
 * The names of a topic in both languages: `{ zh, en }`.
 *
 * A language without a name, or with an empty one, is a broken file: the
 * file and the field that is wrong are named.
 */
function readNames(
	file: string,
	field: string,
	value: unknown,
	errors: ValidationError[],
): { zh: string; en: string } {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		errors.push({ file, field, message: 'a topic needs a name in both languages' });
		return { zh: '', en: '' };
	}
	const names = value as Record<string, unknown>;
	const zh = isMissing(names.zh) ? '' : String(names.zh);
	const en = isMissing(names.en) ? '' : String(names.en);
	for (const [lang, name] of [
		['zh', zh],
		['en', en],
	] as const) {
		if (!name) {
			errors.push({
				file,
				field: `${field}.${lang}`,
				message: 'a topic needs a name in both languages',
			});
		}
	}
	return { zh, en };
}

/**
 * One topic of the file, checked.
 *
 * The file is read by the build, and a broken one stops the build: the file
 * and the field that is wrong are named, so a writer knows what to fix
 * without reading the site code.
 */
function readTopic(
	file: string,
	index: number,
	value: unknown,
	errors: ValidationError[],
): Topic | undefined {
	const field = `topics[${index}]`;
	if (typeof value !== 'object' || value === null || Array.isArray(value)) {
		errors.push({ file, field, message: 'a topic must be an object' });
		return undefined;
	}
	const topic = value as Record<string, unknown>;
	const id = isMissing(topic.id) ? '' : String(topic.id).trim();
	if (!id) {
		errors.push({ file, field: `${field}.id`, message: 'a topic needs an id' });
	}
	const name = readNames(file, `${field}.name`, topic.name, errors);
	const description = readNames(file, `${field}.description`, topic.description, errors);
	const start: string[] = [];
	if (!Array.isArray(topic.start)) {
		errors.push({
			file,
			field: `${field}.start`,
			message: 'a topic needs a list of the pages of "start here"',
		});
	} else {
		for (const slug of topic.start) {
			if (isMissing(slug)) {
				errors.push({
					file,
					field: `${field}.start`,
					message: 'a page of "start here" is named by its file name',
				});
				continue;
			}
			start.push(String(slug));
		}
	}
	return { id, name, description, start };
}

/** The topics of the file, checked. */
function readTopicsFile(): { topics: Topic[]; errors: ValidationError[] } {
	const file = topicsFile();
	const errors: ValidationError[] = [];

	let text: string;
	try {
		text = readFileSync(TOPICS_FILE, 'utf8');
	} catch {
		return {
			topics: [],
			errors: [{ file, field: 'topics', message: 'the file of the topics cannot be read' }],
		};
	}

	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		return {
			topics: [],
			errors: [{ file, field: 'topics', message: 'the file is not valid JSON' }],
		};
	}

	if (typeof data !== 'object' || data === null || Array.isArray(data)) {
		return {
			topics: [],
			errors: [{ file, field: 'topics', message: 'the file must hold a list of topics' }],
		};
	}
	const list = (data as Record<string, unknown>).topics;
	if (!Array.isArray(list)) {
		return {
			topics: [],
			errors: [{ file, field: 'topics', message: 'the file must hold a list of topics' }],
		};
	}

	const topics: Topic[] = [];
	const seen = new Set<string>();
	for (const [index, value] of list.entries()) {
		const topic = readTopic(file, index, value, errors);
		if (!topic) continue;
		if (topic.id && seen.has(topic.id)) {
			errors.push({
				file,
				field: `topics[${index}].id`,
				message: `the topic "${topic.id}" is written twice`,
			});
		}
		seen.add(topic.id);
		topics.push(topic);
	}

	return { topics, errors };
}

/**
 * The topics of the site, in the order of the file.
 *
 * A broken file stops the build: the file and the field that is wrong are
 * named.
 */
export function getTopics(): Topic[] {
	const { topics, errors } = readTopicsFile();
	if (errors.length > 0) {
		throw new Error(formatErrors(errors, 'topics'));
	}
	return topics;
}

/** The path of a topic page: `/zh/topic/understand/`. */
export function topicPath(lang: string, id: string): string {
	return `/${lang}/topic/${id}/`;
}

/** The path of a further list page of a topic: `/zh/topic/understand/page/2/`. */
export function topicPagePath(lang: string, id: string, page: number): string {
	return `/${lang}/topic/${id}/page/${page}/`;
}

/** One thing a topic page shows: a page of our own, or a pick on no page. */
export type TopicItem =
	| { section: 'start'; entry: Entry }
	| { section: 'page'; entry: Entry }
	| { section: 'pick'; pick: Pick };

/**
 * The picks of a language that are on no page.
 *
 * A pick that an entry names is on that page, and the page shows it.
 */
export function picksOnNoPage(lang: string, entries: Entry[], picks: Pick[]): Pick[] {
	const named = new Set<string>();
	for (const entry of entries) {
		if (entry.lang !== lang) continue;
		for (const group of entry.picks) {
			for (const slug of group.items) named.add(slug);
		}
	}
	return picks.filter((pick) => pick.lang === lang && !named.has(pick.slug));
}

/**
 * The things a topic holds, in the order of `docs/organisation.md`:
 *
 * - the "start here" pages, in the order of the hand;
 * - then the other pages, newest first;
 * - then the picks that are on no page, newest first.
 *
 * A day that is the same falls back to the file name, so that the order of
 * a topic never moves by itself.
 */
export function itemsOfTopic(
	topic: Topic,
	lang: string,
	entries: Entry[],
	picks: Pick[],
): TopicItem[] {
	const pages = entries.filter((entry) => entry.lang === lang && entry.topic === topic.id);

	const start = topic.start
		.map((slug) => pages.find((entry) => entry.slug === slug))
		.filter((entry): entry is Entry => entry !== undefined);
	const started = new Set(start.map((entry) => entry.slug));
	const others = pages.filter((entry) => !started.has(entry.slug)).sort(byAdded);

	const loose = picksOnNoPage(lang, entries, picks)
		.filter((pick) => pick.topic === topic.id)
		.sort(byAdded);

	return [
		...start.map((entry): TopicItem => ({ section: 'start', entry })),
		...others.map((entry): TopicItem => ({ section: 'page', entry })),
		...loose.map((pick): TopicItem => ({ section: 'pick', pick })),
	];
}

/**
 * The rules of the "start here" pages of a topic:
 *
 * - a topic puts at most five pages in front, in the order they are read;
 * - every one of them is a page of that topic, in every language that has
 *   it.
 *
 * The pages of a topic are written in both languages, and a page that has
 * no translation yet is left out of the list of the language that has no
 * translation.
 */
export function validateTopicPages(topics: Topic[], entries: EntryRecord[]): ValidationError[] {
	const errors: ValidationError[] = [];
	const file = topicsFile();

	for (const topic of topics) {
		const field = `topics[${topic.id}].start`;

		if (topic.start.length > MAX_START_PAGES) {
			errors.push({
				file,
				field,
				message: `a topic puts at most ${MAX_START_PAGES} pages in front, this one has ${topic.start.length}`,
			});
		}

		for (const slug of topic.start) {
			const pages = entries.filter((entry) => slugOf(entry.id) === slug);
			if (pages.length === 0) {
				errors.push({
					file,
					field,
					message: `"${slug}" is not a page of this site`,
				});
				continue;
			}
			// Every language that has the page must put it in the same
			// topic: a page in two topics is a page in none of them, and
			// the one that matches would hide the other.
			const elsewhere = pages.filter((entry) => entry.data.topic !== topic.id);
			if (elsewhere.length > 0) {
				errors.push({
					file,
					field,
					message: `"${slug}" is not a page of the topic "${topic.id}" in every language: ${elsewhere
						.map((entry) => entry.file)
						.join(', ')}`,
				});
			}
		}
	}

	return errors;
}
