/**
 * The votes of the readers: the API under `/api/votes`.
 *
 * The Function is the only part of the site that runs on a server. It keeps
 * the votes in a D1 database and answers two things:
 *
 * - `GET /api/votes` answers the number of votes of every pick that has one,
 *   and the picks the reader has voted for. With `?lang=zh` it answers the
 *   list of the most liked picks of that language as well;
 * - `POST /api/votes` with `{"pick": "...", "vote": true}` votes, and with
 *   `{"pick": "...", "vote": false}` takes the vote back.
 *
 * What it never does:
 *
 * - it never keeps the address of the reader. The row holds a hash of the
 *   pick and the address, and the hash is one value per pick, so the votes of
 *   one reader cannot be linked to each other;
 * - it never writes anything when it refuses a request;
 * - it never writes the address or the hash into a log or an answer. It
 *   writes no log at all.
 *
 * The order of the refusals: the site that is not set up (503), a write
 * that did not come from the site (403), the address of the reader that is
 * missing (400), a pick that does not exist (404), a body that is not a
 * vote (400). Every one of them answers before anything is written.
 */

import {
	fingerprint,
	mostLiked,
	normaliseAddress,
	VOTE_WINDOW_MS,
	type AssetsBinding,
	type D1Database,
	type MostLiked,
	type PublishedPick,
} from '../../src/lib/votes';

export interface Env {
	/** The database of the votes. */
	DB?: D1Database;
	/** The secret of the site, which keeps the address of the reader out. */
	VOTE_SECRET?: string;
	/** The static files of the same deployment: `/picks.json` lives there. */
	ASSETS?: AssetsBinding;
}

export interface Context {
	request: Request;
	env: Env;
}

export interface HandlerOptions {
	/** The clock of the Function, so that a test can hold it still. */
	now?: () => number;
}

/**
 * The Function of the votes.
 *
 * The clock is given to it, so that a test can ask what the API answers a
 * month later without waiting a month.
 */
export function createVotesHandler(options: HandlerOptions = {}) {
	const now = options.now ?? (() => Date.now());

	return async (context: Context): Promise<Response> => {
		const { request, env } = context;
		const url = new URL(request.url);

		// The site is not set up: there is no database, no secret or no
		// list of the picks. Nothing is written.
		if (!env.DB || !env.VOTE_SECRET || !env.ASSETS) {
			return json(503, { error: 'the votes are not set up' });
		}

		// A write comes from the site itself and from nowhere else.
		if (request.method === 'POST' && request.headers.get('Origin') !== url.origin) {
			return json(403, { error: 'the write did not come from this site' });
		}

		// The address of the reader: without it there is no vote.
		const address = normaliseAddress(request.headers.get('CF-Connecting-IP') ?? '');
		if (address === '') {
			return json(400, { error: 'the address of the reader is missing' });
		}

		try {
			if (request.method === 'GET') {
				return await read(context, url, address, now());
			}
			if (request.method === 'POST') {
				return await write(context, url, address, now());
			}
		} catch {
			// The database says nothing. The answer holds nothing of the
			// reader.
			return json(500, { error: 'the votes could not be answered' });
		}

		return json(405, { error: 'the API takes a GET and a POST' }, { Allow: 'GET, POST' });
	};
}

/** The Function that Cloudflare Pages calls. */
export const onRequest = createVotesHandler();

/**
 * The votes of the site, and the votes of this reader.
 */
async function read(
	{ env }: Context,
	url: URL,
	address: string,
	now: number,
): Promise<Response> {
	const { counts, mine } = await votesOf(env.DB!, env.VOTE_SECRET!, address, now);

	const lang = url.searchParams.get('lang');
	const answer: {
		counts: Record<string, number>;
		mine: string[];
		mostLiked?: MostLiked[];
	} = { counts, mine };

	if (lang !== null) {
		const picks = await picksOf(env, url);
		if (picks === null) {
			return json(503, { error: 'the picks of the site are not there' });
		}
		answer.mostLiked = mostLiked(counts, picks, lang);
	}

	return json(200, answer);
}

/**
 * A vote, or a vote taken back.
 */
async function write(
	{ request, env }: Context,
	url: URL,
	address: string,
	now: number,
): Promise<Response> {
	const body = await bodyOf(request);
	if (body === null) {
		return json(400, { error: 'the body is not a vote' });
	}

	const pick = typeof body.pick === 'string' ? body.pick : '';
	const picks = await picksOf(env, url);
	if (picks === null) {
		return json(503, { error: 'the picks of the site are not there' });
	}
	if (!picks.some((candidate) => candidate.slug === pick)) {
		return json(404, { error: 'there is no such pick' });
	}

	if (typeof body.vote !== 'boolean') {
		return json(400, { error: 'the body is not a vote' });
	}

	// The old rows go before the vote is written: a vote of more than
	// thirty days ago does not count, and the address may vote again.
	await clean(env.DB!, now);

	const token = await fingerprint(env.VOTE_SECRET!, pick, address);
	if (body.vote) {
		// A second vote of the same address changes nothing: the row is
		// already there, and the time of the first vote stays.
		await env.DB!.prepare(
			'INSERT OR IGNORE INTO votes (pick, token, created_at) VALUES (?, ?, ?)',
		)
			.bind(pick, token, now)
			.run();
	} else {
		await env.DB!.prepare('DELETE FROM votes WHERE pick = ? AND token = ?')
			.bind(pick, token)
			.run();
	}

	const count = await countOf(env.DB!, pick);
	return json(200, { pick, count, voted: body.vote });
}

/**
 * The votes of the last thirty days, and the picks this reader voted for.
 *
 * The old rows are deleted first: they do not count, and the address they
 * held may vote again.
 */
async function votesOf(
	db: D1Database,
	secret: string,
	address: string,
	now: number,
): Promise<{ counts: Record<string, number>; mine: string[] }> {
	await clean(db, now);

	const rows = await db
		.prepare('SELECT pick, token FROM votes WHERE created_at > ?')
		.bind(now - VOTE_WINDOW_MS)
		.all<{ pick: string; token: string }>();

	const counts: Record<string, number> = {};
	for (const row of rows.results) {
		counts[row.pick] = (counts[row.pick] ?? 0) + 1;
	}

	// The votes of this reader: one hash per pick, so the votes of one
	// reader cannot be linked to each other.
	const tokens = new Map<string, string>();
	for (const pick of new Set(rows.results.map((row) => row.pick))) {
		tokens.set(pick, await fingerprint(secret, pick, address));
	}
	const mine = new Set<string>();
	for (const row of rows.results) {
		if (row.token === tokens.get(row.pick)) mine.add(row.pick);
	}

	return { counts, mine: [...mine] };
}

/** The votes of a pick that are older than thirty days go. */
async function clean(db: D1Database, now: number): Promise<void> {
	await db
		.prepare('DELETE FROM votes WHERE created_at <= ?')
		.bind(now - VOTE_WINDOW_MS)
		.run();
}

/** How many votes a pick has. */
async function countOf(db: D1Database, pick: string): Promise<number> {
	const row = await db
		.prepare('SELECT COUNT(*) AS votes FROM votes WHERE pick = ?')
		.bind(pick)
		.first<{ votes: number }>();
	return row?.votes ?? 0;
}

/**
 * The picks of the site, as the site published them.
 *
 * They come from `/picks.json` of the same deployment: the Function has no
 * other way to know which picks exist. Nothing comes of it when the files
 * are not there.
 */
async function picksOf(env: Env, url: URL): Promise<PublishedPick[] | null> {
	try {
		const response = await env.ASSETS!.fetch(new URL('/picks.json', url));
		if (!response.ok) return null;
		const body = await response.json();
		if (!Array.isArray(body)) return null;
		return body as PublishedPick[];
	} catch {
		return null;
	}
}

/** The body of a request, when it is a vote. */
async function bodyOf(request: Request): Promise<Record<string, unknown> | null> {
	try {
		const body = await request.json();
		if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
		return body as Record<string, unknown>;
	} catch {
		return null;
	}
}

/**
 * An answer of the API.
 *
 * It never holds the address of the reader and never holds a hash, and no
 * answer may be kept by anybody: the votes change with every vote.
 */
function json(
	status: number,
	body: unknown,
	headers: Record<string, string> = {},
): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			'Cache-Control': 'no-store',
			...headers,
		},
	});
}
