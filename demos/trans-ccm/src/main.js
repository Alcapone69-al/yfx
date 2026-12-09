// Trans CCM · site (YFX). 3D: three.js r187 — Freightliner com a pintura da empresa, parque de terra vermelha,
// a EN1 do Sul ao Norte e o dia a passar (manhã → pôr do sol) ao ritmo do scroll.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FinalShader } from './fx.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { materials, buildTractor, buildTrailer, buildCargo } from './truck.js';
import { makeSky, makeEnvScene, makeGround, makeYard, makeRoad, timeOfDay } from './world.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
if (reduced) document.body.classList.add('reduced');
const WA = $('meta[name="x-whatsapp"]')?.content || '';
const NAME = 'Trans CCM';

// ---------------------------------------------------------------- destinos (distâncias aproximadas por estrada a partir de Maputo)
const DEST = {
  beira: { r: 'a', name: 'Beira', km: 1110, via: 'Xai-Xai · Maxixe · Vilankulo · Inchope' },
  chimoio: { r: 'a', name: 'Chimoio', km: 1115, via: 'Xai-Xai · Maxixe · Vilankulo · Inchope' },
  nampula: { r: 'b', name: 'Nampula', km: 2020, via: 'Inchope · Caia · Mocuba' },
  pemba: { r: 'b', name: 'Pemba', km: 2430, via: 'Inchope · Caia · Mocuba · Nampula' },
};
const KM_TRIP = [[0, 'Maputo'], [1071, 'Inchope'], [2020, 'Nampula'], [2430, 'Pemba']]; // viagem do marco quilométrico
const fmt = (n) => n.toLocaleString('pt-PT').replace(/ |\./g, ' ');

// ---------------------------------------------------------------- textos (PT / EN)
const T = {
  pt: {
    via: 'Passa por', other: 'Outro destino', km: (n) => `≈ ${fmt(n)} km`, toMaputo: 'Maputo',
    miss: 'Para enviar o pedido, preencha: ', missN: { nome: 'o seu nome', carga: 'o tipo de carga', origem: 'a origem', destino: 'o destino' },
    opening: 'A abrir o WhatsApp…', hello: `Olá ${NAME}! Gostaria de pedir um transporte.`,
    L: { nome: 'Nome', empresa: 'Empresa', rota: 'Rota', km: 'Distância aprox.', carga: 'Carga', peso: 'Peso aprox.', data: 'Data', obs: 'Observações' },
    t: 't', lang: 'Mudar para inglês', menuOpen: 'Abrir menu', menuClose: 'Fechar menu',
    seg: (a, b) => `${a} → ${b}`,
  },
  en: {
    via: 'Via', other: 'Other destination', km: (n) => `≈ ${n.toLocaleString('en-GB')} km`, toMaputo: 'Maputo',
    miss: 'To send the request, please fill in: ', missN: { nome: 'your name', carga: 'the type of cargo', origem: 'the origin', destino: 'the destination' },
    opening: 'Opening WhatsApp…', hello: `Hello ${NAME}! I would like to request a transport.`,
    L: { nome: 'Name', empresa: 'Company', rota: 'Route', km: 'Approx. distance', carga: 'Cargo', peso: 'Approx. weight', data: 'Date', obs: 'Notes' },
    t: 't', lang: 'Switch to Portuguese', menuOpen: 'Open menu', menuClose: 'Close menu',
    seg: (a, b) => `${a} → ${b}`,
  },
};
let lang = 'pt';
const t = () => T[lang];

// ================================================================= UI
const nav = $('#nav');
const menu = $('#menu');
const menuBtn = $('#menu-btn');
$('#yr').textContent = new Date().getFullYear();
menuBtn.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? t().menuClose : t().menuOpen);
});
menu.addEventListener('click', (e) => { if (e.target.closest('a')) { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); } });

let lenis = null;
if (!touch && !reduced) {
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((tm) => lenis.raf(tm * 1000));
  gsap.ticker.lagSmoothing(0);
}
$$('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const el = id.length > 1 && document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.6 });
    else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  });
});

const bar2 = $('#progress');
const kmBox = $('#km'), kmN = $('#km-n'), kmT = $('#km-t');
let lastKm = -1;
const onScroll = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
  nav.classList.toggle('solid', scrollY > 40);
  bar2.style.transform = `scaleX(${p})`;
  // marco quilométrico: a página é a viagem Maputo → Pemba pela EN1
  const km = Math.round(p * KM_TRIP[KM_TRIP.length - 1][0]);
  if (km !== lastKm) {
    lastKm = km;
    kmN.textContent = fmt(km);
    let i = 0;
    while (i < KM_TRIP.length - 2 && km >= KM_TRIP[i + 1][0]) i++;
    kmT.textContent = km <= 2 ? 'Maputo' : km >= KM_TRIP[KM_TRIP.length - 1][0] - 2 ? 'Pemba' : t().seg(KM_TRIP[i][1], KM_TRIP[i + 1][1]);
  }
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// entradas suaves por secção
if (!reduced) {
  $$('.sec, .galeria').forEach((sec) => {
    const items = $$('.reveal', sec);
    if (!items.length) return;
    gsap.to(items, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, scrollTrigger: { trigger: sec, start: 'top 72%', once: true } });
  });
  $$('.carga[data-cargo] .card').forEach((c) => gsap.from(c, { opacity: 0, y: 40, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 80%', once: true } }));
}

// ---------------------------------------------------------------- idioma
const langBtn = $('#lang');
const applyLang = (l) => {
  lang = l;
  document.documentElement.lang = l === 'en' ? 'en' : 'pt';
  $$('[data-en]').forEach((el) => { if (el.dataset.pt === undefined) el.dataset.pt = el.innerHTML; el.innerHTML = l === 'en' ? el.dataset.en : el.dataset.pt; });
  $$('[data-en-placeholder]').forEach((el) => { if (el.dataset.ptPlaceholder === undefined) el.dataset.ptPlaceholder = el.placeholder; el.placeholder = l === 'en' ? el.dataset.enPlaceholder : el.dataset.ptPlaceholder; });
  $$('[data-en-alt]').forEach((el) => { if (el.dataset.ptAlt === undefined) el.dataset.ptAlt = el.alt; el.alt = l === 'en' ? el.dataset.enAlt : el.dataset.ptAlt; });
  langBtn.textContent = l === 'en' ? 'PT' : 'EN';
  langBtn.setAttribute('aria-label', t().lang);
  renderDests(); updateSummary(false); lastKm = -1; onScroll();
  try { localStorage.setItem('tccm-lang', l); } catch (e) { /* sem armazenamento */ }
};
langBtn.addEventListener('click', () => applyLang(lang === 'pt' ? 'en' : 'pt'));

// ---------------------------------------------------------------- rotas + mapa animado
const mapSvg = $('.map');
const mtruck = $('.mtruck', mapSvg);
const tripKm = $('#trip-km'), tripTo = $('#trip-to');
let route = 'a', goal = 'beira', tripAnim = null;
const PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/></svg>';
function renderDests() {
  const box = $('#dests');
  box.innerHTML = Object.entries(DEST).filter(([, d]) => d.r === route).map(([k, d]) =>
    `<button type="button" class="dest-b" data-k="${k}" aria-pressed="${k === goal}"><span class="pin">${PIN}</span><span><b>Maputo → ${d.name}</b><span>${t().via} ${d.via}</span></span><em>${t().km(d.km)}</em></button>`).join('');
  $$('.dest-b', box).forEach((b) => b.addEventListener('click', () => playTrip(b.dataset.k)));
}
function highlight() {
  $$('.seg', mapSvg).forEach((p) => p.classList.toggle('on', p.dataset.r.includes(route)));
  $$('.dest', mapSvg).forEach((g) => { g.classList.toggle('on', g.dataset.r.includes(route)); g.classList.toggle('goal', g.dataset.k === goal); });
}
function playTrip(k) {
  goal = k; route = DEST[k].r;
  $$('.rt-tabs [role=tab]').forEach((b) => { const on = b.dataset.route === route; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  renderDests(); highlight();
  const path = $(`#tp-${k}`, mapSvg), len = path.getTotalLength(), d = DEST[k];
  tripTo.textContent = `Maputo → ${d.name}`;
  if (tripAnim) tripAnim.kill();
  const st = { u: 0 };
  const draw = () => {
    const pt = path.getPointAtLength(st.u * len);
    mtruck.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
    tripKm.textContent = `${fmt(Math.round(st.u * d.km))} km`;
  };
  if (reduced) { st.u = 1; draw(); return; }
  tripAnim = gsap.to(st, { u: 1, duration: 1.6 + d.km / 1100, ease: 'power1.inOut', onUpdate: draw });
}
$$('.rt-tabs [role=tab]').forEach((b) => {
  b.addEventListener('click', () => playTrip(b.dataset.route === 'a' ? 'beira' : 'pemba'));
  b.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const o = $$('.rt-tabs [role=tab]').find((x) => x !== b); o.focus(); o.click(); } });
});
renderDests(); highlight();
{
  const p0 = $('#tp-beira', mapSvg).getPointAtLength(0);
  mtruck.setAttribute('transform', `translate(${p0.x} ${p0.y})`);
  let played = false;
  new IntersectionObserver((es) => { if (!played && es.some((e) => e.isIntersecting)) { played = true; playTrip('beira'); } }, { threshold: 0.35 }).observe(mapSvg);
}

// ---------------------------------------------------------------- galeria com visualizador
{
  const imgs = $$('.gallery img');
  const lb = $('#lightbox');
  const big = $('img', lb), cap = $('figcaption', lb);
  let idx = 0;
  const show = (i) => { idx = ((i % imgs.length) + imgs.length) % imgs.length; big.src = imgs[idx].dataset.full; big.alt = imgs[idx].alt; cap.textContent = imgs[idx].alt; };
  const open = (i) => { show(i); lb.hidden = false; lenis?.stop(); $('.lb-close', lb).focus(); };
  const close = () => { lb.hidden = true; lenis?.start(); };
  imgs.forEach((im, i) => im.closest('figure').addEventListener('click', () => open(i)));
  $('.lb-close', lb).addEventListener('click', close);
  $('.lb-prev', lb).addEventListener('click', () => show(idx - 1));
  $('.lb-next', lb).addEventListener('click', () => show(idx + 1));
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
  addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') show(idx + 1);
    if (e.key === 'ArrowLeft') show(idx - 1);
  });
}

// ---------------------------------------------------------------- pedido de transporte → WhatsApp
const form = $('#quote');
const st = { dest: 'pemba', dir: 'out' };
const v = (id) => $('#f-' + id).value.trim();
const selText = () => { const o = $('#f-carga').selectedOptions[0]; return o && o.value ? o.textContent : ''; };
function routeNames() {
  if (st.dest === 'outro') return [v('origem') || '…', v('destino') || '…'];
  const d = DEST[st.dest].name;
  return st.dir === 'out' ? ['Maputo', d] : [d, 'Maputo'];
}
function updateSummary(anim = true) {
  const [a, b] = routeNames();
  $('#s-from').textContent = a; $('#s-to').textContent = b;
  $('#s-km').textContent = st.dest === 'outro' ? '—' : t().km(DEST[st.dest].km);
  $('#s-carga').textContent = selText() || '—';
  $('#s-peso').textContent = v('peso') ? `${v('peso')} t` : '—';
  const tr = $('#s-truck');
  if (anim && !reduced) { tr.style.transition = 'none'; tr.style.left = '0%'; void tr.offsetWidth; tr.style.transition = ''; }
  requestAnimationFrame(() => { tr.style.left = '100%'; });
}
$$('#pick button').forEach((b) => b.addEventListener('click', () => {
  st.dest = b.dataset.d;
  $$('#pick button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  $('#other').classList.toggle('on', st.dest === 'outro');
  $('#dir').style.display = st.dest === 'outro' ? 'none' : '';
  updateSummary();
}));
$$('#dir button').forEach((b) => b.addEventListener('click', () => {
  st.dir = b.dataset.dir;
  $$('#dir button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  updateSummary();
}));
['carga', 'peso', 'origem', 'destino'].forEach((id) => $('#f-' + id).addEventListener('input', () => updateSummary(false)));
updateSummary(false);
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const note = $('#f-note');
  const need = ['nome', 'carga'].concat(st.dest === 'outro' ? ['origem', 'destino'] : []);
  const miss = need.filter((k) => !v(k));
  if (miss.length) {
    note.textContent = t().miss + miss.map((k) => t().missN[k]).join(', ') + '.';
    note.className = 'err';
    $('#f-' + miss[0]).focus();
    return;
  }
  const L = t().L;
  const [a, b] = routeNames();
  const date = v('data') ? new Date(v('data') + 'T12:00').toLocaleDateString(lang === 'en' ? 'en-GB' : 'pt-PT') : '';
  const lines = [t().hello, '',
    `${L.nome}: ${v('nome')}`, v('empresa') && `${L.empresa}: ${v('empresa')}`,
    `${L.rota}: ${a} → ${b}`, st.dest !== 'outro' && `${L.km}: ${t().km(DEST[st.dest].km)}`,
    `${L.carga}: ${selText()}`, v('peso') && `${L.peso}: ${v('peso')} t`, date && `${L.data}: ${date}`, v('obs') && `${L.obs}: ${v('obs')}`]
    .filter((x) => x !== false && x !== '');
  const text = encodeURIComponent(lines.join('\n'));
  note.textContent = t().opening; note.className = '';
  window.open(WA ? `https://wa.me/${WA}?text=${text}` : `https://api.whatsapp.com/send?text=${text}`, '_blank', 'noopener');
});

try { const saved = localStorage.getItem('tccm-lang'); if (saved === 'en') applyLang('en'); } catch (e) { /* sem armazenamento */ }

// ================================================================= 3D
const loader = $('#loader');
const bar = $('#load-bar');
const progress = (p) => { bar.style.width = Math.round(p * 100) + '%'; };
const T0 = performance.now();
const finishLoading = () => {
  progress(1);
  const wait = Math.max(250, 1900 - (performance.now() - T0)); // deixa o autocolante "colar"
  setTimeout(() => { loader.classList.add('done'); kmBox.classList.add('on'); ScrollTrigger.refresh(); }, wait);
};

const small = Math.min(innerWidth, innerHeight) < 700;
const mobile = touch || small;
const Q = mobile
  ? { dpr: Math.min(devicePixelRatio, 1.75), shadow: 1024, tex: 2048, samples: 4, aniso: 8 }
  : { dpr: Math.min(devicePixelRatio, 2), shadow: 2048, tex: 4096, samples: 4, aniso: 16 };

const canvas = $('#gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  if (!renderer.capabilities.isWebGL2) throw new Error('webgl2');
} catch (err) {
  document.body.classList.add('no-gl');
  renderer = null;
  finishLoading();
}
if (renderer) start().catch((err) => {
  console.error(err);
  document.body.classList.add('no-gl');
  finishLoading();
});

async function loadSVG(url, w, h) {
  const txt = await (await fetch(url)).text();
  const sized = txt.replace('<svg ', `<svg width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" `);
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }));
  await img.decode();
  return img;
}

async function start() {
  progress(0.08);
  renderer.setPixelRatio(Q.dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const maxAniso = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(mobile ? 50 : 32, innerWidth / innerHeight, 0.1, 700);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(makeEnvScene(), 0.02).texture;
  pmrem.dispose();

  const sky = makeSky();
  scene.add(sky);
  scene.fog = new THREE.Fog('#d6e8ff', 120, 520);

  // ---------- luzes: sol (com sombras) + luz do céu e ressalto vermelho do chão
  const hemi = new THREE.HemisphereLight('#cfe4ff', '#8a4a2e', 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e0', 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 160 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.target.position.set(-5, 0, -2);
  scene.add(sun, sun.target);

  progress(0.18);
  await Promise.all([document.fonts.load('800 60px Saira'), document.fonts.load('italic 850 60px Saira')]).catch(() => {});
  const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
  const [logoFlat, tractorModel] = await Promise.all([
    loadSVG('assets/logo-flat.svg', 2232, 732),
    gl.loadAsync('assets/tractor.glb').then((g) => g.scene).catch((e) => { console.warn('modelo 3D indisponível', e); return null; }),
  ]);
  progress(0.35);

  // ---------- chão, parque e estrada
  const ground = makeGround(maxAniso);
  scene.add(ground.mesh);
  const yard = makeYard();
  scene.add(yard);
  const road = makeRoad(maxAniso);
  scene.add(road.group);

  // ---------- frota: camião principal com reboque e carga + dois cavalos estacionados (branco e azul, como na foto)
  const M = materials();
  const rig = new THREE.Group();
  const tractor = buildTractor({ M, logoFlat, model: tractorModel, aniso: maxAniso, texW: Q.tex / 2 });
  const trailer = buildTrailer({ M });
  const cargo = buildCargo({ M, aniso: maxAniso });
  trailer.group.add(cargo.group);
  rig.add(tractor.group, trailer.group);
  scene.add(rig);
  const parkedBlue = buildTractor({ M, logoFlat, model: tractorModel, aniso: maxAniso, texW: 1024, paint: 'blue', livery: false, visor: 'ALUGUER' });
  parkedBlue.group.position.set(0.3, 0, -4.7);
  const parkedWhite = buildTractor({ M, logoFlat, model: tractorModel, aniso: maxAniso, texW: 1024 });
  parkedWhite.group.position.set(-0.2, 0, -9.4);
  yard.add(parkedBlue.group, parkedWhite.group);
  progress(0.6);

  // ---------- pós-processamento
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: Q.samples });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(Q.dpr);
  composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.12, 0.4, 1.3);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finalPass = new ShaderPass(FinalShader);
  finalPass.uniforms.vignette.value = 0.16;
  finalPass.uniforms.grain.value = mobile ? 0.014 : 0.018;
  composer.addPass(finalPass);

  // ---------- câmara guiada pelo scroll (n = estrada 0..1, tod = hora do dia 0..1)
  const KF = {
    hero:   { p: [17.5, 1.7, 13.2],   t: [-2.6, 2.5, 0],    px: 0.76, n: 0, tod: 0.02 },
    road:   { p: [6.5, 3.0, 14.5],    t: [-5.0, 2.0, 0],    px: 0.74, n: 1, tod: 0.28 },
    deck0:  { p: [4.5, 11.5, 16.5],   t: [-6.0, 1.4, 0],    px: 0.7, n: 0, tod: 0.38 },
    deck1:  { p: [-1.0, 12.0, 15.5],  t: [-6.8, 1.6, 0],    px: 0.7, n: 0, tod: 0.42 },
    deck2:  { p: [-4.0, 13.0, 17.0],  t: [-7.4, 1.8, 0],    px: 0.7, n: 0, tod: 0.46 },
    deck3:  { p: [-9.0, 12.0, 16.5],  t: [-7.8, 1.8, 0],    px: 0.7, n: 0, tod: 0.5 },
    deck4:  { p: [-13.5, 11.5, 15.5], t: [-8.0, 1.6, 0],    px: 0.7, n: 0, tod: 0.54 },
    fleet:  { p: [31, 2.4, -3.2],     t: [0.5, 2.1, -4.7],  px: 0.73, n: 0, tod: 0.62 },
    chase:  { p: [-30, 6.6, 13.5],    t: [-4.0, 1.8, 0],    px: 0.72, n: 1, tod: 0.8 },
    sunset: { p: [15.5, 1.25, -8.5],  t: [-3.0, 2.4, 0],    px: 0.66, n: 1, tod: 0.97 },
  };
  const KFM = { // telemóvel: camião na metade de cima, cartão em baixo
    hero:   { p: [24, 3.2, 19],       t: [-3.2, 2.0, 0],  py: 0.26 },
    road:   { p: [9, 4.2, 20],        t: [-5.5, 2.0, 0],  py: 0.25 },
    deck0:  { p: [4, 13, 17],         t: [-6.5, 1.5, 0],  py: 0.25 },
    deck1:  { p: [-3, 12.5, 13],      t: [-6.8, 1.6, 0],  py: 0.24 },
    deck2:  { p: [-6.5, 12, 13],      t: [-7.4, 1.8, 0],  py: 0.24 },
    deck3:  { p: [-10, 11.5, 13],     t: [-7.8, 1.8, 0],  py: 0.24 },
    deck4:  { p: [-13.5, 12, 13.5],   t: [-8.0, 1.6, 0],  py: 0.24 },
    fleet:  { p: [40, 3.4, -3.0],     t: [0.5, 2.0, -4.7], py: 0.25 },
    chase:  { p: [-34, 9, 19],        t: [-5.0, 1.8, 0],  py: 0.25 },
    sunset: { p: [19, 1.8, -12],      t: [-3.0, 2.4, 0],  py: 0.25 },
  };
  const sections = $$('[data-cam]');
  const cargoSecs = $$('[data-cargo]');
  let anchors = [], cargoAnchors = [];
  let portrait = innerWidth / innerHeight < 0.9;
  const frame = (name) => {
    const k = KF[name], m = portrait && KFM[name];
    return { p: new THREE.Vector3(...(m ? m.p : k.p)), t: new THREE.Vector3(...(m ? m.t : k.t)), px: portrait ? 0.5 : k.px, py: portrait ? (m.py ?? 0.27) : 0.5, n: k.n, tod: k.tod };
  };
  let frames = [];
  const measure = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    anchors = sections.map((s) => Math.min(max, Math.max(0, s.offsetTop + s.offsetHeight / 2 - innerHeight / 2)));
    anchors[0] = 0;
    cargoAnchors = cargoSecs.map((s) => s.offsetTop - innerHeight * 0.45);
    frames = sections.map((s) => frame(s.dataset.cam));
  };
  measure();

  const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const goal = { p: new THREE.Vector3(), t: new THREE.Vector3(), px: 0.5, py: 0.5, n: 0, tod: 0 };
  const sampleGoal = (y) => {
    let i = 0;
    while (i < anchors.length - 2 && y > anchors[i + 1]) i++;
    const a = frames[i], b = frames[i + 1] || frames[i];
    const span = (anchors[i + 1] ?? anchors[i]) - anchors[i];
    const u = span > 0 ? smooth(0.08, 0.92, (y - anchors[i]) / span) : 0;
    goal.p.lerpVectors(a.p, b.p, u);
    goal.t.lerpVectors(a.t, b.t, u);
    goal.px = a.px + (b.px - a.px) * u;
    goal.py = a.py + (b.py - a.py) * u;
    goal.n = a.n + (b.n - a.n) * u;
    goal.tod = a.tod + (b.tod - a.tod) * (span > 0 ? Math.min(1, Math.max(0, (y - anchors[i]) / span)) : 0);
    // arco suave: afasta a câmara do camião a meio das transições
    const lift = Math.sin(u * Math.PI) * 0.12 * a.p.distanceTo(b.p);
    goal.p.y += lift * 0.35;
    goal.p.add(goal.p.clone().sub(goal.t).setY(0).normalize().multiplyScalar(lift));
    // nunca entrar no camião: distância mínima ao eixo do conjunto
    const cx = Math.min(4.6, Math.max(-14, goal.p.x));
    const dx = goal.p.x - cx, dy = goal.p.y - 2.2, dz = goal.p.z;
    const d = Math.hypot(dx, dy, dz), MIN = 7;
    if (d < MIN) {
      const k = d > 1e-3 ? MIN / d : 0;
      goal.p.set(cx + dx * k, d > 1e-3 ? 2.2 + dy * k : 2.2 + MIN, dz * k);
    }
    goal.p.y = Math.max(0.6, goal.p.y);
  };
  const cur = { p: new THREE.Vector3(), t: new THREE.Vector3(), px: 0.5, py: 0.5, n: 0, tod: 0 };
  const DEBUG = location.search.includes('debug');
  if (DEBUG) window.__cam = { cur, goal, force: null, get anchors() { return anchors; } };
  sampleGoal(scrollY);
  Object.assign(cur, { px: goal.px, py: goal.py, n: goal.n, tod: goal.tod }); cur.p.copy(goal.p); cur.t.copy(goal.t);

  const mouse = new THREE.Vector2();
  if (!touch) addEventListener('pointermove', (e) => { mouse.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); }, { passive: true });

  // ---------- carga: troca com a grua (a anterior sobe, a nova desce para o reboque)
  let cargoIdx = 0;
  const setCargo = (i) => {
    if (i === cargoIdx) return;
    const out = cargo.sets[cargoIdx], inn = cargo.sets[i];
    cargoIdx = i;
    gsap.killTweensOf([out.position, inn.position, inn.rotation]);
    if (reduced) { out.visible = false; inn.visible = true; inn.position.y = 0; return; }
    gsap.to(out.position, { y: 11, duration: 0.6, ease: 'power2.in', onComplete: () => { out.visible = false; } });
    inn.visible = true; inn.position.y = 12; inn.rotation.z = 0.04;
    gsap.to(inn.position, { y: 0, duration: 1.25, delay: 0.25, ease: 'back.out(1.05)' });
    gsap.to(inn.rotation, { z: 0, duration: 1.6, delay: 0.25, ease: 'elastic.out(1, 0.45)' });
  };
  const cargoFor = (y) => { let i = 0; cargoAnchors.forEach((a, k) => { if (y >= a) i = k; }); return i; };

  // ---------- estado do mundo
  const sunCol = new THREE.Color();
  let todNow = -1, nNow = -1;
  const applyWorld = (n, tod) => {
    if (Math.abs(tod - todNow) > 0.0005) {
      todNow = tod;
      const D = timeOfDay(tod);
      sky.material.uniforms.zen.value.copy(D.zen);
      sky.material.uniforms.hor.value.copy(D.hor);
      sky.material.uniforms.sunCol.value.copy(D.sun);
      sky.material.uniforms.sunDir.value.copy(D.dir);
      sun.color.copy(D.sun); sun.intensity = D.key * 0.68;
      sun.position.copy(sun.target.position).addScaledVector(D.dir, 70);
      hemi.color.copy(D.hor).lerp(D.zen, 0.3); hemi.intensity = D.hemi * 0.55;
      scene.fog.color.copy(D.haze);
      scene.environmentIntensity = 0.3 + D.hemi * 0.32;
      const dusk = Math.max(0, (tod - 0.62) / 0.38);
      M.led.emissiveIntensity = 1.2 + dusk * 5; M.red.emissiveIntensity = 0.8 + dusk * 3.5; M.amber.emissiveIntensity = 0.8 + dusk * 2.4;
      renderer.toneMappingExposure = 0.9 + dusk * 0.15;
      sunCol.copy(D.sun);
    }
    if (Math.abs(n - nNow) > 0.0005) {
      nNow = n;
      road.setOpacity(n);
      const k = n * n;
      yard.position.x = -k * 150;
      yard.visible = n < 0.97;
    }
  };

  let W = innerWidth, H = innerHeight;
  const resize = () => {
    W = innerWidth; H = innerHeight;
    const was = portrait;
    portrait = W / H < 0.9;
    camera.aspect = W / H;
    camera.fov = portrait ? 50 : 32;
    camera.updateProjectionMatrix();
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    bloom.setSize(W, H);
    measure();
    if (was !== portrait) { sampleGoal(scrollY); cur.p.copy(goal.p); cur.t.copy(goal.t); cur.px = goal.px; cur.py = goal.py; }
  };
  addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });
  new ResizeObserver(() => { clearTimeout(measure.t); measure.t = setTimeout(measure, 150); }).observe(document.body);

  const applyCamera = () => {
    camera.position.copy(cur.p);
    camera.lookAt(cur.t);
    camera.setViewOffset(W, H, (0.5 - cur.px) * W, (0.5 - cur.py) * H, W, H);
  };

  // ---------- pré-aquecer shaders e texturas antes de mostrar
  applyCamera();
  applyWorld(0.5, 0.5);
  cargo.sets.forEach((s) => { s.visible = true; });
  await renderer.compileAsync(scene, camera);
  progress(0.82);
  for (const name of ['hero', 'road', 'deck2', 'fleet', 'sunset']) {
    const f = frame(name);
    cur.p.copy(f.p); cur.t.copy(f.t); cur.px = f.px; cur.py = f.py;
    applyWorld(f.n, f.tod); applyCamera(); composer.render();
  }
  cargo.sets.forEach((s, i) => { s.visible = i === 0; });
  sampleGoal(scrollY);
  Object.assign(cur, { px: goal.px, py: goal.py, n: goal.n, tod: goal.tod }); cur.p.copy(goal.p); cur.t.copy(goal.t);
  cargoIdx = 0; setCargo(cargoFor(scrollY));
  progress(0.95);

  // ---------- ciclo de render
  const timer = new THREE.Timer();
  const SNAP = location.search.includes('snap'); // testes: câmara sem amortecimento
  timer.connect(document);
  let elapsed = 0, slowFrames = 0, sampled = 0, degraded = false, dist = 0;
  const loop = (ts) => {
    timer.update(ts);
    const dt = Math.min(timer.getDelta(), 0.05);
    elapsed += dt;
    sampleGoal(scrollY);
    if (DEBUG && window.__cam.force) { const f = window.__cam.force; goal.p.set(...f.p); goal.t.set(...f.t); goal.px = f.px ?? 0.5; goal.py = 0.5; goal.n = f.n ?? 0; goal.tod = f.tod ?? 0.1; }
    const k = reduced || SNAP ? 1 : 1 - Math.exp(-Math.min(timer.getDelta(), 0.12) * 3.4);
    cur.p.lerp(goal.p, k); cur.t.lerp(goal.t, k);
    cur.px += (goal.px - cur.px) * k; cur.py += (goal.py - cur.py) * k;
    cur.n += (goal.n - cur.n) * Math.min(1, k * 1.4);
    cur.tod += (goal.tod - cur.tod) * Math.min(1, k * 1.2);
    applyWorld(cur.n, cur.tod);
    setCargo(cargoFor(scrollY));

    const sway = reduced ? 0 : 1;
    camera.position.copy(cur.p);
    camera.position.x += Math.sin(elapsed * 0.35) * 0.06 * sway + mouse.x * 0.45;
    camera.position.y += Math.sin(elapsed * 0.5) * 0.04 * sway - mouse.y * 0.2;
    camera.lookAt(cur.t);
    camera.setViewOffset(W, H, (0.5 - cur.px) * W, (0.5 - cur.py) * H, W, H);

    const speed = cur.n * 22; // m/s
    dist += speed * dt;
    tractor.spin(speed * dt); trailer.spin(speed * dt);
    rig.position.y = cur.n * Math.sin(elapsed * 9) * 0.006;
    road.update(dist);
    ground.tex.offset.x = dist / 20;
    sky.position.copy(camera.position);
    sky.material.uniforms.drift.value = elapsed * 0.004 + dist * 0.0006;
    finalPass.uniforms.time.value = elapsed;

    composer.render(dt);

    if (!degraded && elapsed > 2) {
      sampled++; if (dt > 0.034) slowFrames++;
      if (sampled === 90) {
        if (slowFrames > 45) {
          degraded = true;
          const dpr = Math.max(1, Q.dpr * 0.7);
          renderer.setPixelRatio(dpr); composer.setPixelRatio(dpr); composer.setSize(W, H);
          if (slowFrames > 75) bloom.enabled = false;
        }
        sampled = slowFrames = 0;
        if (elapsed > 12) degraded = true;
      }
    }
  };
  renderer.setAnimationLoop(loop);
  document.addEventListener('visibilitychange', () => { renderer.setAnimationLoop(document.hidden ? null : loop); });
  finishLoading();
}
