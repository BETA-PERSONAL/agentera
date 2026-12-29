import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

import { CONTENT_DIR } from './config/content';

/**
 * A date as YAML reads it: `2026-12-30` is a date. A blank line is nothing
 * at all, not the first day of 1970.
 */
const date = z.preprocess(
	(value) => (value === null ? undefined : value),
	z.date(),
);

/** The same, but a date that is not there is allowed: the validator reports it. */
const optionalDate = z.preprocess(
	(value) => (value === null ? undefined : value),
	z.date().optional(),
);

/**
 * The editorial rules of `docs/editorial.md`, as a schema.
 *
 * `sources`, `checked`, `group` and `related` are typed but optional here, so
 * that the four refusals of the site all come from one validator
 * (`src/lib/validate.ts`) and carry one message format: the file and the
 * field that is wrong.
 */
const entries = defineCollection({
	loader: glob({
		base: CONTENT_DIR,
		pattern: '{zh,en}/*.md',
		// The route is the file name, so the id keeps the language folder and
		// the file name as written.
		generateId: ({ entry }) => entry.replace(/\.md$/, ''),
	}),
	schema: z.object({
		title: z.string(),
		summary: z.string(),
		group: z.string().optional(),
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
		tried: z
			.object({
				date,
				with: z.string(),
				cost: z.string(),
			})
			.optional(),
		checked: optionalDate,
		related: z.array(z.string()).optional(),
		order: z.number().int().optional(),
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
		generateId: ({ entry }) => entry.replace(/\.md$/, ''),
	}),
	schema: z.object({
		title: z.string(),
		description: z.string(),
	}),
});

export const collections = { entries, about };
