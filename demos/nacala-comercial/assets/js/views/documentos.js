// Faturas e recibos: consulta, reimpressão e anulação de documentos emitidos.

import { esc, icon, mt, dNum, hm, norm, todayISO, isoDate, addDays, download, toCSV } from '../util.js';
import { db, cliente, anularVenda, session, ivaDe } from '../store.js';
import { modal, closeModal, tryDo, imprimir, docVenda, docTalao, docRecibo } from '../ui.js';

let st = { tab: 'vendas', per: 'mes', tipo: '', q: '', n: 40 };
const PER = [['hoje', 'Hoje'], ['7', '7 dias'], ['mes', 'Este mês'], ['tudo', 'Tudo']];

function desde() {
  if (st.per === 'hoje') return todayISO();
  if (st.per === '7') return isoDate(addDays(new Date(), -6));
  if (st.per === 'mes') return `${todayISO().slice(0, 8)}01`;
  return '0000';
}

export default function documentos(el, { refresh }) {
  el.innerHTML = `<section class="card">
    <div class="card-h" style="padding-bottom:14px;flex-wrap:wrap">
      <div class="seg" role="tablist">${[['vendas', 'Faturas e vendas'], ['recibos', 'Recibos']].map(([v, t]) => `<button role="tab" data-t="${v}" aria-pressed="${st.tab === v}">${t}</button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Período">${PER.map(([v, t]) => `<button data-p="${v}" aria-pressed="${st.per === v}">${t}</button>`).join('')}</div>
      ${st.tab === 'vendas' ? `<select class="sel" id="tipo" style="width:auto"><option value="">Todos os tipos</option><option value="FT" ${st.tipo === 'FT' ? 'selected' : ''}>Faturas (FT)</option><option value="VD" ${st.tipo === 'VD' ? 'selected' : ''}>Vendas a dinheiro (VD)</option><option value="anulada" ${st.tipo === 'anulada' ? 'selected' : ''}>Anuladas</option></select>` : ''}
      <label class="search" style="width:min(240px,100%)"><span class="sr">Procurar</span>${icon('search')}<input id="q" type="search" placeholder="Número ou cliente" value="${esc(st.q)}"></label>
      <span class="spacer"></span><button class="btn btn-line" id="csv">${icon('download')}Exportar</button>
    </div>
    <div id="sum" class="row small mute" style="padding:0 18px 12px;gap:18px"></div>
    <div class="tbl-wrap" id="tb"></div>
    <div id="more" style="padding:14px;text-align:center"></div>
  </section>`;

  const list = () => {
    const t = norm(st.q), d0 = desde();
    if (st.tab === 'recibos') return db.receipts.filter((r) => r.data.slice(0, 10) >= d0 && (!t || norm(`${r.num} ${cliente(r.clienteId)?.nome}`).includes(t))).sort((a, b) => b.data.localeCompare(a.data));
    return db.sales.filter((s) => s.data.slice(0, 10) >= d0
      && (!st.tipo || (st.tipo === 'anulada' ? s.estado === 'anulada' : s.tipo === st.tipo && s.estado !== 'anulada'))
      && (!t || norm(`${s.num} ${cliente(s.clienteId)?.nome || 'consumidor final'}`).includes(t))).sort((a, b) => b.data.localeCompare(a.data));
  };
  const draw = () => {
    const L = list(); const V = L.slice(0, st.n);
    const tot = L.filter((x) => x.estado !== 'anulada').reduce((a, x) => a + (x.total ?? x.valor), 0);
    el.querySelector('#sum').innerHTML = `<span>${L.length} documento(s)</span><span>Total: <b class="tnum" style="color:var(--ink)">${mt(tot)}</b></span>${st.tab === 'vendas' ? `<span>IVA incluído: <b class="tnum" style="color:var(--ink)">${mt(ivaDe(tot))}</b></span>` : ''}`;
    el.querySelector('#tb').innerHTML = st.tab === 'vendas'
      ? `<table class="tbl"><thead><tr><th>Documento</th><th>Data</th><th>Cliente</th><th>Pagamento</th><th>Estado</th><th class="num">Total</th></tr></thead><tbody>
        ${V.map((s) => `<tr class="click" data-s="${s.id}"><td><b>${esc(s.num)}</b></td><td class="tnum">${dNum(s.data)} <span class="mute">${hm(s.data)}</span></td><td>${esc(s.clienteId ? cliente(s.clienteId)?.nome : 'Consumidor final')}</td><td>${esc(s.metodo)}</td>
          <td>${s.estado === 'anulada' ? '<span class="tag bad">Anulada</span>' : s.metodo === 'Crédito' ? '<span class="tag warn">A crédito</span>' : '<span class="tag ok">Paga</span>'}</td><td class="num"><b>${mt(s.total)}</b></td></tr>`).join('')}</tbody></table>`
      : `<table class="tbl"><thead><tr><th>Recibo</th><th>Data</th><th>Cliente</th><th>Forma de pagamento</th><th class="num">Valor</th></tr></thead><tbody>
        ${V.map((r) => `<tr class="click" data-r="${r.id}"><td><b>${esc(r.num)}</b></td><td class="tnum">${dNum(r.data)} <span class="mute">${hm(r.data)}</span></td><td>${esc(cliente(r.clienteId)?.nome)}</td><td>${esc(r.metodo)}</td><td class="num"><b>${mt(r.valor)}</b></td></tr>`).join('')}</tbody></table>`;
    if (!L.length) el.querySelector('#tb').innerHTML = '<div class="empty"><b>Sem documentos neste período</b>Escolha outro período ou limpe a pesquisa.</div>';
    el.querySelector('#more').innerHTML = L.length > st.n ? `<button class="btn btn-line" id="mais">Mostrar mais ${Math.min(40, L.length - st.n)}</button>` : '';
    el.querySelector('#mais')?.addEventListener('click', () => { st.n += 40; draw(); });
  };
  draw();

  el.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { st.tab = b.dataset.t; st.n = 40; refresh(); }));
  el.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { st.per = b.dataset.p; st.n = 40; el.querySelectorAll('[data-p]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); }));
  el.querySelector('#tipo')?.addEventListener('change', (e) => { st.tipo = e.target.value; draw(); });
  el.querySelector('#q').addEventListener('input', (e) => { st.q = e.target.value; draw(); });
  el.querySelector('#tb').addEventListener('click', (e) => {
    const tr = e.target.closest('tr'); if (!tr) return;
    if (tr.dataset.s) abrirVenda(db.sales.find((s) => s.id === tr.dataset.s), refresh);
    if (tr.dataset.r) { const r = db.receipts.find((x) => x.id === tr.dataset.r); const html = docRecibo(r); modal({ title: r.num, wide: true, body: html, foot: `<button class="btn btn-line" data-close>Fechar</button><button class="btn btn-red" id="pr">${icon('print')}Imprimir</button>`, onMount: (m) => m.querySelector('#pr').addEventListener('click', () => imprimir(html)) }); }
  });
  el.querySelector('#csv').addEventListener('click', () => {
    const L = list();
    const rows = st.tab === 'vendas'
      ? [['Documento', 'Data', 'Cliente', 'Pagamento', 'Estado', 'Total (MT)', 'IVA (MT)'], ...L.map((s) => [s.num, `${dNum(s.data)} ${hm(s.data)}`, s.clienteId ? cliente(s.clienteId)?.nome : 'Consumidor final', s.metodo, s.estado, s.total, ivaDe(s.total)])]
      : [['Recibo', 'Data', 'Cliente', 'Forma de pagamento', 'Valor (MT)'], ...L.map((r) => [r.num, `${dNum(r.data)} ${hm(r.data)}`, cliente(r.clienteId)?.nome, r.metodo, r.valor])];
    download(`${st.tab}-nacala-comercial.csv`, toCSV(rows), 'text/csv');
  });
}

function abrirVenda(s, refresh) {
  const html = docVenda(s);
  const podeAnular = session.perfil === 'admin' && s.estado !== 'anulada';
  modal({
    title: s.num, wide: true, body: html,
    foot: `<button class="btn btn-line" data-close>Fechar</button>${podeAnular ? '<button class="btn btn-ghost" id="an">Anular</button>' : ''}<button class="btn btn-line" id="tal">Talão</button><button class="btn btn-red" id="pr">${icon('print')}Imprimir A4</button>`,
    onMount: (m) => {
      m.querySelector('#pr').addEventListener('click', () => imprimir(html));
      m.querySelector('#tal').addEventListener('click', () => imprimir(docTalao(s)));
      m.querySelector('#an')?.addEventListener('click', () => modal({
        title: `Anular ${s.num}`,
        body: `<p class="mute" style="margin-bottom:12px">Os produtos voltam ao stock e o valor sai das vendas. O documento fica guardado como anulado.</p><div class="field"><label for="mot">Motivo</label><input class="inp" id="mot" placeholder="Ex.: erro de registo" autofocus></div>`,
        foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-red" id="ok">Anular documento</button>`,
        onMount: (m2) => m2.querySelector('#ok').addEventListener('click', () => {
          const mot = m2.querySelector('#mot').value.trim();
          if (!mot) return tryDo(() => { throw new Error('Escreva o motivo da anulação.'); });
          tryDo(() => anularVenda(s.id, mot), 'Documento anulado'); closeModal(); refresh();
        }),
      }));
    },
  });
}
