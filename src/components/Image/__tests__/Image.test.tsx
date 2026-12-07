// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import * as spinnerStyles from '../../Spinner/Spinner.css';
import { Image } from '../Image';

let report: (isIntersecting: boolean) => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        report = (isIntersecting) => callback([{ isIntersecting }]);
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const getImg = (container: HTMLElement) => container.querySelector('img');
const getSpinner = () => screen.getByLabelText('Loading...');

describe('Image', () => {
  test('renders the img only after it has stayed mounted for srcDelay', () => {
    const { container } = render(<Image src="a.png" srcDelay={100} />);

    expect(getImg(container)).toBeNull();
    expect(getSpinner()).toBeTruthy();

    act(() => vi.advanceTimersByTime(99));
    expect(getImg(container)).toBeNull();

    act(() => vi.advanceTimersByTime(1));
    expect(getImg(container)?.getAttribute('src')).toBe('a.png');
    expect(getSpinner()).toBeTruthy();
  });

  test('renders the img at once without srcDelay', () => {
    const { container } = render(<Image src="a.png" />);

    expect(getImg(container)?.getAttribute('src')).toBe('a.png');
  });

  test('pauses the spinner while it is off-screen', () => {
    render(<Image src="a.png" />);

    expect(getSpinner().classList.contains(spinnerStyles.paused)).toBe(false);

    act(() => report(false));
    expect(getSpinner().classList.contains(spinnerStyles.paused)).toBe(true);

    act(() => report(true));
    expect(getSpinner().classList.contains(spinnerStyles.paused)).toBe(false);
  });
});
