# LMS InterfaceBI

Ambiente de aprendizagem multi-instituição, com a experiência do Moodle 4 (Painel, Meus cursos, curso em tópicos ou blocos, atividades com conclusão) e visual moderno, responsivo e com tema claro/escuro.

**Stack:** HTML, CSS e JavaScript puro (ES modules, sem build) · Supabase (Postgres, Auth, RLS, Storage) · Vercel.

## Estrutura

```
index.html            casca da aplicação (rotas por hash)
css/estilo.css        estilos globais (variáveis em português)
js/app.js             inicialização, topo, tema e rotas
js/supabase.js        conexão (schema lms), instituição e sessão
js/telas.js           vitrine, curso público, entrar/cadastro, painel, meus cursos, sala, atividade
js/editor.js          editor de texto rico (imagens, vídeos, destaque, HTML)
js/atividades.js      tarefa, avaliação, fórum, notas e participantes
js/admin.js           administração do site
js/edicao.js          modo de edição, configurações do curso, novo curso e editor de questões
js/ui.js              utilitários de interface
api/config.js         entrega a configuração pública a partir das variáveis da Vercel
supabase/migrations/  schema lms, políticas e dados de demonstração
```

## Variáveis de ambiente (Vercel)

| Variável | Valor |
| --- | --- |
| `SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_ANON_KEY` | chave publishable (pública; o acesso é protegido por RLS) |
| `LMS_INSTITUICAO_PADRAO` | id da instituição usada quando o domínio não tem instituição própria |

Nenhuma chave fica no código. Segredos de pagamento ficam no Supabase Vault e só Edge Functions os leem.

## Banco de dados

- Schema próprio `lms` no projeto compartilhado. Em **Settings › API › Exposed schemas**, inclua `lms`.
- O cadastro envia `app: 'lms'` nos metadados do Auth. Assim, os gatilhos de outros sistemas do projeto (como a exigência de CPF) ignoram o cadastro, e o gatilho `lms.novo_usuario` cria o perfil.
- Cada instituição é encontrada pelo domínio (`instituicoes.dominio`); sem domínio próprio, vale `LMS_INSTITUICAO_PADRAO`.

## Conteúdo de teste

`005_conteudo_pense_ead.sql` cria os cursos **Matemática: números e frações** (do Super Cérebro, 74 questões) e **Inglês Básico 1** (copiado do schema `pingles` do Pense Inglês, 28 questões). Os áudios do Pense Inglês não foram trazidos.

## Curso InterfaceOficina na prática

`012_curso_interfaceoficina.sql` cria o curso oficial do InterfaceOficina (categoria **Sistemas InterfaceBI**): 5 seções, 25 atividades — vídeos narrados e pílulas sem áudio (MP4), livros ilustrados, 5 interativos (mapa mental, checklist de implantação, jogo "Onde fica?", simulador de OS e desafio de fechamento de caixa), questionários, tarefas, fórum e enquetes.

- Mídia e interativos ficam em `cursos/interfaceoficina/` e são publicados junto com o LMS (`/cursos/...`).
- A migração é gerada por `cursos/interfaceoficina/gerar_curso.py` (edite o gerador, não o SQL) e recria o curso se ele já existir.
- Atividade **Vídeo** aceita arquivo `.mp4`/`.webm` (do próprio LMS ou https), tocado no player nativo.
- Atividade **Interativo** (antigo H5P) aceita também páginas em `/cursos/...html`, que crescem com o conteúdo.

## Rodar localmente

```
npm i -g vercel
vercel dev
```

## Etapas

- [x] Schema, RLS e dados de demonstração
- [x] Vitrine, página de venda, login/cadastro, painel, meus cursos, sala (blocos/tópicos), atividades de conteúdo com conclusão
- [x] Modo de edição do professor: tópicos e atividades (adicionar, editar, ocultar, mover, excluir), vídeo por URL, upload de arquivo, configurações do curso, novo curso e editor de questões
- [x] Questionário com correção no banco (múltipla escolha, V/F, seleção, numérica, texto, ordenar palavras)
- [x] Adicionar conteúdo por seção, editor de texto rico, área de texto e mídia na página, duplicar atividade
- [x] Aparência do curso: banner, cor, boas-vindas, progresso, imagem e cor por bloco, avisos
- [x] Seletor de atividades no padrão Moodle (21 tipos, abas e busca) com Livro, Pasta, Videoconferência, Escolha e H5P
- [x] Tarefa (envio de arquivos/texto, prazo, avaliação com nota e feedback), fórum, relatório de notas (aluno e turma, CSV) e participantes
- [ ] Lição, Glossário, Wiki, Pesquisa, Base de dados, SCORM, LTI
- [x] Administração do site: visão geral, identidade, vitrine/banners/FAQ/contato, categorias, usuários e matrícula em lote, perfis de acesso, credenciais de pagamento no Vault
- [ ] Pagamento Mercado Pago no próprio app (checkout transparente + webhook)
- [ ] Certificados com editor de layout e validação pública
- [ ] Importação de cursos do Moodle (.mbz)
