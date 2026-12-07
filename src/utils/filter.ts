import Fuse from 'fuse.js';
import type { RegEntity } from '../types/reg';

export type EntityGroups = {
  new: RegEntity[];
  passed: RegEntity[];
  failed: RegEntity[];
  deleted: RegEntity[];
};

export type FilterResult = {
  input: string;
  matches: EntityGroups;
  fuzzy: EntityGroups;
};

export const groupKeys = ['failed', 'new', 'deleted', 'passed'] as const;

export const emptyGroups = (): EntityGroups => ({
  new: [],
  passed: [],
  failed: [],
  deleted: [],
});

// Mirrors how Fuse's extended search splits a query (fuse.js `parseQuery`), so that a "match"
// is judged on the same terms Fuse searched for.
const SPACE_RE = / +(?=(?:[^"]*"[^"]*")*[^"]*$)/;

const literalPatterns = [
  /^="(.*)"$/,
  /^'"(.*)"$/,
  /^\^"(.*)"$/,
  /^"(.*)"\$$/,
  /^"(.*)"$/,
  /^=(.*)$/,
  /^'(.*)$/,
  /^\^(.*)$/,
  /^(.*)\$$/,
];

const toLiteral = (token: string) => {
  for (const pattern of literalPatterns) {
    const m = token.match(pattern);
    if (m != null) {
      return m[1];
    }
  }
  return token;
};

/**
 * Returns the literal terms of a query, one array per `|` alternative.
 * Negated terms (`!term`) are left out, because an item Fuse returns already satisfies them.
 */
export const parseTerms = (input: string): string[][] =>
  input.split('|').map((alternative) =>
    alternative
      .trim()
      .split(SPACE_RE)
      .filter((token) => token.trim() !== '' && !token.startsWith('!'))
      .map((token) => toLiteral(token).toLowerCase())
      .filter((term) => term !== ''),
  );

export const containsTerms = (name: string, terms: string[][]) => {
  const value = name.toLowerCase();
  return terms.some((alternative) =>
    alternative.every((term) => value.includes(term)),
  );
};

/**
 * Splits text into parts, marking the parts that equal one of the terms (case-insensitive).
 */
export const highlightParts = (
  text: string,
  terms: string[][],
): { text: string; match: boolean }[] => {
  const flat = [...new Set(terms.flat())].filter((term) => term !== '');
  if (flat.length === 0) {
    return [{ text, match: false }];
  }

  const lower = text.toLowerCase();
  const marked = new Array<boolean>(text.length).fill(false);
  for (const term of flat) {
    let index = lower.indexOf(term);
    while (index !== -1) {
      marked.fill(true, index, index + term.length);
      index = lower.indexOf(term, index + term.length);
    }
  }

  const parts: { text: string; match: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1];
    if (last != null && last.match === marked[i]) {
      last.text += text[i];
    } else {
      parts.push({ text: text[i], match: marked[i] });
    }
  }
  return parts;
};

// Fuse makes one full pass over every name for each 32 characters of a fuzzy term, so a pasted
// path costs several passes. Its first part is often an extra directory, and names differ at
// their end, so the last 32 characters are matched fuzzily; `matches` still needs the whole term,
// because `parseTerms` reads the input as typed.
const FUZZY_TERM_MAX = 32;

const shortenFuzzyTerm = (token: string) => {
  const quoted = token.match(/^"(.*)"$/);
  if (quoted == null && (token.startsWith('!') || toLiteral(token) !== token)) {
    return token;
  }
  const literal = quoted != null ? quoted[1] : token;
  if (literal.length <= FUZZY_TERM_MAX) {
    return token;
  }
  // Unquoted, a tail starting with `!`, `=`, `^` or `'` would turn into one of those operators.
  return `"${literal.slice(-FUZZY_TERM_MAX)}"`;
};

const toFuseQuery = (input: string) =>
  input
    .split('|')
    .map((alternative) =>
      alternative.split(SPACE_RE).map(shortenFuzzyTerm).join(' '),
    )
    .join('|');

/**
 * Builds the search index once and returns a function that splits the entities into items
 * containing every term (`matches`, in the report's order) and the rest of Fuse's hits
 * (`fuzzy`, best score first).
 */
export const createEntityFilter = (groups: EntityGroups) => {
  const fuses = Object.fromEntries(
    groupKeys.map((key) => [
      key,
      new Fuse(groups[key], {
        keys: ['name'],
        isCaseSensitive: false,
        threshold: 0.2,
        // Without it, a match starting past about the 20th character is dropped, and names are paths.
        ignoreLocation: true,
        useExtendedSearch: true,
        includeScore: true,
        shouldSort: true,
      }),
    ]),
  ) as Record<keyof EntityGroups, Fuse<RegEntity>>;

  return (input: string): FilterResult => {
    const terms = parseTerms(input);
    const query = toFuseQuery(input);
    const matches = emptyGroups();
    const fuzzy = emptyGroups();

    for (const key of groupKeys) {
      const exact: { item: RegEntity; refIndex: number }[] = [];
      for (const hit of fuses[key].search(query)) {
        if (containsTerms(hit.item.name, terms)) {
          exact.push(hit);
        } else {
          fuzzy[key].push(hit.item);
        }
      }
      matches[key] = exact
        .sort((a, b) => a.refIndex - b.refIndex)
        .map(({ item }) => item);
    }

    return { input, matches, fuzzy };
  };
};
