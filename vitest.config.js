import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The same JSX transform as the app (automatic runtime), not tsconfig's classic one: React 19
  // still applies defaultProps of function components through createElement, so a test compiled
  // the classic way would pass where the app breaks.
  plugins: [react(), vanillaExtractPlugin()],
});
