// Telas do LMS. Cada tela recebe os parâmetros da rota e escreve em #app.
import { sb, estado, carregarSessao, gestor } from './supabase.js';
import { telaTarefa, telaForum, navCurso } from './atividades.js';
import { emEdicao, definirEdicao, podeEditar, salaEdicao, barraEdicao, novoCurso } from './edicao.js';
import { esc, icone, iconeAtividade, TIPOS, avisar, abrirJanela, fecharJanela, moeda, data, dataHora, estrelas, incorporarVideo, incorporarH5P, htmlSeguro, ehArquivoVideo, playerVideo } from './ui.js';

const app = () => document.getElementById('app');
const ir = (rota) => { location.hash = rota; };
const mediaEstrelas = (lista) => lista?.length ? lista.reduce((s, a) => s + a.estrelas, 0) / lista.length : 0;
const precisaLogin = (volta) => {
  if (estado.sessao) return false;
  try { sessionStorage.setItem('lms-voltar', volta); } catch (e) {}
  ir('#/entrar');
  return true;
};
function erroTela(e) {
  console.error(e);
  app().innerHTML = `<div class="pagina"><div class="vazio">Não foi possível carregar esta página.<br><small>${esc(e.message || e)}</small></div></div>`;
}

// ------------------------------------------------------------------ Vitrine
let filtroCategoria = null;
export async function telaVitrine() {
  const inst = estado.instituicao;
  const b = inst.blocos_vitrine || {};
  const [{ data: cursos, error }, { data: categorias }, { data: banners }] = await Promise.all([
    sb.from('cursos').select('id,nome,resumo,preco,carga_horaria,banner_path,categoria_id,destaque,avaliacoes_curso(estrelas)')
      .eq('instituicao_id', inst.id).eq('na_vitrine', true).eq('visivel', true).order('destaque', { ascending: false }).order('nome'),
    sb.from('categorias').select('*').eq('instituicao_id', inst.id).order('ordem'),
    sb.from('banners').select('*').eq('instituicao_id', inst.id).eq('publico', true).eq('ativo', true).order('ordem')
  ]);
  if (error) return erroTela(error);
  const cat = Object.fromEntries((categorias || []).map((c) => [c.id, c]));
  const lista = cursos.filter((c) => !filtroCategoria || c.categoria_id === filtroCategoria);
  const lista_b = banners?.length ? banners : [null];
  const faq = inst.faq || [];
  const contato = inst.contato || {};

  app().innerHTML = `<div class="pagina">
    ${b.banner ? `<section class="carrossel" aria-roledescription="carrossel">${lista_b.map((banner, k) => `<div class="destaque slide" ${k ? 'hidden' : ''} style="${banner?.imagem_path ? `background-image:linear-gradient(90deg,rgba(0,0,0,.62),rgba(0,0,0,.08)),url('${esc(banner.imagem_path)}')` : ''}"><div><h2>${esc(banner?.titulo || 'Aprenda no seu ritmo')}</h2>${banner?.texto || !banner ? `<p>${esc(banner?.texto || 'Cursos online com certificado.')}</p>` : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap">${banner && !banner.botao_texto ? '' : `<a class="botao" href="${esc(banner?.link || '#catalogo')}" data-rolar="${banner?.link ? '' : 'catalogo'}">${esc(banner?.botao_texto || 'Ver cursos')}</a>`}
      ${estado.sessao ? '' : '<a class="botao" style="background:rgba(255,255,255,.18);color:#fff" href="#/entrar">Já sou aluno</a>'}</div></div></div>`).join('')}
      ${lista_b.length > 1 ? `<div class="pontos">${lista_b.map((_, k) => `<button data-slide="${k}" aria-label="Banner ${k + 1}" ${k ? '' : 'aria-current="true"'}></button>`).join('')}</div>` : ''}</section>` : ''}
    ${b.trilhas && categorias?.some((c) => c.trilha) ? `<h2>Trilhas de aprendizagem</h2><div class="grade g3" style="margin-bottom:20px">${categorias.filter((c) => c.trilha).map((c) =>
      `<button class="trilha" style="background:linear-gradient(150deg,${esc(c.cor || 'var(--primaria)')},color-mix(in srgb,${esc(c.cor || 'var(--primaria)')} 50%,#000))" data-categoria="${c.id}">${esc(c.nome)}</button>`).join('')}</div>` : ''}
    ${b.catalogo ? `<section class="cartao" id="catalogo"><h2>Cursos disponíveis</h2>
      <div class="filtros"><button class="filtro" data-categoria="" aria-pressed="${!filtroCategoria}">Todos</button>${(categorias || []).map((c) =>
        `<button class="filtro" data-categoria="${c.id}" aria-pressed="${filtroCategoria === c.id}">${esc(c.nome)}</button>`).join('')}</div>
      ${lista.length ? `<div class="grade g3">${lista.map((c) => cardCurso(c, cat[c.categoria_id], inst.mostrar_precos)).join('')}</div>` : '<div class="vazio">Nenhum curso nesta categoria ainda.</div>'}</section>` : ''}
    ${b.numeros ? `<section class="cartao"><h2>Nossos números</h2><div class="numeros"><div><b>${cursos.length}</b>cursos disponíveis</div><div><b>${categorias?.length || 0}</b>áreas de estudo</div><div><b>${mediaGeral(cursos)}</b>avaliação média</div></div></section>` : ''}
    ${b.faq && faq.length ? `<section class="cartao"><h2>Perguntas frequentes</h2>${faq.map((f) => `<details><summary>${esc(f.pergunta)}</summary><p style="margin:8px 0 0">${esc(f.resposta)}</p></details>`).join('')}</section>` : ''}
    ${b.contato && Object.keys(contato).length ? `<section class="cartao"><h2>Fale com a gente</h2><div class="contatos">
      ${contato.whatsapp ? `<a href="https://wa.me/55${esc(contato.whatsapp.replace(/\D/g, '').replace(/^55/, ''))}" target="_blank" rel="noopener">WhatsApp: ${esc(contato.whatsapp)}</a>` : ''}
      ${contato.email ? `<a href="mailto:${esc(contato.email)}">${esc(contato.email)}</a>` : ''}
      ${contato.instagram ? `<a href="https://instagram.com/${esc(contato.instagram.replace(/^@/, ''))}" target="_blank" rel="noopener">Instagram: ${esc(contato.instagram)}</a>` : ''}
      ${contato.site ? `<a href="${esc(contato.site)}" target="_blank" rel="noopener">${esc(contato.site.replace(/^https?:\/\//, ''))}</a>` : ''}
      ${contato.endereco ? `<span>${esc(contato.endereco)}</span>` : ''}</div></section>` : ''}
    <footer class="rodape"><span>© ${new Date().getFullYear()} ${esc(inst.nome)}</span><span>Plataforma LMS InterfaceBI</span></footer></div>`;

  // carrossel: troca a cada 6 s
  const slides = [...document.querySelectorAll('.carrossel .slide')];
  let atualSlide = 0;
  const irSlide = (k) => { slides.forEach((s, i) => { s.hidden = i !== k; }); document.querySelectorAll('.carrossel [data-slide]').forEach((d, i) => d.setAttribute('aria-current', i === k)); atualSlide = k; };
  clearInterval(window.__carrossel);
  if (slides.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) window.__carrossel = setInterval(() => { if (!document.body.contains(slides[0])) { clearInterval(window.__carrossel); return; } irSlide((atualSlide + 1) % slides.length); }, 6000);
  app().onclick = (e) => {
    const sl = e.target.closest('[data-slide]');
    if (sl) { irSlide(Number(sl.dataset.slide)); clearInterval(window.__carrossel); return; }
    const t = e.target.closest('[data-categoria],[data-rolar]');
    if (!t) return;
    if (t.dataset.rolar) { e.preventDefault(); document.getElementById(t.dataset.rolar)?.scrollIntoView({ behavior: 'smooth' }); return; }
    filtroCategoria = t.dataset.categoria || null;
    telaVitrine().then(() => document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' }));
  };
}
function mediaGeral(cursos) {
  const todas = cursos.flatMap((c) => c.avaliacoes_curso || []);
  return todas.length ? mediaEstrelas(todas).toFixed(1).replace('.', ',') : '—';
}
function cardCurso(c, categoria, mostrarPreco) {
  const nota = mediaEstrelas(c.avaliacoes_curso);
  return `<a class="card-curso" href="#/curso/${c.id}"><div class="capa"${c.banner_path ? ` style="background-image:url('${esc(c.banner_path)}')"` : ''}><small>${esc(categoria?.nome || 'Curso')}</small><b>${esc(c.nome)}</b></div>
    <div class="corpo"><strong>${esc(c.nome)}</strong>${c.carga_horaria ? `<span>Carga horária: ${c.carga_horaria} hora(s)</span>` : ''}
    ${nota ? `<span>${estrelas(nota)} <b>${nota.toFixed(1)}</b> (${c.avaliacoes_curso.length})</span>` : '<span class="nota">Sem avaliações ainda</span>'}
    ${mostrarPreco ? `<span>Valor: <b>${Number(c.preco) ? moeda(c.preco) : 'Gratuito'}</b></span>` : ''}</div></a>`;
}

// ------------------------------------------------------------------ Curso (página pública de venda)
export async function telaCursoPublico(id) {
  const inst = estado.instituicao;
  const { data: c, error } = await sb.from('cursos')
    .select('*,categorias(nome),topicos(titulo,ordem),avaliacoes_curso(estrelas,comentario,usuario_id),formas_ingresso(metodo,ativo),curso_equipe(funcao,usuarios(nome))')
    .eq('id', id).maybeSingle();
  if (error) return erroTela(error);
  if (!c) { app().innerHTML = '<div class="pagina"><div class="vazio">Curso não encontrado.</div></div>'; return; }
  let matriculado = false;
  if (estado.sessao) {
    const { data: m } = await sb.from('matriculas').select('id').eq('curso_id', id).eq('usuario_id', estado.usuario.id).maybeSingle();
    matriculado = !!m;
  }
  const ingresso = (c.formas_ingresso || []).filter((f) => f.ativo).map((f) => f.metodo);
  const gratis = !Number(c.preco);
  const nota = mediaEstrelas(c.avaliacoes_curso);
  const topicos = (c.topicos || []).sort((a, b) => a.ordem - b.ordem);
  const professores = (c.curso_equipe || []).filter((e) => e.funcao === 'professor');
  let acao;
  if (matriculado) acao = `<a class="botao largo" href="#/sala/${c.id}">Acessar curso</a>`;
  else if (gratis && ingresso.includes('autoinscricao')) acao = `<button class="botao largo" id="inscrever">Inscrever-me grátis</button>`;
  else if (!gratis && ingresso.includes('compra')) acao = `<button class="botao largo" id="comprar">Comprar agora</button>`;
  else acao = `<p class="nota">Inscrições feitas pela instituição.</p>`;

  app().innerHTML = `<div class="pagina"><div class="trilha-nav"><a href="#/">Cursos</a> / <span>${esc(c.nome)}</span></div>
  <div class="curso-pagina"><div>
    <div class="faixa-curso"${c.banner_path ? ` style="background-image:linear-gradient(90deg,rgba(0,0,0,.6),rgba(0,0,0,.1)),url('${esc(c.banner_path)}')"` : ''}><small>${esc(c.categorias?.nome || '')}</small><h1>${esc(c.nome)}</h1>
      <span>${nota ? `${estrelas(nota)} ${nota.toFixed(1)} (${c.avaliacoes_curso.length}) · ` : ''}${c.carga_horaria ? c.carga_horaria + ' horas' : ''}</span></div>
    ${c.descricao || c.resumo ? `<section class="cartao"><h2>Sobre o curso</h2><div class="conteudo-rico">${htmlSeguro(c.descricao || c.resumo)}</div></section>` : ''}
    ${c.aprendizados?.length ? `<section class="cartao"><h2>O que você vai aprender</h2><ul class="aprender">${c.aprendizados.map((a) => `<li>${icone('check', 18)}${esc(a)}</li>`).join('')}</ul></section>` : ''}
    ${topicos.length ? `<section class="cartao"><h2>Conteúdo do curso</h2>${topicos.map((t) => `<div class="linha-lista"><span>${esc(t.titulo)}</span></div>`).join('')}</section>` : ''}
    ${professores.length ? `<section class="cartao"><h2>${professores.length > 1 ? 'Professores' : 'Professor'}</h2>${professores.map((p) => `<p style="margin:0">${esc(p.usuarios?.nome)}</p>`).join('')}</section>` : ''}
    ${(c.avaliacoes_curso || []).some((a) => a.comentario) ? `<section class="cartao"><h2>Avaliações dos alunos</h2>${c.avaliacoes_curso.filter((a) => a.comentario).map((a) => `<div class="linha-lista" style="display:block">${estrelas(a.estrelas)}<p style="margin:4px 0 0">${esc(a.comentario)}</p></div>`).join('')}</section>` : ''}
  </div>
  <aside class="cartao compra">${inst.mostrar_precos ? `<div class="preco">${gratis ? 'Gratuito' : moeda(c.preco)}</div>${gratis ? '' : `<p class="nota" style="margin:4px 0 12px">ou até ${c.parcelas_max}x de ${moeda(c.preco / c.parcelas_max)}</p>`}` : ''}
    ${acao}
    <div class="nota" style="display:grid;gap:6px;margin-top:14px">${c.dias_acesso ? `<span>${icone('check', 16)} Acesso por ${c.dias_acesso} dias</span>` : `<span>${icone('check', 16)} Acesso sem prazo</span>`}${c.carga_horaria ? `<span>${icone('check', 16)} Certificado de ${c.carga_horaria} horas</span>` : ''}<span>${icone('check', 16)} Estude pelo celular</span></div></aside></div></div>`;

  app().onclick = async (e) => {
    const t = e.target.closest('#inscrever,#comprar');
    if (!t) return;
    if (precisaLogin(`#/curso/${id}`)) return;
    if (t.id === 'comprar') { avisar('Pagamento pelo Mercado Pago chega na próxima etapa.'); return; }
    t.disabled = true;
    // Vincula o aluno à instituição (se ainda não for) e faz a autoinscrição
    await sb.from('membros').upsert({ instituicao_id: inst.id, usuario_id: estado.usuario.id, papel: 'aluno' }, { onConflict: 'instituicao_id,usuario_id,papel', ignoreDuplicates: true });
    const { error: erro } = await sb.from('matriculas').insert({ curso_id: id, usuario_id: estado.usuario.id, origem: 'autoinscricao' });
    if (erro) { t.disabled = false; avisar('Não foi possível concluir a inscrição.'); console.error(erro); return; }
    avisar('Inscrição feita! Bons estudos.');
    ir(`#/sala/${id}`);
  };
}

// ------------------------------------------------------------------ Entrar e cadastro
export function telaEntrar(modo = 'entrar') {
  const inst = estado.instituicao;
  const cadastro = modo === 'cadastro';
  app().innerHTML = `<div class="tela-entrar"${inst.fundo_login_path ? ` style="background-image:url('${esc(inst.fundo_login_path)}')"` : ''}>
    <form class="cartao-entrar" id="form-entrar" novalidate><div class="marca"><span class="logo">${inst.logo_path ? `<img src="${esc(inst.logo_path)}" alt="">` : esc(inst.sigla || inst.nome[0])}</span><b style="display:block">${esc(inst.nome)}</b></div>
    ${cadastro ? '<label class="campo">Nome completo<input id="nome" name="nome" autocomplete="name" required></label>' : ''}
    <label class="campo">E-mail<input id="email" name="email" type="email" autocomplete="username" required></label>
    <label class="campo">Senha<input id="senha" name="senha" type="password" autocomplete="${cadastro ? 'new-password' : 'current-password'}" minlength="6" required></label>
    <p class="erro" id="erro"></p>
    <button class="botao largo" id="enviar">${cadastro ? 'Criar conta' : 'Acessar'}</button>
    <div class="links">${cadastro ? '<a href="#/entrar">Já tenho conta</a>' : '<a href="#" id="esqueci">Perdeu a senha?</a>' + (inst.vitrine_ativa ? '<a href="#/cadastro">Criar conta</a>' : '')}
    ${inst.vitrine_ativa ? '<a href="#/" class="nota">Conheça nossos cursos</a>' : ''}</div></form></div>`;

  const form = document.getElementById('form-entrar');
  const erro = document.getElementById('erro');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const email = form.elements.email.value.trim(), senha = form.elements.senha.value;
    if (!/^\S+@\S+\.\S+$/.test(email)) { erro.textContent = 'Digite um e-mail válido.'; return; }
    if (senha.length < 6) { erro.textContent = 'A senha precisa ter pelo menos 6 caracteres.'; return; }
    const botao = document.getElementById('enviar');
    botao.disabled = true; erro.textContent = '';
    let resultado;
    if (cadastro) {
      const nome = form.elements.nome.value.trim();
      if (nome.length < 3) { erro.textContent = 'Digite seu nome completo.'; botao.disabled = false; return; }
      // app: 'lms' identifica o cadastro no Auth compartilhado (os gatilhos dos outros sistemas ignoram)
      resultado = await sb.auth.signUp({ email, password: senha, options: { data: { app: 'lms', nome } } });
      if (!resultado.error && !resultado.data.session) {
        botao.disabled = false;
        abrirJanela('Confirme seu e-mail', `<p>Enviamos um link de confirmação para <b>${esc(email)}</b>. Depois de confirmar, é só entrar.</p><a class="botao" href="#/entrar" data-fechar="1">Ir para o login</a>`);
        return;
      }
    } else {
      resultado = await sb.auth.signInWithPassword({ email, password: senha });
    }
    if (resultado.error) {
      botao.disabled = false;
      erro.textContent = traduzirErro(resultado.error.message);
      return;
    }
    await carregarSessao();
    let volta = '#/painel';
    try { volta = sessionStorage.getItem('lms-voltar') || volta; sessionStorage.removeItem('lms-voltar'); } catch (x) {}
    avisar(`Bem-vindo, ${estado.usuario?.nome?.split(' ')[0] || ''}!`);
    ir(volta);
  };
  document.getElementById('esqueci')?.addEventListener('click', async (e) => {
    e.preventDefault();
    const email = form.elements.email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { erro.textContent = 'Digite seu e-mail acima para receber o link.'; form.elements.email.focus(); return; }
    await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
    avisar('Se o e-mail existir, enviamos um link para criar nova senha.');
  });
}
function traduzirErro(m) {
  if (/Invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/already registered/i.test(m)) return 'Este e-mail já tem conta. Use "Já tenho conta".';
  if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail antes de entrar.';
  if (/CPF/i.test(m)) return 'Erro de cadastro no servidor (CPF). Avise o suporte.';
  return m;
}

// ------------------------------------------------------------------ Painel
// Aluno vê os cursos em que está matriculado; admin e coordenador veem todos os cursos da instituição.
async function meusCursos() {
  const uid = estado.usuario.id;
  if (gestor()) {
    const { data, error } = await sb.from('cursos').select('id,nome,banner_path,instituicao_id').eq('instituicao_id', estado.instituicao.id).order('nome');
    if (error) throw error;
    return data;
  }
  const { data: mats, error } = await sb.from('matriculas').select('cursos(id,nome,banner_path,instituicao_id)').eq('usuario_id', uid).in('status', ['ativa', 'concluida']);
  if (error) throw error;
  return mats.map((m) => m.cursos).filter((c) => c && c.instituicao_id === estado.instituicao.id);
}
export async function telaPainel() {
  if (precisaLogin('#/painel')) return;
  const uid = estado.usuario.id;
  let cursos;
  try { cursos = await meusCursos(); } catch (e) { return erroTela(e); }
  const ids = cursos.map((c) => c.id);
  const [{ data: prog }, { data: prazos }] = await Promise.all([
    sb.from('progresso_curso').select('curso_id,percentual').eq('usuario_id', uid),
    ids.length ? sb.from('atividades').select('id,curso_id,titulo,tipo,entrega_ate').in('curso_id', ids).gt('entrega_ate', new Date().toISOString()).order('entrega_ate').limit(6) : { data: [] }
  ]);
  const pct = Object.fromEntries((prog || []).map((p) => [p.curso_id, p.percentual || 0]));
  const nomeCurso = Object.fromEntries(cursos.map((c) => [c.id, c.nome]));
  app().innerHTML = `<div class="pagina"><div class="trilha-nav">Painel</div><h1>Olá, ${esc(estado.usuario.nome.split(' ')[0])}!</h1>
  <div class="grade g2"><div>
    <section class="cartao"><h2>Linha do tempo</h2>${prazos?.length ? prazos.map((a) => `<div class="atividade" style="padding:12px 0">${iconeAtividade(a.tipo, 36)}<div class="tx"><a href="#/sala/${a.curso_id}/${a.id}">${esc(a.titulo)}</a><small>${esc(nomeCurso[a.curso_id])} · ${TIPOS[a.tipo]?.[0]}</small></div><span class="nota">${dataHora(a.entrega_ate)}</span></div>`).join('') : '<p class="nota" style="margin:0">Nenhuma entrega próxima.</p>'}</section>
    <section class="cartao"><h2>Meus cursos</h2>${listaCursos(cursos, pct)}</section></div>
  <section class="cartao"><h2>Atalhos</h2><div style="display:grid;gap:8px"><a class="botao secundario" href="#/meus-cursos">Ver todos os meus cursos</a>${estado.instituicao.vitrine_ativa ? '<a class="botao secundario" href="#/">Explorar catálogo</a>' : ''}</div></section></div></div>`;
}
function listaCursos(cursos, pct) {
  if (!cursos.length) return `<div class="vazio">Você ainda não está em nenhum curso.${estado.instituicao.vitrine_ativa ? '<br><a href="#/">Ver cursos disponíveis</a>' : ''}</div>`;
  return `<div class="grade g3">${cursos.map((c) => `<a class="card-curso" href="#/sala/${c.id}"><div class="capa" style="min-height:90px${c.banner_path ? `;background-image:url('${esc(c.banner_path)}')` : ''}"><b>${esc(c.nome)}</b></div>
    <div class="corpo">${gestor() ? '<span class="nota">Abrir sala do curso</span>' : `<div class="barra"><i style="width:${pct[c.id] || 0}%"></i></div><span class="nota">${pct[c.id] || 0}% concluído</span>`}</div></a>`).join('')}</div>`;
}
export async function telaMeusCursos() {
  if (precisaLogin('#/meus-cursos')) return;
  const uid = estado.usuario.id;
  let cursos;
  try { cursos = await meusCursos(); } catch (e) { return erroTela(e); }
  const { data: prog } = await sb.from('progresso_curso').select('curso_id,percentual').eq('usuario_id', uid);
  const pct = Object.fromEntries((prog || []).map((p) => [p.curso_id, p.percentual || 0]));
  app().innerHTML = `<div class="pagina"><div class="trilha-nav">Meus cursos</div><div class="cabecalho-sala"><h1 style="margin:0">${gestor() ? 'Cursos da instituição' : 'Meus cursos'}</h1>${gestor() ? '<button class="botao" id="novo-curso">+ Novo curso</button>' : ''}</div>${listaCursos(cursos, pct)}</div>`;
  app().onclick = (e) => { if (e.target.closest('#novo-curso')) novoCurso(); };
}

// ------------------------------------------------------------------ Sala do curso
async function dadosSala(id) {
  const uid = estado.usuario.id;
  const [{ data: curso, error }, { data: feitas }] = await Promise.all([
    sb.from('cursos').select('id,nome,formato,banner_path,cor_destaque,boas_vindas,mostrar_progresso,topicos(id,titulo,resumo,ordem,visivel,imagem_path,cor,atividades(id,tipo,titulo,descricao,url,config,ordem,conclusao,entrega_ate,visivel))').eq('id', id).maybeSingle(),
    sb.from('conclusoes').select('atividade_id').eq('usuario_id', uid)
  ]);
  const { data: avisos } = await sb.from('avisos').select('titulo,texto,estilo,link').eq('curso_id', id).order('inicio_em', { ascending: false });
  if (error) throw error;
  if (!curso) return null;
  curso.topicos.sort((a, b) => a.ordem - b.ordem).forEach((t) => t.atividades.sort((a, b) => a.ordem - b.ordem));
  // registra o último acesso (usado no alerta de evasão)
  sb.from('acessos').upsert({ curso_id: id, usuario_id: uid, ultimo_em: new Date().toISOString() }).then(() => {});
  return { curso, avisos: avisos || [], feitas: new Set((feitas || []).map((f) => f.atividade_id)) };
}
const contaveis = (t) => t.atividades.filter((a) => a.conclusao !== 'nenhuma' && a.tipo !== 'rotulo');
const pctTopico = (t, feitas) => { const a = contaveis(t); return a.length ? Math.round(a.filter((x) => feitas.has(x.id)).length / a.length * 100) : 0; };

function linhaAtividade(a, cursoId, feitas) {
  if (a.tipo === 'rotulo') return `<div class="atividade rotulo"><div class="tx conteudo-rico">${htmlSeguro(a.descricao)}</div></div>`;
  const feita = feitas.has(a.id);
  let status = '';
  if (a.tipo === 'escolha' && a.conclusao === 'manual') status = `<span class="conclusao auto ${feita ? 'feita' : ''}">${feita ? icone('check', 14) + 'Feito: Responder' : 'Para fazer: Responder'}</span>`;
  else if (a.conclusao === 'manual') status = `<button class="conclusao ${feita ? 'feita' : ''}" data-concluir="${a.id}">${feita ? icone('check', 14) + 'Feito' : 'Marcar como feito'}</button>`;
  else if (a.conclusao === 'visualizar') status = `<span class="conclusao auto ${feita ? 'feita' : ''}">${feita ? icone('check', 14) + 'Feito: Visualizar' : 'Para fazer: Visualizar'}</span>`;
  else if (a.conclusao === 'nota') status = `<span class="conclusao auto ${feita ? 'feita' : ''}">${feita ? icone('check', 14) + 'Feito: Receber nota' : 'Para fazer: Receber nota'}</span>`;
  const emJanela = a.tipo === 'video' && incorporarVideo(a.url) && a.config?.exibicao !== 'pagina';
  return `<div class="atividade">${iconeAtividade(a.tipo)}<div class="tx"><a href="#/sala/${cursoId}/${a.id}"${emJanela ? ` data-video="${a.id}"` : ''}>${esc(a.titulo)}</a><small>${TIPOS[a.tipo]?.[0] || a.tipo}${a.entrega_ate ? ' · Entrega: ' + dataHora(a.entrega_ate) : ''}</small></div>${status}</div>`;
}

export async function telaSala(id) {
  if (precisaLogin(`#/sala/${id}`)) return;
  const editor = await podeEditar(id);
  if (editor && emEdicao()) return salaEdicao(id, () => telaSala(id));
  let d;
  try { d = await dadosSala(id); } catch (e) { return erroTela(e); }
  if (!d) { app().innerHTML = '<div class="pagina"><div class="vazio">Você não tem acesso a este curso.</div></div>'; return; }
  const { curso, feitas, avisos } = d;
  const topicos = curso.topicos;
  const todas = topicos.flatMap(contaveis);
  const total = todas.length ? Math.round(todas.filter((a) => feitas.has(a.id)).length / todas.length * 100) : 0;
  const [geral, ...demais] = topicos;
  const blocos = curso.formato === 'blocos';

  app().innerHTML = `<div class="pagina"${curso.cor_destaque ? ` style="--primaria:${esc(curso.cor_destaque)}"` : ''}>${editor ? barraEdicao(false) : ''}<div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <span>${esc(curso.nome)}</span></div>
    <div class="faixa-curso"${curso.banner_path ? ` style="background-image:linear-gradient(90deg,rgba(0,0,0,.6),rgba(0,0,0,.1)),url('${esc(curso.banner_path)}')"` : ''}><h1>${esc(curso.nome)}</h1></div>
    ${navCurso(id, 'curso', editor)}
    ${avisos.map((v) => `<div class="aviso aviso-${esc(v.estilo)}"><b>${esc(v.titulo)}</b><span>${esc(v.texto || '')}</span>${v.link ? `<a class="botao" href="${esc(v.link)}" target="_blank" rel="noopener">Abrir</a>` : ''}</div>`).join('')}
    ${curso.boas_vindas ? `<section class="cartao conteudo-rico boas-vindas">${htmlSeguro(curso.boas_vindas)}</section>` : ''}
    ${curso.mostrar_progresso ? `<div class="cartao" style="display:flex;align-items:center;gap:14px"><span style="flex:1"><b>Seu progresso</b><span class="barra"><i style="width:${total}%"></i></span></span><b style="font-size:22px">${total}%</b></div>` : ''}
    ${blocos ? `${geral ? `<section class="secao"><header>${esc(geral.titulo)}</header>${geral.resumo ? `<div class="resumo conteudo-rico">${htmlSeguro(geral.resumo)}</div>` : ''}<div>${geral.atividades.map((a) => linhaAtividade(a, id, feitas)).join('')}</div></section>` : ''}
      <div class="blocos">${demais.map((t) => { const p = pctTopico(t, feitas); return `<button class="bloco ${t.imagem_path ? 'com-imagem' : ''}" data-topico="${t.id}" style="${t.cor ? `--primaria:${esc(t.cor)};` : ''}${t.imagem_path ? `background-image:linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.6)),url('${esc(t.imagem_path)}')` : ''}">${p === 100 ? `<span class="feito">${icone('check', 16)}</span>` : ''}<span class="progresso"><span class="anel" style="--v:${p}"><span>${p}</span></span>Progresso %</span><b>${esc(t.titulo)}</b></button>`; }).join('')}</div>`
      : topicos.map((t) => `<section class="secao"${t.cor ? ` style="--primaria:${esc(t.cor)}"` : ''}><header>${esc(t.titulo)}</header>${t.resumo ? `<div class="resumo conteudo-rico">${htmlSeguro(t.resumo)}</div>` : ''}<div>${t.atividades.map((a) => linhaAtividade(a, id, feitas)).join('') || '<div class="atividade nota">Nenhuma atividade neste tópico.</div>'}</div></section>`).join('')}
  </div>`;

  const aoClicar = async (e) => {
    if (e.target.closest('[data-acao="alternar-edicao"]')) { definirEdicao(true); telaSala(id); return; }
    const lv = e.target.closest('[data-video]');
    if (lv) {
      e.preventDefault();
      const a = topicos.flatMap((t) => t.atividades).find((x) => x.id === lv.dataset.video);
      abrirJanela(a.titulo, `<div class="video-janela${ehArquivoVideo(a.url) ? ' com-arquivo' : ''}">${playerVideo(a.url, a.titulo, { autoplay: true, classe: '' })}</div>
        ${a.descricao ? `<div class="conteudo-rico" style="margin-top:14px">${htmlSeguro(a.descricao)}</div>` : ''}`, 'larga');
      document.getElementById('janela').onclick = null;
      if (a.conclusao === 'visualizar' && !feitas.has(a.id)) {
        await sb.from('conclusoes').upsert({ atividade_id: a.id, usuario_id: estado.usuario.id }, { onConflict: 'atividade_id,usuario_id', ignoreDuplicates: true });
        const janelaAtual = document.getElementById('janela').innerHTML;
        await telaSala(id);
        if (!document.getElementById('janela').innerHTML) document.getElementById('janela').innerHTML = janelaAtual;
      }
      return;
    }
    const bt = e.target.closest('[data-topico],[data-concluir]');
    if (!bt) return;
    if (bt.dataset.topico) {
      const t = topicos.find((x) => x.id === bt.dataset.topico);
      abrirJanela(t.titulo, `${t.resumo ? `<div class="conteudo-rico" style="margin-bottom:12px">${htmlSeguro(t.resumo)}</div>` : ''}<div class="secao" style="margin:0">${t.atividades.map((a) => linhaAtividade(a, id, feitas)).join('') || '<div class="atividade nota">Nenhuma atividade neste tópico.</div>'}</div>`);
      document.getElementById('janela').onclick = (ev) => { if (ev.target.closest('[data-video]')) aoClicar(ev); else if (ev.target.closest('a')) fecharJanela(); else aoClicar(ev); };
      return;
    }
    const aid = bt.dataset.concluir;
    bt.disabled = true;
    if (feitas.has(aid)) await sb.from('conclusoes').delete().eq('atividade_id', aid).eq('usuario_id', estado.usuario.id);
    else await sb.from('conclusoes').insert({ atividade_id: aid, usuario_id: estado.usuario.id });
    fecharJanela();
    telaSala(id);
  };
  app().onclick = aoClicar;
}

// ------------------------------------------------------------------ Atividade
export async function telaAtividade(cursoId, id) {
  if (precisaLogin(`#/sala/${cursoId}/${id}`)) return;
  const { data: a, error } = await sb.from('atividades').select('*,topicos(titulo),cursos(nome)').eq('id', id).maybeSingle();
  if (error) return erroTela(error);
  if (!a) { app().innerHTML = '<div class="pagina"><div class="vazio">Atividade indisponível.</div></div>'; return; }
  if (a.conclusao === 'visualizar') {
    sb.from('conclusoes').upsert({ atividade_id: id, usuario_id: estado.usuario.id }, { onConflict: 'atividade_id,usuario_id', ignoreDuplicates: true }).then(() => {});
  }
  if (a.tipo === 'questionario') return telaQuestionario(cursoId, a);
  if (['livro', 'pasta', 'videoconferencia', 'escolha', 'h5p'].includes(a.tipo)) return telaAtividadeExtra(cursoId, a);
  if (a.tipo === 'tarefa') return telaTarefa(cursoId, a);
  if (a.tipo === 'forum') return telaForum(cursoId, a);
  let corpo;
  const embed = incorporarVideo(a.url);
  if (embed) corpo = playerVideo(a.url, a.titulo);
  else if (a.tipo === 'video') corpo = '<div class="vazio">O vídeo desta aula ainda não foi configurado pelo professor.</div>';
  else if (a.url) corpo = `<div class="conteudo-rico">${htmlSeguro(a.descricao)}</div><a class="botao" href="${esc(a.url)}" target="_blank" rel="noopener">${icone('url')}Abrir link</a>`;
  else if (a.arquivo_path) {
    const { data: s } = await sb.storage.from('lms-conteudo').createSignedUrl(a.arquivo_path, 3600);
    corpo = (a.descricao ? `<div class="conteudo-rico" style="margin-bottom:12px">${htmlSeguro(a.descricao)}</div>` : '') + (s ? `<a class="botao" href="${esc(s.signedUrl)}" target="_blank" rel="noopener">${icone('arquivo')}Abrir ${esc(a.arquivo_path.split('/').pop().replace(/^\d+-/, ''))}</a>` : '<div class="vazio">Arquivo indisponível.</div>');
  } else if (['tarefa', 'forum', 'escolha', 'h5p'].includes(a.tipo)) {
    corpo = `${a.descricao ? `<div class="conteudo-rico">${htmlSeguro(a.descricao)}</div>` : ''}<div class="vazio">${TIPOS[a.tipo][0]} disponível na próxima etapa da plataforma.</div>`;
  } else corpo = `<div class="conteudo-rico">${htmlSeguro(a.descricao) || '<p>Sem conteúdo.</p>'}</div>`;

  app().innerHTML = `<div class="pagina"><div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <a href="#/sala/${cursoId}">${esc(a.cursos?.nome)}</a> / <span>${esc(a.topicos?.titulo)}</span></div>
    <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">${iconeAtividade(a.tipo, 48)}<div><div class="nota">${TIPOS[a.tipo]?.[0]}</div><h1 style="margin:0">${esc(a.titulo)}</h1></div></div>
    ${a.entrega_ate ? `<p class="nota">Data de entrega: ${dataHora(a.entrega_ate)}</p>` : ''}
    <section class="cartao">${a.descricao && (embed || a.tipo === 'video') ? `<div class="conteudo-rico" style="margin-bottom:12px">${htmlSeguro(a.descricao)}</div>` : ''}${corpo}</section>
    <a class="botao secundario" href="#/sala/${cursoId}">Voltar ao curso</a></div>`;
  app().onclick = null;
}

// ------------------------------------------------------------------ Questionário
// As questões chegam sem gabarito; a correção roda no banco (lms.enviar_tentativa).
let cronometro = null;
async function telaQuestionario(cursoId, a, resultado, modo = 'inicio') {
  clearInterval(cronometro);
  const cfg = a.config || {};
  const [{ data: questoes, error }, { data: tentativas }] = await Promise.all([
    sb.rpc('questoes_da_atividade', { p_atividade: a.id }),
    sb.from('tentativas').select('numero,nota,iniciada_em,finalizada_em').eq('atividade_id', a.id).eq('usuario_id', estado.usuario.id).order('numero')
  ]);
  if (error) return erroTela(error);
  const max = Number(a.nota_maxima || 10);
  const fmt = (n) => Number(n).toFixed(2).replace('.', ',');
  const finalizadas = (tentativas || []).filter((t) => t.finalizada_em);
  const emAndamento = (tentativas || []).find((t) => !t.finalizada_em);
  const melhor = finalizadas.reduce((m, t) => Math.max(m, Number(t.nota)), -1);
  const limiteTent = Number(cfg.tentativas || 0);
  const tempo = Number(cfg.tempo_limite || 0);
  const agora = new Date();
  const fechado = a.entrega_ate && agora > new Date(a.entrega_ate);
  const naoAbriu = a.abre_em && agora < new Date(a.abre_em);
  const esgotou = limiteTent > 0 && finalizadas.length >= limiteTent && !emAndamento;
  const cabecalho = `<div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <a href="#/sala/${cursoId}">${esc(a.cursos?.nome)}</a> / <span>${esc(a.topicos?.titulo)}</span></div>
    <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">${iconeAtividade('questionario', 48)}<div><div class="nota">Questionário</div><h1 style="margin:0">${esc(a.titulo)}</h1></div></div>`;
  const resumo = finalizadas.length ? `<section class="cartao"><h2>Resumo das suas tentativas</h2><div style="overflow-x:auto"><table class="tabela"><thead><tr><th>Tentativa</th><th>Finalizada em</th><th class="num">Nota / ${fmt(max)}</th></tr></thead><tbody>
      ${finalizadas.map((t) => `<tr><td>${t.numero}</td><td>${dataHora(t.finalizada_em)}</td><td class="num">${fmt(t.nota)}</td></tr>`).join('')}</tbody></table></div>
      <p style="margin:12px 0 0"><b>Nota final: ${fmt(melhor)} / ${fmt(max)}</b> <span class="nota">(vale a maior)</span></p></section>` : '';

  // ---------- Resultado da tentativa
  if (resultado) {
    const det = Object.fromEntries(resultado.detalhes.map((d) => [d.id, d]));
    app().innerHTML = `<div class="pagina">${cabecalho}
      <section class="cartao resultado"><div class="anel grande" style="--v:${Math.round(resultado.nota / resultado.nota_maxima * 100)}"><span>${fmt(resultado.nota)}</span></div>
        <div><h2 style="margin:0">${resultado.fora_do_tempo ? 'Enviado fora do tempo' : resultado.acertos === resultado.total ? 'Perfeito!' : resultado.nota >= resultado.nota_maxima * 0.6 ? 'Mandou bem!' : 'Vale revisar'}</h2>
        <p style="margin:4px 0 0">${resultado.fora_do_tempo ? 'O tempo limite acabou antes do envio, por isso a tentativa ficou com nota zero.' : `Você acertou ${resultado.acertos} de ${resultado.total} questões nesta tentativa.`}</p></div></section>
      ${questoes.map((q, i) => { const d = det[q.id] || {}; return `<div class="questao ${d.correta ? 'certa' : 'errada'}"><div class="info"><b>Questão ${i + 1}</b>${d.correta ? 'Correta' : 'Incorreta'}</div><div class="corpo-q"><p class="enunciado">${esc(q.enunciado)}</p>
        ${d.correta ? '' : `<p class="certa-resp">Resposta certa: <b>${esc(d.resposta_certa)}</b></p>`}${d.explicacao ? `<p class="explicacao">${esc(d.explicacao)}</p>` : ''}</div></div>`; }).join('')}
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="botao" id="voltar-quiz">Voltar ao questionário</button><a class="botao secundario" href="#/sala/${cursoId}">Voltar ao curso</a></div></div>`;
    document.getElementById('voltar-quiz').onclick = () => telaQuestionario(cursoId, a);
    app().onclick = null;
    return;
  }

  // ---------- Tela inicial (antes de começar)
  if (modo === 'inicio') {
    const pontos = questoes.reduce((s, q) => s + Number(q.valor), 0);
    const restantes = limiteTent ? Math.max(limiteTent - finalizadas.length, 0) : null;
    let bloqueio = '';
    if (!questoes.length) bloqueio = 'Este questionário ainda não tem questões.';
    else if (naoAbriu) bloqueio = `O questionário abre em ${dataHora(a.abre_em)}.`;
    else if (fechado && !emAndamento) bloqueio = 'O prazo deste questionário terminou.';
    else if (esgotou) bloqueio = 'Você já usou todas as tentativas permitidas.';
    const infos = [
      ['Questões', `${questoes.length}${pontos !== questoes.length ? ` (${String(pontos).replace('.', ',')} pontos)` : ''}`],
      ['Tempo limite', tempo ? `${tempo} minutos` : 'Sem limite de tempo'],
      ['Tentativas permitidas', limiteTent ? `${limiteTent}${restantes !== null ? ` · restam ${restantes}` : ''}` : 'Ilimitadas'],
      ['Método de avaliação', 'Maior nota'],
      ['Nota máxima', fmt(max)],
      ...(a.abre_em ? [['Abre em', dataHora(a.abre_em)]] : []),
      ...(a.entrega_ate ? [['Fecha em', dataHora(a.entrega_ate)]] : [])
    ];
    app().innerHTML = `<div class="pagina">${cabecalho}
      <section class="cartao inicio-prova">${a.descricao ? `<div class="conteudo-rico" style="margin-bottom:16px">${htmlSeguro(a.descricao)}</div>` : ''}
        <dl class="ficha">${infos.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        ${tempo ? `<p class="aviso-tempo">Ao iniciar, o cronômetro começa a contar e não para, mesmo se você sair da página. Quando o tempo acabar, suas respostas são enviadas automaticamente.</p>` : ''}
        ${bloqueio ? `<p class="erro" style="margin:14px 0 0">${esc(bloqueio)}</p>` : `<button class="botao grande" id="iniciar">${emAndamento ? 'Continuar a tentativa em andamento' : finalizadas.length ? 'Fazer outra tentativa' : 'Tentar responder o questionário agora'}</button>`}</section>
      ${resumo}<a class="botao secundario" href="#/sala/${cursoId}">Voltar ao curso</a></div>`;
    app().onclick = async (e) => {
      if (!e.target.closest('#iniciar')) return;
      if (tempo && !emAndamento) {
        abrirJanela('Iniciar tentativa', `<p style="margin-top:0">Este questionário tem limite de <b>${tempo} minutos</b>. O tempo começa a contar assim que você iniciar.</p>
          <div class="acoes"><button class="botao" data-comecar="1">Iniciar tentativa</button><button class="botao secundario" data-fechar="1">Cancelar</button></div>`);
        document.getElementById('janela').onclick = (ev) => { if (ev.target.closest('[data-comecar]')) { fecharJanela(); telaQuestionario(cursoId, a, null, 'prova'); } };
      } else telaQuestionario(cursoId, a, null, 'prova');
    };
    return;
  }

  // ---------- Tentativa em andamento
  const { data: inicio, error: eIni } = await sb.rpc('iniciar_tentativa', { p_atividade: a.id });
  if (eIni) { avisar(eIni.message); return telaQuestionario(cursoId, a); }
  // relógio do servidor para não depender do relógio do aparelho
  const desvio = new Date(inicio.agora).getTime() - Date.now();
  const fimEm = inicio.tempo_limite ? new Date(inicio.iniciada_em).getTime() + inicio.tempo_limite * 60000 : null;
  let lista = [...questoes];
  if (cfg.embaralhar) {
    // ordem estável por tentativa: embaralha com semente simples do número da tentativa
    let s = inicio.numero * 9301 + 49297;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    lista = lista.map((q) => [rnd(), q]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  }
  const chave = `lms-respostas-${a.id}-${inicio.numero}`;
  let salvas = {};
  try { salvas = JSON.parse(localStorage.getItem(chave) || '{}'); } catch (e) {}
  const letras = 'abcdefghij';
  const campo = (q) => {
    const alts = Array.isArray(q.alternativas) ? q.alternativas : [];
    const v = salvas[q.id];
    if (q.tipo === 'multipla' || q.tipo === 'verdadeiro_falso')
      return alts.map((o, x) => `<label class="opcao"><input type="radio" name="q-${q.id}" value="${x}" ${v === x ? 'checked' : ''}> <span>${letras[x]}. ${esc(o)}</span></label>`).join('');
    if (q.tipo === 'selecao')
      return `<p class="nota" style="margin:0 0 6px">Marque todas as corretas.</p>` + alts.map((o, x) => `<label class="opcao"><input type="checkbox" name="q-${q.id}" value="${x}" ${Array.isArray(v) && v.includes(x) ? 'checked' : ''}> <span>${esc(o)}</span></label>`).join('');
    if (q.tipo === 'ordenar')
      return `<div class="palavras">${alts.map((w) => `<button type="button" class="filtro" data-palavra="${esc(w)}" data-alvo="q-${q.id}">${esc(w)}</button>`).join('')}</div>
        <label class="campo" style="margin:8px 0 0">Sua frase<input name="q-${q.id}" autocomplete="off" value="${esc(v || '')}"></label><button type="button" class="botao secundario mini-b" data-limpar="q-${q.id}">Limpar</button>`;
    return `<label class="campo" style="margin:0">Sua resposta<input name="q-${q.id}" ${q.tipo === 'numerica' ? 'inputmode="decimal"' : ''} autocomplete="off" value="${esc(v || '')}"></label>`;
  };
  app().innerHTML = `<div class="pagina">${cabecalho}
    <div class="barra-prova"><span>Tentativa ${inicio.numero} · <b id="respondidas">0</b> de ${lista.length} respondidas</span>${fimEm ? '<span class="relogio" id="relogio" role="timer" aria-live="off">--:--</span>' : ''}</div>
    <form id="form-quiz">${lista.map((q, i) => `<fieldset class="questao"><div class="info"><b>Questão ${i + 1}</b>Vale ${fmt(q.valor)}${q.dica ? `<details style="border:0;padding:6px 0 0"><summary>Dica</summary>${esc(q.dica)}</details>` : ''}</div>
      <div class="corpo-q"><legend class="enunciado">${esc(q.enunciado)}</legend>${campo(q)}</div></fieldset>`).join('')}
    <p class="erro" id="erro-quiz"></p><button class="botao grande" id="finalizar">Finalizar tentativa</button></form></div>`;

  const form = document.getElementById('form-quiz');
  const coletar = () => {
    const r = {}; let faltando = 0;
    for (const q of lista) {
      const nome = `q-${q.id}`;
      if (q.tipo === 'selecao') { const m = [...form.querySelectorAll(`input[name="${nome}"]:checked`)].map((i) => Number(i.value)); if (!m.length) faltando++; else r[q.id] = m; }
      else if (q.tipo === 'multipla' || q.tipo === 'verdadeiro_falso') { const m = form.querySelector(`input[name="${nome}"]:checked`); if (!m) faltando++; else r[q.id] = Number(m.value); }
      else { const v = form.elements[nome].value.trim(); if (!v) faltando++; else r[q.id] = v; }
    }
    return { respostas: r, faltando };
  };
  const atualizar = () => {
    const { respostas, faltando } = coletar();
    document.getElementById('respondidas').textContent = lista.length - faltando;
    try { localStorage.setItem(chave, JSON.stringify(respostas)); } catch (e) {}
  };
  form.addEventListener('input', atualizar); form.addEventListener('change', atualizar); atualizar();
  form.onclick = (e) => {
    const p = e.target.closest('[data-palavra]'), l = e.target.closest('[data-limpar]');
    if (p) { const i = form.elements[p.dataset.alvo]; i.value = (i.value ? i.value + ' ' : '') + p.dataset.palavra; atualizar(); }
    if (l) { form.elements[l.dataset.limpar].value = ''; atualizar(); }
  };
  let enviando = false;
  const enviar = async (automatico) => {
    if (enviando) return;
    enviando = true; clearInterval(cronometro);
    const b = document.getElementById('finalizar'); if (b) { b.disabled = true; b.textContent = 'Corrigindo…'; }
    const { respostas } = coletar();
    const { data: r, error: er } = await sb.rpc('enviar_tentativa', { p_atividade: a.id, p_respostas: respostas });
    if (er) { enviando = false; if (b) { b.disabled = false; b.textContent = 'Finalizar tentativa'; } document.getElementById('erro-quiz').textContent = er.message; return; }
    try { localStorage.removeItem(chave); } catch (e) {}
    if (automatico) avisar('Tempo esgotado: suas respostas foram enviadas.');
    window.scrollTo(0, 0);
    telaQuestionario(cursoId, a, r);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const { faltando } = coletar();
    if (faltando) {
      abrirJanela('Finalizar tentativa', `<p style="margin-top:0">Você deixou <b>${faltando}</b> questão(ões) sem resposta. Depois de enviar, não dá para mudar.</p>
        <div class="acoes"><button class="botao" data-enviar="1">Enviar assim mesmo</button><button class="botao secundario" data-fechar="1">Voltar e revisar</button></div>`);
      document.getElementById('janela').onclick = (ev) => { if (ev.target.closest('[data-enviar]')) { fecharJanela(); enviar(false); } };
    } else enviar(false);
  };
  if (fimEm) {
    const relogio = document.getElementById('relogio');
    const tique = () => {
      if (!document.body.contains(relogio)) { clearInterval(cronometro); return; }
      const resta = Math.max(0, Math.round((fimEm - (Date.now() + desvio)) / 1000));
      relogio.textContent = `${String(Math.floor(resta / 60)).padStart(2, '0')}:${String(resta % 60).padStart(2, '0')}`;
      relogio.classList.toggle('acabando', resta <= 60);
      if (resta <= 0) enviar(true);
    };
    tique(); cronometro = setInterval(tique, 1000);
  }
}

// ------------------------------------------------------------------ Livro, pasta, videoconferência, escolha e H5P
async function telaAtividadeExtra(cursoId, a, capituloAtual = 0) {
  const cfg = a.config || {};
  const cab = `<div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <a href="#/sala/${cursoId}">${esc(a.cursos?.nome)}</a> / <span>${esc(a.topicos?.titulo)}</span></div>
    <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">${iconeAtividade(a.tipo, 48)}<div><div class="nota">${TIPOS[a.tipo]?.[0]}</div><h1 style="margin:0">${esc(a.titulo)}</h1></div></div>`;
  const voltar = `<a class="botao secundario" href="#/sala/${cursoId}">Voltar ao curso</a>`;
  const intro = a.descricao ? `<div class="conteudo-rico" style="margin-bottom:14px">${htmlSeguro(a.descricao)}</div>` : '';
  const concluir = () => { if (a.conclusao !== 'nenhuma') sb.from('conclusoes').upsert({ atividade_id: a.id, usuario_id: estado.usuario.id }, { onConflict: 'atividade_id,usuario_id', ignoreDuplicates: true }).then(() => {}); };
  let corpo = '';

  if (a.tipo === 'livro') {
    const caps = cfg.capitulos || [];
    const i = Math.min(capituloAtual, Math.max(caps.length - 1, 0));
    const c = caps[i] || { titulo: '', conteudo: '' };
    if (i === caps.length - 1 && a.conclusao === 'visualizar') concluir();
    corpo = `<div class="livro"><nav class="indice-livro" aria-label="Índice do livro"><b>Índice</b>${caps.map((x, k) => `<button data-cap="${k}" ${k === i ? 'aria-current="true"' : ''}>${k + 1}. ${esc(x.titulo)}</button>`).join('')}</nav>
      <article class="cartao conteudo-rico"><h2>${esc(c.titulo)}</h2>${htmlSeguro(c.conteudo) || '<p class="nota">Capítulo sem conteúdo.</p>'}
      <div class="acoes" style="margin-top:18px">${i > 0 ? `<button class="botao secundario" data-cap="${i - 1}">‹ Anterior</button>` : ''}${i < caps.length - 1 ? `<button class="botao" data-cap="${i + 1}">Próximo ›</button>` : ''}</div></article></div>`;
  }
  if (a.tipo === 'pasta') {
    const arqs = cfg.arquivos || [];
    const links = await Promise.all(arqs.map((x) => sb.storage.from('lms-conteudo').createSignedUrl(x.caminho, 3600)));
    const tam = (b) => b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.ceil(b / 1024) + ' KB';
    corpo = `<section class="cartao">${intro}${arqs.length ? arqs.map((x, k) => `<div class="linha-lista"><span>${icone('arquivo', 18)} ${esc(x.nome)}</span><span class="acoes"><span class="nota">${tam(x.tamanho || 0)}</span>${links[k].data ? `<a class="botao secundario mini-b" href="${esc(links[k].data.signedUrl)}" target="_blank" rel="noopener">Abrir</a>` : ''}</span></div>`).join('') : '<div class="vazio">Pasta vazia.</div>'}</section>`;
    if (a.conclusao === 'visualizar') concluir();
  }
  if (a.tipo === 'videoconferencia') {
    const ini = cfg.inicio ? new Date(cfg.inicio) : null;
    const fim = ini ? new Date(ini.getTime() + (cfg.duracao || 60) * 60000) : null;
    const agora = new Date();
    const status = !ini ? '' : agora < new Date(ini.getTime() - 15 * 60000) ? 'agendada' : agora <= fim ? 'aberta' : 'encerrada';
    corpo = `<section class="cartao">${intro}<div class="aula-ao-vivo"><div><div class="nota">Data e horário</div><b>${ini ? ini.toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'A definir'}</b>${cfg.duracao ? `<div class="nota">Duração: ${cfg.duracao} min</div>` : ''}</div>
      <span class="selo selo-${status}">${{ agendada: 'Agendada', aberta: 'Sala aberta', encerrada: 'Encerrada' }[status] || ''}</span></div>
      ${status === 'encerrada' ? '<p class="nota">A aula já terminou.</p>' : `<a class="botao" id="entrar-aula" href="${esc(a.url)}" target="_blank" rel="noopener">Entrar na sala</a>${status === 'agendada' ? '<p class="nota">A sala abre 15 minutos antes do início.</p>' : ''}`}</section>`;
  }
  if (a.tipo === 'h5p') {
    const src = incorporarH5P(a.url);
    const local = src && src.startsWith('/');
    corpo = `${intro}${src ? `<div class="h5p${local ? ' local' : ''}"><iframe src="${esc(src)}" title="${esc(a.titulo)}" allowfullscreen allow="fullscreen"${local ? ' data-ajustar' : ''}></iframe></div>` : '<div class="vazio">Link do H5P inválido.</div>'}`;
    if (a.conclusao === 'visualizar') concluir();
  }
  if (a.tipo === 'escolha') {
    const opcoes = cfg.opcoes || [];
    const [{ data: minha }, ensina] = await Promise.all([
      sb.from('escolha_respostas').select('opcao').eq('atividade_id', a.id).eq('usuario_id', estado.usuario.id).maybeSingle(),
      sb.rpc('ensina', { p_curso: cursoId }).then((r) => !!r.data)
    ]);
    const verResultado = ensina || cfg.resultado === 'sempre' || (cfg.resultado !== 'nunca' && minha);
    let barras = '';
    if (verResultado) {
      const { data: res } = await sb.rpc('resultado_escolha', { p_atividade: a.id });
      const tot = (res || []).reduce((s, r) => s + Number(r.total), 0);
      const por = Object.fromEntries((res || []).map((r) => [r.opcao, Number(r.total)]));
      barras = `<div class="resultado-escolha"><h3>Resultado · ${tot} resposta(s)</h3>${opcoes.map((o, k) => { const p = tot ? Math.round((por[k] || 0) / tot * 100) : 0; return `<div class="barra-escolha"><span>${esc(o)}</span><div class="barra"><i style="width:${p}%"></i></div><b>${p}%</b></div>`; }).join('')}</div>`;
    }
    const podeResponder = !minha || cfg.mudar !== false;
    corpo = `<section class="cartao"><div class="conteudo-rico enunciado-escolha">${htmlSeguro(a.descricao)}</div>
      ${podeResponder ? `<form id="form-escolha">${opcoes.map((o, k) => `<label class="opcao"><input type="radio" name="opcao" value="${k}" ${minha?.opcao === k ? 'checked' : ''}> <span>${esc(o)}</span></label>`).join('')}
        <button class="botao" style="margin-top:10px">${minha ? 'Atualizar resposta' : 'Enviar resposta'}</button></form>` : `<p>Sua resposta: <b>${esc(opcoes[minha.opcao])}</b></p>`}
      ${barras}</section>`;
    app().innerHTML = `<div class="pagina">${cab}${corpo}${voltar}</div>`;
    const f = document.getElementById('form-escolha');
    if (f) f.onsubmit = async (e) => {
      e.preventDefault();
      const m = f.querySelector('input[name=opcao]:checked');
      if (!m) { avisar('Escolha uma opção.'); return; }
      const { error } = await sb.from('escolha_respostas').upsert({ atividade_id: a.id, usuario_id: estado.usuario.id, opcao: Number(m.value), respondido_em: new Date().toISOString() });
      if (error) { avisar('Não foi possível enviar: ' + error.message); return; }
      concluir(); avisar('Resposta registrada'); telaAtividadeExtra(cursoId, a);
    };
    app().onclick = null;
    return;
  }

  app().innerHTML = `<div class="pagina">${cab}${a.tipo === 'livro' ? intro : ''}${corpo}${voltar}</div>`;
  ajustarIframes(app());
  app().onclick = (e) => {
    const b = e.target.closest('[data-cap]');
    if (b) { telaAtividadeExtra(cursoId, a, Number(b.dataset.cap)); window.scrollTo(0, 0); }
    if (e.target.closest('#entrar-aula')) concluir();
  };
}

// Interativos da mesma origem crescem com o conteúdo (sem barra de rolagem dentro da página)
export function ajustarIframes(raiz) {
  raiz.querySelectorAll('iframe[data-ajustar]').forEach((f) => {
    const medir = () => { try { const d = f.contentDocument; if (d?.body) f.style.height = Math.max(420, d.documentElement.scrollHeight) + 'px'; } catch (e) {} };
    f.addEventListener('load', () => {
      medir();
      try { new ResizeObserver(medir).observe(f.contentDocument.body); } catch (e) {}
    });
  });
}
