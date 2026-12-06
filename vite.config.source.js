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
      // Vite 5's default ('modules'); Vite 8 defaults to Safari 16.4 / Chrome 111 and would
      // drop browsers that reports embedded by reg-cli have supported.
      target: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'],
      emptyOutDir: false,
      copyPublicDir: false,
      // Rolldown omits the "use strict" Rollup put inside the UMD wrapper; `strict: true` would
      // emit it above the wrapper instead, unlike the bundle reg-cli has always inlined.
      rolldownOptions: {
        output: { intro: "'use strict';" },
      },
      lib: {
        entry: path.resolve(import.meta.dirname, 'src/index.tsx'),
        name: 'report',
        formats: ['umd'],
        fileName: () => 'report.js',
        cssFileName: 'style',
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
