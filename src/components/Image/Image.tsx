import { clsx } from 'clsx';
import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { useInViewport } from '../../hooks/useInViewport';
import { useIntersectedOnce } from '../../hooks/useIntersectedOnce';
import { supportsLoading } from '../../supports';
import { Spinner } from '../Spinner';
import * as styles from './Image.css';

const srcCache = new Set();

const size2str = (size: SizeValue | undefined) => {
  if (size == null) {
    return undefined;
  }

  if (typeof size === 'number') {
    return `${size}px`;
  }

  return size;
};

type SizeValue = number | string;
type ObjectFitValue = 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';

export type Props = Omit<React.ComponentProps<'img'>, 'width' | 'height'> & {
  width?: SizeValue;
  height?: SizeValue;
  fit?: ObjectFitValue;
  lazy?: boolean;
  /**
   * Milliseconds the image has to stay mounted before its `src` is set. A browser does not
   * cancel the request of an image removed from the page, so an image mounted only briefly
   * would still take a connection from the images that stay.
   */
  srcDelay?: number;
};

type InnerProps = Omit<Props, 'lazy'>;

const ImmediatelyImage = forwardRef<HTMLImageElement, InnerProps>(
  ({ src, srcDelay = 0, width, height, fit, ...rest }, ref) => {
    const wrapperRef = useRef<HTMLSpanElement>(null);
    const [loaded, setLoaded] = useState(srcCache.has(src));
    const [srcSet, setSrcSet] = useState(srcCache.has(src) || srcDelay <= 0);
    const inViewport = useInViewport(wrapperRef, !loaded);

    useEffect(() => {
      if (srcSet) {
        return;
      }

      const timer = setTimeout(() => setSrcSet(true), srcDelay);

      return () => {
        clearTimeout(timer);
      };
    }, [srcSet, srcDelay]);

    useEffect(() => {
      const { current: wrapper } = wrapperRef;
      if (loaded || wrapper == null) {
        return;
      }

      const img = wrapper.firstElementChild;
      if (img == null || !(img instanceof HTMLImageElement)) {
        return;
      }

      if (img.complete) {
        srcCache.add(src);
        return setLoaded(true);
      }

      img.onload = () => {
        if (img != null) {
          setLoaded(true);
        }
        srcCache.add(src);
      };
    }, [srcSet, loaded, src]);

    const full = width != null && height != null;

    return (
      <span
        ref={wrapperRef}
        className={styles.wrapper}
        style={{
          width: size2str(width),
          height: size2str(height),
        }}
      >
        {/* Not an img without src: that counts as complete, so it would be taken for loaded. */}
        {srcSet && (
          <img
            ref={ref as any}
            className={clsx({
              [styles.image.default]: !full,
              [styles.image.full]: full,
            })}
            style={{
              objectFit: fit,
            }}
            loading="lazy"
            src={src}
            {...rest}
          />
        )}

        {!loaded && (
          <span className={styles.loading}>
            {/* An off-screen card's lazy image does not load, so its spinner would run forever. */}
            <Spinner aria-label="Loading..." paused={!inViewport} />
          </span>
        )}
      </span>
    );
  },
);

const LazyImage = forwardRef<HTMLImageElement, InnerProps>((props, ref) => {
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const intersected = useIntersectedOnce(wrapperRef, '250px');

  return (
    <span ref={wrapperRef}>
      {intersected ? <ImmediatelyImage ref={ref as any} {...props} /> : null}
    </span>
  );
});

export const Image = forwardRef<HTMLImageElement, Props>(
  ({ lazy = false, ...rest }, ref) =>
    lazy && !supportsLoading ? (
      <LazyImage ref={ref as any} {...rest} />
    ) : (
      <ImmediatelyImage ref={ref as any} {...rest} />
    ),
);
