"""Endireita, recorta e otimiza as fotos reais da frota (WebP em 2 tamanhos)."""
import math, sys, pathlib
from PIL import Image, ImageOps, ImageEnhance
root = pathlib.Path(__file__).parent.parent
W = root / 'work'; OUT = root / 'site/assets/frota'
OUT.mkdir(parents=True, exist_ok=True)

def inscribed(w, h, ang):
    # maior retângulo alinhado dentro de um retângulo rodado (w x h, ângulo em graus)
    a = math.radians(abs(ang)); sin, cos = math.sin(a), math.cos(a)
    long, short = (w, h) if w >= h else (h, w)
    if short <= 2 * sin * cos * long or abs(sin - cos) < 1e-10:
        x = 0.5 * short
        wr, hr = (x / sin, x / cos) if w >= h else (x / cos, x / sin)
    else:
        cos2 = cos * cos - sin * sin
        wr, hr = (w * cos - h * sin) / cos2, (h * cos - w * sin) / cos2
    return wr, hr

def prep(name, out, angle=0, box=None, enhance=1.0):
    im = ImageOps.exif_transpose(Image.open(W / name)).convert('RGB')
    if angle:
        w, h = im.size
        r = im.rotate(angle, resample=Image.BICUBIC, expand=True)
        wr, hr = inscribed(w, h, angle)
        cx, cy = r.size[0] / 2, r.size[1] / 2
        im = r.crop((int(cx - wr / 2), int(cy - hr / 2), int(cx + wr / 2), int(cy + hr / 2)))
    if box:  # fração (x0, y0, x1, y1)
        w, h = im.size
        im = im.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    if enhance != 1.0:
        im = ImageEnhance.Contrast(im).enhance(enhance)
    for wd, suf, q in ((1600, '', 80), (760, '-s', 74)):
        x = im if im.size[0] <= wd else im.resize((wd, round(im.size[1] * wd / im.size[0])), Image.LANCZOS)
        x.save(OUT / f'{out}{suf}.webp', 'WEBP', quality=q, method=6)
    print(out, im.size)
    return im

prep('c5d75f10-image.jpg', 'cavalo-lateral', box=(0.02, 0.12, 1.0, 0.86))
prep('0f3e1694-image.jpg', 'frota-tres')
prep('ce7c0bf7-image.jpg', 'paletes', box=(0, 0.3, 1, 1))
prep('48a71a52-image.jpg', 'ligeiro-caixas', box=(0, 0.5, 1, 1))
prep('7baea504-image.jpg', 'grua-tanque', angle=-22, box=(0, 0.2, 1, 0.88))
prep('ff26a7a1-image.jpg', 'tanques-estrada', angle=59, box=(0, 0.05, 1, 0.95))
