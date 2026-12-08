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
items = ['Carga geral', 'Contentores', 'Materiais de construção', 'Carga a granel', 'Rotas regionais', 'Porta a porta']
marquee = ''.join(f'<span>{t}<b></b></span>' for t in items)
mapsvg = (root / 'map.svg').read_text()
html = tpl.replace('{{LOADER_LOGO}}', loader).replace('{{MARQUEE}}', marquee).replace('{{MAP_SVG}}', mapsvg)
assert '{{' not in html
(root / 'site/index.html').write_text(html)
r = subprocess.run(['npx', 'esbuild', 'src/main.js', '--bundle', '--minify', '--format=esm', '--target=es2020',
                    '--legal-comments=none', '--outfile=site/assets/app.js'], cwd=root, capture_output=True, text=True)
print(r.stderr.strip().splitlines()[-2:] if r.returncode == 0 else r.stderr)
print('index.html', len(html))
