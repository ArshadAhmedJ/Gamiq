import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';
const [,, src, out, w, bg] = process.argv;
const r = new Resvg(readFileSync(src,'utf8'), { fitTo:{mode:'width',value:+w}, background: bg||'#888888' });
writeFileSync(out, r.render().asPng());
