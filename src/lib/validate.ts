/**
 * The editorial rules that the site refuses to build without.
 *
 * Every refusal names the file and the field, so a writer knows what to fix
 * without reading the site code.
 *
 * The small helpers the entries and the picks share live here too, so that
 * both kinds of file are named the same way and a missing field is reported
 * the same way.
 */

export const GROUPS = ['basics', 'start', 'daily', 'safety', 'many'] as const;

export type Group = (typeof GROUPS)[number];

/**
 * The file names the pages of the site already use. An entry of one of these
 * names would fight the page for the same address.
 */
export const RESERVED_SLUGS = ['about', 'privacy'] as const;

/** The languages a work may be written in. */
export const PICK_LANGUAGES = ['zh', 'en'] as const;

export interface Source {
	title: string;
	author: string;
	url: string;
	archive: string;
	paid?: boolean;
}

/** One group of picks: a heading and the works it names. */
export interface PickGroup {
	heading: string;
	items: string[];
}

export interface EntryData {
	title?: string;
	summary?: string;
	group?: string;
	sources?: Source[];
	picks?: PickGroup[];
	checked?: Date;
	related?: string[];
	order?: number;
}

/** One entry as the validator sees it: where it lives and what it says. */
export interface EntryRecord {
	/** `zh/context-window` — language folder plus file name. */
	id: string;
	/** The file, as it should be named in the error. */
	file: string;
	data: EntryData;
}

/** One pick as the validator sees it: where it lives and what it says. */
export interface PickRecord {
	/** `zh/building-effective-agents` — language folder plus file name. */
	id: string;
	/** The file, as it should be named in the error. */
	file: string;
	data: PickData;
}

export interface PickData {
	title?: string;
	author?: string;
	url?: string;
	archive?: string;
	/** The language of the work itself. */
	language?: string;
	/** The month the work was published, as `YYYY-MM`. */
	published?: string;
	worth?: string;
	watch?: string;
	checked?: Date;
	minutes?: number;
	translation?: {
		by: string;
		url: string;
	};
	stake?: string;
}

export interface ValidationError {
	file: string;
	field: string;
	message: string;
}

export function langOf(id: string): string {
	const slash = id.indexOf('/');
	return slash === -1 ? '' : id.slice(0, slash);
}

export function slugOf(id: string): string {
	const slash = id.indexOf('/');
	return slash === -1 ? id : id.slice(slash + 1);
}

/**
 * The file of a piece of content, as it should be named in an error.
 *
 * The directory is the one of the collection: `content` for the entries,
 * `content/picks` for the picks.
 */
export function fileFor(dir: string, id: string): string {
	const base = dir.replace(/\/+$/, '').replace(/^\.\//, '');
	return `${base}/${id}.md`;
}

/** The value of a field that has to be there, or the error that says it is not. */
export function must<T>(value: T | undefined | null, file: string, field: string): T {
	if (value === undefined || value === null) {
		throw new Error(`${file} → ${field}: missing`);
	}
	return value;
}

/** A field that is not there at all, or there and empty. */
function isMissing(value: unknown): boolean {
	if (value === undefined || value === null) return true;
	return typeof value === 'string' && value.trim() === '';
}

/**
 * The fields a pick cannot do without, and what each one has to be.
 *
 * A pick is our note on a work somebody else wrote: without the work
 * itself, without the author, without the address, without the reason to
 * read it and without the warning, there is nothing to show the reader.
 */
const PICK_REQUIREMENTS: { field: keyof PickData; message: string }[] = [
	{ field: 'title', message: 'a pick needs the title of the work' },
	{ field: 'author', message: 'a pick needs the author of the work' },
	{ field: 'url', message: 'a pick needs the address of the work' },
	{ field: 'archive', message: 'a pick needs the archived address of the work' },
	{ field: 'language', message: 'a pick needs the language of the work' },
	{ field: 'published', message: 'a pick needs the month the work was published' },
	{ field: 'worth', message: 'a pick needs why it is worth reading' },
	{ field: 'watch', message: 'a pick needs what to watch out for' },
	{ field: 'checked', message: 'a pick needs the date somebody last confirmed it' },
];

/**
 * The rules of a pick, on its own:
 *
 * - the nine fields above are all there;
 * - the language of the work is one we know;
 * - the month of the work is written as `YYYY-MM`.
 */
export function validatePicks(picks: PickRecord[]): ValidationError[] {
	const errors: ValidationError[] = [];

	for (const pick of picks) {
		const { data } = pick;

		for (const { field, message } of PICK_REQUIREMENTS) {
			if (isMissing(data[field])) {
				errors.push({
					file: pick.file,
					field: `frontmatter.${field}`,
					message,
				});
			}
		}

		if (
			data.language !== undefined &&
			!(PICK_LANGUAGES as readonly string[]).includes(data.language)
		) {
			errors.push({
				file: pick.file,
				field: 'frontmatter.language',
				message: `unknown language "${data.language}", expected one of ${PICK_LANGUAGES.join(', ')}`,
			});
		}

		if (data.published !== undefined && !/^\d{4}-\d{2}$/.test(data.published)) {
			errors.push({
				file: pick.file,
				field: 'frontmatter.published',
				message: `"${data.published}" is not a month, expected YYYY-MM`,
			});
		}
	}

	return errors;
}

/**
 * The refusals of `docs/editorial.md`:
 *
 * - an entry has at least one source or at least one pick;
 * - somebody confirmed the entry on a date;
 * - the group is one of the five known groups;
 * - every related name is an entry of the same language;
 * - every pick an entry names is a pick of the same language, and is named
 *   only once.
 */
export function validateEntries(
	entries: EntryRecord[],
	picks: PickRecord[] = [],
): ValidationError[] {
	const errors: ValidationError[] = [];
	const slugsByLang = new Map<string, Set<string>>();
	const pickSlugsByLang = new Map<string, Set<string>>();

	for (const pick of picks) {
		const lang = langOf(pick.id);
		let slugs = pickSlugsByLang.get(lang);
		if (!slugs) {
			slugs = new Set<string>();
			pickSlugsByLang.set(lang, slugs);
		}
		slugs.add(slugOf(pick.id));
	}

	for (const entry of entries) {
		const lang = langOf(entry.id);
		let slugs = slugsByLang.get(lang);
		if (!slugs) {
			slugs = new Set<string>();
			slugsByLang.set(lang, slugs);
		}
		slugs.add(slugOf(entry.id));
	}

	for (const entry of entries) {
		const { data } = entry;

		const hasSources = data.sources !== undefined && data.sources.length > 0;
		// A group with nothing in it recommends nothing, so it does not
		// count as a pick of the entry.
		const hasPicks = (data.picks ?? []).some((group) => group.items.length > 0);
		if (!hasSources && !hasPicks) {
			errors.push({
				file: entry.file,
				// The field that is empty: the groups of picks, if the entry
				// names any, and the sources otherwise.
				field: data.picks === undefined ? 'frontmatter.sources' : 'frontmatter.picks',
				message: 'an entry needs at least one source or one pick',
			});
		}

		if (!data.checked) {
			errors.push({
				file: entry.file,
				field: 'frontmatter.checked',
				message: 'an entry needs the date somebody last confirmed it',
			});
		}

		if (!data.group || !(GROUPS as readonly string[]).includes(data.group)) {
			errors.push({
				file: entry.file,
				field: 'frontmatter.group',
				message: `unknown group "${data.group ?? ''}", expected one of ${GROUPS.join(', ')}`,
			});
		}

		const lang = langOf(entry.id);
		const known = slugsByLang.get(lang) ?? new Set<string>();
		for (const related of data.related ?? []) {
			if (!known.has(related)) {
				errors.push({
					file: entry.file,
					field: 'frontmatter.related',
					message: `"${related}" is not an entry in ${lang}`,
				});
			}
		}

		// A pick is written for the reader of one language, so an entry may
		// only name a pick that exists in the language of that entry.
		const knownPicks = pickSlugsByLang.get(lang) ?? new Set<string>();
		const named = new Set<string>();
		for (const group of data.picks ?? []) {
			for (const slug of group.items) {
				if (!knownPicks.has(slug)) {
					errors.push({
						file: entry.file,
						field: 'frontmatter.picks',
						message: `"${slug}" is not a pick in ${lang}`,
					});
				}
				if (named.has(slug)) {
					errors.push({
						file: entry.file,
						field: 'frontmatter.picks',
						message: `"${slug}" is named twice in this entry`,
					});
				}
				named.add(slug);
			}
		}

		// The About page of each language lives at `/<lang>/about/`, and the
		// privacy page at `/<lang>/privacy/`; an entry of one of those names
		// would fight the page for the same address.
		const reserved = RESERVED_SLUGS.find((name) => slugOf(entry.id) === name);
		if (reserved) {
			errors.push({
				file: entry.file,
				field: 'file name',
				message: `an entry cannot be named "${reserved}"; that name belongs to a page of the site`,
			});
		}
	}

	return errors;
}

export function formatErrors(errors: ValidationError[], subject = 'entries'): string {
	const lines = errors.map((error) => `  - ${error.file} → ${error.field}: ${error.message}`);
	return [`The site refuses to build these ${subject}:`, ...lines].join('\n');
}
