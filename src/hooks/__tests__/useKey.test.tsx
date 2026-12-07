// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import React, { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useKey } from '../useKey';

afterEach(() => {
  cleanup();
});

const press = (key: string, target: Element = document.body) => {
  act(() => {
    fireEvent.keyDown(target, { key, code: `Key${key.toUpperCase()}` });
  });
};

describe('useKey', () => {
  test('ignores window-level keys while a modal is open', () => {
    const callback = vi.fn();
    const Shortcut = ({ modal }: { modal: 'open' | 'closing' | null }) => {
      useKey(null, ['f'], callback);
      return modal == null ? null : (
        <div
          role="dialog"
          aria-modal="true"
          aria-hidden={modal === 'open' ? 'false' : 'true'}
        />
      );
    };

    const { rerender } = render(<Shortcut modal="open" />);
    press('f');
    expect(callback).not.toHaveBeenCalled();

    rerender(<Shortcut modal="closing" />);
    press('f');
    expect(callback).toHaveBeenCalledTimes(1);

    rerender(<Shortcut modal={null} />);
    press('f');
    expect(callback).toHaveBeenCalledTimes(2);
  });

  test('keeps a sequence typed halfway across a render', () => {
    const callback = vi.fn();
    let rerenderShortcut = () => {};
    const Shortcut = () => {
      const [, setCount] = useState(0);
      rerenderShortcut = () => setCount((c) => c + 1);
      useKey(null, ['g s'], callback);
      return null;
    };

    render(<Shortcut />);
    press('g');
    act(() => rerenderShortcut());
    press('s');

    expect(callback).toHaveBeenCalledTimes(1);
  });

  test('calls the other listeners of a key when one of them renders', () => {
    const order: string[] = [];
    let rerenderShortcut = () => {};
    const Shortcut = () => {
      const [, setCount] = useState(0);
      rerenderShortcut = () => setCount((c) => c + 1);
      useKey(null, ['s'], () => {
        order.push('s');
        flushSync(rerenderShortcut);
      });
      useKey(null, ['g s'], () => {
        order.push('g s');
      });
      return null;
    };

    render(<Shortcut />);
    press('g');
    press('s');

    expect(order).toEqual(['s', 'g s']);
  });

  test('ignores keys a focused control uses itself, and only those', () => {
    const callback = vi.fn();
    const Shortcut = () => {
      const ref = useRef<HTMLDivElement>(null);
      useKey(ref, ['Escape', 'ArrowRight', 'l'], (e) => callback(e.key));
      return (
        <div ref={ref}>
          <input data-testid="text" type="text" />
          <input data-testid="checkbox" type="checkbox" />
          <div data-testid="slider" role="slider" tabIndex={0} />
        </div>
      );
    };

    const { getByTestId } = render(<Shortcut />);
    const pressIn = (testId: string, key: string) =>
      act(() => {
        fireEvent.keyDown(getByTestId(testId), { key });
      });

    pressIn('text', 'l');
    pressIn('text', 'Escape');
    expect(callback).not.toHaveBeenCalled();

    pressIn('checkbox', 'ArrowRight');
    pressIn('checkbox', 'Escape');
    expect(callback.mock.calls).toEqual([['ArrowRight'], ['Escape']]);

    callback.mockClear();
    pressIn('slider', 'ArrowRight');
    pressIn('slider', 'l');
    pressIn('slider', 'Escape');
    expect(callback.mock.calls).toEqual([['l'], ['Escape']]);
  });

  test('listens on a target that mounts after the component', () => {
    const callback = vi.fn();
    const Shortcut = ({ mounted }: { mounted: boolean }) => {
      const ref = useRef<HTMLDivElement>(null);
      useKey(ref, ['Escape'], callback);
      return mounted ? <div ref={ref} data-testid="target" /> : null;
    };

    const { rerender, getByTestId } = render(<Shortcut mounted={false} />);
    rerender(<Shortcut mounted />);
    press('Escape', getByTestId('target'));

    expect(callback).toHaveBeenCalledTimes(1);
  });
});
