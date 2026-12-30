import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

import { CONTENT_DIR, PICKS_DIR } from './config/content';

/** Leave missing or blank dates for the entry validator to report. */
const optionalDate = z.preprocess(
	(value) => (value === null ? undefined : value),
	z.date().optional(),
);

/**
 * The id of a file of the content: the language folder and the file name, as
 * written. The route is the file name, so the id keeps both.
 */
const contentId = ({ entry }: { entry: string }): string => entry.replace(/\.md$/, '');

/**
 * The editorial rules of `docs/editorial.md`, as a schema.
 *
 * `sources`, `checked`, `topic`, `added` and `related` are typed but
 * optional here, so that the refusals of the site all come from one
 * validator (`src/lib/validate.ts`) and carry one message format: the file
 * and the field that is wrong.
 */
const entries = defineCollection({
	loader: glob({
		base: CONTENT_DIR,
		pattern: '{zh,en}/*.md',
		// The route is the file name, so the id keeps the language folder and
		// the file name as written.
		generateId: contentId,
	}),
	schema: z.object({
		title: z.string(),
		summary: z.string(),
		// The topic the entry belongs to. The topics themselves are read
		// from the file of the topics, so the refusals about them all come
		// from one validator (`src/lib/validate.ts`).
		topic: z.string().optional(),
		sources: z
			.array(
				z.object({
					title: z.string(),
					author: z.string(),
					url: z.string(),
					archive: z.string(),
					paid: z.boolean().optional(),
				}),
			)
			.optional(),
		// The works the entry recommends, in groups, in the order the
		// groups are read.
		picks: z
			.array(
				z.object({
					heading: z.string(),
					items: z.array(z.string()),
				}),
			)
			.optional(),
		// Reject retired metadata that Zod would otherwise silently discard.
		tried: z.never().optional(),
		group: z.never().optional(),
		order: z.never().optional(),
		checked: optionalDate,
		related: z.array(z.string()).optional(),
		// The day the entry was added to the site.
		added: optionalDate,
	}),
});

/**
 * The works an entry recommends, one file for each work and each language
 * of the note. The same file name in both languages is the same work, with
 * a note for each audience.
 *
 * Every field is typed but none is required here, so that the refusals of a
 * pick all come from one validator (`src/lib/validate.ts`) and carry one
 * message format: the file and the field that is wrong.
 */
const picks = defineCollection({
	loader: glob({
		base: PICKS_DIR,
		pattern: '{zh,en}/*.md',
		// The route is the file name, so the id keeps the language folder and
		// the file name as written.
		generateId: contentId,
	}),
	schema: z.object({
		title: z.string().optional(),
		author: z.string().optional(),
		url: z.string().optional(),
		archive: z.string().optional(),
		// The language of the work itself, which is not the language of the
		// note: the note is written for the reader of the folder.
		language: z.string().optional(),
		// The month the work was published. A full date is left to the
		// validator too, so that it can name the file and the field.
		published: z.union([z.string(), z.date()]).optional(),
		// The topic the pick belongs to, the reader it is written for and
		// the kind of work it names.
		topic: z.string().optional(),
		level: z.string().optional(),
		kind: z.string().optional(),
		// The day the pick was added to the site.
		added: optionalDate,
		worth: z.string().optional(),
		watch: z.string().optional(),
		checked: optionalDate,
		minutes: z.number().optional(),
		translation: z
			.object({
				by: z.string(),
				url: z.string(),
			})
			.optional(),
		stake: z.string().optional(),
	}),
});

/**
 * The About page of each language.
 *
 * Its path is fixed and does not follow `CONTENT_DIR`: the About pages are
 * not entries, and a test build points `CONTENT_DIR` at its own fixtures.
 */
const about = defineCollection({
	loader: glob({
		base: './content/about',
		pattern: '{zh,en}.md',
		generateId: contentId,
	}),
	schema: z.object({
		title: z.string(),
		description: z.string(),
	}),
});

export const collections = { entries, picks, about };
