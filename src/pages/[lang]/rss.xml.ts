import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';

import { SITE_NAME, SITE_URL } from '../../config/site';
import { LANGS, entryPath, getEntries, languageHomePath, sortEntries } from '../../lib/entries';

export function getStaticPaths() {
	return LANGS.map((lang) => ({ params: { lang } }));
}

/**
 * One feed per language. An item carries the title, the summary, the date
 * and the link — never the body of the entry.
 */
export const GET: APIRoute = async ({ params }) => {
	const lang = params.lang as 'zh' | 'en';
	const entries = sortEntries((await getEntries()).filter((entry) => entry.lang === lang));

	return rss({
		title: `${SITE_NAME} (${lang})`,
		description: lang === 'zh' ? '给想用好 agent、想更懂 agent 的人的百科全书。' : 'An encyclopedia of AI and agents for people who want to use agents better or know them better.',
		site: new URL(languageHomePath(lang), SITE_URL).href,
		items: entries.map((entry) => ({
			title: entry.title,
			description: entry.summary,
			pubDate: entry.checked,
			link: new URL(entryPath(entry.lang, entry.slug), SITE_URL).href,
		})),
		customData: `<language>${lang}</language>`,
	});
};
