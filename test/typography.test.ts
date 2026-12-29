import { describe, expect, it } from 'vitest';

import { typographic } from '../src/lib/typography';

describe('the typographic punctuation of the plain text', () => {
	it('turns the straight quotes into the ones the body uses', () => {
		expect(typographic('It says it\'s done. "Really?"')).toBe('It says it’s done. “Really?”');
	});

	it('turns the apostrophes into the ones the body uses', () => {
		expect(typographic("Don't take \"done\" on trust.")).toBe(
			'Don’t take “done” on trust.',
		);
	});

	it('knows an apostrophe from a quote', () => {
		expect(typographic("rock 'n' roll '90s")).toBe('rock ‘n’ roll ’90s');
	});

	it('leaves the Chinese quotes alone', () => {
		expect(typographic('它说「做完了」，怎么查')).toBe('它说「做完了」，怎么查');
		expect(typographic('别信“做完了”这三个字')).toBe('别信“做完了”这三个字');
	});

	it('turns the dashes and the ellipsis, as the body does', () => {
		// The body gets this from the same engine, so the plain text has to
		// get it too: a title that says `--` must not say it alone.
		expect(typographic('a -- b')).toBe('a – b');
		expect(typographic('wait...')).toBe('wait…');
	});

	it('leaves a text without punctuation as it is', () => {
		expect(typographic('Building effective agents')).toBe('Building effective agents');
	});

	it('keeps the words inside the code of a title', () => {
		expect(typographic('What does `CLAUDE.md` do?')).toBe('What does CLAUDE.md do?');
	});

	it('keeps the tags of a title', () => {
		expect(typographic('What is <thinking>?')).toBe('What is <thinking>?');
	});
});
