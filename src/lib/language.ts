/**
 * Where the reader's own choice of language is kept in the browser.
 *
 * The name follows the consent of Google Analytics (`agentera:ga-consent`),
 * and it lives in the `localStorage` of the device of the reader: nothing is
 * sent anywhere, and the choice does not follow the reader to another device.
 *
 * The key is the only thing this module holds. The matching of a language
 * tag lives in the script of the front page, which is the one that runs, so
 * that the code that ships is the code that is tested.
 */
export const LANG_CHOICE_KEY = 'agentera:lang';
