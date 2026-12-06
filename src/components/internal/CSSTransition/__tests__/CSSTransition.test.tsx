// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Props } from '../CSSTransition';
import { CSSTransition } from '../CSSTransition';

const timeout = { enter: 100, exit: 50 };

const Fixture = (props: Omit<Props, 'children' | 'classNames' | 'timeout'>) => (
  <CSSTransition {...props} classNames="fade" timeout={timeout}>
    {(className) => (
      <div data-testid="target" className={className}>
        content
      </div>
    )}
  </CSSTransition>
);

const target = () => screen.queryByTestId('target');

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('CSSTransition', () => {
  test('applies the enter and exit classes in order, mounting and unmounting', () => {
    const { rerender } = render(
      <Fixture open={false} mountOnEnter unmountOnExit />,
    );
    expect(target()).toBeNull();

    rerender(<Fixture open mountOnEnter unmountOnExit />);
    expect(target()?.className).toBe('fade-enter fade-enter-active');

    act(() => vi.advanceTimersByTime(timeout.enter));
    expect(target()?.className).toBe('fade-enter-done');

    rerender(<Fixture open={false} mountOnEnter unmountOnExit />);
    expect(target()?.className).toBe('fade-exit fade-exit-active');

    act(() => vi.advanceTimersByTime(timeout.exit));
    expect(target()).toBeNull();
  });

  test('applies no class to an element rendered open, unless it appears', () => {
    const { unmount } = render(<Fixture open />);
    expect(target()?.className).toBe('');
    unmount();

    render(<Fixture open appear />);
    expect(target()?.className).toBe('fade-appear fade-appear-active');

    act(() => vi.advanceTimersByTime(timeout.enter));
    expect(target()?.className).toBe('fade-appear-done fade-enter-done');
  });

  test('commits an appearing element first without a class', () => {
    const committed: string[] = [];
    render(
      <CSSTransition open appear classNames="fade" timeout={timeout}>
        {(className) => (
          <div
            ref={(el) => {
              if (el != null) committed.push(el.className);
            }}
            className={className}
          />
        )}
      </CSSTransition>,
    );

    expect(committed[0]).toBe('');
  });

  test('keeps an element rendered closed without a class, then marks the exit as done', () => {
    const { rerender } = render(<Fixture open={false} />);
    expect(target()?.className).toBe('');

    rerender(<Fixture open />);
    act(() => vi.advanceTimersByTime(timeout.enter));
    rerender(<Fixture open={false} />);
    act(() => vi.advanceTimersByTime(timeout.exit));
    expect(target()?.className).toBe('fade-exit-done');
  });

  test('calls onEnter / onExit with the base class and onEntering / onExiting with the active class', () => {
    const seen: string[] = [];
    const record = (name: string) => () => {
      seen.push(`${name}: ${target()?.className}`);
    };
    const callbacks = {
      onEnter: record('onEnter'),
      onEntering: record('onEntering'),
      onEntered: record('onEntered'),
      onExit: record('onExit'),
      onExiting: record('onExiting'),
      onExited: record('onExited'),
    };

    const { rerender } = render(<Fixture open={false} {...callbacks} />);
    rerender(<Fixture open {...callbacks} />);
    act(() => vi.advanceTimersByTime(timeout.enter));
    rerender(<Fixture open={false} {...callbacks} />);
    act(() => vi.advanceTimersByTime(timeout.exit));

    expect(seen).toEqual([
      'onEnter: fade-enter',
      'onEntering: fade-enter fade-enter-active',
      'onEntered: fade-enter-done',
      'onExit: fade-exit',
      'onExiting: fade-exit fade-exit-active',
      'onExited: fade-exit-done',
    ]);
  });

  test('renders the element in the same render that opens it', () => {
    const seen: (HTMLElement | null)[] = [];
    const Parent = ({ open }: { open: boolean }) => {
      React.useEffect(() => {
        seen.push(target());
      }, [open]);
      return <Fixture open={open} mountOnEnter unmountOnExit />;
    };

    const { rerender } = render(<Parent open={false} />);
    rerender(<Parent open />);

    expect(seen[0]).toBeNull();
    expect(seen[1]).not.toBeNull();
  });
});
