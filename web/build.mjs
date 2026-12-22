// Puts the pages in one frame and writes the site to dist/: node build.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const here = import.meta.dirname, read = (f) => readFileSync(`${here}/${f}`, 'utf8');
const SITE = 'https://gamiq.falconosis.com', REPO = 'https://github.com/ArshadAhmedJ/Gamiq';

// Each page starts with <!-- title | description -->
const load = (file) => { const [, title, about, body] = read(file).match(/^<!-- (.+?) \| (.+?) -->\n([^]*)$/); return { title, about, body }; };

// Frame times for the hero: one bar per frame, the slow ones in red. A fixed sequence, so every build draws the same picture.
const spikes = { 11: 74, 12: 96, 13: 61, 30: 52, 31: 68, 47: 88, 48: 57 };
const bars = Array.from({ length: 60 }, (_, i) => { const h = spikes[i] ?? 14 + ((i * 37) % 11); return `<rect x="${i * 5}" y="${100 - h}" width="3" height="${h}" class="${spikes[i] ? 'slow' : 'ok'}"/>`; }).join('');
const parts = { BARS: `<svg class="bars" viewBox="0 0 298 100" role="img" aria-label="Frame times, with a few slow frames in red">${bars}<path d="M0 70H298" class="budget"/></svg>` };

const docs = readdirSync(`${here}/pages/docs`).sort().map((f) => { const slug = f.replace(/^\d+-|\.html$/g, ''); return { ...load(`pages/docs/${f}`), path: slug === 'index' ? '/docs' : `/docs/${slug}` }; });
const index = (now) => `<ol>${docs.map((d) => `<li><a href="${d.path}"${d === now ? ' aria-current="page"' : ''}>${d.title}</a></li>`).join('')}</ol>`;

const page = ({ title, about, body, path }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${path === '/' ? `Gamiq: ${title}` : `${title} | Gamiq`}</title>
<meta name="description" content="${about}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:image" content="${SITE}/share.jpg">
<meta property="og:url" content="${SITE}${path}">
<link rel="canonical" href="${SITE}${path}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B0D10">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
<script type="module" src="/main.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
<header class="top"><a href="/" aria-label="Gamiq home"><img src="/symbol.svg" alt="" width="40" height="40"></a></header>
<button class="menu-button" popovertarget="menu"><i></i>Menu</button>
<nav id="menu" popover aria-label="Main">
  <button popovertarget="menu" popovertargetaction="hide">Close</button>
  <div><a href="/">Home</a><a href="/docs">Docs</a><a href="${REPO}">GitHub</a><a href="/install">Install</a></div>
</nav>
<main id="main">
${body.replace(/\{\{(\w+)\}\}/g, (_, k) => parts[k])}</main>
<footer>
  <div class="box">
    <div class="row">
      <img src="/symbol.svg" alt="" width="40" height="40">
      <nav aria-label="More"><a href="/">Home</a><a href="/docs">Docs</a><a href="/docs/privacy">Privacy</a><a href="${REPO}">GitHub</a><a href="${REPO}/issues">Support</a><a href="/install">Install</a></nav>
    </div>
    <p>Every frame tells a story.</p>
    <img class="wordmark" src="/logo-white.svg" alt="Gamiq" width="288" height="96">
  </div>
  <p class="small">Made for Atlassian Codegeist 2026. Gamiq is an independent app, not made by Atlassian. The playtests shown are sample data.</p>
</footer>
</body>
</html>
`;

const pages = [
  { ...load('pages/home.html'), path: '/' },
  ...docs.map((d, i) => ({ ...d, body: `<div class="book">
<article>
<h1>${d.title}</h1>
<details class="index-small"><summary>All pages</summary>${index(d)}</details>
${d.body}<nav class="turn" aria-label="Next and previous">${docs[i - 1] ? `<a href="${docs[i - 1].path}"><span>Previous</span>${docs[i - 1].title}</a>` : '<i></i>'}${docs[i + 1] ? `<a href="${docs[i + 1].path}"><span>Next</span>${docs[i + 1].title}</a>` : '<i></i>'}</nav>
</article>
<aside><p class="now">${d.title}</p><nav aria-label="Docs"><h2>Docs</h2>${index(d)}</nav></aside>
</div>
` })),
];

// Every link and image of our own must lead somewhere.
const ids = new Map(pages.map((p) => [p.path, new Set([...page(p).matchAll(/ id="([^"]+)"/g)].map((m) => m[1]))]));
for (const p of pages) for (const [, to] of page(p).matchAll(/(?:href|src)="([/#][^"]*)"/g)) {
  const [path, id] = to.split('#'), at = path || p.path;
  if (at === '/install') continue;
  if (/\.\w+$/.test(at) ? !existsSync(`${here}/public${at}`) : !ids.has(at) || (id && !ids.get(at).has(id))) throw new Error(`${p.path} links to ${to}, which does not exist`);
}

rmSync(`${here}/dist`, { recursive: true, force: true });
cpSync(`${here}/public`, `${here}/dist`, { recursive: true });
mkdirSync(`${here}/dist/docs`);
for (const p of pages) writeFileSync(`${here}/dist${p.path === '/' ? '/index' : p.path === '/docs' ? '/docs/index' : p.path}.html`, page(p));
console.log(`${pages.length} pages`);
