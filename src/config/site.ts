/**
 * The one place the site URL lives. Canonical links, hreflang links, the
 * sitemap and both RSS feeds read it, so the site can move by editing this
 * file alone.
 */
export const SITE_URL = 'https://agentera.link';

export const SITE_NAME = 'Agentera';

export const SITE_DESCRIPTION = 'An encyclopedia of AI and agents, in Chinese and English.';

/** Where the code and the words live, and where a reader reports a mistake. */
export const REPO_SLUG = 'BETA-PERSONAL/agentera';

export const REPO_URL = `https://github.com/${REPO_SLUG}`;

/** A new issue in the repository, with its title still to be written. */
export const ISSUE_NEW_URL = `${REPO_URL}/issues/new`;

/**
 * The license of the words, as `LICENSE` states it: the text is under
 * CC BY-NC-SA 4.0, the code under MIT.
 */
export const LICENSE_URL = 'https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode';

/**
 * The Google Analytics 4 measurement ID, for example `G-ABC1234567`. The
 * owner fills this in when the site has one; while it is empty the site asks
 * nobody and loads no Google script.
 *
 * The environment variable wins over the constant, and `??` is deliberate: an
 * empty value in the environment wins over the constant too, so a build can
 * carry an ID or carry none without the constant having to change.
 */
const OWNER_GA_MEASUREMENT_ID = '';

export const GA_MEASUREMENT_ID =
	process.env.AGENTERA_GA_MEASUREMENT_ID ?? OWNER_GA_MEASUREMENT_ID;
