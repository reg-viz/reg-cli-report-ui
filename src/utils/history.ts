export type Location = {
  search: string;
};

export type To = string | { search: string };

export type History = {
  readonly location: Location;
  push: (to: To) => void;
  listen: (listener: (location: Location) => void) => () => void;
};

/**
 * The session history of the window: `push` adds an entry with `pushState`, and listeners hear
 * of it and of moves through the history (`popstate`). A `{ search }` keeps the path and drops
 * the hash.
 */
export const createBrowserHistory = (): History => {
  const listeners = new Set<(location: Location) => void>();

  const getLocation = (): Location => ({ search: window.location.search });

  const notify = () => {
    const location = getLocation();
    listeners.forEach((listener) => listener(location));
  };

  window.addEventListener('popstate', notify);

  return {
    get location() {
      return getLocation();
    },

    push: (to) => {
      const url =
        typeof to === 'string' ? to : `${window.location.pathname}${to.search}`;

      try {
        window.history.pushState(null, '', url);
      } catch {
        // iOS Safari throws once pushState is called too often in a short time, as when → is
        // held in the Viewer; loading the URL still opens the item.
        window.location.assign(url);
        return;
      }

      notify();
    },

    listen: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
