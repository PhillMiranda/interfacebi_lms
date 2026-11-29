-- Questionário com tela inicial: tempo limite, limite de tentativas e prazo controlados no banco.
-- Configuração em atividades.config: tempo_limite (min, 0 = sem limite), tentativas (0 = ilimitadas), embaralhar (bool).

create or replace function lms.iniciar_tentativa(p_atividade uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_a record;
  v_aberta record;
  v_feitas int;
  v_limite int;
  v_max int;
  v_numero int;
begin
  if v_uid is null then raise exception 'Faça login' using errcode = '42501'; end if;
  select a.id, a.curso_id, a.abre_em, a.entrega_ate, a.config into v_a from lms.atividades a where a.id = p_atividade and a.tipo = 'questionario';
  if v_a.id is null then raise exception 'Questionário não encontrado'; end if;
  if not lms.matriculado(v_a.curso_id) then raise exception 'Você não está matriculado neste curso' using errcode = '42501'; end if;
  if v_a.abre_em is not null and now() < v_a.abre_em then raise exception 'O questionário ainda não abriu'; end if;
  if v_a.entrega_ate is not null and now() > v_a.entrega_ate then raise exception 'O prazo deste questionário terminou'; end if;
  v_limite := coalesce((v_a.config ->> 'tempo_limite')::int, 0);

  -- retoma tentativa em andamento
  select * into v_aberta from lms.tentativas where atividade_id = p_atividade and usuario_id = v_uid and finalizada_em is null order by numero desc limit 1;
  if v_aberta.id is not null then
    return jsonb_build_object('numero', v_aberta.numero, 'iniciada_em', v_aberta.iniciada_em, 'tempo_limite', v_limite, 'agora', now());
  end if;

  select count(*), coalesce(max(numero), 0) into v_feitas, v_numero from lms.tentativas where atividade_id = p_atividade and usuario_id = v_uid;
  v_max := coalesce((v_a.config ->> 'tentativas')::int, 0);
  if v_max > 0 and v_feitas >= v_max then raise exception 'Você já usou todas as % tentativa(s) permitidas', v_max; end if;

  insert into lms.tentativas (atividade_id, usuario_id, numero, iniciada_em) values (p_atividade, v_uid, v_numero + 1, now());
  return jsonb_build_object('numero', v_numero + 1, 'iniciada_em', now(), 'tempo_limite', v_limite, 'agora', now());
end $$;

create or replace function lms.enviar_tentativa(p_atividade uuid, p_respostas jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_ativ record;
  v_aberta record;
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
  v_limite int;
  v_atrasada boolean := false;
begin
  if v_uid is null then raise exception 'Faça login' using errcode = '42501'; end if;
  select a.id, a.curso_id, a.conclusao, coalesce(a.nota_maxima, 10) as nota_maxima, a.config into v_ativ
  from lms.atividades a where a.id = p_atividade and a.tipo = 'questionario';
  if v_ativ.id is null then raise exception 'Questionário não encontrado'; end if;
  if not lms.matriculado(v_ativ.curso_id) then raise exception 'Você não está matriculado neste curso' using errcode = '42501'; end if;
  v_limite := coalesce((v_ativ.config ->> 'tempo_limite')::int, 0);

  select * into v_aberta from lms.tentativas where atividade_id = p_atividade and usuario_id = v_uid and finalizada_em is null order by numero desc limit 1;
  if v_aberta.id is null then
    -- compatibilidade: sem tentativa iniciada, abre uma agora (respeitando o limite)
    perform lms.iniciar_tentativa(p_atividade);
    select * into v_aberta from lms.tentativas where atividade_id = p_atividade and usuario_id = v_uid and finalizada_em is null order by numero desc limit 1;
  end if;
  -- tolerância de 2 minutos para o envio automático chegar
  if v_limite > 0 and now() > v_aberta.iniciada_em + make_interval(mins => v_limite + 2) then v_atrasada := true; end if;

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
    else
      v_ok := lms.normalizar(v_resp #>> '{}') = lms.normalizar(q.resposta_texto);
      v_certa := q.resposta_texto;
    end if;
    if v_ok then v_pontos := v_pontos + q.valor; v_acertos := v_acertos + 1; end if;
    v_detalhes := v_detalhes || jsonb_build_object('id', q.id, 'correta', v_ok, 'resposta_certa', v_certa, 'explicacao', q.explicacao);
  end loop;

  if v_qtd = 0 then raise exception 'Este questionário ainda não tem questões'; end if;
  v_max := v_ativ.nota_maxima;
  -- envio fora do tempo (além da tolerância) vale zero, como no Moodle sem período de carência
  v_nota := case when v_atrasada then 0 else round(v_pontos / nullif(v_total, 0) * v_max, 2) end;
  v_numero := v_aberta.numero;

  update lms.tentativas set respostas = p_respostas, nota = v_nota, finalizada_em = now() where id = v_aberta.id;

  insert into lms.notas (atividade_id, usuario_id, nota, avaliado_em)
  values (p_atividade, v_uid, v_nota, now())
  on conflict (atividade_id, usuario_id) do update set nota = greatest(lms.notas.nota, excluded.nota), avaliado_em = now();

  if v_ativ.conclusao in ('nota','manual','visualizar') then
    insert into lms.conclusoes (atividade_id, usuario_id) values (p_atividade, v_uid) on conflict do nothing;
  end if;

  return jsonb_build_object('nota', v_nota, 'nota_maxima', v_max, 'acertos', v_acertos, 'total', v_qtd,
                            'tentativa', v_numero, 'fora_do_tempo', v_atrasada, 'detalhes', v_detalhes);
end $$;

grant execute on function lms.iniciar_tentativa(uuid) to authenticated;
revoke execute on function lms.iniciar_tentativa(uuid) from anon;
