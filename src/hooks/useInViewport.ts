import type React from 'react';
import { useEffect, useState } from 'react';

/**
 * Returns whether the element overlaps the viewport, watched only while `enabled`. It is true
 * until the first observation, so an element on screen does not start in the hidden state.
 */
export const useInViewport = (
  ref: React.RefObject<Element | null>,
  enabled: boolean,
) => {
  const [inViewport, setInViewport] = useState(true);

  useEffect(() => {
    const { current: element } = ref;
    if (!enabled || element == null) {
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      setInViewport(entries[entries.length - 1].isIntersecting);
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [ref, enabled]);

  return inViewport;
};
