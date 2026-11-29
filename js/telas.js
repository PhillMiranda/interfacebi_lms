// Telas do LMS. Cada tela recebe os parâmetros da rota e escreve em #app.
import { sb, estado, carregarSessao } from './supabase.js';
import { esc, icone, iconeAtividade, TIPOS, avisar, abrirJanela, fecharJanela, moeda, data, dataHora, estrelas, incorporarVideo } from './ui.js';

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
    sb.from('banners').select('*').eq('instituicao_id', inst.id).eq('publico', true).order('ordem')
  ]);
  if (error) return erroTela(error);
  const cat = Object.fromEntries((categorias || []).map((c) => [c.id, c]));
  const lista = cursos.filter((c) => !filtroCategoria || c.categoria_id === filtroCategoria);
  const banner = banners?.[0];
  const faq = inst.faq || [];
  const contato = inst.contato || {};

  app().innerHTML = `<div class="pagina">
    ${b.banner ? `<section class="destaque"><div><h2>${esc(banner?.titulo || 'Aprenda no seu ritmo')}</h2><p>${esc(banner?.texto || 'Cursos online com certificado.')}</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="botao" href="${esc(banner?.link || '#catalogo')}" data-rolar="${banner?.link ? '' : 'catalogo'}">${esc(banner?.botao_texto || 'Ver cursos')}</a>
      ${estado.sessao ? '' : '<a class="botao" style="background:rgba(255,255,255,.18);color:#fff" href="#/entrar">Já sou aluno</a>'}</div></div></section>` : ''}
    ${b.trilhas && categorias?.some((c) => c.trilha) ? `<h2>Trilhas de aprendizagem</h2><div class="grade g3" style="margin-bottom:20px">${categorias.filter((c) => c.trilha).map((c) =>
      `<button class="trilha" style="background:linear-gradient(150deg,${esc(c.cor || 'var(--primaria)')},color-mix(in srgb,${esc(c.cor || 'var(--primaria)')} 50%,#000))" data-categoria="${c.id}">${esc(c.nome)}</button>`).join('')}</div>` : ''}
    ${b.catalogo ? `<section class="cartao" id="catalogo"><h2>Cursos disponíveis</h2>
      <div class="filtros"><button class="filtro" data-categoria="" aria-pressed="${!filtroCategoria}">Todos</button>${(categorias || []).map((c) =>
        `<button class="filtro" data-categoria="${c.id}" aria-pressed="${filtroCategoria === c.id}">${esc(c.nome)}</button>`).join('')}</div>
      ${lista.length ? `<div class="grade g3">${lista.map((c) => cardCurso(c, cat[c.categoria_id], inst.mostrar_precos)).join('')}</div>` : '<div class="vazio">Nenhum curso nesta categoria ainda.</div>'}</section>` : ''}
    ${b.numeros ? `<section class="cartao"><h2>Nossos números</h2><div class="numeros"><div><b>${cursos.length}</b>cursos disponíveis</div><div><b>${categorias?.length || 0}</b>áreas de estudo</div><div><b>${mediaGeral(cursos)}</b>avaliação média</div></div></section>` : ''}
    ${b.faq && faq.length ? `<section class="cartao"><h2>Perguntas frequentes</h2>${faq.map((f) => `<details><summary>${esc(f.pergunta)}</summary><p style="margin:8px 0 0">${esc(f.resposta)}</p></details>`).join('')}</section>` : ''}
    ${b.contato && (contato.whatsapp || contato.email) ? `<section class="cartao"><h2>Fale com a gente</h2><p style="margin:0">${[contato.whatsapp && 'WhatsApp: ' + esc(contato.whatsapp), contato.email && esc(contato.email)].filter(Boolean).join(' · ')}</p></section>` : ''}
    <footer class="rodape"><span>© ${new Date().getFullYear()} ${esc(inst.nome)}</span><span>Plataforma LMS InterfaceBI</span></footer></div>`;

  app().onclick = (e) => {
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
    ${c.descricao || c.resumo ? `<section class="cartao"><h2>Sobre o curso</h2><p style="margin:0;white-space:pre-line">${esc(c.descricao || c.resumo)}</p></section>` : ''}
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
export async function telaPainel() {
  if (precisaLogin('#/painel')) return;
  const uid = estado.usuario.id;
  const { data: mats, error } = await sb.from('matriculas').select('curso_id,cursos(id,nome,banner_path,instituicao_id)').eq('usuario_id', uid).in('status', ['ativa', 'concluida']);
  if (error) return erroTela(error);
  const cursos = mats.map((m) => m.cursos).filter((c) => c && c.instituicao_id === estado.instituicao.id);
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
    <div class="corpo"><div class="barra"><i style="width:${pct[c.id] || 0}%"></i></div><span class="nota">${pct[c.id] || 0}% concluído</span></div></a>`).join('')}</div>`;
}
export async function telaMeusCursos() {
  if (precisaLogin('#/meus-cursos')) return;
  const uid = estado.usuario.id;
  const [{ data: mats, error }, { data: prog }] = await Promise.all([
    sb.from('matriculas').select('cursos(id,nome,banner_path,instituicao_id)').eq('usuario_id', uid).in('status', ['ativa', 'concluida']),
    sb.from('progresso_curso').select('curso_id,percentual').eq('usuario_id', uid)
  ]);
  if (error) return erroTela(error);
  const cursos = mats.map((m) => m.cursos).filter((c) => c && c.instituicao_id === estado.instituicao.id);
  const pct = Object.fromEntries((prog || []).map((p) => [p.curso_id, p.percentual || 0]));
  app().innerHTML = `<div class="pagina"><div class="trilha-nav">Meus cursos</div><h1>Meus cursos</h1>${listaCursos(cursos, pct)}</div>`;
}

// ------------------------------------------------------------------ Sala do curso
async function dadosSala(id) {
  const uid = estado.usuario.id;
  const [{ data: curso, error }, { data: feitas }] = await Promise.all([
    sb.from('cursos').select('id,nome,formato,banner_path,topicos(id,titulo,resumo,ordem,visivel,atividades(id,tipo,titulo,ordem,conclusao,entrega_ate,visivel))').eq('id', id).maybeSingle(),
    sb.from('conclusoes').select('atividade_id').eq('usuario_id', uid)
  ]);
  if (error) throw error;
  if (!curso) return null;
  curso.topicos.sort((a, b) => a.ordem - b.ordem).forEach((t) => t.atividades.sort((a, b) => a.ordem - b.ordem));
  // registra o último acesso (usado no alerta de evasão)
  sb.from('acessos').upsert({ curso_id: id, usuario_id: uid, ultimo_em: new Date().toISOString() }).then(() => {});
  return { curso, feitas: new Set((feitas || []).map((f) => f.atividade_id)) };
}
const contaveis = (t) => t.atividades.filter((a) => a.conclusao !== 'nenhuma' && a.tipo !== 'rotulo');
const pctTopico = (t, feitas) => { const a = contaveis(t); return a.length ? Math.round(a.filter((x) => feitas.has(x.id)).length / a.length * 100) : 0; };

function linhaAtividade(a, cursoId, feitas) {
  const feita = feitas.has(a.id);
  let status = '';
  if (a.conclusao === 'manual') status = `<button class="conclusao ${feita ? 'feita' : ''}" data-concluir="${a.id}">${feita ? icone('check', 14) + 'Feito' : 'Marcar como feito'}</button>`;
  else if (a.conclusao === 'visualizar') status = `<span class="conclusao auto ${feita ? 'feita' : ''}">${feita ? icone('check', 14) + 'Feito: Visualizar' : 'Para fazer: Visualizar'}</span>`;
  else if (a.conclusao === 'nota') status = `<span class="conclusao auto ${feita ? 'feita' : ''}">${feita ? icone('check', 14) + 'Feito: Receber nota' : 'Para fazer: Receber nota'}</span>`;
  return `<div class="atividade">${iconeAtividade(a.tipo)}<div class="tx"><a href="#/sala/${cursoId}/${a.id}">${esc(a.titulo)}</a><small>${TIPOS[a.tipo]?.[0] || a.tipo}${a.entrega_ate ? ' · Entrega: ' + dataHora(a.entrega_ate) : ''}</small></div>${status}</div>`;
}

export async function telaSala(id) {
  if (precisaLogin(`#/sala/${id}`)) return;
  let d;
  try { d = await dadosSala(id); } catch (e) { return erroTela(e); }
  if (!d) { app().innerHTML = '<div class="pagina"><div class="vazio">Você não tem acesso a este curso.</div></div>'; return; }
  const { curso, feitas } = d;
  const topicos = curso.topicos;
  const todas = topicos.flatMap(contaveis);
  const total = todas.length ? Math.round(todas.filter((a) => feitas.has(a.id)).length / todas.length * 100) : 0;
  const [geral, ...demais] = topicos;
  const blocos = curso.formato === 'blocos';

  app().innerHTML = `<div class="pagina"><div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <span>${esc(curso.nome)}</span></div>
    <div class="faixa-curso"${curso.banner_path ? ` style="background-image:linear-gradient(90deg,rgba(0,0,0,.6),rgba(0,0,0,.1)),url('${esc(curso.banner_path)}')"` : ''}><h1>${esc(curso.nome)}</h1></div>
    <div class="cartao" style="display:flex;align-items:center;gap:14px"><span style="flex:1"><b>Seu progresso</b><span class="barra"><i style="width:${total}%"></i></span></span><b style="font-size:22px">${total}%</b></div>
    ${blocos ? `${geral ? `<section class="secao"><header>${esc(geral.titulo)}</header>${geral.resumo ? `<div class="resumo">${esc(geral.resumo)}</div>` : ''}<div>${geral.atividades.map((a) => linhaAtividade(a, id, feitas)).join('')}</div></section>` : ''}
      <div class="blocos">${demais.map((t) => { const p = pctTopico(t, feitas); return `<button class="bloco" data-topico="${t.id}">${p === 100 ? `<span class="feito">${icone('check', 16)}</span>` : ''}<span class="progresso"><span class="anel" style="--v:${p}"><span>${p}</span></span>Progresso %</span><b>${esc(t.titulo)}</b></button>`; }).join('')}</div>`
      : topicos.map((t) => `<section class="secao"><header>${esc(t.titulo)}</header>${t.resumo ? `<div class="resumo">${esc(t.resumo)}</div>` : ''}<div>${t.atividades.map((a) => linhaAtividade(a, id, feitas)).join('') || '<div class="atividade nota">Nenhuma atividade neste tópico.</div>'}</div></section>`).join('')}
  </div>`;

  const aoClicar = async (e) => {
    const bt = e.target.closest('[data-topico],[data-concluir]');
    if (!bt) return;
    if (bt.dataset.topico) {
      const t = topicos.find((x) => x.id === bt.dataset.topico);
      abrirJanela(t.titulo, `${t.resumo ? `<p style="margin-top:0">${esc(t.resumo)}</p>` : ''}<div class="secao" style="margin:0">${t.atividades.map((a) => linhaAtividade(a, id, feitas)).join('') || '<div class="atividade nota">Nenhuma atividade neste tópico.</div>'}</div>`);
      document.getElementById('janela').onclick = (ev) => { if (ev.target.closest('a')) fecharJanela(); else aoClicar(ev); };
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
  let corpo;
  const embed = incorporarVideo(a.url);
  if (embed) corpo = `<iframe class="video" src="${esc(embed)}" title="${esc(a.titulo)}" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  else if (a.tipo === 'video') corpo = '<div class="vazio">O vídeo desta aula ainda não foi configurado pelo professor.</div>';
  else if (a.url) corpo = `<p>${esc(a.descricao || '')}</p><a class="botao" href="${esc(a.url)}" target="_blank" rel="noopener">${icone('url')}Abrir link</a>`;
  else if (a.arquivo_path) {
    const { data: s } = await sb.storage.from('lms-conteudo').createSignedUrl(a.arquivo_path, 3600);
    corpo = s ? `<a class="botao" href="${esc(s.signedUrl)}" target="_blank" rel="noopener">${icone('arquivo')}Baixar arquivo</a>` : '<div class="vazio">Arquivo indisponível.</div>';
  } else if (['tarefa', 'questionario', 'forum', 'escolha', 'h5p'].includes(a.tipo)) {
    corpo = `${a.descricao ? `<p style="white-space:pre-line">${esc(a.descricao)}</p>` : ''}<div class="vazio">${TIPOS[a.tipo][0]} disponível na próxima etapa da plataforma.</div>`;
  } else corpo = `<div style="white-space:pre-line">${esc(a.descricao || 'Sem conteúdo.')}</div>`;

  app().innerHTML = `<div class="pagina"><div class="trilha-nav"><a href="#/meus-cursos">Meus cursos</a> / <a href="#/sala/${cursoId}">${esc(a.cursos?.nome)}</a> / <span>${esc(a.topicos?.titulo)}</span></div>
    <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">${iconeAtividade(a.tipo, 48)}<div><div class="nota">${TIPOS[a.tipo]?.[0]}</div><h1 style="margin:0">${esc(a.titulo)}</h1></div></div>
    ${a.entrega_ate ? `<p class="nota">Data de entrega: ${dataHora(a.entrega_ate)}</p>` : ''}
    <section class="cartao">${a.descricao && (embed || a.tipo === 'video') ? `<p style="margin-top:0;white-space:pre-line">${esc(a.descricao)}</p>` : ''}${corpo}</section>
    <a class="botao secundario" href="#/sala/${cursoId}">Voltar ao curso</a></div>`;
  app().onclick = null;
}
