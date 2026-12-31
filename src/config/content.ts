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

/**
 * Where the topics live: the shelves the pages and the picks stand on. The
 * test suite points this at the topics of its own fixtures.
 */
export const TOPICS_FILE = process.env.AGENTERA_TOPICS_FILE ?? './content/topics.json';
