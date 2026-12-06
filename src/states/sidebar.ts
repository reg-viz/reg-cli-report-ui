import { atom, useAtom, useAtomValue } from 'jotai';
import { useCallback, useMemo } from 'react';
import { BreakPoint } from '../styles/variables.css';
import type { RegLink } from '../types/reg';
import { toStructualItems } from '../utils/transformer';
import { useDefaultGroups } from './entity';

const openAtom = atom(
  window.matchMedia(`(min-width: ${BreakPoint.MEDIUM}px)`).matches,
);

const linksAtom = atom<RegLink[]>([]);

export const useSidebarState = () => {
  const isOpen = useAtomValue(openAtom);
  const links = useAtomValue(linksAtom);

  return {
    isOpen,
    links,
  };
};

export const useSidebarMutators = () => {
  const [, setIsOpen] = useAtom(openAtom);

  const open = useCallback(() => {
    setIsOpen(true);
  }, [setIsOpen]);

  const close = useCallback(() => {
    setIsOpen(false);
  }, [setIsOpen]);

  const toggle = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, [setIsOpen]);

  return {
    open,
    close,
    toggle,
  };
};

/** The unfiltered folder trees; the filtered results are shown as lists instead. */
export const useSidebarEntities = () => {
  const entity = useDefaultGroups();

  const newItems = useMemo(() => toStructualItems(entity.new), [entity.new]);

  const passedItems = useMemo(
    () => toStructualItems(entity.passed),
    [entity.passed],
  );

  const failedItems = useMemo(
    () => toStructualItems(entity.failed),
    [entity.failed],
  );

  const deletedItems = useMemo(
    () => toStructualItems(entity.deleted),
    [entity.deleted],
  );

  return {
    newItems,
    passedItems,
    failedItems,
    deletedItems,
  };
};
