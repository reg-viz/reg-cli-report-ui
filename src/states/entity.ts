import { atom, useAtomValue, useSetAtom } from 'jotai';
import { useCallback } from 'react';
import { WorkerEventType } from '../types/event';
import type { RegData, RegEntity } from '../types/reg';
import type { Store } from '../types/store';
import type { EntityGroups, FilterResult } from '../utils/filter';
import { emptyGroups, groupKeys, parseTerms } from '../utils/filter';
import { toEntities } from '../utils/transformer';
import type { WorkerClient } from '../worker-client';
import { useWorkerClient } from './worker';

const defaultEntityAtom = atom<EntityGroups>(emptyGroups());

const filterInputAtom = atom('');

const filterResultAtom = atom<FilterResult | null>(null);

const flatten = (groups: EntityGroups) =>
  groupKeys.flatMap((key) => groups[key]);

const entityAtom = atom((get) => {
  const input = get(filterInputAtom);
  const result = get(filterResultAtom);

  // Until the first result for a query arrives, the unfiltered list stays.
  if (input === '' || result == null) {
    return {
      isFiltered: false,
      input: '',
      matches: get(defaultEntityAtom),
      fuzzy: emptyGroups(),
    };
  }

  return {
    isFiltered: true,
    input: result.input,
    matches: result.matches,
    fuzzy: result.fuzzy,
  };
});

const allEntitiesAtom = atom((get) => {
  const { matches, fuzzy } = get(entityAtom);
  return flatten(matches).concat(flatten(fuzzy));
});

const termsAtom = atom((get) => parseTerms(get(entityAtom).input));

const defaultItemsAtom = atom((get) => flatten(get(defaultEntityAtom)));

/** The filter result the filter box points at; Enter opens it in the Viewer. */
const highlightedIdAtom = atom<string | null>(null);

export const initializeEntityState = (
  store: Store,
  data: RegData,
  worker: WorkerClient,
) => {
  const dirs = {
    diff: data.diffDir,
    expected: data.expectedDir,
    actual: data.actualDir,
  };

  const diffExtension =
    data.diffImageExtention ?? data.diffImageExtension ?? 'png';

  const groups: EntityGroups = {
    new: toEntities('new', dirs, data.newItems, diffExtension),
    passed: toEntities('passed', dirs, data.passedItems, diffExtension),
    failed: toEntities('changed', dirs, data.failedItems, diffExtension),
    deleted: toEntities('deleted', dirs, data.deletedItems, diffExtension),
  };

  store.set(defaultEntityAtom, groups);

  worker.requestFilterInit(groups);

  worker.subscribe(WorkerEventType.RESULT_FILTER, (payload) => {
    // A result for an older query can arrive after the input changed.
    if (payload.input === store.get(filterInputAtom)) {
      store.set(filterResultAtom, payload);
    }
  });
};

export type Entities = {
  isFiltered: boolean;
  /** The query the shown results were found for. */
  input: string;
  terms: string[][];
  matches: EntityGroups;
  fuzzy: EntityGroups;
  /** Every shown item, matches first, in the order the sidebar and the main list show them. */
  allItems: RegEntity[];
};

export const useEntities = (): Entities => {
  const entity = useAtomValue(entityAtom);
  const allItems = useAtomValue(allEntitiesAtom);
  const terms = useAtomValue(termsAtom);

  return { ...entity, terms, allItems };
};

export const useEntityFilter = () => {
  const worker = useWorkerClient();
  const setInput = useSetAtom(filterInputAtom);
  const setResult = useSetAtom(filterResultAtom);

  return useCallback(
    (raw: string) => {
      const input = raw.trim();

      setInput(input);

      if (input === '') {
        worker.cancelFilter();
        setResult(null);
        return;
      }

      worker.requestFilter({ input });
    },
    [worker, setInput, setResult],
  );
};

/** Every item of the report by status, whatever the filter shows. */
export const useDefaultGroups = () => useAtomValue(defaultEntityAtom);

/** Every item of the report, whatever the filter shows. */
export const useDefaultItems = () => useAtomValue(defaultItemsAtom);

export const useHighlightedId = () => useAtomValue(highlightedIdAtom);

export const useSetHighlightedId = () => useSetAtom(highlightedIdAtom);
