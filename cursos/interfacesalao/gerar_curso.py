# Gera supabase/migrations/013_curso_interfacesalao.sql com o curso "InterfaceSalão na prática".
# Os arquivos de mídia e os interativos ficam em /cursos/interfacesalao (publicados junto com o LMS).
# Uso: python3 cursos/interfacesalao/gerar_curso.py
import json, os

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(AQUI, "..", "..", "supabase", "migrations", "013_curso_interfacesalao.sql")
R = "/cursos/interfacesalao"


def q(t):
    return "null" if t is None else "'" + str(t).replace("'", "''") + "'"


def img(nome, alt):
    return f'<p><img src="{R}/img/{nome}.webp" alt="{alt}"></p>'


def video(nome, alt=""):
    return f'<video src="{R}/videos/{nome}.mp4" poster="{R}/img/poster-{nome}.webp" controls playsinline preload="metadata" title="{alt}"></video>'


def dica(t):
    return f'<div class="dica-io"><strong>Dica de salão:</strong> {t}</div>'


def destaque(t):
    return f'<div class="destaque-io">{t}</div>'


# ───────────────────────────── curso ─────────────────────────────
CURSO = {
    "nome": "InterfaceSalão na prática",
    "nome_curto": "InterfaceSalão",
    "resumo": "Do primeiro acesso ao caixa fechado: configure o salão, cadastre a equipe e os serviços, atenda a agenda e confira os números.",
    "descricao": "Curso oficial do InterfaceSalão, o sistema da InterfaceBI para salões de beleza, barbearias e estúdios. Em quatro blocos — configurações iniciais, cadastros, lançamentos e relatórios e conferências — você aprende com vídeos narrados, pílulas de 20 segundos, livros ilustrados com as telas do sistema, um mapa mental, um simulador de atendimento, um desafio de fechamento de caixa, questionários com correção na hora e atividades práticas.",
    "aprendizados": ["Deixar o salão pronto para o primeiro horário, com a página para as clientes marcarem sozinhas",
                     "Cadastrar profissionais com expediente, comissão ou aluguel de cadeira, serviços e produtos",
                     "Agendar, aprovar pedidos da página, enviar lembretes e conduzir o atendimento até o recebimento",
                     "Vender no caixa, lançar despesas, sangrias e suprimentos",
                     "Fechar o caixa do dia e entender o Financeiro, as comissões e os relatórios"],
    "carga": 8,
}

BOAS_VINDAS = f"""<h2>Bem-vinda ao salão! ✂️</h2>
<p>Este curso foi feito para quem faz o salão acontecer: dona ou dono, recepção, profissionais e financeiro. Cada bloco tem <strong>vídeo, leitura ilustrada, uma atividade interativa, um teste rápido e uma prática no sistema</strong>. Comece pelo mapa mental para ver o sistema inteiro numa tela.</p>
<p>Os vídeos e as telas usam o <strong>Studio Demonstração</strong>: o administrador Jorge Ramos, as profissionais Ana Paula Ribeiro e Carla Mendes e a cliente Denise Miranda. Os telefones aparecem embaçados de propósito.</p>"""

# ───────────────────────────── blocos ─────────────────────────────
B = []

# 0. Comece por aqui
B.append({"titulo": "Comece por aqui", "resumo": "Um mapa do sistema, o guia para deixar na recepção e o espaço para tirar dúvidas.", "ativ": [
    {"tipo": "h5p", "titulo": "Mapa mental: o InterfaceSalão inteiro numa tela", "url": f"{R}/interativos/mapa-mental.html",
     "descricao": "Toque em cada item para ver para que serve e onde fica no menu. Os quatro ramos são os quatro blocos do curso."},
    {"tipo": "url", "titulo": "Guia rápido em PDF (para imprimir e deixar na recepção)", "url": f"{R}/docs/guia-rapido-interfacesalao.pdf",
     "descricao": "Duas páginas: onde fica cada coisa, o caminho do atendimento e a conta da gaveta no fechamento do caixa."},
    {"tipo": "escolha", "titulo": "Qual é o seu papel no salão?", "conclusao": "manual",
     "descricao": "<p>Conte para a gente quem está fazendo o curso. Assim o resultado mostra a turma.</p>",
     "config": {"opcoes": ["Dona, dono ou administrador", "Recepção", "Profissional (cabelo, unhas, estética, barbearia…)", "Financeiro"], "resultado": "apos", "mudar": True}},
    {"tipo": "forum", "titulo": "Dúvidas sobre o sistema", "conclusao": "nenhuma",
     "descricao": "Travou em alguma tela? Pergunte aqui. Quem já passou pela mesma situação ajuda, e a equipe da InterfaceBI acompanha."},
]})

# 1. Configurações iniciais
CAP_CONFIG = [
    ("Identificação e contato", img("config-identificacao", "Configurações, aba Identificação") +
     "<p>Em <strong>Administração › Configurações › Identificação</strong> ficam o nome do salão, a razão social e o CNPJ. O nome aparece na página do salão, no menu, nas mensagens e nos recibos. Ali também está o <strong>endereço da página do salão</strong>.</p>"
     "<p>Na aba <strong>Contato e endereço</strong>, telefone, WhatsApp, e-mail e endereço — o CEP preenche a rua sozinho.</p>"
     + destaque("Use o WhatsApp que a recepção atende: é o número que as clientes veem na página.")),
    ("Agenda", img("config-agenda", "Configurações, aba Agenda") +
     "<p>A aba <strong>Agenda</strong> define:</p><ul><li><strong>Fuso horário</strong> do salão.</li>"
     "<li>A faixa que a grade mostra (por exemplo, das 08:00 às 20:00). O expediente de cada profissional fica na ficha dela.</li>"
     "<li><strong>Horários de X em X minutos</strong>: de quanto em quanto tempo a página oferece horários.</li>"
     "<li>A <strong>mensagem de confirmação</strong> do WhatsApp, com variáveis como {{cliente}}, {{data}}, {{hora}} e {{link}}. Com o {{link}}, a cliente confirma sozinha.</li></ul>"
     + dica("uma mensagem curta, com o nome da cliente e o horário, é lida até o fim.")),
    ("Identidade visual", img("config-visual", "Configurações, aba Identidade visual") +
     "<p>Envie a logo principal (para fundo claro) e, se quiser, uma versão para o menu escuro. Escolha uma paleta pronta — InterfaceBI, Salão, Nude, Barbearia… — ou as suas cores. O sistema, os recibos e a página do salão passam a ter a sua cara.</p>"
     "<p>A marca própria faz parte dos planos que incluem esse recurso; se a aba não aparecer, veja em <strong>Configurações › Plano</strong>.</p>"),
    ("Segurança e seus dados", "<p>Em <strong>Segurança</strong>, defina depois de quanto tempo parado o sistema desconecta. Dois minutos antes aparece um aviso para continuar. Na recepção, isso evita que alguém use o login de outra pessoa.</p>"
     "<p>Em <strong>Seus dados</strong>, o administrador baixa uma planilha com tudo o que o salão guardou no sistema. Guarde em lugar seguro: ela tem dados pessoais das clientes.</p>"),
    ("Usuários e perfis", img("usuarios-convite", "Convite de usuário") +
     "<p>Em <strong>Administração › Usuários</strong>, toque em <strong>Convidar</strong>. A pessoa recebe um e-mail para criar a própria senha. O perfil define o que ela vê:</p>"
     "<table><tr><th>Perfil</th><th>O que faz</th></tr><tr><td>Administrador</td><td>Tudo, inclusive configurações, usuários e auditoria</td></tr>"
     "<tr><td>Recepção</td><td>Agenda de todos, clientes, lembretes, caixa e vendas</td></tr>"
     "<tr><td>Profissional</td><td>A própria agenda, as clientes e a própria comissão (quando o acesso está ligado ao cadastro dela)</td></tr>"
     "<tr><td>Financeiro</td><td>Caixa, financeiro, despesas, comissões e relatórios</td></tr></table>"
     + destaque("Cada pessoa com o próprio login. É assim que a auditoria mostra quem fez cada coisa.")),
    ("A página do salão", img("pagina", "Página do salão: link e regras do agendamento") +
     "<p>Em <strong>Administração › Página do salão</strong> está o <strong>link para divulgar</strong> (bio do Instagram, status do WhatsApp, Google) e as <strong>regras do agendamento</strong>:</p>"
     "<ul><li>Se as clientes podem marcar pela página.</li><li><strong>Aprovar cada pedido</strong> antes de entrar na agenda — o horário fica reservado como “Aguardando aprovação”.</li>"
     "<li>Antecedência mínima, por quantos dias a agenda fica aberta e até quando a cliente cancela sozinha.</li></ul>"
     "<p>Ali também se escolhe o que as clientes veem: quais profissionais e quais serviços aparecem na página.</p>"
     + video("pagina-do-salao", "Página do salão")),
]
B.append({"titulo": "Configurações iniciais", "cor": "#7b5cff", "imagem": f"{R}/img/capa-configuracoes.webp",
          "resumo": "Deixe o salão pronto para o primeiro horário: dados, agenda, visual, equipe e a página para as clientes marcarem.", "ativ": [
    {"tipo": "video", "titulo": "Vídeo: primeiros passos no InterfaceSalão", "url": f"{R}/videos/primeiros-passos.mp4",
     "descricao": "Entrar, conhecer a tela inicial, configurar o salão, cadastrar um serviço e convidar a equipe."},
    {"tipo": "livro", "titulo": "Livro: configurando o salão, aba por aba", "config": {"capitulos": [{"titulo": t, "conteudo": c} for t, c in CAP_CONFIG]},
     "descricao": "Seis capítulos curtos, com as telas do sistema."},
    {"tipo": "h5p", "titulo": "Checklist de implantação", "url": f"{R}/interativos/checklist-implantacao.html",
     "descricao": "Marque cada passo quando fizer no sistema. Ao chegar em 100%, seu salão está pronto para o primeiro horário."},
    {"tipo": "questionario", "titulo": "Teste: configurações iniciais", "nota": 10, "conclusao": "nota",
     "descricao": "6 questões com correção na hora. Vale a maior nota.", "config": {"tentativas": 0}, "questoes": [
        ("multipla", "Onde se escreve a mensagem de confirmação que vai pelo WhatsApp?", ["Identificação", "Configurações › Agenda", "Identidade visual", "Usuários"], 1, "A mensagem de confirmação e suas variáveis ficam na aba Agenda das Configurações."),
        ("verdadeiro_falso", "Incluindo {{link}} na mensagem de confirmação, a cliente consegue confirmar o horário sozinha.", None, 0, "O link abre a confirmação; quando ela confirma, a agenda muda sozinha."),
        ("multipla", "A recepcionista não deve ver o resultado financeiro do mês. Qual perfil ela deve ter?", ["Administrador", "Recepção", "Financeiro", "Profissional"], 1, "O perfil Recepção agenda, atende e vende, mas não vê o Financeiro."),
        ("selecao", "O que se define na Página do salão? (marque todas)", ["Se cada pedido precisa ser aprovado", "Antecedência mínima para marcar", "Quais serviços aparecem para as clientes", "A comissão das profissionais"], [0, 1, 2], "A comissão fica no cadastro do profissional e do serviço."),
        ("verdadeiro_falso", "Para a equipe usar o sistema, o administrador cria a senha de cada pessoa e passa por mensagem.", None, 1, "Cada pessoa recebe um convite por e-mail e cria a própria senha."),
        ("multipla", "Com a aprovação de pedidos ligada, como fica o horário que a cliente pediu pela página?", ["Some até alguém aprovar", "Fica reservado como “Aguardando aprovação”", "Entra direto como Confirmado", "Vai para o e-mail do salão"], 1, "O horário fica guardado para ela e aparece no Início para aprovar ou recusar."),
    ]},
    {"tipo": "tarefa", "titulo": "Prática: o seu salão configurado", "nota": 10, "conclusao": "manual",
     "descricao": "<p>No seu InterfaceSalão:</p><ol><li>Preencha Identificação e Contato e endereço.</li><li>Ajuste a aba Agenda e escreva a mensagem de confirmação com {{link}}.</li><li>Convide uma pessoa da equipe com o perfil certo.</li></ol><p>Envie um print da aba <strong>Agenda</strong> e escreva, em uma frase, qual perfil você deu para quem convidou e por quê.</p>",
     "config": {"envio_texto": True, "envio_arquivo": True, "max_arquivos": 3}},
]})

# 2. Cadastros
CAP_CAD = [
    ("A ordem certa", "<p>A agenda trabalha sozinha quando os cadastros estão bem feitos. A ordem que funciona:</p>"
     "<ol><li><strong>Serviços</strong> — com duração e preço: a duração define o tamanho do horário na agenda.</li>"
     "<li><strong>Profissionais</strong> — com expediente, serviços que faz e comissão (ou aluguel de cadeira).</li>"
     "<li><strong>Produtos</strong> — os de venda e os de uso interno, com estoque mínimo.</li>"
     "<li><strong>Clientes</strong> — podem nascer no próprio agendamento, ou se cadastrar sozinhas pela página.</li></ol>"
     + destaque("Sem expediente, a profissional não tem horários livres na página do salão.")),
    ("Serviços e preços", img("servicos", "Ficha de serviço") +
     "<p>Nome, categoria, <strong>duração</strong> e <strong>preço</strong>. Ligue <strong>Mostrar “a partir de”</strong> quando o valor final depende do cabelo ou do comprimento. A descrição aparece na página do salão.</p>"
     "<p>Também por serviço: se está <strong>disponível no agendamento on-line</strong> e, se quiser, uma <strong>comissão própria</strong> que vale no lugar da comissão da profissional.</p>"),
    ("Profissionais", img("profissionais", "Ficha de profissional") +
     "<p>Nome como aparece para as clientes, telefone, especialidades, apresentação e foto para a página. Em <strong>Remuneração</strong>: comissão sobre serviços, comissão sobre produtos e <strong>aluguel da cadeira</strong> (descontado do que ela tem a receber).</p>"
     "<p>Em <strong>Agenda</strong>: a cor na grade, se aparece na página do salão e se está ativa. Depois, o <strong>Expediente</strong> (uma linha por período — para o almoço, duas faixas no mesmo dia) e os <strong>Serviços que faz</strong>.</p>"
     + dica("quem aluga a cadeira costuma ficar com 100% de comissão e pagar o aluguel fixo.")),
    ("Produtos e estoque", img("produtos", "Ficha de produto com estoque") +
     "<p>Nome, marca, código, preço de venda, custo e <strong>estoque mínimo</strong>. Marque <strong>Material de uso interno</strong> para o que o salão gasta e não vende (esmalte da manicure, por exemplo).</p>"
     "<p>Na ficha, os botões <strong>Entrada</strong>, <strong>Saída</strong> e <strong>Ajustar</strong> movimentam o estoque, com histórico. Cada venda baixa o estoque sozinha e o produto no mínimo ganha o aviso <strong>Repor</strong>.</p>"),
    ("Clientes", img("clientes", "Ficha da cliente") +
     "<p>Nome, nascimento, <strong>celular (WhatsApp)</strong>, e-mail, CPF, foto e as <strong>preferências e cuidados</strong> (alergias a produto, a cor de sempre…). Na ficha estão os botões Agendar, WhatsApp e Nova venda, e o histórico de visitas.</p>"
     "<p>O filtro <strong>Origem</strong> separa as clientes que se cadastraram pela página das cadastradas no salão.</p>"
     + destaque("O celular é para onde vão o lembrete e a confirmação. Confira sempre que a cliente voltar.") + video("pilula-cliente-nova", "Pílula: cliente nova")),
]
B.append({"titulo": "Cadastros", "cor": "#0f9d7a", "imagem": f"{R}/img/capa-cadastros.webp",
          "resumo": "Serviços, profissionais com expediente e comissão, produtos e clientes: o que cada cadastro faz a agenda fazer sozinha.", "ativ": [
    {"tipo": "video", "titulo": "Pílula: cliente nova em 20 segundos", "url": f"{R}/videos/pilula-cliente-nova.mp4",
     "descricao": "Sem áudio, com legendas. Um cadastro completo, do botão redondo à ficha pronta."},
    {"tipo": "livro", "titulo": "Livro: os cadastros que fazem a agenda trabalhar sozinha", "config": {"capitulos": [{"titulo": t, "conteudo": c} for t, c in CAP_CAD]},
     "descricao": "Cinco capítulos, com as telas de cada cadastro."},
    {"tipo": "h5p", "titulo": "Jogo: onde fica no sistema?", "url": f"{R}/interativos/onde-fica.html",
     "descricao": "12 situações do dia a dia. Diga em qual área do sistema cada uma se resolve. Sequência de acertos vale bônus!"},
    {"tipo": "questionario", "titulo": "Teste: cadastros", "nota": 10, "conclusao": "nota", "descricao": "6 questões com correção na hora.", "config": {"tentativas": 0}, "questoes": [
        ("multipla", "O que define o tamanho do horário na agenda?", ["O preço do serviço", "A duração do serviço", "A cor da profissional", "A categoria"], 1, "A duração do serviço ocupa o horário na grade e nos horários livres da página."),
        ("verdadeiro_falso", "Uma profissional sem expediente cadastrado não tem horários livres na página do salão.", None, 0, "Os horários livres saem do expediente de cada profissional."),
        ("multipla", "A profissional faz almoço das 12h às 13h. Como cadastrar o expediente?", ["Uma faixa das 9h às 19h", "Duas faixas no mesmo dia: 9h–12h e 13h–19h", "Bloquear a agenda todo dia", "Não dá para cadastrar"], 1, "Uma linha por período: o intervalo fica entre as duas faixas."),
        ("selecao", "O que fica na Remuneração do profissional? (marque todas)", ["Comissão sobre serviços", "Comissão sobre produtos", "Aluguel da cadeira", "Preço do corte"], [0, 1, 2], "O preço é do serviço, não da profissional."),
        ("multipla", "O esmalte que a manicure usa nas clientes, e que o salão não vende, deve ser cadastrado como:", ["Serviço", "Produto marcado como uso interno", "Despesa fixa", "Especialidade"], 1, "Material de uso interno tem estoque, mas não aparece para venda."),
        ("verdadeiro_falso", "O aviso “Repor” aparece nos produtos que estão no estoque mínimo ou abaixo dele.", None, 0, "O estoque mínimo é o gatilho do aviso Repor."),
    ]},
    {"tipo": "tarefa", "titulo": "Prática: cadastre o essencial", "nota": 10, "conclusao": "manual",
     "descricao": "<p>Cadastre no sistema:</p><ol><li>Os 5 serviços que mais saem, com duração e preço.</li><li>Uma profissional com expediente (com almoço), serviços que faz e comissão.</li><li>Dois produtos de venda com estoque mínimo.</li></ol><p>Envie um print da lista de serviços.</p>",
     "config": {"envio_texto": True, "envio_arquivo": True, "max_arquivos": 3}},
]})

# 3. Lançamentos
PILULAS = [("pilula-agendar", "Horário marcado em segundos", "Cliente, profissional e serviço"),
           ("pilula-aprovar-pedido", "Pedido da página aprovado", "Um toque no Início"),
           ("pilula-lembrete-de-amanha", "Lembrete pelo WhatsApp", "Mensagem pronta para amanhã"),
           ("pilula-atender-e-receber", "Atender e receber", "Chegou, iniciou, concluiu"),
           ("pilula-venda-no-caixa", "Venda no caixa", "Serviço e produto juntos"),
           ("pilula-fechar-o-caixa", "Caixa aberto e fechado", "Sangria e conferência"),
           ("pilula-lancar-despesa", "Lançar uma despesa", "A conta entra no resultado")]
GALERIA = ("<p>Sete rotinas da recepção em vídeos de 15 a 20 segundos, sem áudio. Assista quantas vezes quiser — eles se repetem sozinhos.</p>"
           '<div class="galeria-pilulas">' + "".join(
               f'<figure><video src="{R}/videos/{n}.mp4" poster="{R}/img/poster-{n}.webp" controls playsinline loop muted preload="metadata" title="{t}"></video><figcaption>{t}<small>{s}</small></figcaption></figure>'
               for n, t, s in PILULAS) + "</div>")
CAP_LANC = [
    ("Agendar", img("novo-agendamento", "Novo agendamento") +
     "<p>Toque em <strong>Agendar</strong> (no celular, o botão redondo da barra de baixo) ou num espaço livre da grade. Busque a cliente pelo nome ou telefone — ou use <strong>Cadastrar cliente rápido</strong> —, escolha a profissional e o serviço: a duração e o valor vêm prontos.</p>"
     "<p>O <strong>Encaixe</strong> permite agendar fora do expediente ou junto com outro horário. Em <strong>Repetir</strong>, o horário se repete toda semana, a cada 2 ou 4 semanas ou todo mês.</p>"
     + video("pilula-agendar", "Pílula: agendar")),
    ("A agenda do dia", img("agenda", "Agenda do dia por profissional") +
     "<p>Uma coluna por profissional, na cor dela. Troque entre <strong>Dia, Semana e Mês</strong> e use o calendário ao lado. As listras marcam o que está fora do expediente.</p>"
     "<table><tr><th>Situação</th><th>Quer dizer</th></tr><tr><td>Aguardando aprovação</td><td>Pedido da página esperando a recepção</td></tr>"
     "<tr><td>Agendado</td><td>Marcado, ainda sem confirmação</td></tr><tr><td>Confirmado</td><td>A cliente confirmou (pelo link ou com a recepção)</td></tr>"
     "<tr><td>Aguardando</td><td>A cliente chegou</td></tr><tr><td>Em atendimento</td><td>Na cadeira</td></tr><tr><td>Concluído</td><td>Atendimento feito</td></tr>"
     "<tr><td>Faltou / Cancelado</td><td>Não veio ou desmarcou</td></tr></table>"),
    ("Pedidos da página", "<p>Quando a aprovação de pedidos está ligada, cada pedido da página aparece no <strong>Início</strong>, em <strong>Precisa de você</strong>. Toque em <strong>Aprovar</strong> ou <strong>Recusar</strong> (com o motivo). Ao aprovar, o sistema oferece avisar a cliente pelo WhatsApp com a mensagem pronta.</p>"
     + video("pilula-aprovar-pedido", "Pílula: aprovar pedido da página")),
    ("Lembretes e aniversários", img("lembretes", "Lembretes de amanhã") +
     "<p>Em <strong>Lembretes</strong>, a aba <strong>Horários de amanhã</strong> lista quem vem amanhã. <strong>Enviar lembrete</strong> abre o WhatsApp com a mensagem pronta; quem já recebeu fica marcado. Quando a cliente confirma pelo link, a agenda muda sozinha.</p>"
     "<p>As abas <strong>Aniversariantes</strong> e <strong>Clientes sumidas</strong> mostram quem merece uma mensagem de carinho — ou um convite para voltar.</p>"
     + destaque("O sistema não envia nada sozinho: cada botão abre o WhatsApp do salão para você enviar.") + video("pilula-lembrete-de-amanha", "Pílula: lembrete pelo WhatsApp")),
    ("Atender e receber", "<p>No horário, toque no agendamento: <strong>Chegou</strong> → <strong>Iniciar</strong> → <strong>Concluir</strong>. Ao concluir, o recebimento abre com o serviço preenchido; acrescente um produto ou outro serviço se precisar.</p>"
     "<p>Escolha a forma — Pix, dinheiro, débito, crédito — e divida em mais de uma se a cliente pedir. Ligue <strong>Imprimir recibo</strong> se ela quiser o papel. Ao confirmar, o valor entra no caixa, o estoque baixa e a comissão é calculada.</p>"
     + video("pilula-atender-e-receber", "Pílula: atender e receber")),
    ("Venda no caixa", "<p>Cliente sem horário, ou só comprando um produto? No <strong>Caixa</strong>, toque em <strong>Venda</strong>, adicione serviços e produtos, aplique desconto se houver e escolha a forma de pagamento. Sem cliente escolhida, a venda fica como “cliente avulso”.</p>"
     + video("pilula-venda-no-caixa", "Pílula: venda no caixa")),
    ("Despesas, sangria e suprimento", img("despesas", "Despesas") +
     "<p>Em <strong>Financeiro › Despesas</strong>, lance as contas do salão com categoria, valor, vencimento, parcelas e se já está paga. As contas que se repetem todo mês ficam em <strong>Despesas fixas</strong>.</p>"
     "<p>No <strong>Caixa</strong>, dinheiro que sai da gaveta é <strong>sangria</strong>; dinheiro que entra para troco é <strong>suprimento</strong>. Registre na hora, para a conta da gaveta fechar.</p>"
     + video("pilula-lancar-despesa", "Pílula: lançar despesa")),
]
B.append({"titulo": "Lançamentos", "cor": "#2a43ff", "imagem": f"{R}/img/capa-lancamentos.webp",
          "resumo": "O dia a dia da recepção: agendar, aprovar pedidos da página, lembrar, atender, receber, vender e lançar despesas.", "ativ": [
    {"tipo": "video", "titulo": "Vídeo: agenda e atendimento do começo ao fim", "url": f"{R}/videos/agenda-e-atendimento.mp4",
     "descricao": "Agendar a Denise, conduzir o atendimento das 15h e receber no Pix."},
    {"tipo": "pagina", "titulo": "Pílulas: sete rotinas da recepção", "descricao": GALERIA},
    {"tipo": "h5p", "titulo": "Simulador: o sábado da Denise", "url": f"{R}/interativos/simulador.html",
     "descricao": "Você está na recepção. Escolha o que fazer em cada cena e veja o atendimento — e tudo o que o sistema faz sozinho — ganhar vida."},
    {"tipo": "livro", "titulo": "Livro: da agenda ao caixa", "config": {"capitulos": [{"titulo": t, "conteudo": c} for t, c in CAP_LANC]},
     "descricao": "Sete capítulos, com as telas e as pílulas de cada rotina."},
    {"tipo": "questionario", "titulo": "Teste: lançamentos", "nota": 10, "conclusao": "nota", "descricao": "8 questões com correção na hora.", "config": {"tentativas": 0}, "questoes": [
        ("multipla", "A cliente quer marcar fora do expediente da profissional, que topou atender. Como agendar?", ["Mudar o expediente para sempre", "Ligar o Encaixe no agendamento", "Fazer uma venda no caixa", "Não dá"], 1, "O Encaixe permite agendar fora do expediente ou junto com outro horário."),
        ("multipla", "Onde aparecem os pedidos da página que precisam de aprovação?", ["Só no e-mail", "No Início, em “Precisa de você”", "Em Relatórios", "Em Despesas"], 1, "Aprovar ou recusar com um toque, no Início."),
        ("verdadeiro_falso", "O InterfaceSalão envia os lembretes de amanhã sozinho, sem ninguém tocar em nada.", None, 1, "Cada botão abre o WhatsApp com a mensagem pronta; quem envia é o salão."),
        ("selecao", "O que acontece quando a venda do atendimento é confirmada? (marque todas)", ["O valor entra no caixa do dia", "O produto vendido sai do estoque", "A comissão da profissional é calculada", "O caixa é fechado"], [0, 1, 2], "O fechamento do caixa é feito no fim do dia."),
        ("multipla", "A cliente pagou R$ 50 no Pix e o resto em dinheiro. Como registrar?", ["Tudo como dinheiro", "Dividir o pagamento em duas formas", "Lançar o Pix como despesa", "Receber só o Pix"], 1, "Cada forma no seu lugar: o Pix na conta, o dinheiro na gaveta."),
        ("multipla", "Tirou R$ 30 da gaveta para comprar café. Como registrar?", ["Suprimento", "Sangria", "Venda", "Não precisa registrar"], 1, "Dinheiro que sai da gaveta é sangria."),
        ("multipla", "Qual a ordem do atendimento na agenda?", ["Concluir → Chegou → Iniciar", "Chegou → Iniciar → Concluir", "Iniciar → Chegou → Concluir", "Só Concluir"], 1, "Chegou, iniciou, concluiu — e o recebimento abre em seguida."),
        ("verdadeiro_falso", "Uma venda no caixa pode ser feita sem escolher cliente; ela fica como “cliente avulso”.", None, 0, "A cliente é opcional na venda do caixa."),
    ]},
    {"tipo": "tarefa", "titulo": "Prática: um atendimento completo", "nota": 10, "conclusao": "manual",
     "descricao": "<p>Faça um atendimento de ponta a ponta (pode ser com você mesma como cliente):</p><ol><li>Agende pelo botão Agendar.</li><li>Envie o lembrete para o seu próprio celular e confirme pelo link.</li><li>Marque Chegou, inicie e conclua.</li><li>Receba dividindo em duas formas e acrescente um produto.</li></ol><p>Envie um print do Caixa e conte o que o sistema fez sozinho.</p>",
     "config": {"envio_texto": True, "envio_arquivo": True, "max_arquivos": 3}},
]})

# 4. Relatórios e conferências
CAP_REL = [
    ("Caixa do dia", img("caixa", "Caixa e vendas") +
     "<p>O cartão em destaque mostra quanto foi vendido hoje, por forma, e o <strong>esperado na gaveta</strong>. Abra o caixa de manhã com o troco e acompanhe as vendas do dia logo abaixo.</p>"),
    ("Fechar o caixa", "<p>No fim do dia, conte o dinheiro da gaveta e toque em <strong>Fechar caixa</strong>. O sistema compara com o esperado e mostra se confere, sobrou ou faltou.</p>"
     + destaque("<strong>Esperado = abertura + vendas em dinheiro + suprimentos − sangrias − despesas e comissões pagas em dinheiro.</strong> Pix e cartão não passam pela gaveta.")
     + dica("uma falta que se repete é sinal para combinar com a equipe: toda retirada vira sangria na hora.")
     + video("pilula-fechar-o-caixa", "Pílula: caixa aberto e fechado")),
    ("Financeiro", img("financeiro", "Financeiro, resultado do mês") +
     "<p>O mês do salão num cartão: o resultado (vendas menos taxas, comissões e despesas pagas), o que o cartão ainda vai depositar e o que há a pagar nos próximos 30 dias. Nas abas: <strong>A receber</strong> do cartão, <strong>Despesas fixas</strong>, <strong>Categorias</strong> e <strong>Maquininha</strong>.</p>"
     "<p>Em <strong>Maquininha</strong>, informe as taxas de débito, crédito, parcelado e Pix. Com taxa zero, o resultado usa o valor cheio das vendas no cartão. No começo do mês é normal o resultado aparecer negativo: o aluguel e as contas fixas chegam antes do faturamento.</p>"),
    ("Comissões", img("comissoes", "Comissões do mês") +
     "<p>Calculadas sobre as vendas concluídas (com o desconto rateado). O <strong>aluguel de cadeira</strong> do mês é descontado. Toque na profissional para ver o detalhe e <strong>registrar o pagamento</strong>. A profissional vê só a dela.</p>"
     + video("pilula-pagar-comissao", "Pílula: pagar a comissão")),
    ("Relatórios", img("relatorios", "Relatórios do período") +
     "<p>Escolha o período — este mês, mês passado, 30 dias ou datas livres — e veja o faturamento, o número de vendas, o ticket médio, as <strong>faltas</strong>, quanto veio <strong>pela página</strong>, as vendas por dia e as formas de pagamento. Dá para baixar a planilha do período.</p>"),
    ("Auditoria", img("auditoria", "Auditoria") +
     "<p>Quem fez o quê e quando: entradas no sistema, criação, alteração e exclusão de registros. Use quando um horário “sumiu” ou um valor mudou sem explicação. Dá para exportar.</p>"),
    ("A rotina de quem confere", "<table><tr><th>Quando</th><th>O que conferir</th></tr>"
     "<tr><td>Todo dia</td><td>Fechar o caixa; aprovar os pedidos da página; enviar os lembretes de amanhã</td></tr>"
     "<tr><td>Toda semana</td><td>Produtos com aviso Repor; contas a pagar dos próximos 7 dias; clientes sumidas</td></tr>"
     "<tr><td>Todo mês</td><td>Resultado no Financeiro; pagar as comissões; comparar o faturamento e as faltas com o mês anterior nos Relatórios</td></tr></table>"),
]
B.append({"titulo": "Relatórios e conferências", "cor": "#e8590c", "imagem": f"{R}/img/capa-relatorios.webp",
          "resumo": "Caixa do dia, fechamento, Financeiro, comissões, relatórios e auditoria: conferir para confiar nos números.", "ativ": [
    {"tipo": "video", "titulo": "Vídeo: caixa e financeiro", "url": f"{R}/videos/caixa-e-financeiro.mp4",
     "descricao": "Abrir o caixa, vender, sangria, fechamento, despesas, Financeiro, comissões e relatórios."},
    {"tipo": "livro", "titulo": "Livro: conferir para confiar", "config": {"capitulos": [{"titulo": t, "conteudo": c} for t, c in CAP_REL]},
     "descricao": "Sete capítulos, terminando com a rotina diária, semanal e mensal de quem confere."},
    {"tipo": "h5p", "titulo": "Desafio: feche o caixa da terça-feira", "url": f"{R}/interativos/fechamento-caixa.html",
     "descricao": "Descubra o que mexe na gaveta, calcule o esperado e feche o caixa. A conta vai se montando na sua frente."},
    {"tipo": "questionario", "titulo": "Avaliação final do curso", "nota": 10, "conclusao": "nota",
     "descricao": "10 questões sobre os quatro blocos. Precisa de 7 para concluir com folga — e pode refazer quantas vezes quiser.", "config": {"tentativas": 0}, "questoes": [
        ("numerica", "Abertura com R$ 100 de troco, R$ 45 de venda em dinheiro, sangria de R$ 50 e suprimento de R$ 50. Quanto deveria ter na gaveta? (só o número)", None, "145", "100 + 45 − 50 + 50 = 145."),
        ("verdadeiro_falso", "Uma venda no Pix aumenta o dinheiro esperado na gaveta.", None, 1, "Pix vai para a conta, não para a gaveta."),
        ("multipla", "O esperado na gaveta era R$ 375 e foram contados R$ 355. O que o fechamento mostra?", ["Sobra de R$ 20", "Falta de R$ 20", "Caixa certo", "Erro no sistema"], 1, "Contado menor que o esperado é falta."),
        ("multipla", "A manicure aluga a cadeira por R$ 300 no mês. O que acontece nas Comissões?", ["Nada", "O aluguel é descontado do que ela tem a receber", "O aluguel vira uma venda", "Ela some da lista"], 1, "O aluguel do mês é descontado da comissão."),
        ("multipla", "Um horário foi apagado e ninguém assume. Onde ver quem foi?", ["Relatórios", "Auditoria", "Caixa", "Comissões"], 1, "A Auditoria registra quem fez o quê e quando."),
        ("selecao", "O que os Relatórios mostram no período escolhido? (marque todas)", ["Faturamento e ticket médio", "Faltas", "Quanto veio pela página do salão", "Senha das usuárias"], [0, 1, 2], "Senha nunca aparece em lugar nenhum do sistema."),
        ("verdadeiro_falso", "Com as taxas da maquininha em zero, o resultado do Financeiro usa o valor cheio das vendas no cartão.", None, 0, "Informe as taxas na aba Maquininha para o resultado ficar real."),
        ("multipla", "Qual destes é um cadastro (e não um lançamento)?", ["Despesa de energia", "Serviço “Escova” com 45 minutos", "Venda no caixa", "Sangria"], 1, "Serviço é cadastro; os demais são lançamentos."),
        ("multipla", "Onde fica a mensagem de confirmação do WhatsApp?", ["Configurações › Agenda", "Cadastros › Serviços", "Caixa", "Relatórios"], 0, "É uma configuração inicial, na aba Agenda."),
        ("multipla", "A rotina diária de quem confere inclui:", ["Fechar o caixa e enviar os lembretes de amanhã", "Trocar a logo", "Convidar usuários", "Mudar o fuso horário"], 0, "Todo dia: caixa fechado, pedidos aprovados e lembretes enviados."),
    ]},
    {"tipo": "escolha", "titulo": "Como foi o curso para você?", "conclusao": "manual",
     "descricao": "<p>Sua resposta ajuda a InterfaceBI a melhorar o curso e o sistema.</p>",
     "config": {"opcoes": ["Uau! Aprendi muito", "Bom, mas quero mais exemplos", "Ainda tenho dúvidas (vou postar no fórum)"], "resultado": "apos", "mudar": True}},
]})


# ───────────────────────────── SQL ─────────────────────────────
def sql():
    L = ["-- Curso \"InterfaceSalão na prática\" (gerado por cursos/interfacesalao/gerar_curso.py; não edite à mão).",
         "-- Mídia e interativos em /cursos/interfacesalao, publicados junto com o LMS. Idempotente: recria o curso se já existir.",
         "do $$",
         "declare v_inst uuid; v_cat uuid; v_curso uuid; v_top uuid; v_ativ uuid;",
         "begin",
         "  select coalesce((select id from lms.instituicoes where nome = 'Pré-Vest Aprova (demo)'), (select id from lms.instituicoes order by id limit 1)) into v_inst;",
         "  if v_inst is null then raise exception 'Nenhuma instituição encontrada'; end if;",
         "  delete from lms.cursos where instituicao_id = v_inst and nome = " + q(CURSO["nome"]) + ";",
         "  select id into v_cat from lms.categorias where instituicao_id = v_inst and nome = 'Sistemas InterfaceBI';",
         "  if v_cat is null then insert into lms.categorias (instituicao_id, nome) values (v_inst, 'Sistemas InterfaceBI') returning id into v_cat; end if;",
         f"  insert into lms.cursos (instituicao_id, categoria_id, nome, nome_curto, resumo, descricao, aprendizados, banner_path, formato, carga_horaria, preco, visivel, na_vitrine, destaque, cor_destaque, boas_vindas, mostrar_progresso)",
         f"  values (v_inst, v_cat, {q(CURSO['nome'])}, {q(CURSO['nome_curto'])}, {q(CURSO['resumo'])}, {q(CURSO['descricao'])}, array[{', '.join(q(a) for a in CURSO['aprendizados'])}], {q(R + '/img/banner.webp')}, 'blocos', {CURSO['carga']}, 0, true, true, true, '#2a43ff', {q(BOAS_VINDAS)}, true) returning id into v_curso;",
         "  insert into lms.formas_ingresso (curso_id, metodo) values (v_curso, 'autoinscricao');"]
    for ti, t in enumerate(B):
        L.append(f"  insert into lms.topicos (curso_id, titulo, resumo, ordem, imagem_path, cor) values (v_curso, {q(t['titulo'])}, {q(t['resumo'])}, {ti}, {q(t.get('imagem'))}, {q(t.get('cor'))}) returning id into v_top;")
        for ai, a in enumerate(t["ativ"]):
            conc = a.get("conclusao", "visualizar")
            cfg = dict(a.get("config") or {})
            if a["tipo"] == "video": cfg.setdefault("exibicao", "janela")
            L.append(f"  insert into lms.atividades (curso_id, topico_id, tipo, titulo, descricao, url, config, conclusao, nota_maxima, ordem) values (v_curso, v_top, '{a['tipo']}', {q(a['titulo'])}, {q(a.get('descricao'))}, {q(a.get('url'))}, {q(json.dumps(cfg, ensure_ascii=False))}::jsonb, '{conc}', {a.get('nota') or 'null'}, {ai + 1}) returning id into v_ativ;")
            for qi, (tipo, enun, alts, cert, expl) in enumerate(a.get("questoes", [])):
                if tipo == "verdadeiro_falso": alts = ["Verdadeiro", "Falso"]
                if tipo == "selecao":
                    L.append(f"  insert into lms.questoes (instituicao_id, atividade_id, tipo, enunciado, alternativas, corretas, explicacao, ordem) values (v_inst, v_ativ, 'selecao', {q(enun)}, {q(json.dumps(alts, ensure_ascii=False))}::jsonb, '{{{','.join(map(str, cert))}}}', {q(expl)}, {qi + 1});")
                elif tipo == "numerica":
                    L.append(f"  insert into lms.questoes (instituicao_id, atividade_id, tipo, enunciado, resposta_texto, explicacao, ordem) values (v_inst, v_ativ, 'numerica', {q(enun)}, {q(cert)}, {q(expl)}, {qi + 1});")
                else:
                    L.append(f"  insert into lms.questoes (instituicao_id, atividade_id, tipo, enunciado, alternativas, correta, explicacao, ordem) values (v_inst, v_ativ, '{tipo}', {q(enun)}, {q(json.dumps(alts, ensure_ascii=False))}::jsonb, {cert}, {q(expl)}, {qi + 1});")
    L += ["end $$;", ""]
    return "\n".join(L)


if __name__ == "__main__":
    open(SAIDA, "w").write(sql())
    print(SAIDA, sum(len(t["ativ"]) for t in B), "atividades")
