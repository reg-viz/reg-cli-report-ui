import qs from 'query-string';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useHistory } from '../../hooks/useHistory';
import {
  useDefaultItems,
  useEntities,
  useSetHighlightedId,
} from '../../states/entity';
import { useWorkerClient } from '../../states/worker';
import type { WorkerEventDataPayload } from '../../types/event';
import { WorkerEventType } from '../../types/event';
import type { Matching, RegEntity } from '../../types/reg';
import type { Location } from '../../utils/history';
import { Viewer as Component } from './Viewer';

type Current = {
  entity: RegEntity | null;
  matching: Matching | null;
};

const defaultCurrent: Current = {
  entity: null,
  matching: null,
};

export type Props = {};

const Renderer = () => {
  const history = useHistory();
  const { allItems, isFiltered } = useEntities();
  const defaultItems = useDefaultItems();
  const setHighlightedId = useSetHighlightedId();
  const worker = useWorkerClient();

  // The history listener is registered once, so it reads the items through a ref.
  const defaultItemsRef = useRef(defaultItems);
  defaultItemsRef.current = defaultItems;

  const seqRef = useRef(0);
  const [current, setCurrent] = useState<Current>(defaultCurrent);
  const [markersEnabled, setMarkersEnabled] = useState(true);

  useEffect(() => {
    const { entity } = current;
    const needsCalc =
      entity != null &&
      markersEnabled &&
      current.matching == null &&
      entity.variant === 'changed';

    // Nobody shows the markers of an earlier request any more: drop it, and ignore its result.
    if (!needsCalc) {
      worker.cancelCalc();
      seqRef.current = 0;
    }

    if (entity == null || markersEnabled === false) {
      return;
    }

    const listener = (
      payload: WorkerEventDataPayload<WorkerEventType.RESULT_CALC>,
    ) => {
      if (seqRef.current === payload.seq) {
        setCurrent({
          ...current,
          matching: payload.result,
        });
      }
    };

    worker.subscribe(WorkerEventType.RESULT_CALC, listener);

    if (needsCalc) {
      seqRef.current = worker.requestCalc({
        raw: entity.name,
        actualSrc: entity.after,
        expectedSrc: entity.before,
      });
    }

    return () => worker.unsubscribe(WorkerEventType.RESULT_CALC, listener);
  }, [worker, current, markersEnabled]);

  useEffect(() => {
    const sync = (location: Location) => {
      const query = qs.parse(location.search, { decode: false }); // get raw `id` parameter.
      const id = query.id;

      if (typeof id === 'string' && id !== '') {
        const entity = defaultItemsRef.current.find((item) => item.id === id);
        if (entity != null) {
          setCurrent({ entity, matching: null });
        }
      } else {
        setCurrent(defaultCurrent);
      }
    };

    sync(history.location);

    return history.listen(sync);
  }, [history]);

  const open = useCallback(
    (id: string) => {
      history.push({ search: `?id=${id}` });
    },
    [history],
  );

  // Derived from the shown items, so that previous / next follow the order the filter shows.
  const index =
    current.entity == null
      ? -1
      : allItems.findIndex((item) => item.id === current.entity?.id);

  useEffect(() => {
    if (isFiltered && current.entity != null) {
      setHighlightedId(current.entity.id);
    }
  }, [isFiltered, current.entity, setHighlightedId]);

  const handleNext = useCallback(() => {
    if (allItems.length === 0) {
      return;
    }
    const next = index + 1;
    if (next < allItems.length) {
      open(allItems[next].id);
    } else {
      open(allItems[0].id);
    }
  }, [open, allItems, index]);

  const handlePrevious = useCallback(() => {
    if (allItems.length === 0) {
      return;
    }
    const previous = index - 1;
    if (previous >= 0) {
      open(allItems[previous].id);
    } else {
      open(allItems[allItems.length - 1].id);
    }
  }, [open, allItems, index]);

  const handleClose = useCallback(() => {
    history.push({ search: '' });
  }, [history]);

  const handleMarkersToggle = useCallback(() => {
    const value = !markersEnabled;
    setMarkersEnabled(value);

    if (!value && current.matching != null) {
      setCurrent((cur) => ({
        ...cur,
        matching: null,
      }));
    }
  }, [markersEnabled, current]);

  return (
    <Component
      total={allItems.length}
      current={index < 0 ? null : index + 1}
      entity={current.entity}
      matching={current.matching}
      markersAvailable={worker.ximgdiffEnabled}
      markersEnabled={markersEnabled}
      onNext={handleNext}
      onPrevious={handlePrevious}
      onRequestClose={handleClose}
      onMarkersToggle={handleMarkersToggle}
    />
  );
};

export const Viewer = () => <Renderer />;
