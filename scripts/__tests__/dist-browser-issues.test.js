import { describe, expect, test } from 'vitest';
import { findIssues } from '../dist-browser-issues.js';

const messages = (source) => findIssues(source).map((i) => i.message);

describe('findIssues', () => {
  test('regex lookbehind in a literal and in RegExp()', () => {
    expect(messages('a.split(/(?<=\\w)\\+/); b.match(/(?<!x)y/);')).toEqual([
      '/(?<=\\w)\\+/ uses regex lookbehind',
      '/(?<!x)y/ uses regex lookbehind',
    ]);
    expect(
      messages(
        'new RegExp(`(?<=a)` + x, `g`); RegExp(`(?<!b)`, ``); globalThis.RegExp(`(?<=c)`)',
      ),
    ).toEqual([
      'RegExp("(?<=a)" + …, "g") uses regex lookbehind',
      'RegExp("(?<!b)", "") uses regex lookbehind',
      'RegExp("(?<=c)") uses regex lookbehind',
    ]);
  });

  test('named groups, escaped parentheses and classes are not lookbehind', () => {
    expect(
      messages('/(?<name>a)/; /(?:a)/; /\\(?<=/; /[(?<=]/; RegExp("\\\\(?<!")'),
    ).toEqual([]);
  });

  test('regex modifiers and duplicate group names', () => {
    expect(messages('/(?i:a)b/; /(?-m:a)/; /(?<y>1)|(?<y>2)/')).toEqual([
      '/(?i:a)b/ uses regex modifiers',
      '/(?-m:a)/ uses regex modifiers',
      '/(?<y>1)|(?<y>2)/ uses duplicate regex group names',
    ]);
  });

  test('the regex v and d flags, literal or computed', () => {
    expect(
      messages(
        '/[\\p{L}--a]/v; /a/dg; RegExp(`^(?:` + r[1] + `)$`, `iv`); RegExp(p, `g` + (u ? `v` : ``));',
      ),
    ).toEqual([
      '/[\\p{L}--a]/v uses the regex v flag',
      '/a/dg uses the regex d flag',
      'RegExp("^(?:" + … + ")$", "iv") uses the regex v flag',
      'RegExp(…, "g" + …) uses the regex v flag',
    ]);
    expect(messages('new RegExp(e, `i`); RegExp(e, f)')).toEqual([]);
  });

  test('a pattern or flags held in a variable', () => {
    expect(
      messages(
        'var t = `(?<=\\\\w)\\\\+`, n = `gv`; s.split(new RegExp(t)); s.replace(RegExp(`[!]`, n), ``);',
      ),
    ).toEqual([
      'RegExp(…) uses regex lookbehind',
      'RegExp("[!]", …) uses the regex v flag',
    ]);
    expect(
      messages(
        'var a = u ? `gv` : `g`; RegExp(`x`, a); var b = `g`; u && (b += `d`); RegExp(`y`, b); var c = `(?<!z)`, e = c; RegExp(e);',
      ),
    ).toEqual([
      'RegExp("x", …) uses the regex v flag',
      'RegExp("y", …) uses the regex d flag',
      'RegExp(…) uses regex lookbehind',
    ]);
    // A string that is not flags, and flags held by the same name in another function.
    expect(
      messages(
        'var n = `view`; RegExp(`a`, n); function f() { var n = `d`; } function g(n) { return RegExp(`b`, n); }',
      ),
    ).toEqual([]);
    expect(
      messages(
        'const n = `view`; RegExp(`a`, n); function f() { const n = `d`; } for (let t = `v`; ;) {} { let t = `gv`; } RegExp(`b`, t);',
      ),
    ).toEqual([]);
    expect(
      messages(
        'var n = `gv`; function g() { return RegExp(`c`, n); } function h(s) { try {} catch (n) {} if (s) { let n = 1; } return RegExp(`d`, n); } function k(f = `dg`) { return RegExp(`e`, f); }',
      ),
    ).toEqual([
      'RegExp("c", …) uses the regex v flag',
      'RegExp("d", …) uses the regex v flag',
      'RegExp("e", …) uses the regex d flag',
    ]);
  });

  test('newer built-ins', () => {
    expect(
      messages(
        'a.toSorted(); b?.at(-1); c[`findLast`](f); Array.prototype.toReversed.call(d); Object.hasOwn(o, k); Promise.any(p); structuredClone(v); globalThis.structuredClone(v); new WeakRef(t);',
      ),
    ).toEqual([
      '.toSorted() is not in every browser of build.target',
      '.at() is not in every browser of build.target',
      '.findLast() is not in every browser of build.target',
      '.toReversed() is not in every browser of build.target',
      'Object.hasOwn() is not in every browser of build.target',
      'Promise.any() is not in every browser of build.target',
      'structuredClone is not in every browser of build.target',
      'structuredClone is not in every browser of build.target',
      'WeakRef is not in every browser of build.target',
    ]);
  });

  test('built-ins the target has, and globals on the side a typeof check proves defined', () => {
    expect(
      messages(
        'a.replaceAll(`+`, ` `); Promise.allSettled(p); x.sort(); typeof AggregateError == `function` ? AggregateError(u) : Error(u); typeof WeakRef < `u` && new WeakRef(t); typeof WeakRef > `u` ? {} : new WeakRef(t); typeof WeakRef > `u` || new WeakRef(t); if (typeof Object.hasOwn != `undefined`) Object.hasOwn(o, k); `undefined` != typeof WeakRef ? new WeakRef(t) : 0; `undefined` === typeof WeakRef ? 0 : new WeakRef(t); `u` > typeof WeakRef && new WeakRef(t);',
      ),
    ).toEqual([]);
  });

  test('globals on the side a typeof check proves missing', () => {
    expect(
      messages(
        'typeof WeakRef > `u` ? new WeakRef(t) : 0; if (typeof WeakRef === `undefined`) { new WeakRef(t) } typeof WeakRef; new WeakRef(t); `undefined` !== typeof WeakRef ? 0 : new WeakRef(t);',
      ),
    ).toEqual([
      'WeakRef is not in every browser of build.target',
      'WeakRef is not in every browser of build.target',
      'WeakRef is not in every browser of build.target',
      'WeakRef is not in every browser of build.target',
    ]);
  });
});
