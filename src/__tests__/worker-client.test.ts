import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createRegEntity } from '../mocks';
import { WorkerEventType } from '../types/event';
import type { FilterResult } from '../utils/filter';
import { emptyGroups } from '../utils/filter';
import { WorkerClient } from '../worker-client';

class FakeWorker extends EventTarget {
  static instances: FakeWorker[] = [];
  posted: unknown[] = [];

  constructor() {
    super();
    FakeWorker.instances.push(this);
  }

  postMessage(message: unknown) {
    this.posted.push(message);
  }
}

const groups = {
  ...emptyGroups(),
  passed: [createRegEntity({ id: 'a', name: 'pages/light.png' })],
};

const config = { enabled: false, workerUrl: './worker.js' };

const start = () => {
  const client = new WorkerClient();
  const results: FilterResult[] = [];
  client.subscribe(WorkerEventType.RESULT_FILTER, (payload) => {
    results.push(payload);
  });
  client.start(config);
  client.requestFilterInit(groups);
  return { client, results };
};

describe('WorkerClient filter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeWorker.instances = [];
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test('sends the query to a working worker', () => {
    vi.stubGlobal('Worker', FakeWorker);
    const { client, results } = start();

    client.requestFilter({ input: 'light' });
    vi.advanceTimersByTime(200);

    expect(FakeWorker.instances[0].posted).toContainEqual({
      type: WorkerEventType.REQUEST_FILTER,
      payload: { input: 'light' },
    });
    expect(results).toEqual([]);
  });

  test('does not send a query cancelled before the debounce fires', () => {
    vi.stubGlobal('Worker', FakeWorker);
    const { client } = start();

    client.requestFilter({ input: 'l' });
    client.cancelFilter();
    vi.advanceTimersByTime(200);

    expect(
      FakeWorker.instances[0].posted.filter(
        (m) => (m as { type: string }).type === WorkerEventType.REQUEST_FILTER,
      ),
    ).toEqual([]);
  });

  test('does not answer a cancelled query when the worker fails later', () => {
    vi.stubGlobal('Worker', FakeWorker);
    const { client, results } = start();

    client.requestFilter({ input: 'light' });
    vi.advanceTimersByTime(200);
    client.cancelFilter();
    FakeWorker.instances[0].dispatchEvent(new Event('error'));

    expect(results).toEqual([]);
  });

  test('filters on the main thread when the worker cannot be constructed', () => {
    vi.stubGlobal(
      'Worker',
      vi.fn(() => {
        throw new DOMException('file:', 'SecurityError');
      }),
    );
    const { client, results } = start();

    client.requestFilter({ input: 'light' });
    vi.advanceTimersByTime(200);

    expect(results.map((r) => r.matches.passed.map((e) => e.id))).toEqual([
      ['a'],
    ]);
  });

  test('answers the pending query when the worker script fails to load', () => {
    vi.stubGlobal('Worker', FakeWorker);
    const { client, results } = start();

    client.requestFilter({ input: 'light' });
    vi.advanceTimersByTime(200);
    expect(results).toEqual([]);

    FakeWorker.instances[0].dispatchEvent(new Event('error'));
    expect(results.map((r) => r.input)).toEqual(['light']);

    client.requestFilter({ input: 'pages' });
    vi.advanceTimersByTime(200);
    expect(results.map((r) => r.input)).toEqual(['light', 'pages']);
  });
});
