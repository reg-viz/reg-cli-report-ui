import { clsx } from 'clsx';
import type { FocusTrap } from 'focus-trap';
import { createFocusTrap } from 'focus-trap';
import React, { useCallback, useEffect, useRef } from 'react';
import { RemoveScroll } from 'react-remove-scroll';
import { useKey } from '../../hooks/useKey';
import { Color, Duration } from '../../styles/variables.css';
import type { Modify } from '../../utils/types';
import { IconButton } from '../IconButton';
import { CloseIcon } from '../icons/CloseIcon';
import { CSSTransition } from '../internal/CSSTransition';
import { Portal } from '../internal/Portal';
import * as styles from './Dialog.css';

const allowOutsideClick = () => true;

// The backdrop is fixed, so a touch on it scrolls the page rather than the dialog body around
// it. react-remove-scroll lets that touch through because the body, its parent, can scroll, so
// where `overflow: hidden` does not hold the page still (iOS 26) the page would move. A pinch
// passes, as allowPinchZoom lets it.
const preventTouchScroll = (backdrop: HTMLButtonElement | null) => {
  backdrop?.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length < 2) e.preventDefault();
    },
    {
      passive: false,
    },
  );
};

export type Props = Modify<
  React.ComponentPropsWithoutRef<'div'>,
  {
    id: string;
    open: boolean;
    title: React.ReactNode;
    onRequestClose: () => void;
  }
>;

export const Dialog = ({
  id,
  title,
  open,
  children,
  onRequestClose,
  ...rest
}: Props) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<FocusTrap | null>(null);

  const handleEnter = useCallback(() => {
    const { current: inner } = innerRef;

    if (inner == null) {
      return;
    }

    focusRef.current = createFocusTrap(inner, { allowOutsideClick });
    focusRef.current.activate();
  }, []);

  const handleExit = useCallback(() => {
    const { current: focus } = focusRef;

    if (focus == null) {
      return;
    }

    focus.deactivate();
  }, []);

  const handleCloseClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      onRequestClose();
    },
    [onRequestClose],
  );

  useEffect(
    () => () => {
      const { current: focus } = focusRef;
      if (focus != null) {
        focus.deactivate();
      }
    },
    [],
  );

  useKey(bodyRef, ['Escape'], () => {
    onRequestClose();
  });

  return (
    <Portal>
      <CSSTransition
        mountOnEnter
        unmountOnExit
        classNames="dialog"
        open={open}
        timeout={{
          enter: Duration.FADE_IN + styles.delay.enter,
          exit: Duration.FADE_OUT + styles.delay.exit,
        }}
        onEnter={handleEnter}
        onExit={handleExit}
      >
        {(className) => (
          <div className={clsx(styles.wrapper, className)}>
            <RemoveScroll
              ref={bodyRef}
              forwardProps
              enabled={open}
              removeScrollBar
              allowPinchZoom
            >
              <div className={styles.body}>
                <div ref={innerRef} className={styles.inner}>
                  <div
                    {...rest}
                    className={styles.content}
                    id={id}
                    tabIndex={open ? 0 : -1}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={`${id}-title`}
                    aria-hidden={open ? 'false' : 'true'}
                  >
                    <div role="document">
                      <h2 id={`${id}-title`} className={styles.heading}>
                        {title}
                      </h2>
                      {children}
                    </div>
                    <div className={styles.close}>
                      <IconButton
                        aria-controls={id}
                        aria-label="Close dialog"
                        onClick={handleCloseClick}
                      >
                        <CloseIcon fill={Color.TEXT_SUB} />
                      </IconButton>
                    </div>
                  </div>
                </div>

                <button
                  ref={preventTouchScroll}
                  className={styles.backdrop}
                  type="button"
                  aria-controls={id}
                  aria-label="Close dialog"
                  onClick={handleCloseClick}
                />
              </div>
            </RemoveScroll>
          </div>
        )}
      </CSSTransition>
    </Portal>
  );
};
