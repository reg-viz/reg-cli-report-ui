import React, { createContext } from 'react';
import type { History } from '../utils/history';
import { createBrowserHistory } from '../utils/history';

const history = createBrowserHistory();

export type HistoryContextValue = History;

export const HistoryContext = createContext<HistoryContextValue>(history);

export const HistoryContextProvider = ({
  children,
}: React.PropsWithChildren) => (
  <HistoryContext.Provider value={history}>{children}</HistoryContext.Provider>
);
