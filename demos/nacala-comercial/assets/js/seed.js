// Dados de demonstração da Nacala Comercial.
// Gerados sempre da mesma forma (semente fixa), relativos à data de hoje,
// para o painel ter histórico realista de 60 dias.

import { isoDate, addDays, round2 } from './util.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const CATEGORIAS = ['Cereais e farinhas', 'Óleos e enlatados', 'Bebidas', 'Pequeno-almoço', 'Higiene e limpeza', 'Diversos'];
export const METODOS = ['Dinheiro', 'M-Pesa', 'e-Mola', 'Cartão (POS)', 'Transferência', 'Crédito'];
export const DESPESAS = ['Renda', 'Energia e água', 'Salários', 'Transporte', 'Comunicações', 'Manutenção', 'Impostos e taxas', 'Outras'];
export const PERFIS = {
  admin: { nome: 'Administrador', desc: 'Acesso a tudo, incluindo definições' },
  caixa: { nome: 'Caixa', desc: 'Balcão de venda, clientes e recibos' },
  stock: { nome: 'Stock', desc: 'Produtos, compras e fornecedores' },
  financeiro: { nome: 'Financeiro', desc: 'Contabilidade, faturas e relatórios' },
};

// [sku, nome, categoria, unidade, embalagem(nome, qtd) | null, custo/unid, preço/unid, preço emb | null, stock mínimo, dias até validade | null, fornecedor]
const PRODUTOS = [
  ['ARZ-25', 'Arroz agulha 25 kg', 0, 'saco', null, 1320, 1650, null, 15, 300, 'F1'],
  ['ARZ-01', 'Arroz agulha 1 kg', 0, 'un', ['Fardo', 10], 62, 85, 800, 40, 280, 'F1'],
  ['FMI-25', 'Farinha de milho 25 kg', 0, 'saco', null, 900, 1150, null, 20, 120, 'F2'],
  ['FMI-05', 'Farinha de milho 5 kg', 0, 'un', ['Fardo', 5], 195, 250, 1200, 25, 110, 'F2'],
  ['FTR-02', 'Farinha de trigo 2 kg', 0, 'un', ['Fardo', 10], 118, 160, 1500, 20, 150, 'F2'],
  ['ACU-02', 'Açúcar castanho 2 kg', 0, 'un', ['Fardo', 10], 128, 165, 1580, 30, 360, 'F3'],
  ['ACU-50', 'Açúcar castanho 50 kg', 0, 'saco', null, 3050, 3700, null, 5, 360, 'F3'],
  ['MAS-05', 'Massa esparguete 500 g', 0, 'un', ['Caixa', 20], 38, 55, 1050, 60, 400, 'F4'],
  ['FEI-01', 'Feijão manteiga 1 kg', 0, 'un', ['Saco', 25], 105, 140, 3300, 25, 240, 'F1'],
  ['SAL-01', 'Sal fino 1 kg', 0, 'un', ['Fardo', 20], 22, 35, 640, 30, 700, 'F3'],
  ['OLE-05', 'Óleo alimentar 5 L', 1, 'un', ['Caixa', 4], 510, 650, 2500, 20, 420, 'F4'],
  ['OLE-01', 'Óleo alimentar 1 L', 1, 'un', ['Caixa', 12], 112, 145, 1680, 36, 420, 'F4'],
  ['SAR-125', 'Sardinha em óleo 125 g', 1, 'un', ['Caixa', 50], 52, 75, 3600, 50, 640, 'F5'],
  ['TOM-400', 'Polpa de tomate 400 g', 1, 'un', ['Caixa', 24], 44, 65, 1500, 30, 18, 'F5'],
  ['FEI-LAT', 'Feijão cozido em lata 420 g', 1, 'un', ['Caixa', 24], 58, 85, 1950, 24, 500, 'F5'],
  ['REF-2L', 'Refrigerante 2 L', 2, 'un', ['Grade', 6], 82, 110, 640, 36, 150, 'F6'],
  ['REF-LAT', 'Refrigerante lata 330 ml', 2, 'un', ['Caixa', 24], 36, 50, 1150, 48, 160, 'F6'],
  ['AGU-15', 'Água mineral 1,5 L', 2, 'un', ['Fardo', 6], 30, 45, 260, 48, 365, 'F6'],
  ['CER-LAT', 'Cerveja lata 440 ml', 2, 'un', ['Caixa', 24], 52, 70, 1620, 48, 200, 'F6'],
  ['SUM-01', 'Sumo de fruta 1 L', 2, 'un', ['Caixa', 12], 88, 120, 1380, 24, 12, 'F6'],
  ['LEI-400', 'Leite em pó 400 g', 3, 'un', ['Caixa', 12], 255, 320, 3700, 24, 260, 'F7'],
  ['LEI-01', 'Leite UHT 1 L', 3, 'un', ['Caixa', 12], 78, 105, 1200, 24, 9, 'F7'],
  ['CHA-100', 'Chá preto 100 saquetas', 3, 'un', ['Caixa', 12], 112, 150, 1700, 15, 500, 'F7'],
  ['CAF-200', 'Café solúvel 200 g', 3, 'un', ['Caixa', 6], 265, 340, 1950, 8, 420, 'F7'],
  ['MAR-500', 'Margarina 500 g', 3, 'un', ['Caixa', 12], 128, 165, 1900, 18, 45, 'F7'],
  ['OVO-30', 'Ovos (tabuleiro de 30)', 3, 'un', null, 340, 420, null, 10, 6, 'F8'],
  ['BOL-200', 'Bolachas de água e sal 200 g', 3, 'un', ['Caixa', 24], 34, 50, 1150, 36, 180, 'F7'],
  ['SAB-BAR', 'Sabão em barra 800 g', 4, 'un', ['Caixa', 20], 40, 55, 1050, 40, null, 'F8'],
  ['DET-01', 'Detergente em pó 1 kg', 4, 'un', ['Caixa', 12], 105, 140, 1600, 24, null, 'F8'],
  ['LIX-750', 'Lixívia 750 ml', 4, 'un', ['Caixa', 12], 48, 70, 800, 18, null, 'F8'],
  ['PAP-04', 'Papel higiénico (4 rolos)', 4, 'un', ['Fardo', 12], 70, 95, 1080, 24, null, 'F8'],
  ['PAS-100', 'Pasta de dentes 100 ml', 4, 'un', ['Caixa', 24], 58, 85, 1950, 24, 700, 'F8'],
  ['SAB-TOI', 'Sabonete 175 g', 4, 'un', ['Caixa', 36], 32, 50, 1700, 36, null, 'F8'],
  ['VEL-06', 'Velas (pacote de 6)', 5, 'un', ['Caixa', 20], 42, 60, 1150, 20, null, 'F3'],
  ['FOS-10', 'Fósforos (pacote de 10)', 5, 'un', ['Caixa', 25], 28, 40, 950, 20, null, 'F3'],
  ['CAR-SAC', 'Carvão vegetal (saco)', 5, 'saco', null, 380, 500, null, 10, null, 'F1'],
  ['PIL-AA', 'Pilhas AA (2 un.)', 5, 'un', ['Caixa', 24], 48, 70, 1600, 12, 900, 'F3'],
  ['CRE-100', 'Recarga de gás 9 kg', 5, 'un', null, 1450, 1750, null, 4, null, 'F1'],
];

const FORNECEDORES = [
  ['F1', 'Grossista Nacala Porto, Lda', '400112233', '+258 84 210 4410', 'Nacala-Porto'],
  ['F2', 'Moagem do Norte, SA', '400223344', '+258 86 300 1288', 'Nampula'],
  ['F3', 'Distribuidora Ilha Comercial', '400334455', '+258 87 412 9031', 'Nacala-Porto'],
  ['F4', 'Mercantil Índico, Lda', '400445566', '+258 84 555 2201', 'Nampula'],
  ['F5', 'Conservas & Cia Moçambique', '400556677', '+258 82 710 4432', 'Maputo'],
  ['F6', 'Bebidas do Norte, Lda', '400667788', '+258 84 900 7712', 'Nacala-Porto'],
  ['F7', 'Lacticínios e Afins, Lda', '400778899', '+258 85 120 3345', 'Nampula'],
  ['F8', 'Higiene Total Distribuição', '400889900', '+258 87 333 6190', 'Nacala-Porto'],
];

const CLIENTES = [
  ['C1', 'Barraca da Dona Amina', 'Revendedor', '+258 84 771 2210', 25000],
  ['C2', 'Restaurante Baía de Fernão Veloso', 'Empresa', '+258 86 412 0091', 60000],
  ['C3', 'Escola Primária de Mocone', 'Empresa', '+258 82 640 1173', 40000],
  ['C4', 'Mercearia Ponta Vermelha', 'Revendedor', '+258 87 225 8840', 35000],
  ['C5', 'Abdul Remane', 'Particular', '+258 84 118 3302', 8000],
  ['C6', 'Fátima Momade', 'Particular', '+258 85 900 4417', 6000],
  ['C7', 'Pensão Maiaia', 'Empresa', '+258 86 233 7809', 45000],
  ['C8', 'Bar Esquina do Porto', 'Revendedor', '+258 84 615 2290', 30000],
  ['C9', 'Carlos Muianga', 'Particular', '+258 82 307 6651', 5000],
  ['C10', 'Igreja de Nacala-a-Velha', 'Empresa', '+258 87 504 1126', 20000],
];

export function buildSeed() {
  const r = rng(258);
  const today = new Date();
  const products = PRODUTOS.map(([sku, nome, ci, unidade, emb, custoRef, preco, precoEmb, min, val, forn], i) => ({
    id: `P${i + 1}`, sku, barcode: `60095${String(1000000 + i * 7919).slice(-7)}`, nome, cat: CATEGORIAS[ci], unidade,
    emb: emb ? { nome: emb[0], qtd: emb[1] } : null, custo: round2(Math.min(custoRef, preco / 1.16 / 1.2)), preco, precoEmb, min,
    validade: val == null ? null : isoDate(addDays(today, val)), fornecedorId: forn, stock: 0, ativo: true,
  }));
  const suppliers = FORNECEDORES.map(([id, nome, nuit, tel, cidade]) => ({ id, nome, nuit, tel, cidade }));
  const customers = CLIENTES.map(([id, nome, tipo, tel, limite]) => ({ id, nome, tipo, tel, limite, nuit: '' }));

  const sales = []; const receipts = []; const purchases = []; const supPays = []; const expenses = []; const movements = [];
  let nVD = 0, nFT = 0, nRC = 0, nCP = 0;
  const DAYS = 60;

  // Stock inicial (antes do histórico) = suficiente para 60 dias + margem
  const sold = Object.fromEntries(products.map((p) => [p.id, 0]));
  const weight = products.map((p) => (p.preco < 200 ? 6 : p.preco < 700 ? 3 : 1.4));
  const wSum = weight.reduce((a, b) => a + b, 0);
  const pick = () => { let x = r() * wSum; for (let i = 0; i < products.length; i++) { x -= weight[i]; if (x <= 0) return products[i]; } return products[0]; };

  for (let d = DAYS; d >= 0; d--) {
    const day = addDays(today, -d);
    const dow = day.getDay();
    const isToday = d === 0;
    let n = Math.round((dow === 0 ? 14 : dow === 6 ? 30 : 22) * (0.8 + r() * 0.45) * (1 + (DAYS - d) / 260));
    if (isToday) n = Math.max(6, Math.round(n * Math.min(1, (today.getHours() - 7) / 11)));
    for (let k = 0; k < n; k++) {
      const t = new Date(day); t.setHours(7 + Math.floor(r() * 11), Math.floor(r() * 60), 0, 0);
      if (isToday && t > today) t.setTime(today.getTime() - (n - k) * 60000 * 7);
      const credit = r() < 0.09;
      const cli = credit || r() < 0.12 ? customers[Math.floor(r() * customers.length)] : null;
      const nl = 1 + Math.floor(r() * (cli && cli.tipo !== 'Particular' ? 6 : 3.5));
      const map = new Map();
      for (let j = 0; j < nl; j++) {
        const p = pick();
        const bulk = p.emb && cli && cli.tipo !== 'Particular' && r() < 0.55;
        const q = bulk ? 1 + Math.floor(r() * 3) : 1 + Math.floor(r() * (p.preco < 120 ? 4 : 2));
        const key = p.id + (bulk ? 'E' : 'U');
        const prev = map.get(key);
        if (prev) prev.qtd += q; else map.set(key, { pid: p.id, nome: p.nome + (bulk ? ` (${p.emb.nome} ${p.emb.qtd})` : ''), modo: bulk ? 'emb' : 'un', qtd: q, fator: bulk ? p.emb.qtd : 1, preco: bulk ? p.precoEmb : p.preco, custo: round2(p.custo * (bulk ? p.emb.qtd : 1)) });
      }
      const linhas = [...map.values()];
      linhas.forEach((l) => { sold[l.pid] += l.qtd * l.fator; });
      const total = round2(linhas.reduce((s, l) => s + l.qtd * l.preco, 0));
      const metodo = credit ? 'Crédito' : ['Dinheiro', 'Dinheiro', 'Dinheiro', 'M-Pesa', 'M-Pesa', 'e-Mola', 'Cartão (POS)'][Math.floor(r() * 7)];
      const isFT = !!cli;
      const num = isFT ? `FT ${day.getFullYear()}/${String(++nFT).padStart(4, '0')}` : `VD ${day.getFullYear()}/${String(++nVD).padStart(4, '0')}`;
      sales.push({ id: `S${sales.length + 1}`, num, tipo: isFT ? 'FT' : 'VD', data: t.toISOString(), clienteId: cli?.id || null, linhas, desconto: 0, total, metodo, estado: credit ? 'credito' : 'paga', vencimento: credit ? isoDate(addDays(t, 15)) : null, userId: r() < 0.6 ? 'U2' : 'U1' });
      // Pagamentos de fiado ao fim de alguns dias
      if (credit && d > 3 && r() < (d > 15 ? 0.97 : 0.75)) {
        const pd = addDays(t, 2 + Math.floor(r() * Math.min(12, d - 2))); pd.setHours(9 + Math.floor(r() * 8), 10);
        receipts.push({ id: `R${receipts.length + 1}`, num: `RC ${pd.getFullYear()}/${String(++nRC).padStart(4, '0')}`, data: pd.toISOString(), clienteId: cli.id, valor: total, metodo: r() < 0.5 ? 'M-Pesa' : 'Dinheiro', faturas: [num] });
      }
    }
    // Despesas
    if (day.getDate() === 1 || (d === DAYS)) {
      expenses.push({ id: `D${expenses.length + 1}`, data: new Date(day.setHours(9, 0)).toISOString(), cat: 'Renda', desc: 'Renda do armazém e loja', valor: 35000, metodo: 'Transferência' });
    }
    if (day.getDate() === 25) expenses.push({ id: `D${expenses.length + 1}`, data: new Date(day.setHours(16, 0)).toISOString(), cat: 'Salários', desc: 'Salários de 5 funcionários', valor: 52500, metodo: 'Transferência' });
    if (day.getDate() === 10) expenses.push({ id: `D${expenses.length + 1}`, data: new Date(day.setHours(11, 0)).toISOString(), cat: 'Energia e água', desc: 'EDM e FIPAG', valor: 7800 + Math.round(r() * 1500), metodo: 'M-Pesa' });
    if (dow === 2 || dow === 5) expenses.push({ id: `D${expenses.length + 1}`, data: new Date(day.setHours(14, 0)).toISOString(), cat: 'Transporte', desc: 'Frete de mercadoria', valor: 1500 + Math.round(r() * 1700), metodo: 'Dinheiro' });
    if (day.getDate() === 15) expenses.push({ id: `D${expenses.length + 1}`, data: new Date(day.setHours(10, 0)).toISOString(), cat: 'Comunicações', desc: 'Internet e telefone', valor: 2400, metodo: 'M-Pesa' });
  }

  // Compras: 2 a 3 encomendas por semana, recebidas, para repor o que se vende
  const bySup = {};
  products.forEach((p) => { (bySup[p.fornecedorId] ||= []).push(p); });
  const supIds = Object.keys(bySup);
  for (let d = DAYS - 2, i = 0; d > 1; d -= 2 + Math.floor(r() * 2), i++) {
    const sid = supIds[i % supIds.length];
    const day = addDays(today, -d); day.setHours(10, 30, 0, 0);
    const linhas = bySup[sid].map((p) => ({ pid: p.id, qtd: Math.max(p.min, Math.round((sold[p.id] / DAYS) * 9 * (0.8 + r() * 0.5))), custo: p.custo })).filter((l) => l.qtd > 0);
    const total = round2(linhas.reduce((s, l) => s + l.qtd * l.custo, 0));
    const paga = d > 12 || r() < 0.4;
    const num = `EC ${day.getFullYear()}/${String(++nCP).padStart(4, '0')}`;
    purchases.push({ id: `C${purchases.length + 1}`, num, data: day.toISOString(), recebida: day.toISOString(), fornecedorId: sid, linhas, total, estado: 'recebida', vencimento: isoDate(addDays(day, 30)), ref: `FT-${sid}-${1200 + i}` });
    if (paga) supPays.push({ id: `PG${supPays.length + 1}`, data: addDays(day, Math.min(d - 1, 3 + Math.floor(r() * 8))).toISOString(), fornecedorId: sid, valor: total, metodo: 'Transferência', compraId: `C${purchases.length}` });
  }
  // Uma encomenda em curso (ainda por receber) e um rascunho
  const pend = bySup.F6.map((p) => ({ pid: p.id, qtd: p.min * 2, custo: p.custo }));
  purchases.push({ id: `C${purchases.length + 1}`, num: `EC ${today.getFullYear()}/${String(++nCP).padStart(4, '0')}`, data: addDays(today, -1).toISOString(), fornecedorId: 'F6', linhas: pend, total: round2(pend.reduce((s, l) => s + l.qtd * l.custo, 0)), estado: 'encomendada', vencimento: null, ref: '' });

  // Stock atual = entradas − saídas, com alguns produtos propositadamente em falta
  const received = Object.fromEntries(products.map((p) => [p.id, 0]));
  purchases.filter((c) => c.estado === 'recebida').forEach((c) => c.linhas.forEach((l) => { received[l.pid] += l.qtd; }));
  const LOW = new Set(['OLE-05', 'LEI-01', 'OVO-30', 'FMI-25', 'CRE-100']);
  products.forEach((p) => {
    const base = Math.max(0, received[p.id] - sold[p.id]);
    const target = LOW.has(p.sku) ? Math.max(1, Math.floor(p.min * 0.5)) : Math.max(p.min + 4, base);
    p.stock = target;
  });
  // Pequenas quebras registadas
  movements.push({ id: 'M1', data: addDays(today, -6).toISOString(), pid: products.find((p) => p.sku === 'OVO-30').id, qtd: -2, tipo: 'Quebra', nota: 'Tabuleiros partidos na descarga', userId: 'U3' });
  movements.push({ id: 'M2', data: addDays(today, -3).toISOString(), pid: products.find((p) => p.sku === 'LEI-01').id, qtd: -3, tipo: 'Validade', nota: 'Embalagens fora do prazo', userId: 'U3' });

  return {
    version: 1,
    settings: {
      empresa: { nome: 'Nacala Comercial', nuit: '401 223 875', morada: 'Av. Eduardo Mondlane, Bairro Ontupaia', cidade: 'Nacala-Porto, Nampula', tel: '+258 84 000 0000', email: 'geral@nacalacomercial.co.mz' },
      iva: 16, caixaInicial: 25000,
      rodape: 'Obrigado pela preferência. Mercadoria vendida não se aceita devolução sem fatura.',
      series: { VD: nVD, FT: nFT, RC: nRC, EC: nCP, PG: supPays.length },
    },
    users: [
      { id: 'U1', nome: 'Momade Assane', perfil: 'admin', pin: '1234' },
      { id: 'U2', nome: 'Celeste Namashulua', perfil: 'caixa', pin: '1111' },
      { id: 'U3', nome: 'Ibraimo Saide', perfil: 'stock', pin: '2222' },
      { id: 'U4', nome: 'Rosa Mutemba', perfil: 'financeiro', pin: '3333' },
    ],
    products, suppliers, customers, sales, receipts, purchases, supPays, expenses, movements,
  };
}
