// Copies the bundled basemap, logos and product screenshots into public/ so the site has no external requests.
import { cpSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const pub = path.resolve(here, '../public');

const copies = [
  ['static/map-ui/public/basemap', 'basemap'],
  ['static/shared/logo-mark-dark.svg', 'brand/logo-mark-dark.svg'],
  ['static/shared/logo-dark.svg', 'brand/logo-dark.svg'],
  ['static/shared/favicon.svg', 'favicon.svg'],
  ['static/map-ui/screenshots/gamiq-after-overview-dark-1440.png', 'shots/overview-dark-1440.png'],
  ['static/map-ui/screenshots/gamiq-review-panel-after-dark.png', 'shots/panel-revisited-passed.png'],
  ['static/map-ui/screenshots/gamiq-review-panel-closed-dark.png', 'shots/panel-proven-fixed.png'],
];
for (const [from, to] of copies) {
  const src = path.resolve(repo, from);
  if (!existsSync(src)) { console.warn('missing', from); continue; }
  const dst = path.resolve(pub, to);
  rmSync(dst, { recursive: true, force: true });
  mkdirSync(path.dirname(dst), { recursive: true });
  cpSync(src, dst, { recursive: true });
}
console.log('assets copied');
