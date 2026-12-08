// Mapa de rotas: desenha os corredores ao entrar na secção e põe camiões a circular.
import { gsap } from 'gsap';

export function initMap(reduced) {
  const svg = document.querySelector('.map');
  if (!svg) return;
  const routes = [...svg.querySelectorAll('.rt')];
  const lens = routes.map((p) => p.getTotalLength());
  routes.forEach((p, i) => { p.style.strokeDasharray = `${lens[i]}`; p.style.strokeDashoffset = reduced ? '0' : `${lens[i]}`; });

  // camiões (pontos com brilho) que percorrem cada corredor
  const g = svg.querySelector('.trucks');
  const NS = 'http://www.w3.org/2000/svg';
  const trucks = [];
  routes.forEach((p, i) => {
    const n = lens[i] > 400 ? 3 : lens[i] > 120 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', '3.4'); c.setAttribute('class', 'trk'); c.style.opacity = '0';
      g.appendChild(c);
      trucks.push({ c, p, len: lens[i], t: k / n + Math.random() * 0.1, speed: 26 / lens[i] * (0.8 + Math.random() * 0.4), dir: k % 2 ? -1 : 1 });
    }
  });

  let running = false, last = 0, shown = false;
  const tick = (ts) => {
    if (!running) return;
    const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
    for (const tr of trucks) {
      tr.t = (tr.t + tr.speed * dt * tr.dir + 1) % 1;
      const pt = tr.p.getPointAtLength(tr.t * tr.len);
      tr.c.setAttribute('cx', pt.x.toFixed(1)); tr.c.setAttribute('cy', pt.y.toFixed(1));
    }
    requestAnimationFrame(tick);
  };
  const show = () => {
    if (shown) return; shown = true;
    if (!reduced) gsap.to(routes, { strokeDashoffset: 0, duration: 2.2, ease: 'power2.inOut', stagger: 0.18 });
    gsap.to(trucks.map((t) => t.c), { opacity: 1, duration: 0.6, delay: reduced ? 0 : 1.6 });
  };
  new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { show(); if (!running && !reduced) { running = true; last = 0; requestAnimationFrame(tick); } }
      else running = false;
    }
  }, { threshold: 0.25 }).observe(svg);
  if (reduced) { trucks.forEach((tr) => { const pt = tr.p.getPointAtLength(tr.t * tr.len); tr.c.setAttribute('cx', pt.x); tr.c.setAttribute('cy', pt.y); }); }
}
