import { clsx } from 'clsx';
import { Resizable } from 're-resizable';
import React, { useMemo } from 'react';
import { useSidebarState } from '../../../../states/sidebar';
import { Duration } from '../../../../styles/variables.css';
import { CSSTransition } from '../../../internal/CSSTransition';
import type { Props } from '../../types';
import { SidebarInner } from '../SidebarInner';
import * as styles from './Desktop.css';

const DEFAULT_WIDTH = 300;

export type { Props };

export const Desktop = (props: Props) => {
  const { isOpen } = useSidebarState();

  // One element per render of this component, so the transition's own re-renders (one per
  // class change) stop here instead of rendering the whole list again.
  const inner = useMemo(() => <SidebarInner {...props} />, [props]);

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
            right: <span className={styles.handle} />,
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
          defaultSize={{ width: DEFAULT_WIDTH, height: '100vh' }}
          maxWidth="90%"
          minWidth={280}
          minHeight="100vh"
          maxHeight="100vh"
        >
          {inner}
        </Resizable>
      )}
    </CSSTransition>
  );
};
