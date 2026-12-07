import debounce from 'debounce';
import mitt from 'mitt';
import type {
  WorkerEvent,
  WorkerEventDataPayload,
  WorkerEventDataPayloadMap,
} from './types/event';
import { WorkerEventType } from './types/event';
import type { XIMGDiffConfig } from './types/reg';
import type { EntityGroups } from './utils/filter';
import { createEntityFilter } from './utils/filter';

const fromCanvas = (img: HTMLImageElement): ImageData => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (ctx == null) {
    throw new Error('An unexpected error has occurred');
  }

  canvas.width = img.width;
  canvas.height = img.height;
  ctx.drawImage(img, 0, 0);

  return ctx.getImageData(0, 0, canvas.width, canvas.height);
};

// Rejects when the image cannot be read, so a missing file frees the calculation slot.
const loadImage = (src: string): Promise<ImageData> =>
  new Promise((resolve, reject) => {
    const img = new Image();

    img.addEventListener(
      'load',
      () => {
        try {
          resolve(fromCanvas(img));
        } catch (reason) {
          reject(reason);
        }
      },
      false,
    );
    img.addEventListener('error', reject, false);

    img.src = src;
  });

type CalcRequest = Pick<
  WorkerEventDataPayload<WorkerEventType.REQUEST_CALC>,
  'raw' | 'actualSrc' | 'expectedSrc' | 'seq'
>;

export class WorkerClient {
  private _cache: {
    [key: string]: WorkerEventDataPayload<WorkerEventType.RESULT_CALC>;
  } = {};
  private _ximgdiffEnabled = false;
  private _seq = 0;
  // The worker runs one calculation at a time and cannot drop a message it has received, so only
  // one request is sent at a time and only the newest one waits, without its images.
  private _calcState: 'idle' | 'loading' | 'sent' = 'idle';
  private _calcWaiting: CalcRequest | null = null;
  private _emitter = mitt<WorkerEventDataPayloadMap>();
  private _worker: Worker | null = null;
  private _workerFailed = false;
  private _filterGroups: EntityGroups | null = null;
  private _localFilter: ReturnType<typeof createEntityFilter> | null = null;
  private _lastFilterInput: string | null = null;

  public start(config: XIMGDiffConfig) {
    if (!config.workerUrl) {
      return;
    }

    this._ximgdiffEnabled = config.enabled;
    try {
      this._worker = new Worker(config.workerUrl, {});
    } catch (reason) {
      // NOP: ignore error if failed to instantiate worker.
      // ref: https://github.com/reg-viz/reg-cli/issues/506
    }

    // A worker whose script fails to load (reg-cli writes worker.js only with `-X client`) is still
    // constructed; the failure arrives later as an error event and earlier messages are lost.
    // A runtime error in a loaded worker also lands here and moves filtering to the main thread,
    // which gives the same results, only slower on large reports.
    this._worker?.addEventListener('error', () => {
      this._workerFailed = true;
      if (this._lastFilterInput != null) {
        this._filterLocally(this._lastFilterInput);
      }
      // The sent calculation may have thrown, and then its result never comes. One still loading
      // its images has not reached the worker, so this error is not about it.
      if (this._calcState === 'sent') {
        this._finishCalc();
      }
    });

    this._worker?.addEventListener('message', ({ data }: WorkerEvent) => {
      switch (data.type) {
        case WorkerEventType.RESULT_CALC:
          this._cache[data.payload.raw] = data.payload;
          this._emitter.emit(WorkerEventType.RESULT_CALC, data.payload);
          this._finishCalc();
          break;

        case WorkerEventType.RESULT_FILTER:
          this._emitter.emit(WorkerEventType.RESULT_FILTER, data.payload);
          break;
      }
    });
  }

  /** Whether x-img-diff can draw markers in this report; `requestCalc` does nothing otherwise. */
  public get ximgdiffEnabled() {
    return this._ximgdiffEnabled && this._worker != null;
  }

  public requestCalc(
    payload: Pick<
      WorkerEventDataPayload<WorkerEventType.REQUEST_CALC>,
      'raw' | 'actualSrc' | 'expectedSrc'
    >,
  ) {
    if (!this.ximgdiffEnabled) {
      return 0;
    }

    const seq = ++this._seq;
    // A newer request replaces the waiting one, whose result nobody reads any more.
    this._calcWaiting = null;

    if (this._cache[payload.raw]) {
      setTimeout(
        () =>
          this._emitter.emit(WorkerEventType.RESULT_CALC, {
            ...this._cache[payload.raw],
            seq,
          }),
        10,
      );
      return seq;
    }

    this._calcWaiting = { ...payload, seq };
    this._sendCalc();

    return seq;
  }

  private _sendCalc() {
    const request = this._calcWaiting;
    if (this._calcState !== 'idle' || request == null || this._worker == null) {
      return;
    }

    this._calcWaiting = null;

    // The same item may have been calculated while this request waited.
    const cached = this._cache[request.raw];
    if (cached) {
      this._emitter.emit(WorkerEventType.RESULT_CALC, {
        ...cached,
        seq: request.seq,
      });
      return;
    }

    const worker = this._worker;
    this._calcState = 'loading';

    Promise.all([loadImage(request.actualSrc), loadImage(request.expectedSrc)])
      .then(([img1, img2]) => {
        worker.postMessage(
          {
            type: WorkerEventType.REQUEST_CALC,
            payload: { img1, img2, ...request },
          },
          [img1.data.buffer, img2.data.buffer],
        );
        this._calcState = 'sent';
      })
      .catch(() => this._finishCalc());
  }

  private _finishCalc() {
    this._calcState = 'idle';
    this._sendCalc();
  }

  /** Drops the request still waiting, when nobody shows its markers any more. */
  public cancelCalc() {
    this._calcWaiting = null;
  }

  public requestFilterInit(
    payload: WorkerEventDataPayload<WorkerEventType.INIT_FILTER>,
  ) {
    this._filterGroups = payload;
    this._localFilter = null;

    this._worker?.postMessage({
      type: WorkerEventType.INIT_FILTER,
      payload,
    });
  }

  public requestFilter = debounce(
    (payload: WorkerEventDataPayload<WorkerEventType.REQUEST_FILTER>) => {
      this._lastFilterInput = payload.input;

      if (this._worker == null || this._workerFailed) {
        this._filterLocally(payload.input);
        return;
      }

      this._worker.postMessage({
        type: WorkerEventType.REQUEST_FILTER,
        payload,
      });
    },
    200,
  );

  /** Drops the query still waiting for the debounce, so a box cleared meanwhile is not searched. */
  public cancelFilter() {
    this.requestFilter.clear();
    this._lastFilterInput = null;
  }

  private _filterLocally(input: string) {
    if (this._filterGroups == null) {
      return;
    }

    this._localFilter ??= createEntityFilter(this._filterGroups);
    this._emitter.emit(WorkerEventType.RESULT_FILTER, this._localFilter(input));
  }

  public subscribe<T extends WorkerEventType>(
    type: T,
    listener: (payload: WorkerEventDataPayload<T>) => void,
  ) {
    this._emitter.on(type, listener);
  }

  public unsubscribe<T extends WorkerEventType>(
    type: T,
    listener: (payload: WorkerEventDataPayload<T>) => void,
  ) {
    this._emitter.off(type, listener);
  }
}
