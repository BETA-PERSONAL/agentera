import { ISSUE_NEW_URL } from '../config/site';
import type { Lang } from './entries';

/**
 * The longest quotation that goes into an issue. The rest is cut, and the cut
 * text ends with an ellipsis, so the address of the issue stays short.
 */
export const MAX_QUOTE = 300;

/** The mark of a cut quotation. */
export const ELLIPSIS = '…';

/** The mark every line of a quotation starts with. */
export const QUOTE_PREFIX = '> ';

/** The words of the report, in the language of the page. */
export interface ReportText {
	/** The word of the link in the footer, and of the title of the issue. */
	mistake: string;
	/** The button that appears when the reader selects text. */
	button: string;
	/** The heading before the address of the page. */
	page: string;
	/** The heading before the quotation. */
	quotation: string;
	/** The heading before the line where the reader says what is wrong. */
	whatIsWrong: string;
}

export const REPORT: Record<Lang, ReportText> = {
	zh: {
		mistake: '报告错误',
		button: '报告这段',
		page: '页面',
		quotation: '引文',
		whatIsWrong: '哪里不对',
	},
	en: {
		mistake: 'Report a mistake',
		button: 'Report this',
		page: 'Page',
		quotation: 'Quotation',
		whatIsWrong: 'What is wrong',
	},
};

/**
 * The selected text as a Markdown quotation: every line starts with `> `.
 *
 * The text is cut at `MAX_QUOTE` code points, not at UTF-16 units. A cut
 * inside an emoji leaves half a character behind, and `encodeURIComponent`
 * throws on a lone surrogate, so the button would open nothing at all.
 */
export function quote(text: string): string {
	const points = [...text];
	const cut =
		points.length > MAX_QUOTE ? `${points.slice(0, MAX_QUOTE).join('')}${ELLIPSIS}` : text;
	return cut
		.split('\n')
		.map((line) => `${QUOTE_PREFIX}${line}`)
		.join('\n');
}

/**
 * The body of the issue: the address of the page, the text the reader
 * selected as a quotation, and the empty line where the reader says what is
 * wrong. Without a selected text the body carries the address alone.
 */
export function reportBody(lang: Lang, page: string, selected?: string): string {
	const text = REPORT[lang];
	const lines = [`${text.page}: ${page}`, ''];
	if (selected !== undefined) {
		lines.push(`${text.quotation}:`, quote(selected), '');
	}
	lines.push(`${text.whatIsWrong}:`, '');
	return lines.join('\n');
}

/**
 * The address of a new issue, with its title and its body filled in.
 *
 * The title carries the address of the page, so the reader does not have to
 * say which page is wrong; the body carries the text the reader selected,
 * when there is one.
 */
export function reportUrl(lang: Lang, page: string, selected?: string): string {
	const title = `${REPORT[lang].mistake}: ${page}`;
	const body = reportBody(lang, page, selected);
	return `${ISSUE_NEW_URL}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
