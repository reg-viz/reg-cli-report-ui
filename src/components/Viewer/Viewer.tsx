import type { FocusTrap } from 'focus-trap';
import { createFocusTrap } from 'focus-trap';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { RemoveScroll } from 'react-remove-scroll';
import { useKey } from '../../hooks/useKey';
import { usePrevious } from '../../hooks/usePrevious';
import { Color, Duration } from '../../styles/variables.css';
import type { Matching, RegEntity } from '../../types/reg';
import type { Props as HeaderProps } from '../Header';
import { Header } from '../Header';
import { IconButton } from '../IconButton';
import { ArrowLeftIcon } from '../icons/ArrowLeftIcon';
import { ArrowRightIcon } from '../icons/ArrowRightIcon';
import { CSSTransition } from '../internal/CSSTransition';
import { Portal } from '../internal/Portal';
import { Transparent } from '../internal/Transparent';
import * as styles from './Viewer.css';
import { OPEN_DELAY } from './constants';
import { ComparisonView } from './internal/ComparisonView';

export type Props = {
  total: number;
  /** Position of `entity` in the shown items, or `null` when they do not include it. */
  current: number | null;
  entity: RegEntity | null;
  matching: Matching | null;
  /** Whether x-img-diff can draw markers in this report. */
  markersAvailable: boolean;
  markersEnabled: boolean;
  onNext: () => void;
  onPrevious: () => void;
  onRequestClose: () => void;
  onMarkersToggle: () => void;
};

export const Viewer = ({
  total,
  current,
  entity,
  matching,
  markersAvailable,
  markersEnabled,
  onPrevious,
  onNext,
  onRequestClose,
  onMarkersToggle,
}: Props) => {
  const [mounted, setMounted] = useState(false);
  const titleId = useId();

  const rootRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<FocusTrap | null>(null);
  const previousEntity = usePrevious(entity);

  const handleEnter = useCallback(() => {
    const { current: root } = rootRef;
    if (entity == null || root == null) {
      return;
    }

    setMounted(true);
  }, [entity]);

  const handleExit = useCallback(() => {
    const { current: root } = rootRef;
    if (root == null) {
      return;
    }

    setMounted(false);
  }, []);

  const handlePreviousClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      onPrevious();
    },
    [onPrevious],
  );

  const handleNextClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      onNext();
    },
    [onNext],
  );

  useEffect(() => {
    const { current: root } = rootRef;
    if (root == null) {
      return;
    }

    if (mounted) {
      // Focus returns to where it was on close. Scrolling to it would move the sidebar to the
      // filter box at its top, away from the highlighted result that followed the Viewer.
      focusRef.current = createFocusTrap(root, { preventScroll: true });
      focusRef.current.activate();
    } else if (focusRef.current != null) {
      focusRef.current.deactivate();
    }
  }, [mounted]);

  useKey(rootRef, ['Escape'], () => {
    if (mounted) {
      onRequestClose();
    }
  });

  const displayEntity = entity ?? previousEntity;

  // Only a changed item has an image pair to draw markers on. The switch stays in place on the
  // other items, so the header controls do not shift while paging.
  let markersSwitch: HeaderProps['markersSwitch'] = 'hidden';
  if (markersAvailable) {
    markersSwitch =
      displayEntity?.variant === 'changed' ? 'enabled' : 'disabled';
  }

  useKey(rootRef, ['m'], () => {
    if (mounted && markersSwitch === 'enabled') {
      onMarkersToggle();
    }
  });

  // Paging to an item without an image pair disables the Markers switch. Chrome then moves focus
  // from it to the body, out of reach of the keys above, and focus-trap does not notice.
  useEffect(() => {
    const { current: root } = rootRef;
    if (
      mounted &&
      root != null &&
      root.contains(document.activeElement) &&
      document.activeElement?.matches(':disabled')
    ) {
      root.focus({ preventScroll: true });
    }
  }, [mounted, markersSwitch]);

  useKey(rootRef, ['ArrowRight', 'l'], () => {
    if (mounted) {
      onNext();
    }
  });

  useKey(rootRef, ['ArrowLeft', 'h'], () => {
    if (mounted) {
      onPrevious();
    }
  });

  return (
    <Portal>
      <CSSTransition
        appear
        open={entity != null}
        classNames="viewer"
        mountOnEnter
        unmountOnExit
        timeout={{
          enter: Duration.LARGE_IN + OPEN_DELAY,
          exit: Duration.LARGE_OUT,
        }}
        onEnter={handleEnter}
        onExit={handleExit}
      >
        {(className) => (
          <RemoveScroll
            ref={rootRef}
            forwardProps
            enabled={mounted}
            removeScrollBar
            allowPinchZoom
          >
            <div
              className={className}
              tabIndex={entity == null ? -1 : 0}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              aria-hidden={entity != null ? 'false' : 'true'}
            >
              <div className={styles.wrapper}>
                <div className={styles.inner}>
                  <div className={styles.headerWrapper}>
                    {displayEntity != null && (
                      <Header
                        variant={displayEntity.variant}
                        title={displayEntity.name}
                        current={current}
                        max={total}
                        titleId={titleId}
                        markersSwitch={markersSwitch}
                        markersEnabled={markersEnabled}
                        onRequestClose={onRequestClose}
                        onMarkersToggle={onMarkersToggle}
                      />
                    )}
                  </div>

                  <div className={styles.body}>
                    {displayEntity != null && (
                      <ComparisonView
                        entity={displayEntity}
                        matching={matching}
                      />
                    )}

                    <div className={styles.previous}>
                      <IconButton
                        aria-label="Previous Item"
                        onClick={handlePreviousClick}
                      >
                        <ArrowLeftIcon fill={Color.TEXT_BASE} />
                      </IconButton>
                    </div>

                    <div className={styles.next}>
                      <IconButton
                        aria-label="Next Item"
                        onClick={handleNextClick}
                      >
                        <ArrowRightIcon fill={Color.TEXT_BASE} />
                      </IconButton>
                    </div>
                  </div>

                  <div className={styles.background}>
                    <Transparent />
                  </div>
                </div>
              </div>
            </div>
          </RemoveScroll>
        )}
      </CSSTransition>
    </Portal>
  );
};
