import React, { useCallback } from 'react';
import { useEntities } from '../../states/entity';
import { useNotify } from '../../states/notification';
import {
  BreakPoint,
  ScrollMargin,
  Size,
  Space,
} from '../../styles/variables.css';
import type { RegEntity, RegVariant } from '../../types/reg';
import type { EntityGroups } from '../../utils/filter';
import { groupKeys } from '../../utils/filter';
import { toPermalink } from '../../utils/permalink';
import { Card } from '../Card';
import { Container } from '../Container';
import { VGrid } from '../VGrid';
import * as styles from './Main.css';

const titles: { [K in RegVariant]: string } = {
  new: 'NEW ITEMS',
  passed: 'PASSED ITEMS',
  changed: 'CHANGED ITEMS',
  deleted: 'DELETED ITEMS',
};

export type Props = {};

const gridOptions = [
  {
    media: 'screen',
    gap: Space * 5,
    minContentLength: 270,
  },
  {
    media: `screen and (min-width: ${BreakPoint.X_SMALL}px)`,
    gap: Space * 5,
    minContentLength: 300,
  },
  {
    media: `screen and (min-width: ${BreakPoint.SMALL}px)`,
    gap: Space * 5,
    minContentLength: 360,
  },
  {
    media: `screen and (min-width: ${BreakPoint.X_LARGE}px)`,
    gap: Space * 5,
    minContentLength: 540,
  },
];

const variants: { [K in keyof EntityGroups]: RegVariant } = {
  failed: 'changed',
  new: 'new',
  deleted: 'deleted',
  passed: 'passed',
};

const Content = ({
  variant,
  entities,
  nested,
  anchor,
}: {
  variant: RegVariant;
  entities: RegEntity[];
  /** Under a MATCHES / FUZZY MATCHES heading. */
  nested: boolean;
  /** Carries the id that `g c` and the other shortcuts jump to. */
  anchor: boolean;
}) => {
  const notify = useNotify();
  const title = titles[variant];

  const handleCopy = useCallback(() => {
    notify('Copied URL to clipboard');
  }, [notify]);

  const handleCopyError = useCallback(() => {
    notify(
      'Could not copy the URL. Open the item and copy it from the address bar.',
    );
  }, [notify]);

  if (entities.length < 1) {
    return null;
  }

  return (
    <>
      {nested ? (
        <h3 id={anchor ? variant : undefined} className={styles.sectionTitle}>
          {title}
        </h3>
      ) : (
        <h2 id={variant} className={styles.sectionTitle}>
          {title}
        </h2>
      )}
      <VGrid
        items={entities}
        itemKey="id"
        cellHeight={Size.CARD_OUTER_HEIGHT}
        gridOptions={gridOptions}
        scrollMarginTop={ScrollMargin}
      >
        {({ item: entity }) => (
          <Card
            href={toPermalink(entity.id)}
            entity={entity}
            menus={[]}
            onCopy={handleCopy}
            onCopyError={handleCopyError}
          />
        )}
      </VGrid>
    </>
  );
};

const Contents = ({
  groups,
  nested,
  anchored,
}: {
  groups: EntityGroups;
  nested: boolean;
  anchored?: EntityGroups;
}) => (
  <>
    {groupKeys.map((key) => (
      <Content
        key={key}
        variant={variants[key]}
        entities={groups[key]}
        nested={nested}
        anchor={anchored == null || anchored[key].length === 0}
      />
    ))}
  </>
);

const count = (groups: EntityGroups) =>
  groupKeys.reduce((sum, key) => sum + groups[key].length, 0);

const Block = ({
  title,
  groups,
  anchored,
}: {
  title: string;
  groups: EntityGroups;
  anchored?: EntityGroups;
}) => {
  const size = count(groups);

  if (size === 0) {
    return null;
  }

  return (
    <section>
      <h2 className={styles.blockTitle}>
        {title}
        <span className={styles.blockMeta}>{size} ITEMS</span>
      </h2>
      <Contents groups={groups} nested anchored={anchored} />
    </section>
  );
};

const Body = () => {
  const entity = useEntities();

  if (!entity.isFiltered) {
    return <Contents groups={entity.matches} nested={false} />;
  }

  if (entity.allItems.length === 0) {
    return (
      <>
        <h2 className={styles.sectionTitle}>Not found</h2>
        <p>
          No items found that match the text entered.
          <br />
          Try filtering with different keywords :)
        </p>
      </>
    );
  }

  return (
    <>
      <Block title="MATCHES" groups={entity.matches} />
      <Block
        title="FUZZY MATCHES"
        groups={entity.fuzzy}
        anchored={entity.matches}
      />
    </>
  );
};

export const Main = () => (
  <Container>
    <h1 className={styles.title}>REPORT DETAIL</h1>
    <Body />
  </Container>
);
