import { useCallback, useEffect, useRef } from 'react';
import { tinykeys } from 'tinykeys';

// Inputs that leave the shortcut keys alone; any other input takes them. A checkbox (the Viewer's
// Markers switch) keeps focus after Space, so ignoring every input would leave the Viewer's keys
// dead until focus moves.
const keylessInputTypes = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'reset',
  'submit',
]);

const sliderKeys = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

// A slider moves its value with the arrow keys in its own React handler, which runs after the
// native listeners of its ancestors, so it cannot stop them from acting on the key as well.
const isUsedByTarget = (el: EventTarget | null, key: string) => {
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    return true;
  }
  if (el instanceof HTMLInputElement) {
    if (el.type === 'range') {
      return sliderKeys.has(key);
    }
    return !keylessInputTypes.has(el.type);
  }
  if (el instanceof HTMLElement && el.getAttribute('role') === 'slider') {
    return sliderKeys.has(key);
  }
  return false;
};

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
 * `null`. Keys typed in a text field, and the keys a slider moves with, are ignored, and so are
 * window-level keys while a modal is open.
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
            if (isUsedByTarget(e.target, e.key)) {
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
