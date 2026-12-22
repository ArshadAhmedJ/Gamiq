import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const shared = path.resolve(here, '../shared');
const mapUi = path.resolve(here, '../map-ui');

export default defineConfig({
  base: './',
  plugins: [react(), {
    // The project page draws bundled level art only; the basemap extract in public/ is for other builds and is not shipped here.
    name: 'drop-unused-basemap',
    apply: 'build',
    closeBundle() { fs.rmSync(path.resolve(here, 'dist/basemap'), { recursive: true, force: true }); },
  }],
  resolve: {
    alias: {
      '@brand': shared,
      '@common': path.resolve(mapUi, 'src/common'),
      '@core': path.resolve(here, '../../src/core'),
      react: path.resolve(here, 'node_modules/react'),
      'react-dom': path.resolve(here, 'node_modules/react-dom'),
    },
    dedupe: ['react', 'react-dom'],
  },
  server: { fs: { allow: [path.resolve(here, '../..')] } },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 600 },
});
