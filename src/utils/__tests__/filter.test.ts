import { describe, expect, test } from 'vitest';
import { createRegEntity } from '../../mocks';
import type { EntityGroups } from '../filter';
import {
  containsTerms,
  createEntityFilter,
  emptyGroups,
  highlightParts,
  parseTerms,
} from '../filter';

const passed = (...names: string[]): EntityGroups => ({
  ...emptyGroups(),
  passed: names.map((name) => createRegEntity({ id: name, name })),
});

const names = (entities: { name: string }[]) => entities.map((e) => e.name);

describe('parseTerms', () => {
  test.each([
    ['light', [['light']]],
    ['Button primary', [['button', 'primary']]],
    ["'tablet !group", [['tablet']]],
    ['^components primary.png$', [['components', 'primary.png']]],
    ['=exact "two words"', [['exact', 'two words']]],
    ['dark | light', [['dark'], ['light']]],
    ['!only', [[]]],
  ])('%s', (input, expected) => {
    expect(parseTerms(input)).toEqual(expected);
  });
});

describe('containsTerms', () => {
  test('needs every term of one alternative', () => {
    const terms = parseTerms('button primary | footer');
    expect(containsTerms('components/Button/primary.png', terms)).toBe(true);
    expect(containsTerms('components/Button/default.png', terms)).toBe(false);
    expect(containsTerms('Organisms/Footer/default.png', terms)).toBe(true);
  });
});

describe('highlightParts', () => {
  test('marks every occurrence, ignoring case', () => {
    expect(highlightParts('Tablet-tablet.png', parseTerms('tablet'))).toEqual([
      { text: 'Tablet', match: true },
      { text: '-', match: false },
      { text: 'tablet', match: true },
      { text: '.png', match: false },
    ]);
  });

  test('returns the text as is without terms', () => {
    expect(highlightParts('a.png', parseTerms('!a'))).toEqual([
      { text: 'a.png', match: false },
    ]);
  });
});

describe('createEntityFilter', () => {
  test('finds a word late in a long path', () => {
    const filter = createEntityFilter(
      passed(
        'light.png',
        'screen-registry/admin-knowledge-filled-light-ru-1440.png',
      ),
    );
    expect(names(filter('light').matches.passed)).toEqual([
      'light.png',
      'screen-registry/admin-knowledge-filled-light-ru-1440.png',
    ]);
  });

  test('splits exact matches from fuzzy ones', () => {
    const filter = createEntityFilter(
      passed(
        'components/Table/default-mobile.png',
        'components/Footer/default-tablet.png',
        'pages/Card/loading-tablet.png',
      ),
    );
    const result = filter('tablet');
    expect(names(result.matches.passed)).toEqual([
      'components/Footer/default-tablet.png',
      'pages/Card/loading-tablet.png',
    ]);
    expect(names(result.fuzzy.passed)).toEqual([
      'components/Table/default-mobile.png',
    ]);
  });

  test('keeps the report order for matches', () => {
    const filter = createEntityFilter(
      passed('b/dark-mode.png', 'dark.png', 'a/very/long/path/dark.png'),
    );
    expect(names(filter('dark').matches.passed)).toEqual([
      'b/dark-mode.png',
      'dark.png',
      'a/very/long/path/dark.png',
    ]);
  });

  test('a typo only finds fuzzy matches', () => {
    const filter = createEntityFilter(passed('pages/settings/dark-mode.png'));
    const result = filter('setings');
    expect(result.matches.passed).toEqual([]);
    expect(names(result.fuzzy.passed)).toEqual([
      'pages/settings/dark-mode.png',
    ]);
  });

  test('supports the extended search syntax', () => {
    const filter = createEntityFilter(
      passed(
        'components/Button/primary.png',
        'components/ButtonGroup/primary.png',
        'pages/Button/primary.png',
      ),
    );
    expect(names(filter('button !group').matches.passed)).toEqual([
      'components/Button/primary.png',
      'pages/Button/primary.png',
    ]);
    expect(names(filter('^pages').matches.passed)).toEqual([
      'pages/Button/primary.png',
    ]);
  });

  test('keeps each status in its own group', () => {
    const filter = createEntityFilter({
      ...emptyGroups(),
      failed: [createRegEntity({ id: 'f', name: 'dark.png' })],
      passed: [createRegEntity({ id: 'p', name: 'dark-mode.png' })],
    });
    const result = filter('dark');
    expect(names(result.matches.failed)).toEqual(['dark.png']);
    expect(names(result.matches.passed)).toEqual(['dark-mode.png']);
  });
});
