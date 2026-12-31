import type { APIRoute } from 'astro';

import { entryPath, getEntries, type Entry } from '../lib/entries';
import { getPicks, type Pick } from '../lib/picks';
import {
	getTopics,
	itemsOfTopic,
	ITEMS_PER_PAGE,
	topicPagePath,
	topicPath,
	type Topic,
} from '../lib/topics';
import type { PublishedPick } from '../lib/votes';

/**
 * The picks of the site, as the site publishes them.
 *
 * The API of the votes has no other way to know which picks exist: it reads
 * this file of the same deployment. Every pick of the site is here, with the
 * language of its note and the page of that language where it is shown.
 *
 * The name of a pick is the same in every language it is written in, so the
 * Chinese and the English page of a pick share one number of votes.
 */
export const GET: APIRoute = async () => {
	const picks = await getPicks();
	const entries = await getEntries();
	const topics = getTopics();

	const published: PublishedPick[] = picks.map((pick) => ({
		slug: pick.slug,
		lang: pick.lang,
		title: pick.title,
		href: pageOf(pick, entries, picks, topics),
	}));

	return new Response(JSON.stringify(published), {
		headers: { 'Content-Type': 'application/json; charset=utf-8' },
	});
};

/**
 * The page of the language of the pick where the pick is shown.
 *
 * A pick is shown on the page of the entry that names it, or on the page of
 * the topic that holds it. A pick that is on no page has no address here,
 * and the list of the most liked leaves it out.
 */
function pageOf(
	pick: Pick,
	entries: Entry[],
	picks: Pick[],
	topics: Topic[],
): string {
	const anchor = `#pick-${pick.slug}`;

	const entry = entries.find(
		(candidate) =>
			candidate.lang === pick.lang &&
			candidate.picks.some((group) => group.items.includes(pick.slug)),
	);
	if (entry !== undefined) {
		return `${entryPath(entry.lang, entry.slug)}${anchor}`;
	}

	const topic = topics.find((candidate) => candidate.id === pick.topic);
	if (topic === undefined) return '';
	const items = itemsOfTopic(topic, pick.lang, entries, picks);
	const index = items.findIndex(
		(item) => item.section === 'pick' && item.pick.slug === pick.slug,
	);
	if (index === -1) return '';

	// The topic pages hold thirty things each, so the place of the pick
	// in the topic tells the page it is on.
	const page = Math.floor(index / ITEMS_PER_PAGE) + 1;
	const path =
		page === 1
			? topicPath(pick.lang, topic.id)
			: topicPagePath(pick.lang, topic.id, page);
	return `${path}${anchor}`;
}
