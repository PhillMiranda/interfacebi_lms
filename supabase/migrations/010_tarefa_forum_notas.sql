-- Tarefa (envio e correção), fórum e relatórios de notas.

-- ---------------------------------------------------------------- Arquivos enviados pelos alunos
-- Caminho: <curso_id>/<atividade_id>/<usuario_id>/<arquivo>
insert into storage.buckets (id, name, public, file_size_limit)
values ('lms-envios', 'lms-envios', false, 52428800)
on conflict (id) do nothing;

create or replace function lms.dono_do_envio(p_nome text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(p_nome, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_nome, '/', 3)::uuid end;
$$;

create policy lms_envio_ler on storage.objects for select to authenticated
  using (bucket_id = 'lms-envios' and (lms.dono_do_envio(name) = auth.uid() or lms.ensina(lms.curso_do_arquivo(name))));
create policy lms_envio_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'lms-envios' and lms.dono_do_envio(name) = auth.uid() and lms.matriculado(lms.curso_do_arquivo(name)));
create policy lms_envio_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'lms-envios' and lms.dono_do_envio(name) = auth.uid());

-- O professor muda o status do envio ao corrigir (ex.: 'avaliado', 'devolvido')
create policy env_prof_atualizar on lms.envios for update
  using (lms.ensina((select a.curso_id from lms.atividades a where a.id = atividade_id)));

-- ---------------------------------------------------------------- Participantes (só para quem ensina)
create or replace function lms.participantes(p_curso uuid)
returns table (id uuid, nome text, email text, papel text, ultimo_acesso timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not lms.ensina(p_curso) then raise exception 'Sem acesso' using errcode = '42501'; end if;
  return query
    select u.id, u.nome, u.email, 'estudante'::text, ac.ultimo_em
    from lms.matriculas m join lms.usuarios u on u.id = m.usuario_id
    left join lms.acessos ac on ac.curso_id = m.curso_id and ac.usuario_id = m.usuario_id
    where m.curso_id = p_curso and m.status in ('ativa','concluida')
    union all
    select u.id, u.nome, u.email, e.funcao, null::timestamptz
    from lms.curso_equipe e join lms.usuarios u on u.id = e.usuario_id
    where e.curso_id = p_curso
    order by 4 desc, 2;
end $$;

-- ---------------------------------------------------------------- Fórum: listas com o nome dos autores (sem e-mail)
create or replace function lms.forum_discussoes_lista(p_atividade uuid)
returns table (id uuid, titulo text, autor_id uuid, autor_nome text, fixada boolean, criado_em timestamptz, respostas bigint, ultima_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_curso uuid;
begin
  select a.curso_id into v_curso from lms.atividades a where a.id = p_atividade;
  if v_curso is null or not (lms.matriculado(v_curso) or lms.ensina(v_curso)) then raise exception 'Sem acesso' using errcode = '42501'; end if;
  return query
    select d.id, d.titulo, d.autor_id, u.nome, d.fixada, d.criado_em,
           greatest(count(m.id) - 1, 0), max(coalesce(m.criado_em, d.criado_em))
    from lms.forum_discussoes d join lms.usuarios u on u.id = d.autor_id
    left join lms.forum_mensagens m on m.discussao_id = d.id
    where d.atividade_id = p_atividade
    group by d.id, u.nome
    order by d.fixada desc, max(coalesce(m.criado_em, d.criado_em)) desc;
end $$;

create or replace function lms.forum_mensagens_lista(p_discussao uuid)
returns table (id uuid, autor_id uuid, autor_nome text, autor_professor boolean, texto text, resposta_a uuid, criado_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_curso uuid;
begin
  select a.curso_id into v_curso from lms.forum_discussoes d join lms.atividades a on a.id = d.atividade_id where d.id = p_discussao;
  if v_curso is null or not (lms.matriculado(v_curso) or lms.ensina(v_curso)) then raise exception 'Sem acesso' using errcode = '42501'; end if;
  return query
    select m.id, m.autor_id, u.nome,
           exists (select 1 from lms.curso_equipe e where e.curso_id = v_curso and e.usuario_id = m.autor_id)
             or exists (select 1 from lms.membros b join lms.cursos c on c.instituicao_id = b.instituicao_id where c.id = v_curso and b.usuario_id = m.autor_id and b.papel in ('admin','coordenador','professor')),
           m.texto, m.resposta_a, m.criado_em
    from lms.forum_mensagens m join lms.usuarios u on u.id = m.autor_id
    where m.discussao_id = p_discussao order by m.criado_em;
end $$;

-- Moderação: o autor apaga o que escreveu; quem ensina apaga e fixa qualquer discussão
create policy fd_apagar on lms.forum_discussoes for delete
  using (autor_id = auth.uid() or lms.ensina((select a.curso_id from lms.atividades a where a.id = atividade_id)));
create policy fd_fixar on lms.forum_discussoes for update
  using (lms.ensina((select a.curso_id from lms.atividades a where a.id = atividade_id)));
create policy fm_apagar on lms.forum_mensagens for delete
  using (autor_id = auth.uid() or exists (select 1 from lms.forum_discussoes d join lms.atividades a on a.id = d.atividade_id where d.id = discussao_id and lms.ensina(a.curso_id)));

grant execute on function lms.participantes(uuid) to authenticated;
grant execute on function lms.forum_discussoes_lista(uuid) to authenticated;
grant execute on function lms.forum_mensagens_lista(uuid) to authenticated;
