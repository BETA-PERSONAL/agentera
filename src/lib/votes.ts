/**
 * The rules of the votes: the window of thirty days, the address of the
 * reader, the hash that stands for the reader, and the list of the most
 * liked picks.
 *
 * The module is pure: no Node, no Astro, no browser. The Function, the
 * build and the tests all read the same rules from here.
 */

/** How long a vote counts, in days. */
export const VOTE_WINDOW_DAYS = 30;

/** How long a vote counts, in milliseconds. */
export const VOTE_WINDOW_MS = VOTE_WINDOW_DAYS * 24 * 60 * 60 * 1000;

/** How many readers a pick needs before the list may hold it. */
export const VOTES_TO_LIST = 3;

/** How many picks need those votes before the list appears. */
export const PICKS_TO_LIST = 5;

/** How many picks the list holds. */
export const LIST_SIZE = 5;

/** One pick of the site, as the site publishes it. */
export interface PublishedPick {
	/** The name of the pick: the same in every language it is written in. */
	slug: string;
	/** The language of the note: the folder the pick lives in. */
	lang: string;
	title: string;
	/** The page of that language where the pick is shown, with its anchor. */
	href: string;
}

/** One pick of the list of the most liked. */
export interface MostLiked {
	slug: string;
	title: string;
	href: string;
	votes: number;
}

/**
 * The address of the reader, as the site keeps it: the address itself for
 * IPv4, and the /64 of the address for IPv6.
 *
 * The /64 is the smallest part of an IPv6 address that one person usually
 * keeps: it is the part a network gives to one household. Two addresses of
 * one /64 are one reader.
 *
 * An address that is neither an IPv4 nor an IPv6 address has no place here,
 * and the answer is empty.
 */
export function normaliseAddress(address: string): string {
	const text = address.trim().toLowerCase();
	if (text === '') return '';

	// An IPv4 address in the shape of an IPv6 one: `::ffff:192.0.2.1`.
	if (text.startsWith('::ffff:')) {
		const mapped = ipv4(text.slice('::ffff:'.length));
		if (mapped !== null) return mapped;
	}

	const four = ipv4(text);
	if (four !== null) return four;

	const groups = ipv6(text);
	if (groups === null) return '';

	// The first four groups are the /64.
	return `${groups.slice(0, 4).map((group) => group.toString(16)).join(':')}::`;
}

/** An IPv4 address, as four numbers, or nothing when it is not one. */
function ipv4(text: string): string | null {
	const parts = text.split('.');
	if (parts.length !== 4) return null;
	const bytes: number[] = [];
	for (const part of parts) {
		if (!/^\d{1,3}$/.test(part)) return null;
		const value = Number(part);
		if (value > 255) return null;
		bytes.push(value);
	}
	return bytes.join('.');
}

/** An IPv6 address, as eight numbers, or nothing when it is not one. */
function ipv6(text: string): number[] | null {
	let address = text;

	// An IPv6 address whose last part is an IPv4 address: those four bytes
	// are the last two groups.
	const lastColon = address.lastIndexOf(':');
	const tail = address.slice(lastColon + 1);
	if (tail.includes('.')) {
		const four = ipv4(tail);
		if (four === null) return null;
		const bytes = four.split('.').map(Number);
		const high = ((bytes[0] << 8) | bytes[1]).toString(16);
		const low = ((bytes[2] << 8) | bytes[3]).toString(16);
		address = `${address.slice(0, lastColon + 1)}${high}:${low}`;
	}

	const halves = address.split('::');
	if (halves.length > 2) return null;
	const head = halves[0] === '' ? [] : halves[0].split(':');
	const rest = halves.length === 1 || halves[1] === '' ? [] : halves[1].split(':');
	const missing = 8 - head.length - rest.length;
	if (halves.length === 1) {
		if (head.length !== 8) return null;
	} else if (missing < 1) {
		// `::` stands for at least one group.
		return null;
	}

	const groups = [...head, ...Array(missing).fill('0'), ...rest];
	if (groups.length !== 8) return null;
	const numbers: number[] = [];
	for (const group of groups) {
		if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
		numbers.push(parseInt(group, 16));
	}
	return numbers;
}

/**
 * The value that stands for one reader of one pick.
 *
 * It is the HMAC-SHA256 of the secret of the site over the name of the pick
 * and the address of the reader. The pick is inside the hash, so the votes
 * of one reader cannot be linked to each other: the values of two picks of
 * the same reader tell nothing about each other.
 *
 * The address is inside the hash too, and nowhere else: it is never stored,
 * never logged and never answered.
 *
 * The name of the pick and the address are joined with a line, which is in
 * neither of them: no two pairs of them make one message, so the hash of
 * one pick of one reader is the hash of that reader and of no other.
 */
export async function fingerprint(
	secret: string,
	pick: string,
	address: string,
): Promise<string> {
	const key = await keyOf(secret);
	const signature = await crypto.subtle.sign(
		'HMAC',
		key,
		new TextEncoder().encode(`${pick}\n${address}`),
	);
	return Array.from(new Uint8Array(signature))
		.map((byte) => byte.toString(16).padStart(2, '0'))
		.join('');
}

/**
 * The key of the secret of the site.
 *
 * The key is kept, so that a request with many picks does not read the
 * secret again for every one of them.
 */
const keys = new Map<string, Promise<CryptoKey>>();

function keyOf(secret: string): Promise<CryptoKey> {
	let key = keys.get(secret);
	if (key === undefined) {
		key = crypto.subtle.importKey(
			'raw',
			new TextEncoder().encode(secret),
			{ name: 'HMAC', hash: 'SHA-256' },
			false,
			['sign'],
		);
		keys.set(secret, key);
	}
	return key;
}

/**
 * The picks of the list of the most liked.
 *
 * The list holds the picks of one language that have at least
 * `VOTES_TO_LIST` votes, and it appears only when at least `PICKS_TO_LIST`
 * picks of that language have them. A pick that has no page of that language
 * is left out: an item of the list has to lead somewhere.
 *
 * The order is the number of votes, most first, and then the order of the
 * site, so that the list never moves about by itself.
 */
export function mostLiked(
	counts: Record<string, number>,
	picks: PublishedPick[],
	lang: string,
): MostLiked[] {
	const candidates = picks
		.map((pick, order) => ({ pick, order }))
		.filter(({ pick }) => pick.lang === lang && pick.href !== '')
		.filter(({ pick }) => (counts[pick.slug] ?? 0) >= VOTES_TO_LIST);

	if (candidates.length < PICKS_TO_LIST) return [];

	return candidates
		.sort((a, b) => {
			const votes = (counts[b.pick.slug] ?? 0) - (counts[a.pick.slug] ?? 0);
			return votes !== 0 ? votes : a.order - b.order;
		})
		.slice(0, LIST_SIZE)
		.map(({ pick }) => ({
			slug: pick.slug,
			title: pick.title,
			href: pick.href,
			votes: counts[pick.slug] ?? 0,
		}));
}

/** The part of the D1 API that the Function uses. */
export interface D1Result<T> {
	results: T[];
	success: boolean;
}

/** One statement of D1, with the values it is bound to. */
export interface D1Statement {
	bind(...values: unknown[]): D1Statement;
	run(): Promise<D1Result<unknown>>;
	all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
	first<T = Record<string, unknown>>(): Promise<T | null>;
}

/** The database of the votes. */
export interface D1Database {
	prepare(query: string): D1Statement;
}

/** The static files of the same deployment. */
export interface AssetsBinding {
	fetch(input: Request | URL | string): Promise<Response>;
}
