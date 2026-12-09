// Trans CCM · site (YFX). Fotografias reais da frota, rotas da EN1 com mapa animado, pedido pelo WhatsApp e PT/EN.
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

// ================================================================= abertura (sem cena 3D: o site mostra as fotos reais)
const loader = $('#loader');
const bar = $('#load-bar');
const T0 = performance.now();
bar.style.width = '100%';
const finishLoading = () => {
  const wait = Math.max(250, 1500 - (performance.now() - T0)); // deixa o autocolante "colar"
  setTimeout(() => { loader.classList.add('done'); kmBox.classList.add('on'); ScrollTrigger.refresh(); }, wait);
};
if (document.readyState === 'complete') finishLoading(); else addEventListener('load', finishLoading, { once: true });
