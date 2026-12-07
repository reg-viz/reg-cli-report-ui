// @vitest-environment jsdom
import { describe, expect, test } from 'vitest';
import { findFirstFocusable, findFocusable } from '../selector';

const container = (html: string) => {
  const el = document.createElement('div');
  el.innerHTML = html;
  return el;
};

describe('findFocusable', () => {
  test('leaves out elements Tab skips, but not what they contain', () => {
    const el = container(`
      <input id="box">
      <a id="option" href="#x" tabindex="-1">x</a>
      <div tabindex="-1"><button id="inside">ok</button></div>
      <button id="more">more</button>
    `);

    expect(findFocusable(el).map((node) => node.id)).toEqual([
      'box',
      'inside',
      'more',
    ]);
  });

  test('findFirstFocusable skips elements Tab skips', () => {
    const el = container(`
      <a href="#x" tabindex="-1">x</a>
      <a id="link" href="#y">y</a>
    `);

    expect(findFirstFocusable(el)?.id).toBe('link');
  });
});
