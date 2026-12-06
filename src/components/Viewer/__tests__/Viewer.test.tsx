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
});
