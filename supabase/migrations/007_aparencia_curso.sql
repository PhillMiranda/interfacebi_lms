-- Personalização da página do curso e imagens públicas (banners, capas de bloco, imagens do editor).

alter table lms.cursos
  add column if not exists cor_destaque text,                      -- cor própria do curso (sobrepõe a da instituição)
  add column if not exists boas_vindas text,                       -- HTML exibido no topo da sala
  add column if not exists mostrar_progresso boolean not null default true;

alter table lms.topicos
  add column if not exists cor text;                               -- cor da faixa do bloco

-- Bucket público para imagens de layout. Caminho: <curso_id>/<arquivo>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lms-publico', 'lms-publico', true, 10485760, array['image/png','image/jpeg','image/webp','image/gif','image/svg+xml'])
on conflict (id) do nothing;

create policy lms_publico_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'lms-publico' and lms.ensina(lms.curso_do_arquivo(name)));
create policy lms_publico_alterar on storage.objects for update to authenticated
  using (bucket_id = 'lms-publico' and lms.ensina(lms.curso_do_arquivo(name)));
create policy lms_publico_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'lms-publico' and lms.ensina(lms.curso_do_arquivo(name)));
