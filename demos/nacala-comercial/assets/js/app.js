// Arranque, entrada por perfil, menu lateral e navegação entre páginas.

import { esc, icon, initials } from './util.js';
import { db, session, can, me, login, logout, subscribe, alertasStock, alertasValidade, faturasVencidas, ROTAS } from './store.js';
import { PERFIS } from './seed.js';
import { closeModal, toast } from './ui.js';
import painel from './views/painel.js';
import balcao from './views/balcao.js';
import produtos from './views/produtos.js';
import compras from './views/compras.js';
import clientes from './views/clientes.js';
import documentos from './views/documentos.js';
import contabilidade from './views/contabilidade.js';
import relatorios from './views/relatorios.js';
import definicoes from './views/definicoes.js';

const VIEWS = {
  painel: { t: 'Painel', sub: 'Resumo do dia e do mês', v: painel },
  balcao: { t: 'Balcão de venda', sub: 'Vender, cobrar e emitir o talão', v: balcao },
  produtos: { t: 'Produtos e stock', sub: 'Preços, quantidades, validades e acertos', v: produtos },
  compras: { t: 'Compras', sub: 'Encomendas, receção de mercadoria e fornecedores', v: compras },
  clientes: { t: 'Clientes', sub: 'Fichas, crédito e pagamentos', v: clientes },
  documentos: { t: 'Faturas e recibos', sub: 'Todos os documentos emitidos', v: documentos },
  contabilidade: { t: 'Contabilidade', sub: 'Caixa, despesas, resultados e contas', v: contabilidade },
  relatorios: { t: 'Relatórios', sub: 'Vendas, margens e stock por período', v: relatorios },
  definicoes: { t: 'Definições', sub: 'Empresa, documentos, utilizadores e dados', v: definicoes },
};
const NAV = [['painel', 'painel'], ['balcao', 'balcao'], ['produtos', 'produtos'], ['compras', 'compras'], ['clientes', 'clientes'], ['documentos', 'documentos'], ['contabilidade', 'contabilidade'], ['relatorios', 'relatorios']];

const app = document.getElementById('app');
let cleanup = null;

function route() { return (location.hash.replace(/^#\/?/, '').split('?')[0] || 'painel'); }
export const go = (r) => { location.hash = `#/${r}`; };

function render() {
  closeModal();
  cleanup?.(); cleanup = null;
  if (!session) return renderLogin();
  let r = route();
  if (!VIEWS[r]) r = 'painel';
  if (!can(r)) { r = Object.keys(ROTAS).find(can) || 'painel'; history.replaceState(null, '', `#/${r}`); }
  const V = VIEWS[r];
  document.title = `${V.t} · Nacala Comercial`;
  app.innerHTML = shell(r, V);
  const content = app.querySelector('.content');
  cleanup = V.v(content, { go, refresh: render }) || null;
  bindShell();
}

function shell(r, V) {
  const u = me();
  const nStock = alertasStock().length + alertasValidade().length;
  const nVenc = faturasVencidas().length;
  const counts = { produtos: nStock, clientes: nVenc };
  const link = ([k, ic]) => can(k) ? `<a href="#/${k}" ${k === r ? 'aria-current="page"' : ''}>${icon(ic)}<span>${VIEWS[k].t.replace(' e stock', '').replace('Balcão de venda', 'Balcão')}</span>${counts[k] ? `<span class="count" aria-label="${counts[k]} alertas">${counts[k]}</span>` : ''}</a>` : '';
  return `<div class="shell">
    <aside class="side" aria-label="Menu principal">
      <a class="brand" href="#/painel"><img src="assets/brand/nacala-simbolo-negativo.svg" alt="" width="44" height="43"><span><b>NACALA<br>COMERCIAL</b><small>Gestão da mercearia</small></span></a>
      <nav class="nav">${NAV.map(link).join('')}${can('definicoes') ? `<div class="nav-sep"></div>${link(['definicoes', 'definicoes'])}` : ''}</nav>
      <div class="side-foot"><span class="avatar">${esc(initials(u.nome))}</span><span class="who"><b>${esc(u.nome)}</b><span>${esc(PERFIS[u.perfil].nome)}</span></span><button id="sair" title="Terminar sessão" aria-label="Terminar sessão">${icon('logout')}</button></div>
    </aside>
    <div class="main">
      <header class="top">
        <button class="iconbtn menu-btn" id="menu" aria-label="Abrir menu">${icon('menu')}</button>
        <h1>${esc(V.t)}<span class="sub">${esc(V.sub)}</span></h1>
        ${can('produtos') ? `<label class="search"><span class="sr">Procurar produto</span>${icon('search')}<input id="gsearch" type="search" placeholder="Procurar produto ou código"></label>` : ''}
        <button class="iconbtn" id="bell" aria-label="Alertas">${icon('bell')}${nStock + nVenc ? '<span class="dot"></span>' : ''}</button>
      </header>
      <main class="content" id="main"></main>
    </div></div>`;
}

function bindShell() {
  app.querySelector('#sair').addEventListener('click', () => { logout(); location.hash = ''; render(); });
  const sh = app.querySelector('.shell');
  app.querySelector('#menu').addEventListener('click', () => sh.classList.toggle('nav-open'));
  sh.addEventListener('click', (e) => { if (sh.classList.contains('nav-open') && !e.target.closest('.side') && !e.target.closest('#menu')) sh.classList.remove('nav-open'); });
  app.querySelector('#bell').addEventListener('click', () => go(can('produtos') && alertasStock().length ? 'produtos' : 'painel'));
  const gs = app.querySelector('#gsearch');
  gs?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { sessionStorage.setItem('nc-q', gs.value); if (route() === 'produtos') render(); else go('produtos'); } });
}

// ---------- Entrada ----------
function renderLogin() {
  document.title = 'Entrar · Nacala Comercial';
  let sel = db.users[0].id;
  const stripes = `<svg class="stripes" viewBox="0 0 600 800" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
    <path d="M430 -40 L470 -40 L860 640 L820 640Z" fill="#C91D2C" opacity=".9"/>
    <path d="M500 -40 L522 -40 L912 640 L890 640Z" fill="#C91D2C" opacity=".45"/>
    <path d="M560 -40 L572 -40 L962 640 L950 640Z" fill="#fff" opacity=".08"/></svg>`;
  app.innerHTML = `<div class="login">
    <section class="login-art">${stripes}
      <img class="mark" src="assets/brand/nacala-simbolo-negativo.svg" alt="" width="360" height="349">
      <div class="lockup"><h2>NACALA COMERCIAL</h2><p>Vendas ao balcão, stock, compras, clientes e contas da mercearia, tudo no mesmo sítio.</p></div>
      <div class="foot">Nacala-Porto · Sistema desenvolvido pela YFX</div>
    </section>
    <section class="login-form"><form id="lf" novalidate>
      <div><h1>Entrar</h1><p class="mute" style="margin-top:6px">Escolha o seu nome e escreva o PIN de 4 algarismos.</p></div>
      <div class="roles" role="group" aria-label="Utilizador">${db.users.map((u) => `<button type="button" class="role" data-u="${u.id}" aria-pressed="${u.id === sel}"><b>${esc(u.nome)}</b><span>${esc(PERFIS[u.perfil].nome)} · ${esc(PERFIS[u.perfil].desc)}</span></button>`).join('')}</div>
      <div class="field"><label for="pin">PIN</label><input class="inp pin" id="pin" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="••••" autofocus></div>
      <button class="btn btn-red btn-lg btn-block" type="submit">Entrar</button>
      <p class="small mute">Demonstração: PIN 1234 (administrador), 1111 (caixa), 2222 (stock) e 3333 (financeiro).</p>
    </form></section></div>`;
  const f = app.querySelector('#lf');
  f.querySelectorAll('.role').forEach((b) => b.addEventListener('click', () => {
    sel = b.dataset.u; f.querySelectorAll('.role').forEach((x) => x.setAttribute('aria-pressed', x === b)); f.querySelector('#pin').focus();
  }));
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const pin = f.querySelector('#pin');
    if (login(sel, pin.value)) { if (!location.hash) location.hash = '#/painel'; render(); toast(`Sessão iniciada como ${me().nome}`); }
    else { pin.value = ''; pin.focus(); toast('PIN errado. Confirme o utilizador e tente de novo.', true); }
  });
}

window.addEventListener('hashchange', render);
subscribe(() => {
  // Atualiza os contadores do menu sem redesenhar a página inteira.
  const nav = app.querySelector('.nav'); if (!nav) return;
  const n = { produtos: alertasStock().length + alertasValidade().length, clientes: faturasVencidas().length };
  Object.entries(n).forEach(([k, v]) => {
    const a = nav.querySelector(`a[href="#/${k}"]`); if (!a) return;
    let c = a.querySelector('.count');
    if (!v) { c?.remove(); return; }
    if (!c) { c = document.createElement('span'); c.className = 'count'; a.appendChild(c); }
    c.textContent = v;
  });
});
render();
