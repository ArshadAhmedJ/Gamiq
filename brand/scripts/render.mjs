import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';
const [,, src, dst, w, bg] = process.argv;
const r = new Resvg(readFileSync(src), { fitTo: { mode: 'width', value: +w }, background: bg || undefined });
writeFileSync(dst, r.render().asPng());
