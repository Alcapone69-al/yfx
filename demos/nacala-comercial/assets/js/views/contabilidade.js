// Contabilidade: resultado do mês, caixa, despesas e contas a receber e a pagar.

import { esc, icon, mt, dNum, hm, pct, todayISO, isoDate, monthName, download, toCSV } from '../util.js';
import { db, resultado, cashMoves, saldoCaixa, registarDespesa, saldoCliente, saldoFornecedor, totalReceber, totalPagar, activeSales, faturasVencidas } from '../store.js';
import { DESPESAS, METODOS } from '../seed.js';
import { modal, closeModal, tryDo, formData, imprimir, docRelatorio } from '../ui.js';

let st = { tab: 'resultados', mes: todayISO().slice(0, 7), metodo: '' };

function meses() {
  const ks = new Set([...db.sales.map((s) => s.data.slice(0, 7)), todayISO().slice(0, 7)]);
  return [...ks].sort().reverse();
}
const mesLabel = (k) => `${monthName(Number(k.slice(5)) - 1)} de ${k.slice(0, 4)}`;
const fimMes = (k) => isoDate(new Date(Number(k.slice(0, 4)), Number(k.slice(5)), 0));

export default function contabilidade(el, { refresh }) {
  el.innerHTML = `<div class="row"><div class="seg" role="tablist">${[['resultados', 'Resultados'], ['caixa', 'Caixa'], ['despesas', 'Despesas'], ['contas', 'Contas a receber e a pagar']].map(([v, t]) => `<button role="tab" data-t="${v}" aria-pressed="${st.tab === v}">${t}</button>`).join('')}</div>
    <span class="spacer"></span>${['resultados', 'despesas'].includes(st.tab) ? `<select class="sel" id="mes" style="width:auto">${meses().map((k) => `<option value="${k}" ${k === st.mes ? 'selected' : ''}>${mesLabel(k)}</option>`).join('')}</select>` : ''}</div>
    <div id="body" class="stack"></div>`;
  el.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { st.tab = b.dataset.t; refresh(); }));
  el.querySelector('#mes')?.addEventListener('change', (e) => { st.mes = e.target.value; refresh(); });
  const body = el.querySelector('#body');
  ({ resultados, caixa, despesas, contas })[st.tab](body, refresh);
}

function resultados(body) {
  const de = `${st.mes}-01`, ate = fimMes(st.mes);
  const r = resultado(de, ate);
  const margem = r.receita ? (r.bruto / (r.receita - r.iva)) * 100 : 0;
  const despCat = DESPESAS.map((c) => ({ c, v: db.expenses.filter((e) => e.cat === c && e.data.slice(0, 7) === st.mes).reduce((a, e) => a + e.valor, 0) })).filter((x) => x.v);
  const linhas = [
    ['Vendas (com IVA)', r.receita, ''], ['IVA a entregar ao Estado', -r.iva, 'mute'], ['Vendas sem IVA', r.receita - r.iva, 'b'],
    ['Custo da mercadoria vendida', -r.custo, ''], ['Lucro bruto', r.bruto, 'b pos'],
    ...despCat.map((x) => [`Despesa · ${x.c}`, -x.v, 'mute']), ['Quebras e produtos fora do prazo', -r.quebras, 'mute'],
    ['Resultado do período', r.liquido, `b ${r.liquido >= 0 ? 'pos' : 'neg'}`],
  ];
  const tabela = `<table class="tbl"><tbody>${linhas.map(([t, v, c]) => `<tr><td class="${c.includes('mute') ? 'mute' : ''}" style="${c.includes('b') ? 'font-weight:600' : ''}">${esc(t)}</td><td class="num ${c.includes('pos') ? 'pos' : ''} ${c.includes('neg') ? 'neg' : ''}" style="${c.includes('b') ? 'font-weight:700' : ''}">${mt(v)}</td></tr>`).join('')}</tbody></table>`;
  const nV = r.vendas.length;
  body.innerHTML = `<section class="grid g-kpi">
      <div class="card kpi"><div class="lbl">Vendas</div><div class="val">${mt(r.receita).replace(',00', '')}</div><div class="hint">${nV} documentos · média ${mt(nV ? r.receita / nV : 0)}</div></div>
      <div class="card kpi good"><div class="lbl">Lucro bruto</div><div class="val">${mt(r.bruto).replace(',00', '')}</div><div class="hint">Margem de ${pct(margem)}</div></div>
      <div class="card kpi dark"><div class="lbl">Despesas</div><div class="val">${mt(r.despesas).replace(',00', '')}</div><div class="hint">${despCat.length} categoria(s)</div></div>
      <div class="card kpi ${r.liquido >= 0 ? 'good' : ''}"><div class="lbl">Resultado</div><div class="val ${r.liquido >= 0 ? 'pos' : 'neg'}">${mt(r.liquido).replace(',00', '')}</div><div class="hint">${mesLabel(st.mes)}</div></div>
    </section>
    <section class="card"><div class="card-h"><h2>Demonstração de resultados · ${mesLabel(st.mes)}</h2><button class="btn btn-line btn-sm" id="pr">${icon('print')}Imprimir</button></div><div class="card-b flush">${tabela}</div></section>`;
  body.querySelector('#pr').addEventListener('click', () => imprimir(docRelatorio('Demonstração de resultados', mesLabel(st.mes), tabela)));
}

function caixa(body) {
  const mv = cashMoves();
  const hoje = todayISO();
  const porMetodo = METODOS.filter((m) => m !== 'Crédito').map((m) => ({ m, v: db.settings.caixaInicial * (m === 'Dinheiro' ? 1 : 0) + mv.filter((x) => x.metodo === m).reduce((a, x) => a + x.valor, 0) }));
  const hojeE = mv.filter((x) => x.data.slice(0, 10) === hoje && x.valor > 0).reduce((a, x) => a + x.valor, 0);
  const hojeS = mv.filter((x) => x.data.slice(0, 10) === hoje && x.valor < 0).reduce((a, x) => a - x.valor, 0);
  const L = mv.filter((x) => !st.metodo || x.metodo === st.metodo).slice(0, 80);
  body.innerHTML = `<section class="grid g-kpi">
      <div class="card kpi dark"><div class="lbl">Saldo total disponível</div><div class="val">${mt(saldoCaixa()).replace(',00', '')}</div><div class="hint">Caixa, carteiras móveis e banco</div></div>
      <div class="card kpi good"><div class="lbl">Entradas de hoje</div><div class="val">${mt(hojeE).replace(',00', '')}</div><div class="hint">Vendas e recebimentos</div></div>
      <div class="card kpi"><div class="lbl">Saídas de hoje</div><div class="val">${mt(hojeS).replace(',00', '')}</div><div class="hint">Despesas e pagamentos</div></div>
      <div class="card kpi"><div class="lbl">Dinheiro em gaveta</div><div class="val">${mt(porMetodo[0].v).replace(',00', '')}</div><div class="hint">Inclui fundo de caixa de ${mt(db.settings.caixaInicial)}</div></div>
    </section>
    <section class="grid g-main">
      <div class="card"><div class="card-h" style="flex-wrap:wrap"><h2>Movimentos</h2><select class="sel" id="met" style="width:auto"><option value="">Todas as formas</option>${METODOS.filter((m) => m !== 'Crédito').map((m) => `<option ${st.metodo === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select><button class="btn btn-line btn-sm" id="csv">${icon('download')}Exportar</button></div>
        <div class="card-b flush tbl-wrap"><table class="tbl"><thead><tr><th>Data</th><th>Movimento</th><th>Descrição</th><th>Forma</th><th class="num">Valor</th></tr></thead><tbody>
        ${L.map((x) => `<tr><td class="tnum">${dNum(x.data)} <span class="mute">${hm(x.data)}</span></td><td><span class="tag ${x.valor > 0 ? 'ok' : 'grey'}">${esc(x.tipo)}</span> <span class="small mute">${esc(x.ref)}</span></td><td>${esc(x.desc || '')}</td><td class="mute">${esc(x.metodo)}</td><td class="num ${x.valor > 0 ? 'pos' : ''}"><b>${x.valor > 0 ? '+' : '−'}${mt(Math.abs(x.valor))}</b></td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><div class="card-h"><h2>Saldo por forma de pagamento</h2></div><div class="card-b">${porMetodo.map((x) => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line-2)"><span>${esc(x.m)}</span><b class="tnum">${mt(x.v)}</b></div>`).join('')}
        <p class="small mute" style="margin-top:12px">Inclui todas as vendas pagas, recebimentos de clientes, despesas e pagamentos a fornecedores desde o início do registo.</p></div></div>
    </section>`;
  body.querySelector('#met').addEventListener('change', (e) => { st.metodo = e.target.value; caixa(body); });
  body.querySelector('#csv').addEventListener('click', () => download('caixa-nacala-comercial.csv', toCSV([['Data', 'Movimento', 'Referência', 'Descrição', 'Forma', 'Valor (MT)'], ...mv.map((x) => [`${dNum(x.data)} ${hm(x.data)}`, x.tipo, x.ref, x.desc, x.metodo, x.valor])]), 'text/csv'));
}

function despesas(body, refresh) {
  const L = db.expenses.filter((e) => e.data.slice(0, 7) === st.mes).sort((a, b) => b.data.localeCompare(a.data));
  const tot = L.reduce((a, e) => a + e.valor, 0);
  const vendas = activeSales().filter((s) => s.data.slice(0, 7) === st.mes).reduce((a, s) => a + s.total, 0);
  body.innerHTML = `<section class="card"><div class="card-h"><h2>Despesas · ${mesLabel(st.mes)}</h2><span class="mute small">Total ${mt(tot)} · ${vendas ? pct((tot / vendas) * 100) : '0%'} das vendas</span><button class="btn btn-red" id="nova">${icon('plus')}Registar despesa</button></div>
    <div class="card-b flush tbl-wrap"><table class="tbl"><thead><tr><th>Data</th><th>Categoria</th><th>Descrição</th><th>Pago com</th><th class="num">Valor</th></tr></thead><tbody>
    ${L.map((e) => `<tr><td class="tnum">${dNum(e.data)}</td><td><span class="tag grey">${esc(e.cat)}</span></td><td>${esc(e.desc)}</td><td class="mute">${esc(e.metodo)}</td><td class="num"><b>${mt(e.valor)}</b></td></tr>`).join('') || '<tr><td colspan="5"><div class="empty"><b>Sem despesas neste mês</b>Registe a renda, a energia, os salários e outros gastos para ver o resultado real.</div></td></tr>'}
    </tbody></table></div></section>`;
  body.querySelector('#nova').addEventListener('click', () => modal({
    title: 'Registar despesa',
    body: `<form id="fd" class="form-grid"><div class="field"><label for="cat">Categoria</label><select class="sel" id="cat" name="cat">${DESPESAS.map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>
      <div class="field"><label for="data">Data</label><input class="inp" id="data" name="data" type="date" value="${todayISO()}"></div>
      <div class="field full"><label for="desc">Descrição</label><input class="inp" id="desc" name="desc" placeholder="Ex.: Fatura da EDM de novembro" autofocus></div>
      <div class="field"><label for="valor">Valor (MT)</label><input class="inp" id="valor" name="valor" type="number" min="0" step="0.01"></div>
      <div class="field"><label for="metodo">Pago com</label><select class="sel" id="metodo" name="metodo">${METODOS.filter((m) => m !== 'Crédito').map((m) => `<option>${esc(m)}</option>`).join('')}</select></div></form>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-red" id="ok">Registar despesa</button>`,
    onMount: (m) => m.querySelector('#ok').addEventListener('click', () => { if (tryDo(() => registarDespesa(formData(m.querySelector('#fd'))), 'Despesa registada')) { closeModal(); refresh(); } }),
  }));
}

function contas(body) {
  const hoje = todayISO();
  const rec = db.customers.map((c) => ({ c, s: saldoCliente(c.id), venc: faturasVencidas().filter((x) => x.clienteId === c.id).length })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  const pag = db.suppliers.map((f) => ({ f, s: saldoFornecedor(f.id) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  body.innerHTML = `<section class="grid g-2">
    <div class="card"><div class="card-h"><h2>A receber</h2><b class="tnum">${mt(totalReceber())}</b></div><div class="card-b flush"><table class="tbl"><tbody>
      ${rec.map((x) => `<tr><td><b>${esc(x.c.nome)}</b>${x.venc ? '<div><span class="tag bad">Com faturas vencidas</span></div>' : ''}</td><td class="num"><b>${mt(x.s)}</b></td></tr>`).join('') || '<tr><td class="mute">Nenhum cliente em dívida.</td></tr>'}
    </tbody></table></div><div class="card-b" style="padding-top:0"><a class="btn btn-line btn-sm" href="#/clientes">Ir para clientes</a></div></div>
    <div class="card"><div class="card-h"><h2>A pagar</h2><b class="tnum">${mt(totalPagar())}</b></div><div class="card-b flush"><table class="tbl"><tbody>
      ${pag.map((x) => `<tr><td><b>${esc(x.f.nome)}</b><div class="small mute">${esc(x.f.cidade)}</div></td><td class="num"><b>${mt(x.s)}</b></td></tr>`).join('') || '<tr><td class="mute">Nada a pagar.</td></tr>'}
    </tbody></table></div><div class="card-b" style="padding-top:0"><a class="btn btn-line btn-sm" href="#/compras">Ir para compras</a></div></div>
  </section>`;
}
