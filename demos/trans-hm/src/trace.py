import numpy as np, potrace, sys
from PIL import Image
K=4
def trace(name):
    m = np.asarray(Image.open(f'mask_{name}.png').convert('L')) < 128
    bmp = potrace.Bitmap(~m)
    path = bmp.trace(turdsize=20, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.3, opticurve=True, opttolerance=0.35)
    d=[]
    f=lambda p: f'{p.x/K:.3f} {p.y/K:.3f}'
    for curve in path:
        d.append('M'+f(curve.start_point))
        for seg in curve.segments:
            if seg.is_corner: d.append('L'+f(seg.c)+' L'+f(seg.end_point))
            else: d.append('C'+f(seg.c1)+' '+f(seg.c2)+' '+f(seg.end_point))
        d.append('Z')
    return ' '.join(d)
import json
out={n:trace(n) for n in ('blue','black')}
json.dump(out, open('traced.json','w'))
print({k:len(v) for k,v in out.items()})
