-- Painel administrativo: resumo, usuários, matrícula em lote, credenciais de pagamento (Vault) e imagens da instituição.

-- ---------------------------------------------------------------- Imagens da instituição: lms-publico/inst-<id>/...
create or replace function lms.inst_do_arquivo(p_nome text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(p_nome, '/', 1) ~ '^inst-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then substr(split_part(p_nome, '/', 1), 6)::uuid end;
$$;
create policy lms_inst_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'lms-publico' and lms.pode(lms.inst_do_arquivo(name), 'identidade.editar'));
create policy lms_inst_alterar on storage.objects for update to authenticated
  using (bucket_id = 'lms-publico' and lms.pode(lms.inst_do_arquivo(name), 'identidade.editar'));
create policy lms_inst_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'lms-publico' and lms.pode(lms.inst_do_arquivo(name), 'identidade.editar'));

-- ---------------------------------------------------------------- Resumo da instituição
create or replace function lms.admin_resumo(p_inst uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (lms.pode(p_inst, 'relatorios.ver') or lms.pode(p_inst, 'matriculas.gerenciar')) then raise exception 'Sem acesso' using errcode = '42501'; end if;
  return jsonb_build_object(
    'cursos', (select count(*) from lms.cursos where instituicao_id = p_inst),
    'publicados', (select count(*) from lms.cursos where instituicao_id = p_inst and visivel),
    'estudantes', (select count(distinct m.usuario_id) from lms.matriculas m join lms.cursos c on c.id = m.curso_id where c.instituicao_id = p_inst and m.status = 'ativa'),
    'matriculas_30d', (select count(*) from lms.matriculas m join lms.cursos c on c.id = m.curso_id where c.instituicao_id = p_inst and m.inicio_em > now() - interval '30 days'),
    'ativos_7d', (select count(distinct a.usuario_id) from lms.acessos a join lms.cursos c on c.id = a.curso_id where c.instituicao_id = p_inst and a.ultimo_em > now() - interval '7 days'),
    'em_risco', (select count(*) from lms.matriculas m join lms.cursos c on c.id = m.curso_id
                 left join lms.acessos a on a.curso_id = m.curso_id and a.usuario_id = m.usuario_id
                 where c.instituicao_id = p_inst and m.status = 'ativa' and coalesce(a.ultimo_em, m.inicio_em) < now() - interval '7 days'),
    'equipe', (select count(distinct usuario_id) from lms.membros where instituicao_id = p_inst and papel in ('admin','coordenador','professor') and ativo),
    'vendas_30d', (select coalesce(sum(valor - desconto), 0) from lms.pedidos where instituicao_id = p_inst and status = 'aprovado' and pago_em > now() - interval '30 days'),
    'por_curso', (select coalesce(jsonb_agg(x order by x->>'nome'), '[]') from (
        select jsonb_build_object('id', c.id, 'nome', c.nome, 'visivel', c.visivel,
          'alunos', (select count(*) from lms.matriculas m where m.curso_id = c.id and m.status = 'ativa'),
          'progresso', (select round(avg(p.percentual)) from lms.progresso_curso p where p.curso_id = c.id)) x
        from lms.cursos c where c.instituicao_id = p_inst) s)
  );
end $$;

-- ---------------------------------------------------------------- Usuários da instituição (membros + matriculados)
create or replace function lms.admin_usuarios(p_inst uuid)
returns table (id uuid, nome text, email text, papeis text[], ativo boolean, cursos bigint, ultimo_acesso timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not lms.pode(p_inst, 'matriculas.gerenciar') then raise exception 'Sem acesso' using errcode = '42501'; end if;
  return query
    with pessoas as (
      select usuario_id from lms.membros where instituicao_id = p_inst
      union select m.usuario_id from lms.matriculas m join lms.cursos c on c.id = m.curso_id where c.instituicao_id = p_inst
    )
    select u.id, u.nome, u.email,
      coalesce((select array_agg(b.papel::text order by b.papel) from lms.membros b where b.instituicao_id = p_inst and b.usuario_id = u.id), '{}'),
      coalesce((select bool_or(b.ativo) from lms.membros b where b.instituicao_id = p_inst and b.usuario_id = u.id), true),
      (select count(*) from lms.matriculas m join lms.cursos c on c.id = m.curso_id where c.instituicao_id = p_inst and m.usuario_id = u.id),
      (select max(a.ultimo_em) from lms.acessos a join lms.cursos c on c.id = a.curso_id where c.instituicao_id = p_inst and a.usuario_id = u.id)
    from pessoas p join lms.usuarios u on u.id = p.usuario_id
    order by u.nome;
end $$;

-- Garante o perfil do LMS para uma conta existente do Auth (por e-mail)
create or replace function lms.garantir_usuario(p_email text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_meta jsonb;
begin
  select id, raw_user_meta_data into v_id, v_meta from auth.users where lower(email) = lower(trim(p_email));
  if v_id is null then return null; end if;
  insert into lms.usuarios (id, nome, email)
  values (v_id, coalesce(nullif(trim(v_meta ->> 'nome'), ''), nullif(trim(v_meta ->> 'full_name'), ''), split_part(p_email, '@', 1)), lower(trim(p_email)))
  on conflict (id) do nothing;
  return v_id;
end $$;
revoke execute on function lms.garantir_usuario(text) from public, anon, authenticated;

create or replace function lms.admin_adicionar_usuario(p_inst uuid, p_email text, p_papel lms.papel) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not lms.pode(p_inst, 'matriculas.gerenciar') then raise exception 'Sem acesso' using errcode = '42501'; end if;
  if p_papel = 'admin' and not lms.tem_papel(p_inst, array['admin']::lms.papel[]) then raise exception 'Só administradores criam outros administradores'; end if;
  v_id := lms.garantir_usuario(p_email);
  if v_id is null then raise exception 'Não existe conta com o e-mail %. Peça para a pessoa se cadastrar e tente de novo.', p_email; end if;
  insert into lms.membros (instituicao_id, usuario_id, papel) values (p_inst, v_id, p_papel)
  on conflict (instituicao_id, usuario_id, papel) do update set ativo = true;
  return v_id;
end $$;

-- Matrícula em lote por e-mail (uma linha de resultado por e-mail)
create or replace function lms.admin_matricular(p_curso uuid, p_emails text[])
returns table (email text, resultado text)
language plpgsql security definer set search_path = '' as $$
declare v_inst uuid; v_email text; v_id uuid;
begin
  v_inst := lms.inst_do_curso(p_curso);
  if v_inst is null or not lms.pode(v_inst, 'matriculas.gerenciar') then raise exception 'Sem acesso' using errcode = '42501'; end if;
  foreach v_email in array p_emails loop
    v_email := lower(trim(v_email));
    continue when v_email = '' or v_email is null;
    v_id := lms.garantir_usuario(v_email);
    if v_id is null then email := v_email; resultado := 'sem conta'; return next; continue; end if;
    insert into lms.membros (instituicao_id, usuario_id, papel) values (v_inst, v_id, 'aluno') on conflict do nothing;
    insert into lms.matriculas (curso_id, usuario_id, origem) values (p_curso, v_id, 'manual')
    on conflict (curso_id, usuario_id) do update set status = 'ativa';
    email := v_email; resultado := 'matriculado'; return next;
  end loop;
end $$;

-- ---------------------------------------------------------------- Credenciais de pagamento (token no Vault)
create or replace function lms.salvar_credenciais_pagamento(p_inst uuid, p_provedor lms.provedor_pagamento, p_public_key text, p_access_token text, p_sandbox boolean)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_seg uuid;
begin
  if not lms.pode(p_inst, 'pagamentos.configurar') then raise exception 'Sem acesso' using errcode = '42501'; end if;
  select segredo_id into v_seg from lms.integracoes_pagamento where instituicao_id = p_inst and provedor = p_provedor;
  if nullif(trim(p_access_token), '') is not null then
    if v_seg is null then
      v_seg := vault.create_secret(trim(p_access_token), 'lms_' || p_inst || '_' || p_provedor, 'Access token de pagamento do LMS');
    else
      perform vault.update_secret(v_seg, trim(p_access_token));
    end if;
  end if;
  insert into lms.integracoes_pagamento (instituicao_id, provedor, public_key, segredo_id, sandbox, ativo, verificado_em)
  values (p_inst, p_provedor, nullif(trim(p_public_key), ''), v_seg, p_sandbox, false, null)
  on conflict (instituicao_id, provedor) do update
    set public_key = excluded.public_key, segredo_id = excluded.segredo_id, sandbox = excluded.sandbox, ativo = false, verificado_em = null;
  return lms.status_pagamento(p_inst);
end $$;

-- Situação das integrações sem revelar o token (só os 4 últimos caracteres)
create or replace function lms.status_pagamento(p_inst uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not lms.pode(p_inst, 'pagamentos.configurar') then raise exception 'Sem acesso' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'provedor', i.provedor, 'public_key', i.public_key, 'sandbox', i.sandbox, 'ativo', i.ativo, 'verificado_em', i.verificado_em,
      'token_final', (select right(s.decrypted_secret, 4) from vault.decrypted_secrets s where s.id = i.segredo_id)))
    from lms.integracoes_pagamento i where i.instituicao_id = p_inst), '[]');
end $$;

grant execute on function lms.admin_resumo(uuid) to authenticated;
grant execute on function lms.admin_usuarios(uuid) to authenticated;
grant execute on function lms.admin_adicionar_usuario(uuid, text, lms.papel) to authenticated;
grant execute on function lms.admin_matricular(uuid, text[]) to authenticated;
grant execute on function lms.salvar_credenciais_pagamento(uuid, lms.provedor_pagamento, text, text, boolean) to authenticated;
grant execute on function lms.status_pagamento(uuid) to authenticated;
revoke execute on function lms.salvar_credenciais_pagamento(uuid, lms.provedor_pagamento, text, text, boolean) from anon;

-- ---------------------------------------------------------------- Proteção do papel de administrador
-- Coordenadores gerenciam usuários, mas só administradores criam, alteram ou removem administradores.
create or replace function lms.proteger_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_inst uuid := coalesce(new.instituicao_id, old.instituicao_id);
begin
  if auth.uid() is null then return coalesce(new, old); end if;  -- migrações e service role
  if (tg_op <> 'INSERT' and old.papel = 'admin') or (tg_op <> 'DELETE' and new.papel = 'admin') then
    if not lms.tem_papel(v_inst, array['admin']::lms.papel[]) then
      raise exception 'Só administradores podem alterar o papel de administrador' using errcode = '42501';
    end if;
    if tg_op = 'DELETE' and old.usuario_id = auth.uid() then
      raise exception 'Você não pode remover o seu próprio papel de administrador';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger trg_proteger_admin before insert or update or delete on lms.membros
for each row execute function lms.proteger_admin();
