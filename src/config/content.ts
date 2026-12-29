/**
 * Where the entry Markdown lives. The test suite points this at its own
 * fixtures so a test build never touches `content/`.
 */
export const CONTENT_DIR = process.env.AGENTERA_CONTENT_DIR ?? './content';
