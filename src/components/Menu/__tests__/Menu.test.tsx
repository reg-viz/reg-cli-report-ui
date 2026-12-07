// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MainAppId } from '../../../constants';
import { Menu } from '../Menu';

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

const renderMenu = () => {
  const app = document.createElement('div');
  app.id = MainAppId;
  document.body.appendChild(app);

  const menu = (open: boolean) => (
    <Menu id="menu" open={open}>
      <Menu.Item href="?id=a">Open</Menu.Item>
      <Menu.Item>Copy Link</Menu.Item>
      <Menu.Item>Last</Menu.Item>
    </Menu>
  );

  // Opened after the Portal has mounted, as a card opens it.
  const { rerender } = render(menu(false), { container: app });
  rerender(menu(true));
};

const press = (key: string) => {
  const event = { key };
  act(() => {
    fireEvent.keyDown(document.activeElement ?? document.body, event);
  });
};

describe('Menu', () => {
  test('exposes a menu of menu items', () => {
    renderMenu();

    const menu = screen.getByRole('menu');
    expect(menu.id).toBe('menu');
    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent),
    ).toEqual(['Open', 'Copy Link', 'Last']);
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  test('moves to the first and last item with Home and End', () => {
    renderMenu();
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Open' }),
    );

    press('End');
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Last' }),
    );

    press('Home');
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Open' }),
    );
  });

  test('leaves no resize handling behind once unmounted while open', () => {
    vi.useFakeTimers();

    try {
      renderMenu();
      act(() => {
        vi.runAllTimers();
      });

      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      expect(vi.getTimerCount()).toBe(1);

      cleanup();
      expect(vi.getTimerCount()).toBe(0);

      window.dispatchEvent(new Event('resize'));
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  test('keeps keys from the window while it is open', () => {
    const onWindowKeydown = vi.fn();
    window.addEventListener('keydown', onWindowKeydown);

    try {
      renderMenu();

      for (const key of ['s', 'g', '/', 'Enter', ' ', 'PageDown']) {
        press(key);
      }

      expect(onWindowKeydown).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('keydown', onWindowKeydown);
    }
  });

  test('keeps the page from scrolling under it', () => {
    renderMenu();

    for (const key of ['Home', 'End', 'PageUp', 'PageDown']) {
      const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        document.activeElement?.dispatchEvent(event);
      });
      expect(event.defaultPrevented).toBe(true);
    }

    // Space activates a button, so only Space on a link is cancelled.
    press('Home');
    const onLink = new KeyboardEvent('keydown', {
      key: ' ',
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      document.activeElement?.dispatchEvent(onLink);
    });
    expect(onLink.defaultPrevented).toBe(true);

    press('End');
    const onButton = new KeyboardEvent('keydown', {
      key: ' ',
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      document.activeElement?.dispatchEvent(onButton);
    });
    expect(onButton.defaultPrevented).toBe(false);
  });
});
