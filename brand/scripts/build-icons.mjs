// Rasterises the icon set from the approved SVG masters into brand/icons/.
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const rd = (p) => readFileSync(resolve(root, p), 'utf8');
mkdirSync(resolve(root, 'brand/icons'), { recursive: true });
const png = (svg, w) => new Resvg(svg, { fitTo: { mode: 'width', value: w } }).render().asPng();
const fav = rd('brand/logo/gamiq-favicon.svg'), app = rd('brand/logo/gamiq-app-icon.svg');
for (const s of [16, 32]) writeFileSync(resolve(root, `brand/icons/favicon-${s}.png`), png(fav, s));
for (const s of [128, 192, 512]) writeFileSync(resolve(root, `brand/icons/app-icon-${s}.png`), png(app, s));
writeFileSync(resolve(root, 'brand/icons/app-icon-64.png'), png(app, 64));
console.log('icons done');
