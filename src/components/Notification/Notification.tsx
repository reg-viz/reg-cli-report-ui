import { clsx } from 'clsx';
import React from 'react';
import { Duration } from '../../styles/variables.css';
import { Snackbar } from '../Snackbar';
import { Portal } from '../internal/Portal';
import { SwitchTransition } from '../internal/SwitchTransition';
import * as styles from './Notification.css';

export type Props = {
  show: boolean;
  message: string;
};

export const Notification = ({ show, message }: Props) => {
  return (
    <Portal>
      <div className={styles.wrapper}>
        <div role="alert" alia-live="assertive">
          <SwitchTransition
            transitionKey={show ? 'show' : 'hide'}
            classNames="notification"
            timeout={{
              enter: Duration.FADE_IN,
              exit: Duration.FADE_OUT,
            }}
          >
            {(className) => (
              <div className={clsx(styles.inner, className)}>
                {show && <Snackbar>{message}</Snackbar>}
              </div>
            )}
          </SwitchTransition>
        </div>
      </div>
    </Portal>
  );
};
