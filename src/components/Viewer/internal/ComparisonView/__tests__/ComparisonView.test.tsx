// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { createRegEntity } from '../../../../../mocks';
import { ComparisonView } from '../ComparisonView';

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

afterEach(cleanup);

const entity = createRegEntity({
  id: 'changed-sample.png',
  variant: 'changed',
  name: 'sample.png',
  before: 'before.png',
  after: 'after.png',
  diff: 'diff.png',
});

describe('ComparisonView', () => {
  // React 19 ignores defaultProps on function components, so the default has to be a parameter.
  test('starts in the slide mode when no mode is given', () => {
    render(<ComparisonView entity={entity} matching={null} />);

    expect(screen.getByText('Drag the image to compare')).toBeTruthy();
  });
});
