// Gera map.svg (tema escuro) com a rede de rotas proposta para a AS Logística & Serviços.
import fs from 'node:fs';
import { feature } from 'topojson-client';
import { geoMercator, geoPath } from 'd3-geo';
const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'));
const all = feature(topo, topo.objects.countries).features;
const MOZ = all.find((f) => f.id === '508');
const NEI = ['710', '748', '716', '894', '454', '834'];
const W = 560, H = 820, PAD = 24;
const proj = geoMercator().fitExtent([[PAD + 40, PAD + 70], [W - PAD - 52, H - PAD]], MOZ);
const path = geoPath(proj).digits(1);
const P = (c) => proj(c).map((v) => +v.toFixed(1));
const C = {
  maputo:[32.573,-25.966], xaixai:[33.644,-25.052], chidenguele:[34.2,-24.92], maxixe:[35.347,-23.86], massinga:[35.38,-23.32],
  vilankulo:[35.2,-22.0], save:[35.05,-21.15], muxungue:[34.37,-20.6], inchope:[33.93,-19.19], lamego:[34.33,-19.33], beira:[34.84,-19.84],
  chimoio:[33.48,-19.12], catandica:[33.2,-18.06], changara:[33.25,-16.83], tete:[33.59,-16.16], gorongosa:[34.07,-18.68], caia:[35.38,-17.82],
  nicoadala:[36.82,-17.6], quelimane:[36.89,-17.88], mocuba:[36.98,-16.84], molocue:[37.69,-15.63], malema:[37.9,-15.0], nampula:[39.27,-15.12],
  namialo:[39.99,-14.92], monapo:[40.3,-15.0], nacala:[40.67,-14.56], metoro:[39.86,-13.13], pemba:[40.52,-12.97],
  ressano:[31.99,-25.44], machipanda:[32.73,-18.98], zobue:[34.17,-15.6],
};
function smooth(keys){const p=keys.map(k=>P(C[k]));let d=`M${p[0][0]} ${p[0][1]}`;for(let i=0;i<p.length-1;i++){const p0=p[i-1]||p[i],p1=p[i],p2=p[i+1],p3=p[i+2]||p2,t=.17;const c1=[p1[0]+(p2[0]-p0[0])*t,p1[1]+(p2[1]-p0[1])*t],c2=[p2[0]-(p3[0]-p1[0])*t,p2[1]-(p3[1]-p1[1])*t];d+=` C${c1.map(v=>v.toFixed(1)).join(' ')} ${c2.map(v=>v.toFixed(1)).join(' ')} ${p2.join(' ')}`}return d}
const R = {
  en1: ['maputo','xaixai','chidenguele','maxixe','massinga','vilankulo','save','muxungue','inchope','gorongosa','caia','nicoadala','mocuba','molocue','malema','nampula','namialo','metoro','pemba'],
  beira: ['inchope','lamego','beira'],
  tete: ['inchope','chimoio','catandica','changara','tete'],
  quel: ['nicoadala','quelimane'],
  nacala: ['namialo','monapo','nacala'],
};
const X = { za:['maputo','ressano'], zw:['chimoio','machipanda'], mw:['tete','zobue'] };
const CITY = [['maputo','Maputo','r',1],['beira','Beira','r',1],['chimoio','Chimoio','l',0],['tete','Tete','l',1],['quelimane','Quelimane','r',0],['nampula','Nampula','l',1],['nacala','Nacala','r',0],['pemba','Pemba','r',1],['vilankulo','Vilankulo','r',0],['xaixai','Xai-Xai','r',0]];
const LAB = {'710':[30.9,-24.2,'ÁFRICA DO SUL'],'716':[31.0,-18.2,'ZIMBABWE'],'454':[34.2,-12.4,'MALAWI'],'894':[31.2,-14.2,'ZÂMBIA'],'834':[37.6,-10.9,'TANZÂNIA']};
let s = `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de Moçambique com os corredores de transporte: EN1 de Maputo a Pemba, Beira, Tete, Quelimane, Nacala e ligações à África do Sul, Zimbabwe e Malawi">
<defs><filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<radialGradient id="mz" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#26262b"/><stop offset="1" stop-color="#17171a"/></radialGradient>
<pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".9" fill="#ffffff" opacity=".07"/></pattern></defs>
<rect width="${W}" height="${H}" fill="url(#dots)"/>`;
for (const id of NEI) { const f = all.find(x=>x.id===id); s += `<path d="${path(f)}" fill="#111114" stroke="#2c2c31" stroke-width=".8"/>`; }
s += `<path d="${path(MOZ)}" fill="url(#mz)" stroke="#55555c" stroke-width="1.1"/>`;
for (const [id,[lo,la,t]] of Object.entries(LAB)) { const [x,y]=P([lo,la]); s+=`<text class="cty" x="${x}" y="${y}" text-anchor="middle">${t}</text>`; }
s += `<g class="routes">`;
for (const [k,keys] of Object.entries(R)) { const d=smooth(keys); s+=`<path class="r-base" d="${d}"/><path class="r-line" data-r="${k}" d="${d}" pathLength="1"/>`; }
for (const [k,keys] of Object.entries(X)) { const d=smooth(keys); s+=`<path class="r-x" data-x="${k}" d="${d}"/>`; }
s += `</g><g class="cities">`;
for (const [k,n,side,big] of CITY) { const [x,y]=P(C[k]); const dx = side==='r'?12:-12, an = side==='r'?'start':'end';
  s += `<g class="city${big?' big':''}" data-c="${k}"><circle class="pulse" cx="${x}" cy="${y}" r="${big?7:5}"/><circle class="dot" cx="${x}" cy="${y}" r="${big?4.2:3}"/><text x="${x+dx}" y="${y+4}" text-anchor="${an}">${n}</text></g>`; }
const xl = {za:['ressano','→ Joanesburgo','end',-8,-8], zw:['machipanda','→ Harare','end',-8,4], mw:['zobue','→ Blantyre','end',-8,-6]};
for (const [k,[c,t,an,dx,dy]] of Object.entries(xl)) { const [x,y]=P(C[c]); s+=`<text class="xl" x="${x+dx}" y="${y+dy}" text-anchor="${an}">${t}</text>`; }
s += `</g><circle class="runner" r="6" cx="0" cy="0" filter="url(#glow)"/></svg>`;
fs.writeFileSync('map.svg', s);
console.log('map ok', s.length);
