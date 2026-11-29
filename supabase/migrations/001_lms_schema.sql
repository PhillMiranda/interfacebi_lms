-- =====================================================================
-- LMS InterfaceBI — modelo de dados inicial (MVP)
-- Schema próprio: lms (convenção InterfaceBI: um schema por sistema)
-- Multi-instituição: toda linha pertence a uma instituição e o RLS isola os dados.
-- Segredos (Access Token do Mercado Pago) ficam no Supabase Vault, nunca em tabela aberta.
-- =====================================================================

create schema if not exists lms;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type lms.tipo_instituicao as enum ('escola','cursinho','empresa','universidade');
create type lms.papel as enum ('admin','coordenador','professor','aluno','responsavel');
create type lms.formato_curso as enum ('blocos','topicos');
create type lms.tipo_atividade as enum ('arquivo','url','video','pagina','pasta','livro','tarefa','questionario','forum','escolha','h5p','rotulo');
create type lms.regra_conclusao as enum ('nenhuma','visualizar','manual','nota');
create type lms.metodo_ingresso as enum ('manual','planilha','convite','autoinscricao','compra');
create type lms.status_matricula as enum ('ativa','suspensa','concluida','cancelada');
create type lms.status_envio as enum ('rascunho','enviado','avaliado','devolvido');
create type lms.provedor_pagamento as enum ('mercadopago','stripe','asaas','pagseguro');
create type lms.status_pedido as enum ('pendente','aprovado','recusado','estornado','expirado');

-- ---------------------------------------------------------------------
-- Instituições e pessoas
-- ---------------------------------------------------------------------
create table lms.instituicoes (
  id               uuid primary key default gen_random_uuid(),
  nome             text not null,
  sigla            text,
  tipo             lms.tipo_instituicao not null,
  cor_primaria     text not null default '#0f6cbf',
  logo_path        text,                      -- Storage: bucket lms-marca
  fundo_login_path text,
  dominio          text unique,               -- ex.: ead.aprova.com.br
  subdominio       text unique,               -- ex.: aprova.lms.interfacebi.com.br
  -- vitrine pública
  vitrine_ativa    boolean not null default false,
  pagina_inicial   text not null default 'login' check (pagina_inicial in ('vitrine','login')),
  mostrar_precos   boolean not null default true,
  blocos_vitrine   jsonb not null default '{"banner":true,"trilhas":true,"catalogo":true,"numeros":true,"faq":true,"contato":true}',
  faq              jsonb not null default '[]',
  contato          jsonb not null default '{}',
  ativa            boolean not null default true,
  criado_em        timestamptz not null default now()
);

-- Dados de perfil de cada usuário do Supabase Auth
create table lms.usuarios (
  id          uuid primary key references auth.users(id) on delete cascade,
  nome        text not null,
  email       text not null,
  avatar_path text,
  telefone    text,
  criado_em   timestamptz not null default now()
);

-- Vínculo usuário × instituição (uma pessoa pode estar em várias)
create table lms.membros (
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  usuario_id     uuid not null references lms.usuarios(id) on delete cascade,
  papel          lms.papel not null,
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now(),
  primary key (instituicao_id, usuario_id, papel)
);
create index on lms.membros (usuario_id);

-- Matriz de permissões editável na tela "Perfis de acesso"
create table lms.permissoes (
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  papel          lms.papel not null,
  permissao      text not null,   -- ex.: 'curso.editar', 'curso.publicar', 'notas.lancar', 'pagamentos.configurar'
  permitido      boolean not null default false,
  primary key (instituicao_id, papel, permissao)
);

-- Responsável ↔ aluno (escolas)
create table lms.responsaveis (
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  responsavel_id uuid not null references lms.usuarios(id) on delete cascade,
  aluno_id       uuid not null references lms.usuarios(id) on delete cascade,
  primary key (instituicao_id, responsavel_id, aluno_id)
);

-- ---------------------------------------------------------------------
-- Catálogo e cursos
-- ---------------------------------------------------------------------
create table lms.categorias (
  id             uuid primary key default gen_random_uuid(),
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  pai_id         uuid references lms.categorias(id) on delete set null,
  nome           text not null,
  icone          text,            -- nome do ícone do filtro da vitrine
  cor            text,
  descricao      text,
  ordem          int not null default 0,
  trilha         boolean not null default false   -- aparece no bloco "Trilhas"
);
create index on lms.categorias (instituicao_id);

create table lms.cursos (
  id              uuid primary key default gen_random_uuid(),
  instituicao_id  uuid not null references lms.instituicoes(id) on delete cascade,
  categoria_id    uuid references lms.categorias(id) on delete set null,
  nome            text not null,
  nome_curto      text,
  resumo          text,
  descricao       text,
  aprendizados    text[] not null default '{}',     -- "O que você vai aprender"
  banner_path     text,
  formato         lms.formato_curso not null default 'blocos',
  carga_horaria   int,
  preco           numeric(10,2) not null default 0,
  parcelas_max    int not null default 12,
  dias_acesso     int,                               -- null = sem limite
  visivel         boolean not null default false,
  na_vitrine      boolean not null default false,
  destaque        boolean not null default false,
  e_modelo        boolean not null default false,   -- "Modelos de curso"
  obrigatorio     boolean not null default false,   -- empresas (NR, integração)
  validade_meses  int,                               -- reciclagem de certificado
  inicio_em       timestamptz,
  fim_em          timestamptz,
  importado_de    text,                              -- ex.: 'moodle-mbz'
  criado_por      uuid references lms.usuarios(id),
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);
create index on lms.cursos (instituicao_id, visivel);

-- Professores e monitores do curso
create table lms.curso_equipe (
  curso_id   uuid not null references lms.cursos(id) on delete cascade,
  usuario_id uuid not null references lms.usuarios(id) on delete cascade,
  funcao     text not null default 'professor' check (funcao in ('professor','monitor','coordenador')),
  primary key (curso_id, usuario_id)
);

create table lms.topicos (
  id            uuid primary key default gen_random_uuid(),
  curso_id      uuid not null references lms.cursos(id) on delete cascade,
  titulo        text not null,
  resumo        text,
  imagem_path   text,               -- capa do bloco
  ordem         int not null default 0,
  visivel       boolean not null default true,
  disponivel_em timestamptz          -- agendamento
);
create index on lms.topicos (curso_id, ordem);

create table lms.atividades (
  id             uuid primary key default gen_random_uuid(),
  curso_id       uuid not null references lms.cursos(id) on delete cascade,
  topico_id      uuid not null references lms.topicos(id) on delete cascade,
  tipo           lms.tipo_atividade not null,
  titulo         text not null,
  descricao      text,
  url            text,                -- vídeo, link externo
  provedor_midia text,                -- 'youtube','vimeo','drive','pdf','externo' (detectado pela URL)
  midia_id       text,                -- id do vídeo no provedor
  arquivo_path   text,                -- Storage: bucket lms-conteudo
  config         jsonb not null default '{}',   -- opções específicas do tipo
  ordem          int not null default 0,
  visivel        boolean not null default true,
  conclusao      lms.regra_conclusao not null default 'visualizar',
  abre_em        timestamptz,
  entrega_ate    timestamptz,
  fecha_em       timestamptz,
  nota_maxima    numeric(6,2),
  peso           numeric(6,2) not null default 1,
  criado_em      timestamptz not null default now()
);
create index on lms.atividades (topico_id, ordem);
create index on lms.atividades (curso_id);

-- ---------------------------------------------------------------------
-- Ingresso e matrícula
-- ---------------------------------------------------------------------
create table lms.formas_ingresso (
  id             uuid primary key default gen_random_uuid(),
  curso_id       uuid not null references lms.cursos(id) on delete cascade,
  metodo         lms.metodo_ingresso not null,
  ativo          boolean not null default true,
  codigo_convite text unique,
  vagas          int,
  unique (curso_id, metodo)
);

create table lms.matriculas (
  id          uuid primary key default gen_random_uuid(),
  curso_id    uuid not null references lms.cursos(id) on delete cascade,
  usuario_id  uuid not null references lms.usuarios(id) on delete cascade,
  origem      lms.metodo_ingresso not null,
  pedido_id   uuid,                         -- preenchido quando origem = compra
  status      lms.status_matricula not null default 'ativa',
  inicio_em   timestamptz not null default now(),
  expira_em   timestamptz,
  concluida_em timestamptz,
  unique (curso_id, usuario_id)
);
create index on lms.matriculas (usuario_id);

-- ---------------------------------------------------------------------
-- Progresso, tarefas, questionários, fórum e notas
-- ---------------------------------------------------------------------
create table lms.conclusoes (
  atividade_id uuid not null references lms.atividades(id) on delete cascade,
  usuario_id   uuid not null references lms.usuarios(id) on delete cascade,
  concluida_em timestamptz not null default now(),
  primary key (atividade_id, usuario_id)
);

create table lms.acessos (            -- "Último acesso" e alerta de evasão
  curso_id   uuid not null references lms.cursos(id) on delete cascade,
  usuario_id uuid not null references lms.usuarios(id) on delete cascade,
  ultimo_em  timestamptz not null default now(),
  primary key (curso_id, usuario_id)
);

create table lms.envios (
  id            uuid primary key default gen_random_uuid(),
  atividade_id  uuid not null references lms.atividades(id) on delete cascade,
  usuario_id    uuid not null references lms.usuarios(id) on delete cascade,
  status        lms.status_envio not null default 'rascunho',
  texto         text,
  arquivos      jsonb not null default '[]',   -- caminhos no bucket lms-envios
  enviado_em    timestamptz,
  unique (atividade_id, usuario_id)
);

create table lms.questoes (
  id           uuid primary key default gen_random_uuid(),
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  atividade_id uuid references lms.atividades(id) on delete cascade,  -- null = só no banco de questões
  enunciado    text not null,
  tipo         text not null default 'multipla' check (tipo in ('multipla','verdadeiro_falso','dissertativa')),
  alternativas jsonb not null default '[]',
  correta      int,
  valor        numeric(6,2) not null default 1,
  tags         text[] not null default '{}',
  ordem        int not null default 0
);

create table lms.tentativas (
  id            uuid primary key default gen_random_uuid(),
  atividade_id  uuid not null references lms.atividades(id) on delete cascade,
  usuario_id    uuid not null references lms.usuarios(id) on delete cascade,
  numero        int not null default 1,
  respostas     jsonb not null default '{}',
  nota          numeric(6,2),
  iniciada_em   timestamptz not null default now(),
  finalizada_em timestamptz,
  unique (atividade_id, usuario_id, numero)
);

create table lms.notas (
  atividade_id  uuid not null references lms.atividades(id) on delete cascade,
  usuario_id    uuid not null references lms.usuarios(id) on delete cascade,
  nota          numeric(6,2),
  feedback      text,
  avaliado_por  uuid references lms.usuarios(id),
  avaliado_em   timestamptz not null default now(),
  primary key (atividade_id, usuario_id)
);

create table lms.forum_discussoes (
  id           uuid primary key default gen_random_uuid(),
  atividade_id uuid not null references lms.atividades(id) on delete cascade,
  autor_id     uuid not null references lms.usuarios(id),
  titulo       text not null,
  fixada       boolean not null default false,
  criado_em    timestamptz not null default now()
);

create table lms.forum_mensagens (
  id            uuid primary key default gen_random_uuid(),
  discussao_id  uuid not null references lms.forum_discussoes(id) on delete cascade,
  autor_id      uuid not null references lms.usuarios(id),
  resposta_a    uuid references lms.forum_mensagens(id) on delete cascade,
  texto         text not null,
  criado_em     timestamptz not null default now()
);

create table lms.avaliacoes_curso (
  curso_id   uuid not null references lms.cursos(id) on delete cascade,
  usuario_id uuid not null references lms.usuarios(id) on delete cascade,
  estrelas   int not null check (estrelas between 1 and 5),
  comentario text,
  publicada  boolean not null default true,
  criado_em  timestamptz not null default now(),
  primary key (curso_id, usuario_id)
);

-- ---------------------------------------------------------------------
-- Comunicação e aparência
-- ---------------------------------------------------------------------
create table lms.avisos (
  id             uuid primary key default gen_random_uuid(),
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  curso_id       uuid references lms.cursos(id) on delete cascade,  -- null = site todo
  titulo         text not null,
  texto          text,
  estilo         text not null default 'info' check (estilo in ('info','alerta','urgente')),
  link           text,
  inicio_em      timestamptz not null default now(),
  fim_em         timestamptz
);

create table lms.banners (
  id             uuid primary key default gen_random_uuid(),
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  titulo         text,
  texto          text,
  botao_texto    text,
  link           text,
  imagem_path    text,
  publico        boolean not null default true,    -- vitrine (true) ou página inicial logada (false)
  ordem          int not null default 0,
  ativo          boolean not null default true
);

-- ---------------------------------------------------------------------
-- Certificados
-- ---------------------------------------------------------------------
create table lms.modelos_certificado (
  id             uuid primary key default gen_random_uuid(),
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  nome           text not null,
  fundo_path     text,
  layout         jsonb not null default '[]',  -- campos arrastáveis: {campo, x, y, tamanho, cor}
  padrao         boolean not null default false
);

create table lms.certificados (
  id             uuid primary key default gen_random_uuid(),
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  curso_id       uuid not null references lms.cursos(id) on delete cascade,
  usuario_id     uuid not null references lms.usuarios(id) on delete cascade,
  modelo_id      uuid references lms.modelos_certificado(id),
  codigo         text not null unique default upper(substr(md5(gen_random_uuid()::text),1,10)),
  carga_horaria  int,
  emitido_em     timestamptz not null default now(),
  valido_ate     date,
  pdf_path       text,
  unique (curso_id, usuario_id)
);

-- ---------------------------------------------------------------------
-- Pagamentos (adaptador por provedor; Mercado Pago no MVP)
-- ---------------------------------------------------------------------
create table lms.integracoes_pagamento (
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  provedor       lms.provedor_pagamento not null,
  public_key     text,                -- pode ir ao navegador (checkout transparente / Bricks)
  segredo_id     uuid,                -- id do Access Token em vault.secrets; só Edge Functions leem
  webhook_segredo_id uuid,            -- chave de assinatura do webhook, também no Vault
  sandbox        boolean not null default true,
  ativo          boolean not null default false,
  verificado_em  timestamptz,
  primary key (instituicao_id, provedor)
);

create table lms.cupons (
  id             uuid primary key default gen_random_uuid(),
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  codigo         text not null,
  percentual     numeric(5,2) check (percentual between 0 and 100),
  valor_fixo     numeric(10,2),
  curso_id       uuid references lms.cursos(id) on delete cascade,
  usos_max       int,
  usos           int not null default 0,
  valido_ate     timestamptz,
  unique (instituicao_id, codigo)
);

create table lms.pedidos (
  id             uuid primary key default gen_random_uuid(),
  instituicao_id uuid not null references lms.instituicoes(id) on delete cascade,
  curso_id       uuid not null references lms.cursos(id),
  usuario_id     uuid not null references lms.usuarios(id),
  provedor       lms.provedor_pagamento not null,
  provedor_ref   text,                -- id do pagamento no provedor
  metodo         text check (metodo in ('pix','cartao','boleto')),
  valor          numeric(10,2) not null,
  desconto       numeric(10,2) not null default 0,
  cupom_id       uuid references lms.cupons(id),
  parcelas       int not null default 1,
  status         lms.status_pedido not null default 'pendente',
  pago_em        timestamptz,
  criado_em      timestamptz not null default now(),
  unique (provedor, provedor_ref)
);
alter table lms.matriculas add constraint matriculas_pedido_fk foreign key (pedido_id) references lms.pedidos(id);

-- ---------------------------------------------------------------------
-- Funções de apoio ao RLS
-- ---------------------------------------------------------------------
create or replace function lms.eh_membro(p_inst uuid) returns boolean
language sql stable security definer set search_path = lms as $$
  select exists (select 1 from lms.membros where instituicao_id = p_inst and usuario_id = auth.uid() and ativo);
$$;

create or replace function lms.tem_papel(p_inst uuid, p_papeis lms.papel[]) returns boolean
language sql stable security definer set search_path = lms as $$
  select exists (select 1 from lms.membros where instituicao_id = p_inst and usuario_id = auth.uid() and ativo and papel = any(p_papeis));
$$;

create or replace function lms.pode(p_inst uuid, p_permissao text) returns boolean
language sql stable security definer set search_path = lms as $$
  select lms.tem_papel(p_inst, array['admin']::lms.papel[])
      or exists (select 1 from lms.membros m join lms.permissoes p
                   on p.instituicao_id = m.instituicao_id and p.papel = m.papel
                 where m.instituicao_id = p_inst and m.usuario_id = auth.uid() and m.ativo
                   and p.permissao = p_permissao and p.permitido);
$$;

create or replace function lms.inst_do_curso(p_curso uuid) returns uuid
language sql stable security definer set search_path = lms as $$
  select instituicao_id from lms.cursos where id = p_curso;
$$;

create or replace function lms.matriculado(p_curso uuid) returns boolean
language sql stable security definer set search_path = lms as $$
  select exists (select 1 from lms.matriculas where curso_id = p_curso and usuario_id = auth.uid()
                   and status in ('ativa','concluida') and (expira_em is null or expira_em > now()));
$$;

create or replace function lms.ensina(p_curso uuid) returns boolean
language sql stable security definer set search_path = lms as $$
  select exists (select 1 from lms.curso_equipe where curso_id = p_curso and usuario_id = auth.uid())
      or lms.pode(lms.inst_do_curso(p_curso), 'curso.editar');
$$;

-- Validação pública de certificado sem expor a tabela
create or replace function lms.validar_certificado(p_codigo text)
returns table (aluno text, curso text, instituicao text, carga_horaria int, emitido_em timestamptz, valido_ate date)
language sql stable security definer set search_path = lms as $$
  select u.nome, c.nome, i.nome, ce.carga_horaria, ce.emitido_em, ce.valido_ate
  from lms.certificados ce join lms.usuarios u on u.id = ce.usuario_id
  join lms.cursos c on c.id = ce.curso_id join lms.instituicoes i on i.id = ce.instituicao_id
  where ce.codigo = upper(p_codigo);
$$;

-- Progresso do aluno no curso (%), usado no painel, nos blocos e no acompanhamento
create or replace view lms.progresso_curso with (security_invoker = true) as
select m.curso_id, m.usuario_id,
       count(a.id) filter (where a.conclusao <> 'nenhuma') as total,
       count(co.atividade_id) as concluidas,
       round(100.0 * count(co.atividade_id) / nullif(count(a.id) filter (where a.conclusao <> 'nenhuma'),0)) as percentual
from lms.matriculas m
join lms.atividades a on a.curso_id = m.curso_id and a.visivel
left join lms.conclusoes co on co.atividade_id = a.id and co.usuario_id = m.usuario_id
group by m.curso_id, m.usuario_id;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table lms.instituicoes          enable row level security;
alter table lms.usuarios              enable row level security;
alter table lms.membros               enable row level security;
alter table lms.permissoes            enable row level security;
alter table lms.responsaveis          enable row level security;
alter table lms.categorias            enable row level security;
alter table lms.cursos                enable row level security;
alter table lms.curso_equipe          enable row level security;
alter table lms.topicos               enable row level security;
alter table lms.atividades            enable row level security;
alter table lms.formas_ingresso       enable row level security;
alter table lms.matriculas            enable row level security;
alter table lms.conclusoes            enable row level security;
alter table lms.acessos               enable row level security;
alter table lms.envios                enable row level security;
alter table lms.questoes              enable row level security;
alter table lms.tentativas            enable row level security;
alter table lms.notas                 enable row level security;
alter table lms.forum_discussoes      enable row level security;
alter table lms.forum_mensagens       enable row level security;
alter table lms.avaliacoes_curso      enable row level security;
alter table lms.avisos                enable row level security;
alter table lms.banners               enable row level security;
alter table lms.modelos_certificado   enable row level security;
alter table lms.certificados          enable row level security;
alter table lms.integracoes_pagamento enable row level security;
alter table lms.cupons                enable row level security;
alter table lms.pedidos               enable row level security;

-- Instituição: dados de marca e vitrine são públicos (login e vitrine precisam deles)
create policy inst_publica on lms.instituicoes for select using (ativa);
create policy inst_admin   on lms.instituicoes for update using (lms.pode(id,'identidade.editar'));

create policy usu_proprio on lms.usuarios for all using (id = auth.uid()) with check (id = auth.uid());
create policy usu_colegas on lms.usuarios for select using (
  exists (select 1 from lms.membros a join lms.membros b on a.instituicao_id = b.instituicao_id
          where a.usuario_id = auth.uid() and b.usuario_id = lms.usuarios.id));

create policy mem_ver    on lms.membros for select using (usuario_id = auth.uid() or lms.pode(instituicao_id,'matriculas.gerenciar'));
create policy mem_gestao on lms.membros for all using (lms.pode(instituicao_id,'matriculas.gerenciar'));

create policy perm_ver    on lms.permissoes for select using (lms.eh_membro(instituicao_id));
create policy perm_gestao on lms.permissoes for all using (lms.tem_papel(instituicao_id, array['admin']::lms.papel[]));

create policy resp_ver on lms.responsaveis for select using (responsavel_id = auth.uid() or lms.pode(instituicao_id,'matriculas.gerenciar'));

create policy cat_publica on lms.categorias for select using (true);
create policy cat_gestao  on lms.categorias for all using (lms.pode(instituicao_id,'curso.editar'));

-- Curso: visível na vitrine, para matriculados, para a equipe e para gestores
create policy cur_ver on lms.cursos for select using (
  (na_vitrine and visivel and exists (select 1 from lms.instituicoes i where i.id = instituicao_id and i.vitrine_ativa))
  or (visivel and lms.matriculado(id))
  or lms.ensina(id));
create policy cur_gestao on lms.cursos for all using (lms.pode(instituicao_id,'curso.editar'));

create policy eq_ver    on lms.curso_equipe for select using (lms.matriculado(curso_id) or lms.ensina(curso_id));
create policy eq_gestao on lms.curso_equipe for all using (lms.pode(lms.inst_do_curso(curso_id),'curso.editar'));

-- Tópicos aparecem na vitrine (só o título, como "Conteúdo do curso"); atividades só para matriculados
create policy top_ver on lms.topicos for select using (
  lms.ensina(curso_id) or (visivel and (disponivel_em is null or disponivel_em <= now()) and
  (lms.matriculado(curso_id) or exists (select 1 from lms.cursos c where c.id = curso_id and c.na_vitrine and c.visivel))));
create policy top_gestao on lms.topicos for all using (lms.ensina(curso_id));

create policy atv_ver on lms.atividades for select using (
  lms.ensina(curso_id) or (visivel and lms.matriculado(curso_id) and (abre_em is null or abre_em <= now())));
create policy atv_gestao on lms.atividades for all using (lms.ensina(curso_id));

create policy ing_ver    on lms.formas_ingresso for select using (true);
create policy ing_gestao on lms.formas_ingresso for all using (lms.pode(lms.inst_do_curso(curso_id),'matriculas.gerenciar'));

-- Matrícula por compra é criada só pela Edge Function do webhook (service role)
create policy mat_ver on lms.matriculas for select using (usuario_id = auth.uid() or lms.ensina(curso_id));
create policy mat_gestao on lms.matriculas for all using (lms.pode(lms.inst_do_curso(curso_id),'matriculas.gerenciar'));
create policy mat_auto on lms.matriculas for insert with check (
  usuario_id = auth.uid() and origem in ('autoinscricao','convite')
  and exists (select 1 from lms.formas_ingresso f where f.curso_id = matriculas.curso_id and f.metodo = matriculas.origem and f.ativo));

create policy con_aluno on lms.conclusoes for all using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy con_prof  on lms.conclusoes for select using (lms.ensina((select curso_id from lms.atividades where id = atividade_id)));

create policy ace_aluno on lms.acessos for all using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy ace_prof  on lms.acessos for select using (lms.ensina(curso_id));

create policy env_aluno on lms.envios for all using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy env_prof  on lms.envios for select using (lms.ensina((select curso_id from lms.atividades where id = atividade_id)));

-- Questões: o aluno nunca lê a coluna "correta" direto; a correção roda em Edge Function
create policy que_prof on lms.questoes for all using (lms.pode(instituicao_id,'curso.editar'));

create policy ten_aluno on lms.tentativas for select using (usuario_id = auth.uid());
create policy ten_prof  on lms.tentativas for select using (lms.ensina((select curso_id from lms.atividades where id = atividade_id)));

create policy not_aluno on lms.notas for select using (usuario_id = auth.uid());
create policy not_resp  on lms.notas for select using (exists (select 1 from lms.responsaveis r where r.responsavel_id = auth.uid() and r.aluno_id = notas.usuario_id));
create policy not_prof  on lms.notas for all using (lms.ensina((select curso_id from lms.atividades where id = atividade_id)));

create policy fd_ver on lms.forum_discussoes for select using (
  (select lms.matriculado(a.curso_id) or lms.ensina(a.curso_id) from lms.atividades a where a.id = atividade_id));
create policy fd_criar on lms.forum_discussoes for insert with check (
  autor_id = auth.uid() and (select lms.matriculado(a.curso_id) or lms.ensina(a.curso_id) from lms.atividades a where a.id = atividade_id));
create policy fm_ver on lms.forum_mensagens for select using (
  exists (select 1 from lms.forum_discussoes d join lms.atividades a on a.id = d.atividade_id
          where d.id = discussao_id and (lms.matriculado(a.curso_id) or lms.ensina(a.curso_id))));
create policy fm_criar on lms.forum_mensagens for insert with check (
  autor_id = auth.uid() and exists (select 1 from lms.forum_discussoes d join lms.atividades a on a.id = d.atividade_id
          where d.id = discussao_id and (lms.matriculado(a.curso_id) or lms.ensina(a.curso_id))));

create policy ava_publica on lms.avaliacoes_curso for select using (publicada);
create policy ava_aluno   on lms.avaliacoes_curso for all using (usuario_id = auth.uid()) with check (usuario_id = auth.uid() and lms.matriculado(curso_id));

create policy avi_ver on lms.avisos for select using (
  (inicio_em <= now() and (fim_em is null or fim_em > now()))
  and (case when curso_id is null then lms.eh_membro(instituicao_id) else lms.matriculado(curso_id) or lms.ensina(curso_id) end));
create policy avi_gestao on lms.avisos for all using (lms.pode(instituicao_id,'avisos.publicar'));

create policy ban_ver on lms.banners for select using (ativo and (publico or lms.eh_membro(instituicao_id)));
create policy ban_gestao on lms.banners for all using (lms.pode(instituicao_id,'identidade.editar'));

create policy mc_ver on lms.modelos_certificado for select using (lms.eh_membro(instituicao_id));
create policy mc_gestao on lms.modelos_certificado for all using (lms.pode(instituicao_id,'identidade.editar'));

create policy cer_aluno on lms.certificados for select using (usuario_id = auth.uid() or lms.pode(instituicao_id,'relatorios.ver'));

-- Integração de pagamento: só admin vê a configuração; o token em si está no Vault
create policy pag_admin on lms.integracoes_pagamento for all using (lms.pode(instituicao_id,'pagamentos.configurar'));

create policy cup_gestao on lms.cupons for all using (lms.pode(instituicao_id,'pagamentos.configurar'));

-- Pedido é criado e atualizado pela Edge Function; o aluno só lê os seus
create policy ped_aluno on lms.pedidos for select using (usuario_id = auth.uid());
create policy ped_admin on lms.pedidos for select using (lms.pode(instituicao_id,'relatorios.ver'));

-- ---------------------------------------------------------------------
-- Permissões padrão ao criar uma instituição
-- ---------------------------------------------------------------------
create or replace function lms.permissoes_padrao() returns trigger
language plpgsql security definer set search_path = lms as $$
begin
  insert into lms.permissoes (instituicao_id, papel, permissao, permitido)
  select new.id, p.papel::lms.papel, p.permissao, true
  from (values
    ('coordenador','curso.editar'),('coordenador','curso.publicar'),('coordenador','notas.lancar'),
    ('coordenador','relatorios.ver'),('coordenador','matriculas.gerenciar'),('coordenador','avisos.publicar'),
    ('professor','notas.lancar'),('professor','avisos.publicar')
  ) as p(papel, permissao);
  return new;
end $$;
create trigger trg_permissoes_padrao after insert on lms.instituicoes
for each row execute function lms.permissoes_padrao();

-- Atualiza "atualizado_em" dos cursos
create or replace function lms.tocar_atualizado() returns trigger language plpgsql set search_path = '' as $$
begin new.atualizado_em = now(); return new; end $$;
create trigger trg_cursos_atualizado before update on lms.cursos
for each row execute function lms.tocar_atualizado();

-- Cadastro no Auth compartilhado: o front do LMS envia options.data = { app: 'lms', nome: '...' }.
-- Com app = 'lms', os gatilhos dos outros sistemas (ex.: exigência de CPF do food) ignoram o cadastro.
create or replace function lms.novo_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'app', '') <> 'lms' then
    return new;
  end if;
  insert into lms.usuarios (id, nome, email)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger lms_novo_usuario after insert on auth.users
for each row execute function lms.novo_usuario();

create or replace function lms.sincronizar_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then
    update lms.usuarios set email = new.email where id = new.id;
  end if;
  return new;
end $$;
create trigger lms_sincronizar_email after update of email on auth.users
for each row execute function lms.sincronizar_email();

-- Expor o schema na API: Settings › API › Exposed schemas → adicionar "lms"
grant usage on schema lms to anon, authenticated;
grant select on all tables in schema lms to anon, authenticated;
grant insert, update, delete on all tables in schema lms to authenticated;
grant execute on all functions in schema lms to anon, authenticated;
