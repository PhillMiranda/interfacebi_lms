-- Fase do professor: arquivos do curso no Storage e edição de questões por quem ensina o curso.

-- Bucket privado. Caminho dos arquivos: <curso_id>/<nome-do-arquivo>
insert into storage.buckets (id, name, public, file_size_limit)
values ('lms-conteudo', 'lms-conteudo', false, 52428800)
on conflict (id) do nothing;

-- Curso dono do arquivo, lido da primeira pasta do caminho (nulo se não for um uuid)
create or replace function lms.curso_do_arquivo(p_nome text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(p_nome, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_nome, '/', 1)::uuid end;
$$;

create policy lms_arquivo_ler on storage.objects for select to authenticated
  using (bucket_id = 'lms-conteudo' and (lms.matriculado(lms.curso_do_arquivo(name)) or lms.ensina(lms.curso_do_arquivo(name))));
create policy lms_arquivo_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'lms-conteudo' and lms.ensina(lms.curso_do_arquivo(name)));
create policy lms_arquivo_alterar on storage.objects for update to authenticated
  using (bucket_id = 'lms-conteudo' and lms.ensina(lms.curso_do_arquivo(name)));
create policy lms_arquivo_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'lms-conteudo' and lms.ensina(lms.curso_do_arquivo(name)));

-- Professor do curso (curso_equipe) também monta as questões dos questionários do seu curso
create policy que_professor on lms.questoes for all
  using (lms.ensina((select a.curso_id from lms.atividades a where a.id = atividade_id)))
  with check (lms.ensina((select a.curso_id from lms.atividades a where a.id = atividade_id)));

grant execute on function lms.ensina(uuid) to authenticated;
