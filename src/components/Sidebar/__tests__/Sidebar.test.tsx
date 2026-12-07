// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import React, { createRef } from 'react';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';
import { HistoryContext } from '../../../context/HistoryContext';
import { initializeEntityState } from '../../../states/entity';
import { initializeWorkerState } from '../../../states/worker';
import type { RegData } from '../../../types/reg';
import type { History } from '../../../utils/history';
import { WorkerClient } from '../../../worker-client';
import { Sidebar } from '../Sidebar';

// The sidebar state reads the media query when its module loads, before any beforeAll.
const media = vi.hoisted(() => {
  const state = { desktop: false };
  window.matchMedia = (query: string) =>
    ({
      matches: state.desktop,
      media: query,
      addListener: () => {},
      removeListener: () => {},
    }) as unknown as MediaQueryList;
  return state;
});

// jsdom has no layout, so focus-trap would find no tabbable node and throw.
vi.mock('focus-trap', () => ({
  createFocusTrap: () => ({ activate: vi.fn(), deactivate: vi.fn() }),
}));

const item = (raw: string) => ({ raw, encoded: raw });

const data: RegData = {
  type: 'danger',
  actualDir: 'actual',
  expectedDir: 'expected',
  diffDir: 'diff',
  hasNew: false,
  hadPassed: false,
  hasFailed: true,
  hasDeleted: false,
  newItems: [],
  passedItems: [],
  failedItems: [item('a.png'), item('b.png')],
  deletedItems: [],
};

const setup = () => {
  const worker = new WorkerClient();
  const store = createStore();
  initializeWorkerState(store, worker);
  initializeEntityState(store, data, worker);

  const history: History = {
    location: { search: '' },
    push: vi.fn(),
    listen: () => () => {},
  };

  render(
    <Provider store={store}>
      <HistoryContext.Provider value={history}>
        <Sidebar inputRef={createRef<HTMLInputElement>()} />
      </HistoryContext.Provider>
    </Provider>,
  );

  const sidebar = () => document.getElementById('sidebar') as HTMLElement;

  return { sidebar };
};

beforeAll(() => {
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    get: () => 1280,
  });
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('mobile drawer', () => {
  beforeEach(() => {
    media.desktop = false;
  });

  test('keeps the closed drawer out of Tab and screen readers', () => {
    const { sidebar } = setup();

    expect(sidebar().hasAttribute('inert')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Open sidebar' }));

    expect(sidebar().hasAttribute('inert')).toBe(false);
  });

  test('closes after an item in a folder tree is picked', () => {
    const { sidebar } = setup();

    fireEvent.click(screen.getByRole('button', { name: 'Open sidebar' }));
    fireEvent.click(screen.getByRole('button', { name: /^CHANGED/ }));
    fireEvent.click(screen.getByRole('link', { name: 'b.png' }));

    expect(sidebar().hasAttribute('inert')).toBe(true);
    expect(
      screen.getByRole('button', { name: 'Open sidebar', hidden: true }),
    ).toBeDefined();
  });
});

describe('desktop resize handle', () => {
  beforeEach(() => {
    media.desktop = true;
  });

  const value = (el: HTMLElement) => Number(el.getAttribute('aria-valuenow'));

  test('is a window splitter for the sidebar width', () => {
    setup();

    const handle = screen.getByRole('separator', { name: 'Resize sidebar' });

    expect(handle.tabIndex).toBe(0);
    expect(handle.getAttribute('aria-orientation')).toBe('vertical');
    expect(handle.getAttribute('aria-controls')).toBe('sidebar');
    expect(value(handle)).toBe(300);
    expect(handle.getAttribute('aria-valuemin')).toBe('280');
    // The content keeps 440px of the 1280px window.
    expect(handle.getAttribute('aria-valuemax')).toBe('840');
  });

  test('resizes with the arrow keys, Home and End, within its limits', () => {
    setup();

    const handle = screen.getByRole('separator', { name: 'Resize sidebar' });
    const press = (key: string, shiftKey = false) =>
      act(() => {
        fireEvent.keyDown(handle, { key, shiftKey });
      });

    press('ArrowRight');
    expect(value(handle)).toBe(310);

    press('ArrowRight', true);
    expect(value(handle)).toBe(360);

    press('ArrowLeft');
    expect(value(handle)).toBe(350);

    press('End');
    expect(value(handle)).toBe(840);

    press('ArrowRight');
    expect(value(handle)).toBe(840);

    press('Home');
    expect(value(handle)).toBe(280);

    press('ArrowLeft');
    expect(value(handle)).toBe(280);
  });
});
