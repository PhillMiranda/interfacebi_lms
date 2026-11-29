// Modo de edição do professor (padrão Moodle): tópicos, atividades, configurações do curso e questões.
import { sb, estado, gestor } from './supabase.js';
import { esc, icone, iconeAtividade, TIPOS, avisar, abrirJanela, fecharJanela, incorporarVideo, incorporarH5P, htmlSeguro } from './ui.js';
import { criarEditor, enviarImagem } from './editor.js';

const app = () => document.getElementById('app');
const janela = () => document.getElementById('janela');

// ---------------------------------------------------------------- Estado do modo de edição
export const emEdicao = () => { try { return sessionStorage.getItem('lms-edicao') === '1'; } catch (e) { return false; } };
export function definirEdicao(ligado) { try { sessionStorage.setItem('lms-edicao', ligado ? '1' : '0'); } catch (e) {} }

const cachePermissao = {};
export async function podeEditar(cursoId) {
  if (!estado.sessao) return false;
  if (gestor()) return true;
  if (cachePermissao[cursoId] === undefined) {
    const { data } = await sb.rpc('ensina', { p_curso: cursoId });
    cachePermissao[cursoId] = !!data;
  }
  return cachePermissao[cursoId];
}

export const chaveEdicao = (ligado) =>
  `<label class="chave-edicao"><span>Modo de edição</span><button class="chave" role="switch" aria-checked="${ligado}" data-acao="alternar-edicao" aria-label="Modo de edição"></button></label>`;

// ---------------------------------------------------------------- Utilidades
const paraInputData = (iso) => { if (!iso) return ''; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const deInputData = (v) => v ? new Date(v).toISOString() : null;
const linhas = (t) => String(t || '').split('\n').map((l) => l.trim()).filter(Boolean);
const nomeArquivo = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').toLowerCase();

function confirmar(titulo, mensagem, rotulo = 'Excluir') {
  return new Promise((ok) => {
    abrirJanela(titulo, `<p style="margin-top:0">${mensagem}</p><div class="acoes"><button class="botao perigo" data-sim="1">${esc(rotulo)}</button><button class="botao secundario" data-nao="1">Cancelar</button></div>`);
    janela().onclick = (e) => {
      if (e.target.closest('[data-sim]')) { fecharJanela(); ok(true); }
      else if (e.target.closest('[data-nao],[data-fechar]')) { fecharJanela(); ok(false); }
    };
  });
}
async function executar(promessa, mensagem) {
  const { error } = await promessa;
  if (error) { console.error(error); avisar('Não foi possível salvar: ' + error.message); return false; }
  if (mensagem) avisar(mensagem);
  return true;
}

// Seletor de atividades no padrão Moodle: [tipo, grupo, descrição, disponível]
const CATALOGO = [
  ['questionario', 'atividade', 'Questões com correção automática e várias tentativas', true],
  ['tarefa', 'atividade', 'Envio de arquivos ou texto, com prazo, nota e feedback', true],
  ['forum', 'atividade', 'Discussões e respostas entre a turma e o professor', true],
  ['escolha', 'atividade', 'Enquete rápida com uma pergunta e opções', true],
  ['videoconferencia', 'atividade', 'Aula ao vivo pelo Meet, Zoom ou Teams com data e hora', true],
  ['h5p', 'atividade', 'Conteúdo interativo do H5P pelo link de incorporação', true],
  ['licao', 'atividade', 'Páginas com perguntas e caminhos diferentes conforme a resposta', false],
  ['glossario', 'atividade', 'Lista de termos e definições montada pela turma', false],
  ['wiki', 'atividade', 'Páginas escritas em conjunto pelos alunos', false],
  ['pesquisa', 'atividade', 'Questionário de opinião sem nota (feedback)', false],
  ['basedados', 'atividade', 'Coleção de registros enviados pelos alunos', false],
  ['laboratorio', 'atividade', 'Avaliação entre pares', false],
  ['scorm', 'atividade', 'Pacote SCORM de outra plataforma', false],
  ['lti', 'atividade', 'Ferramenta externa por LTI', false],
  ['pagina', 'recurso', 'Texto de leitura com imagens e vídeos', true],
  ['livro', 'recurso', 'Material em capítulos com índice', true],
  ['arquivo', 'recurso', 'Um arquivo: PDF, apresentação ou planilha', true],
  ['pasta', 'recurso', 'Vários arquivos juntos em uma pasta', true],
  ['url', 'recurso', 'Link para um site externo', true],
  ['video', 'recurso', 'YouTube, Vimeo ou Google Drive pela URL', true],
  ['rotulo', 'recurso', 'Área de texto e mídia direto na página do curso', true]
];
const CONCLUSAO_PADRAO = { questionario: 'nota', forum: 'nenhuma', rotulo: 'nenhuma', tarefa: 'manual', escolha: 'manual', videoconferencia: 'manual' };

// ---------------------------------------------------------------- Sala em modo de edição
export async function salaEdicao(cursoId, recarregar) {
  const { data: curso, error } = await sb.from('cursos')
    .select('id,nome,formato,visivel,cor_destaque,topicos(id,titulo,resumo,ordem,visivel,imagem_path,cor,atividades(id,tipo,titulo,descricao,ordem,visivel,conclusao,url,entrega_ate))')
    .eq('id', cursoId).maybeSingle();
  if (error || !curso) { app().innerHTML = '<div class="pagina"><div class="vazio">Não foi possível abrir a edição do curso.</div></div>'; return; }
  const topicos = curso.topicos.sort((a, b) => a.ordem - b.ordem);
  topicos.forEach((t) => t.atividades.sort((a, b) => a.ordem - b.ordem));

  const ctrl = (acao, id, ic, rotulo, extra = '') => `<button class="mini" data-acao="${acao}" data-id="${id}" ${extra} aria-label="${rotulo}" title="${rotulo}">${ic}</button>`;
  const seta = (d) => `<svg class="ic" viewBox="0 0 24 24" style="width:16px;height:16px"><path d="${d === 'subir' ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}"/></svg>`;
  const olho = (v) => `<svg class="ic" viewBox="0 0 24 24" style="width:16px;height:16px">${v ? '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>' : '<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 22 12s-1.2 2.1-3.4 4M6.6 6.6C3.9 8.3 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 4.4-1"/>'}</svg>`;
  const lapis = '<svg class="ic" viewBox="0 0 24 24" style="width:16px;height:16px"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
  const lixo = '<svg class="ic" viewBox="0 0 24 24" style="width:16px;height:16px"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

  app().innerHTML = `<div class="pagina"${curso.cor_destaque ? ` style="--primaria:${esc(curso.cor_destaque)}"` : ''}>${barraEdicao(true)}<div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <span>${esc(curso.nome)}</span></div>
    <h1>${esc(curso.nome)}</h1><nav class="nav-curso"><a href="#/sala/${cursoId}" aria-current="page">Curso</a><a href="#/sala/${cursoId}/notas">Notas</a><a href="#/sala/${cursoId}/participantes">Participantes</a></nav>
    ${curso.visivel ? '' : '<p class="aviso-oculto">Este curso está oculto para estudantes. Ative "Visível" nas configurações para publicar.</p>'}
    ${topicos.map((t, i) => `<section class="secao ${t.visivel ? '' : 'oculto'}"><header class="cab-edicao"><span style="flex:1">${esc(t.titulo)}${t.visivel ? '' : ' <span class="selo">Oculto para estudantes</span>'}</span>
      <span class="controles">${ctrl('editar-topico', t.id, lapis, 'Editar tópico')}${ctrl('ocultar-topico', t.id, olho(!t.visivel), t.visivel ? 'Ocultar tópico' : 'Mostrar tópico')}
      ${i > 0 ? ctrl('mover-topico', t.id, seta('subir'), 'Mover para cima', 'data-dir="-1"') : ''}${i < topicos.length - 1 ? ctrl('mover-topico', t.id, seta('descer'), 'Mover para baixo', 'data-dir="1"') : ''}${ctrl('excluir-topico', t.id, lixo, 'Excluir tópico')}</span></header>
      ${t.resumo ? `<div class="resumo conteudo-rico">${htmlSeguro(t.resumo)}</div>` : ''}
      <div>${t.atividades.map((a, j) => `<div class="atividade ${a.visivel ? '' : 'oculto'} ${a.tipo === 'rotulo' ? 'rotulo-ed' : ''}">${a.tipo === 'rotulo' ? `<div class="tx conteudo-rico">${htmlSeguro(a.descricao) || '<p class="nota">Área de texto vazia</p>'}</div>` : `${iconeAtividade(a.tipo)}<div class="tx"><a href="#/sala/${cursoId}/${a.id}">${esc(a.titulo)}</a><small>${TIPOS[a.tipo]?.[0] || a.tipo}${a.visivel ? '' : ' · Oculto para estudantes'}</small></div>`}
        <span class="controles">${a.tipo === 'questionario' ? `<a class="mini texto" href="#/sala/${cursoId}/${a.id}/questoes">Questões</a>` : ''}${a.tipo === 'tarefa' ? `<a class="mini texto" href="#/sala/${cursoId}/${a.id}/avaliar">Avaliar</a>` : ''}${ctrl('editar-ativ', a.id, lapis, 'Editar')}${ctrl('duplicar-ativ', a.id, '<svg class="ic" viewBox="0 0 24 24" style="width:16px;height:16px"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>', 'Duplicar')}${ctrl('ocultar-ativ', a.id, olho(!a.visivel), a.visivel ? 'Ocultar' : 'Mostrar')}
        ${j > 0 ? ctrl('mover-ativ', a.id, seta('subir'), 'Mover para cima', `data-dir="-1" data-topico="${t.id}"`) : ''}${j < t.atividades.length - 1 ? ctrl('mover-ativ', a.id, seta('descer'), 'Mover para baixo', `data-dir="1" data-topico="${t.id}"`) : ''}${ctrl('excluir-ativ', a.id, lixo, 'Excluir')}</span></div>`).join('')}</div>
      <button class="adicionar" data-acao="adicionar-conteudo" data-id="${t.id}" data-ordem="${t.ordem}">+ Adicionar conteúdo</button></section>`).join('')}
    <button class="adicionar largo" data-acao="novo-topico">+ Adicionar tópico</button></div>`;

  const acharTopico = (id) => topicos.find((t) => t.id === id);
  const acharAtiv = (id) => topicos.flatMap((t) => t.atividades.map((a) => ({ ...a, topico: t }))).find((a) => a.id === id);
  const trocar = async (tabela, a, b) => {
    // troca a ordem de dois itens vizinhos
    await sb.from(tabela).update({ ordem: b.ordem === a.ordem ? a.ordem + 1 : b.ordem }).eq('id', a.id);
    await sb.from(tabela).update({ ordem: a.ordem }).eq('id', b.id);
  };

  app().onclick = async (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    const { acao, id } = b.dataset;
    if (acao === 'alternar-edicao') { definirEdicao(false); recarregar(); return; }
    const voltar = () => salaEdicao(cursoId, recarregar);
    if (acao === 'config-curso') { configurarCurso(cursoId, voltar); return; }
    if (acao === 'aparencia-curso') { aparenciaCurso(cursoId, voltar); return; }
    if (acao === 'avisos-curso') { avisosCurso(cursoId, voltar); return; }
    if (acao === 'adicionar-conteudo') { adicionarConteudo(cursoId, id, Number(b.dataset.ordem), topicos, voltar); return; }
    if (acao === 'duplicar-ativ') {
      const { data: orig } = await sb.from('atividades').select('*').eq('id', id).single();
      const { id: _i, criado_em: _c, ...copia } = orig;
      const { data: nova, error: eDup } = await sb.from('atividades').insert({ ...copia, titulo: orig.titulo + ' (cópia)', ordem: orig.ordem + 1, visivel: false }).select('id').single();
      if (eDup) { avisar('Não foi possível duplicar: ' + eDup.message); return; }
      if (orig.tipo === 'questionario') {
        const { data: qs } = await sb.from('questoes').select('*').eq('atividade_id', id);
        if (qs?.length) await sb.from('questoes').insert(qs.map(({ id: _q, ...q }) => ({ ...q, atividade_id: nova.id })));
      }
      avisar('Atividade duplicada (oculta até você revisar)'); voltar(); return;
    }
    if (acao === 'novo-topico') {
      const ordem = Math.max(0, ...topicos.map((t) => t.ordem)) + 1;
      if (await executar(sb.from('topicos').insert({ curso_id: cursoId, titulo: `Tópico ${ordem}`, ordem }), 'Tópico adicionado')) salaEdicao(cursoId, recarregar);
      return;
    }
    if (acao === 'editar-topico') { editarTopico(cursoId, acharTopico(id), voltar); return; }
    if (acao === 'ocultar-topico') { const t = acharTopico(id); if (await executar(sb.from('topicos').update({ visivel: !t.visivel }).eq('id', id), t.visivel ? 'Tópico oculto para estudantes' : 'Tópico visível')) salaEdicao(cursoId, recarregar); return; }
    if (acao === 'mover-topico') { const i = topicos.findIndex((t) => t.id === id); await trocar('topicos', topicos[i], topicos[i + Number(b.dataset.dir)]); salaEdicao(cursoId, recarregar); return; }
    if (acao === 'excluir-topico') {
      const t = acharTopico(id);
      if (await confirmar('Excluir tópico', `O tópico <b>${esc(t.titulo)}</b> e suas ${t.atividades.length} atividade(s) serão excluídos, junto com notas e conclusões dos alunos. Isso não pode ser desfeito.`))
        if (await executar(sb.from('topicos').delete().eq('id', id), 'Tópico excluído')) salaEdicao(cursoId, recarregar);
      return;
    }
    if (acao === 'nova-ativ') { escolherTipo(cursoId, id, () => salaEdicao(cursoId, recarregar)); return; }
    if (acao === 'editar-ativ') { const a = acharAtiv(id); formularioAtividade(cursoId, a.topico.id, a.tipo, id, () => salaEdicao(cursoId, recarregar)); return; }
    if (acao === 'ocultar-ativ') { const a = acharAtiv(id); if (await executar(sb.from('atividades').update({ visivel: !a.visivel }).eq('id', id), a.visivel ? 'Oculto para estudantes' : 'Visível para estudantes')) salaEdicao(cursoId, recarregar); return; }
    if (acao === 'mover-ativ') { const lista = acharTopico(b.dataset.topico).atividades; const i = lista.findIndex((a) => a.id === id); await trocar('atividades', lista[i], lista[i + Number(b.dataset.dir)]); salaEdicao(cursoId, recarregar); return; }
    if (acao === 'excluir-ativ') {
      const a = acharAtiv(id);
      if (await confirmar('Excluir atividade', `<b>${esc(a.titulo)}</b> será excluída, junto com notas, tentativas e conclusões dos alunos. Isso não pode ser desfeito.`))
        if (await executar(sb.from('atividades').delete().eq('id', id), 'Atividade excluída')) salaEdicao(cursoId, recarregar);
    }
  };
}

// Barra fixa no topo da sala para quem pode editar (como a chave "Modo de edição" do Moodle)
export function barraEdicao(ligado) {
  return `<div class="barra-edicao">${chaveEdicao(ligado)}${ligado ? `<span class="acoes"><button class="botao secundario mini-b" data-acao="aparencia-curso">Aparência</button><button class="botao secundario mini-b" data-acao="avisos-curso">Avisos</button><button class="botao secundario mini-b" data-acao="config-curso">Configurações</button></span>` : '<span class="nota">Ative para adicionar conteúdo e personalizar o curso.</span>'}</div>`;
}

// "Adicionar conteúdo" (Moodle 4.4+): atividade ou recurso, área de texto e mídia, ou novo tópico
function adicionarConteudo(cursoId, topicoId, ordemTopico, topicos, depois) {
  abrirJanela('Adicionar conteúdo', `<div class="menu-conteudo">
    <button data-opcao="atividade">${iconeAtividade('questionario', 44)}<span><b>Atividade ou recurso</b><small>Página, vídeo, arquivo, link, questionário, tarefa, fórum</small></span></button>
    <button data-opcao="texto">${iconeAtividade('rotulo', 44)}<span><b>Área de texto e mídia</b><small>Texto formatado, imagens e vídeos direto na página do curso</small></span></button>
    <button data-opcao="topico">${iconeAtividade('pasta', 44)}<span><b>Tópico</b><small>Nova seção logo depois desta</small></span></button></div>`);
  janela().onclick = async (e) => {
    const b = e.target.closest('[data-opcao]');
    if (!b) return;
    if (b.dataset.opcao === 'atividade') escolherTipo(cursoId, topicoId, depois);
    if (b.dataset.opcao === 'texto') formularioAtividade(cursoId, topicoId, 'rotulo', null, depois);
    if (b.dataset.opcao === 'topico') {
      // abre espaço depois deste tópico e insere o novo
      const seguintes = topicos.filter((t) => t.ordem > ordemTopico).sort((x, y) => y.ordem - x.ordem);
      for (const t of seguintes) await sb.from('topicos').update({ ordem: t.ordem + 1 }).eq('id', t.id);
      fecharJanela();
      if (await executar(sb.from('topicos').insert({ curso_id: cursoId, titulo: 'Novo tópico', ordem: ordemTopico + 1 }), 'Tópico adicionado')) depois();
    }
  };
}

function editarTopico(cursoId, t, depois) {
  abrirJanela('Editar tópico', `<form id="form-ed"><label class="campo">Nome<input name="titulo" required value="${esc(t.titulo)}"></label>
    <div class="campo">Resumo <small class="nota">aparece no topo do tópico</small><div id="ed-resumo"></div></div>
    <div class="duas"><label class="campo">Imagem do bloco <small class="nota">formato blocos</small><input name="imagem" type="file" accept="image/*"></label>
    <label class="campo">Cor da faixa<input name="cor" type="color" value="${esc(t.cor || '#0f6cbf')}"></label></div>
    ${t.imagem_path ? `<label class="caixa"><input type="checkbox" name="sem_imagem"> Remover imagem atual</label>` : ''}
    <label class="caixa"><input type="checkbox" name="usar_cor" ${t.cor ? 'checked' : ''}> Usar cor própria neste tópico</label>
    <label class="caixa"><input type="checkbox" name="visivel" ${t.visivel ? 'checked' : ''}> Visível para estudantes</label>
    <div class="acoes"><button class="botao">Salvar</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`);
  const editor = criarEditor(document.getElementById('ed-resumo'), t.resumo || '', { cursoId, altura: 120 });
  const f = document.getElementById('form-ed');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const el = f.elements;
    const dados = { titulo: el.titulo.value.trim(), resumo: editor.valor() || null, visivel: el.visivel.checked, cor: el.usar_cor.checked ? el.cor.value : null };
    if (!dados.titulo) return;
    if (el.sem_imagem?.checked) dados.imagem_path = null;
    if (el.imagem.files[0]) { const url = await enviarImagem(cursoId, el.imagem.files[0], 'topicos'); if (url) dados.imagem_path = url; }
    if (await executar(sb.from('topicos').update(dados).eq('id', t.id), 'Tópico salvo')) { fecharJanela(); depois(); }
  };
}

function escolherTipo(cursoId, topicoId, depois) {
  let aba = 'todos', busca = '';
  const desenhar = () => {
    const lista = CATALOGO.filter(([t, g, d]) => (aba === 'todos' || g === aba) && (!busca || (TIPOS[t][0] + ' ' + d).toLowerCase().includes(busca)));
    document.getElementById('lista-tipos').innerHTML = lista.length ? lista.map(([t, , d, ok]) =>
      `<button data-tipo="${t}" ${ok ? '' : 'disabled'}>${iconeAtividade(t, 48)}<b>${TIPOS[t][0]}</b><small>${d}</small>${ok ? '' : '<span class="selo">Em breve</span>'}</button>`).join('')
      : '<p class="nota">Nenhum tipo encontrado.</p>';
    document.querySelectorAll('.abas-seletor button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.aba === aba));
  };
  abrirJanela('Adicionar uma atividade ou recurso', `<div class="topo-seletor"><input type="search" id="busca-tipo" placeholder="Buscar" aria-label="Buscar tipo de atividade">
    <div class="abas-seletor"><button data-aba="todos">Todos</button><button data-aba="atividade">Atividades</button><button data-aba="recurso">Recursos</button></div></div>
    <div class="seletor" id="lista-tipos"></div>`);
  desenhar();
  document.getElementById('busca-tipo').oninput = (e) => { busca = e.target.value.trim().toLowerCase(); desenhar(); };
  janela().onclick = (e) => {
    const ab = e.target.closest('[data-aba]');
    if (ab) { aba = ab.dataset.aba; desenhar(); return; }
    const b = e.target.closest('[data-tipo]');
    if (b && !b.disabled) formularioAtividade(cursoId, topicoId, b.dataset.tipo, null, depois);
  };
}

// ---------------------------------------------------------------- Formulário de atividade
async function formularioAtividade(cursoId, topicoId, tipo, id, depois) {
  let a = { titulo: '', descricao: '', url: '', visivel: true, conclusao: CONCLUSAO_PADRAO[tipo] || 'visualizar', nota_maxima: 10, config: {} };
  if (id) {
    const { data } = await sb.from('atividades').select('*').eq('id', id).single();
    a = data; tipo = data.tipo;
  }
  const cfg = a.config || {};
  const usaUrl = ['url', 'video', 'videoconferencia', 'h5p'].includes(tipo);
  const prazo = ['tarefa', 'questionario'].includes(tipo);
  const textoLongo = ['pagina', 'rotulo'].includes(tipo);
  const rotuloUrl = { video: 'URL do vídeo', videoconferencia: 'Link da sala (Meet, Zoom, Teams)', h5p: 'Link de incorporação do H5P', url: 'URL' }[tipo];
  const opcoesConclusao = [['nenhuma', 'Não indicar conclusão'], ['visualizar', 'Estudantes devem visualizar'], ['manual', tipo === 'escolha' ? 'Estudantes devem responder' : 'Estudantes marcam como concluída'], ...(tipo === 'questionario' ? [['nota', 'Estudantes devem receber nota']] : [])];
  const extra = {
    videoconferencia: `<div class="duas"><label class="campo">Início da aula<input name="inicio" type="datetime-local" required value="${paraInputData(cfg.inicio)}"></label><label class="campo">Duração (minutos)<input name="duracao" type="number" min="10" step="5" value="${cfg.duracao || 60}"></label></div>`,
    escolha: `<label class="campo">Opções <small class="nota">uma por linha</small><textarea name="opcoes" rows="5" required>${esc((cfg.opcoes || []).join('\n'))}</textarea></label>
      <div class="duas"><label class="campo">Mostrar resultado<select name="resultado"><option value="apos" ${cfg.resultado !== 'nunca' && cfg.resultado !== 'sempre' ? 'selected' : ''}>Depois que o aluno responder</option><option value="sempre" ${cfg.resultado === 'sempre' ? 'selected' : ''}>Sempre</option><option value="nunca" ${cfg.resultado === 'nunca' ? 'selected' : ''}>Só para o professor</option></select></label>
      <label class="caixa" style="align-self:end"><input type="checkbox" name="mudar" ${cfg.mudar !== false ? 'checked' : ''}> Permitir mudar a resposta</label></div>`,
    pasta: `<label class="campo">Arquivos <small class="nota">até 50 MB cada</small><input name="arquivos" type="file" multiple></label>
      ${(cfg.arquivos || []).length ? `<div class="lista-arquivos">${cfg.arquivos.map((x, i) => `<label class="caixa"><input type="checkbox" name="manter-${i}" checked> ${esc(x.nome)}</label>`).join('')}<p class="nota" style="margin:0">Desmarque para remover.</p></div>` : ''}`,
    tarefa: `<fieldset class="grupo"><legend>Tipos de envio</legend><label class="caixa"><input type="checkbox" name="envio_arquivo" ${cfg.envio_arquivo !== false ? 'checked' : ''}> Envio de arquivos</label>
      <label class="caixa"><input type="checkbox" name="envio_texto" ${cfg.envio_texto ? 'checked' : ''}> Texto online</label>
      <label class="campo" style="margin:6px 0 4px">Número máximo de arquivos<input name="max_arquivos" type="number" min="1" max="20" value="${cfg.max_arquivos || 3}"></label></fieldset>
      <label class="caixa"><input type="checkbox" name="bloquear_atraso" ${cfg.bloquear_atraso ? 'checked' : ''}> Não aceitar envios depois da data de entrega</label>`,
    forum: `<label class="caixa"><input type="checkbox" name="so_professor" ${cfg.so_professor ? 'checked' : ''}> Só professores abrem discussões (fórum de avisos); estudantes respondem</label>`,
    questionario: `<div class="duas"><label class="campo">Tempo limite (minutos) <small class="nota">0 = sem limite</small><input name="tempo_limite" type="number" min="0" step="1" value="${cfg.tempo_limite || 0}"></label>
      <label class="campo">Tentativas permitidas <small class="nota">0 = ilimitadas</small><input name="tentativas" type="number" min="0" step="1" value="${cfg.tentativas || 0}"></label></div>
      <label class="caixa"><input type="checkbox" name="embaralhar" ${cfg.embaralhar ? 'checked' : ''}> Embaralhar a ordem das questões</label>`,
    video: `<label class="campo">Exibição<select name="exibicao"><option value="janela" ${cfg.exibicao !== 'pagina' ? 'selected' : ''}>Em janela sobre o curso</option><option value="pagina" ${cfg.exibicao === 'pagina' ? 'selected' : ''}>Em página própria</option></select></label>`,
    url: `<label class="campo">Exibição <small class="nota">vale quando o link é de vídeo</small><select name="exibicao"><option value="janela" ${cfg.exibicao !== 'pagina' ? 'selected' : ''}>Em janela sobre o curso</option><option value="pagina" ${cfg.exibicao === 'pagina' ? 'selected' : ''}>Em página própria</option></select></label>`,
    livro: `<div class="campo">Capítulos<div id="capitulos"></div><button type="button" class="botao secundario mini-b" data-capitulo="novo">+ Adicionar capítulo</button></div>`
  }[tipo] || '';
  abrirJanela(`${id ? 'Editar' : 'Adicionar'}: ${TIPOS[tipo][0]}`, `<form id="form-ed">
    <label class="campo">Nome<input name="titulo" required value="${esc(a.titulo)}"></label>
    ${usaUrl ? `<label class="campo">${rotuloUrl}<input name="url" type="url" required placeholder="https://" value="${esc(a.url || '')}"></label><p class="nota" id="deteccao" style="margin:-8px 0 12px"></p>` : ''}
    ${tipo === 'arquivo' ? `<label class="campo">Arquivo${a.arquivo_path ? ` <small class="nota">atual: ${esc(a.arquivo_path.split('/').pop())}</small>` : ''}<input name="arquivo" type="file" ${a.arquivo_path ? '' : 'required'}></label>` : ''}
    ${extra}
    <div class="campo">${textoLongo ? 'Conteúdo' : tipo === 'escolha' ? 'Pergunta' : tipo === 'livro' ? 'Apresentação do livro' : 'Descrição'}<div id="ed-descricao"></div></div>
    ${prazo ? `<div class="duas"><label class="campo">${tipo === 'questionario' ? 'Fecha em' : 'Data de entrega'}<input name="entrega_ate" type="datetime-local" value="${paraInputData(a.entrega_ate)}"></label><label class="campo">Nota máxima<input name="nota_maxima" type="number" min="1" step="0.5" value="${a.nota_maxima ?? 10}"></label></div>` : ''}
    <div class="duas"><label class="campo">Disponível a partir de<input name="abre_em" type="datetime-local" value="${paraInputData(a.abre_em)}"></label>
    <label class="campo">Acompanhamento de conclusão<select name="conclusao">${opcoesConclusao.map(([v, l]) => `<option value="${v}" ${a.conclusao === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <label class="caixa"><input type="checkbox" name="visivel" ${a.visivel ? 'checked' : ''}> Mostrar na página do curso</label>
    <p class="erro" id="erro-ed"></p>
    <div class="acoes"><button class="botao" id="salvar-ed">${id ? 'Salvar' : 'Salvar e voltar ao curso'}</button>${!id && tipo === 'questionario' ? '<button class="botao secundario" data-questoes="1">Salvar e montar questões</button>' : ''}<button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`);

  const editor = criarEditor(document.getElementById('ed-descricao'), a.descricao || '', { cursoId, altura: textoLongo ? 260 : 110 });
  const f = document.getElementById('form-ed');

  // Livro: um editor por capítulo
  const capitulos = [];
  const novoCapitulo = (c = { titulo: '', conteudo: '' }) => {
    const caixa = document.createElement('div');
    caixa.className = 'capitulo';
    caixa.innerHTML = `<div class="cab-capitulo"><input placeholder="Título do capítulo" value="${esc(c.titulo)}" aria-label="Título do capítulo"><button type="button" class="mini" data-remover-cap aria-label="Remover capítulo">×</button></div><div class="ed-cap"></div>`;
    document.getElementById('capitulos').appendChild(caixa);
    const item = { caixa, editor: criarEditor(caixa.querySelector('.ed-cap'), c.conteudo, { cursoId, altura: 140 }) };
    capitulos.push(item);
    caixa.querySelector('[data-remover-cap]').onclick = () => { caixa.remove(); capitulos.splice(capitulos.indexOf(item), 1); };
  };
  if (tipo === 'livro') { (cfg.capitulos?.length ? cfg.capitulos : [{ titulo: 'Capítulo 1', conteudo: '' }]).forEach(novoCapitulo); }

  const det = document.getElementById('deteccao');
  const detectar = () => {
    if (!det) return;
    const u = f.elements.url.value.trim();
    if (!u) { det.textContent = ''; return; }
    if (tipo === 'h5p') { det.textContent = incorporarH5P(u) ? 'Link do H5P reconhecido.' : 'Use o link de incorporação (embed) do h5p.com, h5p.org ou Lumi.'; return; }
    if (tipo === 'videoconferencia') { det.textContent = /meet\.google|zoom\.us|teams\.microsoft|teams\.live/.test(u) ? 'Sala reconhecida.' : 'Link aceito; confira se é o link da sala.'; return; }
    det.textContent = incorporarVideo(u) ? 'Vídeo reconhecido: será exibido no player dentro do curso.' : (tipo === 'video' ? 'Não reconheci como vídeo; vai abrir como link externo.' : 'Link externo: abre em nova aba.');
  };
  f.elements.url?.addEventListener('input', detectar); detectar();
  let irParaQuestoes = false;
  janela().onclick = (e) => {
    if (e.target.closest('[data-questoes]')) irParaQuestoes = true;
    if (e.target.closest('[data-capitulo="novo"]')) novoCapitulo({ titulo: `Capítulo ${capitulos.length + 1}`, conteudo: '' });
  };

  f.onsubmit = async (e) => {
    e.preventDefault();
    const erro = document.getElementById('erro-ed');
    const el = f.elements;
    const dados = {
      titulo: el.titulo.value.trim(), descricao: editor.valor() || null, visivel: el.visivel.checked,
      conclusao: el.conclusao.value, abre_em: deInputData(el.abre_em.value), config: { ...cfg }
    };
    if (!dados.titulo) { erro.textContent = 'Dê um nome à atividade.'; return; }
    if (textoLongo && !dados.descricao) { erro.textContent = 'Escreva o conteúdo.'; return; }
    if (usaUrl) {
      dados.url = el.url.value.trim();
      if (tipo === 'url' || tipo === 'video') {
        dados.tipo = incorporarVideo(dados.url) ? 'video' : 'url';
        dados.provedor_midia = /youtu/.test(dados.url) ? 'youtube' : /vimeo/.test(dados.url) ? 'vimeo' : /drive\.google/.test(dados.url) ? 'drive' : 'externo';
      }
      if (tipo === 'h5p' && !incorporarH5P(dados.url)) { erro.textContent = 'Use o link de incorporação do h5p.com, h5p.org ou Lumi.'; return; }
    }
    if (tipo === 'tarefa') {
      if (!el.envio_arquivo.checked && !el.envio_texto.checked) { erro.textContent = 'Escolha pelo menos um tipo de envio.'; return; }
      dados.config = { ...dados.config, envio_arquivo: el.envio_arquivo.checked, envio_texto: el.envio_texto.checked, max_arquivos: Math.min(20, Math.max(1, Number(el.max_arquivos.value) || 3)), bloquear_atraso: el.bloquear_atraso.checked };
    }
    if (tipo === 'forum') dados.config = { ...dados.config, so_professor: el.so_professor.checked };
    if (tipo === 'questionario') dados.config = { ...dados.config, tempo_limite: Math.max(0, Number(el.tempo_limite.value) || 0), tentativas: Math.max(0, Number(el.tentativas.value) || 0), embaralhar: el.embaralhar.checked };
    if (el.exibicao) dados.config = { ...dados.config, exibicao: el.exibicao.value };
    if (tipo === 'videoconferencia') {
      if (!el.inicio.value) { erro.textContent = 'Informe o início da aula.'; return; }
      dados.config = { ...dados.config, inicio: deInputData(el.inicio.value), duracao: Number(el.duracao.value) || 60 };
    }
    if (tipo === 'escolha') {
      const opcoes = linhas(el.opcoes.value);
      if (opcoes.length < 2) { erro.textContent = 'Informe pelo menos duas opções.'; return; }
      if (!dados.descricao) { erro.textContent = 'Escreva a pergunta.'; return; }
      dados.config = { ...dados.config, opcoes, resultado: el.resultado.value, mudar: el.mudar.checked };
    }
    if (tipo === 'livro') {
      const caps = capitulos.map((c) => ({ titulo: c.caixa.querySelector('input').value.trim(), conteudo: c.editor.valor() })).filter((c) => c.titulo || c.conteudo);
      if (!caps.length) { erro.textContent = 'Adicione pelo menos um capítulo.'; return; }
      dados.config = { ...dados.config, capitulos: caps.map((c, i) => ({ titulo: c.titulo || `Capítulo ${i + 1}`, conteudo: c.conteudo })) };
    }
    if (prazo) { dados.entrega_ate = deInputData(el.entrega_ate.value); dados.nota_maxima = Number(el.nota_maxima.value) || 10; }
    const botoes = f.querySelectorAll('button'); botoes.forEach((x) => { x.disabled = true; });
    const liberar = () => botoes.forEach((x) => { x.disabled = false; });
    const enviar = async (arq, pasta = '') => {
      if (arq.size > 50 * 1024 * 1024) throw new Error(`${arq.name} passa de 50 MB.`);
      const caminho = `${cursoId}/${pasta}${Date.now()}-${nomeArquivo(arq.name)}`;
      const { error: eUp } = await sb.storage.from('lms-conteudo').upload(caminho, arq, { contentType: arq.type || undefined });
      if (eUp) throw new Error(`Falha no envio de ${arq.name}: ${eUp.message}`);
      return { nome: arq.name, caminho, tamanho: arq.size };
    };
    try {
      if (tipo === 'arquivo' && el.arquivo.files[0]) dados.arquivo_path = (await enviar(el.arquivo.files[0])).caminho;
      if (tipo === 'pasta') {
        const mantidos = (cfg.arquivos || []).filter((x, i) => el[`manter-${i}`]?.checked);
        const novos = [];
        for (const arq of el.arquivos.files) { erro.textContent = `Enviando ${arq.name}…`; novos.push(await enviar(arq, 'pasta/')); }
        dados.config = { ...dados.config, arquivos: [...mantidos, ...novos] };
        if (!dados.config.arquivos.length) throw new Error('Adicione pelo menos um arquivo à pasta.');
        erro.textContent = '';
      }
    } catch (x) { erro.textContent = x.message; liberar(); return; }
    let novoId = id;
    if (id) {
      if (!await executar(sb.from('atividades').update(dados).eq('id', id), 'Atividade salva')) { liberar(); return; }
    } else {
      const { data: ult } = await sb.from('atividades').select('ordem').eq('topico_id', topicoId).order('ordem', { ascending: false }).limit(1);
      const { data: nova, error: eIns } = await sb.from('atividades').insert({ ...dados, tipo: dados.tipo || tipo, curso_id: cursoId, topico_id: topicoId, ordem: (ult?.[0]?.ordem || 0) + 1 }).select('id').single();
      if (eIns) { erro.textContent = eIns.message; liberar(); return; }
      novoId = nova.id; avisar('Atividade adicionada');
    }
    fecharJanela();
    if (irParaQuestoes) location.hash = `#/sala/${cursoId}/${novoId}/questoes`; else depois();
  };
}

// ---------------------------------------------------------------- Configurações do curso
export async function configurarCurso(cursoId, depois) {
  const [{ data: c }, { data: categorias }] = await Promise.all([
    sb.from('cursos').select('*,formas_ingresso(metodo,ativo,codigo_convite)').eq('id', cursoId).single(),
    sb.from('categorias').select('id,nome').eq('instituicao_id', estado.instituicao.id).order('ordem')
  ]);
  const ing = Object.fromEntries((c.formas_ingresso || []).map((f) => [f.metodo, f]));
  const metodos = [['manual', 'Matrícula manual'], ['autoinscricao', 'Autoinscrição (gratuito)'], ['convite', 'Código de convite'], ['compra', 'Compra online']];
  abrirJanela('Configurações do curso', `<form id="form-ed">
    <label class="campo">Nome do curso<input name="nome" required value="${esc(c.nome)}"></label>
    <div class="duas"><label class="campo">Categoria<select name="categoria_id"><option value="">Sem categoria</option>${(categorias || []).map((k) => `<option value="${k.id}" ${k.id === c.categoria_id ? 'selected' : ''}>${esc(k.nome)}</option>`).join('')}</select></label>
    <label class="campo">Formato<select name="formato"><option value="blocos" ${c.formato === 'blocos' ? 'selected' : ''}>Blocos</option><option value="topicos" ${c.formato === 'topicos' ? 'selected' : ''}>Tópicos</option></select></label></div>
    <label class="campo">Resumo (aparece no card)<input name="resumo" value="${esc(c.resumo || '')}"></label>
    <div class="campo">Sobre o curso <small class="nota">página de venda</small><div id="ed-sobre"></div></div>
    <label class="campo">O que o aluno vai aprender <small class="nota">um item por linha</small><textarea name="aprendizados" rows="4">${esc((c.aprendizados || []).join('\n'))}</textarea></label>
    <div class="duas"><label class="campo">Carga horária (h)<input name="carga_horaria" type="number" min="0" value="${c.carga_horaria ?? ''}"></label>
    <label class="campo">Dias de acesso <small class="nota">vazio = sem prazo</small><input name="dias_acesso" type="number" min="1" value="${c.dias_acesso ?? ''}"></label></div>
    <div class="duas"><label class="campo">Preço (R$)<input name="preco" type="number" min="0" step="0.01" value="${c.preco ?? 0}"></label>
    <label class="campo">Parcelas máximas<input name="parcelas_max" type="number" min="1" max="12" value="${c.parcelas_max ?? 12}"></label></div>
    <fieldset class="grupo"><legend>Formas de ingresso</legend>${metodos.map(([m, l]) => `<label class="caixa"><input type="checkbox" name="ing-${m}" ${ing[m]?.ativo ? 'checked' : ''}> ${l}${m === 'convite' && ing[m]?.codigo_convite ? ` <b>· ${esc(ing[m].codigo_convite)}</b>` : ''}</label>`).join('')}</fieldset>
    <fieldset class="grupo"><legend>Publicação</legend>
      <label class="caixa"><input type="checkbox" name="visivel" ${c.visivel ? 'checked' : ''}> Visível para estudantes</label>
      <label class="caixa"><input type="checkbox" name="na_vitrine" ${c.na_vitrine ? 'checked' : ''}> Mostrar na vitrine pública</label>
      <label class="caixa"><input type="checkbox" name="destaque" ${c.destaque ? 'checked' : ''}> Destacar no catálogo</label></fieldset>
    <p class="erro" id="erro-ed"></p>
    <div class="acoes"><button class="botao">Salvar</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`);
  const editorSobre = criarEditor(document.getElementById('ed-sobre'), c.descricao || '', { cursoId, altura: 140 });
  const f = document.getElementById('form-ed');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const el = f.elements;
    const num = (v) => v === '' ? null : Number(v);
    const dados = {
      nome: el.nome.value.trim(), categoria_id: el.categoria_id.value || null, formato: el.formato.value,
      resumo: el.resumo.value.trim() || null, descricao: editorSobre.valor() || null, aprendizados: linhas(el.aprendizados.value),
      carga_horaria: num(el.carga_horaria.value), dias_acesso: num(el.dias_acesso.value),
      preco: Number(el.preco.value) || 0, parcelas_max: Number(el.parcelas_max.value) || 1,
      visivel: el.visivel.checked, na_vitrine: el.na_vitrine.checked, destaque: el.destaque.checked
    };
    const erro = document.getElementById('erro-ed');
    if (!dados.nome) { erro.textContent = 'Dê um nome ao curso.'; return; }
    if (el['ing-compra'].checked && !dados.preco) { erro.textContent = 'Para vender, informe um preço maior que zero.'; return; }
    if (el['ing-autoinscricao'].checked && dados.preco) { erro.textContent = 'Autoinscrição é para curso gratuito. Zere o preço ou use Compra online.'; return; }
    if (!await executar(sb.from('cursos').update(dados).eq('id', cursoId))) return;
    const formas = metodos.map(([m]) => ({
      curso_id: cursoId, metodo: m, ativo: el['ing-' + m].checked,
      ...(m === 'convite' ? { codigo_convite: ing.convite?.codigo_convite || Math.random().toString(36).slice(2, 8).toUpperCase() } : {})
    }));
    if (!await executar(sb.from('formas_ingresso').upsert(formas, { onConflict: 'curso_id,metodo' }), 'Configurações salvas')) return;
    fecharJanela(); depois();
  };
}

// ---------------------------------------------------------------- Novo curso (admin e coordenador)
export async function novoCurso() {
  const { data: categorias } = await sb.from('categorias').select('id,nome').eq('instituicao_id', estado.instituicao.id).order('ordem');
  abrirJanela('Novo curso', `<form id="form-ed"><label class="campo">Nome do curso<input name="nome" required></label>
    <div class="duas"><label class="campo">Categoria<select name="categoria_id"><option value="">Sem categoria</option>${(categorias || []).map((k) => `<option value="${k.id}">${esc(k.nome)}</option>`).join('')}</select></label>
    <label class="campo">Formato<select name="formato"><option value="blocos">Blocos</option><option value="topicos">Tópicos</option></select></label></div>
    <p class="nota">O curso nasce oculto. Monte o conteúdo e publique nas configurações.</p>
    <div class="acoes"><button class="botao">Criar curso</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`);
  const f = document.getElementById('form-ed');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const nome = f.elements.nome.value.trim();
    if (!nome) return;
    const { data: c, error } = await sb.from('cursos').insert({
      instituicao_id: estado.instituicao.id, nome, categoria_id: f.elements.categoria_id.value || null,
      formato: f.elements.formato.value, criado_por: estado.usuario.id, visivel: false
    }).select('id').single();
    if (error) { avisar('Não foi possível criar: ' + error.message); return; }
    await sb.from('topicos').insert([{ curso_id: c.id, titulo: 'Geral', ordem: 0 }, { curso_id: c.id, titulo: 'Tópico 1', ordem: 1 }]);
    await sb.from('formas_ingresso').insert({ curso_id: c.id, metodo: 'manual' });
    fecharJanela(); definirEdicao(true); avisar('Curso criado');
    location.hash = `#/sala/${c.id}`;
  };
}

// ---------------------------------------------------------------- Editor de questões
const TIPOS_Q = { multipla: 'Múltipla escolha', verdadeiro_falso: 'Verdadeiro ou falso', selecao: 'Várias corretas', numerica: 'Numérica', texto: 'Resposta curta', ordenar: 'Ordenar palavras' };

function gabarito(q) {
  const alts = q.alternativas || [];
  if (q.tipo === 'multipla' || q.tipo === 'verdadeiro_falso') return alts[q.correta] ?? '—';
  if (q.tipo === 'selecao') return (q.corretas || []).map((i) => alts[i]).join(', ');
  return q.resposta_texto || '—';
}

export async function telaQuestoes(cursoId, atividadeId) {
  if (!await podeEditar(cursoId)) { app().innerHTML = '<div class="pagina"><div class="vazio">Só quem ensina este curso pode editar as questões.</div></div>'; return; }
  const [{ data: a }, { data: qs, error }] = await Promise.all([
    sb.from('atividades').select('id,titulo,cursos(nome)').eq('id', atividadeId).single(),
    sb.from('questoes').select('*').eq('atividade_id', atividadeId).order('ordem').order('id')
  ]);
  if (error) { app().innerHTML = `<div class="pagina"><div class="vazio">${esc(error.message)}</div></div>`; return; }
  const total = qs.reduce((s, q) => s + Number(q.valor), 0);
  app().innerHTML = `<div class="pagina"><div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <a href="#/sala/${cursoId}">${esc(a.cursos?.nome)}</a> / <a href="#/sala/${cursoId}/${atividadeId}">${esc(a.titulo)}</a> / <span>Questões</span></div>
    <div class="cabecalho-sala"><h1 style="margin:0">Questões: ${esc(a.titulo)}</h1><div class="acoes"><button class="botao" data-acao="nova-q">+ Adicionar questão</button><a class="botao secundario" href="#/sala/${cursoId}/${atividadeId}">Pré-visualizar</a></div></div>
    <p class="nota">${qs.length} questão(ões) · total de ${String(total).replace('.', ',')} ponto(s). A nota do aluno é proporcional aos pontos.</p>
    ${qs.length ? qs.map((q, i) => `<div class="questao"><div class="info"><b>Questão ${i + 1}</b>${TIPOS_Q[q.tipo] || q.tipo}<br>Vale ${String(q.valor).replace('.', ',')}</div>
      <div class="corpo-q"><p class="enunciado">${esc(q.enunciado)}</p><p class="nota" style="margin:0">Resposta: <b>${esc(gabarito(q))}</b></p>
      <div class="acoes" style="margin-top:10px"><button class="botao secundario mini-b" data-acao="editar-q" data-id="${q.id}">Editar</button>${i > 0 ? `<button class="botao secundario mini-b" data-acao="mover-q" data-id="${q.id}" data-dir="-1">Subir</button>` : ''}${i < qs.length - 1 ? `<button class="botao secundario mini-b" data-acao="mover-q" data-id="${q.id}" data-dir="1">Descer</button>` : ''}<button class="botao secundario mini-b" data-acao="excluir-q" data-id="${q.id}">Excluir</button></div></div></div>`).join('')
      : '<div class="vazio">Nenhuma questão ainda. Clique em "Adicionar questão".</div>'}</div>`;

  const recarregar = () => telaQuestoes(cursoId, atividadeId);
  app().onclick = async (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    const q = qs.find((x) => x.id === b.dataset.id);
    if (b.dataset.acao === 'nova-q') formularioQuestao(atividadeId, null, qs.length + 1, recarregar);
    if (b.dataset.acao === 'editar-q') formularioQuestao(atividadeId, q, q.ordem, recarregar);
    if (b.dataset.acao === 'mover-q') {
      const i = qs.indexOf(q), o = qs[i + Number(b.dataset.dir)];
      await sb.from('questoes').update({ ordem: i + 1 + Number(b.dataset.dir) }).eq('id', q.id);
      await sb.from('questoes').update({ ordem: i + 1 }).eq('id', o.id);
      recarregar();
    }
    if (b.dataset.acao === 'excluir-q' && await confirmar('Excluir questão', 'A questão será excluída. Tentativas já feitas mantêm a nota registrada.'))
      if (await executar(sb.from('questoes').delete().eq('id', q.id), 'Questão excluída')) recarregar();
  };
}

function formularioQuestao(atividadeId, q, ordem, depois) {
  const v = q || { tipo: 'multipla', enunciado: '', alternativas: [], correta: 0, corretas: [], resposta_texto: '', valor: 1, explicacao: '', dica: '' };
  const desenhar = (tipo) => {
    const alts = (v.alternativas || []).join('\n');
    if (tipo === 'multipla') return `<label class="campo">Alternativas <small class="nota">uma por linha</small><textarea name="alternativas" rows="5" required>${esc(alts)}</textarea></label>
      <label class="campo">Número da alternativa correta<input name="correta" type="number" min="1" required value="${(v.correta ?? 0) + 1}"></label>`;
    if (tipo === 'selecao') return `<label class="campo">Alternativas <small class="nota">uma por linha</small><textarea name="alternativas" rows="5" required>${esc(alts)}</textarea></label>
      <label class="campo">Números das corretas <small class="nota">ex.: 1, 3</small><input name="corretas" required value="${(v.corretas || []).map((i) => i + 1).join(', ')}"></label>`;
    if (tipo === 'verdadeiro_falso') return `<label class="campo">Resposta correta<select name="correta"><option value="0" ${v.correta === 0 ? 'selected' : ''}>Verdadeiro</option><option value="1" ${v.correta === 1 ? 'selected' : ''}>Falso</option></select></label>`;
    const dicaTipo = { numerica: 'Aceita vírgula ou ponto.', texto: 'Maiúsculas, espaços extras e ponto final são ignorados.', ordenar: 'Escreva a frase certa; as palavras aparecem embaralhadas para o aluno.' }[tipo];
    return `<label class="campo">${tipo === 'ordenar' ? 'Frase correta' : 'Resposta correta'} <small class="nota">${dicaTipo}</small><input name="resposta_texto" required value="${esc(v.resposta_texto || '')}"></label>`;
  };
  abrirJanela(q ? 'Editar questão' : 'Nova questão', `<form id="form-ed">
    <div class="duas"><label class="campo">Tipo<select name="tipo">${Object.entries(TIPOS_Q).map(([k, l]) => `<option value="${k}" ${v.tipo === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="campo">Pontos<input name="valor" type="number" min="0.5" step="0.5" value="${v.valor}"></label></div>
    <label class="campo">Enunciado<textarea name="enunciado" rows="3" required>${esc(v.enunciado)}</textarea></label>
    <div id="campos-tipo">${desenhar(v.tipo)}</div>
    <label class="campo">Explicação <small class="nota">mostrada depois da correção</small><textarea name="explicacao" rows="2">${esc(v.explicacao || '')}</textarea></label>
    <label class="campo">Dica <small class="nota">opcional</small><input name="dica" value="${esc(v.dica || '')}"></label>
    <p class="erro" id="erro-ed"></p>
    <div class="acoes"><button class="botao">Salvar questão</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`);
  const f = document.getElementById('form-ed');
  f.elements.tipo.onchange = () => { document.getElementById('campos-tipo').innerHTML = desenhar(f.elements.tipo.value); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const el = f.elements, tipo = el.tipo.value, erro = document.getElementById('erro-ed');
    const dados = { tipo, enunciado: el.enunciado.value.trim(), valor: Number(el.valor.value) || 1, explicacao: el.explicacao.value.trim() || null, dica: el.dica.value.trim() || null,
      alternativas: [], correta: null, corretas: null, resposta_texto: null };
    if (!dados.enunciado) { erro.textContent = 'Escreva o enunciado.'; return; }
    if (tipo === 'multipla' || tipo === 'selecao') {
      dados.alternativas = linhas(el.alternativas.value);
      if (dados.alternativas.length < 2) { erro.textContent = 'Informe pelo menos duas alternativas.'; return; }
    }
    if (tipo === 'multipla') {
      const n = Number(el.correta.value) - 1;
      if (!(n >= 0 && n < dados.alternativas.length)) { erro.textContent = `A correta deve ser de 1 a ${dados.alternativas.length}.`; return; }
      dados.correta = n;
    } else if (tipo === 'selecao') {
      const ns = el.corretas.value.split(/[,;\s]+/).filter(Boolean).map((x) => Number(x) - 1);
      if (!ns.length || ns.some((n) => !(n >= 0 && n < dados.alternativas.length))) { erro.textContent = `Use números de 1 a ${dados.alternativas.length}, separados por vírgula.`; return; }
      dados.corretas = [...new Set(ns)].sort((x, y) => x - y);
    } else if (tipo === 'verdadeiro_falso') {
      dados.alternativas = ['Verdadeiro', 'Falso']; dados.correta = Number(el.correta.value);
    } else {
      dados.resposta_texto = el.resposta_texto.value.trim();
      if (!dados.resposta_texto) { erro.textContent = 'Informe a resposta correta.'; return; }
      if (tipo === 'ordenar') dados.alternativas = dados.resposta_texto.replace(/[.!?]$/, '').split(/\s+/).sort((x, y) => x.toLowerCase().localeCompare(y.toLowerCase()));
    }
    const req = q ? sb.from('questoes').update(dados).eq('id', q.id)
      : sb.from('questoes').insert({ ...dados, atividade_id: atividadeId, instituicao_id: estado.instituicao.id, ordem });
    if (await executar(req, 'Questão salva')) { fecharJanela(); depois(); }
  };
}

// ---------------------------------------------------------------- Aparência do curso
export async function aparenciaCurso(cursoId, depois) {
  const { data: c } = await sb.from('cursos').select('id,nome,formato,banner_path,cor_destaque,boas_vindas,mostrar_progresso').eq('id', cursoId).single();
  abrirJanela('Aparência do curso', `<form id="form-ed">
    <div class="previa-banner" id="previa" style="${c.banner_path ? `background-image:linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,.05)),url('${esc(c.banner_path)}');` : ''}--primaria:${esc(c.cor_destaque || 'var(--primaria)')}"><b>${esc(c.nome)}</b></div>
    <div class="duas"><label class="campo">Imagem do banner <small class="nota">ideal 1600 × 400</small><input name="banner" type="file" accept="image/*"></label>
    <label class="campo">Cor do curso<input name="cor" type="color" value="${esc(c.cor_destaque || estado.instituicao.cor_primaria || '#0f6cbf')}"></label></div>
    ${c.banner_path ? '<label class="caixa"><input type="checkbox" name="sem_banner"> Remover banner</label>' : ''}
    <label class="caixa"><input type="checkbox" name="usar_cor" ${c.cor_destaque ? 'checked' : ''}> Usar cor própria (senão, vale a cor da instituição)</label>
    <div class="campo">Mensagem de boas-vindas <small class="nota">aparece no topo da sala, como um cartão</small><div id="ed-boas"></div></div>
    <div class="duas"><label class="campo">Formato da página<select name="formato"><option value="blocos" ${c.formato === 'blocos' ? 'selected' : ''}>Blocos (cartões com progresso)</option><option value="topicos" ${c.formato === 'topicos' ? 'selected' : ''}>Tópicos (lista, como no Moodle)</option></select></label>
    <label class="caixa" style="align-self:end"><input type="checkbox" name="mostrar_progresso" ${c.mostrar_progresso ? 'checked' : ''}> Mostrar barra de progresso</label></div>
    <p class="erro" id="erro-ed"></p>
    <div class="acoes"><button class="botao">Salvar aparência</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`);
  const editor = criarEditor(document.getElementById('ed-boas'), c.boas_vindas || '', { cursoId, altura: 180 });
  const f = document.getElementById('form-ed');
  const previa = document.getElementById('previa');
  f.elements.cor.oninput = () => previa.style.setProperty('--primaria', f.elements.cor.value);
  f.elements.banner.onchange = () => { const a = f.elements.banner.files[0]; if (a) previa.style.backgroundImage = `linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,.05)),url('${URL.createObjectURL(a)}')`; };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const el = f.elements;
    const dados = { cor_destaque: el.usar_cor.checked ? el.cor.value : null, boas_vindas: editor.valor() || null, formato: el.formato.value, mostrar_progresso: el.mostrar_progresso.checked };
    if (el.sem_banner?.checked) dados.banner_path = null;
    if (el.banner.files[0]) { const url = await enviarImagem(cursoId, el.banner.files[0], 'banner'); if (!url) return; dados.banner_path = url; }
    if (await executar(sb.from('cursos').update(dados).eq('id', cursoId), 'Aparência salva')) { fecharJanela(); depois(); }
  };
}

// ---------------------------------------------------------------- Avisos do curso
export async function avisosCurso(cursoId, depois) {
  const { data: lista } = await sb.from('avisos').select('*').eq('curso_id', cursoId).order('inicio_em', { ascending: false });
  const ativo = (a) => new Date(a.inicio_em) <= new Date() && (!a.fim_em || new Date(a.fim_em) > new Date());
  const desenhar = () => abrirJanela('Avisos do curso', `<p class="nota" style="margin-top:0">Avisos aparecem em destaque no topo da sala, dentro do período definido.</p>
    ${(lista || []).length ? lista.map((a) => `<div class="aviso-item"><span class="aviso aviso-${esc(a.estilo)}" style="margin:0;flex:1"><b>${esc(a.titulo)}</b>${a.texto ? ` — ${esc(a.texto)}` : ''}</span>
      <span class="nota">${ativo(a) ? 'No ar' : 'Fora do período'}</span><button class="mini" data-excluir-aviso="${a.id}" aria-label="Excluir aviso">×</button></div>`).join('') : '<div class="vazio" style="padding:16px">Nenhum aviso.</div>'}
    <form id="form-aviso" style="margin-top:16px"><h3 style="margin:0 0 10px;font-size:16px">Novo aviso</h3>
      <label class="campo">Título<input name="titulo" required placeholder="Ex.: Atenção"></label>
      <label class="campo">Texto<input name="texto" placeholder="Ex.: Simulado no sábado, das 13h às 18h."></label>
      <div class="duas"><label class="campo">Estilo<select name="estilo"><option value="info">Informativo</option><option value="alerta">Alerta</option><option value="urgente">Urgente</option></select></label>
      <label class="campo">Link <small class="nota">opcional</small><input name="link" type="url" placeholder="https://"></label></div>
      <div class="duas"><label class="campo">Início<input name="inicio" type="datetime-local" value="${paraInputData(new Date().toISOString())}"></label><label class="campo">Fim <small class="nota">opcional</small><input name="fim" type="datetime-local"></label></div>
      <div class="acoes"><button class="botao">Publicar aviso</button><button type="button" class="botao secundario" data-fechar="1">Fechar</button></div></form>`);
  desenhar();
  janela().onclick = async (e) => {
    const x = e.target.closest('[data-excluir-aviso]');
    if (x && await executar(sb.from('avisos').delete().eq('id', x.dataset.excluirAviso), 'Aviso excluído')) { fecharJanela(); depois(); avisosCurso(cursoId, depois); }
  };
  const f = document.getElementById('form-aviso');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const el = f.elements;
    const dados = { instituicao_id: estado.instituicao.id, curso_id: cursoId, titulo: el.titulo.value.trim(), texto: el.texto.value.trim() || null,
      estilo: el.estilo.value, link: el.link.value.trim() || null, inicio_em: deInputData(el.inicio.value) || new Date().toISOString(), fim_em: deInputData(el.fim.value) };
    if (!dados.titulo) return;
    if (await executar(sb.from('avisos').insert(dados), 'Aviso publicado')) { fecharJanela(); depois(); }
  };
}
