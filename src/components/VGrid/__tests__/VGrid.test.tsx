// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import React from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';
import { VGrid } from '../VGrid';

// jsdom has no layout: the grid's offset in the page, the page scroll and both observers are
// driven by hand. One row is 100px, and a 100px wide container holds one column.
let intersect: (isIntersecting: boolean) => void;
let resize: (width: number) => void;
let containerOffsetTop = 0;
const page = { scrollTop: 0 };
const scroll = vi.fn(({ top }: { top: number }) => {
  page.scrollTop = top;
});
const offsetTop = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'offsetTop',
);

beforeAll(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: true,
    media: query,
  }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: IntersectionObserverCallback) {
        intersect = (isIntersecting) =>
          cb(
            [{ isIntersecting } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        resize = (width) =>
          cb(
            [{ contentRect: { width } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('scroll', scroll);
  Object.defineProperty(document, 'scrollingElement', {
    configurable: true,
    value: page,
  });
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get: () => containerOffsetTop,
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
  if (offsetTop) {
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', offsetTop);
  }
});

beforeEach(() => {
  containerOffsetTop = 0;
  page.scrollTop = 0;
});

afterEach(() => {
  cleanup();
  scroll.mockClear();
});

const items = Array.from({ length: 1000 }, (_, i) => ({ id: `item-${i}` }));

const renderGrid = (props: { scrollMarginTop?: number } = {}) => {
  const result = render(
    <VGrid
      items={items}
      itemKey="id"
      cellHeight={100}
      gridOptions={{ gap: 0, minContentLength: 100 }}
      {...props}
    >
      {({ item }) => <span>{item.id}</span>}
    </VGrid>,
  );
  act(() => resize(100));
  return {
    first: () => result.container.querySelector('li')?.textContent,
  };
};

const scrollPage = (top: number) => {
  page.scrollTop = top;
  act(() => {
    document.dispatchEvent(new Event('scroll'));
  });
};

describe('VGrid', () => {
  test('shows the cells at the viewport after a jump straight into the grid', () => {
    const grid = renderGrid();
    act(() => intersect(false));

    // A jump from outside the grid: the scroll event comes while it is still out of the viewport.
    scrollPage(50_000);
    act(() => intersect(true));

    expect(grid.first()).toBe('item-500');
  });

  test('goes back to the first cells when the grid is entered from above', () => {
    containerOffsetTop = 1000;
    const grid = renderGrid();
    act(() => intersect(true));
    scrollPage(51_000);
    act(() => intersect(false));

    scrollPage(0);
    act(() => intersect(true));

    expect(grid.first()).toBe('item-0');
  });

  test('keeps the item at the top of the viewport when the column count changes', () => {
    renderGrid();
    act(() => intersect(true));
    scrollPage(30_050);

    act(() => resize(200));

    // item-300 now sits in row 150 of two columns; the 50px into its row are kept.
    expect(scroll).toHaveBeenLastCalledWith({ top: 15_050 });
  });

  test('keeps a grid reached by a jump in place when the grids above change height', () => {
    containerOffsetTop = 1000;
    renderGrid({ scrollMarginTop: 76 });
    act(() => intersect(true));
    // Where a jump to the first item leaves the page: the margin above the grid.
    scrollPage(1000 - 76);

    act(() => {
      resize(200);
      // The grids above take their new height in the same commit.
      containerOffsetTop = 2000;
    });

    expect(scroll).toHaveBeenLastCalledWith({ top: 2000 - 76 });
  });

  test('leaves the page alone when the viewport top is well above the grid', () => {
    containerOffsetTop = 1000;
    renderGrid({ scrollMarginTop: 76 });
    scrollPage(500);

    act(() => {
      resize(200);
      containerOffsetTop = 2000;
    });

    expect(scroll).not.toHaveBeenCalled();
  });

  test('lands an item linked by `#<id>` below the scroll margin', () => {
    renderGrid({ scrollMarginTop: 76 });

    act(() => {
      window.dispatchEvent(
        new HashChangeEvent('hashchange', {
          newURL: 'http://localhost/#item-500',
        }),
      );
    });

    expect(scroll).toHaveBeenLastCalledWith({ top: 50_000 - 76 });
  });
});
