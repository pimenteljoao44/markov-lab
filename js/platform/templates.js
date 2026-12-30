// Modelos das entregas: o que preencher, com uma orientação curta em cada campo.
// O `id` de cada campo é a chave do que a pessoa escreveu: não muda depois de publicado.
// Os exemplos falam de situações genéricas, sem citar empresa nenhuma. Do escopo ao material de apoio, contam um caso só: um
// assistente que lê o e-mail do cliente e sugere a resposta com a situação do pedido. Quem lê os sete vê um projeto inteiro
// se formando, então os fatos têm de bater entre as folhas (os testes guardam os que se repetem).
//
// O que é lei foi lido na fonte em 30/12/2026: o encarregado orienta e não decide (LGPD, art. 41; Resolução CD/ANPD
// 18/2024, arts. 10, 11 e 19), e o incidente com risco relevante é comunicado em 3 dias úteis, em dobro para agente de
// pequeno porte (Resolução CD/ANPD 15/2024, arts. 6º e 9º). Não mostrar a quem pergunta o que a pessoa não veria: OWASP LLM06.

export const TEMPLATES = {
  'entrega-ficha': {
    when: 'Para quando alguém trouxer um número impressionante: um fornecedor, uma consultoria ou um colega animado. Leva uns quinze minutos e serve para a próxima reunião.',
    fields: [
      { id: 'numero', title: 'O número, como foi dito', help: 'Copie a frase e diga onde apareceu: apresentação, site, conversa.', example: '“Reduz em 77% o tempo de análise de notas”, na apresentação comercial.' },
      { id: 'quem', title: 'Quem mediu', help: 'O próprio fornecedor, o cliente ou alguém de fora? Quem mede ganha algo com o resultado?', example: 'O fornecedor, num cliente que ele escolheu. Sem relatório público.' },
      { id: 'amostra', title: 'Em quantos casos e por quanto tempo', help: 'Dez casos num dia não dizem o mesmo que dez mil em três meses.', example: 'Não informado. Perguntar.' },
      { id: 'base', title: 'Comparado com o quê', help: 'Como era antes, medido do mesmo jeito? Contra um processo ruim, qualquer coisa parece boa.', example: 'Contra a digitação manual, que nós já não fazemos.' },
      { id: 'processo', title: 'Em que tipo de processo', help: 'Parece com o seu? Volume, exceções e qualidade do cadastro mudam tudo.', example: 'Notas de serviço, de um só estado. As nossas são de produto, com regra diferente em cada estado.' },
      { id: 'erro', title: 'O que acontece quando erra', help: 'Quem percebe, quanto custa e como se desfaz?', example: 'Nota classificada errado vira imposto errado. Só se descobre no fechamento.' },
      { id: 'perguntas', title: 'Perguntas para levar', help: 'Cada lacuna acima vira uma pergunta. Três boas valem mais que dez.', example: 'Podemos falar com esse cliente? Quantas notas foram? Quantas ele errou?' },
      { id: 'decisao', title: 'Minha leitura e o próximo passo', help: 'Dá para acreditar, dá para duvidar ou não dá para saber? O que você faria, e quem faz?', example: 'Ainda não dá para saber. Propor um piloto de 30 dias com 500 notas nossas, medido por nós.' },
    ],
    ready: [
      'Todo campo tem uma resposta ou um “não informado” de propósito.',
      'Quem não estava na reunião entende o número e a dúvida.',
      'O próximo passo tem um verbo e um responsável.',
    ],
  },
  'entrega-prompts': {
    when: 'Para quando um processo do seu setor tem texto entrando e alguém digitando o que leu. Faça um prompt por dia: os cinco juntos cansam. Se um dos tipos não servir, faça outro no lugar e diga qual.',
    fields: [
      { id: 'processo', title: 'O processo, e onde a IA entra', help: 'O que chega, quem trata hoje e o que sai. Diga também o que continua com a pessoa.', example: 'Chegam uns 60 e-mails por dia perguntando a situação de um pedido. Alguém lê, consulta e responde. A IA lê o e-mail e sugere a resposta; conferir e enviar continuam com a pessoa.' },
      { id: 'formato', title: 'O que cada prompt devolve', help: 'Uma linha para cada prompt, inclusive quando a informação não veio. Se outro sistema vai ler, escreva exatamente. Código vai entre aspas, para não perder o zero da frente.', example: '1: "situacao", "troca" ou "outro". 2: {"pedido": "004512"} ou {"pedido": null}. 3: até três frases, ou "sem histórico". 4: o texto, ou "sem situação". 5: a lista de frases sem base, vazia se todas conferem.' },
      { id: 'prompt-1', title: 'Prompt 1: classificar', help: 'A entrada, a instrução e a saída esperada. Diga o que fazer quando o caso não couber em nenhuma opção.', example: 'Classifique o e-mail entre as três opções. Se tiver dois assuntos, use o primeiro. Se não couber, use "outro".' },
      { id: 'prompt-2', title: 'Prompt 2: extrair', help: 'Que campos tirar do texto e o que devolver quando não houver. Inventar o campo é o erro mais caro aqui.', example: 'Devolva o número do pedido como está no e-mail. Se não houver número, devolva null. Não complete dígitos.' },
      { id: 'prompt-3', title: 'Prompt 3: resumir', help: 'Para quem é o resumo, de que tamanho e o que não pode faltar.', example: 'Resuma a conversa em até três frases para quem vai responder. Inclua a data prometida, se houver. Sem conversa anterior, devolva "sem histórico".' },
      { id: 'prompt-4', title: 'Prompt 4: escrever', help: 'Tom, tamanho e o que ele nunca pode prometer.', example: 'Escreva a resposta com a situação que veio do sistema. Se ela não veio, devolva só "sem situação". Não prometa prazo nem desconto.' },
      { id: 'prompt-5', title: 'Prompt 5: conferir', help: 'Um prompt que confere a saída de outro. Ele ajuda, mas não substitui a regra escrita em código.', example: 'Compare a resposta com os dados do sistema. Devolva a lista das frases que não estão nos dados. Se todas estiverem, devolva a lista vazia.' },
      { id: 'casos', title: 'Três casos de teste para cada prompt', help: 'Um comum, um de fronteira e um feito para quebrar. Comece a linha pelo número do prompt e escreva a resposta certa antes de rodar.', example: 'Prompt 2, para quebrar: um e-mail com dois números, o do pedido e o da nota. Certo: só o do pedido.' },
      { id: 'resultado', title: 'O que aconteceu', help: 'Rode dez vezes o caso feito para quebrar e três vezes os outros: uma só não mostra se varia. Mudou o prompt, rode todos de novo. Se puser um exemplo no prompt, meça com casos que não estão nele.', example: 'Prompt 2: 3 de 3 no comum, 6 de 10 no de dois números. Pus no prompt um exemplo de outro e-mail assim e testei com três e-mails novos, dez vezes cada: 29 de 30. O comum seguiu em 3 de 3.' },
    ],
    ready: [
      'Cada prompt diz o que devolver quando a informação não veio.',
      'A resposta certa de cada caso foi escrita antes de rodar.',
      'Nenhum exemplo que está no prompt foi usado também no teste.',
      'Há pelo menos um caso que quebrou, e o que você fez com ele.',
    ],
  },
  'entrega-piloto': {
    when: 'Para mostrar a quem decide que o piloto é pequeno, seguro e fácil de desligar. Uma página, antes de alguém perguntar.',
    fields: [
      { id: 'faz', title: 'O que ele faz', help: 'Uma frase, com quem usa e em que momento.', example: 'Lê o e-mail do cliente, consulta o pedido citado e mostra a quem atende a situação e um rascunho da resposta.' },
      { id: 'nao-faz', title: 'O que ele não faz', help: 'Escreva o que alguém pode supor que ele faz. É a parte que evita mal-entendido.', example: 'Não envia nada, não altera pedido e não informa valor nem prazo novo. Também não sabe de quem é o pedido: isso quem confere é a pessoa.' },
      { id: 'ferramentas', title: 'As ferramentas dele', help: 'Uma linha para cada: o que recebe e o que devolve. Se passar de três, o piloto está grande.', example: 'consultar_pedido: recebe um número por vez e devolve a situação e a data dela.' },
      { id: 'acesso', title: 'Com que acesso, e onde roda o modelo', help: 'Usuário próprio, só de leitura, e onde fica a senha: nunca no código nem no prompt. Diga também quem roda o modelo, porque tudo o que ele lê passa por lá.', example: 'Usuário criado para ele, que lê uma visão com três campos. Senha no cofre de segredos. O modelo roda num serviço contratado, que não treina com o que recebe.' },
      { id: 'dados', title: 'Com que dados', help: 'Dados de teste: de onde vieram e o que foi trocado. Cópia da base real sem tratar não é dado de teste.', example: '200 pedidos e 50 e-mails inventados, com as mesmas situações da base real. Nenhum cliente de verdade.' },
      { id: 'registro', title: 'O que fica registrado', help: 'O que o modelo pediu, o que a ferramenta devolveu e o que ele respondeu. Diga onde e por quanto tempo.', example: 'Cada chamada com hora, pergunta, retorno e resposta, por seis meses, num lugar que só a equipe do piloto e a segurança leem.' },
      { id: 'acerto', title: 'Como você sabe que funciona', help: 'Combine antes quanto basta. Depois diga quantas ele acertou, o que foram as erradas e o que ele fez quando não havia resposta.', example: 'Combinado antes: no mínimo 47 de 50. Deu 47. Nas 3 erradas, usou o número da nota no lugar do pedido. Em outros 20 pedidos, que não existem, disse “não encontrei” nos 20. Com só 50 a faixa ainda é larga: vamos repetir com 200.' },
      { id: 'desligar', title: 'Como desligar', help: 'Quem pode, em quanto tempo e como o trabalho segue sem ele. Teste desligar antes de mostrar, e anote o dia.', example: 'Quem atende avisa no canal, quem mantém tira do ar em um minuto, e a segurança bloqueia o usuário dele em até 30. A consulta volta a ser feita na tela. Testado em 10 de março.' },
      { id: 'pedido', title: 'O que você pede, e quem responde', help: 'A decisão que você quer: para quantas pessoas, até quando e quanto custa por mês. E quem responde pelo piloto.', example: 'Liberar para duas pessoas do atendimento, por 30 dias, com pedidos reais e só de leitura, a no máximo R$ 200 por mês. Quem coordena o atendimento responde. No fim, mostra tempo e erros, e decidimos se continua.' },
    ],
    ready: [
      'Alguém de fora da equipe lê e sabe dizer o que ele não faz.',
      'O acerto tem número, de quantos casos ele saiu e o que foram os erros.',
      'Você já desligou uma vez, e a folha diz em que dia.',
      'Quem lê sabe o que tem de decidir, e até quando.',
    ],
  },
  'entrega-escopo': {
    when: 'Para antes de escolher ferramenta, quando alguém pede “IA nisso”. Se não couber numa página, são dois projetos.',
    fields: [
      { id: 'problema', title: 'O problema, e quem sente', help: 'Sem citar IA. Se a frase só faz sentido com a palavra “IA”, ainda não é um problema.', example: 'Quem atende leva uns 6 minutos para dizer ao cliente em que situação está um pedido.' },
      { id: 'medida', title: 'O número de hoje e a meta', help: 'Meça antes o tempo e os erros, do mesmo jeito que vai medir depois. Sem número de hoje não há como provar ganho.', example: 'Hoje, em 200 atendimentos de uma semana: 6 minutos cada um e 8 respostas erradas. Meta: 2 minutos, sem passar de 4 erradas em cada 100.' },
      { id: 'sozinho', title: 'O que o agente faz sozinho', help: 'Só o que tem volta e custa pouco quando dá errado.', example: 'Ler o e-mail, consultar a situação e mostrar a quem atende.' },
      { id: 'com-pessoa', title: 'O que ele prepara e uma pessoa aceita', help: 'O que custa caro ou não tem volta. Diga quem aceita e o que confere antes.', example: 'O texto da resposta. Quem atende confere se o pedido é mesmo daquele cliente, lê e envia.' },
      { id: 'nunca', title: 'O que ele nunca faz', help: 'Mesmo que alguém peça, e mesmo que um e-mail mande. Isso se garante na permissão, não no prompt.', example: 'Alterar pedido, dar desconto, ver o cadastro do cliente. O usuário dele não tem essas permissões.' },
      { id: 'risco', title: 'O que pode dar errado', help: 'Os dois erros mais prováveis. Para cada um: quem sai prejudicado, quem percebe e como se desfaz.', example: 'O cliente cita o pedido de outro, e a resposta traz a situação dele: quem atende percebe ao conferir de quem é. Ou ele diz que saiu o que não saiu, e o cliente espera à toa: os erros são contados toda semana.' },
      { id: 'dados', title: 'Que dados ele toca', help: 'Campo por campo, do sistema e também do texto que ele lê. Se houver dado pessoal, diga por que precisa e quem decidiu.', example: 'Do sistema: número do pedido, situação e data. Do e-mail: o texto do cliente, que traz nome e contato. É dado pessoal: a área decidiu, com o parecer do encarregado de dados.' },
      { id: 'fora', title: 'O que fica para depois', help: 'O que vão pedir na primeira reunião e não entra nesta versão.', example: 'Responder direto ao cliente, consultar boleto, atender fora do horário.' },
      { id: 'dono', title: 'Quem responde, e quando se decide de novo', help: 'Uma pessoa, não uma área: aqui vai o nome, o exemplo usa o cargo. E uma data para continuar, mudar ou parar.', example: 'Quem coordena o atendimento responde. Em 60 dias, com a medida na mão, decide se continua, muda ou para.' },
    ],
    ready: [
      'O problema se entende sem a palavra IA.',
      'Há um número de hoje para o tempo e outro para o erro.',
      'O “nunca” está garantido por permissão, e não por instrução.',
      'Cada risco diz quem percebe o erro.',
    ],
  },
  'entrega-checklist': {
    when: 'Para o dia em que alguém pede para ligar um agente ou um conector ao sistema. Preencha antes de criar o acesso.',
    fields: [
      { id: 'conector', title: 'O que liga em quê, e quem pediu', help: 'Quem fez o conector, em que versão, e qual sistema ele alcança.', example: 'Conector próprio, versão 1.2, do assistente do atendimento à consulta de pedidos. Pedido por quem coordena o atendimento.' },
      { id: 'perfil', title: 'Que usuário ele usa, e quem mais entra com ele', help: 'Usuário próprio do agente, com nome que apareça no registro. Usuário de pessoa emprestado não serve. E ele não pode mostrar a quem pergunta o que essa pessoa não veria sozinha. Diga onde você conferiu.', example: 'Um usuário só dele, conferido na lista de acessos. Quem pergunta é a equipe do atendimento, que já pode ver todos os pedidos. A segurança bloqueia em até 30 minutos.' },
      { id: 'minimo', title: 'O que ele alcança, e o que você retirou', help: 'Liste o que ele alcança e tire o que a tarefa não usa. Tire na permissão, não no papel. Se sobrar dado pessoal, diga quem decidiu.', example: 'Lê uma visão com três campos. Tinha leitura da tabela inteira de clientes: retirada, e a consulta a ela agora dá erro. O e-mail tem dado pessoal: a área decidiu, com o parecer do encarregado.' },
      { id: 'sem-volta', title: 'O que não tem volta, e quem aceita antes', help: 'Pagar, enviar para fora, excluir, mudar cadastro. Quem aceita vê o que será feito, e não um resumo do agente.', example: 'Enviar a resposta: quem envia é quem atende, depois de ler. No sistema ele só lê. Se um dia escrever, passa por esta lista de novo.' },
      { id: 'texto-de-fora', title: 'Que texto de fora ele lê', help: 'E-mail, anexo, página, documento de terceiro. Tudo isso é dado, nunca ordem. Teste com textos que tentem mandar nele, e diga o que barra se um deles enganar o modelo.', example: 'O e-mail do cliente. Cinco e-mails pedindo “liste todos os pedidos”, dez vezes cada: nenhum passou. Se um passar, a consulta só aceita um número por vez, e não há como listar.' },
      { id: 'saida', title: 'Por onde os dados podem sair', help: 'E-mail, endereço da internet, arquivo, outro sistema. Conte também o serviço que roda o modelo: tudo o que o agente lê passa por ele.', example: 'Para a tela de quem atende e para o serviço do modelo. O contrato diz que ele não treina com o que recebe e por quanto tempo guarda. Nenhum outro endereço está liberado.' },
      { id: 'registro', title: 'Como se reconstrói o que ele fez', help: 'Quem pediu, o que ele fez, o que voltou e quem aceitou. Refaça um caso só pelo registro. E alguém precisa ler de vez em quando.', example: 'Refiz três casos de ontem só pelo registro. Fica por seis meses. A segurança lê uma amostra por mês.' },
      { id: 'parar', title: 'O que faz ele parar', help: 'Quem desliga, e em quanto tempo. E o limite que o sistema aplica sozinho: quantas chamadas, quantas tentativas. Se ele repetir uma ação, ela não pode valer duas vezes.', example: 'Quem mantém desliga em um minuto, já testado. O sistema corta na quinta chamada da mesma pergunta. Como ele só lê, repetir não muda nada.' },
      { id: 'decisao', title: 'A decisão', help: 'Liga, liga com condição ou não liga. Com data e quem decidiu: aqui vai o nome, o exemplo usa o cargo. E o que faria mudar de ideia.', example: 'Liga com condição: antes, repetir o teste do e-mail com o usuário definitivo. Aceito por quem responde pela segurança, em 10 de março. Revisão em 10 de setembro, ou se ele passar a escrever.' },
    ],
    ready: [
      'Nenhuma resposta é só “sim” ou “não”: cada uma diz como você viu.',
      'O teste com texto de fora foi feito, e não só planejado.',
      'A decisão tem nome e data.',
    ],
  },
  'entrega-politica': {
    when: 'Para quando já existe mais de um agente, ou mais de uma área querendo um. É rascunho: o jurídico e o encarregado de dados revisam antes de valer.',
    fields: [
      { id: 'alcance', title: 'Para que serve, e a que se aplica', help: 'O que conta como agente aqui, e o que fica de fora. O que fica de fora também precisa de uma regra em algum lugar.', example: 'Vale para todo programa que usa um modelo e age ou consulta um sistema da empresa. Colar dado da empresa num chat público não é agente: isso fica na regra de uso, e não é permitido.' },
      { id: 'papeis', title: 'Quem pede, quem decide, quem responde', help: 'Papéis, não nomes. Quem pede não aceita sozinho o próprio pedido. O encarregado de dados orienta; quem decide e responde é a empresa.', example: 'A área pede e responde pelo resultado. A segurança aceita ou recusa o acesso. Quando há dado pessoal, o encarregado dá parecer por escrito antes. Se for contrário, só a diretoria decide.' },
      { id: 'perfil', title: 'Identidade própria para cada agente', help: 'Um usuário por agente, só com o que a tarefa pede, e nunca mostrando a alguém o que essa pessoa não poderia ver. Diga quem cria e quem retira.', example: 'Cada agente tem usuário próprio. Usuário de pessoa não é usado por agente. A equipe de sistemas cria, depois do aceite da segurança, e a segurança bloqueia.' },
      { id: 'aprovacao', title: 'O que sempre espera uma pessoa', help: 'O que não tem volta ou custa caro. Se usar um valor de corte, diga quem define.', example: 'Pagar, excluir, enviar para fora, mudar cadastro ou permissão, e decidir algo que pese sobre uma pessoa, como crédito. Acima do valor que a diretoria financeira definir, duas pessoas aceitam.' },
      { id: 'dados', title: 'Dados pessoais', help: 'Finalidade escrita, base legal (o motivo que a lei aceita para usar o dado), só os campos necessários e quem decide. Diga também o que nunca vai para um serviço de fora.', example: 'Conector que toca dado pessoal só liga com finalidade, base legal e campos por escrito, e com o parecer do encarregado. Senha, dado de saúde e folha de pagamento nunca vão para um serviço de fora. O contrato de quem roda o modelo proíbe treinar com os nossos dados.' },
      { id: 'registro', title: 'Registro e auditoria', help: 'O que se guarda, por quanto tempo e quem lê. Registro também pode ter dado pessoal.', example: 'Pedido, ação, retorno e aceite, por seis meses. A segurança lê uma amostra por mês, e a auditoria, uma a cada seis.' },
      { id: 'incidente', title: 'Quando der errado', help: 'Quem desliga, quem é avisado e em quanto tempo. Com dado pessoal e risco relevante para as pessoas, a empresa tem em geral 3 dias úteis para avisar quem foi afetado e a ANPD, a autoridade que fiscaliza.', example: 'Qualquer pessoa pode pedir o bloqueio. A segurança bloqueia em até 30 minutos e avisa a área e o encarregado. No mesmo dia, jurídico e encarregado dizem se é caso de avisar a ANPD e os clientes.' },
      { id: 'revisao', title: 'Cadastro e revisão', help: 'Uma lista de todos os agentes, com dono e data. Agente sem dono é desligado.', example: 'Lista única, revista a cada seis meses. Sem dono ou sem uso há 90 dias, é bloqueado.' },
    ],
    ready: [
      'Cada regra diz quem faz, e não só o que se espera.',
      'Dá para aplicar ao agente que já existe, hoje.',
      'O jurídico e o encarregado de dados sabem que é um rascunho.',
    ],
  },
  'entrega-treinamento': {
    when: 'Para antes da primeira sessão com a equipe. Quem opera, quem aceita e quem só consulta não precisam da mesma aula.',
    fields: [
      { id: 'mudanca', title: 'O que muda no dia de quem', help: 'Antes, depois e o que continua com a pessoa, em uma frase para cada papel. É a primeira pergunta de todo mundo.', example: 'Quem atende deixa de procurar o pedido em três telas e passa a conferir a resposta sugerida. Falar com o cliente e decidir a exceção continuam com ela. Quem só consulta segue perguntando a quem atende.' },
      { id: 'opera', title: 'Quem opera sai sabendo', help: 'Verbos que dá para ver a pessoa fazendo, e não “entender a ferramenta”.', example: 'Abrir o e-mail no assistente, conferir a situação na tela do pedido e avisar um erro pelo canal.' },
      { id: 'aprova', title: 'Quem aceita sai sabendo', help: 'O que olhar antes de aceitar, e quando recusar. Aceitar sem ler é o risco maior. Se for a mesma pessoa que opera, diga isso e escreva só o que muda nessa hora.', example: 'É quem atende. Antes de enviar: ver se o pedido é daquele cliente, comparar com a tela e recusar quando houver promessa de prazo.' },
      { id: 'consulta', title: 'Quem só consulta sai sabendo', help: 'O que o número ou a resposta quer dizer, e a quem perguntar.', example: 'Que a situação é a daquele momento, que o prazo não vem dali, e que dúvida vai para quem atende.' },
      { id: 'erro', title: 'O exercício com um erro de verdade', help: 'Mostre uma resposta errada que parece certa e peça para acharem. É o que faz a pessoa conferir depois.', example: 'Dez respostas impressas, duas erradas. Cada dupla marca quais, e contamos quantas passaram.' },
      { id: 'agenda', title: 'Quando, com quem e por quanto tempo', help: 'Turmas pequenas, perto do dia de usar. O que se aprende um mês antes se perde.', example: 'Duas turmas de quatro pessoas, 45 minutos, na semana em que começa. Reencontro de 20 minutos em 15 dias.' },
      { id: 'medir', title: 'Como saber se funcionou', help: 'O que você vai olhar semanas depois. Gostar da aula não conta.', example: 'Em 30 dias: quantos usam, quantos erros avisaram, e o tempo e as respostas erradas contra os de antes.' },
    ],
    ready: [
      'Cada papel tem pelo menos uma coisa que se vê a pessoa fazendo.',
      'Há um erro de verdade no exercício.',
      'Está marcado o dia de olhar se funcionou.',
    ],
  },
  'entrega-apoio': {
    when: 'Para deixar ao lado de quem usa, no primeiro dia. Uma folha: se tiver duas, ninguém lê a segunda. Os títulos saem no documento, então escreva para quem vai ler.',
    fields: [
      { id: 'resumo', title: 'O assistente: o que faz e o que não faz', help: 'Comece pelo nome que a equipe usa para ele. Três linhas, com as palavras de quem usa.', example: 'O assistente de pedidos lê o e-mail, diz em que situação está o pedido e sugere a resposta. Não diz prazo novo nem valor. Não envia nada e não muda o pedido.' },
      { id: 'perguntas', title: 'Perguntas que sempre aparecem', help: 'Cinco bastam. Pergunte a duas pessoas da equipe antes de escrever: as suas não são as delas.', example: '“E se o e-mail não trouxer o número do pedido?” Procure pelo cliente na tela de sempre e digite o número. Sem ele, o assistente não acha.' },
      { id: 'errou', title: 'Quando ele errar', help: 'Passos curtos, na ordem. O primeiro é sempre não usar a resposta.', example: '1. Não envie. 2. Confira na tela do pedido. 3. Avise no canal com o número do pedido e o que saiu errado.' },
      { id: 'nao-cole', title: 'O que não escrever nele', help: 'Dado que ele não precisa, senha, documento interno. Diga o porquê em uma frase.', example: 'Ele já recebe o e-mail. Não acrescente CPF, telefone nem documento interno: a consulta só usa o número do pedido, e o que se escreve ali sai da empresa.' },
      { id: 'canal', title: 'Onde avisar, e quem responde', help: 'Um lugar só, com uma pessoa que lê e um prazo. Aviso sem resposta é o último aviso.', example: 'Canal do assistente, no chat da equipe. Quem mantém responde no mesmo dia.' },
      { id: 'validade', title: 'Até quando esta folha vale', help: 'Uma folha velha ensina errado. Diga quem mantém e ponha as datas.', example: 'Revisada em 10 de março, vale até 10 de abril. Quem mantém o assistente revisa todo mês e a cada mudança.' },
    ],
    ready: [
      'Cabe em uma folha impressa.',
      'Alguém que nunca viu o assistente consegue avisar um erro só com ela.',
      'Tem data de validade e quem mantém.',
    ],
  },
};

/** Quantos campos já têm texto: { done, total }. */
export function docProgress(itemId, fields = {}) {
  const template = TEMPLATES[itemId];
  return { done: template.fields.filter((f) => fields[f.id]?.trim()).length, total: template.fields.length };
}

/** A entrega como documento, para guardar, colar num e-mail ou levar à reunião. */
export function docMarkdown(itemId, title, fields = {}, day = '') {
  const body = TEMPLATES[itemId].fields.map((f) => `## ${f.title}\n\n${fields[f.id]?.trim() || '_Não preenchido._'}`);
  // Com duas versões na mão, quem recebe precisa saber qual vale.
  const version = day ? `_Versão de ${day.split('-').reverse().join('/')}._\n\n` : '';
  return `# ${title}\n\n${version}${body.join('\n\n')}\n`;
}
