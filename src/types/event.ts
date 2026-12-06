import type { EntityGroups, FilterResult } from '../utils/filter';
import type { Matching } from './reg';

export enum WorkerEventType {
  // calculate
  INIT_CALC = 'init',
  REQUEST_CALC = 'req_calc',
  RESULT_CALC = 'res_calc',

  // filter
  INIT_FILTER = 'init_filter',
  REQUEST_FILTER = 'req_filter',
  RESULT_FILTER = 'res_filter',
}

export type WorkerEventDataPayloadMap = {
  [WorkerEventType.INIT_CALC]: void;

  [WorkerEventType.REQUEST_CALC]: {
    seq: number;
    raw: string;
    actualSrc: string;
    expectedSrc: string;
    img1: ImageData;
    img2: ImageData;
  };
  [WorkerEventType.RESULT_CALC]: {
    seq: number;
    raw: string;
    actualSrc: string;
    expectedSrc: string;
    img1: ImageData;
    img2: ImageData;
    result: Matching;
  };

  [WorkerEventType.INIT_FILTER]: EntityGroups;
  [WorkerEventType.REQUEST_FILTER]: {
    input: string;
  };
  [WorkerEventType.RESULT_FILTER]: FilterResult;
};

export type WorkerEventDataPayload<T extends WorkerEventType> =
  WorkerEventDataPayloadMap[T];

export type WorkerEventData<T extends WorkerEventType> =
  WorkerEventDataPayload<T> extends void
    ? {
        type: T;
      }
    : {
        type: T;
        payload: WorkerEventDataPayload<T>;
      };

export type WorkerEvent = {
  [P in keyof WorkerEventDataPayloadMap]: {
    type: string;
    data: WorkerEventData<P>;
  };
}[keyof WorkerEventDataPayloadMap];
