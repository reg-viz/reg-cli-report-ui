import type { FocusTrap } from 'focus-trap';
import { createFocusTrap } from 'focus-trap';
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { RemoveScroll } from 'react-remove-scroll';
import { useKey } from '../../../../hooks/useKey';
import {
  useSidebarMutators,
  useSidebarState,
} from '../../../../states/sidebar';
import { Duration } from '../../../../styles/variables.css';
import { CSSTransition } from '../../../internal/CSSTransition';
import type { Props } from '../../types';
import { SidebarInner } from '../SidebarInner';
import * as styles from './Mobile.css';

export type { Props };

export const Mobile = (props: Props) => {
  const { isOpen } = useSidebarState();
  const { close } = useSidebarMutators();

  // One element per render of this component, so the transition's own re-renders (one per
  // class change) stop here instead of rendering the whole list again.
  const inner = useMemo(() => <SidebarInner {...props} />, [props]);

  const focusRef = useRef<FocusTrap | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      close();
    },
    [close],
  );

  useEffect(() => {
    const { current: wrapper } = wrapperRef;
    if (wrapper == null) {
      return;
    }

    focusRef.current = createFocusTrap(wrapper, {});

    return () => {
      if (focusRef.current != null) {
        focusRef.current.deactivate();
      }
    };
  }, []);

  useEffect(() => {
    const { current: focus } = focusRef;
    if (focus == null) {
      return;
    }

    if (isOpen) {
      focus.activate();
    } else {
      focus.deactivate();
    }
  }, [isOpen]);

  useKey(wrapperRef, ['Escape'], () => {
    if (isOpen) {
      close();
    }
  });

  return (
    <CSSTransition
      appear
      classNames="sidebar"
      open={isOpen}
      timeout={{
        enter: Duration.SLIDE_IN,
        exit: Duration.SLIDE_OUT,
      }}
    >
      {(className) => (
        <RemoveScroll
          ref={wrapperRef}
          forwardProps
          enabled={isOpen}
          removeScrollBar
          allowPinchZoom
        >
          <div className={className}>
            <div className={styles.inner}>{inner}</div>
            <button
              className={styles.backdrop}
              type="button"
              aria-label="Close sidebar"
              onClick={handleBackdropClick}
            />
          </div>
        </RemoveScroll>
      )}
    </CSSTransition>
  );
};
