// Estado da aplicação, gravação no navegador e regras de negócio.
// Toda a alteração de dados passa por aqui, para o stock, a caixa e as contas baterem certo.

import { buildSeed } from './seed.js';
import { uid, round2, isoDate, todayISO, daysBetween, monthKey } from './util.js';

const KEY = 'nacala-comercial-erp-v1';
const SESSION = 'nacala-comercial-sessao';
const listeners = new Set();

export let db = load();
export let session = loadSession();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const d = JSON.parse(raw); if (d && d.version === 1) return d; }
  } catch { /* armazenamento indisponível: segue com dados de demonstração */ }
  return buildSeed();
}
function loadSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION)) || null; } catch { return null; }
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* sem espaço ou modo privado */ }
  listeners.forEach((fn) => fn());
}
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function resetDemo() { db = buildSeed(); save(); }
export function importBackup(obj) {
  if (!obj || obj.version !== 1 || !Array.isArray(obj.products)) throw new Error('O ficheiro não é uma cópia de segurança deste sistema.');
  db = obj; save();
}

// ---------- Sessão e permissões ----------
export const ROTAS = {
  painel: ['admin', 'caixa', 'stock', 'financeiro'],
  balcao: ['admin', 'caixa'],
  produtos: ['admin', 'stock', 'caixa'],
  compras: ['admin', 'stock', 'financeiro'],
  clientes: ['admin', 'caixa', 'financeiro'],
  documentos: ['admin', 'caixa', 'financeiro'],
  contabilidade: ['admin', 'financeiro'],
  relatorios: ['admin', 'financeiro', 'stock'],
  definicoes: ['admin'],
};
export const can = (rota) => !!session && (ROTAS[rota] || []).includes(session.perfil);
export const me = () => db.users.find((u) => u.id === session?.userId);
export function login(userId, pin) {
  const u = db.users.find((x) => x.id === userId);
  if (!u || u.pin !== String(pin).trim()) return false;
  session = { userId: u.id, perfil: u.perfil };
  try { sessionStorage.setItem(SESSION, JSON.stringify(session)); } catch { /* ignora */ }
  return true;
}
export function logout() { session = null; try { sessionStorage.removeItem(SESSION); } catch { /* ignora */ } }

// ---------- Consultas ----------
export const prod = (id) => db.products.find((p) => p.id === id);
export const cliente = (id) => db.customers.find((c) => c.id === id);
export const fornecedor = (id) => db.suppliers.find((s) => s.id === id);
export const user = (id) => db.users.find((u) => u.id === id);
export const activeSales = () => db.sales.filter((s) => s.estado !== 'anulada');

/** Stock em texto: "3 Caixa + 5 un" quando há embalagem. */
export function stockLabel(p, q = p.stock) {
  const u = p.unidade === 'saco' ? 'sacos' : 'un';
  if (!p.emb || q < p.emb.qtd) return `${q} ${u}`;
  const e = Math.floor(q / p.emb.qtd), rest = q % p.emb.qtd;
  return `${e} ${p.emb.nome.toLowerCase()}${e > 1 ? 's' : ''}${rest ? ` + ${rest} ${u}` : ''}`;
}
export function stockState(p) {
  if (p.stock <= 0) return { cls: 'bad', txt: 'Esgotado' };
  if (p.stock <= p.min) return { cls: 'warn', txt: 'Stock baixo' };
  return { cls: 'ok', txt: 'Disponível' };
}
export function validadeState(p) {
  if (!p.validade) return null;
  const d = daysBetween(new Date(), p.validade);
  if (d < 0) return { cls: 'bad', txt: 'Fora do prazo', d };
  if (d <= 21) return { cls: 'warn', txt: `Vence em ${d} dia${d === 1 ? '' : 's'}`, d };
  return { cls: 'grey', txt: '', d };
}
export const saleCost = (s) => round2(s.linhas.reduce((a, l) => a + l.qtd * l.custo, 0));
export const ivaDe = (total) => round2(total - total / (1 + db.settings.iva / 100));

/** Quanto um cliente deve: faturas a crédito − recebimentos. */
export function saldoCliente(cid) {
  const deb = activeSales().filter((s) => s.clienteId === cid && s.metodo === 'Crédito').reduce((a, s) => a + s.total, 0);
  const cre = db.receipts.filter((r) => r.clienteId === cid).reduce((a, r) => a + r.valor, 0);
  return round2(deb - cre);
}
/** Quanto devemos a um fornecedor: compras recebidas − pagamentos. */
export function saldoFornecedor(sid) {
  const deb = db.purchases.filter((c) => c.fornecedorId === sid && c.estado === 'recebida').reduce((a, c) => a + c.total, 0);
  const pag = db.supPays.filter((p) => p.fornecedorId === sid).reduce((a, p) => a + p.valor, 0);
  return round2(deb - pag);
}
export const totalReceber = () => round2(db.customers.reduce((a, c) => a + Math.max(0, saldoCliente(c.id)), 0));
export const totalPagar = () => round2(db.suppliers.reduce((a, s) => a + Math.max(0, saldoFornecedor(s.id)), 0));

/** Movimentos de caixa (entradas e saídas de dinheiro), de todas as origens. */
export function cashMoves() {
  const m = [];
  activeSales().filter((s) => s.metodo !== 'Crédito').forEach((s) => m.push({ data: s.data, tipo: 'Venda', ref: s.num, desc: s.clienteId ? cliente(s.clienteId)?.nome : 'Venda ao balcão', metodo: s.metodo, valor: s.total }));
  db.receipts.forEach((r) => m.push({ data: r.data, tipo: 'Recebimento', ref: r.num, desc: cliente(r.clienteId)?.nome, metodo: r.metodo, valor: r.valor }));
  db.expenses.forEach((e) => m.push({ data: e.data, tipo: 'Despesa', ref: e.cat, desc: e.desc, metodo: e.metodo, valor: -e.valor }));
  db.supPays.forEach((p) => m.push({ data: p.data, tipo: 'Pagamento', ref: db.purchases.find((c) => c.id === p.compraId)?.num || '', desc: fornecedor(p.fornecedorId)?.nome, metodo: p.metodo, valor: -p.valor }));
  return m.sort((a, b) => b.data.localeCompare(a.data));
}
export const saldoCaixa = () => round2(db.settings.caixaInicial + cashMoves().reduce((a, x) => a + x.valor, 0));

/** Resultado de um período [de, ate] (datas ISO, inclusive). */
export function resultado(de, ate) {
  const inP = (d) => { const k = d.slice(0, 10); return k >= de && k <= ate; };
  const vendas = activeSales().filter((s) => inP(s.data));
  const receita = round2(vendas.reduce((a, s) => a + s.total, 0));
  const custo = round2(vendas.reduce((a, s) => a + saleCost(s), 0));
  const iva = ivaDe(receita);
  const despesas = round2(db.expenses.filter((e) => inP(e.data)).reduce((a, e) => a + e.valor, 0));
  const quebras = round2(db.movements.filter((m) => inP(m.data) && m.qtd < 0).reduce((a, m) => a + Math.abs(m.qtd) * (prod(m.pid)?.custo || 0), 0));
  const bruto = round2(receita - iva - custo);
  return { vendas, receita, custo, iva, despesas, quebras, bruto, liquido: round2(bruto - despesas - quebras) };
}

/** Série diária de entradas e saídas de dinheiro nos últimos n dias. */
export function serieCaixa(n = 30) {
  const out = []; const moves = cashMoves();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i); const k = isoDate(d);
    const day = moves.filter((m) => m.data.slice(0, 10) === k);
    out.push({ k, ent: round2(day.filter((m) => m.valor > 0).reduce((a, m) => a + m.valor, 0)), sai: round2(-day.filter((m) => m.valor < 0).reduce((a, m) => a + m.valor, 0)) });
  }
  return out;
}

export function topProdutos(de, ate, n = 5) {
  const acc = {};
  activeSales().filter((s) => { const k = s.data.slice(0, 10); return k >= de && k <= ate; }).forEach((s) => s.linhas.forEach((l) => {
    const a = (acc[l.pid] ||= { pid: l.pid, qtd: 0, valor: 0, lucro: 0 });
    a.qtd += l.qtd * (l.fator || 1); a.valor += l.qtd * l.preco; a.lucro += l.qtd * (l.preco / (1 + db.settings.iva / 100) - l.custo);
  }));
  return Object.values(acc).sort((a, b) => b.valor - a.valor).slice(0, n);
}

export const alertasStock = () => db.products.filter((p) => p.ativo && p.stock <= p.min).sort((a, b) => a.stock / Math.max(1, a.min) - b.stock / Math.max(1, b.min));
export const alertasValidade = () => db.products.filter((p) => p.ativo && p.stock > 0 && validadeState(p)?.d <= 21).sort((a, b) => a.validade.localeCompare(b.validade));
/** Faturas a crédito ainda em aberto, com o valor em falta. Os pagamentos abatem as faturas mais antigas primeiro. */
export function faturasAbertas(cid) {
  const ids = cid ? [cid] : db.customers.map((c) => c.id);
  const out = [];
  ids.forEach((id) => {
    let pago = db.receipts.filter((r) => r.clienteId === id).reduce((a, r) => a + r.valor, 0);
    activeSales().filter((s) => s.clienteId === id && s.metodo === 'Crédito').sort((a, b) => a.data.localeCompare(b.data)).forEach((s) => {
      const abate = Math.min(pago, s.total); pago -= abate;
      const falta = round2(s.total - abate);
      if (falta > 0.009) out.push({ ...s, falta });
    });
  });
  return out;
}
export const faturasVencidas = () => faturasAbertas().filter((s) => s.vencimento && s.vencimento < todayISO());

// ---------- Ações ----------
function nextNum(serie, date = new Date()) {
  db.settings.series[serie] = (db.settings.series[serie] || 0) + 1;
  return `${serie} ${new Date(date).getFullYear()}/${String(db.settings.series[serie]).padStart(4, '0')}`;
}

/** Regista uma venda do balcão. Linhas: {pid, modo:'un'|'emb', qtd, preco}. */
export function registarVenda({ linhas, clienteId, metodo, desconto = 0, vencimento, recebido }) {
  if (!linhas.length) throw new Error('Adicione pelo menos um produto.');
  if (metodo === 'Crédito' && !clienteId) throw new Error('Para vender a crédito escolha o cliente.');
  for (const l of linhas) {
    const p = prod(l.pid); const fator = l.modo === 'emb' ? p.emb.qtd : 1;
    if (l.qtd * fator > p.stock) throw new Error(`Não há stock suficiente de ${p.nome}. Disponível: ${stockLabel(p)}.`);
  }
  if (metodo === 'Crédito') {
    const c = cliente(clienteId); const bruto = linhas.reduce((a, l) => a + l.qtd * l.preco, 0) - desconto;
    if (c.limite && saldoCliente(clienteId) + bruto > c.limite) throw new Error(`${c.nome} passaria o limite de crédito. Peça um pagamento ou aumente o limite na ficha do cliente.`);
  }
  const ls = linhas.map((l) => {
    const p = prod(l.pid); const fator = l.modo === 'emb' ? p.emb.qtd : 1;
    p.stock -= l.qtd * fator;
    return { pid: p.id, nome: p.nome + (l.modo === 'emb' ? ` (${p.emb.nome} ${p.emb.qtd})` : ''), modo: l.modo, qtd: l.qtd, fator, preco: l.preco, custo: round2(p.custo * fator) };
  });
  const total = round2(ls.reduce((a, l) => a + l.qtd * l.preco, 0) - desconto);
  const tipo = clienteId ? 'FT' : 'VD';
  const s = { id: uid('S'), num: nextNum(tipo), tipo, data: new Date().toISOString(), clienteId: clienteId || null, linhas: ls, desconto: round2(desconto), total, metodo, estado: metodo === 'Crédito' ? 'credito' : 'paga', vencimento: metodo === 'Crédito' ? vencimento : null, userId: session?.userId, recebido: recebido || null };
  db.sales.push(s); save();
  return s;
}

export function anularVenda(id, motivo) {
  const s = db.sales.find((x) => x.id === id);
  if (!s || s.estado === 'anulada') return;
  s.linhas.forEach((l) => { const p = prod(l.pid); if (p) p.stock += l.qtd * (l.fator || 1); });
  s.estado = 'anulada'; s.motivo = motivo; s.anuladaPor = session?.userId; save();
}

export function registarRecebimento({ clienteId, valor, metodo }) {
  if (!(valor > 0)) throw new Error('Indique o valor recebido.');
  const r = { id: uid('R'), num: nextNum('RC'), data: new Date().toISOString(), clienteId, valor: round2(valor), metodo, userId: session?.userId };
  db.receipts.push(r); save(); return r;
}

export function guardarProduto(data) {
  if (!data.nome?.trim()) throw new Error('Indique o nome do produto.');
  if (!(data.preco > 0)) throw new Error('Indique o preço de venda.');
  if (data.id) { Object.assign(prod(data.id), data); }
  else {
    const p = { id: uid('P'), stock: 0, ativo: true, ...data };
    if (data.stock > 0) db.movements.push({ id: uid('M'), data: new Date().toISOString(), pid: p.id, qtd: data.stock, tipo: 'Stock inicial', nota: '', userId: session?.userId });
    db.products.push(p);
  }
  save();
}

export function ajustarStock({ pid, qtd, tipo, nota }) {
  const p = prod(pid);
  if (!qtd) throw new Error('Indique a quantidade.');
  if (p.stock + qtd < 0) throw new Error(`Não pode tirar mais do que existe (${stockLabel(p)}).`);
  p.stock += qtd;
  db.movements.push({ id: uid('M'), data: new Date().toISOString(), pid, qtd, tipo, nota, userId: session?.userId });
  save();
}

export function guardarEncomenda(c) {
  if (!c.fornecedorId) throw new Error('Escolha o fornecedor.');
  c.linhas = c.linhas.filter((l) => l.pid && l.qtd > 0);
  if (!c.linhas.length) throw new Error('Adicione pelo menos um produto à encomenda.');
  c.total = round2(c.linhas.reduce((a, l) => a + l.qtd * l.custo, 0));
  if (c.id) Object.assign(db.purchases.find((x) => x.id === c.id), c);
  else db.purchases.push({ ...c, id: uid('C'), num: nextNum('EC'), data: new Date().toISOString() });
  save();
}

/** Recebe a mercadoria: entra no stock, atualiza o custo e cria a conta a pagar. */
export function receberEncomenda(id, { ref, vencimento, validades = {} }) {
  const c = db.purchases.find((x) => x.id === id);
  c.linhas.forEach((l) => {
    const p = prod(l.pid);
    const totalQ = p.stock + l.qtd;
    p.custo = totalQ > 0 ? round2((p.stock * p.custo + l.qtd * l.custo) / totalQ) : l.custo; // custo médio
    p.stock = totalQ;
    if (validades[l.pid]) p.validade = validades[l.pid];
  });
  Object.assign(c, { estado: 'recebida', recebida: new Date().toISOString(), ref, vencimento });
  save();
}

export function pagarFornecedor({ fornecedorId, valor, metodo, compraId }) {
  if (!(valor > 0)) throw new Error('Indique o valor a pagar.');
  db.supPays.push({ id: uid('PG'), data: new Date().toISOString(), fornecedorId, valor: round2(valor), metodo, compraId: compraId || null, userId: session?.userId });
  save();
}

export function registarDespesa(e) {
  if (!(e.valor > 0)) throw new Error('Indique o valor da despesa.');
  if (!e.desc?.trim()) throw new Error('Descreva a despesa.');
  db.expenses.push({ id: uid('D'), data: e.data ? new Date(`${e.data}T12:00:00`).toISOString() : new Date().toISOString(), cat: e.cat, desc: e.desc.trim(), valor: round2(e.valor), metodo: e.metodo, userId: session?.userId });
  save();
}

export function guardarCliente(c) {
  if (!c.nome?.trim()) throw new Error('Indique o nome do cliente.');
  if (c.id) Object.assign(cliente(c.id), c); else db.customers.push({ ...c, id: uid('C') });
  save();
}
export function guardarFornecedor(f) {
  if (!f.nome?.trim()) throw new Error('Indique o nome do fornecedor.');
  if (f.id) Object.assign(fornecedor(f.id), f); else db.suppliers.push({ ...f, id: uid('F') });
  save();
}
export function guardarDefinicoes(patch) { Object.assign(db.settings.empresa, patch.empresa || {}); if (patch.iva != null) db.settings.iva = patch.iva; if (patch.rodape != null) db.settings.rodape = patch.rodape; save(); }
export function guardarUtilizador(u) {
  if (!u.nome?.trim()) throw new Error('Indique o nome.');
  if (!/^\d{4}$/.test(u.pin || '')) throw new Error('O PIN tem de ter 4 algarismos.');
  if (u.id) Object.assign(user(u.id), u); else db.users.push({ ...u, id: uid('U') });
  save();
}

export const mesAtual = () => monthKey(new Date());
