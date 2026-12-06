// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { ChoiceGroup } from '../ChoiceGroup';

const options = ['diff', 'slide', 'twoUp', 'blend', 'toggle'].map((value) => ({
  value,
  label: value,
}));

const Controlled = () => {
  const [value, setValue] = useState('diff');

  return (
    <>
      <ChoiceGroup
        data-testid="group"
        value={value}
        options={options}
        onChange={(next) => setValue(next)}
      />
      <output>{value}</output>
    </>
  );
};

afterEach(() => {
  cleanup();
});

describe('ChoiceGroup', () => {
  // tinykeys 4 drops `repeat` events by default, which would stop a held key from switching.
  test('keeps switching while l or h is held down', () => {
    render(<Controlled />);

    const group = screen.getByTestId('group');
    const output = screen.getByRole('status');
    const press = (key: string, repeat: boolean) => {
      act(() => {
        fireEvent.keyDown(group, {
          key,
          code: `Key${key.toUpperCase()}`,
          repeat,
        });
      });
    };

    press('l', false);
    press('l', true);
    press('l', true);
    expect(output.textContent).toBe('blend');

    press('h', false);
    press('h', true);
    expect(output.textContent).toBe('slide');
  });
});
