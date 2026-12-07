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
import { Expandable } from '../Expandable';

afterEach(() => {
  cleanup();
});

describe('Expandable', () => {
  test('tells whether its list is open and which list it opens', () => {
    render(
      <ul>
        <Expandable label="PASSED">
          <li>sample.png</li>
        </Expandable>
      </ul>,
    );
    const button = screen.getByRole('button', { name: 'PASSED' });

    expect(button.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      fireEvent.click(button);
    });

    expect(button.getAttribute('aria-expanded')).toBe('true');
    const list = document.getElementById(button.getAttribute('aria-controls')!);
    expect(list?.textContent).toBe('sample.png');
  });

  test('follows a controlled open state', () => {
    const Controlled = () => {
      const [open, setOpen] = useState(true);
      return (
        <ul>
          <Expandable label="nest" open={open} onChange={setOpen}>
            <li>sample.png</li>
          </Expandable>
        </ul>
      );
    };
    render(<Controlled />);
    const button = screen.getByRole('button', { name: 'nest' });

    expect(button.getAttribute('aria-expanded')).toBe('true');

    act(() => {
      fireEvent.click(button);
    });

    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
});
