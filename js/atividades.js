// Tarefa (envio e avaliação), fórum, notas e participantes — no padrão do Moodle.
import { sb, estado } from './supabase.js';
import { esc, icone, iconeAtividade, TIPOS, avisar, abrirJanela, fecharJanela, dataHora, htmlSeguro, iniciais } from './ui.js';
import { criarEditor } from './editor.js';
import { podeEditar } from './edicao.js';

const app = () => document.getElementById('app');
const janela = () => document.getElementById('janela');
const fmt = (n) => n === null || n === undefined || n === '' ? '-' : Number(n).toFixed(2).replace('.', ',');
const nomeArquivo = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').toLowerCase();
const tamanho = (b) => b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.ceil((b || 0) / 1024) + ' KB';

function restante(prazo) {
  const ms = new Date(prazo) - new Date();
  const abs = Math.abs(ms), d = Math.floor(abs / 864e5), h = Math.floor(abs % 864e5 / 36e5), m = Math.floor(abs % 36e5 / 6e4);
  const txt = d ? `${d} dia(s) ${h} hora(s)` : h ? `${h} hora(s) ${m} min` : `${m} min`;
  return ms >= 0 ? txt : `Atrasado ${txt}`;
}

export function navCurso(cursoId, atual, editor) {
  const itens = [['curso', 'Curso', `#/sala/${cursoId}`], ['notas', 'Notas', `#/sala/${cursoId}/notas`], ...(editor ? [['participantes', 'Participantes', `#/sala/${cursoId}/participantes`]] : [])];
  return `<nav class="nav-curso">${itens.map(([k, l, h]) => `<a href="${h}" ${k === atual ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
}
const cabecalho = (cursoId, a) => `<div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <a href="#/sala/${cursoId}">${esc(a.cursos?.nome)}</a> / <span>${esc(a.topicos?.titulo || '')}</span></div>
  <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">${iconeAtividade(a.tipo, 48)}<div><div class="nota">${TIPOS[a.tipo]?.[0]}</div><h1 style="margin:0">${esc(a.titulo)}</h1></div></div>`;

// ================================================================ TAREFA
export async function telaTarefa(cursoId, a) {
  const cfg = { envio_arquivo: true, envio_texto: false, max_arquivos: 3, ...(a.config || {}) };
  const editor = await podeEditar(cursoId);
  const uid = estado.usuario.id;
  const [{ data: envio }, { data: nota }] = await Promise.all([
    sb.from('envios').select('*').eq('atividade_id', a.id).eq('usuario_id', uid).maybeSingle(),
    sb.from('notas').select('nota,feedback,avaliado_em').eq('atividade_id', a.id).eq('usuario_id', uid).maybeSingle()
  ]);
  const prazo = a.entrega_ate ? new Date(a.entrega_ate) : null;
  const atrasado = prazo && new Date() > prazo;
  const bloqueado = atrasado && cfg.bloquear_atraso;
  const enviado = envio && envio.status !== 'rascunho';
  const arquivos = envio?.arquivos || [];
  const links = await Promise.all(arquivos.map((x) => sb.storage.from('lms-envios').createSignedUrl(x.caminho, 3600)));
  const statusEnvio = !envio ? 'Nenhuma tentativa' : envio.status === 'rascunho' ? 'Rascunho (não enviado)' : envio.status === 'devolvido' ? 'Devolvido para ajustes' : 'Enviado para avaliação';
  const statusNota = nota?.nota !== null && nota?.nota !== undefined ? 'Avaliado' : 'Não avaliado';
  const noPrazo = envio?.enviado_em && prazo ? (new Date(envio.enviado_em) <= prazo ? 'Enviado no prazo' : `Enviado com atraso (${restante(prazo).replace('Atrasado ', '')})`) : null;

  app().innerHTML = `<div class="pagina">${cabecalho(cursoId, a)}
    ${editor ? `<div class="barra-edicao"><span>Você ensina neste curso.</span><a class="botao mini-b" href="#/sala/${cursoId}/${a.id}/avaliar">Ver todos os envios e avaliar</a></div>` : ''}
    ${a.descricao ? `<section class="cartao conteudo-rico">${htmlSeguro(a.descricao)}</section>` : ''}
    <section class="cartao"><h2>Status do envio</h2><table class="tabela status-tabela"><tbody>
      <tr><th>Status do envio</th><td class="${enviado ? 'ok' : ''}">${statusEnvio}</td></tr>
      <tr><th>Status da avaliação</th><td class="${statusNota === 'Avaliado' ? 'ok' : ''}">${statusNota}</td></tr>
      ${prazo ? `<tr><th>Data de entrega</th><td>${dataHora(prazo)}</td></tr><tr><th>Tempo restante</th><td class="${atrasado && !enviado ? 'atraso' : ''}">${noPrazo || restante(prazo)}</td></tr>` : ''}
      <tr><th>Última modificação</th><td>${envio ? dataHora(envio.enviado_em || envio.criado_em) : '-'}</td></tr>
      ${cfg.envio_arquivo ? `<tr><th>Envio de arquivos</th><td>${arquivos.length ? arquivos.map((x, i) => links[i].data ? `<a href="${esc(links[i].data.signedUrl)}" target="_blank" rel="noopener">${icone('arquivo', 16)} ${esc(x.nome)}</a>` : esc(x.nome)).join('<br>') : '-'}</td></tr>` : ''}
      ${cfg.envio_texto ? `<tr><th>Texto online</th><td>${envio?.texto ? `<div class="conteudo-rico">${htmlSeguro(envio.texto)}</div>` : '-'}</td></tr>` : ''}
    </tbody></table>
    ${bloqueado && !enviado ? '<p class="erro" style="margin:14px 0 0">O prazo terminou e esta tarefa não aceita envios atrasados.</p>'
      : envio?.status === 'avaliado' ? '<p class="nota" style="margin:14px 0 0">Tarefa já avaliada. Para mudar o envio, fale com o professor.</p>'
      : `<div class="acoes" style="margin-top:14px"><button class="botao" id="editar-envio">${envio ? 'Editar envio' : 'Adicionar envio'}</button>${envio?.status === 'rascunho' ? '<button class="botao secundario" id="enviar-rascunho">Enviar para avaliação</button>' : ''}</div>`}</section>
    ${nota && (nota.nota !== null || nota.feedback) ? `<section class="cartao"><h2>Feedback</h2><table class="tabela status-tabela"><tbody>
      <tr><th>Nota</th><td><b>${fmt(nota.nota)} / ${fmt(a.nota_maxima || 10)}</b></td></tr><tr><th>Avaliado em</th><td>${dataHora(nota.avaliado_em)}</td></tr>
      ${nota.feedback ? `<tr><th>Comentários</th><td><div class="conteudo-rico">${htmlSeguro(nota.feedback)}</div></td></tr>` : ''}</tbody></table></section>` : ''}
    <a class="botao secundario" href="#/sala/${cursoId}">Voltar ao curso</a></div>`;

  app().onclick = async (e) => {
    if (e.target.closest('#editar-envio')) formularioEnvio(cursoId, a, cfg, envio);
    if (e.target.closest('#enviar-rascunho')) {
      const { error } = await sb.from('envios').update({ status: 'enviado', enviado_em: new Date().toISOString() }).eq('id', envio.id);
      if (error) { avisar(error.message); return; }
      if (a.conclusao !== 'nenhuma') await sb.from('conclusoes').upsert({ atividade_id: a.id, usuario_id: uid }, { onConflict: 'atividade_id,usuario_id', ignoreDuplicates: true });
      avisar('Enviado para avaliação'); telaTarefa(cursoId, a);
    }
  };
}

function formularioEnvio(cursoId, a, cfg, envio) {
  const uid = estado.usuario.id;
  const atuais = envio?.arquivos || [];
  abrirJanela(envio ? 'Editar envio' : 'Adicionar envio', `<form id="form-envio">
    ${cfg.envio_arquivo ? `<div class="campo">Arquivos <small class="nota">até ${cfg.max_arquivos} arquivo(s), 50 MB cada</small>
      ${atuais.map((x, i) => `<label class="caixa"><input type="checkbox" name="manter-${i}" checked> ${esc(x.nome)} <span class="nota">${tamanho(x.tamanho)}</span></label>`).join('')}
      <label class="area-soltar" id="soltar">${icone('arquivo', 28)}<span>Arraste arquivos aqui ou <b>clique para escolher</b></span><input type="file" name="arquivos" multiple hidden></label><div id="escolhidos" class="nota"></div></div>` : ''}
    ${cfg.envio_texto ? '<div class="campo">Texto online<div id="ed-texto"></div></div>' : ''}
    <p class="erro" id="erro-envio"></p>
    <div class="acoes"><button class="botao" name="acao" value="enviar">Salvar e enviar para avaliação</button><button class="botao secundario" name="acao" value="rascunho">Salvar rascunho</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`);
  const editorTexto = cfg.envio_texto ? criarEditor(document.getElementById('ed-texto'), envio?.texto || '', { cursoId, altura: 180 }) : null;
  const f = document.getElementById('form-envio');
  let novos = [];
  const mostrar = () => { const el = document.getElementById('escolhidos'); if (el) el.innerHTML = novos.map((x) => `${esc(x.name)} (${tamanho(x.size)})`).join('<br>'); };
  const soltar = document.getElementById('soltar');
  if (soltar) {
    f.elements.arquivos.onchange = () => { novos = [...novos, ...f.elements.arquivos.files]; mostrar(); };
    soltar.ondragover = (e) => { e.preventDefault(); soltar.classList.add('sobre'); };
    soltar.ondragleave = () => soltar.classList.remove('sobre');
    soltar.ondrop = (e) => { e.preventDefault(); soltar.classList.remove('sobre'); novos = [...novos, ...e.dataTransfer.files]; mostrar(); };
  }
  let acao = 'enviar';
  f.onclick = (e) => { const b = e.target.closest('button[name=acao]'); if (b) acao = b.value; };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const erro = document.getElementById('erro-envio');
    const mantidos = atuais.filter((x, i) => f.elements[`manter-${i}`]?.checked);
    if (cfg.envio_arquivo && mantidos.length + novos.length > cfg.max_arquivos) { erro.textContent = `Máximo de ${cfg.max_arquivos} arquivo(s).`; return; }
    const texto = editorTexto ? editorTexto.valor() : null;
    if (acao === 'enviar' && !mantidos.length && !novos.length && !texto) { erro.textContent = 'Anexe um arquivo ou escreva o texto antes de enviar.'; return; }
    const botoes = f.querySelectorAll('button'); botoes.forEach((b) => { b.disabled = true; });
    try {
      const enviados = [];
      for (const arq of novos) {
        if (arq.size > 50 * 1024 * 1024) throw new Error(`${arq.name} passa de 50 MB.`);
        erro.textContent = `Enviando ${arq.name}…`;
        const caminho = `${cursoId}/${a.id}/${uid}/${Date.now()}-${nomeArquivo(arq.name)}`;
        const { error } = await sb.storage.from('lms-envios').upload(caminho, arq, { contentType: arq.type || undefined });
        if (error) throw new Error(`Falha no envio de ${arq.name}: ${error.message}`);
        enviados.push({ nome: arq.name, caminho, tamanho: arq.size });
      }
      // apaga do armazenamento os arquivos que o aluno removeu
      const removidos = atuais.filter((x) => !mantidos.includes(x)).map((x) => x.caminho);
      if (removidos.length) await sb.storage.from('lms-envios').remove(removidos);
      const dados = { atividade_id: a.id, usuario_id: uid, arquivos: [...mantidos, ...enviados], texto: texto || null,
        status: acao === 'enviar' ? 'enviado' : 'rascunho', enviado_em: acao === 'enviar' ? new Date().toISOString() : envio?.enviado_em || null };
      const { error } = await sb.from('envios').upsert(dados, { onConflict: 'atividade_id,usuario_id' });
      if (error) throw error;
      if (acao === 'enviar' && a.conclusao !== 'nenhuma') await sb.from('conclusoes').upsert({ atividade_id: a.id, usuario_id: uid }, { onConflict: 'atividade_id,usuario_id', ignoreDuplicates: true });
    } catch (x) { erro.textContent = x.message; botoes.forEach((b) => { b.disabled = false; }); return; }
    fecharJanela(); avisar(acao === 'enviar' ? 'Enviado para avaliação' : 'Rascunho salvo'); telaTarefa(cursoId, a);
  };
}

// Avaliação: lista de envios da turma
export async function telaAvaliar(cursoId, atividadeId) {
  if (!await podeEditar(cursoId)) { app().innerHTML = '<div class="pagina"><div class="vazio">Só quem ensina pode avaliar.</div></div>'; return; }
  const [{ data: a }, { data: alunos, error }, { data: envios }, { data: notas }] = await Promise.all([
    sb.from('atividades').select('*,topicos(titulo),cursos(nome)').eq('id', atividadeId).single(),
    sb.rpc('participantes', { p_curso: cursoId }),
    sb.from('envios').select('*').eq('atividade_id', atividadeId),
    sb.from('notas').select('*').eq('atividade_id', atividadeId)
  ]);
  if (error) { app().innerHTML = `<div class="pagina"><div class="vazio">${esc(error.message)}</div></div>`; return; }
  const est = (alunos || []).filter((p) => p.papel === 'estudante');
  const env = Object.fromEntries((envios || []).map((x) => [x.usuario_id, x]));
  const nt = Object.fromEntries((notas || []).map((x) => [x.usuario_id, x]));
  const prazo = a.entrega_ate ? new Date(a.entrega_ate) : null;
  const enviados = est.filter((p) => env[p.id] && env[p.id].status !== 'rascunho').length;
  const avaliados = est.filter((p) => nt[p.id]?.nota !== null && nt[p.id]?.nota !== undefined).length;
  let filtro = 'todos';
  const desenhar = () => {
    const lista = est.filter((p) => filtro === 'todos' || (filtro === 'pendentes' ? env[p.id] && env[p.id].status === 'enviado' && !(nt[p.id]?.nota >= 0) : filtro === 'sem' ? !env[p.id] || env[p.id].status === 'rascunho' : true));
    document.getElementById('lista-envios').innerHTML = lista.length ? `<div style="overflow-x:auto"><table class="tabela empilhavel"><thead><tr><th>Estudante</th><th>Status</th><th>Enviado em</th><th class="num">Nota</th><th></th></tr></thead><tbody>
      ${lista.map((p) => { const e = env[p.id], n = nt[p.id]; const atras = e?.enviado_em && prazo && new Date(e.enviado_em) > prazo;
        return `<tr><td data-l="Estudante"><span class="pessoa"><span class="avatar">${esc(iniciais(p.nome))}</span>${esc(p.nome)}</span></td>
        <td data-l="Status">${!e || e.status === 'rascunho' ? '<span class="selo">Sem envio</span>' : e.status === 'avaliado' ? '<span class="selo selo-aberta">Avaliado</span>' : '<span class="selo selo-agendada">Enviado</span>'}${atras ? ' <span class="selo selo-atraso">Atrasado</span>' : ''}</td>
        <td data-l="Enviado em">${e?.enviado_em ? dataHora(e.enviado_em) : '-'}</td><td data-l="Nota" class="num">${fmt(n?.nota)}</td>
        <td><button class="botao secundario mini-b" data-avaliar="${p.id}">Avaliar</button></td></tr>`; }).join('')}</tbody></table></div>` : '<div class="vazio">Ninguém neste filtro.</div>';
    document.querySelectorAll('[data-filtro]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.filtro === filtro));
  };
  app().innerHTML = `<div class="pagina">${cabecalho(cursoId, a)}
    <section class="cartao"><div class="numeros-mini"><div><b>${est.length}</b>participantes</div><div><b>${enviados}</b>enviados</div><div><b>${Math.max(enviados - avaliados, 0)}</b>aguardando avaliação</div>${prazo ? `<div><b>${dataHora(prazo)}</b>data de entrega</div>` : ''}</div></section>
    <section class="cartao"><div class="filtros"><button class="filtro" data-filtro="todos">Todos</button><button class="filtro" data-filtro="pendentes">Aguardando avaliação</button><button class="filtro" data-filtro="sem">Sem envio</button></div><div id="lista-envios"></div></section>
    <a class="botao secundario" href="#/sala/${cursoId}/${atividadeId}">Voltar à tarefa</a></div>`;
  desenhar();
  app().onclick = (e) => {
    const f = e.target.closest('[data-filtro]');
    if (f) { filtro = f.dataset.filtro; desenhar(); return; }
    const b = e.target.closest('[data-avaliar]');
    if (b) avaliarAluno(cursoId, a, est.find((p) => p.id === b.dataset.avaliar), env[b.dataset.avaliar], nt[b.dataset.avaliar], () => telaAvaliar(cursoId, atividadeId));
  };
}

async function avaliarAluno(cursoId, a, aluno, envio, nota, depois) {
  const arqs = envio?.arquivos || [];
  const links = await Promise.all(arqs.map((x) => sb.storage.from('lms-envios').createSignedUrl(x.caminho, 3600)));
  const max = Number(a.nota_maxima || 10);
  abrirJanela(`Avaliar: ${aluno.nome}`, `<div class="envio-aluno">
    ${!envio || envio.status === 'rascunho' ? '<p class="nota" style="margin-top:0">O estudante ainda não enviou. Você pode lançar a nota mesmo assim.</p>' : `<p class="nota" style="margin-top:0">Enviado em ${dataHora(envio.enviado_em)}</p>`}
    ${arqs.length ? `<div class="campo">Arquivos${arqs.map((x, i) => links[i].data ? `<a class="linha-lista" href="${esc(links[i].data.signedUrl)}" target="_blank" rel="noopener"><span>${icone('arquivo', 16)} ${esc(x.nome)}</span><span class="nota">${tamanho(x.tamanho)}</span></a>` : '').join('')}</div>` : ''}
    ${envio?.texto ? `<div class="campo">Texto online<div class="cartao conteudo-rico" style="margin:0">${htmlSeguro(envio.texto)}</div></div>` : ''}</div>
    <form id="form-nota"><label class="campo">Nota (0 a ${fmt(max)})<input name="nota" type="number" min="0" max="${max}" step="0.01" value="${nota?.nota ?? ''}"></label>
    <div class="campo">Comentário de feedback<div id="ed-feedback"></div></div>
    ${envio && envio.status !== 'rascunho' ? `<label class="caixa"><input type="checkbox" name="devolver"> Devolver para o estudante ajustar e reenviar</label>` : ''}
    <p class="erro" id="erro-nota"></p>
    <div class="acoes"><button class="botao">Salvar avaliação</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`, 'larga');
  const editorFb = criarEditor(document.getElementById('ed-feedback'), nota?.feedback || '', { cursoId, altura: 120 });
  const f = document.getElementById('form-nota');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = f.elements.nota.value === '' ? null : Number(f.elements.nota.value);
    if (v !== null && (v < 0 || v > max)) { document.getElementById('erro-nota').textContent = `A nota deve ficar entre 0 e ${fmt(max)}.`; return; }
    const { error } = await sb.from('notas').upsert({ atividade_id: a.id, usuario_id: aluno.id, nota: v, feedback: editorFb.valor() || null, avaliado_por: estado.usuario.id, avaliado_em: new Date().toISOString() }, { onConflict: 'atividade_id,usuario_id' });
    if (error) { document.getElementById('erro-nota').textContent = error.message; return; }
    if (envio && envio.status !== 'rascunho') await sb.from('envios').update({ status: f.elements.devolver?.checked ? 'devolvido' : v !== null ? 'avaliado' : 'enviado' }).eq('id', envio.id);
    fecharJanela(); avisar('Avaliação salva'); depois();
  };
}

// ================================================================ FÓRUM
export async function telaForum(cursoId, a) {
  const [{ data: lista, error }, editor] = await Promise.all([sb.rpc('forum_discussoes_lista', { p_atividade: a.id }), podeEditar(cursoId)]);
  if (error) { app().innerHTML = `<div class="pagina"><div class="vazio">${esc(error.message)}</div></div>`; return; }
  const somenteProf = a.config?.so_professor;
  app().innerHTML = `<div class="pagina">${cabecalho(cursoId, a)}
    ${a.descricao ? `<section class="cartao conteudo-rico">${htmlSeguro(a.descricao)}</section>` : ''}
    <section class="cartao"><div class="cabecalho-sala" style="margin-bottom:10px"><h2 style="margin:0">Discussões</h2>${!somenteProf || editor ? '<button class="botao" id="nova-discussao">Adicionar um novo tópico de discussão</button>' : ''}</div>
    ${lista.length ? `<div style="overflow-x:auto"><table class="tabela empilhavel"><thead><tr><th>Discussão</th><th>Iniciada por</th><th class="num">Respostas</th><th>Última mensagem</th></tr></thead><tbody>
      ${lista.map((d) => `<tr><td data-l="Discussão">${d.fixada ? '<span class="selo">Fixada</span> ' : ''}<a href="#/sala/${cursoId}/${a.id}/discussao/${d.id}">${esc(d.titulo)}</a></td><td data-l="Iniciada por">${esc(d.autor_nome)}</td><td data-l="Respostas" class="num">${d.respostas}</td><td data-l="Última mensagem">${dataHora(d.ultima_em)}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="vazio">Nenhuma discussão ainda. Que tal começar uma?</div>'}</section>
    <a class="botao secundario" href="#/sala/${cursoId}">Voltar ao curso</a></div>`;
  app().onclick = (e) => {
    if (!e.target.closest('#nova-discussao')) return;
    abrirJanela('Novo tópico de discussão', `<form id="form-disc"><label class="campo">Assunto<input name="titulo" required maxlength="160"></label><div class="campo">Mensagem<div id="ed-msg"></div></div>
      <p class="erro" id="erro-disc"></p><div class="acoes"><button class="botao">Publicar no fórum</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`, 'larga');
    const ed = criarEditor(document.getElementById('ed-msg'), '', { cursoId, altura: 180 });
    const f = document.getElementById('form-disc');
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const titulo = f.elements.titulo.value.trim(), texto = ed.valor();
      if (!titulo || !texto) { document.getElementById('erro-disc').textContent = 'Preencha o assunto e a mensagem.'; return; }
      const { data: d, error: e1 } = await sb.from('forum_discussoes').insert({ atividade_id: a.id, autor_id: estado.usuario.id, titulo }).select('id').single();
      if (e1) { document.getElementById('erro-disc').textContent = e1.message; return; }
      await sb.from('forum_mensagens').insert({ discussao_id: d.id, autor_id: estado.usuario.id, texto });
      if (a.conclusao === 'manual' || a.conclusao === 'visualizar') sb.from('conclusoes').upsert({ atividade_id: a.id, usuario_id: estado.usuario.id }, { onConflict: 'atividade_id,usuario_id', ignoreDuplicates: true }).then(() => {});
      fecharJanela(); avisar('Discussão publicada'); location.hash = `#/sala/${cursoId}/${a.id}/discussao/${d.id}`;
    };
  };
}

export async function telaDiscussao(cursoId, atividadeId, discussaoId) {
  const [{ data: a }, { data: d }, { data: msgs, error }, editor] = await Promise.all([
    sb.from('atividades').select('id,tipo,titulo,conclusao,topicos(titulo),cursos(nome)').eq('id', atividadeId).single(),
    sb.from('forum_discussoes').select('*').eq('id', discussaoId).single(),
    sb.rpc('forum_mensagens_lista', { p_discussao: discussaoId }),
    podeEditar(cursoId)
  ]);
  if (error || !d) { app().innerHTML = `<div class="pagina"><div class="vazio">Discussão não encontrada.</div></div>`; return; }
  const porId = Object.fromEntries(msgs.map((m) => [m.id, m]));
  const uid = estado.usuario.id;
  app().innerHTML = `<div class="pagina"><div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <a href="#/sala/${cursoId}">${esc(a.cursos?.nome)}</a> / <a href="#/sala/${cursoId}/${atividadeId}">${esc(a.titulo)}</a> / <span>${esc(d.titulo)}</span></div>
    <div class="cabecalho-sala"><h1 style="margin:0">${d.fixada ? '<span class="selo">Fixada</span> ' : ''}${esc(d.titulo)}</h1>${editor ? `<button class="botao secundario mini-b" id="fixar">${d.fixada ? 'Desafixar' : 'Fixar no topo'}</button>` : ''}</div>
    ${msgs.map((m, i) => `<article class="mensagem ${m.resposta_a ? 'resposta' : ''}" id="m-${m.id}"><header><span class="avatar">${esc(iniciais(m.autor_nome))}</span><div><b>${esc(m.autor_nome)}</b>${m.autor_professor ? ' <span class="selo selo-agendada">Professor</span>' : ''}<div class="nota">${dataHora(m.criado_em)}</div></div></header>
      ${m.resposta_a && porId[m.resposta_a] && i > 0 ? `<div class="citacao">Em resposta a ${esc(porId[m.resposta_a].autor_nome)}</div>` : ''}
      <div class="conteudo-rico">${htmlSeguro(m.texto)}</div>
      <div class="acoes"><button class="botao secundario mini-b" data-responder="${m.id}">Responder</button>${m.autor_id === uid || editor ? `<button class="botao secundario mini-b" data-apagar="${m.id}" data-primeira="${i === 0}">Excluir</button>` : ''}</div></article>`).join('')}
    <section class="cartao" id="caixa-resposta"><h2 id="titulo-resposta">Responder</h2><div id="ed-resposta"></div><input type="hidden" id="resposta-a" value="${msgs[0]?.id || ''}">
      <div class="acoes" style="margin-top:10px"><button class="botao" id="publicar">Publicar resposta</button></div></section>
    <a class="botao secundario" href="#/sala/${cursoId}/${atividadeId}">Voltar ao fórum</a></div>`;
  const ed = criarEditor(document.getElementById('ed-resposta'), '', { cursoId, altura: 140 });
  app().onclick = async (e) => {
    const r = e.target.closest('[data-responder]');
    if (r) { document.getElementById('resposta-a').value = r.dataset.responder; document.getElementById('titulo-resposta').textContent = `Responder a ${porId[r.dataset.responder].autor_nome}`; document.getElementById('caixa-resposta').scrollIntoView({ behavior: 'smooth' }); return; }
    if (e.target.closest('#publicar')) {
      const texto = ed.valor();
      if (!texto) { avisar('Escreva sua resposta.'); return; }
      const { error: er } = await sb.from('forum_mensagens').insert({ discussao_id: discussaoId, autor_id: uid, texto, resposta_a: document.getElementById('resposta-a').value || null });
      if (er) { avisar(er.message); return; }
      if (a.conclusao === 'manual' || a.conclusao === 'visualizar') sb.from('conclusoes').upsert({ atividade_id: atividadeId, usuario_id: uid }, { onConflict: 'atividade_id,usuario_id', ignoreDuplicates: true }).then(() => {});
      avisar('Resposta publicada'); telaDiscussao(cursoId, atividadeId, discussaoId); return;
    }
    if (e.target.closest('#fixar')) { await sb.from('forum_discussoes').update({ fixada: !d.fixada }).eq('id', discussaoId); telaDiscussao(cursoId, atividadeId, discussaoId); return; }
    const ap = e.target.closest('[data-apagar]');
    if (ap) {
      const primeira = ap.dataset.primeira === 'true';
      abrirJanela('Excluir', `<p style="margin-top:0">${primeira ? 'Esta é a mensagem que abriu a discussão. A discussão inteira, com todas as respostas, será excluída.' : 'A mensagem será excluída.'}</p><div class="acoes"><button class="botao perigo" data-sim="1">Excluir</button><button class="botao secundario" data-fechar="1">Cancelar</button></div>`);
      janela().onclick = async (ev) => {
        if (!ev.target.closest('[data-sim]')) return;
        fecharJanela();
        const { error: er } = primeira ? await sb.from('forum_discussoes').delete().eq('id', discussaoId) : await sb.from('forum_mensagens').delete().eq('id', ap.dataset.apagar);
        if (er) { avisar(er.message); return; }
        avisar('Excluído');
        if (primeira) location.hash = `#/sala/${cursoId}/${atividadeId}`; else telaDiscussao(cursoId, atividadeId, discussaoId);
      };
    }
  };
}

// ================================================================ NOTAS
export async function telaNotas(cursoId) {
  const editor = await podeEditar(cursoId);
  const [{ data: curso }, { data: itens }] = await Promise.all([
    sb.from('cursos').select('id,nome').eq('id', cursoId).single(),
    sb.from('atividades').select('id,titulo,tipo,nota_maxima,peso,ordem,topicos(ordem)').eq('curso_id', cursoId).in('tipo', ['questionario', 'tarefa'])
  ]);
  const lista = (itens || []).sort((x, y) => (x.topicos?.ordem - y.topicos?.ordem) || (x.ordem - y.ordem));
  const ids = lista.map((x) => x.id);
  const topo = `<div class="pagina"><div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <a href="#/sala/${cursoId}">${esc(curso?.nome)}</a> / <span>Notas</span></div>
    <h1>${editor ? 'Relatório de notas' : 'Relatório do usuário'}</h1>${navCurso(cursoId, 'notas', editor)}`;
  if (!lista.length) { app().innerHTML = `${topo}<div class="vazio">Este curso ainda não tem atividades com nota.</div></div>`; return; }
  const total = (notasDoAluno) => {
    // Total = soma ponderada das porcentagens, convertida para 0–10 (atividades sem nota não entram)
    let soma = 0, pesos = 0;
    for (const it of lista) { const n = notasDoAluno[it.id]; if (n === null || n === undefined) continue; soma += (n / Number(it.nota_maxima || 10)) * Number(it.peso || 1); pesos += Number(it.peso || 1); }
    return pesos ? soma / pesos * 10 : null;
  };

  if (!editor) {
    const { data: notas } = await sb.from('notas').select('atividade_id,nota,feedback').eq('usuario_id', estado.usuario.id).in('atividade_id', ids);
    const mapa = Object.fromEntries((notas || []).map((n) => [n.atividade_id, n]));
    const valores = Object.fromEntries((notas || []).map((n) => [n.atividade_id, n.nota]));
    const pesoTotal = lista.reduce((s, it) => s + Number(it.peso || 1), 0);
    const t = total(valores);
    app().innerHTML = `${topo}<section class="cartao" style="overflow-x:auto"><table class="tabela empilhavel"><thead><tr><th>Item de nota</th><th class="num">Peso calculado</th><th class="num">Nota</th><th class="num">Intervalo</th><th class="num">Porcentagem</th><th>Feedback</th></tr></thead><tbody>
      ${lista.map((it) => { const n = mapa[it.id]; const max = Number(it.nota_maxima || 10); return `<tr><td data-l="Item"><span class="pessoa">${iconeAtividade(it.tipo, 28)}<a href="#/sala/${cursoId}/${it.id}">${esc(it.titulo)}</a></span></td>
        <td data-l="Peso" class="num">${(Number(it.peso || 1) / pesoTotal * 100).toFixed(2).replace('.', ',')}%</td><td data-l="Nota" class="num">${fmt(n?.nota)}</td><td data-l="Intervalo" class="num">0–${fmt(max)}</td>
        <td data-l="Porcentagem" class="num">${n?.nota !== null && n?.nota !== undefined ? (n.nota / max * 100).toFixed(2).replace('.', ',') + '%' : '-'}</td><td data-l="Feedback">${n?.feedback ? `<div class="conteudo-rico">${htmlSeguro(n.feedback)}</div>` : ''}</td></tr>`; }).join('')}
      <tr class="linha-total"><td><b>Total do curso</b></td><td class="num">-</td><td class="num"><b>${fmt(t)}</b></td><td class="num">0–10,00</td><td class="num">${t !== null ? (t * 10).toFixed(2).replace('.', ',') + '%' : '-'}</td><td></td></tr></tbody></table></section>
      <p class="nota">O total considera só as atividades já avaliadas, ponderadas pelo peso de cada uma.</p></div>`;
    app().onclick = null;
    return;
  }

  const [{ data: pessoas, error }, { data: notas }] = await Promise.all([
    sb.rpc('participantes', { p_curso: cursoId }),
    sb.from('notas').select('atividade_id,usuario_id,nota').in('atividade_id', ids)
  ]);
  if (error) { app().innerHTML = `${topo}<div class="vazio">${esc(error.message)}</div></div>`; return; }
  const alunos = (pessoas || []).filter((p) => p.papel === 'estudante');
  const grade = {};
  (notas || []).forEach((n) => { (grade[n.usuario_id] ||= {})[n.atividade_id] = n.nota; });
  const linhas = alunos.map((p) => ({ p, notas: grade[p.id] || {}, total: total(grade[p.id] || {}) }));
  const mediaItem = (id) => { const v = linhas.map((l) => l.notas[id]).filter((x) => x !== null && x !== undefined); return v.length ? v.reduce((s, x) => s + Number(x), 0) / v.length : null; };
  const totais = linhas.map((l) => l.total).filter((x) => x !== null);
  app().innerHTML = `${topo}
    <div class="acoes" style="margin-bottom:12px"><button class="botao secundario" id="exportar">Exportar planilha (CSV)</button><span class="nota">${alunos.length} estudante(s) · ${lista.length} item(ns) de nota</span></div>
    <section class="cartao grade-notas"><div style="overflow-x:auto"><table class="tabela"><thead><tr><th class="fixa">Estudante</th>${lista.map((it) => `<th class="num"><a href="#/sala/${cursoId}/${it.id}${it.tipo === 'tarefa' ? '/avaliar' : ''}" title="${esc(it.titulo)}">${esc(it.titulo.length > 22 ? it.titulo.slice(0, 21) + '…' : it.titulo)}</a></th>`).join('')}<th class="num">Total</th></tr></thead><tbody>
      ${linhas.length ? linhas.map((l) => `<tr><td class="fixa"><span class="pessoa"><span class="avatar">${esc(iniciais(l.p.nome))}</span>${esc(l.p.nome)}</span></td>${lista.map((it) => `<td class="num">${fmt(l.notas[it.id])}</td>`).join('')}<td class="num"><b>${fmt(l.total)}</b></td></tr>`).join('') : `<tr><td colspan="${lista.length + 2}" class="nota">Nenhum estudante matriculado.</td></tr>`}
      <tr class="linha-total"><td class="fixa"><b>Média geral</b></td>${lista.map((it) => `<td class="num">${fmt(mediaItem(it.id))}</td>`).join('')}<td class="num"><b>${fmt(totais.length ? totais.reduce((s, x) => s + x, 0) / totais.length : null)}</b></td></tr></tbody></table></div></section></div>`;
  app().onclick = (e) => {
    if (!e.target.closest('#exportar')) return;
    const c = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const num = (v) => v === null || v === undefined ? '' : Number(v).toFixed(2).replace('.', ',');
    const csv = [['Estudante', 'E-mail', ...lista.map((it) => `${it.titulo} (0-${it.nota_maxima || 10})`), 'Total (0-10)'].map(c).join(';'),
      ...linhas.map((l) => [c(l.p.nome), c(l.p.email), ...lista.map((it) => num(l.notas[it.id])), num(l.total)].join(';'))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `notas-${(curso?.nome || 'curso').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\W+/g, '-').toLowerCase()}.csv` });
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  };
}

// ================================================================ PARTICIPANTES
export async function telaParticipantes(cursoId) {
  if (!await podeEditar(cursoId)) { app().innerHTML = '<div class="pagina"><div class="vazio">Só quem ensina pode ver os participantes.</div></div>'; return; }
  const [{ data: curso }, { data: pessoas, error }, { data: prog }] = await Promise.all([
    sb.from('cursos').select('nome').eq('id', cursoId).single(),
    sb.rpc('participantes', { p_curso: cursoId }),
    sb.from('progresso_curso').select('usuario_id,percentual').eq('curso_id', cursoId)
  ]);
  if (error) { app().innerHTML = `<div class="pagina"><div class="vazio">${esc(error.message)}</div></div>`; return; }
  const pct = Object.fromEntries((prog || []).map((p) => [p.usuario_id, p.percentual || 0]));
  const dias = (d) => d ? Math.floor((Date.now() - new Date(d)) / 864e5) : null;
  app().innerHTML = `<div class="pagina"><div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <a href="#/sala/${cursoId}">${esc(curso?.nome)}</a> / <span>Participantes</span></div>
    <h1>Participantes</h1>${navCurso(cursoId, 'participantes', true)}
    <section class="cartao" style="overflow-x:auto"><table class="tabela empilhavel"><thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Progresso</th><th>Último acesso ao curso</th></tr></thead><tbody>
      ${pessoas.map((p) => { const d = dias(p.ultimo_acesso); return `<tr><td data-l="Nome"><span class="pessoa"><span class="avatar">${esc(iniciais(p.nome))}</span>${esc(p.nome)}</span></td><td data-l="E-mail">${esc(p.email)}</td>
        <td data-l="Papel">${p.papel === 'estudante' ? 'Estudante' : 'Professor'}</td><td data-l="Progresso">${p.papel === 'estudante' ? `<span class="pessoa"><span class="barra" style="width:90px;margin:0"><i style="width:${pct[p.id] || 0}%"></i></span>${pct[p.id] || 0}%</span>` : '-'}</td>
        <td data-l="Último acesso">${p.papel !== 'estudante' ? '-' : d === null ? '<span class="selo">Nunca</span>' : d >= 7 ? `<span class="selo selo-atraso">há ${d} dias</span>` : d === 0 ? 'hoje' : `há ${d} dia(s)`}</td></tr>`; }).join('')}</tbody></table></section>
    <p class="nota">Estudantes sem acesso há 7 dias ou mais aparecem em destaque.</p></div>`;
  app().onclick = null;
}
