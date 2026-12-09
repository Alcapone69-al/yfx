# Reconstrói o símbolo da Nacala Comercial em vetor (geometria medida sobre a imagem original).
# Uso: correr dentro de assets/brand -> python3 ../../tools/build_logo.py
# Gera nacala-simbolo.svg, nacala-simbolo-negativo.svg e um nacala-logo.svg provisório
# (o logo final, com a palavra em curvas, é montado com wordmark.py).
u=0.58
def L(x0,y): return x0+u*(y-150)      # "\" line
def Rr(x1,y): return x1-u*(y-150)     # "/" line
def meet(x0,x1): t=(x1-x0)/(2*u); return (x0+u*t,150+t)
apex=meet(44,983)
f=lambda p:f"{p[0]:.1f},{p[1]:.1f}"
black=[(517,150),(983,150),apex,meet(44,880),(Rr(880,430),430),(Rr(735,430),430),(Rr(735,342),342),(Rr(880,342),342),(Rr(880,241),241),(652,241),(631,266),(L(517,266),266)]
red=[(44,150),(502,150),meet(502,722),meet(380,722),(L(380,250),250),(L(332,250),250),meet(332,852),meet(210,852),(L(210,250),250),(L(162,250),250),meet(162,852),meet(44,852)]
tri=[(44,150),(983,150),apex]
pts=lambda P:" ".join(f(p) for p in P)
# gap mask: triangle grown by 16px (approx via stroke)
sym=f'''<defs>
<linearGradient id="ncR" x1="0" y1="150" x2="0" y2="850" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#F7080E"/><stop offset=".45" stop-color="#D3141B"/><stop offset="1" stop-color="#6E1F24"/></linearGradient>
<linearGradient id="ncC" x1="136" y1="0" x2="899" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#C3161C"/><stop offset=".55" stop-color="#8E1B21"/><stop offset="1" stop-color="#4E2328"/></linearGradient>
<mask id="ncM" maskUnits="userSpaceOnUse" x="0" y="0" width="1030" height="1000"><rect width="1030" height="1000" fill="#fff"/><polygon points="{pts(tri)}" fill="#000" stroke="#000" stroke-width="34" stroke-linejoin="miter"/></mask>
</defs>
<circle cx="517.5" cy="416" r="381.5" fill="none" stroke="url(#ncC)" stroke-width="31" mask="url(#ncM)"/>
<polygon points="{pts(red)}" fill="url(#ncR)"/>
<polygon points="{pts(black)}" fill="#1A1A1A"/>'''
vb='20 15 990 960'
open('nacala-simbolo.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="Nacala Comercial">{sym}</svg>\n')
# white-friendly variant for dark backgrounds: black part becomes white
open('nacala-simbolo-negativo.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="Nacala Comercial">{sym.replace("#1A1A1A","#FFFFFF")}</svg>\n')
# full logo with wordmark
full=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1680 1024" role="img" aria-label="Nacala Comercial">
<g transform="translate(470,10) scale(0.78)">{sym}</g>
<text x="840" y="975" text-anchor="middle" font-family="Montserrat, Arial, sans-serif" font-weight="500" font-size="148" letter-spacing="4" fill="#C91D2C">NACALA COMERCIAL</text></svg>
'''
open('nacala-logo.svg','w').write(full)
print(apex)
