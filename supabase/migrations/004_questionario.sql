-- Questionário: tipos de questão, entrega das questões sem gabarito e correção no banco.
-- O navegador nunca recebe a resposta certa antes de enviar a tentativa.

alter table lms.questoes drop constraint if exists questoes_tipo_check;
alter table lms.questoes add constraint questoes_tipo_check
  check (tipo in ('multipla','verdadeiro_falso','selecao','numerica','texto','ordenar','dissertativa'));
alter table lms.questoes
  add column if not exists corretas int[],          -- selecao: índices corretos
  add column if not exists resposta_texto text,     -- numerica / texto / ordenar
  add column if not exists dica text,
  add column if not exists explicacao text;

-- Normaliza respostas digitadas: minúsculas, espaços únicos, sem pontuação final
create or replace function lms.normalizar(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(lower(regexp_replace(trim(coalesce(p,'')), '\s+', ' ', 'g')), '[.!?;]+$', '');
$$;

-- Questões de uma atividade, sem gabarito, só para quem está matriculado ou ensina
create or replace function lms.questoes_da_atividade(p_atividade uuid)
returns table (id uuid, tipo text, enunciado text, alternativas jsonb, valor numeric, ordem int, dica text)
language plpgsql stable security definer set search_path = '' as $$
declare v_curso uuid;
begin
  select a.curso_id into v_curso from lms.atividades a where a.id = p_atividade;
  if v_curso is null or not (lms.matriculado(v_curso) or lms.ensina(v_curso)) then
    raise exception 'Sem acesso a esta atividade' using errcode = '42501';
  end if;
  return query
    select q.id, q.tipo, q.enunciado, q.alternativas, q.valor, q.ordem, q.dica
    from lms.questoes q where q.atividade_id = p_atividade order by q.ordem, q.id;
end $$;

-- Recebe as respostas {"<questao_id>": valor}, corrige, grava tentativa, nota e conclusão
create or replace function lms.enviar_tentativa(p_atividade uuid, p_respostas jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_ativ record;
  q record;
  v_resp jsonb;
  v_ok boolean;
  v_total numeric := 0;
  v_pontos numeric := 0;
  v_acertos int := 0;
  v_qtd int := 0;
  v_nota numeric;
  v_max numeric;
  v_numero int;
  v_detalhes jsonb := '[]';
  v_certa text;
begin
  if v_uid is null then raise exception 'Faça login' using errcode = '42501'; end if;
  select a.id, a.curso_id, a.conclusao, coalesce(a.nota_maxima, 10) as nota_maxima into v_ativ
  from lms.atividades a where a.id = p_atividade and a.tipo = 'questionario';
  if v_ativ.id is null then raise exception 'Questionário não encontrado'; end if;
  if not lms.matriculado(v_ativ.curso_id) then raise exception 'Você não está matriculado neste curso' using errcode = '42501'; end if;

  for q in select * from lms.questoes where atividade_id = p_atividade and tipo <> 'dissertativa' order by ordem, id loop
    v_resp := p_respostas -> q.id::text;
    v_qtd := v_qtd + 1;
    v_total := v_total + q.valor;
    v_ok := false;
    if q.tipo in ('multipla','verdadeiro_falso') then
      v_ok := v_resp is not null and jsonb_typeof(v_resp) = 'number' and (v_resp)::int = q.correta;
      v_certa := q.alternativas ->> q.correta;
    elsif q.tipo = 'selecao' then
      v_ok := v_resp is not null and jsonb_typeof(v_resp) = 'array'
        and (select coalesce(array_agg(x::int order by x::int), '{}') from jsonb_array_elements_text(v_resp) x)
          = (select coalesce(array_agg(y order by y), '{}') from unnest(q.corretas) y);
      v_certa := (select string_agg(q.alternativas ->> y, ', ') from unnest(q.corretas) y);
    elsif q.tipo = 'numerica' then
      v_ok := replace(lms.normalizar(v_resp #>> '{}'), ',', '.') = replace(lms.normalizar(q.resposta_texto), ',', '.');
      v_certa := q.resposta_texto;
    else -- texto, ordenar
      v_ok := lms.normalizar(v_resp #>> '{}') = lms.normalizar(q.resposta_texto);
      v_certa := q.resposta_texto;
    end if;
    if v_ok then v_pontos := v_pontos + q.valor; v_acertos := v_acertos + 1; end if;
    v_detalhes := v_detalhes || jsonb_build_object('id', q.id, 'correta', v_ok, 'resposta_certa', v_certa, 'explicacao', q.explicacao);
  end loop;

  if v_qtd = 0 then raise exception 'Este questionário ainda não tem questões'; end if;
  v_max := v_ativ.nota_maxima;
  v_nota := round(v_pontos / nullif(v_total, 0) * v_max, 2);

  select coalesce(max(numero), 0) + 1 into v_numero from lms.tentativas where atividade_id = p_atividade and usuario_id = v_uid;
  insert into lms.tentativas (atividade_id, usuario_id, numero, respostas, nota, finalizada_em)
  values (p_atividade, v_uid, v_numero, p_respostas, v_nota, now());

  -- Vale a maior nota entre as tentativas (padrão do Moodle)
  insert into lms.notas (atividade_id, usuario_id, nota, avaliado_em)
  values (p_atividade, v_uid, v_nota, now())
  on conflict (atividade_id, usuario_id) do update set nota = greatest(lms.notas.nota, excluded.nota), avaliado_em = now();

  if v_ativ.conclusao in ('nota','manual','visualizar') then
    insert into lms.conclusoes (atividade_id, usuario_id) values (p_atividade, v_uid) on conflict do nothing;
  end if;

  return jsonb_build_object('nota', v_nota, 'nota_maxima', v_max, 'acertos', v_acertos, 'total', v_qtd,
                            'tentativa', v_numero, 'detalhes', v_detalhes);
end $$;

grant execute on function lms.questoes_da_atividade(uuid) to authenticated;
grant execute on function lms.enviar_tentativa(uuid, jsonb) to authenticated;
revoke execute on function lms.enviar_tentativa(uuid, jsonb) from anon;
