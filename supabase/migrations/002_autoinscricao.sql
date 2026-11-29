-- Permite que o aluno se vincule como 'aluno' a uma instituição com vitrine pública ativa
-- (necessário na autoinscrição e na compra feita pela vitrine).
create policy mem_auto_aluno on lms.membros for insert with check (
  usuario_id = auth.uid()
  and papel = 'aluno'
  and exists (select 1 from lms.instituicoes i where i.id = instituicao_id and i.vitrine_ativa and i.ativa)
);
