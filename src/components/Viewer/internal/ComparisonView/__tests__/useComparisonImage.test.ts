// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useComparisonImage } from '../useComparisonImage';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', (query: string): Partial<MediaQueryList> => ({
    matches: false,
    media: query,
    addListener: () => {},
    removeListener: () => {},
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useComparisonImage', () => {
  test('follows the window width after a resize settles', () => {
    vi.stubGlobal('innerWidth', 400);
    const { result } = renderHook(() => useComparisonImage('b.png', 'a.png'));
    act(() => {
      vi.runAllTimers();
    });
    expect(result.current.canvas.width).toBe(0);

    act(() => {
      result.current.image.before.ref.current = {
        naturalWidth: 1000,
        naturalHeight: 500,
      } as HTMLImageElement;
      result.current.image.before.handleLoad();
    });
    expect(result.current.canvas.width).toBe(400 - 16);

    vi.stubGlobal('innerWidth', 300);
    act(() => {
      window.dispatchEvent(new Event('resize'));
      vi.runAllTimers();
    });
    expect(result.current.canvas.width).toBe(300 - 16);
  });

  // A width update left pending would run after the component is gone; in a test file that
  // is after jsdom's teardown, where it throws "window is not defined".
  test('leaves no width update pending once unmounted', () => {
    const { unmount } = renderHook(() => useComparisonImage('b.png', 'a.png'));
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    unmount();
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(vi.getTimerCount()).toBe(0);
  });
});
