// Clientes: fichas, vendas a crédito (fiado), extrato de conta e recebimentos.

import { esc, icon, mt, dNum, norm, todayISO, initials, thumbColor } from '../util.js';
import { db, cliente, saldoCliente, totalReceber, faturasVencidas, activeSales, registarRecebimento, guardarCliente } from '../store.js';
import { METODOS } from '../seed.js';
import { modal, closeModal, tryDo, formData, verDocumento, docRecibo, docRelatorio, imprimir } from '../ui.js';

let q = '';

export default function clientes(el, { refresh }) {
  const venc = faturasVencidas();
  const devedores = db.customers.filter((c) => saldoCliente(c.id) > 0);
  const mes = todayISO().slice(0, 7);
  const recMes = db.receipts.filter((r) => r.data.slice(0, 7) === mes).reduce((a, r) => a + r.valor, 0);

  el.innerHTML = `
  <section class="grid g-kpi">
    <div class="card kpi"><div class="lbl">Total a receber</div><div class="val">${mt(totalReceber()).replace(',00', '')}</div><div class="hint">${devedores.length} cliente(s) com saldo</div></div>
    <div class="card kpi dark"><div class="lbl">Faturas vencidas</div><div class="val ${venc.length ? 'neg' : ''}">${venc.length}</div><div class="hint">${mt(venc.reduce((a, s) => a + s.falta, 0))} em atraso</div></div>
    <div class="card kpi good"><div class="lbl">Recebido este mês</div><div class="val">${mt(recMes).replace(',00', '')}</div><div class="hint">${db.receipts.filter((r) => r.data.slice(0, 7) === mes).length} recibo(s)</div></div>
    <div class="card kpi"><div class="lbl">Clientes registados</div><div class="val">${db.customers.length}</div><div class="hint">Empresas, revendedores e particulares</div></div>
  </section>
  <section class="card">
    <div class="card-h" style="padding-bottom:14px;flex-wrap:wrap">
      <label class="search" style="width:min(300px,100%)"><span class="sr">Procurar cliente</span>${icon('search')}<input id="q" type="search" placeholder="Nome ou telefone" value="${esc(q)}"></label>
      <span class="spacer"></span><button class="btn btn-red" id="novo">${icon('plus')}Novo cliente</button>
    </div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Cliente</th><th>Tipo</th><th>Telefone</th><th class="num">Limite de crédito</th><th class="num">Em dívida</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>
  </section>`;

  const draw = () => {
    const t = norm(q);
    const L = db.customers.filter((c) => !t || norm(`${c.nome} ${c.tel}`).includes(t)).sort((a, b) => saldoCliente(b.id) - saldoCliente(a.id));
    el.querySelector('#tb').innerHTML = L.map((c) => {
      const s = saldoCliente(c.id); const v = venc.filter((x) => x.clienteId === c.id).length;
      return `<tr><td><div class="prod-cell"><span class="thumb" style="border-radius:50%;background:${thumbColor(c.nome)}">${esc(initials(c.nome))}</span><div><b>${esc(c.nome)}</b>${v ? `<span class="neg">${v} fatura(s) vencida(s)</span>` : ''}</div></div></td>
        <td><span class="tag grey">${esc(c.tipo)}</span></td><td class="tnum">${esc(c.tel || '')}</td><td class="num">${c.limite ? mt(c.limite) : '<span class="mute">Sem crédito</span>'}</td>
        <td class="num ${s > 0 ? 'neg' : 'pos'}"><b>${mt(s)}</b>${c.limite && s > 0 ? `<div class="track" style="height:4px;background:#EEF0F3;border-radius:4px;margin-top:5px;overflow:hidden"><div style="height:100%;width:${Math.min(100, (s / c.limite) * 100)}%;background:${s / c.limite > 0.85 ? 'var(--red)' : 'var(--ink)'}"></div></div>` : ''}</td>
        <td class="num"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn btn-line btn-sm" data-x="${c.id}">Extrato</button><button class="btn btn-line btn-sm" data-ed="${c.id}">Editar</button>${s > 0 ? `<button class="btn btn-dark btn-sm" data-r="${c.id}">Receber</button>` : ''}</div></td></tr>`;
    }).join('') || '<tr><td colspan="6"><div class="empty"><b>Nenhum cliente encontrado</b>Confirme o nome ou crie um cliente novo.</div></td></tr>';
  };
  draw();
  el.querySelector('#q').addEventListener('input', (e) => { q = e.target.value; draw(); });
  el.querySelector('#novo').addEventListener('click', () => formCliente(null, refresh));
  el.querySelector('#tb').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x) extrato(b.dataset.x);
    if (b.dataset.ed) formCliente(cliente(b.dataset.ed), refresh);
    if (b.dataset.r) formRecebimento(b.dataset.r, refresh);
  });
}

function linhasExtrato(cid) {
  const m = [];
  activeSales().filter((s) => s.clienteId === cid && s.metodo === 'Crédito').forEach((s) => m.push({ data: s.data, doc: s.num, desc: `Venda a crédito · vence ${dNum(s.vencimento)}`, deb: s.total, cre: 0 }));
  db.receipts.filter((r) => r.clienteId === cid).forEach((r) => m.push({ data: r.data, doc: r.num, desc: `Pagamento (${r.metodo})`, deb: 0, cre: r.valor }));
  m.sort((a, b) => a.data.localeCompare(b.data));
  let s = 0; m.forEach((x) => { s += x.deb - x.cre; x.saldo = s; });
  return m;
}
function tabelaExtrato(m) {
  return `<table class="tbl"><thead><tr><th>Data</th><th>Documento</th><th>Descrição</th><th class="num">Débito</th><th class="num">Crédito</th><th class="num">Saldo</th></tr></thead><tbody>
    ${m.map((x) => `<tr><td class="tnum">${dNum(x.data)}</td><td><b>${esc(x.doc)}</b></td><td class="mute">${esc(x.desc)}</td><td class="num">${x.deb ? mt(x.deb) : ''}</td><td class="num pos">${x.cre ? mt(x.cre) : ''}</td><td class="num"><b>${mt(x.saldo)}</b></td></tr>`).join('') || '<tr><td colspan="6" class="mute">Este cliente ainda não comprou a crédito.</td></tr>'}</tbody></table>`;
}
function extrato(cid) {
  const c = cliente(cid); const m = linhasExtrato(cid);
  const doc = () => docRelatorio('Extrato de conta', c.nome, `<p style="margin-bottom:12px">Saldo em dívida a ${dNum(new Date())}: <b>${mt(saldoCliente(cid))}</b></p>${tabelaExtrato(m)}`);
  modal({ title: `Extrato · ${c.nome}`, wide: true, body: `<div class="tbl-wrap">${tabelaExtrato(m)}</div>`,
    foot: `<button class="btn btn-line" data-close>Fechar</button><button class="btn btn-red" id="pr">${icon('print')}Imprimir extrato</button>`,
    onMount: (md) => md.querySelector('#pr').addEventListener('click', () => imprimir(doc())) });
}

function formRecebimento(cid, refresh) {
  const c = cliente(cid); const s = saldoCliente(cid);
  modal({
    title: `Receber de ${c.nome}`,
    body: `<form id="fr" class="form-grid"><div class="field"><label for="valor">Valor recebido (MT)</label><input class="inp" id="valor" name="valor" type="number" min="0" step="0.01" value="${s}" autofocus><span class="help">Em dívida: ${mt(s)}</span></div>
      <div class="field"><label for="metodo">Forma de pagamento</label><select class="sel" id="metodo" name="metodo">${METODOS.filter((x) => x !== 'Crédito').map((x) => `<option>${esc(x)}</option>`).join('')}</select></div></form>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-red" id="ok">Registar e emitir recibo</button>`,
    onMount: (m) => m.querySelector('#ok').addEventListener('click', () => {
      const d = formData(m.querySelector('#fr'));
      if (d.valor > s + 0.01) return tryDo(() => { throw new Error(`O valor é maior do que a dívida (${mt(s)}).`); });
      const r = tryDo(() => registarRecebimento({ clienteId: cid, valor: d.valor, metodo: d.metodo }), 'Pagamento registado');
      if (r) { refresh(); verDocumento(r.num, docRecibo(r)); }
    }),
  });
}

function formCliente(c, refresh) {
  const x = c || { nome: '', tipo: 'Particular', tel: '', nuit: '', limite: 0 };
  modal({
    title: c ? 'Editar cliente' : 'Novo cliente',
    body: `<form id="fc" class="form-grid"><div class="field full"><label for="nome">Nome ou empresa</label><input class="inp" id="nome" name="nome" value="${esc(x.nome)}" autofocus></div>
      <div class="field"><label for="tipo">Tipo</label><select class="sel" id="tipo" name="tipo">${['Particular', 'Revendedor', 'Empresa'].map((t) => `<option ${x.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label for="tel">Telefone</label><input class="inp" id="tel" name="tel" value="${esc(x.tel)}" inputmode="tel"></div>
      <div class="field"><label for="nuit">NUIT</label><input class="inp" id="nuit" name="nuit" value="${esc(x.nuit || '')}" inputmode="numeric"></div>
      <div class="field"><label for="limite">Limite de crédito (MT)</label><input class="inp" id="limite" name="limite" type="number" min="0" step="500" value="${x.limite || 0}"><span class="help">0 = só compra a pronto.</span></div></form>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-red" id="ok">${c ? 'Guardar alterações' : 'Criar cliente'}</button>`,
    onMount: (m) => m.querySelector('#ok').addEventListener('click', () => {
      const d = formData(m.querySelector('#fc')); d.limite = d.limite || 0; if (c) d.id = c.id;
      if (tryDo(() => guardarCliente(d), c ? 'Cliente atualizado' : 'Cliente criado')) { closeModal(); refresh(); }
    }),
  });
}
