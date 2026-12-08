"""Vetoriza o logótipo oficial da Trans CCM (JPEG) e gera os SVG do site.
Camadas medidas no ficheiro original: letras #0000FE, faixa de brilho, anel cinzento (~23 px),
anel branco (até ~46 px), contorno exterior cinzento e sombra suave."""
import numpy as np, potrace, json, subprocess, sys, pathlib
from PIL import Image
from scipy import ndimage as nd

root = pathlib.Path(__file__).parent
src = sys.argv[1] if len(sys.argv) > 1 else str(root.parent / 'work/25ea53b7-image.jpg')
out = root.parent / 'site/assets'
a = np.asarray(Image.open(src).convert('RGB')).astype(int)
R, G, B = a[..., 0], a[..., 1], a[..., 2]
blue = (B > 150) & (B - R > 70) & (B - G > 70)
blue = nd.binary_opening(blue, iterations=1)
# faixa de brilho: pixels mais claros no interior das letras (afasta as bordas anti-aliased)
core = nd.binary_erosion(blue, iterations=3)
hi = core & (R > 34)
hi = nd.binary_opening(hi, iterations=2)
hi = nd.binary_dilation(hi, iterations=3) & blue
K = 1

def trace(mask, turd=30):
    bmp = potrace.Bitmap(~mask)
    path = bmp.trace(turdsize=turd, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.0, opticurve=True, opttolerance=0.25)
    d = []
    f = lambda p: f'{p.x / K:.1f} {p.y / K:.1f}'
    for curve in path:
        d.append('M' + f(curve.start_point))
        for seg in curve.segments:
            if seg.is_corner: d.append('L' + f(seg.c) + 'L' + f(seg.end_point))
            else: d.append('C' + f(seg.c1) + ' ' + f(seg.c2) + ' ' + f(seg.end_point))
        d.append('Z')
    return ''.join(d)

letters = trace(blue)
gloss = trace(hi, turd=60)
# linhas da faixa de brilho (uma por linha de texto) para o gradiente
rows = np.where(hi.sum(1) > 40)[0]
bands = []
start = rows[0]
for i in range(1, len(rows)):
    if rows[i] != rows[i - 1] + 1:
        bands.append((start, rows[i - 1])); start = rows[i]
bands.append((start, rows[-1]))
bands = [b for b in bands if b[1] - b[0] > 8]
ys, xs = np.where(blue)
bbox = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]
# divisão entre as linhas TRANS / CCM
prof = blue.sum(1)
mid = int(np.argmin(prof[bbox[1] + 200: bbox[3] - 200]) + bbox[1] + 200)
json.dump({'bbox': bbox, 'bands': [list(map(int, b)) for b in bands], 'mid': mid}, open(root / 'logo_meta.json', 'w'))
print('bbox', bbox, 'bands', bands, 'split', mid, 'len', len(letters), len(gloss))

PAD = 70
vx, vy, vw, vh = bbox[0] - PAD, bbox[1] - PAD, bbox[2] - bbox[0] + 2 * PAD, bbox[3] - bbox[1] + 2 * PAD + 14
grads = ''.join(
    f'<linearGradient id="gl{i}" gradientUnits="userSpaceOnUse" x1="0" y1="{b0}" x2="0" y2="{b1}">'
    f'<stop offset="0" stop-color="#2a2aff"/><stop offset="1" stop-color="#7470ff"/></linearGradient>' for i, (b0, b1) in enumerate(bands))
clips = ''.join(f'<clipPath id="cb{i}"><rect x="0" y="{b0 - 4}" width="3000" height="{b1 - b0 + 8}"/></clipPath>' for i, (b0, b1) in enumerate(bands))
glossUse = ''.join(f'<path clip-path="url(#cb{i})" fill="url(#gl{i})" d="{gloss}"/>' for i in range(len(bands)))

def sticker(shadow=True):
    sh = '<filter id="sh" x="-5%" y="-10%" width="110%" height="130%"><feGaussianBlur in="SourceAlpha" stdDeviation="14"/><feOffset dy="10"/><feComponentTransfer><feFuncA type="linear" slope=".32"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>' if shadow else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx} {vy} {vw} {vh}">'
            f'<defs>{grads}{clips}{sh}<path id="L" d="{letters}"/></defs>'
            f'<g{" filter=&quot;url(#sh)&quot;".replace("&quot;", chr(34)) if shadow else ""} stroke-linejoin="round" stroke-linecap="round">'
            f'<use href="#L" fill="#d4d6da" stroke="#d4d6da" stroke-width="104"/>'
            f'<use href="#L" fill="#fff" stroke="#fff" stroke-width="92"/></g>'
            f'<use href="#L" fill="#e6e6e8" stroke="#e6e6e8" stroke-width="46" stroke-linejoin="round"/>'
            f'<use href="#L" fill="#0000FE" fill-rule="evenodd"/>{glossUse}</svg>')

(out / 'logo.svg').write_text(sticker(True))
# versão plana (decalques no camião e rodapé): só as letras
(out / 'logo-flat.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{bbox[0] - 4} {bbox[1] - 4} {bbox[2] - bbox[0] + 8} {bbox[3] - bbox[1] + 8}"><path fill="#0000FE" fill-rule="evenodd" d="{letters}"/></svg>')
(out / 'logo-white.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{bbox[0] - 4} {bbox[1] - 4} {bbox[2] - bbox[0] + 8} {bbox[3] - bbox[1] + 8}"><path fill="#fff" fill-rule="evenodd" d="{letters}"/></svg>')
# só a linha "CCM" para o ícone
ccm = trace(blue & (np.arange(blue.shape[0])[:, None] > mid))
ys2, xs2 = np.where(blue & (np.arange(blue.shape[0])[:, None] > mid))
cb = [int(xs2.min()), int(ys2.min()), int(xs2.max()), int(ys2.max())]
cw, ch = cb[2] - cb[0], cb[3] - cb[1]
s = 120 / cw
mark = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" rx="36" fill="#0000FE"/>'
        f'<g transform="translate({80 - cw * s / 2:.2f} {80 - ch * s / 2:.2f}) scale({s:.5f}) translate({-cb[0]} {-cb[1]})"><path fill="#fff" fill-rule="evenodd" d="{ccm}"/></g></svg>')
(out / 'mark.svg').write_text(mark)
for n in ('logo', 'logo-flat', 'mark'):
    print(n, len((out / f'{n}.svg').read_text()))
subprocess.run(['rsvg-convert', '-w', '1600', str(out / 'logo.svg'), '-o', str(root.parent / 'work/chk_logo.png')], check=True)
subprocess.run(['rsvg-convert', '-w', '64', str(out / 'mark.svg'), '-o', str(out / 'favicon.png')], check=True)
subprocess.run(['rsvg-convert', '-w', '180', str(out / 'mark.svg'), '-o', str(out / 'apple-touch-icon.png')], check=True)
subprocess.run(['rsvg-convert', '-w', '320', str(out / 'mark.svg'), '-o', str(root.parent / 'work/chk_mark.png')], check=True)
