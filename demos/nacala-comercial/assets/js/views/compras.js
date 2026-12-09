// Compras: encomendas a fornecedores, receção de mercadoria, pagamentos e fichas de fornecedores.

import { esc, icon, mt, dNum, isoDate, addDays, round2, todayISO } from '../util.js';
import { db, prod, fornecedor, saldoFornecedor, totalPagar, guardarEncomenda, receberEncomenda, pagarFornecedor, guardarFornecedor, stockLabel, alertasStock } from '../store.js';
import { METODOS } from '../seed.js';
import { modal, closeModal, tryDo, formData, verDocumento, docEncomenda } from '../ui.js';

let tab = 'encomendas';
const ESTADO = { rascunho: ['grey', 'Rascunho'], encomendada: ['warn', 'Por receber'], recebida: ['ok', 'Recebida'] };

/** Quanto falta pagar de uma compra concreta. */
const emFalta = (c) => round2(c.total - db.supPays.filter((p) => p.compraId === c.id).reduce((a, p) => a + p.valor, 0));

export default function compras(el, { refresh }) {
  const porReceber = db.purchases.filter((c) => c.estado === 'encomendada');
  const vencidas = db.purchases.filter((c) => c.estado === 'recebida' && c.vencimento && c.vencimento < todayISO() && emFalta(c) > 0);
  const mes = db.purchases.filter((c) => c.estado === 'recebida' && (c.recebida || c.data).slice(0, 7) === todayISO().slice(0, 7)).reduce((a, c) => a + c.total, 0);

  el.innerHTML = `
  <section class="grid g-kpi">
    <div class="card kpi"><div class="lbl">A pagar a fornecedores</div><div class="val">${mt(totalPagar()).replace(',00', '')}</div><div class="hint">${vencidas.length ? `<span class="neg">${vencidas.length} fatura(s) vencida(s)</span>` : 'Nada vencido'}</div></div>
    <div class="card kpi dark"><div class="lbl">Compras do mês</div><div class="val">${mt(mes).replace(',00', '')}</div><div class="hint">Mercadoria recebida</div></div>
    <div class="card kpi"><div class="lbl">Encomendas por receber</div><div class="val">${porReceber.length}</div><div class="hint">${mt(porReceber.reduce((a, c) => a + c.total, 0))}</div></div>
    <div class="card kpi good"><div class="lbl">Fornecedores</div><div class="val">${db.suppliers.length}</div><div class="hint">${alertasStock().length} produto(s) a repor</div></div>
  </section>
  <section class="card">
    <div class="card-h" style="padding-bottom:14px;flex-wrap:wrap">
      <div class="seg" role="tablist"><button role="tab" data-t="encomendas" aria-pressed="${tab === 'encomendas'}">Encomendas</button><button role="tab" data-t="fornecedores" aria-pressed="${tab === 'fornecedores'}">Fornecedores</button></div>
      <span class="spacer"></span>
      ${tab === 'encomendas' ? `<button class="btn btn-line" id="sug">Sugerir reposição</button><button class="btn btn-red" id="nova">${icon('plus')}Nova encomenda</button>` : `<button class="btn btn-red" id="novof">${icon('plus')}Novo fornecedor</button>`}
    </div>
    <div class="tbl-wrap" id="body"></div>
  </section>`;

  const body = el.querySelector('#body');
  if (tab === 'encomendas') {
    const L = [...db.purchases].sort((a, b) => b.data.localeCompare(a.data));
    body.innerHTML = `<table class="tbl"><thead><tr><th>Encomenda</th><th>Fornecedor</th><th>Data</th><th>Estado</th><th>Pagamento</th><th class="num">Total</th></tr></thead><tbody>
      ${L.map((c) => { const [cls, t] = ESTADO[c.estado]; const falta = c.estado === 'recebida' ? emFalta(c) : null;
        const pg = falta == null ? '<span class="mute">—</span>' : falta <= 0 ? '<span class="tag ok">Paga</span>' : c.vencimento < todayISO() ? `<span class="tag bad">Vencida · ${mt(falta)}</span>` : `<span class="tag warn">Vence ${dNum(c.vencimento)}</span>`;
        return `<tr class="click" data-c="${c.id}"><td><b>${esc(c.num)}</b><div class="small mute">${c.linhas.length} produto(s)</div></td><td>${esc(fornecedor(c.fornecedorId)?.nome)}</td><td class="tnum">${dNum(c.data)}</td><td><span class="tag ${cls}">${t}</span></td><td>${pg}</td><td class="num"><b>${mt(c.total)}</b></td></tr>`; }).join('')}
    </tbody></table>`;
    body.querySelectorAll('tr[data-c]').forEach((tr) => tr.addEventListener('click', () => abrirEncomenda(tr.dataset.c, refresh)));
    el.querySelector('#nova').addEventListener('click', () => formEncomenda(null, refresh));
    el.querySelector('#sug').addEventListener('click', () => sugerir(refresh));
  } else {
    body.innerHTML = `<table class="tbl"><thead><tr><th>Fornecedor</th><th>NUIT</th><th>Contacto</th><th>Cidade</th><th class="num">Em dívida</th><th></th></tr></thead><tbody>
      ${db.suppliers.map((s) => { const sd = saldoFornecedor(s.id); return `<tr><td><b>${esc(s.nome)}</b></td><td class="tnum mute">${esc(s.nuit || '—')}</td><td class="tnum">${esc(s.tel || '')}</td><td>${esc(s.cidade || '')}</td><td class="num ${sd > 0 ? 'neg' : 'pos'}"><b>${mt(sd)}</b></td>
        <td class="num"><div class="row" style="justify-content:flex-end;flex-wrap:nowrap"><button class="btn btn-line btn-sm" data-ed="${s.id}">Editar</button>${sd > 0 ? `<button class="btn btn-dark btn-sm" data-pg="${s.id}">Pagar</button>` : ''}</div></td></tr>`; }).join('')}
    </tbody></table>`;
    body.querySelectorAll('[data-ed]').forEach((b) => b.addEventListener('click', () => formFornecedor(fornecedor(b.dataset.ed), refresh)));
    body.querySelectorAll('[data-pg]').forEach((b) => b.addEventListener('click', () => formPagamento(b.dataset.pg, null, refresh)));
    el.querySelector('#novof').addEventListener('click', () => formFornecedor(null, refresh));
  }
  el.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.t; refresh(); }));

  if (sessionStorage.getItem('nc-repor')) { sessionStorage.removeItem('nc-repor'); sugerir(refresh); }
}

/** Quantidade sugerida: repor até 2× o mínimo, arredondado à embalagem. */
function qtdSugerida(p) {
  let q = Math.max(0, p.min * 2 - p.stock);
  if (p.emb) q = Math.ceil(q / p.emb.qtd) * p.emb.qtd;
  return q;
}
function sugerir(refresh) {
  const falta = alertasStock();
  if (!falta.length) { tryDo(() => { throw new Error('Nenhum produto está abaixo do mínimo.'); }); return; }
  const porForn = {};
  falta.forEach((p) => { (porForn[p.fornecedorId] ||= []).push(p); });
  modal({
    title: 'Sugestão de reposição',
    body: `<p class="mute" style="margin-bottom:14px">Produtos abaixo do mínimo, agrupados por fornecedor. Escolha um fornecedor para criar a encomenda já preenchida.</p>
      ${Object.entries(porForn).map(([fid, ps]) => `<div class="card" style="box-shadow:none;margin-bottom:10px"><div class="card-h" style="padding-bottom:10px"><h3 style="flex:1">${esc(fornecedor(fid)?.nome)}</h3><button class="btn btn-red btn-sm" data-f="${fid}">Criar encomenda</button></div>
      <div class="card-b" style="padding-top:0">${ps.map((p) => `<div class="row small" style="justify-content:space-between;padding:4px 0"><span>${esc(p.nome)} <span class="mute">· resta ${esc(stockLabel(p))}</span></span><b class="tnum">+${qtdSugerida(p)}</b></div>`).join('')}</div></div>`).join('')}`,
    onMount: (m) => m.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => {
      const fid = b.dataset.f;
      formEncomenda({ fornecedorId: fid, estado: 'rascunho', linhas: porForn[fid].map((p) => ({ pid: p.id, qtd: qtdSugerida(p), custo: p.custo })) }, refresh);
    })),
  });
}

function formEncomenda(c0, refresh) {
  const c = c0 ? JSON.parse(JSON.stringify(c0)) : { fornecedorId: db.suppliers[0].id, estado: 'rascunho', linhas: [] };
  const opts = (sel) => db.products.filter((p) => p.ativo).map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.nome)}</option>`).join('');
  const m = modal({
    title: c.id ? `Editar ${c.num}` : 'Nova encomenda', wide: true,
    body: `<div class="form-grid" style="margin-bottom:16px"><div class="field"><label for="forn">Fornecedor</label><select class="sel" id="forn">${db.suppliers.map((s) => `<option value="${s.id}" ${s.id === c.fornecedorId ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select></div>
      <div class="field"><label>Produtos habituais deste fornecedor</label><button class="btn btn-line" id="hab" type="button">Adicionar todos</button></div></div>
      <div class="tbl-wrap" style="border:1px solid var(--line);border-radius:8px"><table class="tbl"><thead><tr><th>Produto</th><th class="num" style="width:110px">Quantidade</th><th class="num" style="width:140px">Custo unit. (MT)</th><th class="num">Total</th><th></th></tr></thead><tbody id="ln"></tbody></table></div>
      <div class="row" style="margin-top:12px"><button class="btn btn-ghost" id="addl" type="button">${icon('plus')}Adicionar linha</button><span class="spacer"></span><span class="mute">Total</span><b id="tt" class="tnum" style="font-size:18px"></b></div>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-dark" id="rasc">Guardar rascunho</button><button class="btn btn-red" id="enc">Marcar como encomendada</button>`,
  });
  const ln = m.querySelector('#ln');
  const draw = () => {
    ln.innerHTML = c.linhas.map((l, i) => `<tr><td><select class="sel" data-k="pid" data-i="${i}">${opts(l.pid)}</select></td>
      <td><input class="inp" type="number" min="1" step="1" data-k="qtd" data-i="${i}" value="${l.qtd}" style="text-align:right"></td>
      <td><input class="inp" type="number" min="0" step="0.01" data-k="custo" data-i="${i}" value="${l.custo}" style="text-align:right"></td>
      <td class="num tnum">${mt(l.qtd * l.custo)}</td><td><button class="btn btn-ghost btn-sm" data-rm="${i}" aria-label="Remover">${icon('trash')}</button></td></tr>`).join('') || '<tr><td colspan="5" class="mute" style="text-align:center;padding:20px">Ainda sem produtos.</td></tr>';
    m.querySelector('#tt').textContent = mt(c.linhas.reduce((a, l) => a + l.qtd * l.custo, 0));
  };
  draw();
  ln.addEventListener('change', (e) => {
    const t = e.target, i = t.dataset.i; if (i == null) return;
    if (t.dataset.k === 'pid') { c.linhas[i].pid = t.value; c.linhas[i].custo = prod(t.value).custo; }
    else c.linhas[i][t.dataset.k] = Number(t.value) || 0;
    draw();
  });
  ln.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { c.linhas.splice(b.dataset.rm, 1); draw(); } });
  m.querySelector('#forn').addEventListener('change', (e) => { c.fornecedorId = e.target.value; });
  m.querySelector('#addl').addEventListener('click', () => { const p = db.products.find((x) => x.fornecedorId === c.fornecedorId) || db.products[0]; c.linhas.push({ pid: p.id, qtd: p.emb?.qtd || 1, custo: p.custo }); draw(); });
  m.querySelector('#hab').addEventListener('click', () => {
    db.products.filter((p) => p.fornecedorId === c.fornecedorId && !c.linhas.some((l) => l.pid === p.id)).forEach((p) => c.linhas.push({ pid: p.id, qtd: qtdSugerida(p) || p.emb?.qtd || p.min, custo: p.custo }));
    draw();
  });
  const guardar = (estado) => { c.estado = estado; if (tryDo(() => guardarEncomenda(c), estado === 'rascunho' ? 'Rascunho guardado' : 'Encomenda registada')) { closeModal(); refresh(); } };
  m.querySelector('#rasc').addEventListener('click', () => guardar('rascunho'));
  m.querySelector('#enc').addEventListener('click', () => guardar('encomendada'));
}

function abrirEncomenda(id, refresh) {
  const c = db.purchases.find((x) => x.id === id);
  const falta = c.estado === 'recebida' ? emFalta(c) : 0;
  const btns = { rascunho: '<button class="btn btn-dark" id="ed">Editar</button><button class="btn btn-red" id="enc">Marcar como encomendada</button>', encomendada: '<button class="btn btn-dark" id="ed">Editar</button><button class="btn btn-green" id="rec">Receber mercadoria</button>', recebida: falta > 0 ? `<button class="btn btn-red" id="pg">Pagar ${mt(falta)}</button>` : '' }[c.estado];
  modal({
    title: c.num, wide: true, body: docEncomenda(c),
    foot: `<button class="btn btn-line" data-close>Fechar</button><button class="btn btn-line" id="pr">${icon('print')}Imprimir</button>${btns}`,
    onMount: (m) => {
      m.querySelector('#pr').addEventListener('click', () => verDocumento(c.num, docEncomenda(c)));
      m.querySelector('#ed')?.addEventListener('click', () => formEncomenda(c, refresh));
      m.querySelector('#enc')?.addEventListener('click', () => { if (tryDo(() => guardarEncomenda({ ...c, estado: 'encomendada' }), 'Encomenda registada')) { closeModal(); refresh(); } });
      m.querySelector('#rec')?.addEventListener('click', () => formRececao(c, refresh));
      m.querySelector('#pg')?.addEventListener('click', () => formPagamento(c.fornecedorId, c, refresh));
    },
  });
}

function formRececao(c, refresh) {
  modal({
    title: `Receber ${c.num}`, wide: true,
    body: `<p class="mute" style="margin-bottom:14px">Confira as quantidades com a guia do fornecedor. Ao confirmar, a mercadoria entra no stock e a compra fica em contas a pagar.</p>
    <form id="fr"><div class="form-grid" style="margin-bottom:16px">
      <div class="field"><label for="ref">Nº da fatura do fornecedor</label><input class="inp" id="ref" name="ref" placeholder="Ex.: FT 2026/1532" autofocus></div>
      <div class="field"><label for="venc">Pagar até</label><input class="inp" id="venc" name="venc" type="date" value="${isoDate(addDays(new Date(), 30))}"></div></div>
      <div class="tbl-wrap" style="border:1px solid var(--line);border-radius:8px"><table class="tbl"><thead><tr><th>Produto</th><th class="num">Quantidade</th><th>Validade do lote</th></tr></thead><tbody>
      ${c.linhas.map((l) => { const p = prod(l.pid); return `<tr><td>${esc(p.nome)}</td><td class="num tnum">${l.qtd}</td><td>${p.validade !== null && p.validade !== undefined ? `<input class="inp" type="date" name="val_${p.id}" style="height:34px">` : '<span class="mute">Não aplica</span>'}</td></tr>`; }).join('')}
      </tbody></table></div></form>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-green" id="ok">${icon('check')}Confirmar receção</button>`,
    onMount: (m) => m.querySelector('#ok').addEventListener('click', () => {
      const d = formData(m.querySelector('#fr'));
      const validades = {}; Object.entries(d).forEach(([k, v]) => { if (k.startsWith('val_') && v) validades[k.slice(4)] = v; });
      if (tryDo(() => receberEncomenda(c.id, { ref: d.ref, vencimento: d.venc, validades }), 'Mercadoria recebida e adicionada ao stock')) { closeModal(); refresh(); }
    }),
  });
}

function formPagamento(fid, compra, refresh) {
  const f = fornecedor(fid); const valor = compra ? emFalta(compra) : saldoFornecedor(fid);
  modal({
    title: `Pagar a ${f.nome}`,
    body: `<form id="fp" class="form-grid"><div class="field"><label for="valor">Valor (MT)</label><input class="inp" id="valor" name="valor" type="number" min="0" step="0.01" value="${valor}" autofocus><span class="help">${compra ? `Em falta na ${esc(compra.num)}` : `Dívida total: ${mt(valor)}`}</span></div>
      <div class="field"><label for="metodo">Forma de pagamento</label><select class="sel" id="metodo" name="metodo">${METODOS.filter((x) => x !== 'Crédito').map((x) => `<option ${x === 'Transferência' ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div></form>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-red" id="ok">Registar pagamento</button>`,
    onMount: (m) => m.querySelector('#ok').addEventListener('click', () => {
      const d = formData(m.querySelector('#fp'));
      let compraId = compra?.id;
      if (!compraId) compraId = db.purchases.filter((c) => c.fornecedorId === fid && c.estado === 'recebida' && emFalta(c) > 0).sort((a, b) => a.data.localeCompare(b.data))[0]?.id;
      if (tryDo(() => pagarFornecedor({ fornecedorId: fid, valor: d.valor, metodo: d.metodo, compraId }), 'Pagamento registado')) { closeModal(); refresh(); }
    }),
  });
}

function formFornecedor(s, refresh) {
  const x = s || { nome: '', nuit: '', tel: '', cidade: 'Nacala-Porto' };
  modal({
    title: s ? 'Editar fornecedor' : 'Novo fornecedor',
    body: `<form id="ff" class="form-grid"><div class="field full"><label for="nome">Nome</label><input class="inp" id="nome" name="nome" value="${esc(x.nome)}" autofocus></div>
      <div class="field"><label for="nuit">NUIT</label><input class="inp" id="nuit" name="nuit" value="${esc(x.nuit)}" inputmode="numeric"></div>
      <div class="field"><label for="tel">Telefone</label><input class="inp" id="tel" name="tel" value="${esc(x.tel)}" inputmode="tel"></div>
      <div class="field full"><label for="cidade">Cidade</label><input class="inp" id="cidade" name="cidade" value="${esc(x.cidade)}"></div></form>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-red" id="ok">${s ? 'Guardar alterações' : 'Criar fornecedor'}</button>`,
    onMount: (m) => m.querySelector('#ok').addEventListener('click', () => {
      const d = formData(m.querySelector('#ff')); if (s) d.id = s.id;
      if (tryDo(() => guardarFornecedor(d), s ? 'Fornecedor atualizado' : 'Fornecedor criado')) { closeModal(); refresh(); }
    }),
  });
}
