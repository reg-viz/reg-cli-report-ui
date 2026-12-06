// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { SwitchTransition } from '../SwitchTransition';

const timeout = { enter: 100, exit: 50 };

const Fixture = ({ mode, label }: { mode: string; label: string }) => (
  <SwitchTransition transitionKey={mode} classNames="fade" timeout={timeout}>
    {(className) => (
      <div data-testid="target" className={className}>
        {mode}:{label}
      </div>
    )}
  </SwitchTransition>
);

const target = () => screen.getByTestId('target');

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('SwitchTransition', () => {
  test('lets the old element leave with what it rendered, then lets a new one enter', () => {
    const { rerender } = render(<Fixture mode="a" label="1" />);
    expect(target().className).toBe('');

    // Props of the current key update in place.
    rerender(<Fixture mode="a" label="2" />);
    expect(target().textContent).toBe('a:2');

    rerender(<Fixture mode="b" label="3" />);
    expect(target().className).toBe('fade-exit fade-exit-active');
    expect(target().textContent).toBe('a:2');
    const leaving = target();

    act(() => vi.advanceTimersByTime(timeout.exit));
    expect(target()).not.toBe(leaving);
    expect(target().className).toBe('fade-enter fade-enter-active');
    expect(target().textContent).toBe('b:3');

    act(() => vi.advanceTimersByTime(timeout.enter));
    expect(target().className).toBe('fade-enter-done');
  });

  test('commits the entering element first without a class', () => {
    const committed: string[] = [];
    const Tracked = ({ mode }: { mode: string }) => (
      <SwitchTransition
        transitionKey={mode}
        classNames="fade"
        timeout={timeout}
      >
        {(className) => (
          <div
            ref={(el) => {
              if (el != null)
                committed.push(`${el.textContent}|${el.className}`);
            }}
            className={className}
          >
            {mode}
          </div>
        )}
      </SwitchTransition>
    );
    const { rerender } = render(<Tracked mode="a" />);

    rerender(<Tracked mode="b" />);
    act(() => vi.advanceTimersByTime(timeout.exit));
    expect(committed.find((entry) => entry.startsWith('b|'))).toBe('b|');
  });

  test('finishes leaving when the key changes back, then enters again', () => {
    const { rerender } = render(<Fixture mode="a" label="" />);

    rerender(<Fixture mode="b" label="" />);
    rerender(<Fixture mode="a" label="" />);
    expect(target().className).toBe('fade-exit fade-exit-active');

    act(() => vi.advanceTimersByTime(timeout.exit));
    expect(target().textContent).toBe('a:');
    expect(target().className).toBe('fade-enter fade-enter-active');
  });

  test('enters the latest key after keys change during the exit', () => {
    const { rerender } = render(<Fixture mode="a" label="" />);

    rerender(<Fixture mode="b" label="" />);
    rerender(<Fixture mode="c" label="" />);
    expect(target().textContent).toBe('a:');

    act(() => vi.advanceTimersByTime(timeout.exit));
    expect(target().textContent).toBe('c:');
    expect(target().className).toBe('fade-enter fade-enter-active');
  });
});
