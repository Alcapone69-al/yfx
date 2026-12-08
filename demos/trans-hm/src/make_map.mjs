// Gera o SVG do mapa de rotas (Moçambique + vizinhos) a partir do Natural Earth 1:50m.
import fs from 'node:fs';
import { feature } from 'topojson-client';
import { geoMercator, geoPath } from 'd3-geo';

const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'));
const all = feature(topo, topo.objects.countries).features;
const byId = (id) => all.find((f) => f.id === id);
const MOZ = byId('508');
const NEI = [['710', 'África do Sul'], ['748', 'Essuatíni'], ['716', 'Zimbabwe'], ['894', 'Zâmbia'], ['454', 'Malawi'], ['834', 'Tanzânia'], ['450', 'Madagáscar']];

const W = 560, H = 780, PAD = 26;
const proj = geoMercator().fitExtent([[PAD + 8, PAD + 10], [W - PAD - 58, H - PAD]], MOZ);
const path = geoPath(proj).digits(1);
const P = ([lon, lat]) => proj([lon, lat]).map((v) => +v.toFixed(1));

const C = {
  maputo: [32.573, -25.966], xaixai: [33.644, -25.052], maxixe: [35.347, -23.86], vilankulo: [35.313, -22.0],
  save: [35.05, -21.15], inchope: [33.93, -19.19], gorongosa: [34.07, -18.68], caia: [35.38, -17.82],
  mocuba: [36.98, -16.84], molocue: [37.69, -15.63], nampula: [39.27, -15.12], nacala: [40.68, -14.56],
  namialo: [39.99, -14.92], metoro: [39.86, -13.13], pemba: [40.52, -12.97],
  beira: [34.84, -19.84], chimoio: [33.48, -19.12], machipanda: [32.73, -18.98],
  catandica: [33.18, -18.06], tete: [33.59, -16.16], zobue: [34.38, -15.6],
  ressano: [31.99, -25.44], quelimane: [36.89, -17.88], cuamba: [36.54, -14.8], mandimba: [35.65, -14.35],
};
const ROUTES = [
  ['en1', ['maputo', 'xaixai', 'maxixe', 'vilankulo', 'save', 'inchope', 'gorongosa', 'caia', 'mocuba', 'molocue', 'nampula', 'nacala']],
  ['beira', ['beira', 'inchope', 'chimoio', 'machipanda']],
  ['tete', ['chimoio', 'catandica', 'tete', 'zobue']],
  ['sul', ['maputo', 'ressano']],
  ['queli', ['mocuba', 'quelimane']],
  ['pemba', ['nampula', 'metoro', 'pemba']],
  ['niassa', ['nampula', 'cuamba', 'mandimba']],
];
// Catmull-Rom → Bézier para curvas suaves
function smooth(pts) {
  const p = pts.map(P);
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    const t = 0.18;
    const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
    const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
    d += ` C${c1.map((v) => v.toFixed(1)).join(' ')} ${c2.map((v) => v.toFixed(1)).join(' ')} ${p2.join(' ')}`;
  }
  return d;
}
const CITIES = [
  ['maputo', 'Maputo', 1, 'l'], ['beira', 'Beira', 1, 'r'], ['nampula', 'Nampula', 1, 'l'], ['nacala', 'Nacala', 1, 'r'],
  ['pemba', 'Pemba', 0, 'r'], ['tete', 'Tete', 0, 'l'], ['quelimane', 'Quelimane', 0, 'r'], ['chimoio', 'Chimoio', 0, 'b'],
];
const BORDERS = [['ressano', 'Ressano Garcia'], ['machipanda', 'Machipanda'], ['zobue', 'Zóbuè'], ['mandimba', 'Mandimba']];
const LABELS = { '710': [31.05, -24.15], '748': [31.45, -26.75], '716': [30.6, -18.8], '894': [30.6, -14.2], '454': [33.75, -12.85], '834': [36.5, -10.7], '450': [45.6, -19.6] };

let s = `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de Moçambique com os principais corredores rodoviários">
<defs>
  <linearGradient id="mz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14365c"/><stop offset="1" stop-color="#0c2440"/></linearGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <clipPath id="clip"><rect width="${W}" height="${H}" rx="22"/></clipPath>
  <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="rgba(120,170,230,.06)"/></pattern>
</defs>
<g clip-path="url(#clip)">
<rect width="${W}" height="${H}" fill="#060b13"/><rect width="${W}" height="${H}" fill="url(#grid)"/>
`;
for (const [id] of NEI) { const f = byId(id); if (f) s += `<path class="nei" d="${path(f)}"/>\n`; }
s += `<path class="moz" d="${path(MOZ)}"/>\n`;
for (const [id, name] of NEI) { const [x, y] = P(LABELS[id]); s += `<text class="cl" x="${x}" y="${y}">${name}</text>\n`; }
s += `<g class="routes">\n`;
for (const [id, pts] of ROUTES) s += `<path class="rt" id="rt-${id}" d="${smooth(pts.map((k) => C[k]))}"/>\n`;
s += `</g>\n<g class="trucks"></g>\n`;
for (const [k, name] of BORDERS) { const [x, y] = P(C[k]); s += `<g class="bd" transform="translate(${x} ${y})"><rect x="-5" y="-5" width="10" height="10" rx="2" transform="rotate(45)"/><text x="-10" y="4">${name}</text></g>\n`; }
for (const [k, name, big, side] of CITIES) {
  const [x, y] = P(C[k]);
  const tx = side === 'l' ? -14 : side === 'r' ? 14 : 0, ty = side === 'b' ? 22 : 4, anchor = side === 'l' ? 'end' : side === 'r' ? 'start' : 'middle';
  s += `<g class="city${big ? ' big' : ''}" transform="translate(${x} ${y})"><circle class="pulse" r="${big ? 7 : 5}"/><circle class="dot" r="${big ? 5 : 3.6}"/><text x="${tx}" y="${ty}" text-anchor="${anchor}">${name}</text></g>\n`;
}
s += `</g></svg>`;
fs.writeFileSync('map.svg', s);
console.log('map.svg', s.length, 'bytes');
