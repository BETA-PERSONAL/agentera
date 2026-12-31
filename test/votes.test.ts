import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import { createVotesHandler, type Env } from '../functions/api/votes';
import {
	fingerprint,
	mostLiked,
	normaliseAddress,
	VOTE_WINDOW_MS,
	type D1Database,
	type D1Statement,
	type PublishedPick,
} from '../src/lib/votes';
import {
	FIXTURE_CONTENT,
	PROJECT_ROOT,
	buildSite,
	contentWithMorePicks,
} from './helpers';

/** A fixed day: the clock of the Function does not move. */
const NOW = Date.UTC(2026, 0, 15, 12, 0, 0);
const SECRET = 'the secret of the test';
const SITE = 'https://agentera.link';
const ADDRESS = '203.0.113.5';

let picks: PublishedPick[] = [];

beforeAll(() => {
	// The site of the test has more picks than the fixtures, so that the
	// list of the most liked has enough to show.
	const build = buildSite(contentWithMorePicks());
	expect(build.ok, build.output).toBe(true);
	picks = JSON.parse(readFileSync(path.join(build.outDir, 'picks.json'), 'utf8'));
});

/** A fresh database, with the migration of the repository applied to it. */
function freshDatabase(): DatabaseSync {
	const db = new DatabaseSync(':memory:');
	db.exec(readFileSync(path.join(PROJECT_ROOT, 'migrations/0001_votes.sql'), 'utf8'));
	return db;
}

/**
 * The database of D1, as a real SQLite.
 *
 * The statements are the ones of the Function, and the rows are real rows
 * of a real database: nothing here is a mock of the database.
 */
function d1(db: DatabaseSync): D1Database {
	return {
		prepare(query: string): D1Statement {
			const statement = db.prepare(query);
			let values: unknown[] = [];
			const api: D1Statement = {
				bind(...bound: unknown[]) {
					values = bound;
					return api;
				},
				async run() {
					statement.run(...bindable(values));
					return { results: [], success: true };
				},
				async all<T>() {
					return { results: statement.all(...bindable(values)) as T[], success: true };
				},
				async first<T>() {
					const row = statement.get(...bindable(values));
					return (row as T | undefined) ?? null;
				},
			};
			return api;
		},
	};
}

/** The values of a statement, as SQLite takes them. */
function bindable(values: unknown[]): (string | number | null)[] {
	return values.map((value) => {
		if (value === null || value === undefined) return null;
		if (typeof value === 'number' || typeof value === 'string') return value;
		throw new Error(`the test does not bind ${typeof value}`);
	});
}

/** The environment of the Function: the database, the secret and the files. */
function envFor(db: DatabaseSync): Env {
	return {
		DB: d1(db),
		VOTE_SECRET: SECRET,
		ASSETS: {
			async fetch(input) {
				const url = new URL(String(input));
				if (url.pathname !== '/picks.json') {
					return new Response('not found', { status: 404 });
				}
				return new Response(JSON.stringify(picks), {
					headers: { 'Content-Type': 'application/json' },
				});
			},
		},
	};
}

/** The rows of the database, as they are. */
function rowsOf(db: DatabaseSync): unknown[] {
	return db.prepare('SELECT pick, token, created_at FROM votes').all();
}

/** A request that reads the votes. */
function readRequest(path = '/api/votes', address: string | null = ADDRESS): Request {
	const headers: Record<string, string> = {};
	if (address !== null) headers['CF-Connecting-IP'] = address;
	return new Request(`${SITE}${path}`, { headers });
}

/** A request that votes. */
function voteRequest(
	pick: string,
	vote: boolean,
	address: string | null = ADDRESS,
	origin: string | null = SITE,
): Request {
	const headers: Record<string, string> = { 'Content-Type': 'application/json' };
	if (address !== null) headers['CF-Connecting-IP'] = address;
	if (origin !== null) headers['Origin'] = origin;
	return new Request(`${SITE}/api/votes`, {
		method: 'POST',
		headers,
		body: JSON.stringify({ pick, vote }),
	});
}

/** The handler of the votes, with a clock that does not move. */
const handler = createVotesHandler({ now: () => NOW });

describe('the address of the reader', () => {
	it('keeps an IPv4 address as it is', () => {
		expect(normaliseAddress('203.0.113.5')).toBe('203.0.113.5');
	});

	it('keeps the /64 of an IPv6 address', () => {
		expect(normaliseAddress('2001:db8:1234:5678::1')).toBe('2001:db8:1234:5678::');
		expect(normaliseAddress('2001:DB8:1234:5678::1')).toBe('2001:db8:1234:5678::');
	});

	it('sees two addresses of one /64 as one reader', () => {
		expect(normaliseAddress('2001:db8:1234:5678::1')).toBe(
			normaliseAddress('2001:db8:1234:5678:ffff::2'),
		);
	});

	it('sees two addresses of two /64 as two readers', () => {
		expect(normaliseAddress('2001:db8:1234:5678::1')).not.toBe(
			normaliseAddress('2001:db8:1234:9999::1'),
		);
	});

	it('takes the IPv4 address out of an IPv6 one', () => {
		expect(normaliseAddress('::ffff:192.0.2.1')).toBe('192.0.2.1');
	});

	it('has nothing to say about an address that is not one', () => {
		expect(normaliseAddress('')).toBe('');
		expect(normaliseAddress('not an address')).toBe('');
	});
});

describe('the hash of the reader', () => {
	it('gives two picks of one reader two hashes', async () => {
		const one = await fingerprint(SECRET, 'first-article', ADDRESS);
		const other = await fingerprint(SECRET, 'second-article', ADDRESS);
		expect(one).not.toBe(other);
	});

	it('gives one pick of two readers two hashes', async () => {
		const one = await fingerprint(SECRET, 'first-article', '203.0.113.5');
		const other = await fingerprint(SECRET, 'first-article', '203.0.113.6');
		expect(one).not.toBe(other);
	});

	it('joins the pick and the address so that no two pairs make one', async () => {
		// The name of the pick and the address are joined with a line, so
		// that the two pairs below are not one message.
		const one = await fingerprint(SECRET, 'ab', 'c0:0:0:0::');
		const other = await fingerprint(SECRET, 'a', 'bc0:0:0:0::');
		expect(one).not.toBe(other);
	});
});

describe('the list of the most liked', () => {
	const published: PublishedPick[] = [
		{ slug: 'a', lang: 'zh', title: 'A', href: '/zh/x/#pick-a' },
		{ slug: 'b', lang: 'zh', title: 'B', href: '/zh/x/#pick-b' },
		{ slug: 'c', lang: 'zh', title: 'C', href: '/zh/x/#pick-c' },
		{ slug: 'd', lang: 'zh', title: 'D', href: '/zh/x/#pick-d' },
		{ slug: 'e', lang: 'zh', title: 'E', href: '/zh/x/#pick-e' },
		{ slug: 'f', lang: 'zh', title: 'F', href: '/zh/x/#pick-f' },
		{ slug: 'g', lang: 'en', title: 'G', href: '/en/x/#pick-g' },
		{ slug: 'h', lang: 'zh', title: 'H', href: '' },
	];

	it('appears only when five picks have three votes', () => {
		const counts = { a: 3, b: 3, c: 3, d: 3, e: 3, f: 3 };
		expect(mostLiked(counts, published, 'zh')).toHaveLength(5);
		expect(mostLiked({ a: 3, b: 3, c: 3, d: 3 }, published, 'zh')).toEqual([]);
	});

	it('holds at most five picks', () => {
		const counts = { a: 9, b: 8, c: 7, d: 6, e: 5, f: 4 };
		expect(mostLiked(counts, published, 'zh').map((item) => item.slug)).toEqual([
			'a',
			'b',
			'c',
			'd',
			'e',
		]);
	});

	it('leaves out a pick that has no page of that language', () => {
		const counts = { a: 3, b: 3, c: 3, d: 3, h: 9 };
		expect(mostLiked(counts, published, 'zh')).toEqual([]);
	});

	it('holds the picks of one language only', () => {
		const counts = { a: 3, b: 3, c: 3, d: 3, e: 3, g: 9 };
		const list = mostLiked(counts, published, 'zh');
		expect(list.map((item) => item.slug)).not.toContain('g');
	});
});

describe('the API of the votes', () => {
	it('adds a vote, keeps the second one, and takes the vote back', async () => {
		const db = freshDatabase();
		const env = envFor(db);

		const first = await handler({ request: voteRequest('first-article', true), env });
		expect(first.status).toBe(200);
		expect(await first.json()).toEqual({
			pick: 'first-article',
			count: 1,
			voted: true,
		});

		// A second vote of the same address changes nothing.
		const second = await handler({ request: voteRequest('first-article', true), env });
		expect(second.status).toBe(200);
		expect(await second.json()).toEqual({
			pick: 'first-article',
			count: 1,
			voted: true,
		});

		// Taking the vote back removes it.
		const back = await handler({ request: voteRequest('first-article', false), env });
		expect(back.status).toBe(200);
		expect(await back.json()).toEqual({
			pick: 'first-article',
			count: 0,
			voted: false,
		});
		expect(rowsOf(db)).toEqual([]);
	});

	it('counts two addresses of one /64 as one reader', async () => {
		const db = freshDatabase();
		const env = envFor(db);

		await handler({
			request: voteRequest('first-article', true, '2001:db8:1234:5678::1'),
			env,
		});
		const second = await handler({
			request: voteRequest('first-article', true, '2001:db8:1234:5678::2'),
			env,
		});
		expect((await second.json()).count).toBe(1);

		// Another /64 is another reader.
		const third = await handler({
			request: voteRequest('first-article', true, '2001:db8:1234:9999::1'),
			env,
		});
		expect((await third.json()).count).toBe(2);
	});

	it('keeps the address of the reader nowhere', async () => {
		const db = freshDatabase();
		const env = envFor(db);

		await handler({ request: voteRequest('first-article', true), env });

		const rows = rowsOf(db) as { pick: string; token: string; created_at: number }[];
		expect(rows).toHaveLength(1);
		expect(rows[0].pick).toBe('first-article');
		expect(rows[0].created_at).toBe(NOW);
		// The row holds the hash of the pick and the address, and the
		// address itself is nowhere.
		expect(rows[0].token).toBe(await fingerprint(SECRET, 'first-article', ADDRESS));
		expect(JSON.stringify(rows)).not.toContain(ADDRESS);
	});

	it('does not count a vote of more than thirty days, and deletes it', async () => {
		const db = freshDatabase();
		const env = envFor(db);

		// A vote of a month ago.
		const token = await fingerprint(SECRET, 'first-article', ADDRESS);
		db.prepare('INSERT INTO votes (pick, token, created_at) VALUES (?, ?, ?)').run(
			'first-article',
			token,
			NOW - VOTE_WINDOW_MS - 1000,
		);

		const answer = await handler({ request: readRequest(), env });
		expect(answer.status).toBe(200);
		const body = await answer.json();
		expect(body.counts).toEqual({});
		expect(body.mine).toEqual([]);
		// The old row is gone.
		expect(rowsOf(db)).toEqual([]);

		// The address may vote again.
		const vote = await handler({ request: voteRequest('first-article', true), env });
		expect((await vote.json()).count).toBe(1);
	});

	it('answers the votes of the reader', async () => {
		const db = freshDatabase();
		const env = envFor(db);

		await handler({ request: voteRequest('first-article', true), env });
		await handler({
			request: voteRequest('second-article', true, '203.0.113.9'),
			env,
		});

		const answer = await handler({ request: readRequest(), env });
		const body = await answer.json();
		expect(body.counts).toEqual({ 'first-article': 1, 'second-article': 1 });
		expect(body.mine).toEqual(['first-article']);
	});

	it('refuses without a write', async () => {
		const db = freshDatabase();
		const env = envFor(db);

		// A row of a month ago: a refused request may not delete it.
		const token = await fingerprint(SECRET, 'first-article', ADDRESS);
		db.prepare('INSERT INTO votes (pick, token, created_at) VALUES (?, ?, ?)').run(
			'first-article',
			token,
			NOW - VOTE_WINDOW_MS - 1000,
		);
		const before = rowsOf(db);

		const unknown = await handler({
			request: voteRequest('no-such-pick', true),
			env,
		});
		expect(unknown.status).toBe(404);

		const noAddress = await handler({
			request: voteRequest('first-article', true, null),
			env,
		});
		expect(noAddress.status).toBe(400);

		const elsewhere = await handler({
			request: voteRequest('first-article', true, ADDRESS, 'https://elsewhere.example'),
			env,
		});
		expect(elsewhere.status).toBe(403);

		const noDatabase = await handler({
			request: voteRequest('first-article', true),
			env: { ...env, DB: undefined },
		});
		expect(noDatabase.status).toBe(503);

		const noSecret = await handler({
			request: voteRequest('first-article', true),
			env: { ...env, VOTE_SECRET: undefined },
		});
		expect(noSecret.status).toBe(503);

		const badBody = await handler({
			request: new Request(`${SITE}/api/votes`, {
				method: 'POST',
				headers: {
					'CF-Connecting-IP': ADDRESS,
					Origin: SITE,
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({ pick: 'first-article' }),
			}),
			env,
		});
		expect(badBody.status).toBe(400);

		// Nothing was written: the row of a month ago is still there.
		expect(rowsOf(db)).toEqual(before);
	});

	it('holds no address and no hash in an answer', async () => {
		const db = freshDatabase();
		const env = envFor(db);
		await handler({ request: voteRequest('first-article', true), env });

		const token = await fingerprint(SECRET, 'first-article', ADDRESS);
		for (const request of [readRequest(), voteRequest('first-article', true)]) {
			const answer = await handler({ request, env });
			expect(answer.headers.get('Cache-Control')).toBe('no-store');
			const text = await answer.text();
			expect(text).not.toContain(ADDRESS);
			expect(text).not.toContain(token);
		}
	});

	it('writes no log with the address of the reader', async () => {
		const db = freshDatabase();
		const env = envFor(db);
		const lines: string[] = [];
		const spy = vi
			.spyOn(console, 'log')
			.mockImplementation((...args: unknown[]) => {
				lines.push(args.map(String).join(' '));
			});
		const error = vi
			.spyOn(console, 'error')
			.mockImplementation((...args: unknown[]) => {
				lines.push(args.map(String).join(' '));
			});
		try {
			await handler({ request: voteRequest('first-article', true), env });
			await handler({ request: readRequest(), env });
		} finally {
			spy.mockRestore();
			error.mockRestore();
		}
		expect(lines.join('\n')).not.toContain(ADDRESS);
	});

	it('answers the list of the most liked picks of a language', async () => {
		const db = freshDatabase();
		const env = envFor(db);
		const slugs = picks.filter((pick) => pick.lang === 'zh').map((pick) => pick.slug);
		expect(slugs.length).toBeGreaterThanOrEqual(6);

		for (const slug of slugs) {
			for (const address of ['203.0.113.1', '203.0.113.2', '203.0.113.3']) {
				const answer = await handler({
					request: voteRequest(slug, true, address),
					env,
				});
				expect(answer.status).toBe(200);
			}
		}

		const answer = await handler({ request: readRequest('/api/votes?lang=zh'), env });
		const body = await answer.json();
		// Six picks have three votes, and the list holds five of them.
		expect(body.mostLiked).toHaveLength(5);
		for (const item of body.mostLiked) {
			expect(item.votes).toBe(3);
			expect(item.href.startsWith('/zh/')).toBe(true);
			expect(item.href).toContain('#pick-');
		}

		// The list of the other language leads to its own pages.
		const other = await handler({ request: readRequest('/api/votes?lang=en'), env });
		const otherBody = await other.json();
		expect(otherBody.mostLiked).toHaveLength(5);
		for (const item of otherBody.mostLiked) {
			expect(item.href.startsWith('/en/')).toBe(true);
		}
	});

	it('answers no list when fewer than five picks have three votes', async () => {
		const db = freshDatabase();
		const env = envFor(db);
		const slugs = picks.filter((pick) => pick.lang === 'zh').map((pick) => pick.slug);

		for (const slug of slugs.slice(0, 4)) {
			for (const address of ['203.0.113.1', '203.0.113.2', '203.0.113.3']) {
				await handler({ request: voteRequest(slug, true, address), env });
			}
		}

		const answer = await handler({ request: readRequest('/api/votes?lang=zh'), env });
		const body = await answer.json();
		expect(body.mostLiked).toEqual([]);
	});

	it('answers no list when no language is asked for', async () => {
		const db = freshDatabase();
		const env = envFor(db);
		const answer = await handler({ request: readRequest(), env });
		const body = await answer.json();
		expect(body.mostLiked).toBeUndefined();
	});
});
