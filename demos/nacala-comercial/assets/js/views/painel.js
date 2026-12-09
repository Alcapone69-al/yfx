// Painel: indicadores do dia e do mês, fluxo de caixa, alertas e últimas vendas.

import { esc, icon, mt, mt0, pct, todayISO, isoDate, addDays, hm, dShort, thumbColor, initials } from '../util.js';
import { db, activeSales, resultado, totalReceber, totalPagar, serieCaixa, topProdutos, alertasStock, alertasValidade, faturasVencidas, prod, cliente, stockLabel, validadeState, can, me } from '../store.js';
import { lineChart, verDocumento, docVenda } from '../ui.js';
import { CATEGORIAS } from '../seed.js';

export default function painel(el, { go }) {
  const hoje = todayISO();
  const ontem = isoDate(addDays(new Date(), -1));
  // Compara com ontem até à mesma hora, para a comparação ser justa a meio do dia.
  const hhmm = new Date().toTimeString().slice(0, 5);
  const ateHora = (s) => new Date(s.data).toTimeString().slice(0, 5) <= hhmm;
  const vHoje = activeSales().filter((s) => s.data.slice(0, 10) === hoje).reduce((a, s) => a + s.total, 0);
  const vOntem = activeSales().filter((s) => s.data.slice(0, 10) === ontem && ateHora(s)).reduce((a, s) => a + s.total, 0);
  const nHoje = activeSales().filter((s) => s.data.slice(0, 10) === hoje).length;
  const d = new Date();
  const ini = `${hoje.slice(0, 8)}01`;
  const res = resultado(ini, hoje);
  const iniAnt = isoDate(new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const fimAnt = isoDate(new Date(d.getFullYear(), d.getMonth() - 1, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth(), 0).getDate())));
  const resAnt = resultado(iniAnt, fimAnt);
  const varV = vOntem ? ((vHoje - vOntem) / vOntem) * 100 : 0;
  const varM = resAnt.receita ? ((res.receita - resAnt.receita) / resAnt.receita) * 100 : 0;
  const serie = serieCaixa(30);
  // Desenha o gráfico à largura real do ecrã, para as legendas terem tamanho legível no telemóvel.
  const cw = Math.round(Math.max(300, Math.min(760, (el.clientWidth || 760) - (el.clientWidth < 900 ? 36 : 420))));
  const chart = lineChart(serie, { w: cw, h: cw < 500 ? 200 : 250, labels: { ent: 'Entradas', sai: 'Saídas' } });
  const stockA = alertasStock(), valA = alertasValidade(), venc = faturasVencidas();
  const top = topProdutos(isoDate(addDays(new Date(), -29)), hoje, 1)[0];
  const ult = activeSales().slice(-7).reverse();
  const cats = CATEGORIAS.map((c) => ({ c, v: res.vendas.reduce((a, s) => a + s.linhas.filter((l) => prod(l.pid)?.cat === c).reduce((b, l) => b + l.qtd * l.preco, 0), 0) })).sort((a, b) => b.v - a.v);
  const catMax = Math.max(1, ...cats.map((x) => x.v));
  const trend = (v, txt) => `<span class="trend ${v >= 0 ? 'up' : 'down'}">${v >= 0 ? '▲' : '▼'} ${pct(Math.abs(v))}</span> <span>${txt}</span>`;
  const hora = d.getHours();

  el.innerHTML = `
  <p class="mute" style="margin-top:-6px">${hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}, ${esc(me().nome.split(' ')[0])}. Hoje já entraram ${nHoje} venda${nHoje === 1 ? '' : 's'} na caixa.</p>
  <section class="grid g-kpi" aria-label="Indicadores">
    <div class="card kpi"><div class="lbl">Vendas de hoje</div><div class="val">${mt0(vHoje)}</div><div class="hint">${trend(varV, 'face a ontem à mesma hora')}</div></div>
    <div class="card kpi good"><div class="lbl">Vendas do mês</div><div class="val">${mt0(res.receita)}</div><div class="hint">${trend(varM, 'face ao mesmo período do mês passado')}</div></div>
    <div class="card kpi dark"><div class="lbl">A receber de clientes</div><div class="val">${mt0(totalReceber())}</div><div class="hint">${venc.length ? `<span class="neg">${venc.length} fatura${venc.length > 1 ? 's' : ''} vencida${venc.length > 1 ? 's' : ''}</span>` : 'Sem faturas vencidas'}</div></div>
    <div class="card kpi"><div class="lbl">A pagar a fornecedores</div><div class="val">${mt0(totalPagar())}</div><div class="hint">${db.purchases.filter((c) => c.estado === 'encomendada').length} encomenda(s) por receber</div></div>
  </section>

  <section class="grid g-main">
    <div class="stack">
      <div class="card">
        <div class="card-h"><h2>Fluxo de caixa</h2><div class="legend"><span><i style="background:#C91D2C"></i>Entradas</span><span><i style="background:#171717"></i>Saídas</span></div></div>
        <div class="card-b"><div id="cf">${chart.svg}</div>
          <div class="stats">
            <div><span class="small mute">Lucro bruto do mês</span><b class="pos">${mt(res.bruto)}</b></div>
            <div><span class="small mute">Despesas do mês</span><b>${mt(res.despesas)}</b></div>
            <div><span class="small mute">Resultado do mês</span><b class="${res.liquido >= 0 ? 'pos' : 'neg'}">${mt(res.liquido)}</b></div>
          </div></div>
      </div>
      <div class="card">
        <div class="card-h"><h2>Últimas vendas</h2>${can('documentos') ? '<a class="btn btn-ghost btn-sm" href="#/documentos">Ver todas</a>' : ''}</div>
        <div class="card-b flush tbl-wrap"><table class="tbl"><thead><tr><th>Documento</th><th>Cliente</th><th>Hora</th><th>Pagamento</th><th class="num">Total</th></tr></thead><tbody>
          ${ult.map((s) => `<tr class="click" data-s="${s.id}"><td><b>${esc(s.num)}</b></td><td>${esc(s.clienteId ? cliente(s.clienteId)?.nome : 'Consumidor final')}</td><td class="mute">${s.data.slice(0, 10) === hoje ? hm(s.data) : dShort(s.data)}</td><td>${s.metodo === 'Crédito' ? '<span class="tag warn">Crédito</span>' : `<span class="tag ok">${esc(s.metodo)}</span>`}</td><td class="num"><b>${mt(s.total)}</b></td></tr>`).join('')}
        </tbody></table></div>
      </div>
    </div>

    <div class="stack">
      <div class="redbox">
        <div class="row" style="position:relative;z-index:1;margin-bottom:12px"><h2 style="flex:1">Alertas de stock</h2><span class="tag" style="background:#fff;color:var(--red)">${stockA.length + valA.length}</span></div>
        ${stockA.slice(0, 3).map((p) => `<div class="alert-item"><span class="thumb" style="background:${thumbColor(p.cat)}">${esc(initials(p.nome))}</span><div style="flex:1;min-width:0"><b>${esc(p.nome)}</b><span>Resta ${esc(stockLabel(p))} · mínimo ${p.min}</span></div><span class="tag ${p.stock <= 0 ? 'bad' : 'warn'}">${p.stock <= 0 ? 'Esgotado' : 'Baixo'}</span></div>`).join('')}
        ${valA.slice(0, 2).map((p) => `<div class="alert-item"><span class="thumb" style="background:#171717">${icon('clock')}</span><div style="flex:1;min-width:0"><b>${esc(p.nome)}</b><span>${esc(validadeState(p).txt)} · ${esc(stockLabel(p))} em loja</span></div></div>`).join('')}
        ${!stockA.length && !valA.length ? '<div class="alert-item"><b>Tudo em ordem. Nenhum produto abaixo do mínimo.</b></div>' : ''}
        ${can('compras') ? '<button class="btn btn-dark btn-block" id="repor" style="margin-top:12px;position:relative;z-index:1">Encomendar o que falta</button>' : can('produtos') ? '<a class="btn btn-dark btn-block" href="#/produtos" style="margin-top:12px;position:relative;z-index:1">Ver produtos</a>' : ''}
      </div>
      ${top ? `<div class="card"><div class="card-h"><h2>Mais vendido em 30 dias</h2></div><div class="card-b">
        <div class="row"><span class="thumb" style="width:46px;height:46px;background:${thumbColor(prod(top.pid).cat)}">${esc(initials(prod(top.pid).nome))}</span>
        <div style="flex:1;min-width:0"><b style="font-weight:600">${esc(prod(top.pid).nome)}</b><div class="small mute">${esc(prod(top.pid).cat)}</div></div></div>
        <div class="row" style="margin-top:14px;justify-content:space-between"><div><div class="small mute">Vendido</div><b class="tnum">${mt0(top.valor)}</b></div><div><div class="small mute">Unidades</div><b class="tnum">${top.qtd}</b></div><div><div class="small mute">Em stock</div><b class="tnum">${esc(stockLabel(prod(top.pid)))}</b></div></div>
      </div></div>` : ''}
      <div class="card"><div class="card-h"><h2>Vendas do mês por categoria</h2></div><div class="card-b">
        ${cats.map((x) => `<div class="bar-row"><span>${esc(x.c)}</span><span class="track"><span class="fill" style="width:${(x.v / catMax) * 100}%"></span></span><span class="num small tnum">${mt0(x.v)}</span></div>`).join('')}
      </div></div>
    </div>
  </section>`;

  chart.bind(el.querySelector('#cf'));
  el.querySelectorAll('tr[data-s]').forEach((tr) => tr.addEventListener('click', () => { const s = db.sales.find((x) => x.id === tr.dataset.s); verDocumento(s.num, docVenda(s)); }));
  el.querySelector('#repor')?.addEventListener('click', () => { sessionStorage.setItem('nc-repor', '1'); go('compras'); });
}
