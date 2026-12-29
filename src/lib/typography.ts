import { markdownToMdast } from 'satteri';

/**
 * The typographic punctuation of the body, for the text that never goes
 * through the Markdown renderer: an entry title, a summary, the title of a
 * source.
 *
 * The body is rendered by `satteri`, the engine Astro installs, with smart
 * punctuation on. The same engine gives plain text the same treatment, so
 * the two can never drift apart: the straight quotes in a title become the
 * same `“ ”` and `’` the body uses, and so do `--` and `...`.
 */
export function typographic(text: string): string {
	const tree = markdownToMdast(text, { features: { smartPunctuation: true } });
	return textOf(tree);
}

interface Node {
	type: string;
	value?: string;
	children?: Node[];
}

/**
 * The text of a tree, with the markup gone and the punctuation kept.
 *
 * Every node that carries text carries it in `value` — a word, a piece of
 * inline code, a tag. The children of a node are the text between the marks.
 * Both are kept, or a title would lose the words inside `code` and the tags.
 */
function textOf(node: Node): string {
	const own = node.value ?? '';
	return own + (node.children ?? []).map(textOf).join('');
}
