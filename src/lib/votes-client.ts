/**
 * The button of the vote, and the list of the most liked picks.
 *
 * The site is static: the votes change between two builds, so the browser
 * asks the API and fills the page. Without the browser, or when the API
 * does not answer, the page stays as it was built: no button, no count and
 * no list. When a vote fails, the pick goes back to that as well: the vote
 * may have gone through and the answer been lost, so the page says nothing
 * about that pick rather than something that may be wrong.
 */

import { VOTE_LABELS, type VoteLabels } from './labels';

/** What the API answers. */
export interface VotesAnswer {
	/** The number of votes of every pick that has one. */
	counts: Record<string, number>;
	/** The picks this reader voted for. */
	mine: string[];
	/** The most liked picks of a language, when the API was asked for one. */
	mostLiked?: { slug: string; title: string; href: string; votes: number }[];
}

export interface VotesClientOptions {
	/** The document of the page. */
	document?: Document;
	/** The way to reach the API. */
	fetch?: typeof fetch;
	/** The address of the API. */
	endpoint?: string;
}

/**
 * The votes of the page.
 *
 * The page is asked once: the numbers of the votes of every pick come with
 * the picks this reader voted for, and with the list of the most liked when
 * the page has one.
 */
export async function initVotes(options: VotesClientOptions = {}): Promise<void> {
	const doc = options.document ?? (globalThis as { document?: Document }).document;
	if (doc === undefined) return;
	const doFetch = options.fetch ?? (globalThis as { fetch?: typeof fetch }).fetch;
	if (doFetch === undefined) return;
	const endpoint = options.endpoint ?? '/api/votes';

	const slots = Array.from(doc.querySelectorAll('.vote-slot'));
	const section = doc.querySelector('#most-liked');
	// A page with no pick and no list of the most liked asks for nothing.
	if (slots.length === 0 && section === null) return;

	const lang = doc.documentElement.lang === 'zh' ? 'zh' : 'en';
	const ui = VOTE_LABELS[lang];

	let answer: VotesAnswer;
	try {
		const address = section === null ? endpoint : `${endpoint}?lang=${lang}`;
		const response = await doFetch(address, {
			headers: { Accept: 'application/json' },
		});
		if (!response.ok) return;
		answer = (await response.json()) as VotesAnswer;
	} catch {
		// The API did not answer: the page stays as it was built.
		return;
	}

	for (const slot of slots) {
		fillSlot(slot, answer, ui, doFetch, endpoint);
	}
	fillList(section, answer, ui);
}

/**
 * The button of one pick.
 *
 * The button is a real button, so the keyboard works with it, and it says
 * whether the reader has voted with `aria-pressed`. The number of votes is
 * shown only when it is above zero.
 */
function fillSlot(
	slot: Element,
	answer: VotesAnswer,
	ui: VoteLabels,
	doFetch: typeof fetch,
	endpoint: string,
): void {
	const pick = slot.getAttribute('data-pick');
	if (pick === null || pick === '') return;

	const doc = slot.ownerDocument;
	let pressed = (answer.mine ?? []).includes(pick);

	const button = doc.createElement('button');
	button.type = 'button';
	button.className = 'vote-button';
	button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
	button.textContent = ui.vote;
	// Before the number: `show` puts the number at the end of the slot.
	slot.append(button);

	/** The number of votes, shown only when it is above zero. */
	let counter: Element | null = null;
	const show = (votes: number) => {
		if (votes > 0) {
			if (counter === null) {
				counter = doc.createElement('span');
				counter.className = 'vote-count';
				slot.append(counter);
			}
			counter.textContent = ui.voteCount(votes);
			return;
		}
		if (counter !== null) {
			counter.remove();
			counter = null;
		}
	};
	show(answer.counts?.[pick] ?? 0);

	/**
	 * The page as it was built: no button and no number of votes.
	 *
	 * The vote may have gone through and the answer may have been lost,
	 * so what the page says about this pick may be wrong. The page says
	 * nothing then, and the reader may try again.
	 */
	const restore = () => {
		button.remove();
		if (counter !== null) {
			counter.remove();
			counter = null;
		}
		slot.setAttribute('hidden', '');
	};

	const vote = async () => {
		const next = !pressed;
		try {
			const response = await doFetch(endpoint, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ pick, vote: next }),
			});
			if (!response.ok) {
				restore();
				return;
			}
			const answer = (await response.json()) as { count?: number };
			pressed = next;
			button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
			show(answer.count ?? 0);
		} catch {
			// The vote did not go through, or the answer was lost: the
			// page goes back to what it was built, and nothing of the
			// reader stands there.
			restore();
		}
	};

	button.addEventListener('click', () => {
		void vote();
	});

	slot.removeAttribute('hidden');
}

/**
 * The list of the most liked picks of the home page.
 *
 * The list stays hidden when the API has nothing to say: it appears only
 * when there are enough picks with enough votes.
 */
function fillList(
	section: Element | null,
	answer: VotesAnswer,
	ui: VoteLabels,
): void {
	if (section === null) return;
	const items = answer.mostLiked ?? [];
	if (items.length === 0) return;
	const list = section.querySelector('ul');
	if (list === null) return;

	const doc = section.ownerDocument;
	for (const item of items) {
		const entry = doc.createElement('li');
		const link = doc.createElement('a');
		link.setAttribute('href', item.href);
		link.textContent = item.title;
		entry.append(link);

		const meta = doc.createElement('div');
		meta.className = 'meta';
		meta.textContent = ui.voteCount(item.votes);
		entry.append(meta);

		list.append(entry);
	}

	section.removeAttribute('hidden');
}
