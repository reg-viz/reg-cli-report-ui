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

class FakeImage extends EventTarget {
  width = 2;
  height = 2;

  set src(value: string) {
    queueMicrotask(() =>
      this.dispatchEvent(
        new Event(value.includes('missing') ? 'error' : 'load'),
      ),
    );
  }
}

const fakeDocument = {
  createElement: () => ({
    getContext: () => ({
      drawImage: () => {},
      getImageData: (
        _x: number,
        _y: number,
        width: number,
        height: number,
      ) => ({
        width,
        height,
        data: { buffer: new ArrayBuffer(width * height * 4) },
      }),
    }),
  }),
};

const flush = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

const item = (raw: string) => ({
  raw,
  actualSrc: `actual/${raw}`,
  expectedSrc: `expected/${raw}`,
});

const startCalc = () => {
  const client = new WorkerClient();
  const results: number[] = [];
  client.subscribe(WorkerEventType.RESULT_CALC, (payload) => {
    results.push(payload.seq);
  });
  client.start({ enabled: true, workerUrl: './worker.js' });
  const worker = FakeWorker.instances[0];
  const sent = () =>
    worker.posted
      .filter(
        (m) => (m as { type: string }).type === WorkerEventType.REQUEST_CALC,
      )
      .map((m) => (m as { payload: { raw: string; seq: number } }).payload);
  const reply = (raw: string, seq: number) =>
    worker.dispatchEvent(
      Object.assign(new Event('message'), {
        data: {
          type: WorkerEventType.RESULT_CALC,
          payload: { raw, seq, result: {} },
        },
      }),
    );
  return { client, results, worker, sent, reply };
};

describe('WorkerClient calc', () => {
  beforeEach(() => {
    FakeWorker.instances = [];
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('Image', FakeImage);
    vi.stubGlobal('document', fakeDocument);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('sends one calculation at a time and only the newest waiting request', async () => {
    const { client, sent, reply } = startCalc();

    client.requestCalc(item('a.png'));
    client.requestCalc(item('b.png'));
    const seq = client.requestCalc(item('c.png'));
    await flush();
    expect(sent().map((p) => p.raw)).toEqual(['a.png']);

    reply('a.png', 1);
    await flush();
    expect(sent().map((p) => [p.raw, p.seq])).toEqual([
      ['a.png', 1],
      ['c.png', seq],
    ]);
  });

  test('drops the waiting request when a newer one is answered from the cache', async () => {
    const { client, sent, reply, results } = startCalc();

    client.requestCalc(item('a.png'));
    await flush();
    reply('a.png', 1);
    await flush();
    const seqB = client.requestCalc(item('b.png'));
    client.requestCalc(item('c.png'));
    const seq = client.requestCalc(item('a.png'));
    await flush(20);
    reply('b.png', seqB);
    await flush();

    expect(sent().map((p) => p.raw)).toEqual(['a.png', 'b.png']);
    expect(results).toContain(seq);
  });

  test('answers a waiting request for an item calculated meanwhile without sending it', async () => {
    const { client, sent, reply, results } = startCalc();

    client.requestCalc(item('a.png'));
    const seq = client.requestCalc(item('a.png'));
    await flush();
    reply('a.png', 1);
    await flush();

    expect(sent().map((p) => p.raw)).toEqual(['a.png']);
    expect(results).toEqual([1, seq]);
  });

  test('goes on when an image of the running request fails to load', async () => {
    const { client, sent } = startCalc();

    client.requestCalc(item('missing.png'));
    client.requestCalc(item('b.png'));
    await flush();

    expect(sent().map((p) => p.raw)).toEqual(['b.png']);
  });

  test('goes on when the worker fails during a calculation', async () => {
    const { client, sent, worker } = startCalc();

    client.requestCalc(item('a.png'));
    client.requestCalc(item('b.png'));
    await flush();
    worker.dispatchEvent(new Event('error'));
    await flush();

    expect(sent().map((p) => p.raw)).toEqual(['a.png', 'b.png']);
  });

  test('keeps waiting when the worker fails before the running request is sent', async () => {
    const { client, sent, worker } = startCalc();

    client.requestCalc(item('a.png'));
    client.requestCalc(item('b.png'));
    worker.dispatchEvent(new Event('error'));
    await flush();

    expect(sent().map((p) => p.raw)).toEqual(['a.png']);
  });

  test('does not send a request cancelled while it waited', async () => {
    const { client, sent, reply } = startCalc();

    client.requestCalc(item('a.png'));
    client.requestCalc(item('b.png'));
    client.cancelCalc();
    await flush();
    reply('a.png', 1);
    await flush();

    expect(sent().map((p) => p.raw)).toEqual(['a.png']);
  });
});
