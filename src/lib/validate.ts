/**
 * The editorial rules that the site refuses to build without.
 *
 * Every refusal names the file and the field, so a writer knows what to fix
 * without reading the site code.
 */

export const GROUPS = ['basics', 'start', 'daily', 'safety', 'many'] as const;

export type Group = (typeof GROUPS)[number];

/**
 * The file names the pages of the site already use. An entry of one of these
 * names would fight the page for the same address.
 */
export const RESERVED_SLUGS = ['about', 'privacy'] as const;

export interface Source {
	title: string;
	author: string;
	url: string;
	archive: string;
	paid?: boolean;
}

export interface Tried {
	date: Date;
	with: string;
	cost: string;
}

export interface EntryData {
	title?: string;
	summary?: string;
	group?: string;
	sources?: Source[];
	tried?: Tried;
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
 * The four refusals of `docs/editorial.md`:
 *
 * - an entry has at least one source;
 * - somebody confirmed the entry on a date;
 * - the group is one of the five known groups;
 * - every related name is an entry of the same language.
 */
export function validateEntries(entries: EntryRecord[]): ValidationError[] {
	const errors: ValidationError[] = [];
	const slugsByLang = new Map<string, Set<string>>();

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

		if (!data.sources || data.sources.length === 0) {
			errors.push({
				file: entry.file,
				field: 'frontmatter.sources',
				message: 'an entry needs at least one source',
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

export function formatErrors(errors: ValidationError[]): string {
	const lines = errors.map((error) => `  - ${error.file} → ${error.field}: ${error.message}`);
	return ['The site refuses to build these entries:', ...lines].join('\n');
}
