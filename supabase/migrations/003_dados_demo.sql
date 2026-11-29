-- Instituição de demonstração (cursinho) com vitrine, categorias, cursos, tópicos e atividades.
-- Pode ser removida depois com: delete from lms.instituicoes where nome = 'Pré-Vest Aprova (demo)';
do $$
declare
  v_inst uuid; v_exatas uuid; v_natureza uuid; v_redacao uuid;
  v_mat uuid; v_red uuid; v_bio uuid;
  v_t0 uuid; v_t1 uuid; v_t2 uuid; v_t3 uuid;
begin
  insert into lms.instituicoes (nome, sigla, tipo, cor_primaria, vitrine_ativa, pagina_inicial, mostrar_precos, faq, contato)
  values ('Pré-Vest Aprova (demo)', 'PA', 'cursinho', '#d9480f', true, 'vitrine', true,
    '[{"pergunta":"Os cursos têm certificado?","resposta":"Sim. Ao concluir, o certificado é emitido com código de validação."},
      {"pergunta":"Posso fazer mais de um curso?","resposta":"Sim, quantos quiser ao mesmo tempo."},
      {"pergunta":"Como pago?","resposta":"Pix, cartão em até 12x ou boleto, pelo Mercado Pago."}]',
    '{"whatsapp":"(21) 99999-0000","email":"contato@aprova.exemplo"}')
  returning id into v_inst;

  insert into lms.banners (instituicao_id, titulo, texto, botao_texto, ordem)
  values (v_inst, 'Sua aprovação começa aqui', 'Cursos online para ENEM e vestibulares, com simulados e certificado.', 'Ver cursos', 0);

  insert into lms.categorias (instituicao_id, nome, icone, cor, ordem, trilha) values (v_inst, 'Exatas', 'escolha', '#0f6cbf', 1, true) returning id into v_exatas;
  insert into lms.categorias (instituicao_id, nome, icone, cor, ordem, trilha) values (v_inst, 'Natureza', 'h5p', '#0e7c6b', 2, true) returning id into v_natureza;
  insert into lms.categorias (instituicao_id, nome, icone, cor, ordem, trilha) values (v_inst, 'Redação', 'pagina', '#a03fb0', 3, true) returning id into v_redacao;

  -- Curso pago (compra)
  insert into lms.cursos (instituicao_id, categoria_id, nome, resumo, descricao, aprendizados, formato, carga_horaria, preco, dias_acesso, visivel, na_vitrine, destaque)
  values (v_inst, v_exatas, 'Matemática ENEM', 'Os temas que mais caem, com listas comentadas.',
    'Porcentagem, estatística, geometria e probabilidade com foco no ENEM. Videoaulas curtas, apostilas e questionários para fixar.',
    array['Os temas que mais caem no ENEM','Resolver questões com estratégia','Ler gráficos e tabelas com segurança','Medir sua evolução em simulados'],
    'blocos', 40, 297, 365, true, true, true) returning id into v_mat;
  insert into lms.formas_ingresso (curso_id, metodo) values (v_mat, 'compra');
  insert into lms.topicos (curso_id, titulo, resumo, ordem) values (v_mat, 'Geral', 'Avisos, plano de ensino e canal de dúvidas.', 0) returning id into v_t0;
  insert into lms.topicos (curso_id, titulo, resumo, ordem) values (v_mat, 'Porcentagem e juros', 'Aumentos, descontos e juros simples e compostos.', 1);
  insert into lms.topicos (curso_id, titulo, resumo, ordem) values (v_mat, 'Estatística', 'Média, moda, mediana e leitura de gráficos.', 2);
  insert into lms.topicos (curso_id, titulo, resumo, ordem) values (v_mat, 'Geometria plana', 'Áreas, perímetros e semelhança.', 3);

  -- Curso pago (compra)
  insert into lms.cursos (instituicao_id, categoria_id, nome, resumo, descricao, aprendizados, formato, carga_horaria, preco, dias_acesso, visivel, na_vitrine)
  values (v_inst, v_redacao, 'Redação nota mil', 'As cinco competências na prática.',
    'Estrutura do texto dissertativo-argumentativo, repertório sociocultural e proposta de intervenção, com correção individual.',
    array['As cinco competências do ENEM','Montar um repertório que funciona','Escrever uma proposta de intervenção completa'],
    'topicos', 24, 197, 365, true, true) returning id into v_red;
  insert into lms.formas_ingresso (curso_id, metodo) values (v_red, 'compra');
  insert into lms.topicos (curso_id, titulo, ordem) values (v_red, 'Competências 1 e 2', 1), (v_red, 'Competência 3', 2), (v_red, 'Competências 4 e 5', 3);

  -- Curso gratuito (autoinscrição) com conteúdo completo para testar a sala
  insert into lms.cursos (instituicao_id, categoria_id, nome, resumo, descricao, aprendizados, formato, carga_horaria, preco, visivel, na_vitrine)
  values (v_inst, v_natureza, 'Biologia: genética', 'Leis de Mendel, heredogramas e biotecnologia.',
    'Curso gratuito de introdução à genética para o ENEM. Leia os resumos, acesse os links e marque cada atividade como feita.',
    array['Aplicar a 1ª e a 2ª Lei de Mendel','Interpretar heredogramas','Entender as aplicações da biotecnologia'],
    'blocos', 12, 0, true, true) returning id into v_bio;
  insert into lms.formas_ingresso (curso_id, metodo) values (v_bio, 'autoinscricao');

  insert into lms.topicos (curso_id, titulo, resumo, ordem) values (v_bio, 'Comece por aqui', 'Boas-vindas e como o curso funciona.', 0) returning id into v_t0;
  insert into lms.topicos (curso_id, titulo, resumo, ordem) values (v_bio, 'Leis de Mendel', 'Dominância, segregação e cruzamentos.', 1) returning id into v_t1;
  insert into lms.topicos (curso_id, titulo, resumo, ordem) values (v_bio, 'Heredogramas', 'Como ler e resolver heredogramas.', 2) returning id into v_t2;
  insert into lms.topicos (curso_id, titulo, resumo, ordem) values (v_bio, 'Biotecnologia', 'DNA recombinante, transgênicos e clonagem.', 3) returning id into v_t3;

  insert into lms.atividades (curso_id, topico_id, tipo, titulo, descricao, conclusao, ordem) values
    (v_bio, v_t0, 'pagina', 'Boas-vindas', 'Seja bem-vindo! Este curso tem três blocos. Em cada um, leia o resumo, acesse os materiais e marque como feito.', 'visualizar', 1),
    (v_bio, v_t0, 'forum', 'Avisos', 'Canal de avisos do professor.', 'nenhuma', 2),
    (v_bio, v_t1, 'pagina', 'Resumo: 1ª Lei de Mendel', 'Cada característica é determinada por um par de fatores que se separam na formação dos gametas.', 'visualizar', 1),
    (v_bio, v_t1, 'pagina', 'Resumo: 2ª Lei de Mendel', 'Os fatores para duas ou mais características se distribuem de forma independente nos gametas.', 'visualizar', 2),
    (v_bio, v_t1, 'pagina', 'Exercícios de cruzamento', 'Resolva os cruzamentos Aa x Aa e AaBb x AaBb e confira as proporções 3:1 e 9:3:3:1.', 'manual', 3),
    (v_bio, v_t2, 'pagina', 'Como ler um heredograma', 'Quadrados são homens, círculos são mulheres; símbolos preenchidos indicam quem tem a característica.', 'visualizar', 1),
    (v_bio, v_t2, 'video', 'Videoaula: heredogramas', 'Cole a URL do vídeo (YouTube, Vimeo ou Drive) no painel do professor.', 'manual', 2),
    (v_bio, v_t3, 'url', 'Leitura: Biotecnologia', 'Material de referência sobre biotecnologia.', 'visualizar', 1),
    (v_bio, v_t3, 'questionario', 'Questionário final', 'Cinco questões sobre todo o curso.', 'nota', 2);
  update lms.atividades set url = 'https://pt.wikipedia.org/wiki/Biotecnologia' where topico_id = v_t3 and tipo = 'url';
end $$;
