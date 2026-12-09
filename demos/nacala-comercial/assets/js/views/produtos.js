// Produtos e stock: lista com filtros, ficha do produto, acertos de stock e histórico.

import { esc, icon, mt, norm, thumbColor, initials, dNum, hm, download, toCSV, qtyFmt, pct } from '../util.js';
import { db, prod, fornecedor, user, stockLabel, stockState, validadeState, guardarProduto, ajustarStock, session } from '../store.js';
import { CATEGORIAS } from '../seed.js';
import { modal, closeModal, tryDo, formData } from '../ui.js';

let f = { cat: '', estado: '', q: '' };

export default function produtos(el, { refresh }) {
  const q0 = sessionStorage.getItem('nc-q'); if (q0 != null) { f.q = q0; sessionStorage.removeItem('nc-q'); }
  const edit = ['admin', 'stock'].includes(session.perfil);
  const valorStock = db.products.reduce((a, p) => a + p.stock * p.custo, 0);
  const valorVenda = db.products.reduce((a, p) => a + p.stock * p.preco, 0);
  const nBaixo = db.products.filter((p) => p.stock <= p.min).length;
  const nVal = db.products.filter((p) => p.stock > 0 && validadeState(p)?.d <= 21).length;

  el.innerHTML = `
  <section class="grid g-kpi">
    <div class="card kpi dark"><div class="lbl">Produtos ativos</div><div class="val">${db.products.filter((p) => p.ativo).length}</div><div class="hint">${CATEGORIAS.length} categorias</div></div>
    <div class="card kpi"><div class="lbl">Valor do stock (custo)</div><div class="val">${mt(valorStock).replace(',00', '')}</div><div class="hint">Preço de venda: ${mt(valorVenda).replace(',00', '')}</div></div>
    <div class="card kpi"><div class="lbl">Abaixo do mínimo</div><div class="val ${nBaixo ? 'neg' : ''}">${nBaixo}</div><div class="hint">A encomendar</div></div>
    <div class="card kpi"><div class="lbl">A vencer em 21 dias</div><div class="val">${nVal}</div><div class="hint">Vender primeiro ou fazer promoção</div></div>
  </section>
  <section class="card">
    <div class="card-h" style="flex-wrap:wrap;padding-bottom:14px">
      <label class="search" style="width:min(300px,100%)"><span class="sr">Procurar</span>${icon('search')}<input id="q" type="search" placeholder="Nome, código ou código de barras" value="${esc(f.q)}"></label>
      <select class="sel" id="cat" style="width:auto"><option value="">Todas as categorias</option>${CATEGORIAS.map((c) => `<option ${f.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <div class="seg" role="group" aria-label="Estado">${[['', 'Todos'], ['baixo', 'Stock baixo'], ['validade', 'A vencer']].map(([v, t]) => `<button data-e="${v}" aria-pressed="${f.estado === v}">${t}</button>`).join('')}</div>
      <span class="spacer"></span>
      <button class="btn btn-line" id="csv">${icon('download')}Exportar</button>
      ${edit ? `<button class="btn btn-red" id="novo">${icon('plus')}Novo produto</button>` : ''}
    </div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Produto</th><th>Categoria</th><th class="num">Custo</th><th class="num">Preço</th><th class="num">Margem</th><th>Stock</th><th>Validade</th><th>Estado</th></tr></thead><tbody id="tb"></tbody></table></div>
  </section>`;

  const list = () => {
    const t = norm(f.q);
    return db.products.filter((p) => (!f.cat || p.cat === f.cat)
      && (!t || norm(`${p.nome} ${p.sku} ${p.barcode}`).includes(t))
      && (f.estado !== 'baixo' || p.stock <= p.min)
      && (f.estado !== 'validade' || (p.stock > 0 && validadeState(p)?.d <= 21)));
  };
  const draw = () => {
    const L = list();
    el.querySelector('#tb').innerHTML = L.length ? L.map((p) => {
      const st = stockState(p), v = validadeState(p);
      const margem = ((p.preco / (1 + db.settings.iva / 100) - p.custo) / (p.preco / (1 + db.settings.iva / 100))) * 100;
      return `<tr class="click" data-p="${p.id}"><td><div class="prod-cell"><span class="thumb" style="background:${thumbColor(p.cat)}">${esc(initials(p.nome))}</span><div><b>${esc(p.nome)}</b><span>${esc(p.sku)}${p.emb ? ` · ${esc(p.emb.nome)} de ${p.emb.qtd}` : ''}</span></div></div></td>
        <td class="mute">${esc(p.cat)}</td><td class="num">${mt(p.custo)}</td><td class="num"><b>${mt(p.preco)}</b></td><td class="num ${margem < 10 ? 'neg' : 'pos'}">${pct(margem)}</td>
        <td class="tnum">${esc(stockLabel(p))}<div class="small mute">mín. ${p.min}</div></td>
        <td>${p.validade ? `<span class="tnum">${dNum(p.validade)}</span>${v?.txt ? `<div><span class="tag ${v.cls}">${esc(v.txt)}</span></div>` : ''}` : '<span class="mute">—</span>'}</td>
        <td><span class="tag ${st.cls}">${st.txt}</span></td></tr>`;
    }).join('') : '<tr><td colspan="8"><div class="empty"><b>Nenhum produto com estes filtros</b>Limpe a pesquisa ou escolha outra categoria.</div></td></tr>';
  };
  draw();

  el.querySelector('#q').addEventListener('input', (e) => { f.q = e.target.value; draw(); });
  el.querySelector('#cat').addEventListener('change', (e) => { f.cat = e.target.value; draw(); });
  el.querySelectorAll('[data-e]').forEach((b) => b.addEventListener('click', () => { f.estado = b.dataset.e; el.querySelectorAll('[data-e]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw(); }));
  el.querySelector('#tb').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-p]'); if (tr) ficha(tr.dataset.p, edit, refresh); });
  el.querySelector('#novo')?.addEventListener('click', () => formProduto(null, refresh));
  el.querySelector('#csv').addEventListener('click', () => download(`produtos-nacala-comercial.csv`, toCSV([
    ['Código', 'Código de barras', 'Produto', 'Categoria', 'Custo (MT)', 'Preço (MT)', 'Stock (unid.)', 'Stock mínimo', 'Validade'],
    ...list().map((p) => [p.sku, p.barcode, p.nome, p.cat, p.custo, p.preco, p.stock, p.min, p.validade || '']),
  ]), 'text/csv'));
}

function historico(pid) {
  const h = [];
  db.sales.filter((s) => s.estado !== 'anulada').forEach((s) => s.linhas.filter((l) => l.pid === pid).forEach((l) => h.push({ data: s.data, tipo: 'Venda', ref: s.num, qtd: -l.qtd * (l.fator || 1) })));
  db.purchases.filter((c) => c.estado === 'recebida').forEach((c) => c.linhas.filter((l) => l.pid === pid).forEach((l) => h.push({ data: c.recebida || c.data, tipo: 'Compra', ref: c.num, qtd: l.qtd })));
  db.movements.filter((m) => m.pid === pid).forEach((m) => h.push({ data: m.data, tipo: m.tipo, ref: m.nota || '', qtd: m.qtd, who: user(m.userId)?.nome }));
  return h.sort((a, b) => b.data.localeCompare(a.data));
}

function ficha(pid, edit, refresh) {
  const p = prod(pid); const h = historico(pid).slice(0, 14);
  const v = validadeState(p);
  modal({
    title: p.nome, wide: true,
    body: `<div class="grid g-3" style="gap:12px;margin-bottom:18px">
      <div class="card kpi dark" style="box-shadow:none"><div class="lbl">Em stock</div><div class="val" style="font-size:19px">${esc(stockLabel(p))}</div><div class="hint">Mínimo ${p.min} · ${p.stock} unid.</div></div>
      <div class="card kpi" style="box-shadow:none"><div class="lbl">Preço de venda</div><div class="val" style="font-size:19px">${mt(p.preco)}</div><div class="hint">${p.emb ? `${esc(p.emb.nome)} de ${p.emb.qtd}: ${mt(p.precoEmb)}` : `Custo ${mt(p.custo)}`}</div></div>
      <div class="card kpi good" style="box-shadow:none"><div class="lbl">Validade</div><div class="val" style="font-size:19px">${p.validade ? dNum(p.validade) : 'Não aplica'}</div><div class="hint">${v?.txt ? esc(v.txt) : esc(fornecedor(p.fornecedorId)?.nome || '')}</div></div>
    </div>
    <div class="row small mute" style="margin-bottom:14px;gap:18px"><span>Código ${esc(p.sku)}</span><span>Código de barras ${esc(p.barcode)}</span><span>${esc(p.cat)}</span><span>Fornecedor: ${esc(fornecedor(p.fornecedorId)?.nome || '—')}</span></div>
    <h3 style="margin-bottom:8px">Movimentos recentes</h3>
    <div class="tbl-wrap" style="border:1px solid var(--line);border-radius:8px"><table class="tbl"><thead><tr><th>Data</th><th>Movimento</th><th>Referência</th><th class="num">Quantidade</th></tr></thead><tbody>
    ${h.map((x) => `<tr><td class="tnum">${dNum(x.data)} <span class="mute">${hm(x.data)}</span></td><td>${esc(x.tipo)}</td><td class="mute">${esc(x.ref)}${x.who ? ` · ${esc(x.who)}` : ''}</td><td class="num ${x.qtd < 0 ? 'neg' : 'pos'}">${x.qtd > 0 ? '+' : ''}${qtyFmt(x.qtd)}</td></tr>`).join('') || '<tr><td colspan="4" class="mute">Sem movimentos.</td></tr>'}
    </tbody></table></div>`,
    foot: edit ? `<button class="btn btn-line" data-close>Fechar</button><button class="btn btn-dark" id="aj">Acertar stock</button><button class="btn btn-red" id="ed">${icon('edit')}Editar produto</button>` : '<button class="btn btn-line" data-close>Fechar</button>',
    onMount: (m) => {
      m.querySelector('#ed')?.addEventListener('click', () => formProduto(p, refresh));
      m.querySelector('#aj')?.addEventListener('click', () => formAjuste(p, refresh));
    },
  });
}

function formProduto(p, refresh) {
  const x = p || { nome: '', cat: CATEGORIAS[0], unidade: 'un', custo: null, preco: null, min: 10, validade: '', emb: null, precoEmb: null, sku: '', barcode: '', fornecedorId: db.suppliers[0]?.id };
  modal({
    title: p ? 'Editar produto' : 'Novo produto', wide: true,
    body: `<form id="fp" class="form-grid">
      <div class="field full"><label for="nome">Nome do produto</label><input class="inp" id="nome" name="nome" value="${esc(x.nome)}" required autofocus></div>
      <div class="field"><label for="sku">Código interno</label><input class="inp" id="sku" name="sku" value="${esc(x.sku)}" placeholder="Ex.: ARZ-25"></div>
      <div class="field"><label for="barcode">Código de barras</label><input class="inp" id="barcode" name="barcode" value="${esc(x.barcode)}" inputmode="numeric"></div>
      <div class="field"><label for="cat">Categoria</label><select class="sel" id="cat" name="cat">${CATEGORIAS.map((c) => `<option ${x.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div class="field"><label for="unidade">Vende-se por</label><select class="sel" id="unidade" name="unidade"><option value="un" ${x.unidade === 'un' ? 'selected' : ''}>Unidade</option><option value="saco" ${x.unidade === 'saco' ? 'selected' : ''}>Saco</option></select></div>
      <div class="field"><label for="custo">Custo por unidade (MT)</label><input class="inp" id="custo" name="custo" type="number" min="0" step="0.01" value="${x.custo ?? ''}"></div>
      <div class="field"><label for="preco">Preço de venda por unidade (MT)</label><input class="inp" id="preco" name="preco" type="number" min="0" step="0.01" value="${x.preco ?? ''}"><span class="help">Com IVA de ${db.settings.iva}% incluído.</span></div>
      <div class="field"><label for="embNome">Embalagem de revenda</label><input class="inp" id="embNome" name="embNome" value="${esc(x.emb?.nome || '')}" placeholder="Ex.: Caixa, Fardo (opcional)"></div>
      <div class="field"><label for="embQtd">Unidades por embalagem</label><input class="inp" id="embQtd" name="embQtd" type="number" min="0" step="1" value="${x.emb?.qtd ?? ''}"></div>
      <div class="field"><label for="precoEmb">Preço da embalagem (MT)</label><input class="inp" id="precoEmb" name="precoEmb" type="number" min="0" step="0.01" value="${x.precoEmb ?? ''}"></div>
      <div class="field"><label for="min">Stock mínimo (unid.)</label><input class="inp" id="min" name="min" type="number" min="0" step="1" value="${x.min ?? 0}"></div>
      <div class="field"><label for="validade">Validade do lote em loja</label><input class="inp" id="validade" name="validade" type="date" value="${esc(x.validade || '')}"></div>
      <div class="field"><label for="fornecedorId">Fornecedor habitual</label><select class="sel" id="fornecedorId" name="fornecedorId">${db.suppliers.map((s) => `<option value="${s.id}" ${x.fornecedorId === s.id ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select></div>
      ${p ? '' : '<div class="field"><label for="stock">Stock inicial (unid.)</label><input class="inp" id="stock" name="stock" type="number" min="0" step="1" value="0"></div>'}
    </form>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-red" id="sv">${p ? 'Guardar alterações' : 'Criar produto'}</button>`,
    onMount: (m) => m.querySelector('#sv').addEventListener('click', () => {
      const d = formData(m.querySelector('#fp'));
      const data = { nome: d.nome.trim(), sku: d.sku.trim().toUpperCase(), barcode: d.barcode.trim(), cat: d.cat, unidade: d.unidade, custo: d.custo || 0, preco: d.preco, min: d.min || 0, validade: d.validade || null, fornecedorId: d.fornecedorId,
        emb: d.embNome && d.embQtd > 1 ? { nome: d.embNome.trim(), qtd: d.embQtd } : null, precoEmb: d.embNome && d.embQtd > 1 ? (d.precoEmb || d.preco * d.embQtd) : null };
      if (p) data.id = p.id; else data.stock = d.stock || 0;
      if (tryDo(() => guardarProduto(data), p ? 'Produto atualizado' : 'Produto criado')) { closeModal(); refresh(); }
    }),
  });
}

function formAjuste(p, refresh) {
  modal({
    title: `Acertar stock · ${p.nome}`,
    body: `<p class="mute" style="margin-bottom:14px">Em stock: <b>${esc(stockLabel(p))}</b> (${p.stock} unidades).</p>
    <form id="fa" class="form-grid">
      <div class="field"><label for="tipo">Motivo</label><select class="sel" id="tipo" name="tipo"><option value="Contagem">Contagem física</option><option value="Quebra">Quebra ou dano</option><option value="Validade">Fora do prazo</option><option value="Consumo interno">Consumo interno</option><option value="Devolução de cliente">Devolução de cliente</option></select></div>
      <div class="field"><label for="qtd" id="lq">Quantidade contada</label><input class="inp" id="qtd" name="qtd" type="number" step="1" min="0" value="${p.stock}" autofocus></div>
      <div class="field full"><label for="nota">Observação</label><input class="inp" id="nota" name="nota" placeholder="Opcional"></div>
    </form>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-red" id="ok">Registar acerto</button>`,
    onMount: (m) => {
      const tipo = m.querySelector('#tipo'), lq = m.querySelector('#lq'), qtd = m.querySelector('#qtd');
      tipo.addEventListener('change', () => {
        const cont = tipo.value === 'Contagem', dev = tipo.value === 'Devolução de cliente';
        lq.textContent = cont ? 'Quantidade contada' : dev ? 'Unidades devolvidas' : 'Unidades a retirar';
        qtd.value = cont ? p.stock : 1;
      });
      m.querySelector('#ok').addEventListener('click', () => {
        const d = formData(m.querySelector('#fa'));
        const n = Math.floor(d.qtd || 0);
        const delta = d.tipo === 'Contagem' ? n - p.stock : d.tipo === 'Devolução de cliente' ? n : -n;
        if (d.tipo === 'Contagem' && delta === 0) { closeModal(); return; }
        if (tryDo(() => ajustarStock({ pid: p.id, qtd: delta, tipo: d.tipo, nota: d.nota }), 'Stock acertado')) { closeModal(); refresh(); }
      });
    },
  });
}
