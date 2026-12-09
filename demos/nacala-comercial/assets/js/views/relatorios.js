// Relatórios: vendas por período, produtos, categorias, formas de pagamento, operadores e stock.

import { esc, icon, mt, mt0, pct, dNum, todayISO, isoDate, addDays, download, toCSV, qtyFmt } from '../util.js';
import { db, activeSales, topProdutos, prod, user, resultado, stockLabel } from '../store.js';
import { CATEGORIAS, METODOS } from '../seed.js';
import { imprimir, docRelatorio } from '../ui.js';

let per = { de: isoDate(addDays(new Date(), -29)), ate: todayISO() };

export default function relatorios(el, { refresh }) {
  const r = resultado(per.de, per.ate);
  const V = r.vendas;
  const top = topProdutos(per.de, per.ate, 15);
  const byCat = CATEGORIAS.map((c) => ({ c, v: V.reduce((a, s) => a + s.linhas.filter((l) => prod(l.pid)?.cat === c).reduce((b, l) => b + l.qtd * l.preco, 0), 0) })).sort((a, b) => b.v - a.v);
  const byPay = METODOS.map((m) => ({ m, v: V.filter((s) => s.metodo === m).reduce((a, s) => a + s.total, 0), n: V.filter((s) => s.metodo === m).length })).filter((x) => x.n);
  const byUser = db.users.map((u) => ({ u, v: V.filter((s) => s.userId === u.id).reduce((a, s) => a + s.total, 0), n: V.filter((s) => s.userId === u.id).length })).filter((x) => x.n);
  const days = Math.max(1, Math.round((new Date(per.ate) - new Date(per.de)) / 864e5) + 1);
  const dia = []; for (let i = 0; i < days; i++) { const k = isoDate(addDays(new Date(per.de), i)); dia.push({ k, v: V.filter((s) => s.data.slice(0, 10) === k).reduce((a, s) => a + s.total, 0) }); }
  const maxD = Math.max(1, ...dia.map((d) => d.v));
  const bars = (arr, key, lab) => { const mx = Math.max(1, ...arr.map((x) => x.v)); return arr.map((x) => `<div class="bar-row"><span>${esc(lab(x))}</span><span class="track"><span class="fill" style="width:${(x.v / mx) * 100}%"></span></span><span class="num small tnum">${mt0(x.v)}</span></div>`).join(''); };
  const topTable = `<table class="tbl"><thead><tr><th>Produto</th><th class="num">Unidades</th><th class="num">Vendas</th><th class="num">Lucro bruto</th><th class="num">Margem</th></tr></thead><tbody>
    ${top.map((t) => { const sIva = t.valor / (1 + db.settings.iva / 100); return `<tr><td>${esc(prod(t.pid)?.nome)}</td><td class="num">${qtyFmt(t.qtd)}</td><td class="num"><b>${mt(t.valor)}</b></td><td class="num pos">${mt(t.lucro)}</td><td class="num">${pct(sIva ? (t.lucro / sIva) * 100 : 0)}</td></tr>`; }).join('')}</tbody></table>`;
  const W = 760, H = 170, bw = (W - 10) / dia.length;

  el.innerHTML = `
  <section class="card"><div class="card-b row" style="gap:14px">
    <div class="seg" role="group" aria-label="Período rápido">${[['7', '7 dias'], ['30', '30 dias'], ['mes', 'Este mês'], ['ant', 'Mês passado']].map(([v, t]) => `<button data-q="${v}">${t}</button>`).join('')}</div>
    <div class="field" style="flex-direction:row;align-items:center;gap:8px"><label for="de">De</label><input class="inp" type="date" id="de" value="${per.de}" style="width:auto"></div>
    <div class="field" style="flex-direction:row;align-items:center;gap:8px"><label for="ate">Até</label><input class="inp" type="date" id="ate" value="${per.ate}" style="width:auto"></div>
    <span class="spacer"></span><button class="btn btn-line" id="csv">${icon('download')}Exportar produtos</button><button class="btn btn-red" id="pr">${icon('print')}Imprimir relatório</button>
  </div></section>
  <section class="grid g-kpi">
    <div class="card kpi"><div class="lbl">Vendas</div><div class="val">${mt0(r.receita)}</div><div class="hint">${V.length} documentos · ${mt0(r.receita / days)} por dia</div></div>
    <div class="card kpi good"><div class="lbl">Lucro bruto</div><div class="val">${mt0(r.bruto)}</div><div class="hint">Margem ${pct(r.receita ? (r.bruto / (r.receita - r.iva)) * 100 : 0)}</div></div>
    <div class="card kpi dark"><div class="lbl">Talão médio</div><div class="val">${mt0(V.length ? r.receita / V.length : 0)}</div><div class="hint">${qtyFmt(V.reduce((a, s) => a + s.linhas.length, 0) / Math.max(1, V.length))} produtos por venda</div></div>
    <div class="card kpi"><div class="lbl">IVA cobrado</div><div class="val">${mt0(r.iva)}</div><div class="hint">A declarar nas Finanças</div></div>
  </section>
  <section class="card"><div class="card-h"><h2>Vendas por dia</h2><span class="mute small">${dNum(per.de)} a ${dNum(per.ate)}</span></div><div class="card-b" id="vd">
    <svg class="chart" viewBox="0 0 ${W} ${H + 24}" role="img" aria-label="Vendas por dia">${dia.map((d, i) => { const h = (d.v / maxD) * H; const wk = new Date(d.k).getDay() === 0; return `<rect x="${5 + i * bw + bw * 0.15}" y="${H - h}" width="${bw * 0.7}" height="${Math.max(h, 1)}" rx="${Math.min(4, bw * 0.2)}" fill="${wk ? '#171717' : '#C91D2C'}"><title>${dNum(d.k)}: ${mt(d.v)}</title></rect>`; }).join('')}
    ${dia.map((d, i) => (i % Math.ceil(dia.length / 8) === 0 ? `<text class="axis" x="${5 + i * bw + bw / 2}" y="${H + 18}" text-anchor="middle">${d.k.slice(8)}/${d.k.slice(5, 7)}</text>` : '')).join('')}</svg>
    <p class="small mute" style="margin-top:6px">Barras pretas: domingos.</p></div></section>
  <section class="grid g-3">
    <div class="card"><div class="card-h"><h2>Por categoria</h2></div><div class="card-b">${bars(byCat, 'v', (x) => x.c)}</div></div>
    <div class="card"><div class="card-h"><h2>Por forma de pagamento</h2></div><div class="card-b">${bars(byPay, 'v', (x) => x.m)}</div></div>
    <div class="card"><div class="card-h"><h2>Por operador</h2></div><div class="card-b">${bars(byUser, 'v', (x) => x.u.nome.split(' ')[0])}</div></div>
  </section>
  <section class="card"><div class="card-h"><h2>Produtos mais vendidos</h2></div><div class="card-b flush tbl-wrap">${topTable}</div></section>
  <section class="card"><div class="card-h"><h2>Stock em loja</h2><span class="mute small">Valor ao custo: ${mt(db.products.reduce((a, p) => a + p.stock * p.custo, 0))}</span><button class="btn btn-line btn-sm" id="pst">${icon('print')}Imprimir inventário</button></div></section>`;

  const set = (de, ate) => { per = { de, ate }; refresh(); };
  el.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
    const d = new Date();
    if (b.dataset.q === '7') set(isoDate(addDays(d, -6)), todayISO());
    if (b.dataset.q === '30') set(isoDate(addDays(d, -29)), todayISO());
    if (b.dataset.q === 'mes') set(`${todayISO().slice(0, 8)}01`, todayISO());
    if (b.dataset.q === 'ant') set(isoDate(new Date(d.getFullYear(), d.getMonth() - 1, 1)), isoDate(new Date(d.getFullYear(), d.getMonth(), 0)));
  }));
  el.querySelector('#de').addEventListener('change', (e) => e.target.value && set(e.target.value, per.ate < e.target.value ? e.target.value : per.ate));
  el.querySelector('#ate').addEventListener('change', (e) => e.target.value && set(per.de > e.target.value ? e.target.value : per.de, e.target.value));
  el.querySelector('#csv').addEventListener('click', () => download(`produtos-vendidos-${per.de}-a-${per.ate}.csv`, toCSV([['Produto', 'Unidades', 'Vendas (MT)', 'Lucro bruto (MT)'], ...topProdutos(per.de, per.ate, 999).map((t) => [prod(t.pid)?.nome, t.qtd, Math.round(t.valor * 100) / 100, Math.round(t.lucro * 100) / 100])]), 'text/csv'));
  el.querySelector('#pr').addEventListener('click', () => imprimir(docRelatorio('Relatório de vendas', `${dNum(per.de)} a ${dNum(per.ate)}`, `
    <div class="doc-meta"><div><h4>Vendas</h4><b>${mt(r.receita)}</b><div class="mute">${V.length} documentos</div></div><div><h4>Lucro bruto</h4><b>${mt(r.bruto)}</b><div class="mute">IVA cobrado ${mt(r.iva)}</div></div></div>
    <h3 style="margin:14px 0 8px">Por categoria</h3><table><thead><tr><th>Categoria</th><th class="num">Vendas</th></tr></thead><tbody>${byCat.map((x) => `<tr><td>${esc(x.c)}</td><td class="num">${mt(x.v)}</td></tr>`).join('')}</tbody></table>
    <h3 style="margin:18px 0 8px">Produtos mais vendidos</h3>${topTable.replace('class="tbl"', '')}`)));
  el.querySelector('#pst').addEventListener('click', () => imprimir(docRelatorio('Inventário de stock', dNum(new Date()), `<table><thead><tr><th>Produto</th><th>Categoria</th><th class="num">Stock</th><th class="num">Custo</th><th class="num">Valor</th></tr></thead><tbody>
    ${db.products.map((p) => `<tr><td>${esc(p.nome)}</td><td>${esc(p.cat)}</td><td class="num">${esc(stockLabel(p))}</td><td class="num">${mt(p.custo)}</td><td class="num">${mt(p.stock * p.custo)}</td></tr>`).join('')}</tbody></table>
    <div class="doc-tot"><div class="g"><span>Total</span><span>${mt(db.products.reduce((a, p) => a + p.stock * p.custo, 0))}</span></div></div>`)));
}
