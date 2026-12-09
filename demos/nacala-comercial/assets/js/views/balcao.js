// Balcão de venda: procurar ou ler o código, montar o carrinho, cobrar e emitir o talão.

import { esc, icon, mt, norm, thumbColor, initials, round2, todayISO, isoDate, addDays } from '../util.js';
import { db, prod, cliente, stockLabel, registarVenda, saldoCliente, ivaDe } from '../store.js';
import { CATEGORIAS, METODOS } from '../seed.js';
import { modal, closeModal, toast, tryDo, imprimir, docTalao, docVenda } from '../ui.js';

const cart = { linhas: [], clienteId: '', metodo: 'Dinheiro', desconto: 0, recebido: null };
let filtro = { cat: '', q: '' };

const METODO_ICON = { Dinheiro: 'cash', 'M-Pesa': 'phone', 'e-Mola': 'phone', 'Cartão (POS)': 'card', Transferência: 'bank', Crédito: 'book' };

export default function balcao(el) {
  el.innerHTML = `<div class="pos-grid">
    <section class="stack" style="gap:14px">
      <div class="row">
        <label class="search" style="width:auto;flex:1;min-width:220px"><span class="sr">Procurar ou ler código de barras</span>${icon('barcode')}<input id="q" type="search" placeholder="Nome, código ou leia o código de barras" autofocus autocomplete="off"></label>
      </div>
      <div class="cats" role="group" aria-label="Categorias"><button class="chip" data-c="" aria-pressed="${!filtro.cat}">Todos</button>${CATEGORIAS.map((c) => `<button class="chip" data-c="${esc(c)}" aria-pressed="${filtro.cat === c}">${esc(c)}</button>`).join('')}</div>
      <div class="pgrid" id="grid"></div>
    </section>
    <aside class="card cart" aria-label="Carrinho">
      <div class="card-h" style="padding-bottom:12px;border-bottom:1px solid var(--line)"><h2>Venda atual</h2><button class="btn btn-ghost btn-sm" id="limpar">Limpar</button></div>
      <div style="padding:12px 18px 0"><div class="field"><label for="cli">Cliente</label><select class="sel" id="cli"><option value="">Consumidor final</option>${db.customers.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></div></div>
      <div class="cart-lines" id="lines"></div>
      <div class="totals" id="tot"></div>
    </aside></div>
    <button class="cart-fab btn btn-red btn-lg" id="fab" hidden></button>`;

  const q = el.querySelector('#q');
  q.value = filtro.q;
  el.querySelector('#cli').value = cart.clienteId;

  const drawGrid = () => {
    const t = norm(filtro.q);
    const list = db.products.filter((p) => p.ativo && (!filtro.cat || p.cat === filtro.cat) && (!t || norm(`${p.nome} ${p.sku} ${p.barcode}`).includes(t)));
    el.querySelector('#grid').innerHTML = list.length ? list.map((p) => `<button class="pcard" data-p="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
      <span class="row" style="gap:8px;flex-wrap:nowrap"><span class="thumb" style="background:${thumbColor(p.cat)}">${esc(initials(p.nome))}</span><span class="st">${p.stock <= 0 ? 'Esgotado' : esc(stockLabel(p))}</span></span>
      <b>${esc(p.nome)}</b><span class="price">${mt(p.preco)}</span>${p.emb ? `<span class="st">${esc(p.emb.nome)} de ${p.emb.qtd}: ${mt(p.precoEmb)}</span>` : ''}</button>`).join('')
      : '<div class="empty" style="grid-column:1/-1"><b>Nenhum produto encontrado</b>Experimente outro nome ou confirme o código.</div>';
  };

  const drawCart = () => {
    const L = el.querySelector('#lines');
    L.innerHTML = cart.linhas.length ? cart.linhas.map((l, i) => {
      const p = prod(l.pid);
      return `<div class="cline"><b>${esc(p.nome)}</b><span class="num"><b class="tnum">${mt(l.qtd * l.preco)}</b></span>
        <span class="meta">${p.emb ? `<span class="seg" style="padding:2px;margin-right:6px"><button data-m="${i}" data-v="un" aria-pressed="${l.modo === 'un'}" style="padding:2px 8px">Unid.</button><button data-m="${i}" data-v="emb" aria-pressed="${l.modo === 'emb'}" style="padding:2px 8px">${esc(p.emb.nome)}</button></span>` : ''}${mt(l.preco)} ${l.modo === 'emb' ? `por ${esc(p.emb.nome.toLowerCase())}` : p.unidade === 'saco' ? 'por saco' : 'por unidade'}</span>
        <span class="qty"><button data-d="${i}" aria-label="Menos">−</button><input data-q="${i}" type="number" min="1" value="${l.qtd}" aria-label="Quantidade"><button data-i="${i}" aria-label="Mais">+</button></span></div>`;
    }).join('') : '<div class="empty"><b>Carrinho vazio</b>Toque num produto ou leia o código de barras.</div>';

    const sub = round2(cart.linhas.reduce((a, l) => a + l.qtd * l.preco, 0));
    const total = Math.max(0, round2(sub - (cart.desconto || 0)));
    const troco = cart.metodo === 'Dinheiro' && cart.recebido ? cart.recebido - total : null;
    const cli = cart.clienteId ? cliente(cart.clienteId) : null;
    el.querySelector('#tot').innerHTML = `
      <div class="ln"><span>Subtotal</span><span class="tnum">${mt(sub)}</span></div>
      <div class="ln"><span>Desconto</span><span><input id="desc" class="inp" type="number" min="0" step="1" value="${cart.desconto || ''}" placeholder="0" style="height:30px;width:110px;text-align:right"></span></div>
      <div class="ln"><span>IVA ${db.settings.iva}% incluído</span><span class="tnum">${mt(ivaDe(total))}</span></div>
      <div class="grand"><span class="mute">Total</span><b>${mt(total)}</b></div>
      <div class="pay-methods" role="group" aria-label="Forma de pagamento" style="margin-top:14px">${METODOS.map((m) => `<button data-pay="${esc(m)}" aria-pressed="${cart.metodo === m}">${icon(METODO_ICON[m])}<span>${esc(m)}</span></button>`).join('')}</div>
      ${cart.metodo === 'Dinheiro' ? `<div class="row" style="margin-top:12px;flex-wrap:nowrap"><div class="field" style="flex:1"><label for="rec">Valor recebido</label><input id="rec" class="inp" type="number" min="0" step="10" value="${cart.recebido ?? ''}" placeholder="${total}"></div><div style="text-align:right;min-width:120px"><div class="small mute">Troco</div><b class="tnum ${troco != null && troco < 0 ? 'neg' : 'pos'}" style="font-size:18px">${troco == null ? '—' : mt(troco)}</b></div></div>` : ''}
      ${cart.metodo === 'Crédito' ? `<p class="small ${cli ? 'mute' : 'neg'}" style="margin-top:10px">${cli ? `${esc(cli.nome)} deve ${mt(saldoCliente(cli.id))} de um limite de ${mt(cli.limite)}. Vence a ${isoDate(addDays(new Date(), 15)).split('-').reverse().join('/')}.` : 'Escolha o cliente para vender a crédito.'}</p>` : ''}
      <button class="btn btn-red btn-lg btn-block" id="fechar" style="margin-top:14px" ${cart.linhas.length ? '' : 'disabled'}>Cobrar ${mt(total)}</button>`;
    // Atalho no telemóvel: mostra o total e leva ao carrinho, que fica por baixo dos produtos.
    const fab = el.querySelector('#fab'); const n = cart.linhas.reduce((a, l) => a + l.qtd, 0);
    fab.hidden = !n; fab.textContent = `Ver venda · ${n} artigo${n === 1 ? '' : 's'} · ${mt(total)}`;
  };

  const add = (pid, modo = 'un') => {
    const p = prod(pid); if (!p || p.stock <= 0) return toast(`${p ? p.nome : 'Produto'} está esgotado.`, true);
    const ex = cart.linhas.find((l) => l.pid === pid && l.modo === modo);
    if (ex) ex.qtd += 1; else cart.linhas.push({ pid, modo, qtd: 1, preco: modo === 'emb' ? p.precoEmb : p.preco });
    drawCart();
  };

  drawGrid(); drawCart();
  el.querySelector('#fab').addEventListener('click', () => el.querySelector('.cart').scrollIntoView({ behavior: 'smooth', block: 'start' }));

  q.addEventListener('input', () => { filtro.q = q.value; drawGrid(); });
  q.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const v = q.value.trim(); if (!v) return;
    const p = db.products.find((x) => x.barcode === v || x.sku.toLowerCase() === v.toLowerCase());
    if (p) { add(p.id); q.value = ''; filtro.q = ''; drawGrid(); }
    else { const first = el.querySelector('.pcard:not([disabled])'); if (first) { add(first.dataset.p); q.select(); } }
  });
  el.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => {
    filtro.cat = b.dataset.c; el.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawGrid();
  }));
  el.querySelector('#grid').addEventListener('click', (e) => { const b = e.target.closest('.pcard'); if (b && !b.disabled) add(b.dataset.p); });
  el.querySelector('#cli').addEventListener('change', (e) => { cart.clienteId = e.target.value; drawCart(); });
  el.querySelector('#limpar').addEventListener('click', () => { Object.assign(cart, { linhas: [], desconto: 0, recebido: null }); drawCart(); });

  const lines = el.querySelector('#lines');
  lines.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) cart.linhas[b.dataset.i].qtd++;
    if (b.dataset.d) { const l = cart.linhas[b.dataset.d]; l.qtd--; if (l.qtd <= 0) cart.linhas.splice(b.dataset.d, 1); }
    if (b.dataset.m) { const l = cart.linhas[b.dataset.m]; const p = prod(l.pid); l.modo = b.dataset.v; l.preco = l.modo === 'emb' ? p.precoEmb : p.preco; }
    drawCart();
  });
  lines.addEventListener('change', (e) => { if (e.target.dataset.q) { const v = Math.max(0, Math.floor(Number(e.target.value) || 0)); if (v) cart.linhas[e.target.dataset.q].qtd = v; else cart.linhas.splice(e.target.dataset.q, 1); drawCart(); } });

  const tot = el.querySelector('#tot');
  tot.addEventListener('change', (e) => {
    if (e.target.id === 'desc') { cart.desconto = Math.max(0, Number(e.target.value) || 0); drawCart(); }
    if (e.target.id === 'rec') { cart.recebido = e.target.value === '' ? null : Number(e.target.value); drawCart(); }
  });
  tot.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pay) { cart.metodo = b.dataset.pay; if (cart.metodo !== 'Dinheiro') cart.recebido = null; drawCart(); }
    if (b.id === 'fechar') cobrar();
  });

  function cobrar() {
    const total = round2(cart.linhas.reduce((a, l) => a + l.qtd * l.preco, 0) - (cart.desconto || 0));
    if (cart.metodo === 'Dinheiro' && cart.recebido != null && cart.recebido < total) return toast(`O valor recebido é menor que o total (${mt(total)}).`, true);
    const s = tryDo(() => registarVenda({ ...cart, vencimento: isoDate(addDays(new Date(), 15)) }));
    if (!s) return;
    Object.assign(cart, { linhas: [], desconto: 0, recebido: null, clienteId: '' });
    el.querySelector('#cli').value = '';
    drawGrid(); drawCart();
  el.querySelector('#fab').addEventListener('click', () => el.querySelector('.cart').scrollIntoView({ behavior: 'smooth', block: 'start' }));
    modal({
      title: 'Venda registada',
      body: `<div style="text-align:center;padding:6px 0 4px"><span style="display:inline-grid;place-items:center;width:52px;height:52px;border-radius:50%;background:var(--green-l);color:var(--green-d)">${icon('check')}</span>
        <h2 style="margin-top:12px;font-size:28px" class="tnum">${mt(s.total)}</h2><p class="mute" style="margin-top:4px">${esc(s.num)} · ${esc(s.metodo)}${s.recebido ? ` · Troco ${mt(s.recebido - s.total)}` : ''}</p></div>`,
      foot: `<button class="btn btn-line" id="a4">${icon('documentos')}Fatura A4</button><button class="btn btn-dark" id="tal">${icon('print')}Imprimir talão</button><button class="btn btn-red" id="nova" autofocus>Nova venda</button>`,
      onMount: (m) => {
        m.querySelector('#tal').addEventListener('click', () => imprimir(docTalao(s)));
        m.querySelector('#a4').addEventListener('click', () => imprimir(docVenda(s)));
        m.querySelector('#nova').addEventListener('click', () => { closeModal(); el.querySelector('#q').focus(); });
      },
    });
  }
}
