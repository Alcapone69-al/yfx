"""Gera site/index.html (logótipo, mapa, galeria e contactos embutidos) e compila assets/app.js.
Uso, na pasta acima de src:  python3 src/build.py"""
import re, json, subprocess, pathlib, html as H
root = pathlib.Path(__file__).parent
site = root.parent / 'site'
tpl = (root / 'index.tpl.html').read_text()
data = json.loads((root / 'content.json').read_text())

# logótipo do ecrã de abertura (SVG inline, sem sombra para a animação ficar limpa)
logo = (site / 'assets/logo.svg').read_text()
loader = logo.replace('<svg ', '<svg role="img" aria-label="Trans CCM" ', 1)

mapsvg = (root / 'map.svg').read_text()

# galeria (WebP em 2 tamanhos)
tiles = ''
for f in data['fotos']:
    n, cap, en = f['ficheiro'], H.escape(f['legenda']), H.escape(f['en'])
    tiles += (f'<figure><img src="assets/frota/{n}-s.webp" srcset="assets/frota/{n}-s.webp 760w, assets/frota/{n}.webp 1600w" '
              f'sizes="(max-width: 980px) 100vw, 60vw" data-full="assets/frota/{n}.webp" alt="{cap}" data-en-alt="{en}" loading="lazy" decoding="async">'
              f'<figcaption data-en="{en}">{cap}</figcaption></figure>')

ICON = {
  'mail': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  'wa': '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91A9.86 9.86 0 0 0 12.04 2Zm0 18.15a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.24 8.24 0 1 1 6.98 3.86Z"/></svg>',
  'tel': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/></svg>',
  'pin': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/></svg>',
  'doc': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/></svg>',
}
digits = lambda v: ''.join(c for c in v if c.isdigit())
tels = data['telefones']
wa = data['whatsapp']
maps = 'https://www.google.com/maps/search/?api=1&query=' + H.escape((data['endereco'].replace('·', ',') + ', Moçambique').replace(' ', '+'))
contacts = (
  ''.join(f'<div class="ccard"><span class="ic">{ICON["wa"]}</span><div><small data-en="WhatsApp and calls">WhatsApp e chamadas</small><b>{H.escape(t)}</b>'
          f'<span class="acts"><a href="https://wa.me/258{digits(t)}" target="_blank" rel="noopener">WhatsApp</a><a href="tel:+258{digits(t)}" data-en="Call">Ligar</a></span></div></div>' for t in tels)
  + f'<a class="ccard" href="mailto:{data["email"]}"><span class="ic">{ICON["mail"]}</span><div><small>Email</small><b>{H.escape(data["email"])}</b></div></a>'
  + f'<div class="ccard"><span class="ic">{ICON["doc"]}</span><div><small>NUIT</small><b>{H.escape(data["nuit"])}</b></div></div>'
  + f'<a class="ccard wide" href="{maps}" target="_blank" rel="noopener"><span class="ic">{ICON["pin"]}</span><div><small data-en="Office">Escritório</small><b>{H.escape(data["endereco"])}</b></div></a>'
)

html = (tpl.replace('{{LOADER_LOGO}}', loader).replace('{{MAP_SVG}}', mapsvg).replace('{{GALLERY}}', tiles)
        .replace('{{CONTACTS}}', contacts).replace('{{WA}}', wa))
assert '{{' not in html, re.findall(r'\{\{\w+\}\}', html)
(site / 'index.html').write_text(html)
r = subprocess.run(['npx', 'esbuild', 'main.js', '--bundle', '--minify', '--format=esm', '--target=es2020',
                    '--legal-comments=none', f'--outfile={site}/assets/app.js'], cwd=root, capture_output=True, text=True)
print(r.stderr.strip().splitlines()[-2:] if r.returncode == 0 else r.stderr)
print('index.html', len(html))
