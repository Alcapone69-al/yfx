// Trans HM Lda · site (YFX). 3D: three.js r187, PBR + estúdio HDR, sombras, bloom, MSAA, feixes volumétricos e passe de cinema.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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
    const show = (i) => { idx = (i + imgs.length) % imgs.length; big.src = imgs[idx].src; big.alt = imgs[idx].alt; cap.textContent = imgs[idx].alt; };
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

if (!reduced) {
  document.querySelectorAll('.sec, .final, .rotas .mapcard').forEach((sec) => {
    const items = sec.classList.contains('mapcard') ? [sec] : sec.querySelectorAll(':scope .reveal:not(.mapcard)');
    if (!items.length) return;
    gsap.to(items, {
      opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.09,
      scrollTrigger: { trigger: sec, start: 'top 68%', once: true },
    });
  });
}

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
    'Nome: ' + v('nome'), v('empresa') && 'Empresa: ' + v('empresa'), 'Carga: ' + v('carga'),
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
  setTimeout(() => { loader.classList.add('done'); ScrollTrigger.refresh(); }, wait);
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
  const truck = buildTruck({ logoDark, logoWhite, mark, maxAniso });
  scene.add(truck.group);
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
    hero:   { p: [14.6, 1.45, 5.3],  t: [0.6, 2.2, 0],   px: 0.72, n: 0 },
    side:   { p: [-2.0, 3.0, 34],    t: [-5.5, 2.2, 0],  px: 0.25, n: 0 },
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
    truck.setLights(0.35 + n * 0.65);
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
  const loop = (ts) => {
    timer.update(ts);
    const dt = Math.min(timer.getDelta(), 0.05);
    elapsed += dt;
    sampleGoal(scrollY);
    const k = reduced || SNAP ? 1 : 1 - Math.exp(-Math.min(timer.getDelta(), 0.12) * 3.4);
    cur.p.lerp(goal.p, k); cur.t.lerp(goal.t, k);
    cur.px += (goal.px - cur.px) * k; cur.py += (goal.py - cur.py) * k;
    cur.n += (goal.n - cur.n) * Math.min(1, k * 1.4);
    setNight(cur.n);

    // vida subtil: respiração da câmara + paralaxe do rato
    const sway = reduced ? 0 : 1;
    camera.position.copy(cur.p);
    camera.position.x += Math.sin(elapsed * 0.35) * 0.06 * sway + mouse.x * 0.5;
    camera.position.y += Math.sin(elapsed * 0.5) * 0.04 * sway - mouse.y * 0.25;
    camera.lookAt(cur.t);
    camera.setViewOffset(W, H, (0.5 - cur.px) * W, (0.5 - cur.py) * H, W, H);

    // reflexos a passar pela pintura (rotação lenta do estúdio)
    scene.environmentRotation.y = elapsed * 0.06;

    const speed = cur.n * 23; // m/s
    dist += speed * dt;
    truck.spin(speed * dt);
    truck.group.position.y = cur.n * Math.sin(elapsed * 9) * 0.006; // vibração na estrada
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
function buildTruck({ logoDark, logoWhite, mark, maxAniso }) {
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
    plasticDS: S({ color: '#17191d', roughness: 0.62, metalness: 0, side: THREE.DoubleSide }),
    chassis: S({ color: '#1c1f25', roughness: 0.55, metalness: 0.4 }),
    led: S({ color: '#000000', emissive: '#e8f1ff', emissiveIntensity: 3 }),
    red: S({ color: '#200302', emissive: '#ff1d12', emissiveIntensity: 1.4 }),
    amber: S({ color: '#201002', emissive: '#ff9c1a', emissiveIntensity: 1.2 }),
  };
  const bucket = new Map();
  const put = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!bucket.has(mat)) bucket.set(mat, []);
    bucket.get(mat).push(g);
  };
  const rb = (w, h, d, r = 0.04, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
  const cyl = (r, h, seg = 24, r2 = r) => new THREE.CylinderGeometry(r, r2, h, seg);
  const both = (fn) => { fn(1); fn(-1); };
  const HALF = Math.PI / 2;

  // ===== tractor (frente virada para +x)
  put(rb(2.3, 2.75, 2.5, 0.16, 5), M.paint, 1.7, 2.575, 0);                 // cabina
  put(rb(2.12, 0.44, 2.42, 0.2, 5), M.paint, 1.62, 4.06, 0);                 // tejadilho alto
  put(rb(0.08, 1.08, 2.3, 0.04), M.plastic, 2.86, 3.3, 0, 0, 0, 0.09);       // moldura do para-brisas
  put(rb(0.05, 0.98, 2.18, 0.035), M.glass, 2.885, 3.31, 0, 0, 0, 0.09);       // para-brisas
  put(rb(0.34, 0.09, 2.34, 0.04), M.dark, 2.93, 3.93, 0);                    // pala de sol
  for (let i = -2; i <= 2; i++) put(rb(0.03, 0.035, 0.1, 0.012), M.amber, 3.1, 3.95, i * 0.42); // luzes do tejadilho
  put(rb(0.07, 0.98, 1.62, 0.06, 4), M.dark, 2.875, 2.06, 0);                // grelha
  for (const y of [1.74, 1.93, 2.12, 2.31]) put(rb(0.05, 0.05, 1.5, 0.02), M.chrome, 2.915, y, 0);
  put(rb(0.035, 0.06, 2.32, 0.02), M.blue, 2.87, 2.66, 0);                   // filete azul
  both((s) => {
    put(rb(0.13, 0.3, 0.52, 0.06), M.dark, 2.89, 1.63, s * 0.97);           // farol: caixa
    put(rb(0.02, 0.22, 0.46, 0.05), M.chrome, 2.93, 1.63, s * 0.97);         // refletor
    put(rb(0.03, 0.07, 0.36, 0.02), M.led, 2.955, 1.69, s * 0.95);           // LED médios
    put(rb(0.03, 0.028, 0.44, 0.012), M.led, 2.955, 1.545, s * 0.97);        // luz diurna
    put(rb(0.03, 0.07, 0.08, 0.015), M.amber, 2.955, 1.66, s * 1.19);        // pisca
    put(cyl(0.055, 0.03, 20), M.led, 2.975, 1.0, s * 0.86, 0, 0, HALF);      // farol de nevoeiro
    put(rb(1.12, 0.86, 0.03, 0.06), M.glass, 2.13, 3.3, s * 1.257);          // vidro lateral
    put(rb(0.36, 0.62, 0.03, 0.05), M.glass, 1.28, 3.38, s * 1.257);         // vidro traseiro
    put(rb(1.5, 0.012, 0.012, 0.004), M.plastic, 1.98, 2.86, s * 1.262);     // junta da porta
    put(rb(0.012, 1.62, 0.012, 0.004), M.plastic, 1.24, 2.06, s * 1.262);
    put(rb(0.012, 1.62, 0.012, 0.004), M.plastic, 2.72, 2.06, s * 1.262);
    put(rb(0.16, 0.035, 0.03, 0.012), M.chrome, 1.4, 2.72, s * 1.27);        // puxador
    put(rb(0.5, 1.55, 0.05, 0.03), M.dark, 0.32, 3.25, s * 1.2);             // deflector lateral
    put(rb(0.02, 0.012, 1.05, 0.004), M.plastic, 2.86, 2.84, s * 0.52, 0, 0, 0.1); // escovas
    put(rb(1.5, 0.07, 0.02, 0.01), M.blue, 1.98, 1.95, s * 1.257);           // faixa azul lateral
    put(rb(0.2, 1.75, 0.014, 0.006), M.blue, 0.98, 2.08, s * 1.258, 0, 0, -0.34); // faixas inclinadas
    put(rb(0.05, 1.7, 0.014, 0.006), M.dark, 0.74, 2.0, s * 1.258, 0, 0, -0.34);
    put(rb(0.48, 0.05, 0.28, 0.02), M.alu, 1.0, 1.02, s * 1.1);              // degraus
    put(rb(0.48, 0.05, 0.3, 0.02), M.alu, 1.0, 0.64, s * 1.13);
    put(cyl(0.022, 0.36, 10), M.chrome, 2.76, 3.46, s * 1.42, HALF, 0, 0);   // braço do espelho
    put(rb(0.17, 0.44, 0.12, 0.05), M.dark, 2.8, 3.3, s * 1.62);             // espelho
    put(new THREE.CylinderGeometry(0.63, 0.63, 0.38, 28, 1, true, HALF, Math.PI), M.plasticDS, 1.85, 0.53, s * 1.06, HALF, 0, 0); // guarda-lamas frente
    put(cyl(0.085, 2.7, 20), M.chrome, 0.38, 2.75, s * 1.02);                // escapes
    put(cyl(0.105, 0.9, 20), M.alu, 0.38, 3.35, s * 1.02);
    put(rb(1.78, 0.06, 0.64, 0.03), M.plastic, -2.62, 1.2, s * 0.96);        // guarda-lamas traseiros
    put(rb(0.03, 0.62, 0.6, 0.02), M.plastic, -3.98, 0.74, s * 0.96);        // pala de lama
    put(rb(6.3, 0.28, 0.12, 0.02), M.chassis, -0.6, 0.98, s * 0.46);         // longarinas
  });
  put(rb(0.44, 0.6, 2.5, 0.1, 4), M.dark, 2.75, 1.12, 0);                    // para-choques
  put(rb(0.32, 0.12, 2.3, 0.04), M.plastic, 2.75, 0.79, 0);                  // spoiler inferior
  put(cyl(0.33, 1.3, 32), M.alu, -0.4, 0.93, 0.88, 0, 0, HALF);              // depósito de gasóleo
  for (const x of [-0.85, 0.05]) put(cyl(0.338, 0.05, 32), M.chrome, x, 0.93, 0.88, 0, 0, HALF);
  put(rb(1.0, 0.55, 0.5, 0.05), M.plastic, -0.4, 0.93, -0.86);               // caixa de baterias
  put(cyl(0.56, 0.1, 32), M.chassis, -2.65, 1.29, 0);                        // quinta roda
  put(rb(1.2, 0.5, 2.3, 0.05), M.chassis, 0.95, 1.05, 0);                    // base da cabina

  // ===== semi-reboque (caixa fechada)
  const TX0 = -0.75, TL = 13.2, TCX = TX0 - TL / 2, TY = 2.73;
  put(rb(TL, 2.62, 2.56, 0.07, 3), M.trailer, TCX, TY, 0);
  for (const y of [1.45, 4.01]) put(rb(TL + 0.02, 0.07, 2.6, 0.02), M.alu, TCX, y, 0);
  for (const x of [TX0 - 0.02, TX0 - TL + 0.02]) both((s) => put(rb(0.07, 2.62, 0.07, 0.02), M.alu, x, TY, s * 1.28));
  both((s) => {
    put(rb(12.6, 0.3, 0.12, 0.02), M.chassis, TCX - 0.2, 1.2, s * 0.5);       // chassis
    for (const y of [0.86, 1.12]) put(rb(4.5, 0.09, 0.04, 0.015), M.alu, -7.0, y, s * 1.2); // protecção lateral
    for (const x of [-4.9, -7.0, -9.1]) put(rb(0.06, 0.4, 0.05, 0.01), M.chassis, x, 1.0, s * 1.19);
    put(rb(0.13, 0.98, 0.13, 0.02), M.chassis, -4.55, 0.78, s * 0.86);       // patas de apoio
    put(rb(0.3, 0.05, 0.3, 0.01), M.chassis, -4.55, 0.27, s * 0.86);
    put(rb(4.0, 0.05, 0.64, 0.02), M.plastic, -11.3, 1.22, s * 0.97);        // guarda-lamas
    put(rb(0.03, 0.6, 0.58, 0.02), M.plastic, -13.25, 0.74, s * 0.97);
    for (const x of [-2.4, -5.2, -8.0, -10.8]) put(rb(0.09, 0.05, 0.02, 0.01), M.amber, x, 1.55, s * 1.3); // farolins laterais
    put(rb(0.03, 0.12, 0.34, 0.02), M.red, -13.99, 1.26, s * 0.95);           // farolins traseiros
    put(rb(0.03, 0.12, 0.12, 0.02), M.amber, -13.99, 1.26, s * 0.66);
    put(rb(0.03, 0.05, 0.1, 0.01), M.red, -13.99, 3.96, s * 1.15);           // delimitadores
    put(rb(0.06, 0.56, 0.08, 0.02), M.chassis, -13.82, 0.92, s * 0.8);
  });
  put(rb(0.1, 0.24, 2.5, 0.03), M.chassis, -13.91, 1.26, 0);                 // barra de luzes
  put(rb(0.14, 0.16, 2.4, 0.03), M.alu, -13.86, 0.62, 0);                   // para-choques traseiro
  for (const z of [-0.95, -0.35, 0.35, 0.95]) put(cyl(0.022, 2.42, 10), M.chrome, -13.995, TY, z); // fechos das portas
  put(rb(0.95, 0.45, 0.5, 0.04), M.plastic, -8.6, 1.08, -0.62);             // caixa de ferramentas

  // juntar por material → poucas chamadas de desenho
  for (const [mat, geos] of bucket) {
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = mat !== M.led && mat !== M.red && mat !== M.amber;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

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
  const sideMat = (t) => P({ map: t, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.12, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 2.42), sideMat(sideTex(1)));
  sideL.position.set(TCX, TY, 1.282);
  const sideR = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 2.42), sideMat(sideTex(-1)));
  sideR.position.set(TCX, TY, -1.282); sideR.rotation.y = Math.PI;
  const rearTex = canvasTex(1024, 1024, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#f6f7f9'); grd.addColorStop(1, '#e6e9ed');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    drawContain(g, logoDark, w * 0.06, h * 0.18, w * 0.88, h * 0.42);
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(w / 2 - 2, 0, 4, h);
    g.fillStyle = '#5b636d'; g.textAlign = 'center';
    setFont(g, 600, 30); g.fillText(BRAND.sub.toUpperCase(), w / 2, h * 0.7);
    // faixa refletora em chevrons azuis
    g.save(); g.beginPath(); g.rect(0, h * 0.84, w, h * 0.12); g.clip();
    g.fillStyle = '#fff'; g.fillRect(0, h * 0.84, w, h * 0.12);
    g.fillStyle = BRAND.blue;
    for (let x = -h; x < w + h; x += 90) { g.beginPath(); g.moveTo(x, h * 0.96); g.lineTo(x + 45, h * 0.96); g.lineTo(x + 45 + 123, h * 0.84); g.lineTo(x + 123, h * 0.84); g.closePath(); g.fill(); }
    g.restore();
  }, maxAniso);
  const rear = new THREE.Mesh(new THREE.PlaneGeometry(2.48, 2.5), sideMat(rearTex));
  rear.position.set(TX0 - TL - 0.002, TY, 0); rear.rotation.y = -HALF;
  const doorTex = canvasTex(1024, 464, (g, w, h) => drawContain(g, logoDark, 0, 0, w, h), maxAniso);
  const doorMat = P({ map: doorTex, transparent: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const doorL = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.544), doorMat);
  doorL.position.set(1.98, 2.36, 1.258);
  const doorR = doorL.clone(); doorR.position.z = -1.258; doorR.rotation.y = Math.PI;
  const stripTex = canvasTex(1024, 96, (g, w, h) => {
    g.fillStyle = '#07090c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    setFont(g, 800, 54); if ('letterSpacing' in g) g.letterSpacing = '14px';
    g.fillText('TRANS HM LDA', w / 2, h / 2 + 3);
  }, maxAniso);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.19), P({ map: stripTex, roughness: 0.1, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
  strip.position.set(2.884, 3.69, 0); strip.rotation.set(0, HALF, 0.09, 'ZYX');
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), P({ map: canvasTex(512, 512, (g, w, h) => drawContain(g, mark, 0, 0, w, h), maxAniso), transparent: true, roughness: 0.2, clearcoat: 1, depthWrite: false }));
  badge.position.set(2.945, 2.47, 0); badge.rotation.y = HALF;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.12), S({ map: canvasTex(512, 118, (g, w, h) => {
    g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; setFont(g, 800, 64, 'normal'); g.fillText(BRAND.plate, w / 2, h / 2 + 4);
  }), roughness: 0.4 }));
  plate.position.set(2.975, 1.23, 0); plate.rotation.y = HALF;
  [sideL, sideR, rear, doorL, doorR, strip, badge, plate].forEach((m) => { m.receiveShadow = true; group.add(m); });

  // ===== rodas (instanciadas: 22 rodas = 3 chamadas de desenho)
  const R = 0.53;
  const tireProfile = [[0.3, -0.15], [0.46, -0.156], [0.505, -0.148], [0.524, -0.125], [0.531, -0.07], [0.531, 0.07], [0.524, 0.125], [0.505, 0.148], [0.46, 0.156], [0.3, 0.15]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const tireGeo = new THREE.LatheGeometry(tireProfile, 72).rotateX(HALF);
  const tread = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#202020';
    for (const v of [0.4, 0.5, 0.6]) g.fillRect(0, h * v - 3, w, 6);
    for (let x = 0; x < w; x += 16) { g.fillRect(x, h * 0.33, 4, h * 0.07); g.fillRect(x + 8, h * 0.6, 4, h * 0.07); }
  });
  tread.colorSpace = THREE.NoColorSpace;
  const rubber = S({ color: '#0f1011', roughness: 0.86, metalness: 0, bumpMap: tread, bumpScale: 2.2 });
  const rimProfile = [[0.0, 0.1], [0.12, 0.1], [0.16, 0.085], [0.24, 0.08], [0.27, 0.12], [0.3, 0.14], [0.305, 0.12], [0.3, -0.13]].map(([r, y]) => new THREE.Vector2(r, y));
  const rimGeo = new THREE.LatheGeometry(rimProfile, 56).rotateX(HALF);
  const hubParts = [cyl(0.1, 0.07, 28).rotateX(HALF).translate(0, 0, 0.13), cyl(0.065, 0.05, 24).rotateX(HALF).translate(0, 0, 0.175)];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    hubParts.push(cyl(0.017, 0.045, 6).rotateX(HALF).translate(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.115));
  }
  const hubGeo = mergeGeometries(hubParts.map((g) => g.toNonIndexed()));
  const wheelPos = [];
  both((s) => {
    wheelPos.push([1.85, s * 1.08, s]);
    for (const x of [-1.95, -3.3, -10.0, -11.3, -12.6]) for (const z of [0.8, 1.11]) wheelPos.push([x, s * z, s]);
  });
  const tires = new THREE.InstancedMesh(tireGeo, rubber, wheelPos.length);
  const rims = new THREE.InstancedMesh(rimGeo, M.alu, wheelPos.length);
  const hubs = new THREE.InstancedMesh(hubGeo, M.chrome, wheelPos.length);
  [tires, rims, hubs].forEach((m) => { m.castShadow = true; m.receiveShadow = true; group.add(m); });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  let angle = 0;
  const placeWheels = () => {
    wheelPos.forEach(([x, z, s], i) => {
      qs.setFromEuler(e.set(0, s > 0 ? 0 : Math.PI, 0));
      q.setFromEuler(e.set(0, 0, -angle * s));
      m4.compose(p.set(x, R, z), qs.multiply(q), one);
      tires.setMatrixAt(i, m4); rims.setMatrixAt(i, m4); hubs.setMatrixAt(i, m4);
    });
    tires.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = hubs.instanceMatrix.needsUpdate = true;
  };
  placeWheels();
  [tires, rims, hubs].forEach((m) => m.computeBoundingSphere());

  // ===== sombra de contacto (assenta o camião no chão)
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
    setLights(k) { M.led.emissiveIntensity = 1.1 + k * 3.2; M.red.emissiveIntensity = 0.8 + k * 3.2; M.amber.emissiveIntensity = 0.7 + k * 1.8; },
  };
}
