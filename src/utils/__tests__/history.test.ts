// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createBrowserHistory } from '../history';

afterEach(() => {
  window.history.replaceState(null, '', '/report/index.html');
});

describe('createBrowserHistory', () => {
  test('pushes a search, keeping the path and dropping the hash, and tells listeners', () => {
    window.history.replaceState(null, '', '/report/index.html#x');
    const history = createBrowserHistory();
    const listener = vi.fn();
    history.listen(listener);

    history.push({ search: '?id=a' });
    expect(
      window.location.pathname + window.location.search + window.location.hash,
    ).toBe('/report/index.html?id=a');
    expect(history.location.search).toBe('?id=a');
    expect(listener).toHaveBeenLastCalledWith({ search: '?id=a' });

    history.push({ search: '' });
    expect(window.location.href.endsWith('/report/index.html')).toBe(true);
    expect(listener).toHaveBeenLastCalledWith({ search: '' });
  });

  test('pushes a relative href', () => {
    window.history.replaceState(null, '', '/report/index.html');
    const history = createBrowserHistory();

    history.push('?id=b');
    expect(window.location.pathname).toBe('/report/index.html');
    expect(history.location.search).toBe('?id=b');
  });

  test('tells listeners about popstate until they unsubscribe', () => {
    const history = createBrowserHistory();
    const listener = vi.fn();
    const unlisten = history.listen(listener);

    window.history.replaceState(null, '', '/report/index.html?id=c');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(listener).toHaveBeenLastCalledWith({ search: '?id=c' });

    unlisten();
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
