import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync } from 'node:fs';
// sheet of real-size PNGs next to 8x nearest-neighbour enlargements
const T=process.argv[2];
const pngs=['favicon-16','favicon-32','app-icon-64','app-icon-128'];
let x=10,body='<rect width="900" height="330" fill="#fff"/><rect x="450" width="450" height="330" fill="#0B0D10"/>';
const b=(n)=>readFileSync('../icons/'+n+'.png').toString('base64');
for(const [i,n] of pngs.entries()){const px=+n.split('-').pop();
 body+=`<image x="${10+i*60}" y="10" width="${px}" height="${px}" href="data:image/png;base64,${b(n)}"/><image x="${460+i*60}" y="10" width="${px}" height="${px}" href="data:image/png;base64,${b(n)}"/>`;}
body+=`<image x="10" y="150" width="128" height="128" style="image-rendering:pixelated" href="data:image/png;base64,${b('favicon-16')}"/><image x="150" y="150" width="128" height="128" href="data:image/png;base64,${b('favicon-32')}"/>`;
writeFileSync(T+'/zoom.png', new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 330" width="900" height="330">${body}</svg>`,{fitTo:{mode:'width',value:900}}).render().asPng());
