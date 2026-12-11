// Trans HM Lda · site (YFX). 3D: three.js r187, PBR + estúdio HDR, sombras, bloom, MSAA, feixes volumétricos e passe de cinema.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { volumeCone, dust, stars, horizonLights, FinalShader } from './fx.js';
import { initMap } from './map.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

// ---------------------------------------------------------------- marca oficial
const BRAND = {
  blue: '#0B65B2', blueLight: '#3A93E6', blueDark: '#084F8C', gray: '#363435', ink: '#0E1116',
  cab: '#F3F4F6', trailer: '#EEF0F3',
  slogan: 'A sua carga, no destino certo.',
  sub: 'Transporte rodoviário de mercadorias · Moçambique',
  plate: 'TRANS HM',
  // número vem do content.json (build.py põe-no numa meta). Vazio = escolher o contacto no WhatsApp.
  whatsapp: document.querySelector('meta[name="x-whatsapp"]')?.content || '',
  name: 'Trans HM Lda',
};

gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
if (reduced) document.body.classList.add('reduced');
let onReady;
const ready = new Promise((r) => { onReady = r; }); // resolve quando o ecrã de carregamento sai

// ================================================================= UI
const nav = $('#nav');
const menu = $('#menu');
const menuBtn = $('#menu-btn');
$('#yr').textContent = new Date().getFullYear();
menuBtn.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', String(open));
});
menu.addEventListener('click', (e) => { if (e.target.closest('a')) { menu.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); } });

let lenis = null;
if (!touch && !reduced) {
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const el = id.length > 1 && document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    if (a.dataset.carga) $('#f-carga').value = a.dataset.carga;
    if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.6 });
    else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  });
});
const bar2 = $('#progress');
const onScrollNav = () => {
  nav.classList.toggle('solid', scrollY > 40);
  const max = document.documentElement.scrollHeight - innerHeight;
  bar2.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
};
addEventListener('scroll', onScrollNav, { passive: true }); onScrollNav();

// brilho que segue o rato nos cartões
document.querySelectorAll('.card').forEach((c) => c.addEventListener('pointermove', (e) => {
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
}));
initMap(reduced);

// separadores Missão / Visão / Valores
{
  const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
  const ink = document.querySelector('.tab-ink');
  const select = (i, focus) => {
    tabs.forEach((t, j) => {
      const on = i === j;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    ink.style.transform = `translateX(calc(${i} * (100% + 4px)))`;
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') select((i + 1) % tabs.length, true);
      if (e.key === 'ArrowLeft') select((i + tabs.length - 1) % tabs.length, true);
    });
  });
}

// visualizador das fotografias da frota
{
  const imgs = [...document.querySelectorAll('.gallery img')];
  const lb = document.getElementById('lightbox');
  if (imgs.length && lb) {
    const big = lb.querySelector('img'), cap = lb.querySelector('figcaption');
    let idx = 0;
    const show = (i) => { idx = (i + imgs.length) % imgs.length; big.src = imgs[idx].dataset.full || imgs[idx].src; big.alt = imgs[idx].alt; cap.textContent = imgs[idx].alt; };
    const open = (i) => { show(i); lb.hidden = false; lenis?.stop(); lb.querySelector('.lb-close').focus(); };
    const close = () => { lb.hidden = true; lenis?.start(); };
    imgs.forEach((im, i) => im.addEventListener('click', () => open(i)));
    lb.querySelector('.lb-close').addEventListener('click', close);
    lb.querySelector('.lb-prev').addEventListener('click', () => show(idx - 1));
    lb.querySelector('.lb-next').addEventListener('click', () => show(idx + 1));
    lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
    addEventListener('keydown', (e) => {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(idx + 1);
      if (e.key === 'ArrowLeft') show(idx - 1);
    });
  }
}

// títulos: cada palavra sobe de dentro de uma máscara, linha a linha
const splitWords = (el) => {
  const label = el.textContent.replace(/\s+/g, ' ').trim();
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 1) { walk(n); return; }
      if (n.nodeType !== 3) return;
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(' '); return; }
        const w = document.createElement('span'); w.className = 'w';
        const i = document.createElement('span'); i.className = 'wi'; i.textContent = part;
        w.append(i); frag.append(w);
      });
      n.replaceWith(frag);
    });
  };
  walk(el);
  el.setAttribute('aria-label', label);
  [...el.children].forEach((c) => c.setAttribute('aria-hidden', 'true'));
  el.classList.remove('reveal'); el.classList.add('split');
  return [...el.querySelectorAll('.wi')];
};
const riseWords = (tl, wis, at) => {
  const tops = wis.map((w) => Math.round(w.parentElement.offsetTop));
  const lines = [...new Set(tops)].sort((a, b) => a - b);
  let line = -1, n = 0;
  wis.forEach((w, i) => {
    const li = lines.indexOf(tops[i]);
    if (li !== line) { line = li; n = 0; }
    tl.to(w, { yPercent: 0, rotate: 0, duration: 1.2, ease: 'expo.out' }, at + li * 0.13 + n++ * 0.04);
  });
};

if (!reduced) {
  document.querySelectorAll('.sec, .final').forEach((sec) => {
    const heads = [...sec.querySelectorAll('h1.reveal, h2.reveal')].map(splitWords);
    heads.forEach((wis) => gsap.set(wis, { yPercent: 118, rotate: 4 }));
    const items = [...sec.querySelectorAll(':scope .reveal:not(.mapcard)')];
    const hero = sec.id === 'inicio';
    const tl = gsap.timeline(hero ? { paused: true } : { scrollTrigger: { trigger: sec, start: 'top 68%', once: true } });
    let at = 0;
    if (items[0]?.classList.contains('eyebrow')) { tl.to(items.shift(), { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' }, 0); at = 0.08; }
    heads.forEach((wis) => riseWords(tl, wis, at));
    if (items.length) tl.to(items, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.09 }, at + (heads.length ? 0.3 : 0));
    if (hero) ready.then(() => tl.delay(0.15).play());
  });
  const mc = document.querySelector('.rotas .mapcard');
  if (mc) gsap.to(mc, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: mc, start: 'top 68%', once: true } });

  // botões magnéticos: seguem ligeiramente o cursor e voltam com mola
  if (!touch) document.querySelectorAll('.btn').forEach((b) => {
    const xTo = gsap.quickTo(b, 'x', { duration: 0.45, ease: 'power3.out' });
    const yTo = gsap.quickTo(b, 'y', { duration: 0.45, ease: 'power3.out' });
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.26);
      yTo((e.clientY - r.top - r.height / 2) * 0.4);
    });
    b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1, 0.42)', overwrite: true }));
  });
}

// vídeos da frota: tocam (sem som) só quando estão visíveis
document.querySelectorAll('.gallery video').forEach((vd) => {
  if (reduced) { vd.controls = true; return; }
  new IntersectionObserver(([e]) => { if (e.isIntersecting) { vd.preload = 'auto'; vd.play().catch(() => {}); } else vd.pause(); }, { threshold: 0.35 }).observe(vd);
  vd.addEventListener('click', () => { vd.muted = !vd.muted; vd.closest('.ph').classList.toggle('sound', !vd.muted); });
});

// formulário → WhatsApp
$('#quote').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = (id) => $('#f-' + id).value.trim();
  const note = $('#f-note');
  const miss = [['nome', 'o nome'], ['carga', 'o tipo de carga'], ['origem', 'a origem'], ['destino', 'o destino']].filter(([k]) => !v(k));
  if (miss.length) {
    note.textContent = 'Falta preencher ' + miss.map((m) => m[1]).join(', ') + '.';
    note.className = 'err';
    $('#f-' + miss[0][0]).focus();
    return;
  }
  const date = v('data') ? new Date(v('data') + 'T12:00').toLocaleDateString('pt-PT') : '';
  const lines = [`Olá ${BRAND.name}! Gostaria de pedir uma cotação.`, '',
    'Nome: ' + v('nome'), v('empresa') && 'Empresa: ' + v('empresa'), v('nuit') && 'NUIT: ' + v('nuit'), v('tel') && 'Telefone: ' + v('tel'), v('mail') && 'Email: ' + v('mail'), 'Carga: ' + v('carga'),
    'Origem: ' + v('origem'), 'Destino: ' + v('destino'), date && 'Data: ' + date,
    v('peso') && 'Peso/volume: ' + v('peso'), v('obs') && 'Observações: ' + v('obs')].filter((x) => x !== false && x !== '');
  const text = encodeURIComponent(lines.join('\n'));
  const url = BRAND.whatsapp ? `https://wa.me/${BRAND.whatsapp}?text=${text}` : `https://api.whatsapp.com/send?text=${text}`;
  note.textContent = 'A abrir o WhatsApp…'; note.className = '';
  window.open(url, '_blank', 'noopener');
});

// ================================================================= 3D
const loader = $('#loader');
const bar = $('#load-bar');
const progress = (p) => { bar.style.width = Math.round(p * 100) + '%'; };
const T0 = performance.now();
const finishLoading = () => {
  progress(1);
  // deixa a animação do logótipo terminar antes de abrir o site
  const wait = Math.max(250, 2300 - (performance.now() - T0));
  setTimeout(() => { loader.classList.add('done'); ScrollTrigger.refresh(); onReady(); }, wait);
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
  document.documentElement.classList.add('no-gl');
  document.body.classList.add('no-gl');
  finishLoading();
}

if (renderer) start().catch((err) => {
  console.error(err);
  document.body.classList.add('no-gl');
  finishLoading();
});

async function start() {
  progress(0.08);
  renderer.setPixelRatio(Q.dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const maxAniso = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(mobile ? 48 : 32, innerWidth / innerHeight, 0.1, 500);

  // ---------- ambiente HDR de estúdio (softboxes) → reflexos na pintura e nos cromados
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(makeStudioEnv(), 0.03).texture;
  pmrem.dispose();

  // ---------- fundo (estúdio ↔ fim de tarde na estrada)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      night: { value: 0 },
      sTop: { value: new THREE.Color('#050608') }, sMid: { value: new THREE.Color('#171a20') }, sBot: { value: new THREE.Color('#0c0e12') },
      dTop: { value: new THREE.Color('#03070f') }, dHor: { value: new THREE.Color('#1e4f8a') }, dBot: { value: new THREE.Color('#0a0d13') },
      hill: { value: new THREE.Color('#05070b') },
    },
    vertexShader: `varying vec3 vDir; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vDir = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float night; uniform vec3 sTop,sMid,sBot,dTop,dHor,dBot,hill; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = d.y; float az = atan(d.z, d.x);
        vec3 studio = mix(sMid, sTop, smoothstep(0.02, 0.55, h));
        float glow = pow(max(dot(normalize(d.xz), normalize(vec2(-0.55, -1.0))), 0.0), 3.0) * (1.0 - smoothstep(0.0, 0.35, h));
        studio += vec3(0.10, 0.42, 1.0) * glow * 0.11;
        studio = mix(sBot, studio, smoothstep(-0.04, 0.10, h));
        vec3 dusk = mix(dHor, dTop, pow(smoothstep(0.0, 0.42, h), 0.6));
        float sun = pow(max(dot(d, normalize(vec3(0.95, 0.03, -0.32))), 0.0), 14.0);
        dusk += vec3(1.0, 0.5, 0.22) * sun * 0.55 * (1.0 - smoothstep(0.0, 0.2, h));
        dusk += vec3(0.25, 0.5, 1.0) * pow(1.0 - abs(h), 24.0) * 0.18;
        float ridge = 0.018 + 0.03 * abs(sin(az * 2.3) + 0.55 * sin(az * 6.7 + 1.3) + 0.25 * sin(az * 17.0 + 0.4));
        dusk = mix(dusk, hill, step(h, ridge) * step(-0.02, h));
        dusk = mix(dBot, dusk, smoothstep(-0.03, 0.0, h));
        gl_FragColor = vec4(mix(studio, dusk, night), 1.0); }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  const starField = stars(mobile ? 700 : 1400, 180);
  sky.add(starField);
  const city = horizonLights(mobile ? 260 : 520);
  scene.add(city);
  const FOG_STUDIO = new THREE.Color('#0c0e12');
  const FOG_ROAD = new THREE.Color('#0f1724');
  scene.fog = new THREE.Fog(FOG_STUDIO.clone(), 28, 95);

  // ---------- luzes
  const hemi = new THREE.HemisphereLight('#9fb2c8', '#0a0a0a', 0.35);
  scene.add(hemi);
  const key = new THREE.SpotLight('#fff6ea', 3.6, 0, 0.74, 0.8, 0);
  key.position.set(7, 20, 9);
  key.target.position.set(-5.5, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(Q.shadow, Q.shadow);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 3;
  key.shadow.camera.near = 8; key.shadow.camera.far = 45;
  scene.add(key, key.target);
  const beam = new THREE.SpotLight('#eef4ff', 0, 0, 0.42, 0.55, 0);
  beam.position.set(3.4, 1.6, 0);
  beam.target.position.set(30, 0, 0);
  scene.add(beam, beam.target);

  // candeeiro de rua que "passa" pelo camião à noite (luz quente a varrer a pintura)
  const street = new THREE.PointLight('#ffcf8a', 0, 26, 2);
  street.position.set(0, 8.6, 6);
  scene.add(street);

  // feixe de luz visível no estúdio + poeira a flutuar
  const keyCone = volumeCone({ length: 25, radius: 6.8, color: '#cfe2ff', opacity: 0.075 });
  keyCone.aim(new THREE.Vector3(5.5, 19, 7.5), new THREE.Vector3(-1.5, 0, 0));
  scene.add(keyCone);
  const motes = dust(mobile ? 260 : 520, [-12, 0.2, -5, 6, 9, 6]);
  scene.add(motes);
  // feixes dos faróis à noite
  const headBeams = [1, -1].map((s) => {
    const c = volumeCone({ length: 26, radius: 3.6, color: '#dfeaff', opacity: 0.0 });
    c.aim(new THREE.Vector3(2.98, 1.66, s * 0.95), new THREE.Vector3(28, 0.2, s * 2.2));
    scene.add(c);
    return c;
  });

  progress(0.18);
  await Promise.all([document.fonts.load('800 100px Archivo'), document.fonts.load('600 40px Archivo')]).catch(() => {});
  const [logoDark, logoWhite, mark] = await Promise.all([
    loadSVG('assets/logo.svg', 2064, 932), loadSVG('assets/logo-branco.svg', 2064, 932), loadSVG('assets/mark.svg', 512, 512),
  ]);
  progress(0.4);

  // ---------- chão de estúdio + estrada
  const floorMat = new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.42, metalness: 0, envMapIntensity: 0.5, transparent: true });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(120, 72), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const road = makeRoad(maxAniso);
  scene.add(road.group);

  // ---------- camião
  const truck = await buildTruck({ logoDark, logoWhite, mark, maxAniso });
  scene.add(truck.group);
  if (location.search.includes('debug')) window.__truck = truck;
  progress(0.62);

  // ---------- pós-processamento: MSAA em HDR → bloom → tone mapping ACES
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: Q.samples });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(Q.dpr);
  composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.5, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finalPass = new ShaderPass(FinalShader);
  if (mobile) { finalPass.uniforms.ca.value = 0; finalPass.uniforms.grain.value = 0.022; }
  composer.addPass(finalPass);

  // ---------- câmara guiada pelo scroll
  const KF = {
    hero:   { p: [14.6, 1.45, 5.3],  t: [0.6, 2.2, 0],   px: 0.735, n: 0 },
    side:   { p: [-2.0, 3.0, 38],    t: [-5.5, 2.2, 0],  px: 0.265, n: 0 },
    detail: { p: [6.9, 0.95, 3.3],   t: [2.5, 1.65, 0.3], px: 0.69, n: 0 },
    road:   { p: [13.5, 2.3, 8.4],   t: [-1.5, 2.1, 0],  px: 0.66, n: 1 },
    aerial: { p: [24, 16, 15],       t: [-5.0, 0.6, 1.2], px: 0.5, n: 1 },
    wheels: { p: [3.4, 1.9, 14.5],   t: [0.6, 2.05, 0],  px: 0.68, n: 1 },
    chase:  { p: [-24, 6.5, 13],     t: [-5.0, 1.6, 0],  px: 0.68, n: 1 },
    rear:   { p: [-31, 2.7, 6.2],    t: [-11.5, 2.3, 0.6], px: 0.72, n: 1 },
  };
  const KFM = { // telemóvel: camião na metade de cima
    hero:   { p: [17.5, 2.6, 12.5],  t: [-1.4, 2.0, 0], py: 0.24 },
    side:   { p: [-3.5, 3.2, 31],    t: [-6.6, 2.4, 0] },
    detail: { p: [8.0, 1.3, 5.2],    t: [2.2, 1.7, 0.2] },
    road:   { p: [15, 2.8, 10.5],    t: [-2.5, 2.2, 0] },
    aerial: { p: [26, 19, 16],       t: [-5.0, 0.6, 1.2], py: 0.22 },
    wheels: { p: [1.5, 2.4, 17],     t: [-1.2, 2.1, 0] },
    chase:  { p: [-26, 9, 18],       t: [-6.0, 1.8, 0] },
    rear:   { p: [-27, 2.8, 13],     t: [-8.5, 2.4, 0] },
  };
  const sections = [...document.querySelectorAll('[data-cam]')];
  let anchors = [];
  let portrait = innerWidth / innerHeight < 0.9;
  const frame = (name) => {
    const k = KF[name];
    const m = portrait && KFM[name];
    return { p: new THREE.Vector3(...(m ? m.p : k.p)), t: new THREE.Vector3(...(m ? m.t : k.t)), px: portrait ? 0.5 : k.px, py: portrait ? (m.py ?? 0.3) : 0.5, n: k.n };
  };
  let frames = [];
  const measure = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    anchors = sections.map((s) => Math.min(max, Math.max(0, s.offsetTop + s.offsetHeight / 2 - innerHeight / 2)));
    anchors[0] = 0;
    frames = sections.map((s) => frame(s.dataset.cam));
  };
  measure();

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const goal = { p: new THREE.Vector3(), t: new THREE.Vector3(), px: 0.5, py: 0.5, n: 0 };
  const sampleGoal = (y) => {
    let i = 0;
    while (i < anchors.length - 2 && y > anchors[i + 1]) i++;
    const a = frames[i], b = frames[i + 1] || frames[i];
    const span = (anchors[i + 1] ?? anchors[i]) - anchors[i];
    const u = span > 0 ? smooth(0.1, 0.9, (y - anchors[i]) / span) : 0;
    goal.p.lerpVectors(a.p, b.p, u);
    goal.t.lerpVectors(a.t, b.t, u);
    goal.px = a.px + (b.px - a.px) * u;
    goal.py = a.py + (b.py - a.py) * u;
    goal.n = a.n + (b.n - a.n) * u;
    // arco suave: afasta a câmara do camião a meio das transições (não atravessa o modelo)
    const lift = Math.sin(u * Math.PI) * 0.12 * a.p.distanceTo(b.p);
    goal.p.y += lift * 0.35;
    const out = goal.p.clone().sub(goal.t).setY(0).normalize().multiplyScalar(lift);
    goal.p.add(out);
    // nunca passar por dentro nem rente ao camião: distância mínima ao eixo do conjunto
    const cx = Math.min(3.2, Math.max(-14.2, goal.p.x));
    const dx = goal.p.x - cx, dy = goal.p.y - 2.2, dz = goal.p.z;
    const d = Math.hypot(dx, dy, dz), MIN = 7.5;
    if (d < MIN) {
      const k = d > 1e-3 ? MIN / d : 0;
      goal.p.set(cx + dx * k, d > 1e-3 ? 2.2 + dy * k : 2.2 + MIN, dz * k);
    }
  };
  const cur = { p: new THREE.Vector3(), t: new THREE.Vector3(), px: 0.5, py: 0.5, n: 0 };
  if (location.search.includes('debug')) window.__cam = { cur, goal, get anchors() { return anchors; }, get frames() { return frames; } };
  sampleGoal(scrollY);
  cur.p.copy(goal.p); cur.t.copy(goal.t); cur.px = goal.px; cur.py = goal.py; cur.n = goal.n;

  const mouse = new THREE.Vector2();
  if (!touch) addEventListener('pointermove', (e) => { mouse.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); }, { passive: true });

  let W = innerWidth, H = innerHeight;
  const applyCamera = () => {
    camera.position.copy(cur.p);
    camera.lookAt(cur.t);
    camera.setViewOffset(W, H, (0.5 - cur.px) * W, (0.5 - cur.py) * H, W, H);
  };

  // ---------- noite: estúdio → estrada
  const KEY_DAY = new THREE.Color('#fff6ea'), KEY_NIGHT = new THREE.Color('#9fb8ff');
  const flash = { v: 0 }; // faróis a piscar quando o site abre
  const setNight = (n) => {
    sky.material.uniforms.night.value = n;
    floorMat.opacity = 1 - n;
    floor.visible = n < 0.999;
    road.setOpacity(n);
    scene.fog.color.lerpColors(FOG_STUDIO, FOG_ROAD, n);
    scene.fog.near = 28 + n * 12; scene.fog.far = 95 + n * 110;
    scene.environmentIntensity = 1.15 - n * 0.6;
    key.intensity = 3.6 - n * 2.5;
    street.intensity = n * 140;
    key.color.lerpColors(KEY_DAY, KEY_NIGHT, n);
    hemi.intensity = 0.35 - n * 0.15;
    beam.intensity = n * 9;
    truck.setLights(0.35 + n * 0.65 + flash.v * 1.3);
    keyCone.material.uniforms.opacity.value = 0.075 * (1 - n);
    keyCone.visible = n < 0.995;
    motes.material.uniforms.opacity.value = 0.55 * (1 - n);
    motes.visible = n < 0.995;
    headBeams.forEach((b) => { b.material.uniforms.opacity.value = 0.16 * n; b.visible = n > 0.005; });
    starField.material.opacity = n * 0.95;
    city.material.opacity = n;
    city.visible = n > 0.005;
  };

  const resize = () => {
    W = innerWidth; H = innerHeight;
    const wasPortrait = portrait;
    portrait = W / H < 0.9;
    camera.aspect = W / H;
    camera.fov = portrait ? 48 : 32;
    camera.updateProjectionMatrix();
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    bloom.setSize(W, H);
    measure();
    if (wasPortrait !== portrait) { sampleGoal(scrollY); cur.p.copy(goal.p); cur.t.copy(goal.t); cur.px = goal.px; cur.py = goal.py; }
  };
  addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });
  new ResizeObserver(() => { clearTimeout(measure.t); measure.t = setTimeout(measure, 150); }).observe(document.body);

  // ---------- pré-aquecer: compila todos os shaders e envia texturas e sombras para a GPU antes de mostrar
  applyCamera();
  setNight(0.5);
  await renderer.compileAsync(scene, camera);
  progress(0.82);
  for (const name of ['hero', 'road', 'aerial', 'wheels', 'chase']) {
    const f = frame(name);
    cur.p.copy(f.p); cur.t.copy(f.t); cur.px = f.px; cur.py = f.py;
    setNight(f.n); applyCamera(); composer.render();
  }
  sampleGoal(scrollY);
  cur.p.copy(goal.p); cur.t.copy(goal.t); cur.px = goal.px; cur.py = goal.py; cur.n = goal.n;
  setNight(cur.n);
  progress(0.95);

  // ---------- ciclo de render
  const timer = new THREE.Timer();
  const SNAP = location.search.includes('snap'); // testes: câmara sem amortecimento
  timer.connect(document);
  let elapsed = 0, slowFrames = 0, sampled = 0, degraded = false, dist = 0;
  // mola criticamente amortecida (SmoothDamp): arranca e trava suave, sem solavancos ao começar a rolar
  const vel = { p: new THREE.Vector3(), t: new THREE.Vector3(), px: 0, py: 0 };
  const damp = (c, g, v, st, h) => {
    const o = 2 / st, x = o * h, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const ch = c - g, tmp = (v + o * ch) * h;
    return [g + (ch + tmp) * e, (v - o * tmp) * e];
  };
  const dampV = (c, g, v, st, h) => { for (const a of ['x', 'y', 'z']) [c[a], v[a]] = damp(c[a], g[a], v[a], st, h); };
  const mouseS = new THREE.Vector2(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), away = new THREE.Vector3();
  let bank = 0, lastSpeed = 0, accS = 0, cabP = 0, cabV = 0;
  // entrada: a câmara aproxima-se do camião quando o ecrã de carregamento sai
  const intro = { v: SNAP || reduced || scrollY > innerHeight * 0.5 ? 0 : 1 };
  if (location.search.includes('debug')) window.__intro = intro;
  ready.then(() => {
    if (intro.v) gsap.to(intro, { v: 0, duration: 3, ease: 'power3.out' });
    if (!reduced) gsap.timeline({ delay: 1.1 }).to(flash, { v: 1, duration: 0.07 }).to(flash, { v: 0, duration: 0.14 }).to(flash, { v: 1, duration: 0.07 }).to(flash, { v: 0, duration: 0.6, ease: 'power2.out' });
  });
  const loop = (ts) => {
    timer.update(ts);
    const dt = Math.min(timer.getDelta(), 0.05);
    const h = Math.min(timer.getDelta(), 0.12);
    elapsed += dt;
    sampleGoal(scrollY);
    if (reduced || SNAP) {
      cur.p.copy(goal.p); cur.t.copy(goal.t); cur.px = goal.px; cur.py = goal.py;
    } else {
      dampV(cur.p, goal.p, vel.p, 0.5, h); dampV(cur.t, goal.t, vel.t, 0.5, h);
      [cur.px, vel.px] = damp(cur.px, goal.px, vel.px, 0.55, h);
      [cur.py, vel.py] = damp(cur.py, goal.py, vel.py, 0.55, h);
    }
    cur.n += (goal.n - cur.n) * (reduced || SNAP ? 1 : Math.min(1, (1 - Math.exp(-h * 3.4)) * 1.4));
    setNight(cur.n);

    // vida subtil: respiração da câmara + paralaxe do rato (suavizada)
    const sway = reduced ? 0 : 1;
    mouseS.lerp(mouse, 1 - Math.exp(-h * 3));
    camera.position.copy(cur.p);
    camera.position.x += Math.sin(elapsed * 0.35) * 0.06 * sway + mouseS.x * 0.5;
    camera.position.y += Math.sin(elapsed * 0.5) * 0.04 * sway - mouseS.y * 0.25;
    if (intro.v > 0) {
      away.copy(cur.p).sub(cur.t).normalize();
      camera.position.addScaledVector(away, intro.v * 7).y += intro.v * 1.4;
    }
    camera.lookAt(cur.t);
    // inclinação de drone nas transições: a câmara "deita" um pouco para o lado para onde se move
    fwd.copy(cur.t).sub(cur.p).normalize();
    right.crossVectors(fwd, UP).normalize();
    const bankGoal = reduced ? 0 : THREE.MathUtils.clamp(-vel.p.dot(right) * 0.0028, -0.035, 0.035) - intro.v * 0.04;
    bank += (bankGoal - bank) * (1 - Math.exp(-h * 4));
    camera.rotateZ(bank);
    camera.setViewOffset(W, H, (0.5 - cur.px) * W, (0.5 - cur.py) * H, W, H);

    // reflexos a passar pela pintura (rotação lenta do estúdio)
    scene.environmentRotation.y = elapsed * 0.06;

    const speed = cur.n * 23; // m/s
    dist += speed * dt;
    truck.spin(speed * dt);
    truck.group.position.y = cur.n * Math.sin(elapsed * 9) * 0.006; // vibração na estrada
    // cabine sobre a suspensão: recua ao acelerar, mergulha ao travar, balança na estrada
    if (!reduced) {
      const acc = dt > 0 ? (speed - lastSpeed) / dt : 0; lastSpeed = speed;
      accS += (acc - accS) * (1 - Math.exp(-dt * 6));
      const pitchGoal = THREE.MathUtils.clamp(accS * 0.0016, -0.013, 0.013) + cur.n * Math.sin(elapsed * 1.7) * 0.0022;
      cabV += ((pitchGoal - cabP) * 60 - cabV * 9) * dt; cabP += cabV * dt;
      truck.setCab(cabP, cur.n * (Math.sin(elapsed * 1.13) * 0.0035 + Math.sin(elapsed * 2.71 + 1) * 0.0016));
    }
    road.update(dist);
    street.position.set(road.nearest.x, 8.6, road.nearest.z);
    sky.position.copy(camera.position);
    keyCone.material.uniforms.time.value = elapsed;
    headBeams.forEach((b) => { b.material.uniforms.time.value = elapsed; });
    motes.material.uniforms.time.value = elapsed;
    motes.material.uniforms.scale.value = renderer.getPixelRatio() * (portrait ? 0.8 : 1);
    finalPass.uniforms.time.value = elapsed;

    composer.render(dt);

    // qualidade adaptativa: se o aparelho não aguenta, baixa a resolução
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
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) renderer.setAnimationLoop(null);
    else renderer.setAnimationLoop(loop);
  });
  finishLoading();
}

// ================================================================= helpers
async function loadSVG(url, w, h) {
  const txt = await (await fetch(url)).text();
  const sized = txt.replace('<svg ', `<svg width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" `);
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }));
  await img.decode();
  return img;
}

function canvasTex(w, h, draw, aniso = 8) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function setFont(g, weight, px, stretch = 'expanded') {
  g.font = `${weight} ${px}px Archivo, system-ui, sans-serif`;
  if ('fontStretch' in g) g.fontStretch = stretch;
}

function drawContain(g, img, x, y, w, h) {
  const r = Math.min(w / img.width, h / img.height);
  const dw = img.width * r, dh = img.height * r;
  g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function makeStudioEnv() {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(44, 22, 44), new THREE.MeshBasicMaterial({ color: '#0b0c0e', side: THREE.BackSide }));
  room.position.y = 9;
  s.add(room);
  const panel = (w, h, color, i, pos, lookAt) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...lookAt);
    s.add(m);
  };
  panel(18, 5, '#ffffff', 4.2, [0, 19.5, 0], [0, 0, 0]);          // softbox de teto
  panel(30, 1.6, '#ffffff', 2.6, [0, 6.5, 21.5], [0, 6.5, 0]);    // faixa lateral (risco de luz na pintura)
  panel(30, 1.0, '#ffffff', 1.6, [0, 3.2, 21.5], [0, 3.2, 0]);
  panel(30, 1.4, '#ffffff', 1.4, [0, 7.0, -21.5], [0, 7, 0]);
  panel(1.6, 12, '#ffffff', 2.2, [21.5, 7, 4], [0, 7, 4]);        // tira vertical à frente
  panel(1.6, 12, '#ffffff', 1.2, [21.5, 7, -6], [0, 7, -6]);
  panel(26, 1.2, BRAND.blueLight, 2.6, [-21.5, 4.5, 0], [0, 4.5, 0]); // contraluz azul da marca
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), new THREE.MeshBasicMaterial({ color: '#16181b' }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.5;
  s.add(floor);
  return s;
}

// ---------------------------------------------------------------- estrada
function makeRoad(aniso) {
  const group = new THREE.Group();
  const asphalt = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#1d1f23'; g.fillRect(0, 0, w, h);
    const img = g.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 26;
      img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = 'rgba(120,105,85,.16)'; g.fillRect(0, 0, w, h * 0.226); g.fillRect(0, h * 0.774, w, h * 0.226); // bermas
    g.fillStyle = 'rgba(0,0,0,.2)';
    for (const c of [0.368, 0.632]) { g.fillRect(0, h * (c - 0.07), w, h * 0.035); g.fillRect(0, h * (c + 0.035), w, h * 0.035); } // trilhos dos pneus
    g.fillStyle = '#e9e6dc';
    g.fillRect(0, h * 0.226, w, h * 0.011); g.fillRect(0, h * 0.763, w, h * 0.011); // linhas de berma
    g.fillStyle = '#f2f0e8';
    g.fillRect(0, h * 0.4945, w * 0.5, h * 0.011); // tracejado central
  }, aniso);
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.repeat.set(36, 1);
  const roadMat = new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.82, metalness: 0, transparent: true, opacity: 0 });
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(360, 14), roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(-20, 0.012, 1.85);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  const groundMat = new THREE.MeshStandardMaterial({ color: '#16130f', roughness: 1, transparent: true, opacity: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.004;
  group.add(ground);

  // candeeiros de estrada (instanciados) com halo no asfalto
  const N = 12, SP = 30;
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2a2e35', roughness: 0.5, metalness: 0.6, transparent: true, opacity: 0 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffcf8a', emissiveIntensity: 0, transparent: true, opacity: 0 });
  const poleGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.09, 0.13, 9, 10).translate(0, 4.5, 0),
    new THREE.BoxGeometry(0.1, 0.1, 2.6).translate(0, 8.95, 1.25),
  ]);
  const headGeo = new THREE.BoxGeometry(0.34, 0.1, 0.8).translate(0, 8.86, 2.45);
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, N);
  const heads = new THREE.InstancedMesh(headGeo, headMat, N);
  const poolTex = canvasTex(256, 256, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,214,150,.32)'); r.addColorStop(0.45, 'rgba(255,190,120,.12)'); r.addColorStop(1, 'rgba(255,180,110,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: true });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), poolMat, N);
  [poles, heads, pools].forEach((m) => { m.frustumCulled = false; group.add(m); });
  poles.castShadow = true;
  const base = [];
  for (let i = 0; i < N; i++) base.push({ x: -170 + i * SP, side: i % 2 ? 1 : -1 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  // olhos-de-gato no asfalto (brilham com os faróis) e rail de proteção
  const studGeo = new THREE.BoxGeometry(0.16, 0.035, 0.1);
  const studW = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#f4f8ff', emissiveIntensity: 0, transparent: true, opacity: 0 });
  const studA = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffb02e', emissiveIntensity: 0, transparent: true, opacity: 0 });
  const SN = 30, SS = 8, SL = SN * SS;
  const studsC = new THREE.InstancedMesh(studGeo, studW, SN);
  const studsE = new THREE.InstancedMesh(studGeo, studA, SN * 2);
  const railMat = new THREE.MeshStandardMaterial({ color: '#8d959e', roughness: 0.35, metalness: 0.9, transparent: true, opacity: 0 });
  const rail = new THREE.Mesh(new THREE.BoxGeometry(420, 0.3, 0.05), railMat);
  rail.position.set(-20, 0.72, -4.3);
  const PN = 60, PS = 4, PL = PN * PS;
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.78, 0.1).translate(0, 0.39, 0), railMat, PN);
  const reflMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffb02e', emissiveIntensity: 0, transparent: true, opacity: 0 });
  const refl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.08, 0.06).translate(0, 0.62, 0.08), reflMat, PN / 2);
  [studsC, studsE, posts, refl].forEach((m) => { m.frustumCulled = false; group.add(m); });
  group.add(rail);
  const nearest = { x: 0, z: 0 };
  const update = (dist) => {
    const L = N * SP;
    let bestD = 1e9;
    for (let i = 0; i < SN; i++) {
      const x = ((i * SS - dist) % SL + SL) % SL - 120;
      m4.makeTranslation(x, 0.02, 1.85); studsC.setMatrixAt(i, m4);
      m4.makeTranslation(x + 2, 0.02, -1.95); studsE.setMatrixAt(i * 2, m4);
      m4.makeTranslation(x + 2, 0.02, 5.65); studsE.setMatrixAt(i * 2 + 1, m4);
    }
    for (let i = 0; i < PN; i++) {
      const x = ((i * PS - dist) % PL + PL) % PL - 120;
      m4.makeTranslation(x, 0, -4.3 - 0.08); posts.setMatrixAt(i, m4);
      if (i % 2 === 0) refl.setMatrixAt(i / 2, m4);
    }
    studsC.instanceMatrix.needsUpdate = studsE.instanceMatrix.needsUpdate = posts.instanceMatrix.needsUpdate = refl.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < N; i++) {
      const b = base[i];
      let x = ((b.x - dist) % L + L) % L - 170;
      const z = 1.85 + b.side * 9;
      q.setFromAxisAngle(up, b.side > 0 ? Math.PI : 0);
      m4.compose(v.set(x, 0, z), q, s1);
      poles.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
      m4.compose(v.set(x, 0.02, z - b.side * 2.45), q, s1);
      pools.setMatrixAt(i, m4);
      const dd = Math.abs(x + 5);
      if (dd < bestD) { bestD = dd; nearest.x = x; nearest.z = z - b.side * 2.45; }
    }
    poles.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = pools.instanceMatrix.needsUpdate = true;
    asphalt.offset.x = dist / 10;
  };
  update(0);
  const setOpacity = (n) => {
    group.visible = n > 0.002;
    roadMat.opacity = n; groundMat.opacity = n; poleMat.opacity = n; headMat.opacity = n;
    headMat.emissiveIntensity = n * 6; poolMat.opacity = n;
    studW.opacity = studA.opacity = reflMat.opacity = railMat.opacity = n;
    studW.emissiveIntensity = n * 3.2; studA.emissiveIntensity = n * 3.0; reflMat.emissiveIntensity = n * 2.6;
  };
  return { group, update, setOpacity, nearest };
}

// ---------------------------------------------------------------- camião
async function buildTruck({ logoDark, logoWhite, mark, maxAniso }) {
  // Modelo feito no Blender (truck.glb): geometria com chanfros, piso dos pneus, jantes detalhadas
  // e oclusão ambiente pré-calculada em cada vértice (COLOR_0).
  const group = new THREE.Group();
  const P = (o) => new THREE.MeshPhysicalMaterial({ fog: false, ...o });
  const S = (o) => new THREE.MeshStandardMaterial({ fog: false, ...o });
  const M = {
    paint: P({ color: BRAND.cab, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 }),
    blue: P({ color: BRAND.blue, roughness: 0.26, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03 }),
    dark: P({ color: '#16191e', roughness: 0.34, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06 }),
    trailer: P({ color: BRAND.trailer, roughness: 0.4, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.12 }),
    glass: P({ color: '#04070b', roughness: 0.02, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.8 }),
    chrome: S({ color: '#ffffff', roughness: 0.06, metalness: 1 }),
    alu: S({ color: '#c6cbd2', roughness: 0.28, metalness: 1 }),
    plastic: S({ color: '#17191d', roughness: 0.62, metalness: 0 }),
    chassis: S({ color: '#1c1f25', roughness: 0.55, metalness: 0.4 }),
    rubber: S({ color: '#0f1011', roughness: 0.86, metalness: 0 }),
    rimdark: S({ color: '#2a2e33', roughness: 0.45, metalness: 0.6 }),
    led: S({ color: '#000000', emissive: '#e8f1ff', emissiveIntensity: 3 }),
    red: S({ color: '#200302', emissive: '#ff1d12', emissiveIntensity: 1.4 }),
    amber: S({ color: '#201002', emissive: '#ff9c1a', emissiveIntensity: 1.2 }),
  };
  const HALF = Math.PI / 2;

  // ===== grafismos (texturas nítidas desenhadas a partir do SVG)
  const texW = Q.tex, texH = Math.round(texW * 2.42 / 12.8);
  // fita com espessura variável ao longo de uma curva (traço "caligráfico" como as linhas do logótipo)
  const ribbon = (g, pts, width) => {
    const L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const wv = width(i / (pts.length - 1)) / 2;
      L.push([pts[i][0] - ty * wv, pts[i][1] + tx * wv]); R.push([pts[i][0] + ty * wv, pts[i][1] - tx * wv]);
    }
    g.beginPath(); g.moveTo(...L[0]); for (const q of L) g.lineTo(...q); for (const q of R.reverse()) g.lineTo(...q); g.closePath(); g.fill();
  };
  const bez = (p0, p1, p2, p3, n = 160) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
  });
  const sideTex = (front) => canvasTex(texW, texH, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#fbfcfd'); grd.addColorStop(1, '#e8ebef');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.save();
    if (front < 0) { g.translate(w, 0); g.scale(-1, 1); } // os motivos apontam sempre para a cabina
    const P2 = (x, y) => [x * w, y * h];
    // arcos azuis a varrer para a frente (eco das linhas do camião do logótipo)
    const bg = g.createLinearGradient(w * 0.45, h, w, 0); bg.addColorStop(0, BRAND.blue); bg.addColorStop(1, BRAND.blueDark);
    g.fillStyle = bg;
    ribbon(g, bez(P2(0.47, 1.04), P2(0.66, 0.72), P2(0.83, 0.12), P2(1.01, 0.05)), (t) => h * 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)), 0.55));
    g.fillStyle = BRAND.blueLight;
    ribbon(g, bez(P2(0.6, 1.03), P2(0.75, 0.78), P2(0.88, 0.36), P2(1.01, 0.3)), (t) => h * 0.07 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 0.6));
    g.fillStyle = BRAND.blue; g.fillRect(0, h * 0.955, w, h * 0.016); // filete azul na base
    g.restore();
    // logótipo oficial, grande, na parte de trás do reboque
    const lx = front > 0 ? w * 0.025 : w * 0.475;
    drawContain(g, logoDark, lx, h * 0.04, w * 0.5, h * 0.9);
  }, maxAniso);
  const flip = (t) => { t.flipY = false; t.needsUpdate = true; return t; }; // UV do glTF: v=0 em cima
  const decal = (o) => P({ roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.12, ...o });
  const rearTex = canvasTex(1024, 1024, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#f6f7f9'); grd.addColorStop(1, '#e6e9ed');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    drawContain(g, logoDark, w * 0.06, h * 0.18, w * 0.88, h * 0.42);
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(w / 2 - 2, 0, 4, h);
    g.fillStyle = '#5b636d'; g.textAlign = 'center';
    setFont(g, 600, 30); g.fillText(BRAND.sub.toUpperCase(), w / 2, h * 0.7);
    g.save(); g.beginPath(); g.rect(0, h * 0.84, w, h * 0.12); g.clip();
    g.fillStyle = '#fff'; g.fillRect(0, h * 0.84, w, h * 0.12);
    g.fillStyle = BRAND.blue;
    for (let x = -h; x < w + h; x += 90) { g.beginPath(); g.moveTo(x, h * 0.96); g.lineTo(x + 45, h * 0.96); g.lineTo(x + 45 + 123, h * 0.84); g.lineTo(x + 123, h * 0.84); g.closePath(); g.fill(); }
    g.restore();
  }, maxAniso);
  const doorMat = decal({ map: flip(canvasTex(1024, 464, (g, w, h) => drawContain(g, logoDark, 0, 0, w, h), maxAniso)), transparent: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false });
  const stripTex = canvasTex(1024, 96, (g, w, h) => {
    g.fillStyle = '#07090c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    setFont(g, 800, 54); if ('letterSpacing' in g) g.letterSpacing = '14px';
    g.fillText('TRANS HM LDA', w / 2, h / 2 + 3);
  }, maxAniso);
  const plateTex = canvasTex(512, 118, (g, w, h) => {
    g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; setFont(g, 800, 64, 'normal'); g.fillText(BRAND.plate, w / 2, h / 2 + 4);
  });
  const LIVERY = {
    livery_side_L: decal({ map: flip(sideTex(1)) }),
    livery_side_R: decal({ map: flip(sideTex(-1)) }),
    livery_rear: decal({ map: flip(rearTex) }),
    livery_door_L: doorMat, livery_door_R: doorMat,
    livery_strip: decal({ map: flip(stripTex), roughness: 0.1, clearcoat: 1 }),
    livery_badge: decal({ map: flip(canvasTex(512, 512, (g, w, h) => drawContain(g, mark, 0, 0, w, h), maxAniso)), transparent: true, roughness: 0.2, clearcoat: 1, depthWrite: false }),
    livery_plate: S({ map: flip(plateTex), roughness: 0.4 }),
  };

  // oclusão ambiente do Blender aplicada à luz indireta (reflexos e ambiente), não à emissão
  const cabTilt = { value: new THREE.Vector2() }; // (arfagem, rolamento) da cabine em radianos
  const CAB_GLSL = `uniform vec2 cabTilt;
    float cabW(vec3 q) { return smoothstep(0.2, 0.6, q.x) * smoothstep(1.02, 1.3, q.y); }
    vec3 cabRot(vec3 v, float w) {
      float a = cabTilt.x * w, b = cabTilt.y * w, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
      v.xy = vec2(ca * v.x - sa * v.y, sa * v.x + ca * v.y);
      v.yz = vec2(cb * v.y - sb * v.z, sb * v.y + cb * v.z);
      return v;
    }`;
  const withAO = (mat, k = 0.9) => {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.cabTilt = cabTilt;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 aoc;\nvarying float vAO;\n${CAB_GLSL}`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifndef USE_INSTANCING\nobjectNormal = cabRot(objectNormal, cabW(position));\n#endif')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifndef USE_INSTANCING\ntransformed = cabRot(transformed - vec3(1.75, 1.22, 0.0), cabW(position)) + vec3(1.75, 1.22, 0.0);\n#endif\nvAO = mix(1.0, aoc.r, ${k.toFixed(2)});`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vAO;')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vAO;\nreflectedLight.indirectSpecular *= mix(1.0, vAO, 0.75);\nreflectedLight.directDiffuse *= mix(1.0, vAO, 0.3);');
    };
    mat.customProgramCacheKey = () => `bakedAO${k}`;
    return mat;
  };
  Object.values(M).forEach((m) => withAO(m));
  new Set(Object.values(LIVERY)).forEach((m) => withAO(m, 0.6));

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/truck.glb');
  gltf.scene.updateMatrixWorld(true);
  const prep = (geo, mw) => {
    geo = geo.clone(); geo.applyMatrix4(mw);
    const c = geo.getAttribute('color');
    if (c) { geo.setAttribute('aoc', c); geo.deleteAttribute('color'); }
    else geo.setAttribute('aoc', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 4).fill(1), 4));
    return geo;
  };
  const wheelGeo = {};
  const emissive = new Set(['led', 'red', 'amber']);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const mname = o.material.name;
    if (o.name.startsWith('W_')) { wheelGeo[mname] = prep(o.geometry, o.matrixWorld); return; }
    const mat = LIVERY[mname] || M[mname];
    if (!mat) { console.warn('material sem correspondência', mname); return; }
    const mesh = new THREE.Mesh(prep(o.geometry, o.matrixWorld), mat);
    mesh.castShadow = !emissive.has(mname) && !LIVERY[mname];
    mesh.receiveShadow = true;
    if (mat.transparent) mesh.renderOrder = 2;
    group.add(mesh);
  });

  // rodas: 22 instâncias, uma chamada de desenho por material
  const R = 0.53;
  const wheelPos = [];
  for (const s of [1, -1]) {
    wheelPos.push([1.85, s * 1.08, s]);
    for (const x of [-1.95, -3.3, -10.0, -11.3, -12.6]) for (const z of [0.8, 1.11]) wheelPos.push([x, s * z, s]);
  }
  const wheels = Object.entries(wheelGeo).map(([mname, geo]) => {
    const im = new THREE.InstancedMesh(geo, M[mname], wheelPos.length);
    im.castShadow = true; im.receiveShadow = true; group.add(im);
    return im;
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  let angle = 0;
  const placeWheels = () => {
    wheelPos.forEach(([x, z, s], i) => {
      qs.setFromEuler(e.set(0, s > 0 ? 0 : Math.PI, 0));
      q.setFromEuler(e.set(0, 0, -angle * s));
      m4.compose(p.set(x, R, z), qs.multiply(q), one);
      for (const w of wheels) w.setMatrixAt(i, m4);
    });
    for (const w of wheels) w.instanceMatrix.needsUpdate = true;
  };
  placeWheels();
  wheels.forEach((w) => w.computeBoundingSphere());

  // sombra de contacto suave por baixo do conjunto
  const aoTex = canvasTex(512, 128, (g, w, h) => {
    g.shadowColor = 'rgba(0,0,0,0.95)'; g.shadowBlur = 34; g.shadowOffsetX = w;
    g.fillStyle = '#000'; g.fillRect(-w + 46, 36, w - 92, h - 72);
  });
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(19, 4.2).rotateX(-HALF), new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, opacity: 0.85 }));
  ao.position.set(-5.5, 0.02, 0);
  ao.renderOrder = 1;
  group.add(ao);

  return {
    group,
    spin(d) { if (d) { angle += d / R; placeWheels(); } },
    setCab(pitch, roll) { cabTilt.value.set(pitch, roll); },
    setLights(k) { M.led.emissiveIntensity = 1.1 + k * 3.2; M.red.emissiveIntensity = 0.8 + k * 3.2; M.amber.emissiveIntensity = 0.7 + k * 1.8; },
  };
}
