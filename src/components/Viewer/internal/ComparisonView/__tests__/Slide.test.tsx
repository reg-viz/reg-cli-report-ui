// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { Slide } from '../Slide';

beforeAll(() => {
  // jsdom has no IntersectionObserver; Image watches whether its spinner is on screen.
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', (query: string): Partial<MediaQueryList> => ({
    matches: false,
    media: query,
    addListener: () => {},
    removeListener: () => {},
  }));
});

afterEach(cleanup);

// The Slide stays hidden until both images load, which never happens in jsdom.
const getSlider = () => screen.getByRole('slider', { hidden: true });

const renderSlide = (value: number, onChange = vi.fn()) =>
  render(
    <Slide
      before="before.png"
      after="after.png"
      value={value}
      matching={null}
      onChange={onChange}
    />,
  );

// The before image is drawn inside a clipping frame laid over the after image,
// so the frame's width is the share of the canvas that shows the before image.
const visibleBeforeShare = () => {
  const frame = screen.getByTestId('slide-before-frame');
  const image = (src: string) => document.querySelector(`img[src="${src}"]`);
  expect(frame.contains(image('before.png'))).toBe(true);
  expect(frame.contains(image('after.png'))).toBe(false);
  return frame.style.width;
};

describe('Slide', () => {
  test('shows only the after image with the divider at the left edge', () => {
    renderSlide(0);
    expect(visibleBeforeShare()).toBe('0%');
  });

  test('shows only the before image with the divider at the right edge', () => {
    renderSlide(100);
    expect(visibleBeforeShare()).toBe('100%');
  });

  test('draws the divider where the before image ends', () => {
    renderSlide(30);
    expect(visibleBeforeShare()).toBe('30%');
    expect(getSlider().getAttribute('aria-valuenow')).toBe('30');
  });

  test('moves the divider with the keyboard in the direction of the arrow', () => {
    const Controlled = () => {
      const [value, setValue] = useState(50);
      return (
        <Slide
          before="before.png"
          after="after.png"
          value={value}
          matching={null}
          onChange={setValue}
        />
      );
    };
    const parentKeyDown = vi.fn();
    render(
      <div ref={(el) => el?.addEventListener('keydown', parentKeyDown)}>
        <Controlled />
      </div>,
    );

    const slider = getSlider();
    const press = (key: string, shiftKey = false) => {
      act(() => {
        fireEvent.keyDown(slider, { key, shiftKey });
      });
      return slider.getAttribute('aria-valuenow');
    };

    expect(press('ArrowRight')).toBe('51');
    expect(press('ArrowRight')).toBe('52');
    expect(press('ArrowLeft')).toBe('51');
    expect(press('ArrowRight', true)).toBe('61');
    expect(press('ArrowLeft', true)).toBe('51');
    expect(press('Home')).toBe('0');
    expect(press('ArrowLeft')).toBe('0');
    expect(press('End')).toBe('100');
    expect(press('ArrowRight')).toBe('100');

    // ← / → would also move to the previous / next item in the Viewer.
    expect(parentKeyDown).not.toHaveBeenCalled();
  });
});
