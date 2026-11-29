// Inicialização, topo e roteamento por hash.
import { sb, estado, conectar, carregarInstituicao, carregarSessao } from './supabase.js';
import { esc, icone, avisar, fecharJanela, iniciais } from './ui.js';
import { telaQuestoes } from './edicao.js';
import { telaAdmin } from './admin.js';
import { telaAvaliar, telaDiscussao, telaNotas, telaParticipantes } from './atividades.js';
import { telaVitrine, telaCursoPublico, telaEntrar, telaPainel, telaMeusCursos, telaSala, telaAtividade } from './telas.js';

// ---------------------------------------------------------------- Tema (automático → claro → escuro)
const lerTema = () => { try { return localStorage.getItem('lms-tema') || 'auto'; } catch (e) { return 'auto'; } };
function aplicarTema(t) {
  if (t === 'auto') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = t;
  try { localStorage.setItem('lms-tema', t); } catch (e) {}
}
const iconeTema = () => ({ auto: 'auto', claro: 'sol', escuro: 'lua' }[lerTema()]);
const nomeTema = () => ({ auto: 'automático', claro: 'claro', escuro: 'escuro' }[lerTema()]);

// ---------------------------------------------------------------- Rotas
const ROTAS = [
  [/^#?\/?$/, () => estado.instituicao.vitrine_ativa ? telaVitrine() : (estado.sessao ? telaPainel() : telaEntrar())],
  [/^#\/entrar$/, () => telaEntrar('entrar')],
  [/^#\/admin(?:\/([\w-]+))?$/, (s) => estado.sessao ? telaAdmin(s || 'visao') : (location.hash = '#/entrar')],
  [/^#\/cadastro$/, () => telaEntrar('cadastro')],
  [/^#\/curso\/([\w-]+)$/, (id) => telaCursoPublico(id)],
  [/^#\/painel$/, () => telaPainel()],
  [/^#\/meus-cursos$/, () => telaMeusCursos()],
  [/^#\/sala\/([\w-]+)$/, (id) => telaSala(id)],
  [/^#\/sala\/([\w-]+)\/notas$/, (c) => estado.sessao ? telaNotas(c) : (location.hash = '#/entrar')],
  [/^#\/sala\/([\w-]+)\/participantes$/, (c) => estado.sessao ? telaParticipantes(c) : (location.hash = '#/entrar')],
  [/^#\/sala\/([\w-]+)\/([\w-]+)\/avaliar$/, (c, a) => estado.sessao ? telaAvaliar(c, a) : (location.hash = '#/entrar')],
  [/^#\/sala\/([\w-]+)\/([\w-]+)\/discussao\/([\w-]+)$/, (c, a, d) => estado.sessao ? telaDiscussao(c, a, d) : (location.hash = '#/entrar')],
  [/^#\/sala\/([\w-]+)\/([\w-]+)$/, (c, a) => telaAtividade(c, a)],
  [/^#\/sala\/([\w-]+)\/([\w-]+)\/questoes$/, (c, a) => estado.sessao ? telaQuestoes(c, a) : (location.hash = '#/entrar')]
];

function topo() {
  const inst = estado.instituicao;
  const h = location.hash || '#/';
  const atual = (r) => (h === r || h.startsWith(r + '/')) ? 'aria-current="page"' : '';
  const links = estado.sessao
    ? `${inst.vitrine_ativa ? `<a href="#/" ${h === '#/' || h === '' ? 'aria-current="page"' : ''}>Página inicial</a>` : ''}<a href="#/painel" ${atual('#/painel')}>Painel</a><a href="#/meus-cursos" ${atual('#/meus-cursos') || atual('#/sala')}>Meus cursos</a>${estado.papeis.some((p) => ['admin', 'coordenador'].includes(p)) ? `<a href="#/admin" ${atual('#/admin')}>Administração do site</a>` : ''}`
    : `${inst.vitrine_ativa ? '<a href="#/">Cursos</a>' : ''}`;
  document.getElementById('topo').innerHTML = `<header class="topo">
    <button class="botao-icone menu-movel" id="abrir-menu" aria-label="Menu">${icone('menu')}</button>
    <a class="marca" href="#/"><span class="logo">${inst.logo_path ? `<img src="${esc(inst.logo_path)}" alt="">` : esc(inst.sigla || inst.nome[0])}</span><b>${esc(inst.nome)}</b></a>
    <nav class="menu" id="menu">${links}</nav><span class="espaco"></span>
    <button class="botao-icone" id="tema" aria-label="Tema: ${nomeTema()}" title="Tema: ${nomeTema()}">${icone(iconeTema())}</button>
    ${estado.sessao
      ? `<button class="avatar" id="sair" title="Sair (${esc(estado.usuario?.nome)})" aria-label="Sair">${esc(iniciais(estado.usuario?.nome))}</button>`
      : '<a class="botao" href="#/entrar">Entrar</a>'}</header>`;
}

async function navegar() {
  fecharJanela();
  document.getElementById('menu')?.classList.remove('aberto');
  const h = location.hash || '#/';
  topo();
  for (const [padrao, tela] of ROTAS) {
    const m = h.match(padrao);
    if (m) {
      try { await tela(...m.slice(1)); } catch (e) { console.error(e); avisar('Algo deu errado. Tente de novo.'); }
      window.scrollTo(0, 0);
      return;
    }
  }
  location.hash = '#/';
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('#tema,#sair,#abrir-menu,[data-fechar]');
  if (!t) return;
  if (t.dataset.fechar !== undefined) { if (e.target === t || t.tagName !== 'DIV') fecharJanela(); return; }
  if (t.id === 'tema') {
    const proximo = { auto: 'claro', claro: 'escuro', escuro: 'auto' }[lerTema()];
    aplicarTema(proximo); topo(); avisar('Tema ' + nomeTema());
  }
  if (t.id === 'abrir-menu') document.getElementById('menu').classList.toggle('aberto');
  if (t.id === 'sair') { await sb.auth.signOut(); estado.sessao = null; estado.usuario = null; location.hash = '#/'; navegar(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharJanela(); });

async function iniciar() {
  try {
    const config = await conectar();
    const inst = await carregarInstituicao(config.instituicaoPadrao);
    if (!inst) {
      document.getElementById('app').innerHTML = '<div class="pagina"><div class="vazio">Nenhuma instituição configurada para este endereço.</div></div>';
      return;
    }
    document.documentElement.style.setProperty('--primaria', inst.cor_primaria);
    document.title = inst.nome;
    document.querySelector('meta[name=theme-color]').content = inst.cor_primaria;
    await carregarSessao();
    sb.auth.onAuthStateChange((evento) => {
      // A tela de nova senha entra na próxima etapa; por ora, só confirma o link.
      if (evento === 'PASSWORD_RECOVERY') avisar('Link de recuperação aceito.');
    });
    window.addEventListener('hashchange', navegar);
    navegar();
  } catch (e) {
    console.error(e);
    document.getElementById('app').innerHTML = `<div class="pagina"><div class="vazio">Não foi possível iniciar a plataforma.<br><small>${esc(e.message)}</small></div></div>`;
  }
}
iniciar();
