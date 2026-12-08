// Gera o SVG do mapa das rotas da Trans CCM (Natural Earth 1:50m), em tons claros.
// Rotas reais da empresa: Maputo ⇄ Beira / Chimoio e Maputo ⇄ Nampula / Pemba (pela EN1).
import fs from 'node:fs';
import { feature } from 'topojson-client';
import { geoMercator, geoPath } from 'd3-geo';

const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'));
const all = feature(topo, topo.objects.countries).features;
const byId = (id) => all.find((f) => f.id === id);
const MOZ = byId('508');
const NEI = ['710', '748', '716', '894', '454', '834', '450'];

const W = 520, H = 800, PAD = 22;
const proj = geoMercator().fitExtent([[PAD + 30, PAD + 6], [W - PAD - 20, H - PAD]], MOZ);
const path = geoPath(proj).digits(1);
const P = ([lon, lat]) => proj([lon, lat]).map((v) => +v.toFixed(1));

const C = {
  maputo: [32.573, -25.966], xaixai: [33.644, -25.052], chidenguele: [34.2, -24.92], maxixe: [35.347, -23.86],
  massinga: [35.38, -23.32], vilankulo: [35.2, -22.0], save: [35.05, -21.15], muxungue: [34.37, -20.6],
  inchope: [33.93, -19.19], lamego: [34.33, -19.33], beira: [34.84, -19.84], chimoio: [33.48, -19.12],
  gorongosa: [34.07, -18.68], caia: [35.38, -17.82], nicoadala: [36.82, -17.6], mocuba: [36.98, -16.84],
  molocue: [37.69, -15.63], malema: [37.9, -15.0], nampula: [39.27, -15.12], namialo: [39.99, -14.92],
  metoro: [39.86, -13.13], pemba: [40.52, -12.97],
};
// troços (os destinos partilham o troço Maputo → Inchope)
const SEG = {
  sul: ['maputo', 'xaixai', 'chidenguele', 'maxixe', 'massinga', 'vilankulo', 'save', 'muxungue', 'inchope'],
  beira: ['inchope', 'lamego', 'beira'],
  chimoio: ['inchope', 'chimoio'],
  norte: ['inchope', 'gorongosa', 'caia', 'nicoadala', 'mocuba', 'molocue', 'malema', 'nampula'],
  pemba: ['nampula', 'namialo', 'metoro', 'pemba'],
};
// viagens completas (para o camião que percorre o mapa)
const TRIP = {
  beira: [...SEG.sul, ...SEG.beira.slice(1)],
  chimoio: [...SEG.sul, ...SEG.chimoio.slice(1)],
  nampula: [...SEG.sul, ...SEG.norte.slice(1)],
  pemba: [...SEG.sul, ...SEG.norte.slice(1), ...SEG.pemba.slice(1)],
};
function smooth(pts) {
  const p = pts.map(P);
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    const t = 0.17;
    const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
    const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
    d += ` C${c1.map((v) => v.toFixed(1)).join(' ')} ${c2.map((v) => v.toFixed(1)).join(' ')} ${p2.join(' ')}`;
  }
  return d;
}
// destinos: [chave, nome, lado do rótulo, rotas a que pertence]
const DEST = [
  ['maputo', 'Maputo', 'l', 'a b'], ['beira', 'Beira', 'r', 'a'], ['chimoio', 'Chimoio', 'l', 'a'],
  ['nampula', 'Nampula', 'l', 'b'], ['pemba', 'Pemba', 't', 'b'],
];
// vilas de passagem: [chave, nome, dx, dy, âncora]
const TOWNS = [['xaixai', 'Xai-Xai', 9, 13, 'start'], ['maxixe', 'Maxixe', 9, 4, 'start'], ['vilankulo', 'Vilankulo', 9, 4, 'start'], ['inchope', 'Inchope', 6, 17, 'start'], ['caia', 'Caia', 9, 13, 'start'], ['mocuba', 'Mocuba', 9, 4, 'start']];
const LABELS = { '710': [31.35, -24.0, 'África do Sul'], '716': [30.9, -18.9, 'Zimbabwe'], '454': [34.0, -12.6, 'Malawi'], '894': [31.4, -14.0, 'Zâmbia'], '834': [37.4, -10.8, 'Tanzânia'], '748': [31.5, -26.7, 'Essuatíni'] };

let s = `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de Moçambique com as rotas da Trans CCM: Maputo para Beira e Chimoio, e Maputo para Nampula e Pemba">
<defs>
  <clipPath id="mclip"><rect width="${W}" height="${H}" rx="24"/></clipPath>
  <filter id="mshadow" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#0a1a5c" flood-opacity=".16"/></filter>
  <pattern id="mdots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#b9c9f5" opacity=".55"/></pattern>
</defs>
<g clip-path="url(#mclip)">
<rect width="${W}" height="${H}" fill="#e9f0ff"/><rect width="${W}" height="${H}" fill="url(#mdots)"/>
`;
for (const id of NEI) { const f = byId(id); if (f) s += `<path class="nei" d="${path(f)}"/>\n`; }
s += `<path class="moz" filter="url(#mshadow)" d="${path(MOZ)}"/>\n`;
for (const [id, [lo, la, name]] of Object.entries(LABELS)) { const [x, y] = P([lo, la]); s += `<text class="cl" x="${x}" y="${y}">${name}</text>\n`; }
s += `<text class="sea" x="${P([38.6, -21.5])[0]}" y="${P([38.6, -21.5])[1]}">Oceano Índico</text>\n`;
s += `<g class="segs">\n`;
for (const [id, pts] of Object.entries(SEG)) {
  const rts = id === 'sul' ? 'a b' : (id === 'beira' || id === 'chimoio') ? 'a' : 'b';
  s += `<path class="seg-bg" d="${smooth(pts.map((k) => C[k]))}"/><path class="seg" data-r="${rts}" id="sg-${id}" d="${smooth(pts.map((k) => C[k]))}"/>\n`;
}
s += `</g>\n<g class="trips">\n`;
for (const [id, pts] of Object.entries(TRIP)) s += `<path class="trip" id="tp-${id}" d="${smooth(pts.map((k) => C[k]))}"/>\n`;
s += `</g>\n`;
for (const [k, name, dx, dy, an] of TOWNS) {
  const [x, y] = P(C[k]);
  s += `<g class="town" transform="translate(${x} ${y})"><circle r="2.6"/><text x="${dx}" y="${dy}" text-anchor="${an}">${name}</text></g>\n`;
}
for (const [k, name, side, rts] of DEST) {
  const [x, y] = P(C[k]);
  const tx = side === 'l' ? -15 : side === 'r' ? 15 : -6, ty = side === 't' ? -17 : 5, anchor = side === 'l' ? 'end' : side === 'r' ? 'start' : 'middle';
  s += `<g class="dest${k === 'maputo' ? ' origin' : ''}" data-r="${rts}" data-k="${k}" transform="translate(${x} ${y})"><circle class="halo" r="12"/><circle class="dot" r="6"/><text x="${tx}" y="${ty}" text-anchor="${anchor}">${name}</text></g>\n`;
}
s += `<g class="mtruck" transform="translate(-50 -50)"><circle r="13" class="mt-halo"/><circle r="8" class="mt-dot"/><path d="M-4 -2.6h5.2v4.6h-5.2zM1.2 -1h2l1.4 1.6v2h-3.4z" fill="#fff"/></g>\n`;
s += `</g></svg>`;
fs.writeFileSync('map.svg', s);
console.log('map.svg', s.length, 'bytes');
