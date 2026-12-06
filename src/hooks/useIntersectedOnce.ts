import type React from 'react';
import { useEffect, useState } from 'react';

/**
 * Returns true once the element has come within `rootMargin` of the viewport, and stays true.
 */
export const useIntersectedOnce = (
  ref: React.RefObject<Element | null>,
  rootMargin: string,
) => {
  const [intersected, setIntersected] = useState(false);

  useEffect(() => {
    const { current: element } = ref;
    if (element == null || intersected) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[entries.length - 1].isIntersecting) {
          setIntersected(true);
        }
      },
      { rootMargin },
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [ref, rootMargin, intersected]);

  return intersected;
};
