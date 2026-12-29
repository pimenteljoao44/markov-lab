// Cartões de revisão: uma pergunta e a resposta curta de cada termo que o módulo ensina.
// Um cartão só entra no baralho quando a pessoa já começou o módulo dele (veja review.js).
// O `id` é a chave do cronograma de revisão de quem já estuda: nunca muda depois de publicado.
// Os exemplos falam de "ERP" em geral, sem citar empresa nenhuma.

const term = (id, module, q, a) => ({ id: `t-${id}`, module, q, a });

export const TERMS = [
  // ── Fase 0: matemática
  term('sem-memoria', 'processos', 'O que significa a propriedade "sem memória" numa cadeia de Markov?', 'O próximo estado depende só do estado atual, não do caminho até ele. Se o histórico importa, o modelo precisa de estados que o carreguem.'),
  term('absorvente', 'processos', 'O que é um estado absorvente?', 'Um estado do qual não se sai: a chance de continuar nele é 1. Num processo de trabalho, é o "pedido faturado" ou o "cliente perdido".'),
  term('estacionaria', 'processos', 'O que a distribuição estacionária diz sobre uma cadeia?', 'Que fração do tempo, no longo prazo, o processo passa em cada estado. Numa cadeia em que todo estado alcança todo outro, ela não depende de onde o processo começou.'),
  term('amostra', 'processos', 'Por que 20 sorteios e 2.000 sorteios dão respostas tão diferentes?', 'A oscilação entre repetições cai com a raiz do número de sorteios: com poucos, o resultado depende de sorte. Para decidir, olhe a faixa de variação, não um número só.'),
  term('cosseno', 'vetores', 'O que o cosseno entre dois vetores mede?', 'Se eles apontam para o mesmo lado, sem olhar o tamanho. 1 é a mesma direção, 0 é perpendicular (nada em comum) e −1 é o contrário.'),
  term('produto-escalar', 'vetores', 'Por que o produto escalar pode escolher o texto errado numa busca?', 'Porque mistura direção e tamanho: um vetor comprido ganha mesmo apontando um pouco para o lado errado. O cosseno, ou vetores normalizados, evita isso.'),
  term('norma', 'vetores', 'Como se calcula o tamanho (norma) de um vetor?', 'Raiz da soma dos quadrados das coordenadas. Em duas dimensões é o teorema de Pitágoras: o vetor (3, 4) tem tamanho 5.'),
  term('embedding', 'vetores', 'O que é um embedding?', 'Uma lista de números, de centenas a milhares, que representa um texto de modo que significados parecidos apontem para lados parecidos. Nenhuma dimensão tem nome.'),
  term('gradiente', 'gradiente', 'O que o gradiente indica?', 'A direção em que a função mais cresce. Para reduzir o erro, anda-se no sentido contrário a ele.'),
  term('taxa-aprendizado', 'gradiente', 'O que acontece se a taxa de aprendizado for grande demais? E pequena demais?', 'Grande demais: o passo pula o mínimo e o erro oscila ou explode. Pequena demais: converge, mas tão devagar que treinar vira inviável.'),
  term('treinar', 'gradiente', 'O que é, de fato, "treinar um modelo"?', 'Ajustar os parâmetros (os pesos) para reduzir uma medida de erro, a perda, nos dados de treino, passo a passo, seguindo o gradiente.'),

  // ── Fase 1: como um LLM funciona
  term('token', 'mecanica', 'O que é um token?', 'O pedaço de texto que o modelo enxerga: pode ser uma palavra, parte de uma palavra ou pontuação. O modelo prevê um token por vez.'),
  term('temperatura', 'mecanica', 'O que a temperatura faz no sorteio do próximo token?', 'Controla o quanto o sorteio se espalha. Em 0, escolhe sempre o mais provável (repetível). Valores altos dão mais variedade e mais risco de erro.'),
  term('topk-topp', 'mecanica', 'Qual a diferença entre top-k e top-p?', 'Top-k mantém os k tokens mais prováveis, um número fixo. Top-p mantém o menor conjunto cuja probabilidade soma p, que se adapta à confiança do modelo.'),
  term('alucinacao', 'mecanica', 'Por que um modelo afirma com segurança algo que não existe?', 'Porque ele escolhe o texto plausível, não o verdadeiro: sem base no contexto, continua a frase mais provável do mesmo jeito. Fluência não é prova.'),
  term('formato-fixo', 'prompt', 'Como fazer o modelo devolver sempre o mesmo formato?', 'Descrever o formato com exemplos, pedir saída estruturada, validar a resposta no código e ter um caso de teste feito para quebrar.'),
  term('prompt-producao', 'prompt', 'O que separa um prompt de teste de um prompt de produção?', 'Casos de teste, inclusive os que quebram; formato validado por código; versão registrada; e uma medida de acerto em muitas chamadas.'),
  term('perguntas-metrica', 'promessas', 'O que perguntar antes de repetir "reduzimos o tempo em 77%"?', 'Quem mediu, em quantos casos, contra qual linha de base, em que tipo de processo, e o que acontece quando o modelo erra.'),
  term('linha-base', 'promessas', 'Para que serve a linha de base?', 'É o desempenho sem a solução, ou com o processo atual. Sem ela, não dá para saber se o ganho veio do modelo ou de outra mudança.'),

  // ── Fase 2: construir
  term('rag', 'rag', 'O que é RAG?', 'Buscar trechos relevantes numa base de documentos e entregá-los ao modelo junto com a pergunta, para ele responder com base neles.'),
  term('rag-erro', 'rag', 'Seu RAG respondeu errado. Como saber se o erro foi da busca ou do modelo?', 'Olhe os trechos recuperados. Se a resposta certa não estava neles, falhou a busca; se estava e o modelo não a usou, falhou a geração.'),
  term('trecho', 'rag', 'Por que o tamanho do trecho (chunk) importa?', 'Trecho grande dilui o assunto e gasta contexto; trecho pequeno perde o que o cerca. Só se acerta medindo, com perguntas de resposta conhecida.'),
  term('agente', 'agentes', 'O que diferencia um agente de um assistente que só responde?', 'O agente decide e executa ações com ferramentas, em laço: pensar, agir, observar. O risco passa de "resposta errada" para "ação errada".'),
  term('menor-privilegio', 'agentes', 'O que é menor privilégio para um agente?', 'Dar só as permissões que a tarefa exige, num perfil próprio do agente, em vez de herdar tudo o que o usuário pode.'),
  term('mcp', 'mcp', 'O que é o MCP?', 'Um protocolo aberto para ligar aplicações com modelo a ferramentas e dados por meio de servidores, com papéis separados de host, cliente e servidor.'),
  term('mcp-risco', 'mcp', 'O que um servidor MCP de terceiros pode fazer de errado?', 'Pedir mais acesso que o necessário, vazar dados nas respostas das ferramentas ou trazer instruções escondidas. Por isso: somente leitura, registro das chamadas e revisão do que ele expõe.'),

  // ── Fase 3: governar
  term('escopo', 'risco', 'Por que fechar o escopo antes de escolher a ferramenta?', 'Porque o escopo define o risco, os dados tocados e o que medir. A ferramenta certa depende disso; o contrário gera retrabalho.'),
  term('nist', 'risco', 'Quais são as quatro funções do NIST AI RMF?', 'Governar, mapear, medir e gerir.'),
  term('tres-juntas', 'seguranca', 'Quais três coisas, juntas, formam o problema de segurança de um agente?', 'Entrada não confiável, acesso a dado sensível e capacidade de agir. Cortar uma delas já muda o risco.'),
  term('injecao', 'seguranca', 'O que é injeção de prompt?', 'Texto de fora (e-mail, página, documento) com instruções que o modelo trata como ordem. Todo conteúdo externo é dado, nunca instrução.'),
  term('minimizacao', 'dados', 'O que é minimização de dados?', 'Usar só os dados necessários à finalidade. Um agente que precisa saber se um pedido foi faturado não precisa ver o cadastro inteiro do cliente.'),
  term('lgpd-art6', 'dados', 'Quais princípios do artigo 6º da LGPD sustentam a minimização?', 'Finalidade, adequação e necessidade, com responsabilização e prestação de contas por cima.'),

  // ── Fase 4: levar para as pessoas
  term('expectativa', 'capacitacao', 'O que cada grupo precisa ouvir na primeira sessão sobre IA?', 'Quem espera mágica: o que ela erra e quando chamar uma pessoa. Quem teme ser substituído: o que muda no trabalho e o que continua exigindo julgamento.'),
];
