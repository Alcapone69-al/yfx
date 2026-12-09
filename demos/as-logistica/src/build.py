"""Gera site/index.html e assets (logótipos, ícones, app.js) do site AS Logística & Serviços.
Uso, na pasta acima de src:  python3 src/build.py"""
import re, json, subprocess, pathlib, html as H
root = pathlib.Path(__file__).parent
site = root.parent / 'site'
A = site / 'assets'
data = json.loads((root / 'content.json').read_text())
tpl = (root / 'index.tpl.html').read_text()
mark = (root / 'mark.svg').read_text()
body = mark[mark.index('<defs>'):mark.rindex('</svg>')]

SILVER = '<linearGradient id="gB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c3c5cb"/><stop offset="1" stop-color="#e9eaee"/></linearGradient>'
BAR_D = '<linearGradient id="gBar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9dade"/><stop offset=".55" stop-color="#b9bbc1"/><stop offset=".84" stop-color="#a30811"/><stop offset="1" stop-color="#e3141f"/></linearGradient>'
dark = re.sub(r'<linearGradient id="gB".*?</linearGradient>', SILVER, mark, flags=re.S)
dark = re.sub(r'<linearGradient id="gBar".*?</linearGradient>', BAR_D, dark, flags=re.S)
(A / 'logo-mark.svg').write_text(mark)
(A / 'logo-mark-dark.svg').write_text(dark)

def prefixed(svg, p):
    s = svg[svg.index('<defs>'):svg.rindex('</svg>')]
    for g in ('gB', 'gR', 'gBar'):
        s = s.replace(f'id="{g}"', f'id="{p}{g}"').replace(f'url(#{g})', f'url(#{p}{g})')
    return s

loader_mark = f'<svg viewBox="0 30 700 310" role="img" aria-label="AS">{prefixed(dark, "L")}</svg>'
outline = f'<svg viewBox="0 25 700 320" aria-hidden="true">{re.sub(r"<defs>.*?</defs>", "", body, flags=re.S)}</svg>'
outline = re.sub(r' fill="url\(#\w+\)"', '', outline)

lword = ''.join(f'<span>{"&nbsp;" if c == " " else ("<b>&amp;</b>" if c == "&" else c)}</span>' for c in 'LOGÍSTICA & SERVIÇOS')

words = ['Transporte rodoviário', 'Contentores', 'Distribuição', 'Armazenagem', 'Logística', 'Corredores regionais']
marquee = ''.join(f'<span>{w}<i>✦</i></span>' for w in words)

ICONS = {
 'truck': '<svg viewBox="0 0 64 64"><path d="M4 42V18h32v24"/><path d="M36 26h12l8 9v7h-4"/><path d="M36 42h-2M14 42h-4"/><circle cx="20" cy="45" r="5"/><circle cx="46" cy="45" r="5"/><path class="rd" d="M10 26h16M10 32h10"/></svg>',
 'box': '<svg viewBox="0 0 64 64"><path d="M6 20h52v28H6z"/><path d="M14 20v28M22 20v28M30 20v28M38 20v28M46 20v28"/><path class="rd" d="M50 26v16"/><path d="M6 20l6-6h40l6 6"/></svg>',
 'dist': '<svg viewBox="0 0 64 64"><circle cx="14" cy="16" r="5"/><circle cx="50" cy="14" r="5"/><circle cx="48" cy="50" r="5"/><circle cx="12" cy="48" r="5"/><path class="rd" d="M32 32 14 16M32 32 50 14M32 32 48 50M32 32 12 48"/><circle cx="32" cy="32" r="6"/></svg>',
 'ware': '<svg viewBox="0 0 64 64"><path d="M6 26 32 10l26 16v28H6z"/><path d="M16 54V34h32v20"/><path class="rd" d="M16 40h32M16 47h32"/></svg>',
 'crane': '<svg viewBox="0 0 64 64"><path d="M14 58V8l40 8H14"/><path d="M14 16l10-8"/><path d="M44 16v14"/><path class="rd" d="M36 30h16v14H36z"/><path d="M6 58h30"/></svg>',
 'doc': '<svg viewBox="0 0 64 64"><path d="M14 6h26l10 10v42H14z"/><path d="M40 6v10h10"/><path d="M22 28h20M22 36h20M22 44h12"/><path class="rd" d="M36 50l4 4 8-9"/></svg>',
}
cards = ''
for i, c in enumerate(data['servicos'], 1):
    tags = ''.join(f'<li data-en="{H.escape(e)}">{H.escape(t)}</li>' for t, e in c['tags'])
    cards += (f'      <article class="card"><span class="num">{i:02d}</span><div class="ico">{ICONS[c["icon"]]}</div>'
              f'<h3 data-en="{H.escape(c["en"])}">{H.escape(c["titulo"])}</h3><p data-en="{H.escape(c["en_txt"])}">{H.escape(c["texto"])}</p><ul class="tags">{tags}</ul></article>\n')

cities = data['cidades']
opts = ''.join(f'<option value="{H.escape(c)}"{" selected" if c == "Maputo" else ""}>{H.escape(c)}</option>' for c in cities)
opts2 = ''.join(f'<option value="{H.escape(c)}">{H.escape(c)}</option>' for c in cities if c != 'Maputo') + '<option value="Outro destino" data-en="Other destination">Outro destino</option>'

wa = data['whatsapp']
wa_link = f'https://wa.me/{wa}' if wa else 'https://wa.me/'
def card(lab, en, val, href=None):
    v = f'<b>{H.escape(val)}</b>' if val else '<b class="tbd" data-en="To be confirmed">Por confirmar</b>'
    if href and val:
        return f'<a href="{href}" target="_blank" rel="noopener"><small data-en="{en}">{lab}</small>{v}</a>'
    return f'<div><small data-en="{en}">{lab}</small>{v}</div>'
t = data['telefone']
contacts = (card('WhatsApp', 'WhatsApp', t, wa_link) + card('Telefone', 'Phone', t, 'tel:+' + ''.join(ch for ch in t if ch.isdigit()) if t else None)
            + card('Email', 'Email', data['email'], f'mailto:{data["email"]}') + card('Endereço', 'Address', data['endereco']))

out = (tpl.replace('{{LOADER_MARK}}', loader_mark).replace('{{LWORD}}', lword).replace('{{MARQUEE}}', marquee)
       .replace('{{CARDS}}', cards).replace('{{MAP}}', (root / 'map.svg').read_text()).replace('{{CITY_OPTS}}', opts)
       .replace('{{CITY_OPTS2}}', opts2).replace('{{OUTLINE_MARK}}', outline).replace('{{CONTACTS}}', contacts)
       .replace('{{WA}}', wa_link).replace('{{WA_NUM}}', wa).replace('{{LANG}}', 'pt'))
assert '{{' not in out, re.findall(r'{{\w+}}', out)
(site / 'index.html').write_text(out)
subprocess.run(['npx', 'esbuild', 'main.js', '--bundle', '--minify', '--target=es2019', '--outfile=../site/assets/app.js', '--log-level=warning'], cwd=root, check=True)
print('ok', len(out), 'bytes')
