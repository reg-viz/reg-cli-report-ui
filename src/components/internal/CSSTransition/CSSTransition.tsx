import type React from 'react';
import type { CSSTransitionOptions } from '../../../hooks/useCSSTransition';
import { useCSSTransition } from '../../../hooks/useCSSTransition';

export type Props = CSSTransitionOptions & {
  children: (className: string | undefined) => React.ReactNode;
};

/**
 * Renders `children` with the transition classes of `useCSSTransition`, and nothing while the
 * element is unmounted (`mountOnEnter` / `unmountOnExit`). Inside a Portal, the transition
 * starts only once the Portal has mounted, so callbacks find the element in the document.
 */
export const CSSTransition = ({ children, ...options }: Props) => {
  const { isMounted, className } = useCSSTransition(options);

  return isMounted ? children(className) : null;
};
