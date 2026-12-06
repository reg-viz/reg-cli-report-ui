import React, { useEffect, useRef } from 'react';
import type { Matching } from '../../../../types/reg';
import { Image } from '../../../Image';
import { Markers } from './Markers';
import * as styles from './Slide.css';
import { useComparisonImage } from './useComparisonImage';

// A touch has to travel this far sideways before it moves the divider, so a tap
// leaves it alone and a vertical swipe stays a page scroll.
const TOUCH_SLOP_PX = 6;

const clamp = (value: number) => Math.min(100, Math.max(0, value));

export type Props = {
  before: string;
  after: string;
  /** Share of the canvas, from the left edge in percent, that shows the before image. */
  value: number;
  matching: Matching | null;
  onChange: (value: number) => void;
};

export const Slide = ({ before, after, value, matching, onChange }: Props) => {
  const { canvas, image } = useComparisonImage(before, after);

  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const inner = innerRef.current as HTMLDivElement;

    let drag: {
      id: number;
      x: number;
      active: boolean;
    } | null = null;

    const update = (clientX: number) => {
      const { left, width } = inner.getBoundingClientRect();
      if (width > 0) {
        onChange(clamp(((clientX - left) / width) * 100));
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) {
        return;
      }

      drag = {
        id: e.pointerId,
        x: e.clientX,
        active: e.pointerType === 'mouse',
      };

      if (drag.active) {
        inner.setPointerCapture(e.pointerId);
        update(e.clientX);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (drag == null || drag.id !== e.pointerId) {
        return;
      }

      if (!drag.active) {
        if (Math.abs(e.clientX - drag.x) < TOUCH_SLOP_PX) {
          return;
        }
        drag.active = true;
        inner.setPointerCapture(e.pointerId);
      }

      update(e.clientX);
    };

    const handlePointerEnd = (e: PointerEvent) => {
      if (drag != null && drag.id === e.pointerId) {
        drag = null;
      }
    };

    inner.addEventListener('pointerdown', handlePointerDown, false);
    inner.addEventListener('pointermove', handlePointerMove, false);
    inner.addEventListener('pointerup', handlePointerEnd, false);
    inner.addEventListener('pointercancel', handlePointerEnd, false);

    return () => {
      inner.removeEventListener('pointerdown', handlePointerDown, false);
      inner.removeEventListener('pointermove', handlePointerMove, false);
      inner.removeEventListener('pointerup', handlePointerEnd, false);
      inner.removeEventListener('pointercancel', handlePointerEnd, false);
    };
  }, [onChange]);

  useEffect(() => {
    const inner = innerRef.current as HTMLDivElement;

    // A React onKeyDown cannot keep ← / → from also moving to the previous / next
    // item: the Viewer binds them natively on an ancestor, which the event reaches
    // before React's own listener runs.
    const handleKeyDown = (e: KeyboardEvent) => {
      const step = e.shiftKey ? 10 : 1;
      const next: Record<string, number> = {
        ArrowLeft: value - step,
        ArrowRight: value + step,
        Home: 0,
        End: 100,
      };

      if (!(e.key in next)) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      onChange(clamp(next[e.key]));
    };

    inner.addEventListener('keydown', handleKeyDown, false);

    return () => {
      inner.removeEventListener('keydown', handleKeyDown, false);
    };
  }, [value, onChange]);

  const rounded = Math.round(value);

  return (
    <div
      className={styles.wrapper}
      style={{ visibility: image.loaded ? 'visible' : 'hidden' }}
    >
      <div
        ref={innerRef}
        className={styles.inner}
        style={canvas}
        tabIndex={0}
        role="slider"
        aria-label="Divider position (left: Before, right: After)"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rounded}
        aria-valuetext={`Before ${rounded}% / After ${100 - rounded}%`}
      >
        <div
          className={styles.after}
          style={{
            width: image.after.width,
            height: image.after.height,
          }}
        >
          <Image
            ref={image.after.ref}
            src={after}
            alt="After"
            draggable={false}
            onLoad={image.after.handleLoad}
          />
          <Markers variant="after" matching={matching} />
        </div>

        <div
          className={styles.frame}
          style={{ width: `${value}%` }}
          data-testid="slide-before-frame"
        >
          <div
            className={styles.before}
            style={{
              top: 0,
              left: canvas.width / 2 - image.before.width / 2,
              width: image.before.width,
              height: image.before.height,
            }}
          >
            <Image
              ref={image.before.ref}
              src={before}
              alt="Before"
              draggable={false}
              onLoad={image.before.handleLoad}
            />
            <Markers variant="before" matching={matching} />
          </div>
        </div>

        <span className={styles.handle} style={{ left: `${value}%` }}>
          <span className={styles.handleBar} />
        </span>
      </div>
    </div>
  );
};
