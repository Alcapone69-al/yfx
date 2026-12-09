// Definições: dados da empresa nos documentos, IVA, utilizadores e cópias de segurança.

import { esc, icon, download, todayISO } from '../util.js';
import { db, guardarDefinicoes, guardarUtilizador, resetDemo, importBackup } from '../store.js';
import { PERFIS } from '../seed.js';
import { modal, closeModal, tryDo, formData, confirmar, toast } from '../ui.js';

export default function definicoes(el, { refresh }) {
  const e = db.settings.empresa;
  el.innerHTML = `<section class="grid g-main">
    <div class="card"><div class="card-h"><h2>Dados da empresa</h2></div><div class="card-b">
      <p class="mute small" style="margin-bottom:14px">Aparecem no cabeçalho das faturas, recibos e relatórios, junto ao logótipo.</p>
      <form id="fe" class="form-grid">
        <div class="field full"><label for="nome">Nome</label><input class="inp" id="nome" name="nome" value="${esc(e.nome)}"></div>
        <div class="field"><label for="nuit">NUIT</label><input class="inp" id="nuit" name="nuit" value="${esc(e.nuit)}"></div>
        <div class="field"><label for="tel">Telefone</label><input class="inp" id="tel" name="tel" value="${esc(e.tel)}"></div>
        <div class="field full"><label for="morada">Morada</label><input class="inp" id="morada" name="morada" value="${esc(e.morada)}"></div>
        <div class="field"><label for="cidade">Cidade</label><input class="inp" id="cidade" name="cidade" value="${esc(e.cidade)}"></div>
        <div class="field"><label for="email">Email</label><input class="inp" id="email" name="email" type="email" value="${esc(e.email)}"></div>
        <div class="field"><label for="iva">Taxa de IVA (%)</label><input class="inp" id="iva" name="iva" type="number" min="0" max="50" step="0.5" value="${db.settings.iva}"></div>
        <div class="field full"><label for="rodape">Nota no fim dos documentos</label><textarea class="txt" id="rodape" name="rodape">${esc(db.settings.rodape)}</textarea></div>
      </form>
      <div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn btn-red" id="sv">Guardar dados</button></div>
    </div></div>
    <div class="stack">
      <div class="card"><div class="card-h"><h2>Identidade visual</h2></div><div class="card-b">
        <div style="background:#fff;border:1px solid var(--line);border-radius:8px;padding:18px;display:grid;place-items:center"><img src="assets/brand/nacala-logo.svg" alt="Logótipo Nacala Comercial" style="width:200px;height:auto"></div>
        <div class="row" style="margin-top:12px;gap:8px">${[['#C91D2C', 'Vermelho'], ['#171717', 'Preto'], ['#25CE6B', 'Verde'], ['#F4F5F7', 'Cinza claro']].map(([c, n]) => `<span class="row small" style="gap:6px"><span style="width:16px;height:16px;border-radius:4px;background:${c};border:1px solid var(--line)"></span>${n}</span>`).join('')}</div>
        <p class="small mute" style="margin-top:10px">Logótipo em vetor (SVG), nítido em qualquer ecrã e na impressão.</p>
      </div></div>
      <div class="card"><div class="card-h"><h2>Cópia de segurança</h2></div><div class="card-b stack" style="gap:10px">
        <p class="small mute">Os dados ficam guardados neste navegador. Descarregue uma cópia com regularidade e guarde-a noutro sítio.</p>
        <button class="btn btn-dark" id="bk">${icon('download')}Descarregar cópia</button>
        <label class="btn btn-line" style="cursor:pointer">${icon('upload')}Repor a partir de cópia<input type="file" id="imp" accept="application/json,.json" hidden></label>
        <button class="btn btn-ghost" id="rs">${icon('refresh')}Voltar aos dados de demonstração</button>
      </div></div>
    </div>
  </section>
  <section class="card"><div class="card-h"><h2>Utilizadores</h2><button class="btn btn-red" id="nu">${icon('plus')}Novo utilizador</button></div>
    <div class="card-b flush tbl-wrap"><table class="tbl"><thead><tr><th>Nome</th><th>Perfil</th><th>Acesso</th><th></th></tr></thead><tbody>
    ${db.users.map((u) => `<tr><td><b>${esc(u.nome)}</b></td><td><span class="tag ${u.perfil === 'admin' ? 'dark' : 'grey'}">${esc(PERFIS[u.perfil].nome)}</span></td><td class="mute">${esc(PERFIS[u.perfil].desc)}</td><td class="num"><button class="btn btn-line btn-sm" data-u="${u.id}">Editar</button></td></tr>`).join('')}
    </tbody></table></div></section>`;

  el.querySelector('#sv').addEventListener('click', () => {
    const d = formData(el.querySelector('#fe'));
    tryDo(() => guardarDefinicoes({ empresa: { nome: d.nome, nuit: d.nuit, tel: d.tel, morada: d.morada, cidade: d.cidade, email: d.email }, iva: d.iva ?? 16, rodape: d.rodape }), 'Dados da empresa guardados');
  });
  el.querySelector('#bk').addEventListener('click', () => download(`nacala-comercial-copia-${todayISO()}.json`, JSON.stringify(db), 'application/json'));
  el.querySelector('#imp').addEventListener('change', (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    f.text().then((t) => { if (tryDo(() => importBackup(JSON.parse(t)), 'Dados repostos a partir da cópia')) refresh(); }).catch(() => toast('Não foi possível ler o ficheiro.', true));
  });
  el.querySelector('#rs').addEventListener('click', () => confirmar('Voltar aos dados de demonstração?', 'Todas as vendas, produtos e clientes registados neste navegador serão substituídos pelos dados de exemplo.', 'Repor dados', () => { resetDemo(); toast('Dados de demonstração repostos'); refresh(); }));
  const formU = (u) => modal({
    title: u ? 'Editar utilizador' : 'Novo utilizador',
    body: `<form id="fu" class="form-grid"><div class="field full"><label for="un">Nome</label><input class="inp" id="un" name="nome" value="${esc(u?.nome || '')}" autofocus></div>
      <div class="field"><label for="up">Perfil</label><select class="sel" id="up" name="perfil">${Object.entries(PERFIS).map(([k, p]) => `<option value="${k}" ${u?.perfil === k ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></div>
      <div class="field"><label for="upin">PIN (4 algarismos)</label><input class="inp" id="upin" name="pin" inputmode="numeric" maxlength="4" value="${esc(u?.pin || '')}"></div></form>`,
    foot: `<button class="btn btn-line" data-close>Cancelar</button><button class="btn btn-red" id="ok">${u ? 'Guardar alterações' : 'Criar utilizador'}</button>`,
    onMount: (m) => m.querySelector('#ok').addEventListener('click', () => {
      const d = formData(m.querySelector('#fu')); if (u) d.id = u.id;
      if (u?.perfil === 'admin' && d.perfil !== 'admin' && db.users.filter((x) => x.perfil === 'admin').length === 1) return tryDo(() => { throw new Error('Tem de existir pelo menos um administrador.'); });
      if (tryDo(() => guardarUtilizador(d), u ? 'Utilizador atualizado' : 'Utilizador criado')) { closeModal(); refresh(); }
    }),
  });
  el.querySelector('#nu').addEventListener('click', () => formU(null));
  el.querySelectorAll('[data-u]').forEach((b) => b.addEventListener('click', () => formU(db.users.find((x) => x.id === b.dataset.u))));
}
