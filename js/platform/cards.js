// Cartões de revisão: uma pergunta e a resposta curta de cada termo que o módulo ensina.
// Um cartão só entra no baralho quando a pessoa já começou o módulo dele (veja review.js).
// O `id` é a chave do cronograma de revisão de quem já estuda: nunca muda depois de publicado.
// Os exemplos falam de "ERP" em geral, sem citar empresa nenhuma.
// `tags` são palavras que a pessoa procuraria e que a pergunta não traz: servem só à busca da trilha.
// `tip` é o conceito do Caderno de teoria que explica o cartão; `en` é o nome em inglês, que é como o termo aparece
// em documentação, em vaga e nas aulas (a tradução automática troca justamente esses nomes).

const term = (id, module, q, a, tags = '') => ({ id: `t-${id}`, module, q, a, tags });

const CARDS = [
  // ── Fase 0: matemática
  term('sem-memoria', 'processos', 'O que significa a propriedade "sem memória" numa cadeia de Markov?', 'O próximo estado depende só do estado atual, não do caminho até ele. Se o histórico importa, o modelo precisa de estados que o carreguem.'),
  term('absorvente', 'processos', 'O que é um estado absorvente?', 'Um estado do qual não se sai: a chance de continuar nele é 1. Num processo de trabalho, é o "pedido faturado" ou o "cliente perdido".'),
  term('estacionaria', 'processos', 'O que a distribuição estacionária diz sobre uma cadeia?', 'Que fração do tempo, no longo prazo, o processo passa em cada estado. Numa cadeia em que todo estado alcança todo outro, ela não depende de onde o processo começou.'),
  term('amostra', 'processos', 'Por que 20 sorteios e 2.000 sorteios dão respostas tão diferentes?', 'A oscilação entre repetições cai com a raiz do número de sorteios: com poucos, o resultado depende de sorte. Para decidir, olhe a faixa de variação, não um número só. Mais sorteios tiram a sorte da conta; não consertam um modelo errado.'),
  term('matriz-transicao', 'processos', 'O que cada linha de uma matriz de transição representa, e quanto ela soma?', 'As chances de sair do estado daquela linha para cada um dos outros, incluindo continuar nele. Por isso a linha sempre soma 1, isto é, 100%.', 'probabilidade'),
  term('tempo-absorcao', 'processos', 'Como uma cadeia de Markov responde "quanto tempo um pedido leva até ser faturado"?', '"Faturado" vira um estado absorvente, e o tempo médio até a absorção diz quantos passos faltam, em média, a partir de cada estado. É uma média: um caso isolado pode levar muito mais.', 'prazo absorção'),
  term('correlacao', 'processos', 'Duas medidas sobem juntas. Por que isso não prova que uma causa a outra?', 'Pode haver uma terceira causa por trás das duas, a direção pode ser a contrária ou pode ser coincidência de uma amostra pequena. Para falar em causa, compare com um grupo parecido em que nada mudou, de preferência com sorteio de quem recebe a mudança.', 'correlação causalidade estatística'),
  term('cosseno', 'vetores', 'O que o cosseno entre dois vetores mede?', 'Se eles apontam para o mesmo lado, sem olhar o tamanho. 1 é a mesma direção, 0 é perpendicular (nada em comum) e −1 é o contrário.'),
  term('produto-escalar', 'vetores', 'Por que o produto escalar pode escolher o texto errado numa busca?', 'Porque mistura direção e tamanho: um vetor comprido ganha mesmo apontando um pouco para o lado errado. O cosseno, ou vetores normalizados, evita isso. O produto escalar é grande quando as setas apontam para o mesmo lado e são compridas, zero quando são perpendiculares e negativo quando apontam para lados contrários.'),
  term('norma', 'vetores', 'Como se calcula o tamanho (norma) de um vetor?', 'Raiz da soma dos quadrados das coordenadas. Em duas dimensões é o teorema de Pitágoras: o vetor (3, 4) tem tamanho 5.'),
  term('embedding', 'vetores', 'O que é um embedding?', 'Uma lista de números, de centenas a milhares, que representa um texto de modo que significados parecidos apontem para lados parecidos. Nenhuma dimensão tem nome.', 'busca semântica'),
  term('distancia-reta', 'vetores', 'Por que a distância em linha reta pode separar dois textos que falam do mesmo assunto?', 'Porque ela mistura direção e tamanho: se um vetor é bem mais comprido, as pontas ficam longe mesmo apontando para o mesmo lado. Com vetores normalizados, distância e cosseno dão a mesma ordem.', 'euclidiana'),
  term('normalizar', 'vetores', 'O que é normalizar um vetor, e o que se ganha com isso?', 'Dividir cada coordenada pelo tamanho do vetor: ele fica com tamanho 1 e a mesma direção. Aí o produto escalar já é o próprio cosseno, e a busca fica mais barata.', 'normalização'),
  term('parecido-verdadeiro', 'vetores', 'A busca devolveu um trecho muito parecido com a pergunta. Isso quer dizer que ele está certo?', 'Não. Parecido quer dizer que fala do mesmo assunto: pode ser uma versão antiga ou dizer o contrário. Data, origem e vigência se conferem à parte.', 'busca semântica similaridade'),
  term('gradiente', 'gradiente', 'O que o gradiente indica?', 'A direção em que a função mais cresce. Para reduzir o erro, anda-se no sentido contrário a ele.'),
  term('taxa-aprendizado', 'gradiente', 'O que acontece se a taxa de aprendizado for grande demais? E pequena demais?', 'Grande demais: o passo pula o mínimo e o erro oscila ou explode. Pequena demais: converge, mas tão devagar que treinar vira inviável.'),
  term('treinar', 'gradiente', 'O que é, de fato, "treinar um modelo"?', 'Ajustar os parâmetros (os pesos) para reduzir uma medida de erro, a perda, nos dados de treino, passo a passo, seguindo o gradiente.'),
  term('derivada', 'gradiente', 'O que a derivada de uma função num ponto diz?', 'O quanto a função muda, ali, para uma mudança pequena na entrada: é a inclinação naquele ponto. O gradiente é a mesma ideia para várias entradas ao mesmo tempo.', 'cálculo inclinação'),
  term('minimo-local', 'gradiente', 'Por que a descida de gradiente pode parar num ponto que não é o melhor?', 'Porque ela só enxerga a inclinação em volta. Num mínimo local a inclinação é zero e o passo some, mesmo que exista um ponto mais baixo longe dali.', 'otimização'),
  term('sobreajuste', 'gradiente', 'O erro no treino continua caindo, mas o erro em dados novos começou a subir. O que está acontecendo?', 'Sobreajuste: o modelo está decorando os exemplos em vez de aprender o padrão. Por isso se mede em dados que ele não viu, e é a hora de parar o treino ou simplificar o modelo.', 'overfitting generalizar'),

  term('resto', 'restos', 'O que o resto de uma divisão diz, além de "sobrou"?', 'Em que ponto do ciclo você está. 17 dividido por 5 deixa 2: faltam 3 para fechar o próximo grupo. É assim que se descobre se um número é par, que dia da semana cai uma data ou para qual fila vai um pedido.', 'módulo mod ciclo'),
  term('centavos', 'restos', 'Por que R$ 100,00 em três parcelas iguais não fecha?', 'Três vezes 33,33 dá 99,99: sobra 1 centavo. Alguém precisa decidir onde ele fica, em geral na primeira ou na última parcela. Sem regra escrita, cada sistema escolhe a sua e a conferência não bate.', 'parcela diferença fechamento'),
  term('ordem-arredondar', 'restos', 'Arredondar cada item e depois somar dá o mesmo que somar e só então arredondar?', 'Nem sempre. Três itens de 0,333 arredondados um a um somam 0,99; somados primeiro, dão 0,999, que arredonda para 1,00. A ordem é uma decisão, e os dois lados precisam usar a mesma.', 'arredondamento'),
  term('ponto-flutuante', 'restos', 'Por que um programa pode dizer que 0,1 + 0,2 não é exatamente 0,3?', 'Porque o tipo numérico comum guarda o número em base 2, e 0,1 não cabe exato em base 2. Para dinheiro, use um tipo decimal ou conte em centavos inteiros.', 'float centavos dinheiro'),

  // ── Fase 1: como um LLM funciona
  term('token', 'mecanica', 'O que é um token?', 'O pedaço de texto que o modelo enxerga: pode ser uma palavra, parte de uma palavra ou pontuação. O modelo prevê um token por vez.'),
  term('temperatura', 'mecanica', 'O que a temperatura faz no sorteio do próximo token?', 'Controla o quanto o sorteio se espalha. Em 0, escolhe sempre o mais provável; mesmo assim, a API de um modelo comercial ainda pode variar um pouco entre chamadas iguais. Valores altos dão mais variedade e mais risco de erro.', 'determinístico repetível'),
  term('topk-topp', 'mecanica', 'Qual a diferença entre top-k e top-p?', 'Top-k mantém os k tokens mais prováveis, um número fixo. Top-p mantém o menor conjunto cuja probabilidade soma pelo menos p, que se adapta à confiança do modelo.'),
  term('alucinacao', 'mecanica', 'Por que um modelo afirma com segurança algo que não existe?', 'Porque ele escolhe o texto plausível, não o verdadeiro: sem base no contexto, continua a frase mais provável do mesmo jeito. Fluência não é prova.', 'alucinação inventa mentira'),
  term('janela-contexto', 'mecanica', 'O que é a janela de contexto, e o que acontece com o que fica fora dela?', 'É quanto texto o modelo considera de uma vez, em tokens: instruções, histórico, documentos e a própria resposta. O que fica de fora não influencia o que ele escreve.', 'memória histórico'),
  term('token-custo', 'mecanica', 'Por que contar tokens, e não palavras, ao estimar o custo de um assistente?', 'Porque a cobrança e o limite de contexto são em tokens, na entrada e na saída. Em português uma palavra dá, em média, mais de um token: estimar por palavra subestima a conta.', 'preço orçamento'),
  term('treino-contexto', 'mecanica', 'Qual a diferença entre o que o modelo aprendeu no treino e o que você põe no contexto?', 'O treino fica nos pesos e não muda quando você conversa. O contexto vale só para aquela chamada: é por ele que entram os documentos da empresa e as informações recentes.', 'pesos dados recentes'),
  term('formato-fixo', 'prompt', 'Como fazer o modelo devolver sempre o mesmo formato?', 'Descrever o formato com exemplos, pedir saída estruturada, validar a resposta no código e ter um caso de teste feito para quebrar.'),
  term('prompt-producao', 'prompt', 'O que separa um prompt de teste de um prompt de produção?', 'Casos de teste, inclusive os que quebram; formato validado por código; versão registrada; e uma medida de acerto em muitas chamadas.'),
  term('validar-saida', 'prompt', 'O modelo devolveu um JSON bem formado. Por que ainda é preciso validar?', 'Porque formato certo não garante conteúdo certo: o código pode não existir no cadastro, a data pode ser impossível, o valor pode ter sido inventado. Confira contra a regra de negócio.', 'saída estruturada validação'),
  term('exemplos-prompt', 'prompt', 'Quando vale pôr exemplos dentro do prompt?', 'Quando é mais fácil mostrar o padrão do que descrevê-lo: formato, tom, caso de fronteira. Use exemplos variados, inclusive um difícil, senão o modelo copia um detalhe que era só daquele exemplo.', 'few-shot'),
  term('perguntas-metrica', 'promessas', 'O que perguntar antes de repetir "reduzimos o tempo em 77%"?', 'Quem mediu, em quantos casos, contra qual linha de base, em que tipo de processo, e o que acontece quando o modelo erra. Quem vende escolhe o caso que mostra. Se faltar resposta, peça um piloto medido por você ou fale com um cliente antes de assinar.'),
  term('linha-base', 'promessas', 'Para que serve a linha de base?', 'É o desempenho sem a solução, ou com o processo atual. Sem ela, não dá para saber se melhorou, nem quanto. Para saber se foi o modelo, compare com um grupo parecido que não o usou, no mesmo período.'),
  term('acerto-engana', 'promessas', 'Uma ferramenta "acerta 95% das notas fiscais". Em que caso esse número não vale nada?', 'Quando o erro é raro: se só 5% das notas têm problema, dizer "está tudo certo" para todas já acerta 95%. Pergunte quantos problemas de verdade ela achou e quantos alarmes foram falsos.', 'acurácia métrica'),
  term('precisao-revocacao', 'promessas', 'Qual a diferença entre precisão e revocação?', 'Precisão: do que o modelo apontou, quanto estava certo. Revocação: do que havia para achar, quanto ele achou. Subir uma costuma baixar a outra, e o custo de cada erro diz qual importa mais.', 'recall métrica'),

  // ── Fase 2: construir
  term('rag', 'rag', 'O que é RAG?', 'Buscar trechos relevantes numa base de documentos e entregá-los ao modelo junto com a pergunta, para ele responder com base neles.'),
  term('rag-erro', 'rag', 'Seu RAG respondeu errado. Como saber se o erro foi da busca ou do modelo?', 'Olhe os trechos recuperados. Se a resposta certa estava neles e o modelo não a usou, falhou a geração. Se não estava, procure na base: se está lá, falhou a busca; se não está, o problema é a base, por falta de documento ou documento desatualizado.'),
  term('trecho', 'rag', 'Por que o tamanho do trecho (chunk) importa?', 'Trecho grande dilui o assunto e gasta contexto; trecho pequeno perde o que o cerca. Só se acerta medindo, com perguntas de resposta conhecida.'),
  term('rag-ou-ajuste', 'rag', 'Quando usar RAG e quando ajustar o modelo (fine-tuning)?', 'RAG para dar conhecimento que muda e precisa de fonte: manuais, normas, preços. Ajuste para mudar comportamento: formato, estilo, uma tarefa repetida. Ajustar não é um jeito confiável de ensinar fatos.', 'ajuste fino'),
  term('sem-resposta', 'rag', 'O que fazer para o assistente não inventar quando o manual não tem a resposta?', 'Instruir a dizer que não encontrou, exigir a citação do trecho usado e testar com perguntas sem resposta na base. Sem esse teste, você não sabe o que ele faz quando a busca volta vazia.', 'alucinação citação fonte'),
  term('agente', 'agentes', 'O que diferencia um agente de um assistente que só responde?', 'O agente decide e executa ações com ferramentas, em laço: pensar, agir, observar. O risco passa de "resposta errada" para "ação errada".'),
  term('menor-privilegio', 'agentes', 'O que é menor privilégio para um agente?', 'Dar só as permissões que a tarefa exige, num perfil próprio do agente, em vez de herdar tudo o que o usuário pode.'),
  term('aprovacao-humana', 'agentes', 'Que ações de um agente devem esperar a aprovação de uma pessoa?', 'As irreversíveis ou caras: pagar, excluir, enviar para fora, mudar cadastro ou permissão. Quem aprova precisa ver exatamente o que será feito, não um resumo escrito pelo próprio agente.', 'humano no circuito'),
  term('idempotencia', 'agentes', 'Por que uma ferramenta chamada por um agente deveria ser idempotente?', 'Porque o agente pode repetir a chamada depois de um erro ou de um tempo esgotado. Idempotente quer dizer que repetir não muda o resultado: o pedido não é criado duas vezes.', 'idempotência integração reenvio'),
  term('limite-laco', 'agentes', 'O que impede um agente de ficar em laço para sempre?', 'Limites fora do modelo: número máximo de passos, tempo, custo por tarefa e parada quando a mesma chamada se repete. Pedir no prompt para ele parar não é garantia.', 'loop'),
  term('usuario-emprestado', 'agentes', 'O agente entra no sistema com o usuário de uma pessoa. O que dá errado com isso?', 'Três coisas. Ele pode tudo o que a pessoa pode, e não só o que a tarefa pede. Um texto de fora que engane o agente passa a agir com esse poder. E o registro mostra o nome da pessoa, não o do agente.', 'permissão herdada perfil auditoria'),
  term('mcp', 'mcp', 'O que é o MCP?', 'Um protocolo aberto para ligar aplicações com modelo a ferramentas e dados por meio de servidores, com papéis separados de host, cliente e servidor.'),
  term('mcp-risco', 'mcp', 'O que um servidor MCP de terceiros pode fazer de errado?', 'Pedir mais acesso que o necessário, vazar dados nas respostas das ferramentas, trazer instruções escondidas ou mudar depois de aprovado. Por isso: somente leitura, versão fixada, registro das chamadas e revisão do que ele expõe.'),
  term('mcp-oferece', 'mcp', 'Que três tipos de coisa um servidor MCP pode oferecer?', 'Ferramentas, que são ações que o modelo pode chamar; recursos, que são dados que a aplicação lê; e prompts, que são pedidos prontos para a pessoa usar.', 'tools resources'),
  term('mcp-credencial', 'mcp', 'Onde deve ficar a credencial que um servidor MCP usa para acessar o sistema?', 'Fora do código e fora do contexto do modelo: em variável de ambiente ou cofre de segredos, com um usuário próprio e só de leitura. O que entra no contexto pode sair numa resposta.', 'senha segredo chave'),

  // ── Fase 3: governar
  term('escopo', 'risco', 'Por que fechar o escopo antes de escolher a ferramenta?', 'Porque o escopo define o risco, os dados tocados e o que medir. A ferramenta certa depende disso; o contrário gera retrabalho.'),
  term('nist', 'risco', 'Quais são as quatro funções do NIST AI RMF?', 'Governar, mapear, medir e gerir.'),
  term('dono-risco', 'risco', 'O que registrar sobre cada risco para a lista não virar um documento morto?', 'O que pode dar errado e para quem, a chance e o impacto, o que reduz, quem é o dono e quando será revisto. Risco sem dono e sem data não está sendo gerido.', 'gestão de riscos'),
  term('desligar', 'risco', 'Por que decidir como desligar um agente antes de ligá-lo?', 'Porque na hora do erro não dá tempo de descobrir quem pode parar, como desfazer o que ele fez e como o trabalho segue sem ele. Se não dá para desligar, não está pronto para produção.', 'incidente reversão'),
  term('tres-juntas', 'seguranca', 'Quais três coisas, juntas, formam o problema de segurança de um agente?', 'Entrada não confiável, acesso a dado sensível e capacidade de agir ou de mandar algo para fora. Cortar uma delas já muda o risco.'),
  term('injecao', 'seguranca', 'O que é injeção de prompt?', 'Texto de fora (e-mail, página, documento) com instruções que o modelo trata como ordem. Trate todo conteúdo externo como dado, nunca como instrução.', 'prompt injection ataque'),
  term('injecao-defesa', 'seguranca', 'Por que escrever "ignore instruções maliciosas" no prompt não resolve a injeção?', 'Porque é só mais texto disputando com o texto do ataque: reduz casos, não garante. A defesa de verdade fica fora do modelo: menos permissão, aprovação humana e saída de dados bloqueada.', 'prompt injection'),
  term('vazamento', 'seguranca', 'Como um agente que só lê ainda pode vazar dados?', 'Se puder mandar algo para fora: abrir um endereço com o dado embutido, carregar uma imagem de outro site, responder a um e-mail. Somente leitura protege contra alterar, não contra vazar.', 'exfiltração'),
  term('minimizacao', 'dados', 'O que é minimização de dados?', 'Usar só os dados necessários à finalidade. Um agente que precisa saber se um pedido foi faturado não precisa ver o cadastro inteiro do cliente. O corte é na consulta: o que o agente recebe, ele pode repetir.'),
  term('lgpd-art6', 'dados', 'Quais princípios do artigo 6º da LGPD sustentam a minimização?', 'Finalidade, adequação e necessidade, com responsabilização e prestação de contas por cima.'),
  term('dado-sensivel', 'dados', 'Quais são exemplos de dado pessoal sensível na LGPD, e por que o CPF não é um deles?', 'Saúde, biometria, genética, origem racial, religião, opinião política, filiação a sindicato e vida sexual (artigo 5º). CPF e endereço são dados pessoais, mas não estão nessa lista.', 'artigo 5'),
  term('anonimo', 'dados', 'Trocar o nome do cliente por um código torna o dado anônimo?', 'Não. Se dá para voltar ao nome com uma tabela, ou cruzando outros campos, é pseudonimização e a LGPD continua valendo. Anônimo é quando não se identifica mais a pessoa com meios razoáveis.', 'anonimização pseudônimo'),

  // ── Fase 4: levar para as pessoas
  term('expectativa', 'capacitacao', 'O que cada grupo precisa ouvir na primeira sessão sobre IA?', 'Quem espera mágica: o que ela erra e quando chamar uma pessoa. Quem teme ser substituído: o que muda no trabalho e o que continua exigindo julgamento.'),
  term('treinamento-funcionou', 'capacitacao', 'Como saber se o treinamento funcionou, além de todo mundo ter gostado?', 'Medindo algumas semanas depois: quantos usam, em quais tarefas, quantos erros foram avisados e quanto o tempo mudou. Satisfação no fim da aula não mede nada disso.', 'adoção medir'),
  term('confianca-demais', 'capacitacao', 'Por que confiar demais na IA pode custar tanto quanto não usar?', 'Porque, quando ela acerta quase sempre, as pessoas param de conferir e o erro raro passa. Treine mostrando erros reais e dizendo em que casos conferir é obrigatório.', 'viés de automação'),
];

/** Conceito do laboratório do módulo que explica cada cartão. Por enquanto, os módulos de vetores e de gradiente. */
const TIPS = { cosseno: 'cosseno', 'produto-escalar': 'produto', norma: 'norma', embedding: 'embedding', 'distancia-reta': 'distancia', normalizar: 'normalizar', 'parecido-verdadeiro': 'limite',
  gradiente: 'gradiente', 'taxa-aprendizado': 'taxa', treinar: 'treinar', derivada: 'inclinacao', 'minimo-local': 'covas', sobreajuste: 'sobreajuste' };

const ENGLISH = {
  'sem-memoria': 'memoryless, Markov property', absorvente: 'absorbing state', estacionaria: 'stationary distribution', amostra: 'sample size', 'matriz-transicao': 'transition matrix', correlacao: 'correlation vs. causation',
  cosseno: 'cosine similarity', 'produto-escalar': 'dot product', norma: 'norm, magnitude', embedding: 'embedding', 'distancia-reta': 'Euclidean distance', normalizar: 'normalization, unit vector', 'parecido-verdadeiro': 'semantic search',
  resto: 'remainder, modulo', 'ordem-arredondar': 'rounding', 'ponto-flutuante': 'floating point',
  gradiente: 'gradient', 'taxa-aprendizado': 'learning rate', treinar: 'training, loss', derivada: 'derivative', 'minimo-local': 'local minimum', sobreajuste: 'overfitting',
  token: 'token', temperatura: 'temperature', 'topk-topp': 'top-k, top-p (nucleus sampling)', alucinacao: 'hallucination', 'janela-contexto': 'context window', 'exemplos-prompt': 'few-shot prompting',
  'linha-base': 'baseline', 'acerto-engana': 'accuracy paradox', 'precisao-revocacao': 'precision and recall',
  rag: 'retrieval-augmented generation', trecho: 'chunk', 'rag-ou-ajuste': 'fine-tuning', agente: 'agent', 'menor-privilegio': 'least privilege', 'aprovacao-humana': 'human in the loop', idempotencia: 'idempotency', mcp: 'Model Context Protocol',
  injecao: 'prompt injection', vazamento: 'data exfiltration', minimizacao: 'data minimization', 'confianca-demais': 'automation bias',
};

export const TERMS = CARDS.map((card) => {
  const id = card.id.slice(2);
  const en = ENGLISH[id];
  return { ...card, ...(TIPS[id] && { tip: TIPS[id] }), ...(en && { en, tags: `${card.tags} ${en}`.trim() }) };
});
