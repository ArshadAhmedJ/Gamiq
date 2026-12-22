import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';
const [,, src, dst, w] = process.argv;
writeFileSync(dst, new Resvg(readFileSync(src), { fitTo: { mode: 'width', value: +w }, font: { loadSystemFonts: true } }).render().asPng());
