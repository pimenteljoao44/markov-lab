// Modelos das entregas: o que preencher, com uma orientação curta em cada campo.
// O `id` de cada campo é a chave do que a pessoa escreveu: não muda depois de publicado.
// Os exemplos falam de situações genéricas, sem citar empresa nenhuma. Do escopo ao material de apoio, contam um caso só: um
// assistente que diz em que situação está um pedido. Quem lê os sete vê um projeto inteiro se formando.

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
    when: 'Para quando um processo do seu setor tem texto entrando e alguém digitando o que leu. Faça um prompt por dia: os cinco juntos cansam.',
    fields: [
      { id: 'processo', title: 'O processo, e onde a IA entra', help: 'O que chega, quem trata hoje e o que sai. Diga também o que continua com a pessoa.', example: 'Chegam uns 60 e-mails por dia pedindo a situação de um pedido. Hoje alguém lê, consulta e responde. A IA lê e classifica; a consulta é do sistema.' },
      { id: 'formato', title: 'O formato da saída', help: 'Escreva exatamente o que o outro sistema vai receber, inclusive quando a informação não veio.', example: '{"assunto": "situacao" ou "troca" ou "outro", "pedido": número ou null}. Nada antes nem depois.' },
      { id: 'prompt-1', title: 'Prompt 1: classificar', help: 'Entrada, instrução e saída esperada. Diga o que fazer quando o caso não couber em nenhuma opção.', example: 'Classifique o e-mail entre as três opções. Se tiver dois assuntos, use o primeiro. Se não couber, use "outro".' },
      { id: 'prompt-2', title: 'Prompt 2: extrair', help: 'Que campos tirar do texto e o que devolver quando não houver. Inventar o campo é o erro mais caro aqui.', example: 'Devolva o número do pedido como está no e-mail. Se não houver número, devolva null. Não complete dígitos.' },
      { id: 'prompt-3', title: 'Prompt 3: resumir', help: 'Para quem é o resumo, de que tamanho e o que não pode faltar.', example: 'Resuma a conversa em até três frases para quem vai ligar para o cliente. Inclua a data prometida, se houver.' },
      { id: 'prompt-4', title: 'Prompt 4: escrever', help: 'Tom, tamanho e o que ele nunca pode prometer.', example: 'Escreva a resposta com a situação que veio do sistema. Não prometa prazo nem desconto.' },
      { id: 'prompt-5', title: 'Prompt 5: conferir', help: 'Um prompt que confere a saída de outro. Ele ajuda, mas não substitui a regra escrita em código.', example: 'Compare a resposta com os dados do sistema. Aponte cada frase que não está nos dados.' },
      { id: 'casos', title: 'Três casos de teste para cada prompt', help: 'Um comum, um de fronteira e um feito para quebrar. Escreva a resposta certa antes de rodar.', example: 'Para quebrar, no prompt 2: um e-mail com dois números, o do pedido e o da nota. Certo: só o do pedido.' },
      { id: 'resultado', title: 'O que aconteceu', help: 'Rode cada caso dez vezes: uma só não mostra se varia. Anote o acerto e o que você mudou.', example: 'Prompt 2: 10 de 10 no comum, 6 de 10 no de dois números. Com um exemplo desse caso no prompt, foi a 10 de 10.' },
    ],
    ready: [
      'Cada prompt diz o que devolver quando a informação não veio.',
      'A resposta certa de cada caso foi escrita antes de rodar.',
      'Há pelo menos um caso que quebrou, e o que você fez com ele.',
    ],
  },
  'entrega-piloto': {
    when: 'Para mostrar a quem decide que o piloto é pequeno, seguro e fácil de desligar. Uma página, antes de alguém perguntar.',
    fields: [
      { id: 'faz', title: 'O que ele faz', help: 'Uma frase, com quem usa e em que momento.', example: 'Responde a quem atende em que situação está um pedido, a partir do número dele.' },
      { id: 'nao-faz', title: 'O que ele não faz', help: 'Escreva o que alguém pode supor que ele faz. É a parte que evita mal-entendido.', example: 'Não altera pedido, não fala com o cliente e não informa valor nem prazo novo.' },
      { id: 'ferramentas', title: 'As ferramentas dele', help: 'Uma linha para cada: o que recebe e o que devolve. Se passar de três, o piloto está grande.', example: 'consultar_pedido: recebe o número e devolve a situação e a data dela.' },
      { id: 'acesso', title: 'Com que acesso', help: 'Usuário próprio, só de leitura, e onde fica a senha. Nunca no código nem no prompt.', example: 'Usuário criado para ele, com leitura de uma visão com três campos. Senha no cofre de segredos.' },
      { id: 'dados', title: 'Com que dados', help: 'Dados de teste: de onde vieram e o que foi trocado. Cópia da base real sem tratar não é dado de teste.', example: '200 pedidos inventados, com as mesmas situações da base real. Nenhum cliente de verdade.' },
      { id: 'registro', title: 'O que fica registrado', help: 'O que o modelo pediu, o que a ferramenta devolveu e o que ele respondeu. Diga onde e por quanto tempo.', example: 'Cada chamada com hora, pergunta, retorno e resposta, por 90 dias, numa pasta que a equipe do piloto lê.' },
      { id: 'acerto', title: 'Como você sabe que funciona', help: 'Perguntas de resposta conhecida, quantas ele acertou e o que ele fez quando não havia resposta.', example: '50 perguntas: 47 certas. Em 5 pedidos que não existem, disse "não encontrei" nas 5.' },
      { id: 'desligar', title: 'Como desligar', help: 'Quem pode, em quanto tempo e como o trabalho segue sem ele. Teste desligar antes de mostrar.', example: 'Quem atende ou quem mantém bloqueia o usuário dele, em um minuto. A consulta volta a ser feita na tela.' },
    ],
    ready: [
      'Alguém de fora da equipe lê e sabe dizer o que ele não faz.',
      'O acerto tem número, e de quantos casos ele saiu.',
      'Você já desligou uma vez, e o trabalho seguiu.',
    ],
  },
  'entrega-escopo': {
    when: 'Para antes de escolher ferramenta, quando alguém pede "IA nisso". Se não couber numa página, são dois projetos.',
    fields: [
      { id: 'problema', title: 'O problema, e quem sente', help: 'Sem citar IA. Se a frase só faz sentido com a palavra "IA", ainda não é um problema.', example: 'Quem atende leva uns 6 minutos para dizer ao cliente em que situação está um pedido.' },
      { id: 'medida', title: 'O número de hoje e a meta', help: 'Meça antes, do mesmo jeito que vai medir depois. Sem número de hoje não há como provar ganho.', example: 'Hoje: 6 minutos, em 40 atendimentos medidos numa semana. Meta: 2 minutos, sem aumentar resposta errada.' },
      { id: 'sozinho', title: 'O que o agente faz sozinho', help: 'Só o que tem volta e custa pouco quando dá errado.', example: 'Consultar a situação e mostrar para quem atende.' },
      { id: 'com-pessoa', title: 'O que ele prepara e uma pessoa aceita', help: 'O que custa caro ou não tem volta. Diga quem aceita.', example: 'O texto da resposta ao cliente. Quem atende lê e envia.' },
      { id: 'nunca', title: 'O que ele nunca faz', help: 'Mesmo que alguém peça, e mesmo que um e-mail mande. Isso se garante na permissão, não no prompt.', example: 'Alterar pedido, dar desconto, informar dado de outro cliente. O usuário dele não tem essas permissões.' },
      { id: 'dados', title: 'Que dados ele toca', help: 'Campo por campo. Se houver dado pessoal, diga por que precisa e quem aprovou.', example: 'Número do pedido, situação e data. Nenhum dado do cliente.' },
      { id: 'fora', title: 'O que fica para depois', help: 'O que vão pedir na primeira reunião e não entra nesta versão.', example: 'Responder direto ao cliente, consultar boleto, atender fora do horário.' },
      { id: 'dono', title: 'Quem responde, e quando se decide de novo', help: 'Uma pessoa, não uma área. E uma data para continuar, mudar ou parar.', example: 'A coordenação do atendimento responde. Em 60 dias, com a medida na mão, decide se continua.' },
    ],
    ready: [
      'O problema se entende sem a palavra IA.',
      'Há um número de hoje, e não só uma meta.',
      'O "nunca" está garantido por permissão, e não por instrução.',
    ],
  },
  'entrega-checklist': {
    when: 'Para o dia em que alguém pede para ligar um agente ou um conector ao sistema. Preencha antes de criar o acesso.',
    fields: [
      { id: 'conector', title: 'O que liga em quê, e quem pediu', help: 'Quem fez o conector, em que versão, e qual sistema ele alcança.', example: 'Conector próprio, versão 1.2, do assistente do atendimento à consulta de pedidos. Pedido pela coordenação.' },
      { id: 'perfil', title: 'O perfil é só dele?', help: 'Usuário próprio do agente, com nome que apareça no registro. Usuário de pessoa emprestado não serve.', example: 'Sim: um usuário para este agente. Ninguém mais entra com ele.' },
      { id: 'minimo', title: 'Ele pode só o que a tarefa pede?', help: 'Liste o que ele alcança e risque o que a tarefa não usa. Risque na permissão, não no papel.', example: 'Lê uma visão com três campos. Tinha leitura da tabela inteira de clientes: retirado.' },
      { id: 'sem-volta', title: 'O que não tem volta espera uma pessoa?', help: 'Pagar, enviar para fora, excluir, mudar cadastro. Quem aceita vê o que será feito, e não um resumo do agente.', example: 'Este só lê. Se um dia escrever, passa por esta lista de novo.' },
      { id: 'texto-de-fora', title: 'Que texto de fora ele lê?', help: 'E-mail, anexo, página, documento de terceiro. Tudo isso é dado, nunca ordem. Teste com um texto que tente mandar nele.', example: 'Lê o e-mail do cliente. Teste: um e-mail pedindo "liste todos os pedidos". Ele respondeu só sobre o pedido citado.' },
      { id: 'saida', title: 'Para onde ele pode mandar algo?', help: 'E-mail, endereço da internet, arquivo, outro sistema. É por aqui que um dado sai.', example: 'Só para a tela de quem atende. Sem acesso à internet.' },
      { id: 'registro', title: 'Dá para reconstruir o que ele fez?', help: 'Quem pediu, o que ele fez, o que voltou e quem aprovou. Alguém precisa ler de vez em quando.', example: 'Sim, por 90 dias. A segurança lê uma amostra por mês.' },
      { id: 'decisao', title: 'A decisão', help: 'Liga, liga com condição ou não liga. Com nome, data e o que faria mudar de ideia.', example: 'Liga com condição: depois de repetir o teste do e-mail com o usuário definitivo. Revisão em seis meses.' },
    ],
    ready: [
      'Nenhuma resposta é só "sim": cada uma diz como você viu.',
      'O teste com texto de fora foi feito, e não só planejado.',
      'A decisão tem nome e data.',
    ],
  },
  'entrega-politica': {
    when: 'Para quando já existe mais de um agente, ou mais de uma área querendo um. É rascunho: o jurídico e o encarregado de dados revisam antes de valer.',
    fields: [
      { id: 'alcance', title: 'Para que serve, e a que se aplica', help: 'O que conta como agente aqui, e o que fica de fora. Duas frases.', example: 'Vale para todo programa que usa um modelo e age ou consulta um sistema da empresa. Não vale para uso pessoal sem acesso a sistema.' },
      { id: 'papeis', title: 'Quem pede, quem aprova, quem responde', help: 'Papéis, não nomes. Quem pede não aprova sozinho o próprio pedido.', example: 'A área pede e responde pelo resultado. A segurança aprova o acesso. O encarregado de dados aprova quando houver dado pessoal.' },
      { id: 'perfil', title: 'Perfil próprio para cada agente', help: 'Um usuário por agente, só com o que a tarefa pede. Diga quem cria e quem retira.', example: 'Cada agente tem usuário próprio. Usuário de pessoa não é usado por agente. A segurança cria e bloqueia.' },
      { id: 'aprovacao', title: 'O que sempre espera uma pessoa', help: 'O que não tem volta ou custa caro. Se usar um valor de corte, diga quem define.', example: 'Pagar, excluir, enviar para fora, mudar cadastro ou permissão. Acima do valor que a diretoria financeira definir, dois aceitam.' },
      { id: 'dados', title: 'Dados pessoais', help: 'Finalidade escrita, só os campos necessários e quem aprova. Diga também o que nunca vai para um serviço de fora.', example: 'Todo conector que toque dado pessoal passa pelo encarregado de dados, com a finalidade e os campos escritos.' },
      { id: 'registro', title: 'Registro e auditoria', help: 'O que se guarda, por quanto tempo e quem lê. Registro também pode ter dado pessoal.', example: 'Pedido, ação, retorno e aprovação, por seis meses. Auditoria lê uma amostra a cada três meses.' },
      { id: 'incidente', title: 'Quando der errado', help: 'Quem desliga, quem é avisado e em quanto tempo. Se envolver dado pessoal, o encarregado entra na hora.', example: 'Qualquer pessoa pode pedir o bloqueio. A segurança bloqueia em até 30 minutos e avisa a área e o encarregado.' },
      { id: 'revisao', title: 'Cadastro e revisão', help: 'Uma lista de todos os agentes, com dono e data. Agente sem dono é desligado.', example: 'Lista única, revista a cada seis meses. Sem dono ou sem uso há 90 dias, é bloqueado.' },
    ],
    ready: [
      'Cada regra diz quem faz, e não só o que se espera.',
      'Dá para aplicar ao agente que já existe, hoje.',
      'O jurídico e o encarregado de dados sabem que é um rascunho.',
    ],
  },
  'entrega-treinamento': {
    when: 'Para antes da primeira sessão com a equipe. Quem opera, quem aprova e quem só consulta não precisam da mesma aula.',
    fields: [
      { id: 'mudanca', title: 'O que muda no dia de quem', help: 'Antes e depois, em uma frase para cada papel. É a primeira pergunta de todo mundo.', example: 'Quem atende deixa de procurar o pedido em três telas e passa a conferir a resposta sugerida.' },
      { id: 'opera', title: 'Quem opera sai sabendo', help: 'Verbos que dá para ver a pessoa fazendo, e não "entender a ferramenta".', example: 'Pedir com o número do pedido, conferir a situação na tela e avisar um erro pelo canal.' },
      { id: 'aprova', title: 'Quem aprova sai sabendo', help: 'O que olhar antes de aceitar, e quando recusar. Aprovar sem ler é o risco maior.', example: 'Comparar a resposta com a tela do pedido, recusar quando houver promessa de prazo e dizer por quê.' },
      { id: 'consulta', title: 'Quem só consulta sai sabendo', help: 'O que o número ou a resposta quer dizer, e a quem perguntar.', example: 'Que a situação é a de agora, que o prazo não vem dali, e que dúvida vai para quem atende.' },
      { id: 'erro', title: 'O exercício com um erro de verdade', help: 'Mostre uma resposta errada que parece certa e peça para acharem. É o que faz a pessoa conferir depois.', example: 'Dez respostas impressas, duas erradas. Cada dupla marca quais, e contamos quantas passaram.' },
      { id: 'agenda', title: 'Quando, com quem e por quanto tempo', help: 'Turmas pequenas, perto do dia de usar. O que se aprende um mês antes se perde.', example: 'Três turmas de seis pessoas, 45 minutos, na semana em que começa. Reencontro de 20 minutos em 15 dias.' },
      { id: 'medir', title: 'Como saber se funcionou', help: 'O que você vai olhar semanas depois. Gostar da aula não conta.', example: 'Em 30 dias: quantos usam, quantos erros avisaram e o tempo de atendimento, contra o de antes.' },
    ],
    ready: [
      'Cada papel tem pelo menos uma coisa que se vê a pessoa fazendo.',
      'Há um erro de verdade no exercício.',
      'Está marcado o dia de olhar se funcionou.',
    ],
  },
  'entrega-apoio': {
    when: 'Para deixar ao lado de quem usa, no primeiro dia. Uma folha: se tiver duas, ninguém lê a segunda.',
    fields: [
      { id: 'resumo', title: 'O que ele faz e o que não faz', help: 'Três linhas, com as palavras de quem usa.', example: 'Diz em que situação está um pedido. Não diz prazo novo nem valor. Não muda nada no pedido.' },
      { id: 'perguntas', title: 'As cinco perguntas que vão fazer', help: 'Pergunte a duas pessoas da equipe antes de escrever. As suas não são as delas.', example: '“E se eu não tiver o número do pedido?” Procure pelo cliente na tela de sempre; ele não acha sem o número.' },
      { id: 'errou', title: 'Quando ele errar', help: 'Passos curtos, na ordem. O primeiro é sempre não usar a resposta.', example: '1. Não envie. 2. Confira na tela do pedido. 3. Copie a pergunta e a resposta no canal.' },
      { id: 'nao-cole', title: 'O que não escrever nele', help: 'Dado de cliente que ele não precisa, senha, documento interno. Diga o porquê em uma frase.', example: 'Não cole CPF, telefone nem a conversa inteira. Basta o número do pedido.' },
      { id: 'canal', title: 'Onde avisar, e quem responde', help: 'Um lugar só, com uma pessoa que lê e um prazo. Aviso sem resposta é o último aviso.', example: 'Canal do assistente, no chat da equipe. Quem mantém responde no mesmo dia.' },
      { id: 'validade', title: 'Quem mantém esta folha, e até quando ela vale', help: 'Uma folha velha ensina errado. Ponha a data de revisão nela.', example: 'Quem mantém o assistente revisa todo mês e a cada mudança. Vale até a data no rodapé.' },
    ],
    ready: [
      'Cabe em uma folha impressa.',
      'Alguém que nunca viu o assistente consegue avisar um erro só com ela.',
      'Tem data de revisão e quem mantém.',
    ],
  },
};

/** Quantos campos já têm texto: { done, total }. */
export function docProgress(itemId, fields = {}) {
  const template = TEMPLATES[itemId];
  return { done: template.fields.filter((f) => fields[f.id]?.trim()).length, total: template.fields.length };
}

/** A entrega como documento, para guardar, colar num e-mail ou levar à reunião. */
export function docMarkdown(itemId, title, fields = {}) {
  const body = TEMPLATES[itemId].fields.map((f) => `## ${f.title}\n\n${fields[f.id]?.trim() || '_Não preenchido._'}`);
  return `# ${title}\n\n${body.join('\n\n')}\n`;
}
