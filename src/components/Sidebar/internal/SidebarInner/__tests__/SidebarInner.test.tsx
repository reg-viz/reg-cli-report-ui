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
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { HistoryContext } from '../../../../../context/HistoryContext';
import { initializeEntityState } from '../../../../../states/entity';
import { initializeWorkerState } from '../../../../../states/worker';
import type { RegData } from '../../../../../types/reg';
import type { History } from '../../../../../utils/history';
import { WorkerClient } from '../../../../../worker-client';
import { SidebarInner } from '../SidebarInner';

// The sidebar state reads the media query when its module loads, before any beforeAll.
vi.hoisted(() => {
  window.matchMedia = (query: string) =>
    ({ matches: true, media: query }) as MediaQueryList;
});

const item = (raw: string) => ({ raw, encoded: raw });

const data = (names: string[]): RegData => ({
  type: 'danger',
  actualDir: 'actual',
  expectedDir: 'expected',
  diffDir: 'diff',
  hasNew: false,
  hadPassed: true,
  hasFailed: false,
  hasDeleted: false,
  newItems: [],
  passedItems: names.map(item),
  failedItems: [],
  deletedItems: [],
});

const setup = (names: string[]) => {
  // Without a worker, the client filters on the main thread after its 200 ms debounce.
  const worker = new WorkerClient();
  const store = createStore();
  initializeWorkerState(store, worker);
  initializeEntityState(store, data(names), worker);

  const push = vi.fn();
  const history: History = {
    location: { search: '' },
    push,
    listen: () => () => {},
  };
  const inputRef = createRef<HTMLInputElement>();

  render(
    <Provider store={store}>
      <HistoryContext.Provider value={history}>
        <SidebarInner inputRef={inputRef} />
      </HistoryContext.Provider>
    </Provider>,
  );

  const box = screen.getByRole('combobox');
  const type = (value: string) => fireEvent.change(box, { target: { value } });
  const search = (value: string) => {
    type(value);
    act(() => {
      vi.advanceTimersByTime(200);
    });
  };
  const highlighted = () =>
    screen
      .queryAllByRole('option')
      .find((el) => el.getAttribute('aria-selected') === 'true')?.title;

  return { box, push, search, type, highlighted };
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('SidebarInner filter box', () => {
  test('Enter opens the highlighted result', () => {
    const { box, push, search } = setup(['a/apple.png', 'a/avocado.png']);
    search('apple');

    fireEvent.keyDown(box, { key: 'Enter' });

    expect(push).toHaveBeenCalledWith({ search: '?id=passed-a%2Fapple.png' });
  });

  test('Enter and the arrow keys do nothing until the results for the text arrive', () => {
    const { box, push, search, type, highlighted } = setup([
      'a/apple.png',
      'a/avocado.png',
      'b/banana.png',
    ]);
    search('a');
    expect(highlighted()).toBe('a/apple.png');

    type('banana');
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'Enter' });

    expect(highlighted()).toBe('a/apple.png');
    expect(push).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    fireEvent.keyDown(box, { key: 'Enter' });

    expect(push).toHaveBeenCalledWith({ search: '?id=passed-b%2Fbanana.png' });
  });

  test('ignores the Enter that commits an IME composition in Safari', () => {
    const { box, push, search } = setup(['a/apple.png']);
    search('apple');

    // Safari: isComposing is false on that keydown, keyCode is 229.
    fireEvent.keyDown(box, { key: 'Enter', keyCode: 229 });
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true });

    expect(push).not.toHaveBeenCalled();
  });

  test('the results do not take focus from Tab', () => {
    const { search } = setup(['a/apple.png', 'a/avocado.png']);
    search('a');

    for (const option of screen.getAllByRole('option')) {
      expect(option.getAttribute('tabindex')).toBe('-1');
    }
  });

  test('the last "Show N more" returns focus to the box and highlights the first new row', () => {
    const names = Array.from(
      { length: 60 },
      (_, i) => `p/${String(i).padStart(2, '0')}.png`,
    );
    const { box, search, highlighted } = setup(names);
    search('png');

    const more = screen.getByRole('button', { name: 'Show 10 more' });
    more.focus();
    fireEvent.click(more);

    expect(screen.queryByRole('button', { name: /^Show/ })).toBeNull();
    expect(document.activeElement).toBe(box);
    expect(highlighted()).toBe('p/50.png');
  });

  test('a tap on the last "Show N more" that left focus elsewhere does not focus the box', () => {
    const names = Array.from(
      { length: 60 },
      (_, i) => `p/${String(i).padStart(2, '0')}.png`,
    );
    const { box, search, highlighted } = setup(names);
    search('png');
    box.blur();

    fireEvent.click(screen.getByRole('button', { name: 'Show 10 more' }));

    expect(document.activeElement).toBe(document.body);
    expect(highlighted()).toBe('p/50.png');
  });

  test('pressing a result keeps focus in the box and highlights that result', () => {
    const { box, push, search, highlighted } = setup([
      'a/apple.png',
      'a/avocado.png',
    ]);
    search('a');
    box.focus();

    const avocado = screen.getByTitle('a/avocado.png');
    // A false return value means the default (moving focus to the link) was prevented.
    expect(fireEvent.mouseDown(avocado)).toBe(false);
    expect(document.activeElement).toBe(box);
    expect(highlighted()).toBe('a/avocado.png');

    fireEvent.keyDown(box, { key: 'Enter' });
    expect(push).toHaveBeenCalledWith({ search: '?id=passed-a%2Favocado.png' });
  });

  test('a "Show N more" that stays leaves focus and the highlight', () => {
    const names = Array.from(
      { length: 120 },
      (_, i) => `p/${String(i).padStart(3, '0')}.png`,
    );
    const { search, highlighted } = setup(names);
    search('png');

    const more = screen.getByRole('button', { name: 'Show 50 more' });
    more.focus();
    fireEvent.click(more);

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Show 20 more' }),
    );
    expect(highlighted()).toBe('p/000.png');
  });
});
