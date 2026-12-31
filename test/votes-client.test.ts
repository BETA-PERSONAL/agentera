import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { initVotes } from '../src/lib/votes-client';
import { browserPage, buildSite, contentWithMorePicks } from './helpers';
import type { PublishedPick } from '../src/lib/votes';

let outDir = '';
let picks: PublishedPick[] = [];

beforeAll(() => {
	// The site of the test has more picks than the fixtures, so that the
	// list of the most liked has enough to show.
	const build = buildSite(contentWithMorePicks());
	expect(build.ok, build.output).toBe(true);
	outDir = build.outDir;
	picks = JSON.parse(readFileSync(path.join(outDir, 'picks.json'), 'utf8'));
});

/** A built page, in a browser of its own. */
function page(...parts: string[]): {
	document: Document;
	KeyboardEvent: typeof KeyboardEvent;
} {
	return browserPage(
		readFileSync(path.join(outDir, ...parts), 'utf8'),
		`https://agentera.link/${parts.join('/')}`,
	);
}

/** What the API was asked, and what it answers. */
interface Call {
	url: string;
	method: string;
	body: unknown;
}

interface Api {
	calls: Call[];
	fetch: typeof fetch;
}

/** An API that answers what the test says it answers. */
function api(answer: {
	get?: unknown;
	post?: unknown;
	/** The GET does not arrive. */
	brokenGet?: boolean;
	/** The POST is refused. */
	refusedPost?: boolean;
	/** The POST does not arrive. */
	brokenPost?: boolean;
}): Api {
	const calls: Call[] = [];
	const doFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
		const method = init?.method ?? 'GET';
		calls.push({
			url: String(input),
			method,
			body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
		});
		if (method === 'GET') {
			if (answer.brokenGet) throw new Error('the API does not answer');
			return json(answer.get ?? { counts: {}, mine: [] });
		}
		if (answer.refusedPost) return new Response('no', { status: 500 });
		if (answer.brokenPost) throw new Error('the answer is lost');
		return json(answer.post ?? { count: 1, voted: true });
	};
	return { calls, fetch: doFetch as typeof fetch };
}

/** An answer of the API. */
function json(body: unknown): Response {
	return new Response(JSON.stringify(body), {
		headers: { 'Content-Type': 'application/json' },
	});
}

/** The end of the promises of the page. */
function settle(): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('the button of the vote', () => {
	it('appears with the label of the page', async () => {
		const window = page('zh', 'picked', 'index.html');
		const { fetch } = api({ get: { counts: {}, mine: [] } });
		await initVotes({ document: window.document, fetch });

		const button = window.document.querySelector(
			'.vote-slot[data-pick="first-article"] button',
		);
		expect(button).not.toBeNull();
		expect(button?.tagName).toBe('BUTTON');
		expect(button?.getAttribute('type')).toBe('button');
		expect(button?.textContent).toBe('赞');
		expect(button?.getAttribute('aria-pressed')).toBe('false');
	});

	it('has the label of the English page in English', async () => {
		const window = page('en', 'picked', 'index.html');
		const { fetch } = api({ get: { counts: {}, mine: [] } });
		await initVotes({ document: window.document, fetch });

		const button = window.document.querySelector(
			'.vote-slot[data-pick="first-article"] button',
		);
		expect(button?.textContent).toBe('Vote');
	});

	it('says that the reader has voted', async () => {
		const window = page('zh', 'picked', 'index.html');
		const { fetch } = api({ get: { counts: {}, mine: ['first-article'] } });
		await initVotes({ document: window.document, fetch });

		const button = window.document.querySelector(
			'.vote-slot[data-pick="first-article"] button',
		);
		expect(button?.getAttribute('aria-pressed')).toBe('true');
	});

	it('shows the number of votes only when it is above zero', async () => {
		const window = page('zh', 'picked', 'index.html');
		const { fetch } = api({
			get: { counts: { 'first-article': 3, 'second-article': 0 }, mine: [] },
		});
		await initVotes({ document: window.document, fetch });

		const shown = window.document.querySelector(
			'.vote-slot[data-pick="first-article"] .vote-count',
		);
		expect(shown?.textContent).toBe('3 票');
		// The number stands after the button, as it does after a click.
		expect(shown?.previousElementSibling?.className).toBe('vote-button');

		const hidden = window.document.querySelector(
			'.vote-slot[data-pick="second-article"] .vote-count',
		);
		expect(hidden).toBeNull();
	});

	it('votes when the reader activates the button', async () => {
		const window = page('zh', 'picked', 'index.html');
		const { calls, fetch } = api({ get: { counts: {}, mine: [] } });
		await initVotes({ document: window.document, fetch });

		const button = window.document.querySelector<HTMLElement>(
			'.vote-slot[data-pick="first-article"] button',
		);
		expect(button).not.toBeNull();

		// The button is a real button, so the keyboard of the browser
		// sends the click of it. The test plays that activation: the key
		// goes down, and the browser clicks the button.
		button?.dispatchEvent(
			new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
		);
		button?.click();
		await settle();

		const votes = calls.filter((call) => call.method === 'POST');
		expect(votes).toHaveLength(1);
		expect(votes[0].body).toEqual({ pick: 'first-article', vote: true });
		expect(button?.getAttribute('aria-pressed')).toBe('true');
	});

	it('takes the vote back when the reader presses it again', async () => {
		const window = page('zh', 'picked', 'index.html');
		const { calls, fetch } = api({
			get: { counts: { 'first-article': 1 }, mine: ['first-article'] },
			post: { count: 0, voted: false },
		});
		await initVotes({ document: window.document, fetch });

		const button = window.document.querySelector<HTMLElement>(
			'.vote-slot[data-pick="first-article"] button',
		);
		button?.click();
		await settle();

		const votes = calls.filter((call) => call.method === 'POST');
		expect(votes[0].body).toEqual({ pick: 'first-article', vote: false });
		expect(button?.getAttribute('aria-pressed')).toBe('false');
		expect(
			window.document.querySelector('.vote-slot[data-pick="first-article"] .vote-count'),
		).toBeNull();
	});

	it('leaves the page as it is when the API does not answer', async () => {
		const window = page('zh', 'picked', 'index.html');
		const before = window.document.body.innerHTML;
		const { fetch } = api({ brokenGet: true });
		await initVotes({ document: window.document, fetch });

		expect(window.document.body.innerHTML).toBe(before);
		expect(window.document.querySelector('.vote-button')).toBeNull();
	});

	it('leaves the page as it was when the vote is refused', async () => {
		const window = page('zh', 'picked', 'index.html');
		const { fetch } = api({
			get: { counts: { 'first-article': 1 }, mine: [] },
			refusedPost: true,
		});
		await initVotes({ document: window.document, fetch });

		const button = window.document.querySelector<HTMLElement>(
			'.vote-slot[data-pick="first-article"] button',
		);
		button?.click();
		await settle();

		// The vote may have gone through and the answer lost, so the page
		// says nothing about this pick any more.
		expect(
			window.document.querySelector('.vote-slot[data-pick="first-article"] button'),
		).toBeNull();
		expect(
			window.document.querySelector('.vote-slot[data-pick="first-article"] .vote-count'),
		).toBeNull();
		expect(
			window.document
				.querySelector('.vote-slot[data-pick="first-article"]')
				?.hasAttribute('hidden'),
		).toBe(true);
		// The other pick is untouched, and so is the rest of the page.
		expect(
			window.document.querySelector('.vote-slot[data-pick="second-article"] button'),
		).not.toBeNull();
		expect(window.document.querySelector('.pick')?.textContent).toContain(
			'怎样做一个能把活干完的 agent',
		);
	});

	it('leaves the page as it was when the answer is lost', async () => {
		const window = page('zh', 'picked', 'index.html');
		const { fetch } = api({
			get: { counts: { 'first-article': 1 }, mine: [] },
			brokenPost: true,
		});
		await initVotes({ document: window.document, fetch });

		const button = window.document.querySelector<HTMLElement>(
			'.vote-slot[data-pick="first-article"] button',
		);
		button?.click();
		await settle();

		expect(
			window.document.querySelector('.vote-slot[data-pick="first-article"] button'),
		).toBeNull();
		expect(
			window.document.querySelector('.vote-slot[data-pick="first-article"] .vote-count'),
		).toBeNull();
		expect(
			window.document
				.querySelector('.vote-slot[data-pick="first-article"]')
				?.hasAttribute('hidden'),
		).toBe(true);
		expect(
			window.document.querySelector('.vote-slot[data-pick="second-article"] button'),
		).not.toBeNull();
	});

	it('asks for nothing on a page with no pick and no list', async () => {
		const window = page('zh', 'about', 'index.html');
		const { calls, fetch } = api({ get: { counts: {}, mine: [] } });
		await initVotes({ document: window.document, fetch });

		expect(calls).toHaveLength(0);
	});
});

describe('the list of the most liked picks', () => {
	it('leads to the pick on a page of the language', async () => {
		const window = page('zh', 'index.html');
		const zh = picks.filter((pick) => pick.lang === 'zh');
		const { calls, fetch } = api({
			get: {
				counts: Object.fromEntries(zh.map((pick) => [pick.slug, 3])),
				mine: [],
				mostLiked: zh.slice(0, 5).map((pick) => ({
					slug: pick.slug,
					title: pick.title,
					href: pick.href,
					votes: 3,
				})),
			},
		});
		await initVotes({ document: window.document, fetch });

		// The home page asks for the list of its own language.
		expect(calls[0].url).toBe('/api/votes?lang=zh');

		const section = window.document.querySelector('#most-liked');
		expect(section?.hasAttribute('hidden')).toBe(false);

		const links = [...window.document.querySelectorAll('#most-liked a')];
		expect(links).toHaveLength(5);
		for (const link of links) {
			const href = link.getAttribute('href') ?? '';
			const [page, anchor] = href.split('#');
			expect(page.startsWith('/zh/')).toBe(true);
			// The link leads to a page that really holds the pick.
			const html = readFileSync(
				path.join(outDir, page.replace(/^\//, ''), 'index.html'),
				'utf8',
			);
			expect(html).toContain(`id="${anchor}"`);
		}
	});

	it('stays hidden when the API has no list', async () => {
		const window = page('zh', 'index.html');
		const { fetch } = api({ get: { counts: {}, mine: [], mostLiked: [] } });
		await initVotes({ document: window.document, fetch });

		const section = window.document.querySelector('#most-liked');
		expect(section?.hasAttribute('hidden')).toBe(true);
		expect(window.document.querySelectorAll('#most-liked li')).toHaveLength(0);
	});
});
