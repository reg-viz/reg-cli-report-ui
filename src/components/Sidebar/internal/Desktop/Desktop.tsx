import { clsx } from 'clsx';
import { Resizable } from 're-resizable';
import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { useSidebarState } from '../../../../states/sidebar';
import { Duration } from '../../../../styles/variables.css';
import { CSSTransition } from '../../../internal/CSSTransition';
import type { Props } from '../../types';
import { SidebarInner } from '../SidebarInner';
import * as styles from './Desktop.css';

const DEFAULT_WIDTH = 300;
const MIN_WIDTH = 280;

// What the sidebar leaves to the content at least: one 360px card column and the 40px padding on
// each side of the list.
const CONTENT_MIN_WIDTH = 440;

const STEP = 10;
const LARGE_STEP = 50;

const subscribeResize = (callback: () => void) => {
  window.addEventListener('resize', callback);
  return () => {
    window.removeEventListener('resize', callback);
  };
};

const getViewportWidth = () => document.documentElement.clientWidth;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

export type { Props };

export const Desktop = (props: Props) => {
  const { isOpen } = useSidebarState();

  const viewportWidth = useSyncExternalStore(subscribeResize, getViewportWidth);
  const maxWidth = Math.max(MIN_WIDTH, viewportWidth - CONTENT_MIN_WIDTH);

  // The width the user chose. A narrower window shows less of it, and gives it back when it widens.
  const [preferredWidth, setPreferredWidth] = useState(DEFAULT_WIDTH);
  const width = clamp(preferredWidth, MIN_WIDTH, maxWidth);

  // One element per render of this component, so the transition's own re-renders (one per
  // class change) stop here instead of rendering the whole list again.
  const inner = useMemo(() => <SidebarInner {...props} />, [props]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLSpanElement>) => {
    const step = e.shiftKey ? LARGE_STEP : STEP;
    const next: Record<string, number> = {
      ArrowLeft: width - step,
      ArrowRight: width + step,
      Home: MIN_WIDTH,
      End: maxWidth,
    };

    if (!(e.key in next)) {
      return;
    }

    e.preventDefault();
    setPreferredWidth(clamp(next[e.key], MIN_WIDTH, maxWidth));
  };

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
        <Resizable
          className={clsx(styles.wrapper, className)}
          handleComponent={{
            right: (
              <span
                className={styles.handle}
                role="separator"
                tabIndex={0}
                aria-label="Resize sidebar"
                aria-controls="sidebar"
                aria-orientation="vertical"
                aria-valuenow={width}
                aria-valuemin={MIN_WIDTH}
                aria-valuemax={maxWidth}
                onKeyDown={handleKeyDown}
              />
            ),
          }}
          handleClasses={{
            top: 'handle-top',
            right: styles.handleRight,
            bottom: 'handle-bottom',
            left: 'handle-left',
            topRight: 'handle-top-right',
            topLeft: 'handle-top-left',
            bottomRight: 'handle-bottom-right',
            bottomLeft: 'handle-bottom-left',
          }}
          enable={{
            top: false,
            topRight: false,
            topLeft: false,
            right: isOpen,
            bottom: false,
            bottomRight: false,
            bottomLeft: false,
            left: false,
          }}
          size={{ width, height: '100vh' }}
          // On every move rather than on release, so `aria-valuenow` follows a drag.
          onResize={(_e, _direction, element) => {
            setPreferredWidth(element.offsetWidth);
          }}
          maxWidth={maxWidth}
          minWidth={MIN_WIDTH}
          minHeight="100vh"
          maxHeight="100vh"
        >
          {inner}
        </Resizable>
      )}
    </CSSTransition>
  );
};
