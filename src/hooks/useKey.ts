import { useCallback, useEffect, useRef } from 'react';
import { tinykeys } from 'tinykeys';

const ignore = new Set(['input', 'select', 'textarea']);

// A shortcut on the window acts on the page, which an open modal (the Help dialog, the Viewer)
// covers. Checking for the modal rather than for focus inside it also holds when focus has left
// it; a modal closing keeps `aria-modal` but gets `aria-hidden="true"`.
const isModalOpen = () =>
  document.querySelector('[aria-modal="true"]:not([aria-hidden="true"])') !=
  null;

type Subscription = {
  element: HTMLElement | Window;
  keys: string;
  unsubscribe: () => void;
};

export type UseKeyCallback = (e: KeyboardEvent) => void;

/**
 * Calls `callback` for `keys` pressed in `target`, or anywhere in the window when `target` is
 * `null`. Keys typed in a text field are ignored, and so are window-level keys while a modal is
 * open.
 */
export const useKey = (
  target: React.RefObject<HTMLElement | null> | null,
  keys: string[],
  callback: UseKeyCallback,
) => {
  const callbackFn = useCallback(callback, []); // eslint-disable-line react-hooks/exhaustive-deps
  const callbackRef = useRef(callbackFn);
  callbackRef.current = callback;

  const subscriptionRef = useRef<Subscription | null>(null);
  const keysValue = keys.join('\n');

  // Checked after every render, because the target can mount later than the component (inside a
  // transition). Subscribing again on every render instead would forget a sequence typed halfway
  // (`g` of `g s`), and a render during the keydown (the sidebar opening for `s`) would drop the
  // other listeners of that key.
  useEffect(() => {
    const element = target == null ? window : target.current;
    const current = subscriptionRef.current;
    if (current?.element === element && current.keys === keysValue) {
      return;
    }

    current?.unsubscribe();
    subscriptionRef.current = null;
    if (element == null) {
      return;
    }

    const unsubscribe = tinykeys(
      element,
      Object.fromEntries(
        keysValue.split('\n').map((key) => [
          key,
          (e) => {
            const el = e.target;
            if (
              el instanceof HTMLElement &&
              ignore.has(el.tagName.toLowerCase())
            ) {
              return;
            }
            if (target == null && isModalOpen()) {
              return;
            }
            callbackRef.current(e);
          },
        ]),
      ),
    );
    subscriptionRef.current = { element, keys: keysValue, unsubscribe };
  });

  useEffect(
    () => () => {
      subscriptionRef.current?.unsubscribe();
      subscriptionRef.current = null;
    },
    [],
  );
};
