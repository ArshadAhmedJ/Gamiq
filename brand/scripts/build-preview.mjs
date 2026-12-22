// Generates brand/preview.html: every brand asset and token on one page, light/dark toggle. Serve the repo root and open /brand/preview.html.
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { theme, BRAND } from './tokens.mjs';
import { rows } from './contrast.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const L = '../brand/logo/';
const textRows = (th) => rows.filter((r) => r.th === th && r.group === 'text');
const worst = (th) => Math.min(...textRows(th).map((r) => r.r)).toFixed(2);
const sw = (name, v, role) => `<div class="sw"><i style="background:${v}"></i><b>${name}</b><code>${v}</code><span>${role}</span></div>`;
const vsw = (name, role) => `<div class="sw"><i style="background:var(--hm-${name})"></i><b>--hm-${name}</b><span>${role}</span></div>`;
const light = theme('light'), dark = theme('dark');
const pick = ['text on surface', 'text-muted on surface', 'text-subtle on surface', 'accent-text on surface', 'success-text on surface', 'critical-text on surface', 'warning-text on surface', 'info-text on surface', 'text-on-accent on accent'];
const table = (th) => pick.map((n) => rows.find((r) => r.th === th && r.name === n)).map((r) => `<tr><td>${r.name}</td><td><code>${r.fg}</code> on <code>${r.bg}</code></td><td class="n">${r.r.toFixed(2)}:1</td><td><span class="ok">AA</span></td></tr>`).join('');
const lock = (f, cls = '', w = 360) => `<img src="${L}${f}" width="${w}" class="${cls}" alt="">`;
const state = (k, label, line) => `<div class="st" style="--c:var(--hm-${k});--t:var(--hm-${k}-text);--b:var(--hm-${k}-bg)"><i></i><div><b>${label}</b><span class="num">${line}</span></div></div>`;

const html = `<!DOCTYPE html>
<html lang="en" data-color-mode="light"><head><meta charset="utf-8"><title>Gamiq brand preview</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" type="image/svg+xml" href="${L}gamiq-favicon.svg">
<link rel="stylesheet" href="../static/shared/brand.css">
<style>
*{box-sizing:border-box}
body{margin:0;background:var(--hm-bg);color:var(--hm-text);font:var(--hm-weight-regular) var(--hm-text-md)/1.55 var(--hm-font-sans);-webkit-font-smoothing:antialiased}
header{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:var(--hm-space-4);padding:10px 32px;background:var(--hm-surface);border-bottom:1px solid var(--hm-border)}
header img{height:28px;display:block}.sp{flex:1}
.l-dark{display:none}html[data-color-mode=dark] .l-dark{display:block}html[data-color-mode=dark] .l-light{display:none}
button{font:var(--hm-weight-medium) var(--hm-text-sm) var(--hm-font-sans);border:1px solid var(--hm-border-strong);background:var(--hm-surface-raised);color:var(--hm-text);border-radius:var(--hm-radius-md);padding:6px 12px;cursor:pointer}
button:hover{border-color:var(--hm-accent-text)}button:focus-visible{outline:2px solid var(--hm-focus-ring);outline-offset:2px}
main{max-width:1160px;margin:0 auto;padding:40px 32px 96px}
h1{font-size:var(--hm-text-2xl);font-weight:var(--hm-weight-semibold);letter-spacing:-.02em;margin:0 0 6px}
.lead{color:var(--hm-text-muted);max-width:62ch;margin:0}
h2{font-size:var(--hm-text-xs);font-weight:var(--hm-weight-semibold);letter-spacing:.08em;text-transform:uppercase;color:var(--hm-text-subtle);margin:56px 0 16px;display:flex;align-items:center;gap:12px}
h2::after{content:"";flex:1;height:1px;background:var(--hm-border)}
.grid{display:grid;gap:16px}.g2{grid-template-columns:repeat(2,1fr)}.g3{grid-template-columns:repeat(3,1fr)}
.pn{border:1px solid var(--hm-border);border-radius:var(--hm-radius-lg);padding:28px;background:var(--hm-surface);display:flex;flex-direction:column;gap:14px;align-items:flex-start;justify-content:center;min-height:120px}
.pn.dk{background:#0B0D10;border-color:#2A313A}.pn.lt{background:#F4F5F6;border-color:#D2D7DC}
.cap{font-size:var(--hm-text-xs);color:var(--hm-text-subtle);font-family:var(--hm-font-mono)}.pn.dk .cap{color:#969DA7}.pn.lt .cap{color:#566070}
.sizes{display:flex;gap:28px;align-items:flex-end;flex-wrap:wrap}.sizes figure{margin:0;display:flex;flex-direction:column;gap:8px;align-items:flex-start}
.sws{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:12px}
.sw{display:grid;gap:2px;border:1px solid var(--hm-border);border-radius:var(--hm-radius-md);padding:10px;background:var(--hm-surface-raised)}
.sw i{height:44px;border-radius:var(--hm-radius-sm);border:1px solid rgba(128,128,128,.25);margin-bottom:6px}.sw b{font-size:var(--hm-text-sm);font-weight:var(--hm-weight-medium)}
.sw code{font:var(--hm-text-xs) var(--hm-font-mono);color:var(--hm-text-muted)}.sw span{font-size:var(--hm-text-xs);color:var(--hm-text-subtle)}
.states{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.st{display:flex;gap:12px;align-items:flex-start;padding:14px;border-radius:var(--hm-radius-md);background:var(--b);border:1px solid color-mix(in srgb,var(--c) 40%,transparent)}
.st i{width:10px;height:10px;border-radius:50%;background:var(--c);margin-top:6px;flex:none}.st b{display:block;color:var(--t);font-weight:var(--hm-weight-semibold);font-size:var(--hm-text-sm)}.st span{color:var(--hm-text-muted);font-size:var(--hm-text-xs)}
.num{font-family:var(--hm-font-mono);font-variant-numeric:tabular-nums;font-weight:var(--hm-weight-medium)}
.sev{display:flex;border-radius:var(--hm-radius-md);overflow:hidden;border:1px solid var(--hm-border)}.sev div{flex:1;padding:14px 10px;font:var(--hm-weight-semibold) var(--hm-text-sm) var(--hm-font-mono);text-align:center}
.map{position:relative;border-radius:var(--hm-radius-lg);overflow:hidden;border:1px solid var(--hm-border)}.map img{display:block;width:100%}.ov{position:absolute;inset:0;width:100%;height:100%}.ov circle{fill-opacity:var(--hm-heat-alpha);stroke-width:5}
.btn{display:inline-flex;gap:8px;align-items:center;padding:8px 14px;border-radius:var(--hm-radius-md);font-weight:var(--hm-weight-medium);font-size:var(--hm-text-sm);border:1px solid transparent}
.btn.p{background:var(--hm-accent);color:var(--hm-text-on-accent)}.btn.p:hover{background:var(--hm-accent-hover)}.btn.s{background:var(--hm-surface-raised);border-color:var(--hm-border-strong);color:var(--hm-text)}.btn.t{color:var(--hm-accent-text)}
table{width:100%;border-collapse:collapse;font-size:var(--hm-text-sm)}th{text-align:left;font-size:var(--hm-text-xs);color:var(--hm-text-subtle);font-weight:var(--hm-weight-medium);text-transform:uppercase;letter-spacing:.06em}
td,th{padding:8px 10px;border-bottom:1px solid var(--hm-border)}td.n{font-family:var(--hm-font-mono);font-variant-numeric:tabular-nums;text-align:right}code{font:var(--hm-text-xs) var(--hm-font-mono)}
.ok{font:var(--hm-weight-semibold) var(--hm-text-xs) var(--hm-font-sans);color:var(--hm-success-text);background:var(--hm-success-bg);padding:2px 8px;border-radius:var(--hm-radius-pill)}
.type{display:grid;grid-template-columns:110px 1fr;gap:6px 20px;align-items:baseline}.type code{color:var(--hm-text-subtle)}
.tb{background:var(--hm-surface);border:1px solid var(--hm-border);border-radius:var(--hm-radius-lg);padding:8px 16px}
.px{image-rendering:pixelated}
@media(max-width:860px){.g2,.g3,.states{grid-template-columns:1fr}}
</style></head><body>
<header><img class="l-light" src="${L}gamiq-logo-primary-light.svg" alt="Gamiq"><img class="l-dark" src="${L}gamiq-logo-primary.svg" alt="Gamiq"><span class="sp"></span><span class="cap">brand preview</span><button id="t" type="button" aria-label="Toggle colour theme">Toggle theme</button></header>
<main>
<h1>Every frame tells a story.</h1>
<p class="lead">Find every hitch. Prove every fix. Identity, tokens and states for Gamiq. Source of truth: the brand guidelines; values here are generated from <code>brand/scripts/tokens.mjs</code>.</p>

<h2>Logo lockups</h2>
<div class="grid g2">
  <div class="pn lt">${lock('gamiq-logo-primary-light.svg')}<span class="cap">primary, light surfaces</span></div>
  <div class="pn dk">${lock('gamiq-logo-primary.svg')}<span class="cap">primary, dark surfaces</span></div>
  <div class="pn lt">${lock('gamiq-logo-black.svg', '', 260)}<span class="cap">one colour, black</span></div>
  <div class="pn dk">${lock('gamiq-logo-white.svg', '', 260)}<span class="cap">one colour, white</span></div>
  <div class="pn lt"><div class="sizes">${lock('gamiq-logo-mono.svg', '', 200)}${lock('gamiq-symbol-mono.svg', '', 56)}</div><span class="cap">one colour: mono dark</span></div>
  <div class="pn dk"><div class="sizes">${lock('gamiq-wordmark.svg', '', 200)}${lock('gamiq-symbol-white.svg', '', 56)}</div><span class="cap">one colour: mono white</span></div>
</div>

<h2>Symbol and small sizes (actual pixels)</h2>
<div class="grid g2">
  <div class="pn lt"><div class="sizes">
    <figure>${lock('gamiq-symbol-light.svg', '', 120)}<span class="cap">symbol 120</span></figure>
    <figure>${lock('gamiq-symbol-light.svg', '', 64)}<span class="cap">64</span></figure>
    <figure>${lock('gamiq-symbol-light.svg', '', 48)}<span class="cap">48</span></figure>
    <figure>${lock('gamiq-symbol-light.svg', '', 32)}<span class="cap">32 min</span></figure>
  </div><div class="sizes">
    <figure>${lock('gamiq-symbol-small.svg', '', 48)}<span class="cap">small 48 (16 to 32 px)</span></figure>
    <figure>${lock('gamiq-symbol-small.svg', '', 32)}<span class="cap">32</span></figure>
    <figure>${lock('gamiq-symbol-small.svg', '', 24)}<span class="cap">24</span></figure>
    <figure>${lock('gamiq-symbol-small.svg', '', 16)}<span class="cap">16</span></figure>
  </div></div>
  <div class="pn dk"><div class="sizes">
    <figure>${lock('gamiq-symbol.svg', '', 120)}<span class="cap">symbol 120</span></figure>
    <figure>${lock('gamiq-symbol.svg', '', 64)}<span class="cap">64</span></figure>
    <figure>${lock('gamiq-symbol.svg', '', 48)}<span class="cap">48</span></figure>
    <figure>${lock('gamiq-symbol.svg', '', 32)}<span class="cap">32 min</span></figure>
  </div><div class="sizes">
    <figure>${lock('gamiq-symbol-small-white.svg', '', 48)}<span class="cap">small 48 (16 to 32 px)</span></figure>
    <figure>${lock('gamiq-symbol-small-white.svg', '', 32)}<span class="cap">32</span></figure>
    <figure>${lock('gamiq-symbol-small-white.svg', '', 24)}<span class="cap">24</span></figure>
    <figure>${lock('gamiq-symbol-small-white.svg', '', 16)}<span class="cap">16</span></figure>
  </div></div>
</div>

<h2>Exported PNG icons (real size, then 6x enlargement)</h2>
<div class="grid g2">
  <div class="pn lt"><div class="sizes">
    <figure><img src="icons/favicon-16.png" width="16" height="16" alt=""><span class="cap">16</span></figure>
    <figure><img src="icons/favicon-32.png" width="32" height="32" alt=""><span class="cap">32</span></figure>
    <figure><img src="icons/app-icon-128.png" width="128" height="128" alt=""><span class="cap">128</span></figure>
    <figure><img src="icons/app-icon-192.png" width="192" height="192" alt=""><span class="cap">192</span></figure>
  </div></div>
  <div class="pn dk"><div class="sizes">
    <figure><img class="px" src="icons/favicon-16.png" width="96" height="96" alt=""><span class="cap">16 at 6x</span></figure>
    <figure><img class="px" src="icons/favicon-32.png" width="192" height="192" alt=""><span class="cap">32 at 6x</span></figure>
  </div></div>
</div>

<h2>Brand colours</h2>
<div class="sws">
${sw('Absolute Black', BRAND.black, 'brand background, light accent')}${sw('Deep Charcoal', BRAND.charcoal, 'dark background')}${sw('Graphite', BRAND.graphite, 'dark surface')}${sw('Elevated Graphite', BRAND.elevated, 'dark raised')}
${sw('Off White', BRAND.off, 'light text and surface')}${sw('Cool Grey', BRAND.grey, 'secondary text, dark')}${sw('Border Grey', BRAND.border, 'dark border')}
</div>

<h2>Themed tokens (switch theme in the header)</h2>
<div class="sws">
${vsw('bg', 'page')}${vsw('surface', 'panel')}${vsw('surface-raised', 'popover, card')}${vsw('surface-sunken', 'wells')}${vsw('border', 'dividers')}${vsw('border-strong', 'input edges, 3:1')}
${vsw('accent', 'fill')}${vsw('accent-hover', 'hover')}${vsw('accent-text', 'emphasis words, AA')}${vsw('accent-subtle', 'tint')}
</div>

<h2>Actions</h2>
<div class="pn" style="flex-direction:row;gap:12px;align-items:center;justify-content:flex-start"><span class="btn p">Verify fix</span><span class="btn s">Load next capture</span><span class="btn t">Open in Jira</span><span class="cap">monochrome primary for the one meaningful action; text variant for links</span></div>

<h2>Hotspot and evidence states (never colour alone)</h2>
<div class="states">
${state('success', 'Verified fixed', '~2,340 frames, 0 over budget')}${state('critical', 'Still failing', '16 frames over budget')}${state('warning', 'Not revisited', '0 of 60 frames needed')}${state('info', 'Newly detected', '31 of 40 runs')}
</div>

<h2>Severity ramp (markers)</h2>
<div class="sev">${[1, 2, 3, 4].map((n, i) => `<div style="background:var(--hm-sev-${n});color:var(--hm-sev-${n}-ink)">sev ${n} · ${['mild','moderate','severe','critical'][i]}</div>`).join('')}</div>
<div class="map" style="margin-top:16px"><img class="l-light" src="../static/map-ui/public/maps/harbor_district.svg" alt="Harbor District"><img class="l-dark" src="../static/map-ui/public/maps/harbor_district_dark.svg" alt="Harbor District"><svg viewBox="0 0 2000 1200" class="ov"><circle cx="1000" cy="600" r="150" style="fill:var(--hm-sev-3);stroke:var(--hm-sev-3-edge)"/><circle cx="500" cy="340" r="112" style="fill:var(--hm-sev-2);stroke:var(--hm-sev-2-edge)"/><circle cx="1660" cy="920" r="84" style="fill:var(--hm-sev-1);stroke:var(--hm-sev-1-edge)"/></svg></div>

<h2>Type: Geist and Geist Mono (local files)</h2>
<div class="tb"><div class="type">
<code>2xl 28/600</code><span style="font-size:var(--hm-text-2xl);font-weight:600;letter-spacing:-.02em">Bridge hotspot</span>
<code>xl 20/600</code><span style="font-size:var(--hm-text-xl);font-weight:600;letter-spacing:-.015em">Evidence required</span>
<code>lg 16/500</code><span style="font-size:var(--hm-text-lg);font-weight:500">Done transition blocked</span>
<code>md 14/400</code><span>No qualifying capture has revisited this hotspot.</span>
<code>sm 13/400</code><span style="font-size:var(--hm-text-sm)">Frames over budget, affected runs, worst observed frame.</span>
<code>xs 11/500</code><span style="font-size:var(--hm-text-xs);font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--hm-text-subtle)">Build 512 · capture timestamp</span>
<code>mono tnum</code><span class="num">48.2 ms &nbsp; 16.7 ms &nbsp; 31 of 40 runs &nbsp; 1,088.0 ms<br>0 0 0 0 0 0 0 0 0 0 / 1 1 1 1 1 1 1 1 1 1</span>
</div></div>

<h2>Contrast (WCAG AA 4.5:1), ${textRows('light').length} text pairs per theme, lowest light ${worst('light')}:1, dark ${worst('dark')}:1</h2>
<div class="grid g2">
<div class="tb"><table><thead><tr><th>Light</th><th>Colours</th><th>Ratio</th><th></th></tr></thead>${table('light')}</table></div>
<div class="tb"><table><thead><tr><th>Dark</th><th>Colours</th><th>Ratio</th><th></th></tr></thead>${table('dark')}</table></div>
</div>
</main>
<script>document.getElementById('t').onclick=()=>{const h=document.documentElement;h.dataset.colorMode=h.dataset.colorMode==='dark'?'light':'dark'};if(location.hash==='#dark')document.documentElement.dataset.colorMode='dark'</script>
</body></html>`;
writeFileSync(resolve(root, 'brand/preview.html'), html);
console.log('preview written');
