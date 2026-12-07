// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MainAppId } from '../../../constants';
import { createRegEntity } from '../../../mocks';
import { Card } from '../Card';

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const renderCard = () => {
  const app = document.createElement('div');
  app.id = MainAppId;
  document.body.appendChild(app);

  const handlers = { onCopy: vi.fn(), onCopyError: vi.fn() };
  render(
    <Card
      href="?id=a%20b"
      entity={createRegEntity({ id: 'a b', name: 'a b.png' })}
      menus={[]}
      {...handlers}
    />,
    { container: app },
  );

  return handlers;
};

const openMenu = () => {
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  });
};

const copyLink = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy Link' }));
  });
};

const stubClipboard = (clipboard: Partial<Clipboard> | undefined) => {
  vi.stubGlobal('navigator', { ...window.navigator, clipboard });
};

describe('Card', () => {
  test('tells whether its menu is open and which element it is', () => {
    renderCard();
    const button = screen.getByRole('button', { name: 'Open menu' });

    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');

    openMenu();

    expect(button.getAttribute('aria-expanded')).toBe('true');
    const controls = button.getAttribute('aria-controls');
    expect(controls).not.toBeNull();
    expect(controls).not.toMatch(/\s/);
    expect(document.getElementById(controls!)).toBe(screen.getByRole('menu'));
  });

  test('reports a copied link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard({ writeText });
    const handlers = renderCard();

    openMenu();
    await copyLink();

    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}${window.location.pathname}?id=a%20b`,
    );
    expect(handlers.onCopy).toHaveBeenCalledTimes(1);
    expect(handlers.onCopyError).not.toHaveBeenCalled();
  });

  test('reports a refused clipboard write instead of rejecting', async () => {
    stubClipboard({
      writeText: vi
        .fn()
        .mockRejectedValue(new DOMException('denied', 'NotAllowedError')),
    });
    const handlers = renderCard();

    openMenu();
    await copyLink();

    expect(handlers.onCopyError).toHaveBeenCalledTimes(1);
    expect(handlers.onCopy).not.toHaveBeenCalled();
  });

  test('reports a missing clipboard, as outside a secure context', async () => {
    stubClipboard(undefined);
    const handlers = renderCard();

    openMenu();
    await copyLink();

    expect(handlers.onCopyError).toHaveBeenCalledTimes(1);
    expect(handlers.onCopy).not.toHaveBeenCalled();
  });
});
