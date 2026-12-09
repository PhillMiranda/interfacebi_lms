# Gera supabase/migrations/012_curso_interfaceoficina.sql com o curso "InterfaceOficina na prática".
# Os arquivos de mídia e os interativos ficam em /cursos/interfaceoficina (publicados junto com o LMS).
# Uso: python3 cursos/interfaceoficina/gerar_curso.py
import json, os

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(AQUI, "..", "..", "supabase", "migrations", "012_curso_interfaceoficina.sql")
R = "/cursos/interfaceoficina"


def q(t):
    return "null" if t is None else "'" + str(t).replace("'", "''") + "'"


def img(nome, alt):
    return f'<p><img src="{R}/img/{nome}.webp" alt="{alt}"></p>'


def video(nome, alt=""):
    return f'<video src="{R}/videos/{nome}.mp4" poster="{R}/img/poster-{nome}.webp" controls playsinline preload="metadata" title="{alt}"></video>'


def dica(t):
    return f'<div class="dica-io"><strong>Dica de oficina:</strong> {t}</div>'


def destaque(t):
    return f'<div class="destaque-io">{t}</div>'


# ───────────────────────────── curso ─────────────────────────────
CURSO = {
    "nome": "InterfaceOficina na prática",
    "nome_curto": "InterfaceOficina",
    "resumo": "Do primeiro acesso ao caixa fechado: configure a oficina, cadastre o que importa, lance o dia a dia e confira os números.",
    "descricao": "Curso oficial do InterfaceOficina, o sistema da InterfaceBI para oficinas mecânicas. Em quatro blocos — configurações iniciais, cadastros, lançamentos e relatórios e conferências — você aprende com vídeos narrados, pílulas de 20 segundos, livros ilustrados com as telas do sistema, um mapa mental, um simulador de ordem de serviço, um desafio de fechamento de caixa, questionários com correção na hora e atividades práticas.",
    "aprendizados": ["Deixar a oficina pronta para a primeira OS em uma tarde",
                     "Cadastrar mecânicos, serviços com revisão, peças, clientes e veículos",
                     "Levar uma OS do orçamento à entrega, com aprovação pelo link",
                     "Receber, vender no balcão, importar nota pelo XML e lançar despesas",
                     "Fechar o caixa do dia e entender o Financeiro, as comissões e os relatórios"],
    "carga": 8,
}

BOAS_VINDAS = f"""<h2>Bem-vindo à oficina! 🔧</h2>
<p>Este curso foi feito para quem vive o balcão: dono, recepção, mecânico e financeiro. Cada bloco tem <strong>vídeo, leitura ilustrada, uma atividade interativa, um teste rápido e uma prática no sistema</strong>. Comece pelo mapa mental para ver o sistema inteiro numa tela.</p>
<p>Os vídeos e as telas usam a <strong>Auto Center Demonstração</strong>: o administrador Jorge Ramos, o mecânico Wanderley e a cliente Denise Miranda. Os telefones aparecem embaçados de propósito.</p>"""

# ───────────────────────────── blocos ─────────────────────────────
# atividade: dict(tipo, titulo, descricao, url, config, conclusao, nota, questoes)
B = []

# 0. Comece por aqui (seção geral, acima dos blocos)
B.append({"titulo": "Comece por aqui", "resumo": "Um mapa do sistema, o guia para deixar no balcão e o espaço para tirar dúvidas.", "ativ": [
    {"tipo": "h5p", "titulo": "Mapa mental: o InterfaceOficina inteiro numa tela", "url": f"{R}/interativos/mapa-mental.html",
     "descricao": "Toque em cada item para ver para que serve e onde fica no menu. Os quatro ramos são os quatro blocos do curso."},
    {"tipo": "url", "titulo": "Guia rápido em PDF (para imprimir e deixar no balcão)", "url": f"{R}/docs/guia-rapido-interfaceoficina.pdf",
     "descricao": "Duas páginas: onde fica cada coisa, o caminho da ordem de serviço e a conta da gaveta no fechamento do caixa."},
    {"tipo": "escolha", "titulo": "Qual é o seu papel na oficina?", "conclusao": "manual",
     "descricao": "<p>Conte para a gente quem está fazendo o curso. Assim o resultado mostra a turma.</p>",
     "config": {"opcoes": ["Dono ou administrador", "Recepção / atendimento", "Mecânico", "Financeiro"], "resultado": "apos", "mudar": True}},
    {"tipo": "forum", "titulo": "Dúvidas sobre o sistema", "conclusao": "nenhuma",
     "descricao": "Travou em alguma tela? Pergunte aqui. Quem já passou pela mesma situação ajuda, e a equipe da InterfaceBI acompanha."},
]})

# 1. Configurações iniciais
CAP_CONFIG = [
    ("Identificação", img("config-identificacao", "Configurações, aba Identificação") +
     "<p>Em <strong>Administração › Configurações › Identificação</strong> ficam o nome da oficina, o CNPJ, a inscrição municipal e o horário de funcionamento.</p>"
     "<p>Nesta mesma aba você escreve o texto <strong>Sobre a oficina</strong>, coloca o Instagram e o Facebook (basta o nome da conta) e liga ou desliga as chaves que escolhem o que aparece na <strong>página da oficina</strong>.</p>"
     + dica("o endereço da página da oficina aparece na tela inicial, com o botão Copiar. Coloque na bio do Instagram e no Google.")),
    ("Contato e endereço", "<p>Telefone, WhatsApp e endereço completo. Esses dados saem em três lugares: na <strong>OS impressa</strong>, no <strong>recibo</strong> e no <strong>link do orçamento</strong> que o cliente abre no celular.</p>"
     + destaque("Use o WhatsApp que a recepção atende. É por ele que o cliente vai responder quando receber o orçamento.")),
    ("OS e mensagens", img("config-os", "Configurações, aba OS e mensagens") +
     "<p>Aqui você define as regras da ordem de serviço:</p><ul><li><strong>Checklist de entrada</strong>: um item por linha (estepe, macaco e chave de roda, triângulo, documento…). É conferido quando o carro chega e sai impresso na OS.</li>"
     "<li><strong>Termos impressos na OS</strong>: garantia, prazo para retirar o veículo, o que acontece com as peças trocadas.</li>"
     "<li><strong>Validade do orçamento</strong> e <strong>garantia padrão</strong>.</li>"
     "<li><strong>Peça sem saldo</strong>: se a OS pode usar uma peça que ainda não tem no estoque (comprada na hora). Desligado, o sistema não deixa aprovar peça sem estoque.</li>"
     "<li><strong>Mensagens do WhatsApp</strong>: os textos que acompanham o orçamento e o aviso de carro pronto.</li></ul>"
     + dica("um checklist curto é conferido de verdade. Comece com 6 a 8 itens.")),
    ("Identidade visual", img("config-visual", "Configurações, aba Identidade visual") +
     "<p>Envie a logo (de preferência PNG com fundo transparente) e escolha as cores — há paletas prontas. O sistema inteiro, a OS impressa e a página da oficina passam a ter a cara da sua oficina.</p>"
     "<p>A marca própria faz parte dos planos que incluem esse recurso; se a aba não aparecer, veja em <strong>Configurações › Plano</strong>.</p>"),
    ("Segurança e seus dados", "<p>Em <strong>Segurança</strong>, defina depois de quanto tempo parado o sistema desconecta. No balcão, 15 a 30 minutos evita que alguém use o login de outra pessoa num computador esquecido aberto.</p>"
     "<p>Em <strong>Seus dados</strong>, o administrador baixa uma cópia de tudo o que a oficina guardou no sistema. Guarde o arquivo em lugar seguro: ele tem dados pessoais dos clientes.</p>"),
    ("Usuários e perfis", img("usuarios-convite", "Convite de usuário") +
     "<p>Em <strong>Administração › Usuários</strong>, toque em Convidar. A pessoa recebe um e-mail para criar a própria senha. O perfil define o que ela vê:</p>"
     "<table><tr><th>Perfil</th><th>O que faz</th></tr><tr><td>Administrador</td><td>Tudo, inclusive configurações, usuários e auditoria</td></tr>"
     "<tr><td>Recepção</td><td>Abre OS, envia orçamentos, recebe, vende no balcão, cuida de clientes, veículos e revisões</td></tr>"
     "<tr><td>Mecânico</td><td>Vê os carros, registra diagnóstico, avança as etapas e acompanha a própria comissão</td></tr>"
     "<tr><td>Financeiro</td><td>Caixa, financeiro, despesas, comissões e relatórios</td></tr></table>"
     + destaque("Cada pessoa com o próprio login. É assim que a auditoria mostra quem fez cada coisa.")),
    ("A página da oficina", video("pagina-da-oficina", "Página da oficina") +
     "<p>A oficina ganha uma página na internet com os serviços, o horário, o endereço com mapa e os botões de WhatsApp e de ligar. Assista ao vídeo e configure a sua.</p>"),
]
B.append({"titulo": "Configurações iniciais", "cor": "#7b5cff", "imagem": f"{R}/img/capa-configuracoes.webp",
          "resumo": "Deixe a oficina pronta para a primeira OS: dados, regras da OS, visual, equipe e a página na internet.", "ativ": [
    {"tipo": "video", "titulo": "Vídeo: primeiros passos no InterfaceOficina", "url": f"{R}/videos/primeiros-passos.mp4",
     "descricao": "Entrar, conhecer a tela inicial, configurar a oficina, cadastrar mecânicos e serviços e convidar a equipe."},
    {"tipo": "livro", "titulo": "Livro: configurando a oficina, aba por aba", "config": {"capitulos": [{"titulo": t, "conteudo": c} for t, c in CAP_CONFIG]},
     "descricao": "Sete capítulos curtos, com as telas do sistema."},
    {"tipo": "h5p", "titulo": "Checklist de implantação", "url": f"{R}/interativos/checklist-implantacao.html",
     "descricao": "Marque cada passo quando fizer no sistema. Ao chegar em 100%, sua oficina está pronta para a primeira OS."},
    {"tipo": "questionario", "titulo": "Teste: configurações iniciais", "nota": 10, "conclusao": "nota",
     "descricao": "6 questões com correção na hora. Vale a maior nota.", "config": {"tentativas": 0}, "questoes": [
        ("multipla", "Onde se escreve o checklist que é conferido quando o carro chega?", ["Identificação", "OS e mensagens", "Identidade visual", "Segurança"], 1, "O checklist de entrada fica em Configurações › OS e mensagens, um item por linha."),
        ("verdadeiro_falso", "O telefone e o endereço da oficina aparecem no link do orçamento que o cliente recebe.", None, 0, "Contato e endereço saem na OS impressa, no recibo e no link do orçamento."),
        ("multipla", "A recepcionista não deve ver o resultado financeiro do mês. Qual perfil ela deve ter?", ["Administrador", "Recepção", "Financeiro", "Mecânico"], 1, "O perfil Recepção abre OS, recebe e vende, mas não vê o Financeiro."),
        ("selecao", "Quais configurações ficam na aba Identificação? (marque todas)", ["Nome e CNPJ", "Horário de funcionamento", "Checklist de entrada", "Texto “sobre” e redes sociais da página"], [0, 1, 3], "O checklist fica em OS e mensagens. O resto está em Identificação."),
        ("verdadeiro_falso", "Para a equipe usar o sistema, o administrador cria a senha de cada pessoa e passa por mensagem.", None, 1, "Cada pessoa recebe um convite por e-mail e cria a própria senha."),
        ("multipla", "Para que serve a desconexão por inatividade?", ["Economizar internet", "Evitar que alguém use o login de outra pessoa num computador esquecido aberto", "Apagar OS antigas", "Trocar a senha toda semana"], 1, "Depois do tempo definido sem uso, o sistema pede login de novo."),
    ]},
    {"tipo": "tarefa", "titulo": "Prática: a sua oficina configurada", "nota": 10, "conclusao": "manual",
     "descricao": "<p>No seu InterfaceOficina:</p><ol><li>Preencha Identificação e Contato e endereço.</li><li>Escreva o checklist de entrada com pelo menos 6 itens.</li><li>Convide uma pessoa da equipe com o perfil certo.</li></ol><p>Envie um print da aba <strong>OS e mensagens</strong> e escreva, em uma frase, qual perfil você deu para quem convidou e por quê.</p>",
     "config": {"envio_texto": True, "envio_arquivo": True, "max_arquivos": 3}},
]})

# 2. Cadastros
CAP_CAD = [
    ("A ordem certa", "<p>O sistema trabalha sozinho quando os cadastros estão bem feitos. A ordem que funciona:</p>"
     "<ol><li><strong>Mecânicos</strong> — para escolher o responsável na OS e calcular comissão.</li><li><strong>Serviços</strong> — com preço e o “refazer a cada”.</li>"
     "<li><strong>Peças</strong> — com estoque mínimo (ou importe a primeira nota pelo XML).</li><li><strong>Clientes e veículos</strong> — podem nascer na própria OS, na hora em que o carro chega.</li></ol>"
     + destaque("Fornecedores não precisam ser cadastrados antes: a primeira nota XML já cria o fornecedor.")),
    ("Mecânicos", img("mecanicos", "Cadastro de mecânico") +
     "<p>Nome, função, a <strong>cor</strong> que aparece nos cartões do pátio e a <strong>comissão</strong> em porcentagem sobre a mão de obra (e, se quiser, sobre as peças).</p>"
     + dica("cores bem diferentes entre os mecânicos ajudam a achar os carros de cada um no pátio, de longe.")),
    ("Serviços e preços", img("servicos", "Cadastro de serviço com revisão") +
     "<p>O que a oficina faz, a categoria e o preço da mão de obra. O preço vem preenchido quando o serviço entra na OS.</p>"
     "<p>O campo <strong>Refazer a cada</strong> (km ou meses) é o segredo das revisões: quando uma OS com esse serviço é entregue, o sistema agenda a próxima e ela aparece em <strong>Revisões e lembretes</strong> na hora certa.</p>"
     + video("pilula-avisar-revisao", "Pílula: avisar revisão vencida")),
    ("Peças e estoque", img("pecas", "Lista de peças e estoque") +
     "<p>Nome, código, marca, preço de venda, <strong>estoque mínimo</strong> e localização na prateleira. As peças abaixo do mínimo ganham o aviso <strong>Repor</strong>.</p>"
     "<p>Cada entrada (manual ou pela nota) atualiza o <strong>custo médio</strong> e a <strong>margem</strong>. A peça sai do estoque quando o cliente aprova a OS e volta se a OS for cancelada.</p>"),
    ("Clientes", img("clientes", "Lista de clientes") +
     "<p>Pessoa ou empresa, CPF/CNPJ, <strong>celular (WhatsApp)</strong>, e-mail, nascimento e se aceita lembretes de revisão. Na ficha do cliente estão os veículos dele e todas as OS.</p>"
     + destaque("O celular é para onde vai o link do orçamento. Confira sempre que o cliente voltar.") + video("pilula-cliente-e-carro", "Pílula: cliente e carro")),
    ("Veículos", img("veiculos", "Lista de veículos") +
     "<p>Placa (antiga ou Mercosul), dono, marca, modelo, versão, ano, cor, combustível e quilometragem. A OS atualiza o km sozinha.</p>"
     "<p>Se o cliente vendeu o carro, troque o dono no cadastro do veículo: o histórico continua com o carro. Se o carro saiu de vez, desmarque <strong>Ativo</strong>.</p>"),
]
B.append({"titulo": "Cadastros", "cor": "#0f9d7a", "imagem": f"{R}/img/capa-cadastros.webp",
          "resumo": "Mecânicos, serviços com revisão, peças, clientes e veículos: o que cada cadastro faz o sistema fazer sozinho.", "ativ": [
    {"tipo": "video", "titulo": "Pílula: cliente e carro em 20 segundos", "url": f"{R}/videos/pilula-cliente-e-carro.mp4",
     "descricao": "Sem áudio, com legendas. Um cadastro completo, do botão redondo ao carro pronto para abrir OS."},
    {"tipo": "livro", "titulo": "Livro: os cadastros que fazem o sistema trabalhar sozinho", "config": {"capitulos": [{"titulo": t, "conteudo": c} for t, c in CAP_CAD]},
     "descricao": "Seis capítulos, com as telas e as pílulas de cada cadastro."},
    {"tipo": "h5p", "titulo": "Jogo: onde fica no sistema?", "url": f"{R}/interativos/onde-fica.html",
     "descricao": "12 situações do dia a dia. Diga em qual área do sistema cada uma se resolve. Sequência de acertos vale bônus!"},
    {"tipo": "questionario", "titulo": "Teste: cadastros", "nota": 10, "conclusao": "nota", "descricao": "6 questões com correção na hora.", "config": {"tentativas": 0}, "questoes": [
        ("multipla", "Você quer que a troca de óleo seja lembrada a cada 10.000 km. Onde configura?", ["No cadastro do cliente", "No cadastro do serviço, em “refazer a cada”", "Nas configurações da OS", "No relatório de revisões"], 1, "O “refazer a cada” do serviço agenda a próxima revisão quando a OS é entregue."),
        ("verdadeiro_falso", "É preciso cadastrar o fornecedor antes de importar a nota fiscal pelo XML.", None, 1, "A primeira nota já cria o fornecedor."),
        ("multipla", "Quando a peça sai do estoque?", ["Quando é lançada no orçamento", "Quando o cliente aprova a OS", "Só quando o carro é entregue", "No fechamento do caixa"], 1, "A peça aprovada sai do estoque; se a OS for cancelada, ela volta."),
        ("selecao", "O que o cadastro do mecânico define? (marque todas)", ["A cor nos cartões do pátio", "A comissão em %", "O preço da mão de obra", "A função"], [0, 1, 3], "O preço da mão de obra é do serviço, não do mecânico."),
        ("multipla", "O cliente vendeu o carro para outra pessoa, que vai continuar vindo à oficina. O que fazer?", ["Apagar o veículo e cadastrar de novo", "Trocar o dono no cadastro do veículo", "Criar uma OS nova com outra placa", "Nada"], 1, "Trocando o dono, o histórico do carro continua junto."),
        ("verdadeiro_falso", "O aviso “Repor” aparece nas peças que estão abaixo do estoque mínimo.", None, 0, "O estoque mínimo é o gatilho do aviso Repor."),
    ]},
    {"tipo": "tarefa", "titulo": "Prática: cadastre o essencial", "nota": 10, "conclusao": "manual",
     "descricao": "<p>Cadastre no sistema:</p><ol><li>Seus mecânicos, com cor e comissão.</li><li>Os 5 serviços que mais saem, com preço — e o “refazer a cada” da troca de óleo.</li><li>Três peças de giro com estoque mínimo.</li></ol><p>Envie um print da lista de serviços.</p>",
     "config": {"envio_texto": True, "envio_arquivo": True, "max_arquivos": 3}},
]})

# 3. Lançamentos
PILULAS = [("pilula-abrir-os", "Abrir OS pela placa", "O carro conhecido aparece sozinho"),
           ("pilula-orcamento-pelo-celular", "Orçamento pelo celular", "O cliente aprova pelo link"),
           ("pilula-receber-no-caixa", "Receber no caixa", "Pix e dinheiro no mesmo pagamento"),
           ("pilula-venda-balcao", "Venda balcão", "Peça vendida sem carro"),
           ("pilula-nota-pelo-xml", "Nota fiscal sem digitar", "O XML sobe o estoque"),
           ("pilula-lancar-despesa", "Lançar despesa", "A conta entra no resultado"),
           ("pilula-avisar-revisao", "Avisar revisão", "WhatsApp com a mensagem pronta")]
GALERIA = ("<p>Sete rotinas do balcão em vídeos de 15 a 20 segundos, sem áudio. Assista quantas vezes quiser — eles se repetem sozinhos.</p>"
           '<div class="galeria-pilulas">' + "".join(
               f'<figure><video src="{R}/videos/{n}.mp4" poster="{R}/img/poster-{n}.webp" controls playsinline loop muted preload="metadata" title="{t}"></video><figcaption>{t}<small>{s}</small></figcaption></figure>'
               for n, t, s in PILULAS) + "</div>")
CAP_LANC = [
    ("Abrir a OS", img("nova-os", "Nova OS com a placa digitada") +
     "<p>Toque em <strong>Abrir OS</strong> (no celular, o botão redondo da barra de baixo) e digite a placa. Se o carro já veio antes, o veículo e o dono aparecem sozinhos, com o último km. Se é a primeira vez, preencha o carro e o dono ali mesmo.</p>"
     "<p>Anote a quilometragem, o combustível, o mecânico responsável, o que o cliente relatou e marque o checklist de entrada. Ao salvar, a OS abre como <strong>orçamento</strong>.</p>"),
    ("Montar o orçamento", img("os-ficha", "Ficha da OS com serviços e peças") +
     "<p>Em <strong>Serviços e peças</strong>, adicione os serviços do catálogo (o preço vem pronto) e as peças (a busca mostra preço e estoque). O total separa mão de obra e peças.</p>"
     + dica("descreva o diagnóstico com as palavras do cliente. Ele entende melhor o que está aprovando.")),
    ("Aprovação pelo link", "<p>Toque em <strong>Enviar orçamento pelo WhatsApp</strong>. O WhatsApp abre com a mensagem e o link prontos. O cliente vê o carro, cada item e o total, e pode <strong>aprovar tudo ou só uma parte</strong>.</p>"
     "<p>A resposta fica registrada no nome do <strong>cliente cadastrado</strong> — é para o celular dele que o link vai. Os itens recusados ficam riscados e fora do total.</p>"
     + video("pilula-orcamento-pelo-celular", "Pílula: orçamento pelo celular")),
    ("Execução e pátio", img("os-patio", "Pátio com as colunas das etapas") +
     "<p>O pátio mostra cada carro na coluna da etapa: orçamento, aguardando aprovação, aprovada, em execução, aguardando peça e pronta. A cor do cartão é a do mecânico.</p>"
     "<p>O mecânico registra o diagnóstico e avança as etapas. Quando fica pronta, toque em <strong>Avisar que está pronto</strong>.</p>"),
    ("Receber e entregar", "<p>Em <strong>Receber</strong>, escolha a forma — Pix, dinheiro, cartão ou a prazo — e divida em mais de uma se precisar. Depois, <strong>Entregar veículo</strong> com o km de saída.</p>"
     "<p>Na entrega, o sistema faz sozinho: agenda a próxima revisão, registra a garantia de cada item e calcula a comissão do mecânico.</p>"
     + video("pilula-receber-no-caixa", "Pílula: receber no caixa")),
    ("Venda balcão", "<p>Peça vendida sem carro na oficina: no <strong>Caixa</strong>, toque em <strong>Venda</strong>, busque a peça, encerre a venda e escolha a forma de pagamento. O estoque baixa e o valor entra no caixa do dia.</p>"
     + video("pilula-venda-balcao", "Pílula: venda balcão")),
    ("Notas de compra pelo XML", img("notas", "Notas de compra") +
     "<p>Em <strong>Estoque › Notas de compra</strong>, envie o arquivo XML da nota fiscal. O sistema lê os itens; você liga cada um à peça certa (ou cria uma peça nova) e informa quantas unidades vêm por item da nota.</p>"
     "<p>Ao lançar: o estoque sobe, o custo médio é atualizado e as parcelas da nota viram <strong>contas a pagar</strong>.</p>"),
    ("Despesas, sangria e suprimento", "<p>Em <strong>Financeiro › Despesas</strong>, lance as contas da oficina com categoria, valor, vencimento, parcelas e se já está paga.</p>"
     "<p>No <strong>Caixa do dia</strong>, dinheiro que sai da gaveta é <strong>sangria</strong>; dinheiro que entra para troco é <strong>suprimento</strong>. Registre na hora, para a conta da gaveta fechar.</p>"
     + video("pilula-lancar-despesa", "Pílula: lançar despesa")),
    ("Revisões e lembretes", img("revisoes", "Revisões e lembretes") +
     "<p>Os clientes com troca de óleo, filtros, correia e outras revisões vencendo aparecem aqui. As vencidas ganham uma faixa vermelha. O botão <strong>Avisar</strong> abre o WhatsApp com a mensagem pronta; quem já foi avisado sai da lista.</p>"
     + destaque("Avisar revisão é a forma mais barata de trazer o cliente de volta.")),
]
B.append({"titulo": "Lançamentos", "cor": "#2a43ff", "imagem": f"{R}/img/capa-lancamentos.webp",
          "resumo": "O dia a dia do balcão: ordem de serviço, orçamento pelo link, recebimentos, venda balcão, notas, despesas e revisões.", "ativ": [
    {"tipo": "video", "titulo": "Vídeo: a ordem de serviço do começo ao fim", "url": f"{R}/videos/ordem-de-servico.mp4",
     "descricao": "Da chegada do carro à entrega: orçamento, aprovação pelo link, execução e pagamento dividido."},
    {"tipo": "pagina", "titulo": "Pílulas: sete rotinas do balcão", "descricao": GALERIA},
    {"tipo": "h5p", "titulo": "Simulador: a OS da Denise", "url": f"{R}/interativos/simulador-os.html",
     "descricao": "Você está na recepção. Escolha o que fazer em cada cena e veja a ordem de serviço — e tudo o que o sistema faz sozinho — ganhar vida."},
    {"tipo": "livro", "titulo": "Livro: do carro na porta ao carro entregue", "config": {"capitulos": [{"titulo": t, "conteudo": c} for t, c in CAP_LANC]},
     "descricao": "Nove capítulos, com as telas e as pílulas de cada rotina."},
    {"tipo": "questionario", "titulo": "Teste: lançamentos", "nota": 10, "conclusao": "nota", "descricao": "8 questões com correção na hora.", "config": {"tentativas": 0}, "questoes": [
        ("multipla", "Um carro que já veio à oficina chegou. Qual é o jeito mais rápido de abrir a OS?", ["Procurar o cliente na lista", "Digitar a placa: o carro e o dono aparecem sozinhos", "Abrir uma venda balcão", "Copiar uma OS antiga"], 1, "A placa traz o veículo, o dono e o último km."),
        ("multipla", "A cliente aprovou só uma parte do orçamento pelo link. O que acontece com o que ela recusou?", ["Entra no total mesmo assim", "Fica riscado e fora do total", "A OS é cancelada", "Vira uma nova OS"], 1, "Os itens recusados ficam registrados, mas não são cobrados."),
        ("verdadeiro_falso", "Quem responde pelo link do orçamento é o cliente cadastrado na OS, e a resposta fica no nome dele.", None, 0, "O link vai para o celular do cliente cadastrado, que é o responsável pela aprovação."),
        ("selecao", "O que o sistema faz sozinho quando a OS é entregue? (marque todas)", ["Agenda a próxima revisão", "Registra a garantia de cada item", "Calcula a comissão do mecânico", "Fecha o caixa do dia"], [0, 1, 2], "O fechamento do caixa é feito pelo financeiro no fim do dia."),
        ("multipla", "A cliente pagou R$ 100 no Pix e o resto em dinheiro. Como registrar?", ["Tudo como dinheiro", "Dividir o recebimento em duas formas", "Lançar o Pix como despesa", "Receber só o Pix"], 1, "Cada forma no seu lugar: o Pix na conta, o dinheiro na gaveta."),
        ("multipla", "O que acontece quando você lança uma nota de compra pelo XML?", ["Só cria o fornecedor", "O estoque sobe, o custo atualiza e as parcelas viram contas a pagar", "A nota é enviada para a contabilidade", "As peças são vendidas"], 1, "A nota atualiza estoque, custo e contas a pagar de uma vez."),
        ("multipla", "Tirou R$ 50 da gaveta para comprar material de limpeza. Como registrar?", ["Suprimento", "Sangria", "Venda balcão", "Não precisa registrar"], 1, "Dinheiro que sai da gaveta é sangria."),
        ("verdadeiro_falso", "Na venda balcão não há carro: escolhe-se a peça, recebe-se e o estoque baixa.", None, 0, "É a venda de peças sem veículo na oficina."),
    ]},
    {"tipo": "tarefa", "titulo": "Prática: uma OS completa", "nota": 10, "conclusao": "manual",
     "descricao": "<p>Faça uma OS de ponta a ponta (pode ser com um carro seu ou de teste):</p><ol><li>Abra pela placa e marque o checklist.</li><li>Lance um serviço e uma peça.</li><li>Envie o orçamento pelo WhatsApp para o seu próprio celular e aprove uma parte pelo link.</li><li>Avance até Pronta, receba dividindo em duas formas e entregue.</li></ol><p>Envie um print da OS entregue e conte o que o sistema fez sozinho na entrega.</p>",
     "config": {"envio_texto": True, "envio_arquivo": True, "max_arquivos": 3}},
]})

# 4. Relatórios e conferências
CAP_REL = [
    ("Caixa do dia", img("caixa", "Caixa do dia") +
     "<p>Tudo o que entrou hoje, por forma, os carros prontos esperando pagamento e o <strong>esperado na gaveta</strong>. Abra o caixa de manhã com o troco e acompanhe ao longo do dia.</p>"),
    ("Fechar o caixa", "<p>No fim do dia, conte o dinheiro da gaveta e toque em <strong>Fechar caixa</strong>. O sistema compara com o esperado e mostra se sobrou ou faltou.</p>"
     + destaque("<strong>Esperado = abertura + recebido em dinheiro + suprimentos − sangrias.</strong> Pix, cartão e vendas a prazo não passam pela gaveta.")
     + dica("uma falta que se repete é sinal para combinar com a equipe: toda retirada vira sangria na hora.")),
    ("Financeiro", img("financeiro", "Financeiro, resumo do mês") +
     "<p>O mês da oficina num cartão: o resultado, o que os clientes ainda vão pagar, o cartão que vai cair e as contas a pagar dos próximos dias. Nas abas, <strong>A receber</strong> (baixa das vendas a prazo com Recebi), cartão, despesas e categorias.</p>"
     "<p>No começo do mês é normal o resultado aparecer negativo: o aluguel e as contas fixas chegam antes do faturamento.</p>"),
    ("Comissões", img("comissoes", "Comissões do mês") +
     "<p>Calculadas na entrega da OS, sobre os itens aprovados (com o desconto rateado). Toque no mecânico para ver o detalhe por OS e <strong>registrar o pagamento</strong>. O mecânico vê só a comissão dele.</p>"
     + video("pilula-pagar-comissao", "Pílula: pagar a comissão")),
    ("Relatórios", img("relatorios", "Relatórios do período") +
     "<p>Escolha o período e veja o faturamento, o ticket médio, o tempo médio no pátio, o faturamento por dia, os serviços mais feitos e as peças que mais vendem. Dá para baixar a planilha.</p>"),
    ("Auditoria", img("auditoria", "Auditoria") +
     "<p>Quem fez o quê e quando: criação, alteração e exclusão de registros, com o antes e o depois. Use quando algo “sumiu” ou um valor mudou sem explicação.</p>"),
    ("A rotina de quem confere", "<table><tr><th>Quando</th><th>O que conferir</th></tr>"
     "<tr><td>Todo dia</td><td>Fechar o caixa; olhar os prontos com saldo a receber; avisar as revisões vencidas</td></tr>"
     "<tr><td>Toda semana</td><td>Peças com aviso Repor; contas a pagar dos próximos 7 dias; vendas a prazo vencidas</td></tr>"
     "<tr><td>Todo mês</td><td>Resultado no Financeiro; pagar as comissões; comparar o faturamento com o mês anterior nos Relatórios</td></tr></table>"),
]
B.append({"titulo": "Relatórios e conferências", "cor": "#e8590c", "imagem": f"{R}/img/capa-relatorios.webp",
          "resumo": "Caixa do dia, fechamento, Financeiro, comissões, relatórios e auditoria: conferir para confiar nos números.", "ativ": [
    {"tipo": "video", "titulo": "Vídeo: estoque e financeiro", "url": f"{R}/videos/estoque-e-financeiro.mp4",
     "descricao": "Peças, nota pelo XML, caixa do dia, sangria, fechamento, contas a receber, despesas, comissões e relatórios."},
    {"tipo": "livro", "titulo": "Livro: conferir para confiar", "config": {"capitulos": [{"titulo": t, "conteudo": c} for t, c in CAP_REL]},
     "descricao": "Sete capítulos, terminando com a rotina diária, semanal e mensal de quem confere."},
    {"tipo": "h5p", "titulo": "Desafio: feche o caixa da terça-feira", "url": f"{R}/interativos/fechamento-caixa.html",
     "descricao": "Descubra o que mexe na gaveta, calcule o esperado e feche o caixa. A conta vai se montando na sua frente."},
    {"tipo": "questionario", "titulo": "Avaliação final do curso", "nota": 10, "conclusao": "nota",
     "descricao": "10 questões sobre os quatro blocos. Precisa de 7 para concluir com folga — e pode refazer quantas vezes quiser.", "config": {"tentativas": 0}, "questoes": [
        ("numerica", "Abertura com R$ 100 de troco, R$ 45 de venda em dinheiro, sangria de R$ 50 e R$ 230 em dinheiro de uma OS. Quanto deveria ter na gaveta? (só o número)", None, "325", "100 + 45 − 50 + 230 = 325."),
        ("verdadeiro_falso", "Um recebimento no Pix aumenta o dinheiro esperado na gaveta.", None, 1, "Pix vai para a conta, não para a gaveta."),
        ("multipla", "O esperado na gaveta era R$ 375 e foram contados R$ 355. O que o fechamento mostra?", ["Sobra de R$ 20", "Falta de R$ 20", "Caixa certo", "Erro no sistema"], 1, "Contado menor que o esperado é falta."),
        ("multipla", "Quando a comissão do mecânico é calculada?", ["Quando a OS é aberta", "Na entrega da OS, sobre os itens aprovados", "No fim do mês, manualmente", "Quando o cliente aprova o orçamento"], 1, "A comissão nasce na entrega, sobre o que foi aprovado."),
        ("multipla", "Alguém cancelou uma OS e ninguém assume. Onde ver quem foi?", ["Relatórios", "Auditoria", "Caixa do dia", "Comissões"], 1, "A Auditoria registra quem fez o quê e quando."),
        ("selecao", "O que os Relatórios mostram no período escolhido? (marque todas)", ["Faturamento por dia", "Serviços mais feitos", "Peças que mais vendem", "Senha dos usuários"], [0, 1, 2], "Senha nunca aparece em lugar nenhum do sistema."),
        ("verdadeiro_falso", "No começo do mês, o resultado do Financeiro pode aparecer negativo mesmo com a oficina indo bem.", None, 0, "As contas fixas chegam antes do faturamento do mês."),
        ("multipla", "Qual destes é um cadastro (e não um lançamento)?", ["Despesa de energia", "Serviço “Troca de óleo” com refazer a cada 10.000 km", "Venda balcão", "Nota fiscal pelo XML"], 1, "Serviço é cadastro; os demais são lançamentos."),
        ("multipla", "Onde fica o checklist de entrada?", ["Configurações › OS e mensagens", "Cadastros › Serviços", "Caixa do dia", "Relatórios"], 0, "É uma configuração inicial, em OS e mensagens."),
        ("multipla", "A vista da semana de quem confere inclui:", ["Peças com aviso Repor e contas a pagar dos próximos 7 dias", "Trocar a logo", "Convidar usuários", "Mudar o fuso horário"], 0, "Toda semana: repor peças e olhar as contas que vencem."),
    ]},
    {"tipo": "escolha", "titulo": "Como foi o curso para você?", "conclusao": "manual",
     "descricao": "<p>Sua resposta ajuda a InterfaceBI a melhorar o curso e o sistema.</p>",
     "config": {"opcoes": ["Uau! Aprendi muito", "Bom, mas quero mais exemplos", "Ainda tenho dúvidas (vou postar no fórum)"], "resultado": "apos", "mudar": True}},
]})


# ───────────────────────────── SQL ─────────────────────────────
def sql():
    L = ["-- Curso \"InterfaceOficina na prática\" (gerado por cursos/interfaceoficina/gerar_curso.py; não edite à mão).",
         "-- Mídia e interativos em /cursos/interfaceoficina, publicados junto com o LMS. Idempotente: recria o curso se já existir.",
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
