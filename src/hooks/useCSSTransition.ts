import { useLayoutEffect, useRef, useState } from 'react';
import type { TransitionStatus } from 'react-transition-state';
import { useTransitionState } from 'react-transition-state';

export type CSSTransitionCallbacks = {
  onEnter?: () => void;
  onEntering?: () => void;
  onEntered?: () => void;
  onExit?: () => void;
  onExiting?: () => void;
  onExited?: () => void;
};

export type CSSTransitionOptions = CSSTransitionCallbacks & {
  open: boolean;
  classNames: string;
  timeout: { enter: number; exit: number };
  appear?: boolean;
  mountOnEnter?: boolean;
  unmountOnExit?: boolean;
};

export type CSSTransitionResult = {
  isMounted: boolean;
  className: string | undefined;
};

// `initial`: no transition has run yet, so no class is applied (an element rendered open or
// closed from the start has none). `appear`: the first transition of an element rendered open
// with `appear`, which uses `-appear` classes the way it does for an entering element.
type Kind = 'initial' | 'appear' | 'enter';

type Phase = TransitionStatus | 'entering-active' | 'exiting-active';

const getClassName = (
  name: string,
  phase: Phase,
  kind: Kind,
): string | undefined => {
  if (kind === 'initial') {
    return undefined;
  }

  const type = `${name}-${kind}`;

  switch (phase) {
    case 'entering':
      return type;
    case 'entering-active':
      return `${type} ${type}-active`;
    case 'entered':
      return kind === 'appear'
        ? `${name}-appear-done ${name}-enter-done`
        : `${name}-enter-done`;
    case 'exiting':
      return `${name}-exit`;
    case 'exiting-active':
      return `${name}-exit ${name}-exit-active`;
    case 'exited':
      return `${name}-exit-done`;
    default:
      return undefined;
  }
};

/**
 * Gives an element `<name>-enter`, `<name>-enter-active`, `<name>-enter-done`, `<name>-exit`,
 * `<name>-exit-active` and `<name>-exit-done` (`<name>-appear*` on a first transition with
 * `appear`) as `open` changes, for transitions written in CSS. react-transition-state keeps the
 * state and the timeouts.
 */
export const useCSSTransition = ({
  open,
  classNames,
  timeout,
  appear = false,
  mountOnEnter = false,
  unmountOnExit = false,
  ...callbacks
}: CSSTransitionOptions): CSSTransitionResult => {
  const [kind, setKind] = useState<Kind>('initial');
  const [{ status, isMounted }, toggle] = useTransitionState({
    timeout,
    initialEntered: open && !appear,
    mountOnEnter,
    unmountOnExit,
  });

  // react-transition-state's `preEnter` / `preExit` states would add the active class two
  // animation frames after the base class and start every transition late. Instead a layout
  // effect of the commit that applied the base class flushes styles and adds the active class
  // in the same frame.
  const [activeStatus, setActiveStatus] = useState<TransitionStatus | null>(
    null,
  );
  const phase: Phase =
    status === activeStatus && (status === 'entering' || status === 'exiting')
      ? `${status}-active`
      : status;

  const previousOpen = useRef<boolean | null>(null);
  useLayoutEffect(() => {
    const previous = previousOpen.current;
    previousOpen.current = open;

    // StrictMode runs this effect twice on mount; only a change of `open` starts a transition.
    if (previous === open) {
      return;
    }

    if (previous == null) {
      if (open && appear) {
        setKind('appear');
        toggle(true);
      }
      return;
    }

    setKind('enter');
    toggle(open);
  }, [open, appear, toggle]);

  const callbacksRef = useRef(callbacks);
  useLayoutEffect(() => {
    callbacksRef.current = callbacks;
  });

  const previousPhase = useRef(phase);
  useLayoutEffect(() => {
    if (previousPhase.current === phase) {
      return;
    }
    previousPhase.current = phase;

    const current = callbacksRef.current;

    switch (phase) {
      case 'entering':
      case 'exiting':
        if (phase === 'entering') {
          current.onEnter?.();
        } else {
          current.onExit?.();
        }
        // Reading layout flushes the styles of the base class before the active class.
        void document.body.offsetHeight;
        setActiveStatus(phase);
        break;
      case 'entering-active':
        current.onEntering?.();
        break;
      case 'entered':
        current.onEntered?.();
        break;
      case 'exiting-active':
        current.onExiting?.();
        break;
      case 'exited':
      case 'unmounted':
        current.onExited?.();
        break;
    }
  }, [phase]);

  return {
    // Mounted in the render that sets `open`, before the transition starts from an effect, so
    // the element is there when the parent's effects for that render run (Menu positions and
    // focuses it from one).
    isMounted: isMounted || open,
    // Until the effect toggles the transition, an element opening from an exit would still get
    // `-exit-done`, the look of a closed element, and render closed for that commit.
    className:
      open && (phase === 'exited' || phase === 'unmounted')
        ? undefined
        : getClassName(classNames, phase, kind),
  };
};
