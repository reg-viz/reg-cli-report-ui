import { createStore } from 'jotai';
import { describe, expect, test, vi } from 'vitest';
import type { RegData } from '../../types/reg';
import type { EntityGroups } from '../../utils/filter';
import type { WorkerClient } from '../../worker-client';
import { initializeEntityState } from '../entity';

const data: RegData = {
  type: 'danger',
  actualDir: './actual',
  expectedDir: './expected',
  diffDir: './diff',
  hasNew: false,
  hadPassed: false,
  hasFailed: true,
  hasDeleted: false,
  newItems: [],
  passedItems: [],
  failedItems: [{ raw: 'a/one.png', encoded: 'a/one.png' }],
  deletedItems: [],
};

const diffOf = (extra: Partial<RegData>) => {
  const requestFilterInit = vi.fn<(groups: EntityGroups) => void>();
  const worker = {
    requestFilterInit,
    subscribe: vi.fn(),
  } as unknown as WorkerClient;

  initializeEntityState(createStore(), { ...data, ...extra }, worker);

  return requestFilterInit.mock.calls[0][0].failed[0].diff;
};

describe('initializeEntityState', () => {
  test.each([
    { extra: {}, diff: './diff/a/one.png' },
    // The field as reg-cli writes it.
    {
      extra: { diffImageExtention: 'webp' as const },
      diff: './diff/a/one.webp',
    },
    {
      extra: { diffImageExtension: 'webp' as const },
      diff: './diff/a/one.webp',
    },
  ])('diff image of $extra', ({ extra, diff }) => {
    expect(diffOf(extra)).toBe(diff);
  });
});
