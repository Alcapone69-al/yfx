"""Melhora as fotos da frota: limpa artefactos do WhatsApp, amplia 2x (FSRCNN), nitidez e contraste suaves.
Gera <nome>.jpg (ampliada, para o lightbox), <nome>-m.jpg (1600 px) e <nome>-s.jpg (900 px) para a grelha."""
import cv2, json, sys, pathlib
from PIL import Image
SRC = pathlib.Path('/mnt/user-data/uploads'); OUT = pathlib.Path('site/assets/frota')
M = {'e4faa817':'frota-alinhada','2e285d4e':'howo-parque','660decbd':'contentores-porto','b052e52e':'na-estrada',
     '39e29edc':'carregamento-sacos','0c6210be':'equipa','b0139c60':'basculantes-inertes','e5b4f719':'reboques-basculantes',
     'ef3f3dc1':'camioes-sede','5c08516e':'carga-amarrada','c680d740':'estruturas-metalicas','9f6f6fb4':'cisterna-noite','92f7f790':'travessas'}
sr = cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel('/tmp/sr/FSRCNN_x2.pb'); sr.setModel('fsrcnn', 2)
clahe = cv2.createCLAHE(clipLimit=1.4, tileGridSize=(8, 8))
for k, n in M.items():
    im = cv2.imread(str(SRC / f'{k}-image.jpg'))
    im = cv2.fastNlMeansDenoisingColored(im, None, 3, 3, 5, 17)          # blocos e ruído da compressão
    up = sr.upsample(im) if max(im.shape[:2]) < 2000 else im
    lab = cv2.cvtColor(up, cv2.COLOR_BGR2LAB); L, A, B = cv2.split(lab)
    L = cv2.addWeighted(L, 0.6, clahe.apply(L), 0.4, 0)                   # contraste local discreto
    up = cv2.cvtColor(cv2.merge([L, A, B]), cv2.COLOR_LAB2BGR)
    bl = cv2.GaussianBlur(up, (0, 0), 1.3); up = cv2.addWeighted(up, 1.4, bl, -0.4, 0)  # nitidez
    rgb = Image.fromarray(cv2.cvtColor(up, cv2.COLOR_BGR2RGB))
    rgb.save(OUT / f'{n}.jpg', quality=90, progressive=True, subsampling=0)
    for suf, w in (('-m', 1600), ('-s', 900)):
        t = rgb.copy(); t.thumbnail((w, w), Image.LANCZOS); t.save(OUT / f'{n}{suf}.jpg', quality=88, progressive=True, subsampling=0)
    print(n, rgb.size)
