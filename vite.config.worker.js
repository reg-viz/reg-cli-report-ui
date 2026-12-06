import path from 'path';
import { defineConfig } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';

export default defineConfig(({ mode }) => {
  const value = (dev, fallback) => (mode === 'development' ? dev : fallback);

  return {
    clearScreen: false,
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
      minify: false,
      outDir: value('public', 'dist'),
      // Rolldown omits the "use strict" Rollup put inside the wrapper, and its `strict: true`
      // emits it above the wrapper, where it is lost once reg-cli concatenates worker.js.
      rolldownOptions: {
        output: { intro: "'use strict';" },
      },
      lib: {
        entry: path.resolve(import.meta.dirname, 'src/worker-main.ts'),
        name: 'worker',
        formats: ['iife'],
        fileName: () => value('worker-dev.js', 'worker.js'),
      },
    },
    plugins: value(
      [
        viteStaticCopy({
          targets: [
            {
              src: path.join(
                import.meta.dirname,
                'node_modules',
                'x-img-diff-js',
                'build',
                'cv-wasm_browser.*',
              ),
              dest: '.',
              rename: { stripBase: true },
            },
          ],
        }),
      ],
      [],
    ),
  };
});
