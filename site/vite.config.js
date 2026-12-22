import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..');

export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@core': path.resolve(repo, 'src/core'),
      '@map': path.resolve(repo, 'static/map-ui/src/map'),
      '@brand': path.resolve(repo, 'static/shared'),
      react: path.resolve(here, 'node_modules/react'),
      'react-dom': path.resolve(here, 'node_modules/react-dom'),
      'maplibre-gl': path.resolve(here, 'node_modules/maplibre-gl'),
      'lucide-react': path.resolve(here, 'node_modules/lucide-react'),
    },
    dedupe: ['react', 'react-dom', 'maplibre-gl', 'lucide-react'],
  },
  optimizeDeps: { exclude: ['maplibre-gl'], include: ['gsap', 'gsap/ScrollTrigger', 'lenis', 'lucide-react'] },
  server: { port: 5403, strictPort: true, fs: { allow: [repo] } },
  preview: { port: 5403, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
});
