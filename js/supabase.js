// Conexão com o Supabase (schema lms) e estado global da sessão.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/+esm';

export let sb = null;
export const estado = { instituicao: null, sessao: null, usuario: null, papeis: [] };
export const gestor = () => estado.papeis.some((p) => ['admin', 'coordenador'].includes(p));

export async function conectar() {
  const resposta = await fetch('/api/config');
  const config = await resposta.json();
  if (!resposta.ok) throw new Error(config.erro || 'Não foi possível carregar a configuração.');
  sb = createClient(config.supabaseUrl, config.supabaseAnonKey, { db: { schema: 'lms' } });
  return config;
}

// A instituição é descoberta pelo domínio; sem domínio próprio, usa a instituição padrão da Vercel.
export async function carregarInstituicao(padrao) {
  let { data } = await sb.from('instituicoes').select('*').eq('dominio', location.hostname).maybeSingle();
  if (!data && padrao) ({ data } = await sb.from('instituicoes').select('*').eq('id', padrao).maybeSingle());
  estado.instituicao = data;
  return data;
}

export async function carregarSessao() {
  const { data } = await sb.auth.getSession();
  estado.sessao = data.session;
  estado.usuario = null;
  if (data.session) {
    const u = data.session.user;
    // Quem já tinha conta em outro sistema do projeto ganha o perfil do LMS no primeiro acesso.
    let { data: perfil } = await sb.from('usuarios').select('*').eq('id', u.id).maybeSingle();
    if (!perfil) {
      const nome = u.user_metadata?.nome || u.user_metadata?.full_name || u.email.split('@')[0];
      ({ data: perfil } = await sb.from('usuarios').insert({ id: u.id, nome, email: u.email }).select().single());
    }
    estado.usuario = perfil;
    const { data: papeis } = await sb.from('membros').select('papel').eq('usuario_id', u.id).eq('instituicao_id', estado.instituicao.id).eq('ativo', true);
    estado.papeis = (papeis || []).map((p) => p.papel);
  } else {
    estado.papeis = [];
  }
  return estado.sessao;
}
