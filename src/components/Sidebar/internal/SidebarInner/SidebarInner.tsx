import React, { useRef } from 'react';
import { useKey } from '../../../../hooks/useKey';
import { useDefaultGroups } from '../../../../states/entity';
import {
  useSidebarEntities,
  useSidebarMutators,
  useSidebarState,
} from '../../../../states/sidebar';
import { Color } from '../../../../styles/variables.css';
import { groupKeys } from '../../../../utils/filter';
import { tryNextFocus, tryPreviousFocus } from '../../../../utils/focus';
import { List } from '../../../List';
import { PoweredBy } from '../../../PoweredBy';
import { SearchBox } from '../../../SearchBox';
import { Spacer } from '../../../Spacer';
import { SignChangedIcon } from '../../../icons/SignChangedIcon';
import { SignDeletedIcon } from '../../../icons/SignDeletedIcon';
import { SignNewIcon } from '../../../icons/SignNewIcon';
import { SignPassedIcon } from '../../../icons/SignPassedIcon';
import { FilterResults, listboxId, optionId } from '../FilterResults';
import { Summary } from '../Summary';
import { Toggle } from '../Toggle';
import * as styles from './SidebarInner.css';
import { useFilterBox } from './useFilterBox';

const resultsId = 'filter-results';

export type Props = {
  inputRef: React.RefObject<HTMLInputElement | null>;
  listRef?: React.RefObject<HTMLDivElement | null>;
  /** Called when an item in the folder trees is picked. */
  onItemSelect?: () => void;
};

export const SidebarInner = ({ inputRef, listRef, onItemSelect }: Props) => {
  const { isOpen, links } = useSidebarState();
  const { toggle } = useSidebarMutators();
  const sidebarEntity = useSidebarEntities();
  const innerRef = useRef<HTMLDivElement>(null);
  const {
    entity,
    limits,
    highlightedId,
    handleChange,
    handleKeyDown,
    handleHighlight,
    handleShowMore,
  } = useFilterBox(inputRef);
  const groups = useDefaultGroups();
  const listboxes = (
    [
      ['matches', entity.matches],
      ['fuzzy', entity.fuzzy],
    ] as const
  )
    .filter(([, g]) => groupKeys.some((key) => g[key].length > 0))
    .map(([block]) => listboxId(resultsId, block))
    .join(' ');

  useKey(innerRef, ['ArrowUp', 'k'], (e) => {
    e.preventDefault();
    e.stopPropagation();
    tryPreviousFocus(innerRef.current);
  });

  useKey(innerRef, ['ArrowDown', 'j'], (e) => {
    e.preventDefault();
    e.stopPropagation();
    tryNextFocus(innerRef.current);
  });

  return (
    <>
      {/* The closed mobile drawer is only moved off-screen, and has no transition class before
          it first opens, so `inert` rather than its styles keeps Tab and screen readers out. */}
      <div ref={innerRef} className={styles.inner} id="sidebar" inert={!isOpen}>
        <SearchBox
          inputRef={inputRef}
          placeholder="Filter by file name"
          role="combobox"
          aria-label="Filter by file name"
          aria-autocomplete="list"
          aria-expanded={entity.isFiltered}
          aria-controls={
            entity.isFiltered && listboxes !== '' ? listboxes : undefined
          }
          aria-activedescendant={
            highlightedId != null ? optionId(highlightedId) : undefined
          }
          onChange={handleChange}
          onKeyDown={handleKeyDown}
        />

        <Spacer variant="margin" x={3} />

        <div ref={listRef}>
          {entity.isFiltered && (
            <FilterResults
              id={resultsId}
              input={entity.input}
              terms={entity.terms}
              matches={entity.matches}
              fuzzy={entity.fuzzy}
              limits={limits}
              highlightedId={highlightedId}
              onHighlight={handleHighlight}
              onShowMore={handleShowMore}
            />
          )}
          {/* Hidden rather than unmounted, so that the folders opened before filtering stay open. */}
          <div hidden={entity.isFiltered}>
            <List header="SUMMARY">
              <Summary
                label="CHANGED"
                icon={<SignChangedIcon fill={Color.SIGN_CHANGED} />}
                items={sidebarEntity.failedItems}
                size={groups.failed.length}
                onItemSelect={onItemSelect}
              />
              <Summary
                label="NEW"
                icon={<SignNewIcon fill={Color.SIGN_NEW} />}
                items={sidebarEntity.newItems}
                size={groups.new.length}
                onItemSelect={onItemSelect}
              />
              <Summary
                label="DELETED"
                icon={<SignDeletedIcon fill={Color.SIGN_DELETED} />}
                items={sidebarEntity.deletedItems}
                size={groups.deleted.length}
                onItemSelect={onItemSelect}
              />
              <Summary
                label="PASSED"
                icon={<SignPassedIcon fill={Color.SIGN_PASSED} />}
                items={sidebarEntity.passedItems}
                size={groups.passed.length}
                onItemSelect={onItemSelect}
              />
            </List>
          </div>
        </div>

        <Spacer variant="margin" x={3} />

        {links.length > 0 && (
          <List header="LINKS">
            {links.map(({ label, href }) => (
              <List.Item key={label} href={href}>
                {label}
              </List.Item>
            ))}
          </List>
        )}

        <Spacer variant="margin" x={3} />

        <PoweredBy />
      </div>

      <div className={styles.toggleWrapper}>
        <Toggle open={isOpen} onClick={toggle} />
      </div>
    </>
  );
};
