import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const shared = path.resolve(here, '../shared');
const mapUi = path.resolve(here, '../map-ui');

// The panel shows the same map art and bundled basemap the project page ships.
const MIME = { '.svg': 'image/svg+xml', '.pbf': 'application/x-protobuf', '.json': 'application/json', '.pmtiles': 'application/octet-stream', '.png': 'image/png' };
function walk(dir, base = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), `${base}${e.name}/`) : [`${base}${e.name}`]));
}
function shareMaps() {
  const roots = { maps: path.resolve(mapUi, 'public/maps'), basemap: path.resolve(mapUi, 'public/basemap') };
  return {
    name: 'share-map-assets',
    configureServer(server) {
      for (const [prefix, dir] of Object.entries(roots)) {
        server.middlewares.use(`/${prefix}`, (req, res, next) => {
          const rel = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '');
          const f = path.join(dir, rel);
          if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return next();
          res.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream');
          fs.createReadStream(f).pipe(res);
        });
      }
    },
    generateBundle() {
      for (const [prefix, dir] of Object.entries(roots)) {
        for (const name of walk(dir)) {
          this.emitFile({ type: 'asset', fileName: `${prefix}/${name}`, source: fs.readFileSync(path.join(dir, name)) });
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), shareMaps()],
  resolve: {
    alias: {
      '@brand': shared,
      '@common': path.resolve(mapUi, 'src/common'),
      '@core': path.resolve(here, '../../src/core'),
      react: path.resolve(here, 'node_modules/react'),
      'lucide-react': path.resolve(here, 'node_modules/lucide-react'),
      'react-dom': path.resolve(here, 'node_modules/react-dom'),
    },
    dedupe: ['react', 'react-dom'],
  },
  server: { fs: { allow: [path.resolve(here, '../..')] } },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 600 },
});
