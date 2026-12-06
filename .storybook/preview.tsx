import '../src/global.css';
import type { Preview } from '@storybook/react-vite';
import React from 'react';
import { HistoryContextProvider } from '../src/context/HistoryContext';

const preview: Preview = {
  decorators: [
    (Story) => (
      <HistoryContextProvider>
        <Story />
      </HistoryContextProvider>
    ),
  ],
};

export default preview;
