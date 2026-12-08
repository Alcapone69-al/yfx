import json, numpy as np, pyclipper, subprocess, re
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen
BLUE='#0B65B2'; GRAY='#363435'; BLACK='#0A0A0A'
BLUE_LIGHT='#3A93E6'
f = TTFont('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf')
gs = f.getGlyphSet(); cmap = f.getBestCmap()
class Flat(BasePen):
    N=40
    def __init__(s, gs): super().__init__(gs); s.contours=[]; s.cur=[]
    def _moveTo(s,p): s.cur=[p]
    def _lineTo(s,p): s.cur.append(p)
    def _curveToOne(s,p1,p2,p3):
        p0=np.array(s.cur[-1]); p1,p2,p3=map(np.array,(p1,p2,p3))
        for t in np.linspace(0,1,s.N)[1:]: s.cur.append(tuple((1-t)**3*p0+3*(1-t)**2*t*p1+3*(1-t)*t*t*p2+t**3*p3))
    def _qCurveToOne(s,p1,p2):
        p0=np.array(s.cur[-1]); p1,p2=map(np.array,(p1,p2))
        for t in np.linspace(0,1,s.N)[1:]: s.cur.append(tuple((1-t)**2*p0+2*(1-t)*t*p1+t*t*p2))
    def _closePath(s): s.contours.append(np.array(s.cur)); s.cur=[]
    _endPath=_closePath
def letter_d(ch, x,y,w,h, off):
    p=Flat(gs); gs[cmap[ord(ch)]].draw(p); b=BoundsPen(gs); gs[cmap[ord(ch)]].draw(b); b=b.bounds
    sx=w/(b[2]-b[0]); sy=h/(b[3]-b[1]); S=10000.0
    paths=[[(int(((c[0]-b[0])*sx+x)*S), int(((b[3]-c[1])*sy+y)*S)) for c in con] for con in p.contours]
    pc=pyclipper.Pyclipper(); pc.AddPaths(paths, pyclipper.PT_SUBJECT, True)
    sol=pc.Execute(pyclipper.CT_UNION, pyclipper.PFT_EVENODD, pyclipper.PFT_EVENODD)
    co=pyclipper.PyclipperOffset(miter_limit=4.0, arc_tolerance=0.02*S); co.AddPaths(sol, pyclipper.JT_MITER, pyclipper.ET_CLOSEDPOLYGON)
    sol=co.Execute(off*S)
    out=[]
    for poly in sol:
        pts=np.array(poly)/S
        out.append('M'+' L'.join(f'{a:.3f} {c:.3f}' for a,c in pts)+'Z')
    return ''.join(out)
fit=json.load(open('fit3.json'))
text={k: letter_d(k[0], *v['p']) for k,v in fit.items()}
gray_d=''.join(text[k] for k in ['T','R','A','N','S','L','D','A2'])
hm_d=text['H']+text['M']
tr=json.load(open('traced.json'))
# tight viewBox with padding
VB='-4 -4 1032 466'
def svg(gray, hm, blue, road, bg=None):
    bgr=f'<rect x="-4" y="-4" width="1032" height="466" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}">{bgr}'
            f'<path fill="{blue}" d="{tr["blue"]}"/>'
            f'<path fill="{road}" d="{tr["black"]}"/>'
            f'<path fill="{gray}" fill-rule="evenodd" d="{gray_d}"/>'
            f'<path fill="{hm}" fill-rule="evenodd" d="{hm_d}"/></svg>')
open('logo.svg','w').write(svg(GRAY, BLUE, BLUE, BLACK))
open('logo-branco.svg','w').write(svg('#FFFFFF', BLUE_LIGHT, BLUE_LIGHT, '#FFFFFF'))
open('logo-azul.svg','w').write(svg('#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF'))
# favicon / app icon: HM white on blue
hm_icon = letter_d('H', 0,0,54.39,67.6,2.3)+letter_d('M', 62.5,0,65.25,67.6,2.3)
open('mark.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1877CC"/><stop offset="1" stop-color="#084F8C"/></linearGradient></defs><rect width="160" height="160" rx="34" fill="url(#g)"/><g transform="translate(15.5 46.2)"><path fill="#fff" fill-rule="evenodd" d="{hm_icon}"/></g><path fill="#fff" d="M22 133 Q80 120 138 128 Q80 126 22 139Z" opacity=".9"/></svg>')
for n in ('logo','logo-branco','mark'):
    print(n, len(open(n+'.svg').read()))
subprocess.run(['rsvg-convert','-w','2048','logo.svg','-o','chk_logo.png'],check=True)
subprocess.run(['rsvg-convert','-w','2048','-b','#0B0D10','logo-branco.svg','-o','chk_logo_dark.png'],check=True)
subprocess.run(['rsvg-convert','-w','320','mark.svg','-o','chk_mark.png'],check=True)
