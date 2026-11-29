-- Novos tipos: videoconferência e escolha (enquete). Livro e pasta guardam capítulos/arquivos em atividades.config.
alter type lms.tipo_atividade add value if not exists 'videoconferencia';

create table if not exists lms.escolha_respostas (
  atividade_id  uuid not null references lms.atividades(id) on delete cascade,
  usuario_id    uuid not null references lms.usuarios(id) on delete cascade,
  opcao         int not null,
  respondido_em timestamptz not null default now(),
  primary key (atividade_id, usuario_id)
);
alter table lms.escolha_respostas enable row level security;

create policy esc_aluno on lms.escolha_respostas for all
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid() and lms.matriculado((select a.curso_id from lms.atividades a where a.id = atividade_id)));
create policy esc_prof on lms.escolha_respostas for select
  using (lms.ensina((select a.curso_id from lms.atividades a where a.id = atividade_id)));
grant select, insert, update, delete on lms.escolha_respostas to authenticated;

-- Totais por opção, sem expor quem votou
create or replace function lms.resultado_escolha(p_atividade uuid)
returns table (opcao int, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare v_curso uuid;
begin
  select a.curso_id into v_curso from lms.atividades a where a.id = p_atividade;
  if v_curso is null or not (lms.matriculado(v_curso) or lms.ensina(v_curso)) then
    raise exception 'Sem acesso' using errcode = '42501';
  end if;
  return query select r.opcao, count(*) from lms.escolha_respostas r where r.atividade_id = p_atividade group by r.opcao;
end $$;
grant execute on function lms.resultado_escolha(uuid) to authenticated;
