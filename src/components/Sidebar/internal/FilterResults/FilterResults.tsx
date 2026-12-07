import { clsx } from 'clsx';
import React from 'react';
import { Color } from '../../../../styles/variables.css';
import type { RegEntity } from '../../../../types/reg';
import type { EntityGroups } from '../../../../utils/filter';
import { groupKeys, highlightParts } from '../../../../utils/filter';
import { SignChangedIcon } from '../../../icons/SignChangedIcon';
import { SignDeletedIcon } from '../../../icons/SignDeletedIcon';
import { SignNewIcon } from '../../../icons/SignNewIcon';
import { SignPassedIcon } from '../../../icons/SignPassedIcon';
import * as styles from './FilterResults.css';

export type Block = 'matches' | 'fuzzy';

export const PAGE_SIZE = 50;

export const optionId = (id: string) => `filter-option-${id}`;

const statuses: {
  [K in keyof EntityGroups]: { label: string; icon: React.ReactNode };
} = {
  failed: {
    label: 'CHANGED',
    icon: <SignChangedIcon fill={Color.SIGN_CHANGED} />,
  },
  new: { label: 'NEW', icon: <SignNewIcon fill={Color.SIGN_NEW} /> },
  deleted: {
    label: 'DELETED',
    icon: <SignDeletedIcon fill={Color.SIGN_DELETED} />,
  },
  passed: {
    label: 'PASSED',
    icon: <SignPassedIcon fill={Color.SIGN_PASSED} />,
  },
};

type Part = { text: string; match: boolean };

/** Splits highlighted parts at an offset, so that a term spanning a slash is marked on both sides. */
const splitParts = (parts: Part[], at: number): [Part[], Part[]] => {
  const head: Part[] = [];
  const tail: Part[] = [];
  let offset = 0;
  for (const part of parts) {
    const end = offset + part.text.length;
    if (end <= at) {
      head.push(part);
    } else if (offset >= at) {
      tail.push(part);
    } else {
      head.push({ ...part, text: part.text.slice(0, at - offset) });
      tail.push({ ...part, text: part.text.slice(at - offset) });
    }
    offset = end;
  }
  return [head, tail];
};

const Highlighted = ({ parts }: { parts: Part[] }) => (
  <>
    {parts.map((part, i) =>
      part.match ? (
        <mark key={i} className={styles.mark}>
          {part.text}
        </mark>
      ) : (
        <React.Fragment key={i}>{part.text}</React.Fragment>
      ),
    )}
  </>
);

const Option = ({
  entity,
  terms,
  highlighted,
  weak,
  onHighlight,
}: {
  entity: RegEntity;
  terms: string[][];
  highlighted: boolean;
  weak: boolean;
  onHighlight: (id: string) => void;
}) => {
  const slash = entity.name.lastIndexOf('/');
  const [dir, rest] = splitParts(highlightParts(entity.name, terms), slash + 1);
  // The folder line leaves out the trailing slash.
  const [folder] = splitParts(dir, Math.max(slash, 0));

  return (
    <li role="presentation">
      <a
        id={optionId(entity.id)}
        role="option"
        aria-selected={highlighted}
        href={`#${entity.id}`}
        // Focus stays in the filter box, which points at the highlighted option.
        tabIndex={-1}
        // A click would still focus the link; the clicked row becomes the highlighted one instead.
        onMouseDown={(e) => {
          e.preventDefault();
          onHighlight(entity.id);
        }}
        title={entity.name}
        className={clsx(styles.option, {
          [styles.highlighted]: highlighted,
          [styles.weak]: weak,
        })}
      >
        <span className={styles.name}>
          <Highlighted parts={rest} />
        </span>
        {slash > 0 && (
          <span className={styles.path}>
            <Highlighted parts={folder} />
          </span>
        )}
      </a>
    </li>
  );
};

export const listboxId = (base: string, block: Block) => `${base}-${block}`;

const BlockList = ({
  id,
  block,
  groups,
  terms,
  limit,
  highlightedId,
  onHighlight,
  onShowMore,
}: {
  id: string;
  block: Block;
  groups: EntityGroups;
  terms: string[][];
  limit: number;
  highlightedId: string | null;
  onHighlight: (id: string) => void;
  onShowMore: (block: Block, focused: boolean) => void;
}) => {
  const label = block === 'matches' ? 'MATCHES' : 'FUZZY MATCHES';
  const total = groupKeys.reduce((sum, key) => sum + groups[key].length, 0);
  let rest = limit;

  return (
    <>
      <h2
        className={clsx(styles.blockHeader, {
          [styles.fuzzyHeader]: block === 'fuzzy',
        })}
      >
        {label}
        <span className={styles.meta}>{total} ITEMS</span>
      </h2>
      <div id={listboxId(id, block)} role="listbox" aria-label={label}>
        {groupKeys.map((key) => {
          const entities = groups[key];
          const shown = entities.slice(0, Math.max(rest, 0));
          rest -= shown.length;

          if (shown.length === 0) {
            return null;
          }

          const headingId = `filter-${block}-${key}`;

          return (
            <ul
              key={key}
              className={styles.group}
              role="group"
              aria-labelledby={headingId}
            >
              <li
                id={headingId}
                role="presentation"
                className={styles.subheading}
              >
                <span className={styles.subheadingIcon} aria-hidden="true">
                  {React.cloneElement(
                    statuses[key].icon as React.ReactElement<
                      React.ComponentProps<'svg'>
                    >,
                    { width: 16, height: 16 },
                  )}
                </span>
                {statuses[key].label}
                <span className={styles.meta}>{entities.length}</span>
              </li>
              {shown.map((entity) => (
                <Option
                  key={entity.id}
                  entity={entity}
                  terms={terms}
                  highlighted={entity.id === highlightedId}
                  weak={block === 'fuzzy'}
                  onHighlight={onHighlight}
                />
              ))}
            </ul>
          );
        })}
      </div>
      {total > limit && (
        <button
          type="button"
          className={styles.more}
          onClick={(e) =>
            onShowMore(block, e.currentTarget === document.activeElement)
          }
        >
          Show {Math.min(PAGE_SIZE, total - limit)} more
        </button>
      )}
    </>
  );
};

export type Props = {
  id: string;
  input: string;
  terms: string[][];
  matches: EntityGroups;
  fuzzy: EntityGroups;
  limits: { [K in Block]: number };
  highlightedId: string | null;
  onHighlight: (id: string) => void;
  /** `focused`: the button had focus, which drops to the body if it unmounts. */
  onShowMore: (block: Block, focused: boolean) => void;
};

export const FilterResults = ({
  id,
  input,
  terms,
  matches,
  fuzzy,
  limits,
  highlightedId,
  onHighlight,
  onShowMore,
}: Props) => {
  const hasMatches = groupKeys.some((key) => matches[key].length > 0);
  const hasFuzzy = groupKeys.some((key) => fuzzy[key].length > 0);

  if (!hasMatches && !hasFuzzy) {
    return (
      <p className={styles.empty}>
        No items found that match the text entered.
      </p>
    );
  }

  return (
    <>
      {hasMatches ? (
        <BlockList
          id={id}
          block="matches"
          groups={matches}
          terms={terms}
          limit={limits.matches}
          highlightedId={highlightedId}
          onHighlight={onHighlight}
          onShowMore={onShowMore}
        />
      ) : (
        <>
          <h2 className={styles.blockHeader}>
            MATCHES
            <span className={styles.meta}>0 ITEMS</span>
          </h2>
          <p className={styles.zero}>No items contain “{input}”.</p>
        </>
      )}
      {hasFuzzy && (
        <BlockList
          id={id}
          block="fuzzy"
          groups={fuzzy}
          terms={terms}
          limit={limits.fuzzy}
          highlightedId={highlightedId}
          onHighlight={onHighlight}
          onShowMore={onShowMore}
        />
      )}
    </>
  );
};
