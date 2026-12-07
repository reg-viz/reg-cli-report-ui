import { describe, expect, test } from 'vitest';
import {
  findPermalinkEntity,
  readPermalinkId,
  toPermalink,
} from '../permalink';

const open = (search: string, entities: { id: string }[]) => {
  const id = readPermalinkId(search);
  return id == null ? null : (findPermalinkEntity(id, entities)?.id ?? null);
};

describe('permalink', () => {
  test.each([
    "changed-n/it's.png",
    'changed-n/a=b.png',
    'changed-n/a?b.png',
    'changed-n/a-b.png',
    'changed-n/a&b=c.png',
    'changed-n/a#b.png',
    'changed-n/a+b c.png',
    'changed-n/100%.png',
    'changed-n/%E3%81%82.png',
    'changed-n/あ.png',
  ])('opens the entity it was written for: %s', (id) => {
    const entities = [
      { id: 'changed-n/a-b.png' },
      { id: 'changed-n/a=b.png' },
      { id: 'changed-n/a?b.png' },
      { id },
    ];

    expect(open(toPermalink(id), entities)).toBe(id);
  });

  test("reads an id whose ' the browser escaped", () => {
    // Chrome writes the query of `?id=changed-n%2Fit's.png` as `it%27s.png`.
    expect(
      open('?id=changed-n%2Fit%27s.png', [{ id: "changed-n/it's.png" }]),
    ).toBe("changed-n/it's.png");
  });

  test('opens links written before ids were encoded', () => {
    const entities = [
      { id: 'changed-n/%E3%81%82.png' },
      { id: 'changed-a/one.png' },
    ];

    expect(open('?id=changed-n/%E3%81%82.png', entities)).toBe(
      'changed-n/%E3%81%82.png',
    );
    expect(open('?id=changed-a/one.png', entities)).toBe('changed-a/one.png');
    // A lone % does not decode.
    expect(open('?id=changed-100%.png', [{ id: 'changed-100%.png' }])).toBe(
      'changed-100%.png',
    );
  });

  test('reads no id from a search without one', () => {
    expect(readPermalinkId('')).toBeNull();
    expect(readPermalinkId('?id=')).toBeNull();
    expect(readPermalinkId('?foo=bar')).toBeNull();
    expect(open('?id=missing', [{ id: 'changed-a/one.png' }])).toBeNull();
  });
});
