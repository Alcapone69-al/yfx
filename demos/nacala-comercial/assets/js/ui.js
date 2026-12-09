// Componentes de interface: janelas, avisos, gráficos e documentos para imprimir.

import { esc, icon, mt, dNum, hm, dShort, compact, qtyFmt } from './util.js';
import { db, cliente, fornecedor, user, ivaDe, prod } from './store.js';

// ---------- Tabelas no telemóvel ----------
/** Copia o título de cada coluna para as células (data-label). No ecrã pequeno, cada linha vira uma ficha. */
export function labelTables(root = document) {
  root.querySelectorAll('table.tbl').forEach((t) => {
    const heads = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim());
    if (!heads.length) return;
    t.classList.add('stackable');
    t.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => { if (td.tagName === 'TD' && !td.hasAttribute('colspan')) td.dataset.label = heads[i] || ''; }));
  });
}
let labelQueued = false;
new MutationObserver(() => {
  if (labelQueued) return; labelQueued = true;
  requestAnimationFrame(() => { labelQueued = false; labelTables(); });
}).observe(document.body, { childList: true, subtree: true });

// ---------- Avisos ----------
export function toast(msg, err = false) {
  const el = document.createElement('div');
  el.className = `toast${err ? ' err' : ''}`;
  el.innerHTML = `<i></i><span>${esc(msg)}</span>`;
  document.getElementById('toast-root').appendChild(el);
  setTimeout(() => el.remove(), err ? 5000 : 3200);
}

// ---------- Janelas ----------
let lastFocus = null;
export function modal({ title, body, foot = '', wide = false, onMount }) {
  closeModal();
  lastFocus = document.activeElement;
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="overlay" data-close>
    <div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="mdl-t">
      <div class="modal-h"><h2 id="mdl-t">${esc(title)}</h2><button class="iconbtn" data-close aria-label="Fechar">${icon('x')}</button></div>
      <div class="modal-b">${body}</div>
      ${foot ? `<div class="modal-f">${foot}</div>` : ''}
    </div></div>`;
  const ov = root.firstElementChild;
  ov.addEventListener('click', (e) => { if (e.target.hasAttribute('data-close') || e.target.closest('button[data-close]')) closeModal(); });
  const m = ov.querySelector('.modal');
  m.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Tab') {
      const f = [...m.querySelectorAll('button,input,select,textarea,a[href]')].filter((x) => !x.disabled && x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  onMount?.(m);
  (m.querySelector('[autofocus]') || m.querySelector('input,select,textarea,.modal-f .btn'))?.focus();
  return m;
}
export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root.firstChild) { root.innerHTML = ''; lastFocus?.focus?.(); }
}
export function confirmar(title, text, okLabel, onOk, danger = true) {
  modal({
    title, body: `<p>${esc(text)}</p>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn ${danger ? 'btn-red' : 'btn-dark'}" id="ok">${esc(okLabel)}</button>`,
    onMount: (m) => m.querySelector('#ok').addEventListener('click', () => { closeModal(); onOk(); }),
  });
}
/** Lê os campos de um formulário em objeto; números convertidos em campos type=number. */
export function formData(root) {
  const o = {};
  root.querySelectorAll('[name]').forEach((el) => {
    o[el.name] = el.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.type === 'checkbox' ? el.checked : el.value;
  });
  return o;
}
/** Executa uma ação e mostra o erro em aviso vermelho, se houver. */
export function tryDo(fn, okMsg) {
  try { const r = fn(); if (okMsg) toast(okMsg); return r ?? true; } catch (e) { toast(e.message, true); return false; }
}

// ---------- Gráfico de linhas (entradas vs saídas) ----------
export function lineChart(series, { w = 760, h = 250, keys = [['ent', '#C91D2C'], ['sai', '#171717']], labels = {} } = {}) {
  const pad = { l: 52, r: 12, t: 12, b: 26 };
  const max = Math.max(1, ...series.flatMap((d) => keys.map(([k]) => d[k])));
  const nice = niceMax(max);
  const x = (i) => pad.l + (i * (w - pad.l - pad.r)) / Math.max(1, series.length - 1);
  const y = (v) => pad.t + (h - pad.t - pad.b) * (1 - v / nice);
  const path = (k) => smooth(series.map((d, i) => [x(i), y(d[k])]));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => nice * f);
  const step = Math.ceil(series.length / 7);
  let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico de entradas e saídas de dinheiro">`;
  s += `<defs><linearGradient id="gEnt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C91D2C" stop-opacity=".16"/><stop offset="1" stop-color="#C91D2C" stop-opacity="0"/></linearGradient></defs>`;
  ticks.forEach((t) => { s += `<line class="grid-l" x1="${pad.l}" x2="${w - pad.r}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end">${compact(t)}</text>`; });
  series.forEach((d, i) => { if (i % step === 0 || i === series.length - 1) s += `<text class="axis" x="${x(i)}" y="${h - 6}" text-anchor="middle">${dShort(d.k)}</text>`; });
  const [k0, c0] = keys[0];
  s += `<path d="${path(k0)} L${x(series.length - 1)},${y(0)} L${x(0)},${y(0)}Z" fill="url(#gEnt)"/>`;
  keys.forEach(([k, c], i) => { s += `<path d="${path(k)}" fill="none" stroke="${c}" stroke-width="${i ? 2 : 2.6}" ${i ? 'stroke-dasharray="0"' : ''} stroke-linecap="round"/>`; });
  s += `<line class="cross" x1="0" x2="0" y1="${pad.t}" y2="${h - pad.b}" stroke="#C9CDD4" stroke-dasharray="3 3" opacity="0"/>`;
  keys.forEach(([k, c]) => { s += `<circle class="pt-${k}" r="4.5" fill="#fff" stroke="${c}" stroke-width="2.4" opacity="0"/>`; });
  s += `<rect class="hit" x="${pad.l}" y="0" width="${w - pad.l - pad.r}" height="${h}" fill="transparent"/></svg>`;
  return { svg: s, bind(el) { bindTip(el, series, keys, x, y, w, labels, c0); } };
}
function bindTip(wrap, series, keys, x, y, w, labels) {
  const svg = wrap.querySelector('svg'); if (!svg) return;
  wrap.style.position = 'relative';
  const tip = document.createElement('div'); tip.className = 'chart-tip'; tip.hidden = true; wrap.appendChild(tip);
  const cross = svg.querySelector('.cross');
  const move = (ev) => {
    const r = svg.getBoundingClientRect(); const sx = ((ev.clientX - r.left) / r.width) * w;
    let i = 0, best = Infinity; series.forEach((_, j) => { const d = Math.abs(x(j) - sx); if (d < best) { best = d; i = j; } });
    const d = series[i];
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('opacity', 1);
    keys.forEach(([k]) => { const c = svg.querySelector(`.pt-${k}`); c.setAttribute('cx', x(i)); c.setAttribute('cy', y(d[k])); c.setAttribute('opacity', 1); });
    tip.hidden = false;
    tip.innerHTML = `<b>${dShort(d.k)}</b><br>${keys.map(([k]) => `${labels[k] || k}: ${mt(d[k])}`).join('<br>')}`;
    tip.style.left = `${(x(i) / w) * r.width}px`; tip.style.top = `${(y(Math.max(...keys.map(([k]) => d[k]))) / (svg.viewBox.baseVal.height)) * r.height}px`;
  };
  const leave = () => { tip.hidden = true; cross.setAttribute('opacity', 0); svg.querySelectorAll('circle').forEach((c) => c.setAttribute('opacity', 0)); };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerleave', leave);
}
function niceMax(v) { const p = 10 ** Math.floor(Math.log10(v)); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
function smooth(pts) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1] || pts[i], [x1, y1] = pts[i], [x2, y2] = pts[i + 1], [x3, y3] = pts[i + 2] || pts[i + 1];
    const t = 0.18;
    d += ` C${(x1 + (x2 - x0) * t).toFixed(1)},${(y1 + (y2 - y0) * t).toFixed(1)} ${(x2 - (x3 - x1) * t).toFixed(1)},${(y2 - (y3 - y1) * t).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  return d;
}

// ---------- Documentos ----------
const LOGO = 'assets/brand/nacala-logo.svg';
function docHead(kind, num, extra = '') {
  const e = db.settings.empresa;
  return `<div class="doc-head"><img src="${LOGO}" alt="Nacala Comercial">
    <div class="co"><b>${esc(e.nome.toUpperCase())}</b><span>${esc(e.morada)}<br>${esc(e.cidade)}<br>NUIT ${esc(e.nuit)} · ${esc(e.tel)}</span></div>
    <div class="kind"><b>${esc(kind)}</b><span>${esc(num)}</span>${extra}</div></div>`;
}
function docFoot(texto) {
  return `<div class="doc-foot"><span>${esc(texto || db.settings.rodape)}</span><span>Processado por computador · ${esc(db.settings.empresa.email)}</span></div>`;
}

/** Fatura (FT) ou venda a dinheiro (VD), em A4. */
export function docVenda(s) {
  const c = s.clienteId ? cliente(s.clienteId) : null;
  const sub = s.total + (s.desconto || 0);
  const iva = ivaDe(s.total);
  const kind = s.tipo === 'FT' ? (s.metodo === 'Crédito' ? 'Fatura' : 'Fatura-recibo') : 'Venda a dinheiro';
  return `<article class="doc">${docHead(kind, s.num, s.estado === 'anulada' ? '<span class="tag bad" style="margin-top:6px">Anulada</span>' : '')}
    <div class="doc-meta">
      <div><h4>Cliente</h4><b>${esc(c ? c.nome : 'Consumidor final')}</b>${c?.nuit ? `<div class="mute">NUIT ${esc(c.nuit)}</div>` : ''}${c?.tel ? `<div class="mute">${esc(c.tel)}</div>` : ''}</div>
      <div><h4>Detalhes</h4><div>Data: ${dNum(s.data)} às ${hm(s.data)}</div><div>Pagamento: ${esc(s.metodo)}</div>${s.vencimento ? `<div>Vencimento: ${dNum(s.vencimento)}</div>` : ''}<div>Operador: ${esc(user(s.userId)?.nome || '—')}</div></div>
    </div>
    <table><thead><tr><th>Descrição</th><th class="num">Qtd.</th><th class="num">Preço</th><th class="num">Total</th></tr></thead>
    <tbody>${s.linhas.map((l) => `<tr><td>${esc(l.nome)}</td><td class="num">${qtyFmt(l.qtd)}</td><td class="num">${mt(l.preco)}</td><td class="num">${mt(l.qtd * l.preco)}</td></tr>`).join('')}</tbody></table>
    <div class="doc-tot">
      <div><span>Subtotal</span><span>${mt(sub)}</span></div>
      ${s.desconto ? `<div><span>Desconto</span><span>−${mt(s.desconto)}</span></div>` : ''}
      <div><span>IVA ${db.settings.iva}% incluído</span><span>${mt(iva)}</span></div>
      <div class="g"><span>Total</span><span>${mt(s.total)}</span></div>
      ${s.recebido ? `<div><span>Recebido</span><span>${mt(s.recebido)}</span></div><div><span>Troco</span><span>${mt(s.recebido - s.total)}</span></div>` : ''}
    </div>${docFoot()}</article>`;
}

/** Talão de balcão (80 mm). */
export function docTalao(s) {
  const iva = ivaDe(s.total);
  return `<article class="doc receipt">${docHead(s.tipo === 'FT' ? 'Fatura' : 'Venda a dinheiro', s.num)}
    <p style="margin:10px 0" class="mute">${dNum(s.data)} ${hm(s.data)} · ${esc(s.metodo)}${s.clienteId ? `<br>${esc(cliente(s.clienteId)?.nome)}` : ''}</p>
    <table><tbody>${s.linhas.map((l) => `<tr><td>${qtyFmt(l.qtd)}× ${esc(l.nome)}</td><td class="num">${mt(l.qtd * l.preco)}</td></tr>`).join('')}</tbody></table>
    <div class="doc-tot">${s.desconto ? `<div><span>Desconto</span><span>−${mt(s.desconto)}</span></div>` : ''}<div><span>IVA incluído</span><span>${mt(iva)}</span></div><div class="g"><span>Total</span><span>${mt(s.total)}</span></div>
    ${s.recebido ? `<div><span>Recebido</span><span>${mt(s.recebido)}</span></div><div><span>Troco</span><span>${mt(s.recebido - s.total)}</span></div>` : ''}</div>
    <p style="margin-top:14px;text-align:center" class="mute">${esc(db.settings.rodape)}</p></article>`;
}

export function docRecibo(r) {
  const c = cliente(r.clienteId);
  return `<article class="doc">${docHead('Recibo', r.num)}
    <div class="doc-meta"><div><h4>Recebemos de</h4><b>${esc(c?.nome)}</b><div class="mute">${esc(c?.tel || '')}</div></div>
    <div><h4>Detalhes</h4><div>Data: ${dNum(r.data)} às ${hm(r.data)}</div><div>Forma de pagamento: ${esc(r.metodo)}</div></div></div>
    <table><thead><tr><th>Descrição</th><th class="num">Valor</th></tr></thead><tbody><tr><td>Pagamento por conta de faturas a crédito${r.faturas ? ` (${esc(r.faturas.join(', '))})` : ''}</td><td class="num">${mt(r.valor)}</td></tr></tbody></table>
    <div class="doc-tot"><div class="g"><span>Total recebido</span><span>${mt(r.valor)}</span></div></div>
    <div style="margin-top:46px;display:flex;justify-content:flex-end"><div style="width:240px;border-top:1px solid #171717;padding-top:6px;text-align:center" class="small">Assinatura e carimbo</div></div>
    ${docFoot()}</article>`;
}

export function docEncomenda(c) {
  const f = fornecedor(c.fornecedorId);
  return `<article class="doc">${docHead('Nota de encomenda', c.num)}
    <div class="doc-meta"><div><h4>Fornecedor</h4><b>${esc(f?.nome)}</b><div class="mute">NUIT ${esc(f?.nuit || '—')} · ${esc(f?.tel || '')}</div><div class="mute">${esc(f?.cidade || '')}</div></div>
    <div><h4>Detalhes</h4><div>Data: ${dNum(c.data)}</div><div>Estado: ${esc(c.estado)}</div>${c.ref ? `<div>Fatura do fornecedor: ${esc(c.ref)}</div>` : ''}</div></div>
    <table><thead><tr><th>Produto</th><th class="num">Qtd.</th><th class="num">Custo unit.</th><th class="num">Total</th></tr></thead>
    <tbody>${c.linhas.map((l) => `<tr><td>${esc(prod(l.pid)?.nome)}</td><td class="num">${qtyFmt(l.qtd)}</td><td class="num">${mt(l.custo)}</td><td class="num">${mt(l.qtd * l.custo)}</td></tr>`).join('')}</tbody></table>
    <div class="doc-tot"><div class="g"><span>Total</span><span>${mt(c.total)}</span></div></div>${docFoot('Documento interno de encomenda.')}</article>`;
}

/** Relatório genérico com o cabeçalho da empresa. */
export function docRelatorio(titulo, periodo, inner) {
  return `<article class="doc">${docHead(titulo, periodo)}<div style="margin-top:18px">${inner}</div>${docFoot('Relatório gerado pelo sistema de gestão da Nacala Comercial.')}</article>`;
}

export function imprimir(html) {
  const root = document.getElementById('print-root');
  root.innerHTML = html;
  const imgs = [...root.querySelectorAll('img')];
  Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))).then(() => {
    window.print();
    setTimeout(() => { root.innerHTML = ''; }, 500);
  });
}

/** Pré-visualização de um documento com botão de imprimir. */
export function verDocumento(title, html) {
  modal({ title, wide: true, body: `<div style="padding:8px 4px">${html}</div>`,
    foot: `<button class="btn btn-line" data-close>Fechar</button><button class="btn btn-red" id="pr">${icon('print')}Imprimir</button>`,
    onMount: (m) => m.querySelector('#pr').addEventListener('click', () => imprimir(html)) });
}
