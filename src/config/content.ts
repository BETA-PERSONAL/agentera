/**
 * Where the entry Markdown lives. The test suite points this at its own
 * fixtures so a test build never touches `content/`.
 */
export const CONTENT_DIR = process.env.AGENTERA_CONTENT_DIR ?? './content';

/**
 * Where the pick Markdown lives: one folder for the language of the note,
 * one file for each work. The test suite points this at the picks of its own
 * fixtures.
 */
export const PICKS_DIR = process.env.AGENTERA_PICKS_DIR ?? './content/picks';
