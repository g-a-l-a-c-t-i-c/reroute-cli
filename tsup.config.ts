import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node20',
  platform: 'node',
  outDir: 'dist',
  clean: true,
  minify: false,
  sourcemap: false,
  splitting: false,
  shims: false,
  banner: {
    js: '#!/usr/bin/env node',
  },
  // Ensure the output file is named index.js (not index.mjs) so `bin` works
  outExtension: () => ({ js: '.js' }),
});
