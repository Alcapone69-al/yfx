# Converte o texto "NACALA COMERCIAL" em curvas SVG (Inter Medium), para o logótipo não depender de fontes.
# Uso: python3 wordmark.py "NACALA COMERCIAL" 0 148 2 /caminho/Inter-Medium.otf  -> escreve /tmp/wm.d
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import sys
f=TTFont(sys.argv[5])
f=instantiateVariableFont(f,{'wght':int(sys.argv[2])}) if 'fvar' in f else f
gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm
def path(text,size,track):
    sc=size/upm; x=0; pen=SVGPathPen(gs); parts=[]
    for ch in text:
        g=cmap[ord(ch)]
        tp=TransformPen(pen,(sc,0,0,-sc,x,0)); gs[g].draw(tp)
        x+=gs[g].width*sc+track
    return pen.getCommands(), x-track
d,w=path(sys.argv[1],float(sys.argv[3]),float(sys.argv[4]))
print(w); open('/tmp/wm.d','w').write(d)
