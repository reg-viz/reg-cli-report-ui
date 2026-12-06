import path from 'path';
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
  const value = (dev, fallback) => (mode === 'development' ? dev : fallback);

  return {
    define: {
      'process.env.NODE_ENV': JSON.stringify(
        value('development', 'production'),
      ),
    },
    build: {
      emptyOutDir: false,
      copyPublicDir: false,
      lib: {
        entry: path.resolve(__dirname, 'src/index.tsx'),
        name: 'report',
        formats: ['umd'],
        fileName: () => 'report.js',
      },
    },
    plugins: [
      react(),
      vanillaExtractPlugin({
        identifiers: mode === 'development' ? 'debug' : 'short',
      }),
    ],
  };
});
