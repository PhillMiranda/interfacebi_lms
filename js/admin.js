// Administração do site: visão geral, identidade, vitrine, categorias, usuários, perfis de acesso e pagamentos.
import { sb, estado } from './supabase.js';
import { esc, icone, iconeAtividade, avisar, abrirJanela, fecharJanela, dataHora, iniciais, moeda } from './ui.js';

const app = () => document.getElementById('app');
const janela = () => document.getElementById('janela');
const inst = () => estado.instituicao;
const ehAdmin = () => estado.papeis.includes('admin');

const SECOES = [
  ['visao', 'Visão geral', 'escolha', false],
  ['identidade', 'Identidade', 'pagina', true],
  ['vitrine', 'Vitrine e página inicial', 'url', true],
  ['categorias', 'Categorias', 'pasta', false],
  ['usuarios', 'Usuários e matrículas', 'forum', false],
  ['perfis', 'Perfis de acesso', 'tarefa', true],
  ['pagamentos', 'Pagamentos', 'arquivo', true]
];
const PERMISSOES = [
  ['curso.editar', 'Criar e editar todos os cursos e seus conteúdos', 'Professor só edita os cursos em que está na equipe; marcando aqui, edita todos.'],
  ['curso.publicar', 'Publicar e ocultar cursos'],
  ['notas.lancar', 'Corrigir atividades e lançar notas'],
  ['relatorios.ver', 'Ver relatórios de todos os alunos'],
  ['matriculas.gerenciar', 'Gerenciar usuários e matrículas'],
  ['avisos.publicar', 'Publicar avisos nos cursos'],
  ['identidade.editar', 'Editar identidade, vitrine, banners e categorias'],
  ['pagamentos.configurar', 'Configurar pagamentos']
];
const PAPEIS = [['admin', 'Administrador'], ['coordenador', 'Coordenador'], ['professor', 'Professor'], ['aluno', 'Estudante'], ['responsavel', 'Responsável']];
const nomePapel = Object.fromEntries(PAPEIS);
const nomeArq = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').toLowerCase();

async function enviarImagemInst(arquivo, pasta) {
  if (arquivo.size > 10 * 1024 * 1024) { avisar('A imagem passa de 10 MB.'); return null; }
  const caminho = `inst-${inst().id}/${pasta}/${Date.now()}-${nomeArq(arquivo.name)}`;
  const { error } = await sb.storage.from('lms-publico').upload(caminho, arquivo, { contentType: arquivo.type, cacheControl: '31536000' });
  if (error) { avisar('Falha no envio da imagem: ' + error.message); return null; }
  return sb.storage.from('lms-publico').getPublicUrl(caminho).data.publicUrl;
}
async function salvar(promessa, msg) {
  const { error } = await promessa;
  if (error) { avisar('Não foi possível salvar: ' + error.message); return false; }
  if (msg) avisar(msg);
  return true;
}
async function recarregarInstituicao() {
  const { data } = await sb.from('instituicoes').select('*').eq('id', inst().id).single();
  if (data) {
    estado.instituicao = data;
    document.documentElement.style.setProperty('--primaria', data.cor_primaria);
    document.title = data.nome;
  }
}
function confirmar(titulo, msg, rotulo = 'Excluir') {
  return new Promise((ok) => {
    abrirJanela(titulo, `<p style="margin-top:0">${msg}</p><div class="acoes"><button class="botao perigo" data-sim="1">${esc(rotulo)}</button><button class="botao secundario" data-nao="1">Cancelar</button></div>`);
    janela().onclick = (e) => { if (e.target.closest('[data-sim]')) { fecharJanela(); ok(true); } else if (e.target.closest('[data-nao],[data-fechar]')) { fecharJanela(); ok(false); } };
  });
}

// ---------------------------------------------------------------- Moldura do painel
export async function telaAdmin(secao = 'visao') {
  const pode = estado.papeis.some((p) => ['admin', 'coordenador'].includes(p));
  if (!pode) { app().innerHTML = '<div class="pagina"><div class="vazio">A administração do site é só para administradores e coordenadores.</div></div>'; return; }
  const visiveis = SECOES.filter(([, , , soAdmin]) => !soAdmin || ehAdmin());
  if (!visiveis.some(([k]) => k === secao)) secao = 'visao';
  const titulo = SECOES.find(([k]) => k === secao)[1];
  app().innerHTML = `<div class="pagina admin"><div class="trilha-nav"><a href="#/admin">Administração do site</a>${secao !== 'visao' ? ` / <span>${titulo}</span>` : ''}</div>
    <div class="admin-grade"><nav class="admin-menu" aria-label="Administração">${visiveis.map(([k, l, ic]) => `<a href="#/admin/${k}" ${k === secao ? 'aria-current="page"' : ''}>${icone(ic, 18)}<span>${l}</span></a>`).join('')}</nav>
    <div class="admin-conteudo" id="admin-conteudo"><div class="carregando">Carregando…</div></div></div></div>`;
  app().onclick = null;
  const alvo = document.getElementById('admin-conteudo');
  const telas = { visao, identidade, vitrine, categorias, usuarios, perfis, pagamentos };
  try { await telas[secao](alvo); } catch (e) { console.error(e); alvo.innerHTML = `<div class="vazio">Não foi possível carregar.<br><small>${esc(e.message)}</small></div>`; }
}

// ---------------------------------------------------------------- Visão geral
async function visao(alvo) {
  const { data: r, error } = await sb.rpc('admin_resumo', { p_inst: inst().id });
  if (error) throw error;
  const cartoes = [['Estudantes ativos', r.estudantes], ['Ativos nos últimos 7 dias', r.ativos_7d], ['Sem acessar há 7+ dias', r.em_risco, r.em_risco ? 'alerta' : ''],
    ['Matrículas em 30 dias', r.matriculas_30d], ['Cursos publicados', `${r.publicados} de ${r.cursos}`], ['Equipe (admin, coord., prof.)', r.equipe], ['Vendas em 30 dias', moeda(r.vendas_30d)]];
  alvo.innerHTML = `<h1>Visão geral</h1><div class="kpis">${cartoes.map(([l, v, c]) => `<div class="kpi ${c || ''}"><small>${l}</small><b>${esc(v)}</b></div>`).join('')}</div>
    <section class="cartao"><div class="cabecalho-sala" style="margin-bottom:10px"><h2 style="margin:0">Cursos</h2><a class="botao secundario mini-b" href="#/meus-cursos">Abrir lista de cursos</a></div>
    ${r.por_curso.length ? `<div style="overflow-x:auto"><table class="tabela empilhavel"><thead><tr><th>Curso</th><th>Situação</th><th class="num">Alunos</th><th>Progresso médio</th><th></th></tr></thead><tbody>
      ${r.por_curso.map((c) => `<tr><td data-l="Curso">${esc(c.nome)}</td><td data-l="Situação">${c.visivel ? '<span class="selo selo-aberta">Publicado</span>' : '<span class="selo">Oculto</span>'}</td><td data-l="Alunos" class="num">${c.alunos}</td>
        <td data-l="Progresso"><span class="pessoa"><span class="barra" style="width:90px;margin:0"><i style="width:${c.progresso || 0}%"></i></span>${c.progresso ?? 0}%</span></td>
        <td><span class="acoes"><a class="botao secundario mini-b" href="#/sala/${c.id}">Sala</a><a class="botao secundario mini-b" href="#/sala/${c.id}/participantes">Participantes</a></span></td></tr>`).join('')}</tbody></table></div>` : '<div class="vazio">Nenhum curso ainda.</div>'}</section>`;
}

// ---------------------------------------------------------------- Identidade
async function identidade(alvo) {
  const i = inst();
  alvo.innerHTML = `<h1>Identidade</h1><form id="form-id" class="cartao">
    <div class="previa-marca" id="previa" style="--primaria:${esc(i.cor_primaria)}"><span class="logo">${i.logo_path ? `<img src="${esc(i.logo_path)}" alt="">` : esc(i.sigla || i.nome[0])}</span><b>${esc(i.nome)}</b></div>
    <div class="duas"><label class="campo">Nome da instituição<input name="nome" required value="${esc(i.nome)}"></label>
    <label class="campo">Sigla <small class="nota">aparece quando não há logo</small><input name="sigla" maxlength="3" value="${esc(i.sigla || '')}"></label></div>
    <div class="duas"><label class="campo">Tipo<select name="tipo">${[['escola', 'Escola'], ['cursinho', 'Cursinho / curso livre'], ['empresa', 'Empresa (educação corporativa)'], ['universidade', 'Universidade']].map(([v, l]) => `<option value="${v}" ${i.tipo === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="campo">Cor principal<input name="cor" type="color" value="${esc(i.cor_primaria)}"></label></div>
    <div class="duas"><label class="campo">Logo <small class="nota">PNG ou SVG, fundo transparente</small><input name="logo" type="file" accept="image/*"></label>
    <label class="campo">Imagem de fundo do login <small class="nota">ideal 1920 × 1080</small><input name="fundo" type="file" accept="image/*"></label></div>
    <div class="duas">${i.logo_path ? '<label class="caixa"><input type="checkbox" name="sem_logo"> Remover logo</label>' : '<span></span>'}${i.fundo_login_path ? '<label class="caixa"><input type="checkbox" name="sem_fundo"> Remover fundo do login</label>' : ''}</div>
    <label class="campo">Domínio próprio <small class="nota">ex.: ead.suaescola.com.br — aponte um CNAME para o endereço da plataforma</small><input name="dominio" placeholder="ead.suaescola.com.br" value="${esc(i.dominio || '')}"></label>
    <p class="erro" id="erro-id"></p><div class="acoes"><button class="botao">Salvar identidade</button></div></form>`;
  const f = document.getElementById('form-id'), previa = document.getElementById('previa');
  f.elements.cor.oninput = () => previa.style.setProperty('--primaria', f.elements.cor.value);
  f.elements.nome.oninput = () => { previa.querySelector('b').textContent = f.elements.nome.value; };
  f.elements.logo.onchange = () => { const a = f.elements.logo.files[0]; if (a) previa.querySelector('.logo').innerHTML = `<img src="${URL.createObjectURL(a)}" alt="">`; };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const el = f.elements;
    const dominio = el.dominio.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '') || null;
    if (dominio && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dominio)) { document.getElementById('erro-id').textContent = 'Domínio inválido.'; return; }
    const dados = { nome: el.nome.value.trim(), sigla: el.sigla.value.trim().toUpperCase() || null, tipo: el.tipo.value, cor_primaria: el.cor.value, dominio };
    if (el.sem_logo?.checked) dados.logo_path = null;
    if (el.sem_fundo?.checked) dados.fundo_login_path = null;
    if (el.logo.files[0]) { const u = await enviarImagemInst(el.logo.files[0], 'logo'); if (!u) return; dados.logo_path = u; }
    if (el.fundo.files[0]) { const u = await enviarImagemInst(el.fundo.files[0], 'login'); if (!u) return; dados.fundo_login_path = u; }
    if (await salvar(sb.from('instituicoes').update(dados).eq('id', inst().id), 'Identidade salva')) { await recarregarInstituicao(); window.dispatchEvent(new HashChangeEvent('hashchange')); }
  };
}

// ---------------------------------------------------------------- Vitrine e página inicial
async function vitrine(alvo) {
  const i = inst();
  const { data: banners } = await sb.from('banners').select('*').eq('instituicao_id', i.id).order('ordem');
  const b = i.blocos_vitrine || {};
  const blocos = [['banner', 'Banner principal'], ['trilhas', 'Trilhas (categorias em destaque)'], ['catalogo', 'Catálogo de cursos'], ['numeros', 'Números'], ['faq', 'Perguntas frequentes'], ['contato', 'Contato']];
  const contato = i.contato || {};
  let faq = [...(i.faq || [])];
  alvo.innerHTML = `<h1>Vitrine e página inicial</h1>
    <form id="form-vit" class="cartao"><h2>Página pública</h2>
      <label class="caixa"><input type="checkbox" name="vitrine_ativa" ${i.vitrine_ativa ? 'checked' : ''}> Ativar vitrine pública (página aberta, sem login, com os cursos)</label>
      <div class="duas"><label class="campo">Quem abre o site vê<select name="pagina_inicial"><option value="vitrine" ${i.pagina_inicial === 'vitrine' ? 'selected' : ''}>A vitrine</option><option value="login" ${i.pagina_inicial === 'login' ? 'selected' : ''}>A tela de login</option></select></label>
      <label class="caixa" style="align-self:end"><input type="checkbox" name="mostrar_precos" ${i.mostrar_precos ? 'checked' : ''}> Mostrar preços</label></div>
      <fieldset class="grupo"><legend>Blocos da vitrine</legend><div class="duas">${blocos.map(([k, l]) => `<label class="caixa"><input type="checkbox" name="b-${k}" ${b[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div></fieldset>
      <fieldset class="grupo"><legend>Contato</legend><div class="duas">
        <label class="campo">WhatsApp<input name="whatsapp" value="${esc(contato.whatsapp || '')}" placeholder="(21) 99999-0000"></label>
        <label class="campo">E-mail<input name="email" type="email" value="${esc(contato.email || '')}"></label>
        <label class="campo">Instagram<input name="instagram" value="${esc(contato.instagram || '')}" placeholder="@suaescola"></label>
        <label class="campo">Site<input name="site" type="url" value="${esc(contato.site || '')}" placeholder="https://"></label></div>
        <label class="campo">Endereço<input name="endereco" value="${esc(contato.endereco || '')}"></label></fieldset>
      <fieldset class="grupo"><legend>Perguntas frequentes</legend><div id="faq"></div><button type="button" class="botao secundario mini-b" id="nova-faq">+ Adicionar pergunta</button></fieldset>
      <div class="acoes"><button class="botao">Salvar vitrine</button><a class="botao secundario" href="#/" target="_blank">Ver a vitrine</a></div></form>
    <section class="cartao"><div class="cabecalho-sala" style="margin-bottom:10px"><h2 style="margin:0">Banners</h2><button class="botao" id="novo-banner">+ Novo banner</button></div>
      ${banners?.length ? banners.map((x, k) => `<div class="linha-banner"><div class="mini-banner" style="${x.imagem_path ? `background-image:url('${esc(x.imagem_path)}')` : ''}"></div>
        <div style="flex:1"><b>${esc(x.titulo || '(sem título)')}</b><div class="nota">${x.ativo ? (x.publico ? 'Na vitrine' : 'Na página inicial logada') : 'Desativado'}${x.link ? ' · ' + esc(x.link) : ''}</div></div>
        <span class="controles">${k > 0 ? `<button class="mini" data-mover-banner="${x.id}" data-dir="-1" aria-label="Subir">↑</button>` : ''}${k < banners.length - 1 ? `<button class="mini" data-mover-banner="${x.id}" data-dir="1" aria-label="Descer">↓</button>` : ''}
        <button class="botao secundario mini-b" data-editar-banner="${x.id}">Editar</button><button class="botao secundario mini-b" data-excluir-banner="${x.id}">Excluir</button></span></div>`).join('') : '<div class="vazio">Nenhum banner. Sem banner, a vitrine usa um texto padrão com a cor da instituição.</div>'}</section>`;

  const desenharFaq = () => {
    document.getElementById('faq').innerHTML = faq.map((q, k) => `<div class="item-faq"><input data-faq="${k}" data-campo="pergunta" placeholder="Pergunta" value="${esc(q.pergunta)}"><textarea data-faq="${k}" data-campo="resposta" rows="2" placeholder="Resposta">${esc(q.resposta)}</textarea><button type="button" class="mini" data-remover-faq="${k}" aria-label="Remover">×</button></div>`).join('') || '<p class="nota">Nenhuma pergunta.</p>';
  };
  desenharFaq();
  const f = document.getElementById('form-vit');
  f.oninput = (e) => { const t = e.target; if (t.dataset.faq !== undefined) faq[t.dataset.faq][t.dataset.campo] = t.value; };
  f.onclick = (e) => {
    if (e.target.closest('#nova-faq')) { faq.push({ pergunta: '', resposta: '' }); desenharFaq(); }
    const r = e.target.closest('[data-remover-faq]'); if (r) { faq.splice(Number(r.dataset.removerFaq), 1); desenharFaq(); }
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const el = f.elements;
    const dados = {
      vitrine_ativa: el.vitrine_ativa.checked, pagina_inicial: el.pagina_inicial.value, mostrar_precos: el.mostrar_precos.checked,
      blocos_vitrine: Object.fromEntries(blocos.map(([k]) => [k, el['b-' + k].checked])),
      contato: Object.fromEntries(['whatsapp', 'email', 'instagram', 'site', 'endereco'].map((k) => [k, el[k].value.trim()]).filter(([, v]) => v)),
      faq: faq.map((q) => ({ pergunta: q.pergunta.trim(), resposta: q.resposta.trim() })).filter((q) => q.pergunta && q.resposta)
    };
    if (await salvar(sb.from('instituicoes').update(dados).eq('id', inst().id), 'Vitrine salva')) { await recarregarInstituicao(); telaAdmin('vitrine'); }
  };
  alvo.onclick = async (e) => {
    if (e.target.closest('#novo-banner')) formBanner(null, (banners || []).length);
    const ed = e.target.closest('[data-editar-banner]'); if (ed) formBanner(banners.find((x) => x.id === ed.dataset.editarBanner));
    const ex = e.target.closest('[data-excluir-banner]');
    if (ex && await confirmar('Excluir banner', 'O banner será removido da vitrine.')) { if (await salvar(sb.from('banners').delete().eq('id', ex.dataset.excluirBanner), 'Banner excluído')) telaAdmin('vitrine'); }
    const mv = e.target.closest('[data-mover-banner]');
    if (mv) {
      const k = banners.findIndex((x) => x.id === mv.dataset.moverBanner), o = banners[k + Number(mv.dataset.dir)];
      await sb.from('banners').update({ ordem: o.ordem }).eq('id', banners[k].id);
      await sb.from('banners').update({ ordem: banners[k].ordem === o.ordem ? o.ordem + Number(mv.dataset.dir) : banners[k].ordem }).eq('id', o.id);
      telaAdmin('vitrine');
    }
  };
}

function formBanner(bn, ordem = 0) {
  const x = bn || { titulo: '', texto: '', botao_texto: '', link: '', publico: true, ativo: true };
  abrirJanela(bn ? 'Editar banner' : 'Novo banner', `<form id="form-bn"><div class="previa-banner" id="previa-bn" style="${x.imagem_path ? `background-image:linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,.05)),url('${esc(x.imagem_path)}')` : ''}"><b>${esc(x.titulo || 'Título do banner')}</b></div>
    <label class="campo">Imagem <small class="nota">ideal 1600 × 500; o texto fica sobre a imagem</small><input name="imagem" type="file" accept="image/*"></label>
    ${x.imagem_path ? '<label class="caixa"><input type="checkbox" name="sem_imagem"> Remover imagem</label>' : ''}
    <label class="campo">Título<input name="titulo" value="${esc(x.titulo || '')}"></label>
    <label class="campo">Texto<input name="texto" value="${esc(x.texto || '')}"></label>
    <div class="duas"><label class="campo">Texto do botão<input name="botao_texto" value="${esc(x.botao_texto || '')}" placeholder="Ex.: Inscreva-se"></label>
    <label class="campo">Link do botão<input name="link" value="${esc(x.link || '')}" placeholder="https:// ou #/curso/..."></label></div>
    <div class="duas"><label class="campo">Onde aparece<select name="publico"><option value="1" ${x.publico ? 'selected' : ''}>Vitrine pública</option><option value="0" ${!x.publico ? 'selected' : ''}>Página inicial de quem está logado</option></select></label>
    <label class="caixa" style="align-self:end"><input type="checkbox" name="ativo" ${x.ativo ? 'checked' : ''}> Ativo</label></div>
    <div class="acoes"><button class="botao">Salvar banner</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`, 'larga');
  const f = document.getElementById('form-bn'), pv = document.getElementById('previa-bn');
  f.elements.titulo.oninput = () => { pv.querySelector('b').textContent = f.elements.titulo.value || 'Título do banner'; };
  f.elements.imagem.onchange = () => { const a = f.elements.imagem.files[0]; if (a) pv.style.backgroundImage = `linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,.05)),url('${URL.createObjectURL(a)}')`; };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const el = f.elements;
    const dados = { titulo: el.titulo.value.trim() || null, texto: el.texto.value.trim() || null, botao_texto: el.botao_texto.value.trim() || null, link: el.link.value.trim() || null, publico: el.publico.value === '1', ativo: el.ativo.checked };
    if (el.sem_imagem?.checked) dados.imagem_path = null;
    if (el.imagem.files[0]) { const u = await enviarImagemInst(el.imagem.files[0], 'banners'); if (!u) return; dados.imagem_path = u; }
    const req = bn ? sb.from('banners').update(dados).eq('id', bn.id) : sb.from('banners').insert({ ...dados, instituicao_id: inst().id, ordem });
    if (await salvar(req, 'Banner salvo')) { fecharJanela(); telaAdmin('vitrine'); }
  };
}

// ---------------------------------------------------------------- Categorias
const ICONES_CAT = ['escolha', 'h5p', 'pagina', 'forum', 'livro', 'questionario', 'tarefa', 'video', 'wiki', 'laboratorio', 'glossario', 'pasta'];
async function categorias(alvo) {
  const [{ data: cats }, { data: cursos }] = await Promise.all([
    sb.from('categorias').select('*').eq('instituicao_id', inst().id).order('ordem'),
    sb.from('cursos').select('categoria_id').eq('instituicao_id', inst().id)
  ]);
  const qtd = (id) => (cursos || []).filter((c) => c.categoria_id === id).length;
  alvo.innerHTML = `<div class="cabecalho-sala"><h1 style="margin:0">Categorias</h1><button class="botao" id="nova-cat">+ Nova categoria</button></div>
    <p class="nota">Categorias organizam o catálogo. As marcadas como trilha aparecem em destaque na vitrine.</p>
    <section class="cartao">${cats?.length ? cats.map((c, k) => `<div class="linha-banner"><span class="icone-ativ" style="background:${esc(c.cor || 'var(--primaria)')}">${icone(c.icone || 'pasta', 22)}</span>
      <div style="flex:1"><b>${esc(c.nome)}</b> ${c.trilha ? '<span class="selo selo-agendada">Trilha</span>' : ''}<div class="nota">${qtd(c.id)} curso(s)${c.descricao ? ' · ' + esc(c.descricao) : ''}</div></div>
      <span class="controles">${k > 0 ? `<button class="mini" data-mover="${c.id}" data-dir="-1" aria-label="Subir">↑</button>` : ''}${k < cats.length - 1 ? `<button class="mini" data-mover="${c.id}" data-dir="1" aria-label="Descer">↓</button>` : ''}
      <button class="botao secundario mini-b" data-editar="${c.id}">Editar</button><button class="botao secundario mini-b" data-excluir="${c.id}">Excluir</button></span></div>`).join('') : '<div class="vazio">Nenhuma categoria.</div>'}</section>`;
  alvo.onclick = async (e) => {
    if (e.target.closest('#nova-cat')) formCategoria(null, (cats || []).length + 1);
    const ed = e.target.closest('[data-editar]'); if (ed) formCategoria(cats.find((c) => c.id === ed.dataset.editar));
    const ex = e.target.closest('[data-excluir]');
    if (ex) { const c = cats.find((x) => x.id === ex.dataset.excluir); if (await confirmar('Excluir categoria', `<b>${esc(c.nome)}</b> será excluída. ${qtd(c.id)} curso(s) ficarão sem categoria (os cursos não são apagados).`)) if (await salvar(sb.from('categorias').delete().eq('id', c.id), 'Categoria excluída')) telaAdmin('categorias'); }
    const mv = e.target.closest('[data-mover]');
    if (mv) { const k = cats.findIndex((c) => c.id === mv.dataset.mover), o = cats[k + Number(mv.dataset.dir)]; await sb.from('categorias').update({ ordem: k + 1 + Number(mv.dataset.dir) }).eq('id', cats[k].id); await sb.from('categorias').update({ ordem: k + 1 }).eq('id', o.id); telaAdmin('categorias'); }
  };
}
function formCategoria(c, ordem) {
  const x = c || { nome: '', descricao: '', cor: estado.instituicao.cor_primaria, icone: 'pasta', trilha: false };
  abrirJanela(c ? 'Editar categoria' : 'Nova categoria', `<form id="form-cat"><label class="campo">Nome<input name="nome" required value="${esc(x.nome)}"></label>
    <label class="campo">Descrição<input name="descricao" value="${esc(x.descricao || '')}"></label>
    <div class="duas"><label class="campo">Cor<input name="cor" type="color" value="${esc(x.cor || '#0f6cbf')}"></label><label class="caixa" style="align-self:end"><input type="checkbox" name="trilha" ${x.trilha ? 'checked' : ''}> Mostrar como trilha na vitrine</label></div>
    <div class="campo">Ícone<div class="icones-cat">${ICONES_CAT.map((ic) => `<label><input type="radio" name="icone" value="${ic}" ${x.icone === ic ? 'checked' : ''}><span>${icone(ic, 22)}</span></label>`).join('')}</div></div>
    <div class="acoes"><button class="botao">Salvar</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`);
  const f = document.getElementById('form-cat');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const el = f.elements;
    const dados = { nome: el.nome.value.trim(), descricao: el.descricao.value.trim() || null, cor: el.cor.value, trilha: el.trilha.checked, icone: f.querySelector('input[name=icone]:checked')?.value || 'pasta' };
    if (!dados.nome) return;
    const req = c ? sb.from('categorias').update(dados).eq('id', c.id) : sb.from('categorias').insert({ ...dados, instituicao_id: inst().id, ordem });
    if (await salvar(req, 'Categoria salva')) { fecharJanela(); telaAdmin('categorias'); }
  };
}

// ---------------------------------------------------------------- Usuários e matrículas
async function usuarios(alvo) {
  const [{ data: lista, error }, { data: cursos }] = await Promise.all([
    sb.rpc('admin_usuarios', { p_inst: inst().id }),
    sb.from('cursos').select('id,nome').eq('instituicao_id', inst().id).order('nome')
  ]);
  if (error) throw error;
  let busca = '', papel = 'todos';
  const contagem = (p) => lista.filter((u) => p === 'todos' || (p === 'sem' ? !u.papeis.length : u.papeis.includes(p))).length;
  alvo.innerHTML = `<div class="cabecalho-sala"><h1 style="margin:0">Usuários e matrículas</h1><div class="acoes"><button class="botao" id="add-usuario">+ Adicionar à instituição</button><button class="botao secundario" id="matricular">Matricular em curso</button></div></div>
    <section class="cartao"><div class="topo-seletor"><input type="search" id="busca-usu" placeholder="Buscar por nome ou e-mail" aria-label="Buscar usuário">
      <div class="filtros" style="margin:0">${[['todos', 'Todos'], ...PAPEIS].map(([k, l]) => `<button class="filtro" data-papel="${k}">${l} (${contagem(k)})</button>`).join('')}</div></div>
      <div id="tabela-usu"></div></section>
    <p class="nota">Para adicionar alguém, a pessoa precisa ter uma conta (cadastro pelo site). Contas de outros sistemas da InterfaceBI também servem.</p>`;
  const desenhar = () => {
    const filtrada = lista.filter((u) => (papel === 'todos' || u.papeis.includes(papel)) && (!busca || (u.nome + ' ' + u.email).toLowerCase().includes(busca)));
    document.querySelectorAll('[data-papel]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.papel === papel));
    document.getElementById('tabela-usu').innerHTML = filtrada.length ? `<div style="overflow-x:auto"><table class="tabela empilhavel"><thead><tr><th>Nome</th><th>E-mail</th><th>Papéis</th><th class="num">Cursos</th><th>Último acesso</th><th></th></tr></thead><tbody>
      ${filtrada.map((u) => `<tr class="${u.ativo ? '' : 'oculto'}"><td data-l="Nome"><span class="pessoa"><span class="avatar">${esc(iniciais(u.nome))}</span>${esc(u.nome)}</span></td><td data-l="E-mail">${esc(u.email)}</td>
        <td data-l="Papéis">${u.papeis.length ? u.papeis.map((p) => `<span class="selo ${p === 'admin' ? 'selo-atraso' : p === 'aluno' ? '' : 'selo-agendada'}">${nomePapel[p]}</span>`).join(' ') : '<span class="nota">Só matrícula</span>'}${u.ativo ? '' : ' <span class="selo">Desativado</span>'}</td>
        <td data-l="Cursos" class="num">${u.cursos}</td><td data-l="Último acesso">${u.ultimo_acesso ? dataHora(u.ultimo_acesso) : '-'}</td>
        <td><button class="botao secundario mini-b" data-gerenciar="${u.id}">Gerenciar</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="vazio">Ninguém encontrado.</div>';
  };
  desenhar();
  document.getElementById('busca-usu').oninput = (e) => { busca = e.target.value.trim().toLowerCase(); desenhar(); };
  alvo.onclick = (e) => {
    const p = e.target.closest('[data-papel]'); if (p) { papel = p.dataset.papel; desenhar(); return; }
    if (e.target.closest('#add-usuario')) formAdicionar();
    if (e.target.closest('#matricular')) formMatricular(cursos || []);
    const g = e.target.closest('[data-gerenciar]'); if (g) gerenciarUsuario(lista.find((u) => u.id === g.dataset.gerenciar), cursos || []);
  };
}

function formAdicionar() {
  const papeis = PAPEIS.filter(([k]) => k !== 'admin' || ehAdmin());
  abrirJanela('Adicionar à instituição', `<form id="form-add"><label class="campo">E-mail da conta<input name="email" type="email" required placeholder="pessoa@email.com"></label>
    <label class="campo">Papel<select name="papel">${papeis.map(([k, l]) => `<option value="${k}" ${k === 'professor' ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <p class="erro" id="erro-add"></p><div class="acoes"><button class="botao">Adicionar</button><button type="button" class="botao secundario" data-fechar="1">Cancelar</button></div></form>`);
  const f = document.getElementById('form-add');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.rpc('admin_adicionar_usuario', { p_inst: inst().id, p_email: f.elements.email.value.trim(), p_papel: f.elements.papel.value });
    if (error) { document.getElementById('erro-add').textContent = error.message; return; }
    fecharJanela(); avisar('Usuário adicionado'); telaAdmin('usuarios');
  };
}

function formMatricular(cursos, emailsIniciais = '') {
  abrirJanela('Matricular em curso', `<form id="form-mat"><label class="campo">Curso<select name="curso" required>${cursos.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></label>
    <label class="campo">E-mails <small class="nota">um por linha, ou separados por vírgula ou ponto e vírgula; dá para colar uma coluna da planilha</small><textarea name="emails" rows="7" required placeholder="ana@email.com&#10;bruno@email.com">${esc(emailsIniciais)}</textarea></label>
    <div id="resultado-mat"></div><div class="acoes"><button class="botao">Matricular</button><button type="button" class="botao secundario" data-fechar="1">Fechar</button></div></form>`, 'larga');
  const f = document.getElementById('form-mat');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const emails = [...new Set(f.elements.emails.value.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^\S+@\S+\.\S+$/.test(x)))];
    if (!emails.length) { avisar('Nenhum e-mail válido.'); return; }
    const { data, error } = await sb.rpc('admin_matricular', { p_curso: f.elements.curso.value, p_emails: emails });
    if (error) { avisar(error.message); return; }
    const ok = data.filter((r) => r.resultado === 'matriculado').length, sem = data.filter((r) => r.resultado !== 'matriculado');
    document.getElementById('resultado-mat').innerHTML = `<div class="cartao" style="margin-bottom:12px"><b>${ok} matriculado(s).</b>${sem.length ? `<p class="erro" style="margin:8px 0 0">Sem conta na plataforma (peça para se cadastrarem): ${sem.map((r) => esc(r.email)).join(', ')}</p>` : ''}</div>`;
    avisar(`${ok} matrícula(s) feita(s)`);
  };
}

async function gerenciarUsuario(u, cursos) {
  const { data: mats } = await sb.from('matriculas').select('id,curso_id,origem,status,inicio_em').eq('usuario_id', u.id).in('curso_id', cursos.map((c) => c.id));
  const nomeCurso = Object.fromEntries(cursos.map((c) => [c.id, c.nome]));
  const souEu = u.id === estado.usuario.id;
  abrirJanela(u.nome, `<p class="nota" style="margin-top:0">${esc(u.email)}</p><form id="form-papeis"><fieldset class="grupo"><legend>Papéis nesta instituição</legend>
    ${PAPEIS.map(([k, l]) => `<label class="caixa"><input type="checkbox" name="p-${k}" ${u.papeis.includes(k) ? 'checked' : ''} ${(k === 'admin' && !ehAdmin()) || (souEu && k === 'admin') ? 'disabled' : ''}> ${l}</label>`).join('')}
    ${souEu ? '<p class="nota" style="margin:4px 0">Você não pode remover o seu próprio papel de administrador.</p>' : ''}</fieldset>
    <label class="caixa"><input type="checkbox" name="ativo" ${u.ativo ? 'checked' : ''} ${souEu ? 'disabled' : ''}> Acesso ativo</label>
    <div class="acoes"><button class="botao">Salvar papéis</button></div></form>
    <h3 style="font-size:16px;margin:20px 0 8px">Matrículas</h3>${mats?.length ? mats.map((m) => `<div class="linha-lista"><span>${esc(nomeCurso[m.curso_id])} <span class="nota">· ${m.origem} · desde ${dataHora(m.inicio_em)}</span></span><button class="botao secundario mini-b" data-desmatricular="${m.id}">Remover</button></div>`).join('') : '<p class="nota">Nenhuma matrícula.</p>'}
    <div class="acoes" style="margin-top:12px"><button class="botao secundario" data-nova-mat="1">Matricular em um curso</button></div>`, 'larga');
  const f = document.getElementById('form-papeis');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const ativo = f.elements.ativo.checked;
    for (const [k] of PAPEIS) {
      const cb = f.elements['p-' + k];
      if (cb.disabled) continue;
      if (cb.checked && !u.papeis.includes(k)) await sb.from('membros').insert({ instituicao_id: inst().id, usuario_id: u.id, papel: k, ativo });
      if (!cb.checked && u.papeis.includes(k)) await sb.from('membros').delete().match({ instituicao_id: inst().id, usuario_id: u.id, papel: k });
    }
    if (!souEu) await sb.from('membros').update({ ativo }).match({ instituicao_id: inst().id, usuario_id: u.id });
    fecharJanela(); avisar('Usuário atualizado'); telaAdmin('usuarios');
  };
  janela().onclick = async (e) => {
    const d = e.target.closest('[data-desmatricular]');
    if (d) { if (await salvar(sb.from('matriculas').delete().eq('id', d.dataset.desmatricular), 'Matrícula removida')) { u.cursos--; gerenciarUsuario(u, cursos); } }
    if (e.target.closest('[data-nova-mat]')) formMatricular(cursos, u.email);
  };
}

// ---------------------------------------------------------------- Perfis de acesso
async function perfis(alvo) {
  const { data: perms } = await sb.from('permissoes').select('*').eq('instituicao_id', inst().id);
  const tem = (papel, chave) => (perms || []).some((p) => p.papel === papel && p.permissao === chave && p.permitido);
  const cols = [['coordenador', 'Coordenador'], ['professor', 'Professor'], ['responsavel', 'Responsável']];
  alvo.innerHTML = `<h1>Perfis de acesso</h1><p class="nota">O administrador sempre tem acesso total. Estudantes só acessam os cursos em que estão matriculados.</p>
    <section class="cartao" style="overflow-x:auto"><table class="tabela matriz"><thead><tr><th>Permissão</th><th>Administrador</th>${cols.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>
      ${PERMISSOES.map(([k, l, dica]) => `<tr><td>${l}${dica ? `<div class="nota">${dica}</div>` : ''}</td><td><input type="checkbox" checked disabled aria-label="Administrador: ${esc(l)}"></td>
        ${cols.map(([p, pl]) => `<td><input type="checkbox" data-perm="${k}" data-papel="${p}" ${tem(p, k) ? 'checked' : ''} aria-label="${pl}: ${esc(l)}"></td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
  alvo.onchange = async (e) => {
    const c = e.target.closest('[data-perm]');
    if (!c) return;
    c.disabled = true;
    await salvar(sb.from('permissoes').upsert({ instituicao_id: inst().id, papel: c.dataset.papel, permissao: c.dataset.perm, permitido: c.checked }, { onConflict: 'instituicao_id,papel,permissao' }), 'Permissão atualizada');
    c.disabled = false;
  };
}

// ---------------------------------------------------------------- Pagamentos
async function pagamentos(alvo) {
  const { data: st, error } = await sb.rpc('status_pagamento', { p_inst: inst().id });
  if (error) throw error;
  const mp = (st || []).find((x) => x.provedor === 'mercadopago') || {};
  const provedores = [['mercadopago', 'Mercado Pago', 'Pix, cartão em até 12x e boleto', '#009ee3', true], ['stripe', 'Stripe', 'Cartão internacional', '#635bff', false], ['asaas', 'Asaas', 'Pix, boleto e assinaturas', '#1a3d8f', false], ['pagseguro', 'PagSeguro', 'Pix, cartão e boleto', '#1bb99a', false]];
  const webhook = `${location.origin}/api/pagamentos/webhook`;
  alvo.innerHTML = `<h1>Pagamentos</h1><p class="nota">Configure as chaves do provedor para vender cursos na vitrine. O Access Token fica criptografado no servidor e nunca vai para o navegador.</p>
    <div class="grade g2"><div>${provedores.map(([k, n, d, cor, ok]) => `<div class="provedor ${ok ? '' : 'oculto'}"><span class="icone-ativ" style="background:${cor};font-weight:800;font-size:13px">${n.slice(0, 2).toUpperCase()}</span><div style="flex:1"><b>${n}</b><div class="nota">${d}</div></div>
      <span class="selo ${k === 'mercadopago' && mp.token_final ? 'selo-aberta' : ''}">${!ok ? 'Em breve' : mp.token_final ? 'Chaves salvas' : 'Não configurado'}</span></div>`).join('')}</div>
    <form id="form-mp" class="cartao" style="margin:0"><h2>Mercado Pago</h2>
      <p class="nota" style="margin-top:0">No painel do Mercado Pago: Suas integrações › sua aplicação › Credenciais. Use as de teste para experimentar.</p>
      <label class="campo">Public Key<input name="pk" autocomplete="off" placeholder="APP_USR-... ou TEST-..." value="${esc(mp.public_key || '')}"></label>
      <label class="campo">Access Token ${mp.token_final ? `<small class="nota">salvo · termina em ${esc(mp.token_final)} · deixe em branco para manter</small>` : ''}<input name="tk" type="password" autocomplete="new-password" placeholder="${mp.token_final ? '••••••••' + esc(mp.token_final) : 'APP_USR-... ou TEST-...'}"></label>
      <label class="caixa"><input type="checkbox" name="sandbox" ${mp.sandbox !== false ? 'checked' : ''}> Modo de teste (sandbox)</label>
      <p class="erro" id="erro-mp"></p><div class="acoes"><button class="botao">Salvar chaves</button></div>
      <div class="campo" style="margin-top:14px">URL de notificação (webhook) <small class="nota">cadastre no Mercado Pago; passa a funcionar na etapa de pagamentos</small>
        <div class="acoes"><input readonly value="${esc(webhook)}" style="flex:1;border:1.5px solid var(--linha);border-radius:10px;padding:10px;background:var(--leve);font-size:14px"><button type="button" class="botao secundario mini-b" id="copiar-wh">Copiar</button></div></div>
      <p class="nota">Situação: ${mp.ativo ? 'conexão verificada' : mp.token_final ? 'chaves salvas; a verificação da conexão chega com a etapa de pagamentos' : 'aguardando chaves'}.</p></form></div>`;
  const f = document.getElementById('form-mp');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const pk = f.elements.pk.value.trim(), tk = f.elements.tk.value.trim(), erro = document.getElementById('erro-mp');
    if (pk && !/^(APP_USR|TEST)-/.test(pk)) { erro.textContent = 'A Public Key começa com APP_USR- ou TEST-.'; return; }
    if (tk && (!/^(APP_USR|TEST)-/.test(tk) || tk.length < 20)) { erro.textContent = 'O Access Token começa com APP_USR- ou TEST- e é bem longo.'; return; }
    if (!pk) { erro.textContent = 'Informe a Public Key.'; return; }
    if (!tk && !mp.token_final) { erro.textContent = 'Informe o Access Token.'; return; }
    if (f.elements.sandbox.checked === false && (pk.startsWith('TEST-') || tk.startsWith('TEST-'))) { erro.textContent = 'Chaves TEST- só funcionam no modo de teste.'; return; }
    const { error: er } = await sb.rpc('salvar_credenciais_pagamento', { p_inst: inst().id, p_provedor: 'mercadopago', p_public_key: pk, p_access_token: tk || null, p_sandbox: f.elements.sandbox.checked });
    if (er) { erro.textContent = er.message; return; }
    avisar('Chaves salvas com segurança'); telaAdmin('pagamentos');
  };
  document.getElementById('copiar-wh').onclick = async () => { try { await navigator.clipboard.writeText(webhook); avisar('URL copiada'); } catch (x) { avisar(webhook); } };
}
