import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
gsap.registerPlugin(ScrollTrigger);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
const MOBILE = matchMedia('(max-width: 980px)').matches;

/* ---------- idioma ---------- */
let lang = 'pt';
try {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'pt') { lang = q; localStorage.setItem('as-lang', q); }
  else lang = localStorage.getItem('as-lang') || 'pt';
} catch (e) {}
if (lang === 'en') {
  document.documentElement.lang = 'en';
  $$('[data-en]').forEach((el) => { el.innerHTML = el.dataset.en; });
  $$('[data-en-ph]').forEach((el) => { el.placeholder = el.dataset.enPh; });
}
$$('.lang a').forEach((a) => {
  a.classList.toggle('on', a.dataset.l === lang);
  a.addEventListener('click', (e) => { e.preventDefault(); try { localStorage.setItem('as-lang', a.dataset.l); } catch (_) {} location.href = location.pathname + '?lang=' + a.dataset.l + location.hash; });
});
const T = (pt, en) => (lang === 'en' ? en : pt);
const yr = $('#yr'); if (yr) yr.textContent = new Date().getFullYear();

/* ---------- dividir títulos em linhas ---------- */
function splitLines(el) {
  const html = el.innerHTML;
  const tmp = document.createElement('div'); tmp.innerHTML = html;
  const words = [];
  const walk = (node, wrapTag) => {
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach((w) => { if (w.trim()) words.push({ w, tag: wrapTag }); });
      else if (n.nodeType === 1) walk(n, n.tagName.toLowerCase());
    });
  };
  walk(tmp, null);
  el.innerHTML = words.map((o) => `<span class="sw" style="display:inline-block">${o.tag ? `<${o.tag}>${o.w}</${o.tag}>` : o.w}</span>`).join(' ');
  const lines = []; let top = null;
  $$('.sw', el).forEach((s) => { if (s.offsetTop !== top) { lines.push([]); top = s.offsetTop; } lines[lines.length - 1].push(s.innerHTML); });
  el.innerHTML = lines.map((l) => `<span class="ln"><span class="lni">${l.join(' ')}</span></span>`).join('');
  return $$('.lni', el);
}

/* ---------- estrada de noite (WebGL) ---------- */
const FRAG = `precision highp float;
uniform vec2 R;uniform float T;uniform float S;uniform vec2 M;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float lane(float x,float z,float lx,float dir,float v,float sd){
  float dx=x-lx;float w=.11;
  float k=(z-dir*T*v)*.05+sd;float id=floor(k);float f=fract(k);
  float on=step(.3,h11(id+sd*7.));float len=.3+.55*h11(id*3.1+sd);
  float seg=smoothstep(0.,.05,f)*smoothstep(len,len-.2,f)*on;
  float core=exp(-dx*dx/(w*w));float halo=exp(-abs(dx)/.7)*.12;
  return core*(.16+1.5*seg)+halo*(.2+seg);
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;
  float asp=R.x/R.y;
  uv.x+=M.x*.035;
  float hz=-.02+M.y*.02+S*.10;
  float sy=uv.y-hz;
  vec3 col;
  vec3 sky=mix(vec3(.10,.04,.035),vec3(.012,.014,.024),smoothstep(0.,.5,sy));
  sky+=vec3(.75,.22,.08)*exp(-max(sy,0.)*16.)*.55;
  vec2 sg=uv*90.;vec2 id=floor(sg);float r=h21(id);vec2 fp=fract(sg)-.5;
  sky+=step(.986,r)*smoothstep(.07,0.,length(fp))*(.45+.55*sin(T*1.7+r*50.))*smoothstep(.06,.35,sy)*.9;
  vec2 mp=asp<1.?vec2(.30*asp,.40-S*.06):vec2(min(.34*asp,.62),.30-S*.06);
  float d1=length(uv-mp),d2=length(uv-mp-vec2(.021,.013));
  float moon=smoothstep(.05,.046,d1)*smoothstep(.041,.046,d2);
  sky+=vec3(1.,.86,.62)*moon*1.3+vec3(.9,.55,.3)*exp(-d1*8.)*.10;
  col=sky;
  if(sy<0.){
    float dy=-sy;float z=1.25/dy;
    float x=uv.x*z-.00028*z*z;
    float v=1.+S*3.;
    vec3 rd=vec3(.022,.021,.025)*(.75+.5*h21(floor(vec2(x*14.,z*3.))));
    float dash=smoothstep(.07,.04,abs(x))*step(fract(z*.06-T*v*1.1),.45);
    rd+=vec3(.75,.68,.55)*dash*.22;
    rd+=vec3(.55)*smoothstep(.07,0.,abs(abs(x)-3.6))*.16;
    vec3 L=vec3(0.);
    vec3 head=vec3(1.,.9,.74),tail=vec3(1.,.07,.05);
    L+=head*(lane(x,z,-2.15,-1.,26.*v,1.)+lane(x,z,-1.45,-1.,26.*v,1.));
    L+=head*.75*(lane(x,z,-5.35,-1.,21.*v,4.3)+lane(x,z,-4.65,-1.,21.*v,4.3));
    L+=tail*(lane(x,z,1.45,1.,17.*v,2.2)+lane(x,z,2.15,1.,17.*v,2.2));
    L+=tail*.9*(lane(x,z,4.65,1.,13.*v,3.1)+lane(x,z,5.35,1.,13.*v,3.1));
    L*=smoothstep(0.,.025,dy);
    rd+=L*exp(-z*.006);
    vec3 fog=vec3(.30,.10,.06);
    col=mix(rd,fog,1.-exp(-z*.011));
    col+=vec3(.6,.18,.07)*exp(-dy*30.)*.35;
  }
  for(int i=0;i<7;i++){float fi=float(i);
    vec2 p=vec2((h11(fi*1.7)*2.-1.)*asp*.55,h11(fi*5.3)*.9-.35);
    p.x+=sin(T*.07+fi)*.05;p.y+=cos(T*.05+fi*2.)*.03;
    float rr=.035+.05*h11(fi*9.1);float d=length(uv-p);
    vec3 bc=mix(vec3(1.,.25,.12),vec3(1.,.75,.45),h11(fi*2.9));
    col+=bc*smoothstep(rr,rr*.82,d)*.045;
  }
  col*=1.-.38*dot(uv*.75,uv*.75);
  col=1.-exp(-col*1.7);
  col=pow(col,vec3(.92));
  col+=(h21(gl_FragCoord.xy+fract(T*.37)*311.)-.5)*.035;
  gl_FragColor=vec4(col,1.);
}`;

function road(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(p); gl.useProgram(p);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = { R: gl.getUniformLocation(p, 'R'), T: gl.getUniformLocation(p, 'T'), S: gl.getUniformLocation(p, 'S'), M: gl.getUniformLocation(p, 'M') };
  const scale = MOBILE ? 0.62 : Math.min(devicePixelRatio, 1.5) * 0.85;
  const st = { s: 0, mx: 0, my: 0, tx: 0, ty: 0, run: true, t0: performance.now() };
  const size = () => { canvas.width = Math.round(canvas.clientWidth * scale); canvas.height = Math.round(canvas.clientHeight * scale); gl.viewport(0, 0, canvas.width, canvas.height); };
  size(); addEventListener('resize', size);
  if (FINE) addEventListener('pointermove', (e) => { st.tx = e.clientX / innerWidth - 0.5; st.ty = 0.5 - e.clientY / innerHeight; });
  const draw = (now) => {
    st.mx += (st.tx - st.mx) * 0.04; st.my += (st.ty - st.my) * 0.04;
    gl.uniform2f(U.R, canvas.width, canvas.height);
    gl.uniform1f(U.T, RM ? 12 : (now - st.t0) / 1000);
    gl.uniform1f(U.S, st.s);
    gl.uniform2f(U.M, st.mx, st.my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (now) => { if (st.run) draw(now); if (!RM) requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  new IntersectionObserver(([e]) => { st.run = e.isIntersecting; }).observe(canvas);
  return st;
}

let roadState = null;
try { roadState = road($('#road')); } catch (e) { console.warn('road', e); }
if (roadState) $('.hero .fall').style.display = 'none';

/* ---------- scroll suave (só computador) ---------- */
let lenis = null;
if (FINE && !RM && !/nolenis/.test(location.search)) {
  lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); if (id.length < 2) return;
  const t = $(id); if (!t) return; e.preventDefault();
  document.body.classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false');
  if (lenis) lenis.scrollTo(t, { offset: -20, duration: 1.6 }); else t.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
}));

/* ---------- menu ---------- */
const nav = $('#nav');
$('#burger').addEventListener('click', () => { const o = document.body.classList.toggle('open'); $('#burger').setAttribute('aria-expanded', String(o)); });
let lastY = 0;
const onScroll = () => {
  const y = scrollY;
  nav.classList.toggle('solid', y > innerHeight * 0.6);
  nav.classList.toggle('hide', y > lastY && y > innerHeight && !document.body.classList.contains('open'));
  lastY = y;
  $('#wa').classList.toggle('on', y > innerHeight * 0.8);
};
addEventListener('scroll', onScroll, { passive: true });

/* ---------- abertura ---------- */
let heads = [], heroH = null;

function intro() {
  const L = $('#loader');
  const parts = { a: $('.m-a', L), t: $('.m-t', L), top: $('.m-top', L), s: $('.m-s', L), bar: $('.m-bar', L) };
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  const pct = { v: 0 };
  tl.to(pct, { v: 100, duration: 2.1, ease: 'power2.inOut', onUpdate: () => { $('#lpct').textContent = String(Math.round(pct.v)).padStart(3, '0'); } }, 0)
    .to('#lbar', { scaleX: 1, duration: 2.1, ease: 'power2.inOut' }, 0)
    .from(parts.a, { x: -120, y: 60, opacity: 0, duration: 1.1 }, 0.1)
    .from(parts.top, { x: 160, opacity: 0, duration: 1.1 }, 0.25)
    .from(parts.bar, { x: -200, opacity: 0, duration: 1.1 }, 0.35)
    .from(parts.s, { x: 140, y: 30, opacity: 0, duration: 1.1 }, 0.45)
    .from(parts.t, { scale: 0, transformOrigin: '50% 70%', opacity: 0, duration: 0.9, ease: 'back.out(2)' }, 0.8)
    .to('.flare', { scaleX: 1, duration: 0.5, ease: 'power3.out' }, 1.15)
    .to('.flare', { opacity: 0, duration: 0.7 }, 1.7)
    .from('.lword span', { yPercent: 120, opacity: 0, stagger: 0.025, duration: 0.8 }, 1.1)
    .to(L, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, 2.4)
    .add(() => { document.body.classList.remove('loading'); L.style.display = 'none'; }, 3.5);
  L.style.clipPath = 'inset(0 0 0% 0)';
  heroIn(tl, 2.85);
}
function heroIn(tl, at) {
  tl.from('#road', { opacity: 0, scale: 1.15, duration: 2.2, ease: 'expo.out' }, at - 0.4)
    .from(heroH.lines, { yPercent: 115, duration: 1.3, stagger: 0.09, ease: 'expo.out' }, at)
    .from('.hero .h-in', { y: 30, opacity: 0, duration: 1.1, stagger: 0.08, ease: 'expo.out' }, at + 0.25)
    .from('#nav', { autoAlpha: 0, duration: 1 }, at + 0.3);
}

/* ---------- animações ao descer ---------- */
function scenes() {
  // hero: a estrada acelera e o texto sobe
  if (roadState) ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true, onUpdate: (s) => { roadState.s = s.progress; } });
  gsap.to('.hero .wrap', { yPercent: -18, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  heads.filter((h) => h !== heroH).forEach(({ el, lines }) => {
    gsap.from(lines, { yPercent: 115, duration: 1.2, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 86%' } });
  });
  $$('.reveal').forEach((el) => gsap.to(el, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));

  // faixa de texto: anda sempre e acelera com o scroll
  const mt = $('#mtrack'); let mx = 0, boost = 0;
  ScrollTrigger.create({ onUpdate: (s) => { boost = Math.min(Math.abs(s.getVelocity()) / 600, 6) * Math.sign(s.getVelocity() || 1); } });
  gsap.ticker.add(() => { const w = mt.scrollWidth / 2; mx -= 0.6 + Math.abs(boost); boost *= 0.92; if (-mx >= w) mx += w; mt.style.transform = `translate3d(${mx}px,0,0)`; });

  // manifesto: as palavras acendem
  const man = $('#manifest');
  man.innerHTML = man.innerHTML.split(/\s+/).map((w) => (w.includes('*') ? `<span class="w red">${w.replace(/\*/g, '')}</span>` : `<span class="w">${w}</span>`)).join(' ');
  const ws = $$('.w', man);
  ScrollTrigger.create({ trigger: man, start: 'top 80%', end: 'bottom 45%', scrub: true, onUpdate: (s) => { const n = Math.round(s.progress * ws.length); ws.forEach((w, i) => w.classList.toggle('on', i < n)); } });

  // serviços: faixa horizontal no computador
  const track = $('#hztrack');
  const icons = $$('.card .ico');
  icons.forEach((ic) => $$('path,circle', ic).forEach((p) => { const l = p.getTotalLength ? p.getTotalLength() : 200; p.style.strokeDasharray = l; p.style.strokeDashoffset = l; }));
  const drawIcon = (ic) => gsap.to($$('path,circle', ic), { strokeDashoffset: 0, duration: 1.6, stagger: 0.08, ease: 'power2.inOut' });
  if (!MOBILE) {
    const dist = () => track.scrollWidth - innerWidth;
    const hzTween = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '#hz', start: 'center 54%', end: () => '+=' + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1,
      onUpdate: (s) => gsap.set('#hzbar', { scaleX: s.progress }) } });
    $$('.card', track).forEach((c) => {
      const ic = $('.ico', c);
      if (ic && c.getBoundingClientRect().left < innerWidth * 0.85) ScrollTrigger.create({ trigger: '#hz', start: 'top 75%', once: true, onEnter: () => drawIcon(ic) });
      else if (ic) ScrollTrigger.create({ trigger: c, containerAnimation: hzTween, start: 'left 85%', once: true, onEnter: () => drawIcon(ic) });
      gsap.from(c, { rotate: 3, y: 40, opacity: 0.4, ease: 'none', scrollTrigger: { trigger: c, containerAnimation: hzTween, start: 'left 100%', end: 'left 60%', scrub: true } });
    });
  } else {
    icons.forEach((ic) => ScrollTrigger.create({ trigger: ic, start: 'top 85%', once: true, onEnter: () => drawIcon(ic) }));
  }
  if (FINE) $$('.card').forEach((c) => c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); }));

  routesScene();

  // processo
  const ps = $$('.pstep');
  gsap.to('#ptrack', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '#proc', start: 'top 75%', end: 'bottom 55%', scrub: true,
    onUpdate: (s) => ps.forEach((p, i) => p.classList.toggle('on', s.progress >= i / (ps.length - 1) - 0.02)) } });
  gsap.from(ps, { y: 50, opacity: 0, duration: 1.1, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '#proc', start: 'top 80%' } });

  // logótipo gigante desenha-se
  const bp = $$('#bigmark path');
  bp.forEach((p) => { p.setAttribute('pathLength', '1'); p.style.strokeDasharray = 1; p.style.strokeDashoffset = 1; });
  gsap.to(bp, { strokeDashoffset: 0, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '#bigmark', start: 'top 85%', end: 'bottom 45%', scrub: 1 } });

  // marco quilométrico
  const chip = $('#kmchip');
  const towns = [[0, 'Maputo'], [210, 'Xai-Xai'], [470, 'Maxixe'], [730, 'Vilankulo'], [1050, 'Inchope'], [1300, 'Caia'], [1600, 'Mocuba'], [2023, 'Nampula'], [2428, 'Pemba']];
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => {
    const km = Math.round(s.progress * 2428);
    $('#kmc').textContent = km.toLocaleString('pt-PT');
    let n = towns[0][1]; for (const [k, t] of towns) if (km >= k) n = t; $('#kmcl').textContent = n;
    chip.classList.toggle('on', s.progress > 0.06 && s.progress < 0.97);
  } });
}

function routesScene() {
  const map = $('#mapbox svg'); if (!map) return;
  const lines = Object.fromEntries($$('.r-line', map).map((p) => [p.dataset.r, p]));
  const en1 = lines.en1;
  const total = en1.getTotalLength();
  // fração da EN1 até cada cidade
  const cityFrac = (key) => {
    const c = $(`.city[data-c="${key}"] .dot`, map); if (!c) return 1;
    const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy'); let best = 1e9, bf = 0;
    for (let i = 0; i <= 400; i++) { const pt = en1.getPointAtLength((total * i) / 400); const d = (pt.x - cx) ** 2 + (pt.y - cy) ** 2; if (d < best) { best = d; bf = i / 400; } }
    return bf;
  };
  const stops = [cityFrac('vilankulo'), cityFrac('chimoio') > 0.6 ? 0.47 : cityFrac('beira') || 0.47, cityFrac('nampula'), 1];
  stops[1] = (() => { // Inchope: ponto da EN1 mais próximo do início do ramal da Beira
    const b = lines.beira.getPointAtLength(0); let best = 1e9, bf = 0.45;
    for (let i = 0; i <= 400; i++) { const pt = en1.getPointAtLength((total * i) / 400); const d = (pt.x - b.x) ** 2 + (pt.y - b.y) ** 2; if (d < best) { best = d; bf = i / 400; } }
    return bf; })();
  const runner = $('.runner', map);
  const steps = $$('#steps .step');
  const kmv = $('#kmv'), kml = $('#kmlab');
  const km = { v: 0 }, rs = { f: 0 };
  let cur = -1;
  const go = (i) => {
    if (i === cur) return; cur = i;
    steps.forEach((s, j) => s.classList.toggle('on', j === i));
    gsap.to(en1, { strokeDashoffset: 1 - stops[i], duration: 1.6, ease: 'power2.inOut' });
    gsap.to(rs, { f: stops[i], duration: 1.6, ease: 'power2.inOut', onUpdate: () => { const p = en1.getPointAtLength(total * rs.f); runner.setAttribute('cx', p.x); runner.setAttribute('cy', p.y); } });
    gsap.to(runner, { opacity: 1, duration: 0.4 });
    const on = new Set(); steps.slice(0, i + 1).forEach((s) => (s.dataset.route || '').split(' ').filter(Boolean).forEach((r) => on.add(r)));
    Object.entries(lines).forEach(([k, p]) => { if (k !== 'en1') gsap.to(p, { strokeDashoffset: on.has(k) ? 0 : 1, duration: 1.4, delay: on.has(k) ? 0.6 : 0, ease: 'power2.inOut' }); });
    const cities = new Set(['maputo']); steps.slice(0, i + 1).forEach((s) => (s.dataset.cities || '').split(' ').forEach((c) => cities.add(c)));
    $$('.city', map).forEach((c) => c.classList.toggle('on', cities.has(c.dataset.c)));
    const xs = new Set((steps[i].dataset.x || '').split(' '));
    $$('.r-x', map).forEach((x) => x.classList.toggle('on', xs.has(x.dataset.x)));
    const to = steps[i].dataset.to;
    kml.textContent = to ? `Maputo → ${to}` : T('Maputo e o sul', 'Maputo and the south');
    gsap.to(km, { v: +steps[i].dataset.km, duration: 1.6, ease: 'power2.inOut', onUpdate: () => { kmv.textContent = Math.round(km.v).toLocaleString('pt-PT'); } });
  };
  steps.forEach((s, i) => ScrollTrigger.create({ trigger: s, start: MOBILE ? 'top 70%' : 'top 60%', end: 'bottom 60%', onEnter: () => go(i), onEnterBack: () => go(i) }));
  if (MOBILE) ScrollTrigger.create({ trigger: '#mapbox', start: 'top 70%', once: true, onEnter: () => go(0) });
}

/* ---------- formulário → WhatsApp ---------- */
const KM = { Beira: 1111, Chimoio: 1116, Nampula: 2023, Pemba: 2428 };
const form = $('#qform');
const distUpd = () => {
  const a = $('#q-from').value, b = $('#q-to').value;
  const k = a === 'Maputo' ? KM[b] : b === 'Maputo' ? KM[a] : null;
  $('#qdist').hidden = !k; if (k) $('#qkm').textContent = '≈ ' + k.toLocaleString('pt-PT') + ' km';
};
$('#q-from').addEventListener('change', distUpd); $('#q-to').addEventListener('change', distUpd);
form.addEventListener('submit', (e) => {
  e.preventDefault();
  let ok = true;
  [['#q-to', (v) => v], ['#q-n', (v) => v.trim()]].forEach(([s, f]) => { const el = $(s); const good = !!f(el.value); el.closest('.f').classList.toggle('err', !good); if (!good && ok) { el.focus(); ok = false; } });
  if (!ok) { $('#fmsg').textContent = T('Escolha o destino e escreva o seu nome.', 'Choose the destination and write your name.'); return; }
  const cargo = ($('input[name=cargo]:checked') || {}).value || '';
  const L = [T('Olá AS Logística & Serviços, gostaria de uma cotação:', 'Hello AS Logística & Serviços, I would like a quote:'), '',
    `${T('Rota', 'Route')}: ${$('#q-from').value} → ${$('#q-to').value}`, `${T('Carga', 'Cargo')}: ${cargo}`];
  if ($('#q-t').value) L.push(`${T('Peso', 'Weight')}: ${$('#q-t').value} t`);
  if ($('#q-d').value) L.push(`${T('Data', 'Date')}: ${$('#q-d').value.split('-').reverse().join('/')}`);
  if ($('#q-m').value.trim()) L.push(`${T('Notas', 'Notes')}: ${$('#q-m').value.trim()}`);
  L.push('', `${T('Nome', 'Name')}: ${$('#q-n').value.trim()}`);
  if ($('#q-c').value.trim()) L.push(`${T('Empresa', 'Company')}: ${$('#q-c').value.trim()}`);
  const url = `https://wa.me/${window.AS.wa || ''}?text=${encodeURIComponent(L.join('\n'))}`;
  window.open(url, '_blank', 'noopener');
});
$$('#qform input, #qform select').forEach((el) => el.addEventListener('input', () => el.closest('.f') && el.closest('.f').classList.remove('err')));

/* ---------- cursor e botões magnéticos ---------- */
if (FINE && !RM) {
  const cur = $('#cursor'); cur.style.opacity = 1;
  const qx = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3' }), qy = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3' });
  addEventListener('pointermove', (e) => { qx(e.clientX); qy(e.clientY); });
  $$('a, button, .card, select, input').forEach((el) => { el.addEventListener('pointerenter', () => cur.classList.add('big')); el.addEventListener('pointerleave', () => cur.classList.remove('big')); });
  $$('.mag').forEach((b) => {
    const bx = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'elastic.out(1,.4)' }), by = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'elastic.out(1,.4)' });
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); bx((e.clientX - r.left - r.width / 2) * 0.3); by((e.clientY - r.top - r.height / 2) * 0.4); });
    b.addEventListener('pointerleave', () => { bx(0); by(0); });
  });
}

/* ---------- arrancar ---------- */
const start = () => {
  if (RM) {
    document.documentElement.classList.add('noanim');
    $('#loader').style.display = 'none'; document.body.classList.remove('loading');
    $$('.r-line').forEach((p) => (p.style.strokeDashoffset = 0));
    $$('.city').forEach((c) => c.classList.add('on'));
    $$('#steps .step, .pstep').forEach((s) => s.classList.add('on'));
    $$('.manifest .w').forEach((w) => w.classList.add('on'));
    return;
  }
  heads = $$('h1.split, h2.split').map((el) => ({ el, lines: splitLines(el) }));
  heroH = heads.find((h) => h.el.tagName === 'H1');
  intro(); scenes(); onScroll();
  setTimeout(() => ScrollTrigger.refresh(), 400);
};
if (RM) { const man = $('#manifest'); man.innerHTML = man.innerHTML.replace(/\*(\S+?)\*/g, '<span class="w red on">$1</span>'); }
(document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve()).then(start);
