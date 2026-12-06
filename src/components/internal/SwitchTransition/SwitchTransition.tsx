import React, { useState } from 'react';
import { useCSSTransition } from '../../../hooks/useCSSTransition';

export type Props = {
  transitionKey: string;
  classNames: string;
  timeout: { enter: number; exit: number };
  children: (className: string | undefined) => React.ReactNode;
};

/**
 * When `transitionKey` changes, the element rendered for the previous key leaves first, and then
 * a new element for the new key enters. The leaving element keeps what it rendered for its key,
 * and finishes leaving even if the key changes back meanwhile.
 */
export const SwitchTransition = ({
  transitionKey,
  classNames,
  timeout,
  children,
}: Props) => {
  const [shown, setShown] = useState({ key: transitionKey, render: children });
  const [leaving, setLeaving] = useState(false);

  if (shown.key === transitionKey && shown.render !== children) {
    setShown({ key: transitionKey, render: children });
  }

  if (shown.key !== transitionKey && !leaving) {
    setLeaving(true);
  }

  const { className } = useCSSTransition({
    open: !leaving && shown.key === transitionKey,
    classNames,
    timeout,
    onExited: () => {
      setLeaving(false);
      setShown({ key: transitionKey, render: children });
    },
  });

  return (
    <React.Fragment key={shown.key}>{shown.render(className)}</React.Fragment>
  );
};
