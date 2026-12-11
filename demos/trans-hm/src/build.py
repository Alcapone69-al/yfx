"""Gera site/index.html (logótipo animado + mapa embutidos) e compila assets/app.js."""
import re, subprocess, pathlib
root = pathlib.Path(__file__).parent
tpl = (root / 'index.tpl.html').read_text()
logo = (root / 'site/assets/logo-branco.svg').read_text()
vb = re.search(r'viewBox="([^"]+)"', logo).group(1)
paths = re.findall(r'<path ([^>]+)/>', logo)
classes = ['lg-blue', 'lg-road', 'lg-text', 'lg-hm']
inner = ''.join(f'<path class="{c}" {p}/>' for c, p in zip(classes, paths))
loader = f'<svg viewBox="{vb}" role="img" aria-label="Trans HM Lda">{inner}</svg>'
items = ['Cargas gerais', "Contentores de 20' e 40'", 'Cimento', 'Clínquer', 'Adubo', 'Inertes', 'Nacala-Porto']
marquee = ''.join(f'<span>{t}<b></b></span>' for t in items)
mapsvg = (root / 'map.svg').read_text()

# ---- dados do cliente (content.json)
import json, html as H
data = json.loads((root / 'content.json').read_text())
C = data['contactos']
ICON = {
  'whatsapp': '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91A9.86 9.86 0 0 0 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.24 8.24 0 1 1 6.98 3.86Z"/></svg>',
  'telefone': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/></svg>',
  'email': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  'endereco': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/></svg>',
  'horario': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
}
LABEL = {'whatsapp': 'WhatsApp', 'telefone': 'Telefone', 'email': 'Email', 'endereco': 'Escritório', 'horario': 'Horário'}
digits = lambda v: ''.join(ch for ch in v if ch.isdigit())
def href(k, v):
    if not v: return None
    if k == 'whatsapp': return f'https://wa.me/{digits(v)}'
    if k == 'telefone': return f'tel:+{digits(v)}' if not v.strip().startswith('+') else f'tel:{v.replace(" ", "")}'
    if k == 'email': return f'mailto:{v}'
    if k == 'endereco': return 'https://www.google.com/maps/search/?api=1&query=' + (data.get('localizacao') or H.escape(v.replace(' ', '+')))
    return None
cards = ''
vals = lambda k: [x.strip() for x in (C.get(k) if isinstance(C.get(k), list) else [C.get(k, '')]) if x and x.strip()]
for k in ['whatsapp', 'telefone', 'email', 'endereco', 'horario']:
    vs = vals(k)
    ext = ' target="_blank" rel="noopener"' if k in ('whatsapp', 'endereco') else ''
    lines = ''.join(f'<a href="{href(k, v)}"{ext}>{H.escape(v)}</a>' if href(k, v) else f'<b>{H.escape(v)}</b>' for v in vs) or '<b class="tbd">Por confirmar</b>'
    cards += f'<div class="contact c-{k}"><span class="ic">{ICON[k]}</span><small>{LABEL[k]}</small>{lines}</div>'
foot = [f'<a href="{href(k, vals(k)[0])}">{H.escape(vals(k)[0])}</a>' for k in ['telefone', 'email', 'endereco'] if vals(k)]
footer_contact = f'<p class="foot-contact">{"".join(f"<span>{x}</span>" for x in foot)}</p>' if foot else ''
CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/></svg>'
tiles, real = '', 0
for f in data['frota_fotos']:
    fn, cap, cls = f.get('ficheiro', ''), H.escape(f['legenda']), (' ' + f['forma']) if f.get('forma') else ''
    if fn and (root / 'site/assets/frota' / fn).exists():
        real += 1
        if fn.endswith('.mp4'):
            poster = fn[:-4] + '.jpg'
            tiles += (f'<figure class="ph vid{cls}"><video src="assets/frota/{fn}" poster="assets/frota/{poster}" muted loop playsinline preload="none" aria-label="{cap}"></video>'
                      f'<figcaption><i class="play" aria-hidden="true"></i>{cap}</figcaption></figure>')
        else:
            base = fn[:-4]
            sizes = '(max-width:860px) 100vw, 50vw' if f.get('forma') in ('big', 'wide') else '(max-width:860px) 50vw, 25vw'
            tiles += (f'<figure class="ph{cls}"><img src="assets/frota/{base}-s.jpg" srcset="assets/frota/{base}-s.jpg 900w, assets/frota/{base}-m.jpg 1600w" sizes="{sizes}" data-full="assets/frota/{fn}" alt="{cap}" loading="lazy" decoding="async">'
                      f'<figcaption>{cap}</figcaption></figure>')
    else:
        tiles += f'<figure class="ph empty{cls}"><div>{CAM}<span><b>Foto em breve</b>{cap}</span></div></figure>'
lead = H.escape(data.get('frota_lead') or 'Conheça os camiões e a equipa que transportam a sua carga.') if real else 'As fotografias reais da frota Trans HM vão aparecer aqui.'
html = (tpl.replace('{{LOADER_LOGO}}', loader).replace('{{MARQUEE}}', marquee).replace('{{MAP_SVG}}', mapsvg)
        .replace('{{GALLERY}}', tiles).replace('{{FROTA_LEAD}}', lead).replace('{{CONTACT_CARDS}}', cards)
        .replace('{{FOOTER_CONTACT}}', footer_contact)
        .replace('<meta name="theme-color" content="#070A0F">', f'<meta name="theme-color" content="#070A0F">\n<meta name="x-whatsapp" content="{digits((vals("whatsapp") or [""])[0])}">'))
assert '{{' not in html
(root / 'site/index.html').write_text(html)
r = subprocess.run(['npx', 'esbuild', 'src/main.js', '--bundle', '--minify', '--format=esm', '--target=es2020',
                    '--legal-comments=none', '--outfile=site/assets/app.js'], cwd=root, capture_output=True, text=True)
print(r.stderr.strip().splitlines()[-2:] if r.returncode == 0 else r.stderr)
print('index.html', len(html))
