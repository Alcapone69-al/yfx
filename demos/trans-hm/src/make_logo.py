"""Provisional Trans HM logo, built as pure vector paths (no fonts needed to display it).
Outputs to site/assets: logo.svg (dark text), logo-branco.svg (white text), mark.svg, favicon.png, apple-touch-icon.png
Brand colours live in BRAND below; the site reads the same values from CSS variables."""
import io, subprocess, os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import uharfbuzz as hb

SRC = 'node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2'
OUT = 'site/assets'
os.makedirs(OUT, exist_ok=True)
BRAND = dict(o1='#FF8A1F', o2='#E2530A', ink='#0E1116', white='#FFFFFF')

def instance(wght, wdth):
    f = TTFont(SRC)
    f.flavor = None
    inst = instantiateVariableFont(f, {'wght': wght, 'wdth': wdth})
    buf = io.BytesIO(); inst.save(buf)
    return buf.getvalue()

def text_path(data, text, size, x0, y0, tracking=0.0):
    """Shape with HarfBuzz (kerning) and return (svg path d, advance width)."""
    font = TTFont(io.BytesIO(data))
    upem = font['head'].unitsPerEm
    gs = font.getGlyphSet()
    face = hb.Face(data); hfont = hb.Font(face)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(hfont, buf, {'kern': True, 'liga': True})
    order = font.getGlyphOrder()
    s = size / upem
    pen = SVGPathPen(gs)
    x = 0.0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        tp = TransformPen(pen, (s, 0, 0, -s, x0 + (x + pos.x_offset) * s, y0))
        gs[name].draw(tp)
        x += pos.x_advance + tracking * upem
    width = (x - tracking * upem) * s
    return pen.getCommands(), width

def cap_height(data):
    f = TTFont(io.BytesIO(data))
    return f['OS/2'].sCapHeight / f['head'].unitsPerEm

heavy = instance(880, 125)
black = instance(900, 125)
mid = instance(620, 125)

# ---- mark: rounded square, white HM, road stripe
M = 120
ch_black = cap_height(black)
_, w58 = text_path(black, 'HM', 58, 0, 0, tracking=-0.01)
hm_size = 58 * 80 / w58
hm_d, hm_w = text_path(black, 'HM', hm_size, 0, 0, tracking=-0.01)
hm_x = (M - hm_w) / 2
hm_y = 54 + ch_black * hm_size / 2      # baseline: caps centred a little above the middle
hm_d, _ = text_path(black, 'HM', hm_size, hm_x, hm_y, tracking=-0.01)
road_y = hm_y + 12
dash = ''.join(f'<rect x="{x}" y="{road_y+3.2}" width="9" height="3.6" rx="1.2" fill="{BRAND["o2"]}"/>' for x in range(29, 92, 16))
mark_inner = f'''<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{BRAND['o1']}"/><stop offset="1" stop-color="{BRAND['o2']}"/></linearGradient></defs>
<rect width="{M}" height="{M}" rx="24" fill="url(#g)"/>
<rect x="1.5" y="1.5" width="{M-3}" height="{M-3}" rx="22.5" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.5"/>
<path d="{hm_d}" fill="#fff"/>
<rect x="22" y="{road_y}" width="{M-44}" height="10" rx="3" fill="#fff"/>{dash}'''

def write(name, svg):
    open(os.path.join(OUT, name), 'w').write(svg)

write('mark.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {M} {M}">{mark_inner}</svg>')

# ---- full logo: mark + wordmark + tagline
wm_size = 64
ch_heavy = cap_height(heavy)
gap = 26
wx = M + gap
wm_base = 62
wm_d, wm_w = text_path(heavy, 'TRANS HM', wm_size, wx, wm_base, tracking=0.0)
tg_size = 15.5
tg_d, tg_w = text_path(mid, 'TRANSPORTES · LOGÍSTICA', tg_size, wx + 2, wm_base + 34, tracking=0.16)
W = int(max(wx + wm_w, wx + 2 + tg_w) + 4)
for name, ink in (('logo.svg', BRAND['ink']), ('logo-branco.svg', BRAND['white'])):
    write(name, f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {M}">{mark_inner}
<path d="{wm_d}" fill="{ink}"/>
<path d="{tg_d}" fill="{BRAND['o1'] if ink==BRAND['white'] else BRAND['o2']}"/></svg>''')

# raster icons
subprocess.run(['rsvg-convert', '-w', '64', '-h', '64', f'{OUT}/mark.svg', '-o', f'{OUT}/favicon.png'], check=True)
subprocess.run(['rsvg-convert', '-w', '180', '-h', '180', f'{OUT}/mark.svg', '-o', f'{OUT}/apple-touch-icon.png'], check=True)
subprocess.run(['rsvg-convert', '-w', str(W*4), f'{OUT}/logo.svg', '-o', '/home/claude/transhm/check-logo.png'], check=True)
subprocess.run(['rsvg-convert', '-w', str(W*4), '-b', '#0E1116', f'{OUT}/logo-branco.svg', '-o', '/home/claude/transhm/check-logo-dark.png'], check=True)
print('logo', W, 'x', M)
