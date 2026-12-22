# Converts Geist glyphs into SVG outline paths (wordmark + descriptor), written to wordmark.json.
# Run once; the logo build then needs no font. Geist is SIL OFL.
# The "i" is set as a dotless i so the logo build can draw its own angled tittle.
import json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
FD = '../../node_modules/geist/dist/fonts/geist-sans/'
def run(file, text, size, track=0.0, kern=None):
    f = TTFont(FD + file); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    s = size / upm; x = 0; d = []; marks = {}
    kern = kern or {}
    for i, ch in enumerate(text):
        g = cmap[ord(ch)]
        if ch != ' ':
            pen = SVGPathPen(gs, lambda v: ('%.2f' % v).rstrip('0').rstrip('.'))
            gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x, 0)))
            d.append(pen.getCommands())
            if ch == 'ı':
                bp = BoundsPen(gs); gs[g].draw(bp); x0, y0, x1, y1 = bp.bounds
                marks['i'] = {'x0': x + x0 * s, 'x1': x + x1 * s, 'top': -y1 * s}
        x += gs[g].width * s + track * size + kern.get(text[i:i+2], 0) * size
    return {'d': ''.join(d), 'width': x - track * size, **marks}
out = {
  # cap height 0.71 em: size 100 -> cap 71
  'word': run('Geist-SemiBold.ttf', 'Gamıq', 100, -0.02),
  'desc': run('Geist-Medium.ttf', 'GAME PERFORMANCE INTELLIGENCE', 100, 0.24),
}
json.dump(out, open('wordmark.json', 'w'))
print({k: round(v['width'], 1) for k, v in out.items()}, out['word'].get('i'))
