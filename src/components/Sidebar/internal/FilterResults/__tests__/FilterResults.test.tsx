import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { createRegEntity } from '../../../../../mocks';
import { emptyGroups, parseTerms } from '../../../../../utils/filter';
import { FilterResults } from '../FilterResults';

const render = (input: string, names: string[], limit = 50) =>
  renderToStaticMarkup(
    <FilterResults
      id="r"
      input={input}
      terms={parseTerms(input)}
      matches={{
        ...emptyGroups(),
        passed: names.map((name) => createRegEntity({ id: name, name })),
      }}
      fuzzy={emptyGroups()}
      limits={{ matches: limit, fuzzy: 50 }}
      highlightedId={null}
      onHighlight={() => {}}
      onShowMore={() => {}}
    />,
  );

const marks = (html: string) =>
  [...html.matchAll(/<mark[^>]*>([^<]*)<\/mark>/g)].map((m) => m[1]);

describe('FilterResults', () => {
  // The file name line comes first, the folder line below it.
  test('marks a term that spans the folder and the file name', () => {
    expect(
      marks(render('button/primary', ['components/Button/primary.png'])),
    ).toEqual(['primary', 'Button']);
  });

  test('shows the folder without its trailing slash', () => {
    expect(render('x', ['a/b/x.png'])).toContain('>a/b</span>');
  });

  test('the more button names how many it adds', () => {
    const names = Array.from({ length: 120 }, (_, i) => `p/${i}.png`);
    expect(render('png', names)).toContain('Show 50 more');
    expect(render('png', names, 100)).toContain('Show 20 more');
  });
});
