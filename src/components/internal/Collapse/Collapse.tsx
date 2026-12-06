import { clsx } from 'clsx';
import React, { useCallback, useRef } from 'react';
import { CSSTransition } from '../CSSTransition';
import * as styles from './Collapse.css';

export type Props = Omit<
  React.ComponentPropsWithoutRef<'div'>,
  'aria-hidden'
> & {
  open: boolean;
  duration: { enter: number; exit: number };
};

export const Collapse = ({ open, duration, children, ...rest }: Props) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const applyPreAnimationStyles = useCallback(() => {
    const { current: wrapper } = wrapperRef;
    const { current: body } = bodyRef;
    if (wrapper == null) {
      return;
    }

    wrapper.style.height = `${body != null ? body.clientHeight : 0}px`;
  }, []);

  const clearInlineStyles = useCallback(() => {
    const { current: wrapper } = wrapperRef;
    if (wrapper == null) {
      return;
    }

    wrapper.style.height = '';
  }, []);

  return (
    <CSSTransition
      mountOnEnter
      unmountOnExit
      open={open}
      classNames="collapse"
      timeout={duration}
      onEnter={applyPreAnimationStyles}
      onEntered={clearInlineStyles}
      onExit={applyPreAnimationStyles}
      onExiting={clearInlineStyles}
    >
      {(className) => (
        <div
          {...rest}
          ref={wrapperRef}
          className={clsx(styles.wrapper, className)}
          style={
            {
              '--collapse-duration-enter': `${duration.enter}ms`,
              '--collapse-duration-exit': `${duration.exit}ms`,
            } as React.CSSProperties
          }
        >
          <div className={styles.inner} ref={bodyRef}>
            <div className={styles.innerBox}>{children}</div>
          </div>
        </div>
      )}
    </CSSTransition>
  );
};
