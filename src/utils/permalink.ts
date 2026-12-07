import qs from 'query-string';

/**
 * The search part of the URL that opens an entity in the Viewer. The id is encoded, so it reads
 * back the same whatever the browser escapes in the query (`'` becomes `%27`) and a `=`, `?`,
 * `&` or `#` in it does not end the parameter.
 */
export const toPermalink = (id: string) => `?id=${encodeURIComponent(id)}`;

/** The `id` parameter of a search as it is written, or null when there is none. */
export const readPermalinkId = (search: string): string | null => {
  const { id } = qs.parse(search, { decode: false });
  return typeof id === 'string' && id !== '' ? id : null;
};

/**
 * The entity a permalink id names. Links written before ids were encoded carry the id as it is,
 * and decoding one that holds `%` (every encoded non-ASCII name) gives another string, so the id
 * as written is tried when the decoded one matches nothing.
 */
export const findPermalinkEntity = <T extends { id: string }>(
  id: string,
  entities: T[],
): T | undefined => {
  let decoded: string | null;
  try {
    decoded = decodeURIComponent(id);
  } catch {
    decoded = null;
  }

  return (
    entities.find((entity) => entity.id === decoded) ??
    entities.find((entity) => entity.id === id)
  );
};
