import {continueRender, delayRender, staticFile} from 'remotion';

const handle = delayRender('load Geist fonts');
Promise.all([
  new FontFace('Geist', `url(${staticFile('fonts/Geist-Variable.woff2')})`, {weight: '100 900'}).load(),
  new FontFace('Geist Mono', `url(${staticFile('fonts/GeistMono-Variable.woff2')})`, {weight: '100 900'}).load(),
])
  .then((faces) => faces.forEach((f) => (document.fonts as unknown as {add(f: FontFace): void}).add(f)))
  .catch((e) => console.error('font load failed', e))
  .finally(() => continueRender(handle));
