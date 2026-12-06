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
    const matches = emptyGroups();
    const fuzzy = emptyGroups();

    for (const key of groupKeys) {
      const exact: { item: RegEntity; refIndex: number }[] = [];
      for (const hit of fuses[key].search(input)) {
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
