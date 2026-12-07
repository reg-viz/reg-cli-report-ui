// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { MainAppId } from '../../../constants';
import { createRegEntity } from '../../../mocks';
import { Viewer } from '../Viewer';

const activate = vi.fn();

// jsdom has no layout, so focus-trap would find no tabbable node and throw.
vi.mock('focus-trap', () => ({
  createFocusTrap: () => ({ activate, deactivate: vi.fn() }),
}));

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

afterEach(() => {
  cleanup();
  activate.mockClear();
});

const entity = createRegEntity({
  id: 'changed-sample.png',
  variant: 'changed',
  name: 'sample.png',
  before: 'before.png',
  after: 'after.png',
  diff: 'diff.png',
});

describe('Viewer', () => {
  test('responds to keys when it is open from the first render', () => {
    const app = document.createElement('div');
    app.id = MainAppId;
    document.body.appendChild(app);

    const handlers = {
      onNext: vi.fn(),
      onPrevious: vi.fn(),
      onRequestClose: vi.fn(),
      onMarkersToggle: vi.fn(),
    };

    // A report opened from a ?id= link renders the Viewer with an entity at once.
    render(
      <Viewer
        total={2}
        current={1}
        entity={entity}
        matching={null}
        markersAvailable
        markersEnabled
        {...handlers}
      />,
      { container: app },
    );

    const dialog = screen.getByRole('dialog');
    expect(activate).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
    fireEvent.keyDown(dialog, { key: 'm' });
    fireEvent.keyDown(dialog, { key: 'Escape' });

    expect(handlers.onNext).toHaveBeenCalledTimes(1);
    expect(handlers.onPrevious).toHaveBeenCalledTimes(1);
    expect(handlers.onMarkersToggle).toHaveBeenCalledTimes(1);
    expect(handlers.onRequestClose).toHaveBeenCalledTimes(1);
  });

  test('shows no position for an item outside the shown items', () => {
    const app = document.createElement('div');
    app.id = MainAppId;
    document.body.appendChild(app);

    render(
      <Viewer
        total={5}
        current={null}
        entity={entity}
        matching={null}
        markersAvailable
        markersEnabled
        onNext={vi.fn()}
        onPrevious={vi.fn()}
        onRequestClose={vi.fn()}
        onMarkersToggle={vi.fn()}
      />,
      { container: app },
    );

    expect(screen.getByRole('banner').textContent).toContain('– / 5');
  });

  test('names the dialog after the item and its close button', () => {
    const app = document.createElement('div');
    app.id = MainAppId;
    document.body.appendChild(app);
    const onRequestClose = vi.fn();

    render(
      <Viewer
        total={1}
        current={1}
        entity={entity}
        matching={null}
        markersAvailable
        markersEnabled
        onNext={vi.fn()}
        onPrevious={vi.fn()}
        onRequestClose={onRequestClose}
        onMarkersToggle={vi.fn()}
      />,
      { container: app },
    );

    // jsdom has no layout, so it joins the sign's label and the title without the space a
    // browser puts between the two inline elements.
    expect(
      screen.getByRole('dialog', { name: /^Changed item\s*sample\.png$/ }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close viewer' }));
    expect(onRequestClose).toHaveBeenCalledTimes(1);
  });

  test.each([
    { markersAvailable: false, variant: 'changed', switch: 'hidden' },
    { markersAvailable: true, variant: 'passed', switch: 'disabled' },
    { markersAvailable: true, variant: 'new', switch: 'disabled' },
    { markersAvailable: true, variant: 'deleted', switch: 'disabled' },
    { markersAvailable: true, variant: 'changed', switch: 'enabled' },
  ] as const)(
    'Markers switch is $switch for a $variant item when x-img-diff available is $markersAvailable',
    ({ markersAvailable, variant, switch: expected }) => {
      const app = document.createElement('div');
      app.id = MainAppId;
      document.body.appendChild(app);

      const onMarkersToggle = vi.fn();
      render(
        <Viewer
          total={2}
          current={1}
          entity={{ ...entity, variant }}
          matching={null}
          markersAvailable={markersAvailable}
          markersEnabled
          onNext={vi.fn()}
          onPrevious={vi.fn()}
          onRequestClose={vi.fn()}
          onMarkersToggle={onMarkersToggle}
        />,
        { container: app },
      );

      const markers = document.getElementById(
        'toggle-markers',
      ) as HTMLInputElement | null;
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'm' });

      if (expected === 'hidden') {
        expect(markers).toBeNull();
      } else {
        expect(markers?.disabled).toBe(expected === 'disabled');
      }
      expect(onMarkersToggle).toHaveBeenCalledTimes(
        expected === 'enabled' ? 1 : 0,
      );
    },
  );

  test('moves focus to the dialog when paging disables the focused Markers switch', () => {
    const app = document.createElement('div');
    app.id = MainAppId;
    document.body.appendChild(app);

    const props = {
      total: 2,
      current: 1,
      matching: null,
      markersAvailable: true,
      markersEnabled: true,
      onNext: vi.fn(),
      onPrevious: vi.fn(),
      onRequestClose: vi.fn(),
      onMarkersToggle: vi.fn(),
    };
    const { rerender } = render(<Viewer {...props} entity={entity} />, {
      container: app,
    });

    document.getElementById('toggle-markers')?.focus();
    rerender(<Viewer {...props} entity={{ ...entity, variant: 'new' }} />);

    expect(document.activeElement).toBe(screen.getByRole('dialog'));
  });

  // tinykeys 4 drops `repeat` events by default, which would stop a held key from paging.
  test('keeps paging while ←/→ or h/l is held down', () => {
    const app = document.createElement('div');
    app.id = MainAppId;
    document.body.appendChild(app);

    const handlers = {
      onNext: vi.fn(),
      onPrevious: vi.fn(),
      onRequestClose: vi.fn(),
      onMarkersToggle: vi.fn(),
    };

    render(
      <Viewer
        total={5}
        current={3}
        entity={entity}
        matching={null}
        markersAvailable
        markersEnabled
        {...handlers}
      />,
      { container: app },
    );

    const dialog = screen.getByRole('dialog');
    const hold = (key: string, code: string) => {
      fireEvent.keyDown(dialog, { key, code });
      fireEvent.keyDown(dialog, { key, code, repeat: true });
      fireEvent.keyDown(dialog, { key, code, repeat: true });
    };

    hold('ArrowRight', 'ArrowRight');
    hold('l', 'KeyL');
    hold('ArrowLeft', 'ArrowLeft');
    hold('h', 'KeyH');

    expect(handlers.onNext).toHaveBeenCalledTimes(6);
    expect(handlers.onPrevious).toHaveBeenCalledTimes(6);
  });
});
