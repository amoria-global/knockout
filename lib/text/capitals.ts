/**
 * The rule of the platform for names and places: every word begins with a capital letter. "ishimwe eric" is Ishimwe Eric.
 *
 * Only first letters are touched. What somebody wrote in capitals stays, and so does a word with capitals inside ("iShoot"). Addresses of
 * the internet, emails and handles ("@kigali", "studio.rw/x") are left as they are, because there a letter can matter.
 * The backend keeps the same rule where it saves (NameCapitals.java).
 */
export function capitals(text: string): string {
  return text.replace(/\S+/g, (word) => {
    if (/@|:\/\/|\//.test(word) || /^www\./i.test(word) || /^\p{Ll}+\p{Lu}/u.test(word)) return word;
    // Jean-Paul, O'Neil and D'Andrea, but Eric's
    const up = (_m: string, before: string, letter: string) => before + letter.toUpperCase();
    return word.replace(/(^[^\p{L}\p{N}]*|-)(\p{Ll})/gu, up).replace(/^(\p{L}['’])(\p{Ll})/u, up);
  });
}

/** For a text of more than a name (a title, a few sentences about oneself): the beginning, and after a full stop. */
export function capitalStart(text: string): string {
  return text.replace(/(^\s*["'“‘(¿¡]*|[.!?]\s+["'“‘(¿¡]*)(\p{Ll}[^\s]*)/gu, (_m, before: string, word: string) => (/@|:\/\/|^www\.|^\p{Ll}+\p{Lu}/u.test(word) || /^[\p{Ll}\d-]+\.\p{Ll}{2,}/u.test(word) ? before + word : before + word[0].toUpperCase() + word.slice(1)));
}
