import { useCallback, useEffect, useRef, useState } from 'react';
import { useHistory } from '../../../../hooks/useHistory';
import {
  useEntities,
  useEntityFilter,
  useHighlightedId,
  useSetHighlightedId,
} from '../../../../states/entity';
import { groupKeys } from '../../../../utils/filter';
import type { Block } from '../FilterResults';
import { optionId, PAGE_SIZE } from '../FilterResults';

const initialLimits = { matches: PAGE_SIZE, fuzzy: PAGE_SIZE };

/**
 * The filter box as a combobox with automatic selection
 * (https://www.w3.org/WAI/ARIA/apg/patterns/combobox/): focus stays in the box, the first
 * result is highlighted, ↓/↑ move the highlight and Enter opens it in the Viewer.
 */
export const useFilterBox = () => {
  const history = useHistory();
  const filter = useEntityFilter();
  const entity = useEntities();
  const highlightedId = useHighlightedId();
  const setHighlightedId = useSetHighlightedId();
  const [limits, setLimits] = useState(initialLimits);

  const { allItems, input, matches } = entity;
  const matchCount = groupKeys.reduce(
    (sum, key) => sum + matches[key].length,
    0,
  );

  const index = allItems.findIndex((item) => item.id === highlightedId);
  const lastInputRef = useRef<string | null>(null);
  const scrollRef = useRef(false);

  useEffect(() => {
    // A new result starts again from its first item. The highlight still points into the previous
    // result here, so its position must not extend the new limits.
    if (lastInputRef.current !== input) {
      lastInputRef.current = input;
      setLimits(initialLimits);
      setHighlightedId(allItems[0]?.id ?? null);
      return;
    }

    if (index < 0) {
      return;
    }

    // Load the next items when the highlight moves past the shown ones, by ↓ or in the Viewer.
    const block: Block = index < matchCount ? 'matches' : 'fuzzy';
    const position = block === 'matches' ? index : index - matchCount;

    if (position >= limits[block]) {
      scrollRef.current = true;
      setLimits((prev) => ({
        ...prev,
        [block]: Math.ceil((position + 1) / PAGE_SIZE) * PAGE_SIZE,
      }));
    }
  }, [input, allItems, index, matchCount, limits, setHighlightedId]);

  // Scrolls only when the highlight moves, or once its row is rendered after the limits grew for
  // it; "Show N more" also grows the limits, and must leave the scroll position where it is.
  useEffect(() => {
    scrollRef.current = true;
  }, [highlightedId]);

  useEffect(() => {
    if (!scrollRef.current || highlightedId == null) {
      return;
    }
    const el = document.getElementById(optionId(highlightedId));
    if (el != null) {
      scrollRef.current = false;
      el.scrollIntoView?.({ block: 'nearest' });
    }
  });

  const handleShowMore = useCallback((block: Block) => {
    setLimits((prev) => ({ ...prev, [block]: prev[block] + PAGE_SIZE }));
  }, []);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      filter(e.target.value);
    },
    [filter],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.nativeEvent.isComposing) {
        return;
      }

      switch (e.key) {
        case 'ArrowDown':
        case 'ArrowUp': {
          if (!entity.isFiltered || allItems.length === 0) {
            return;
          }
          e.preventDefault();
          const step = e.key === 'ArrowDown' ? 1 : -1;
          const next = Math.min(
            Math.max((index < 0 ? -1 : index) + step, 0),
            allItems.length - 1,
          );
          setHighlightedId(allItems[next].id);
          break;
        }

        case 'Enter': {
          if (!entity.isFiltered || index < 0) {
            return;
          }
          e.preventDefault();
          history.push({ search: `?id=${allItems[index].id}` });
          break;
        }

        case 'Escape': {
          const el = e.currentTarget;
          if (el.value === '') {
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          el.value = '';
          filter('');
          break;
        }
      }
    },
    [entity.isFiltered, allItems, index, history, filter, setHighlightedId],
  );

  return {
    entity,
    limits,
    highlightedId: entity.isFiltered && index >= 0 ? highlightedId : null,
    handleChange,
    handleKeyDown,
    handleShowMore,
  };
};
