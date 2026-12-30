// Autocorreção: o que uma boa resposta traz, para a própria pessoa conferir a dela.
// A lista só aparece depois de escrever, senão vira cola. Cada ponto aponta o cartão que o explica.
// O `id` do ponto fica salvo no que a pessoa marcou: não muda depois de publicado.
// Um bom ponto se confere olhando o texto ("dá um exemplo", "diz quem"), e não o que a pessoa acha que sabe.

const point = (id, text, card) => ({ id, text, card: `t-${card}` });

export const RUBRICS = {
  'explica-restos': [
    point('conta', 'Mostra a conta: três vezes 33,33 dá 99,99, e falta 1 centavo.', 'centavos'),
    point('regra', 'Diz que alguém precisa escolher onde o centavo fica, e dá um exemplo de regra.', 'centavos'),
    point('dois-lados', 'Explica que, com regras diferentes, os dois sistemas estão certos sozinhos e errados juntos.', 'ordem-arredondar'),
    point('ordem', 'Lembra que a ordem de arredondar e somar também muda o total.', 'ordem-arredondar'),
    point('evitar', 'Propõe como evitar a diferença: a mesma regra escrita nos dois sistemas, e alguém que confere.', 'centavos'),
  ],
  'explica-vetores': [
    point('direcao', 'Diz que o produto escalar cresce quando as setas apontam para o mesmo lado e dá zero quando são perpendiculares.', 'produto-escalar'),
    point('tamanho', 'Lembra que ele também cresce com o tamanho das setas, e que isso pode enganar.', 'produto-escalar'),
    point('texto-vetor', 'Conta que cada texto vira uma lista de números, e que textos de sentido parecido apontam para lados parecidos.', 'embedding'),
    point('cosseno', 'Diz como tirar o tamanho da conta: usar o cosseno ou normalizar os vetores antes.', 'normalizar'),
    point('limite', 'Avisa que parecido não quer dizer verdadeiro nem atual.', 'parecido-verdadeiro'),
  ],
  'explica-promessas': [
    point('medido', 'Diz o que um resultado medido tem: amostra, período, método e alguém que mediu.', 'perguntas-metrica'),
    point('base', 'Fala da comparação com o processo de antes. Sem ela, não se sabe nem se houve ganho.', 'linha-base'),
    point('interesse', 'Lembra que quem vende tem interesse no número e escolhe o caso que mostra.', 'perguntas-metrica'),
    point('erro', 'Pergunta o que acontece quando erra, e não só quanto acerta.', 'perguntas-metrica'),
    point('decisao', 'Mostra como isso muda a compra: pedir um piloto medido, ouvir um cliente ou não assinar ainda.', 'perguntas-metrica'),
  ],
  'explica-processos': [
    point('sorte', 'Diz que, com poucos sorteios, um caso a mais muda muito o resultado: com 20, cada um vale 5 pontos.', 'amostra'),
    point('faixa', 'Fala em faixa, e não num número só: repetindo, as de 2.000 ficam bem mais perto umas das outras.', 'amostra'),
    point('raiz', 'Dá uma ideia do quanto: 100 vezes mais sorteios deixam a faixa umas 10 vezes mais estreita.', 'amostra'),
    point('reuniao', 'Escolhe a de 2.000 e diz o que leva junto: o número, a faixa e de quantos casos ele saiu.', 'amostra'),
    point('limite', 'Avisa que mais sorteios não consertam um modelo errado: eles só tiram a sorte da conta.', 'amostra'),
  ],
  'explica-gradiente': [
    point('erro', 'Diz que a altura da ladeira é o erro do modelo nos dados de treino.', 'treinar'),
    point('pesos', 'Diz o que muda a cada passo: os pesos, que são os números internos do modelo.', 'treinar'),
    point('direcao', 'Explica que o gradiente aponta para onde o erro mais cresce, e que o passo vai no sentido contrário.', 'gradiente'),
    point('passo', 'Responde quem decide o passo: uma pessoa escolhe a taxa de aprendizado, e a inclinação faz o resto.', 'taxa-aprendizado'),
    point('novo', 'Avisa que erro baixo no treino não garante acerto em dados que o modelo não viu.', 'sobreajuste'),
  ],
  'explica-mecanica': [
    point('continua', 'Diz que o modelo monta a resposta pedaço por pedaço, escolhendo continuações prováveis.', 'token'),
    point('provavel', 'Separa provável de verdadeiro: ele não consulta um cadastro antes de afirmar.', 'alucinacao'),
    point('tom', 'Explica que o tom seguro não mede certeza: a frase sai igual, certa ou errada.', 'alucinacao'),
    point('documento', 'Conta o que reduz o problema: entregar o documento certo junto com a pergunta.', 'treino-contexto'),
    point('exemplo', 'Usa um exemplo que o financeiro reconhece, como um número de norma que não existe, e nenhum termo técnico sem explicar.', 'alucinacao'),
  ],
  'explica-prompt': [
    point('casos', 'Fala de testar em muitos casos, inclusive alguns feitos para quebrar, e não em um que deu certo.', 'prompt-producao'),
    point('medida', 'Diz qual acerto aceita, medido em muitas chamadas, porque o mesmo pedido pode ter respostas diferentes.', 'prompt-producao'),
    point('formato', 'Conta que um programa confere o formato da resposta, em vez de confiar no pedido.', 'formato-fixo'),
    point('conteudo', 'Lembra que formato certo não garante conteúdo certo: um código pode vir bem escrito e não existir no cadastro.', 'validar-saida'),
    point('versao', 'Guarda a versão do prompt e testa de novo quando ele ou o modelo muda.', 'prompt-producao'),
  ],
  'explica-rag': [
    point('trechos', 'Começa por olhar os trechos que a busca entregou ao modelo, antes de mexer em qualquer coisa.', 'rag-erro'),
    point('modelo', 'Diz quando a culpa é do modelo: a resposta certa estava nos trechos, e ele não a usou.', 'rag-erro'),
    point('busca', 'Diz quando a culpa é da busca: a resposta está na base e não veio nos trechos.', 'rag-erro'),
    point('base', 'Lembra do terceiro culpado: o documento falta na base ou está desatualizado.', 'rag-erro'),
    point('medir', 'Diz como saber se melhorou: perguntas de resposta conhecida, e algumas que a base não responde.', 'sem-resposta'),
  ],
  'explica-agentes': [
    point('demais', 'Diz que o usuário pode bem mais do que a tarefa pede, e dá um exemplo do que sobra.', 'menor-privilegio'),
    point('quem-manda', 'Lembra que um texto de fora, como um e-mail, pode conduzir o agente com o poder do usuário.', 'usuario-emprestado'),
    point('registro', 'Repara no registro: aparece o nome da pessoa, e não se sabe o que foi o agente que fez.', 'usuario-emprestado'),
    point('permitido', 'Separa permitido de certo: uma ação dentro da permissão ainda pode ser a ação errada.', 'aprovacao-humana'),
    point('controle', 'Diz o que seria um controle: perfil próprio, só com o que a tarefa pede, e uma pessoa antes do que não tem volta.', 'menor-privilegio'),
  ],
  'explica-mcp': [
    point('acesso', 'Dá um exemplo de acesso a mais, como pedir escrita quando a tarefa só lê.', 'mcp-risco'),
    point('vazar', 'Conta por onde um dado sairia sem aviso: na resposta de uma ferramenta ou numa chamada para fora.', 'mcp-risco'),
    point('escondida', 'Lembra que a descrição ou a resposta de uma ferramenta pode trazer instruções escondidas para o modelo.', 'mcp-risco'),
    point('muda', 'Repara que ele pode mudar depois de aprovado, e diz o que faz: fixar a versão e revisar a cada atualização.', 'mcp-risco'),
    point('reduzir', 'Diz como reduz o estrago: um usuário próprio só de leitura e o registro de cada chamada.', 'mcp-credencial'),
  ],
  'explica-risco': [
    point('decide', 'Diz o que o escopo decide: que dados entram, o que o agente pode fazer e como se mede.', 'escopo'),
    point('retrabalho', 'Mostra o retrabalho de começar pela ferramenta: refazer integração, contrato ou aprovação.', 'escopo'),
    point('fora', 'Lembra que o escopo também diz o que fica de fora, e que cortar uma ação corta o risco dela.', 'escopo'),
    point('dono', 'Diz quem responde por ele e quando será revisto.', 'dono-risco'),
    point('exemplo', 'Dá um exemplo em que otimizar não ajudaria: deixar mais rápido algo que ninguém precisava ou que não podia rodar sozinho.', 'escopo'),
  ],
  'explica-seguranca': [
    point('caminho', 'Conta o caminho do ataque com as três: o texto de fora dá a ordem, o agente lê o dado e age ou manda para fora.', 'tres-juntas'),
    point('tirar', 'Mostra o que muda quando se tira cada uma, e não só que "é arriscado".', 'tres-juntas'),
    point('corte', 'Escolhe uma para cortar primeiro e diz o motivo num caso concreto.', 'tres-juntas'),
    point('prompt', 'Explica por que escrever no prompt "ignore ordens maliciosas" não basta.', 'injecao-defesa'),
    point('so-ler', 'Lembra que um agente que só lê ainda pode vazar.', 'vazamento'),
  ],
  'explica-dados': [
    point('definicao', 'Diz que minimizar é usar só o dado que a finalidade pede.', 'minimizacao'),
    point('campos', 'Faz a lista do caso: entram o número do pedido e a situação; ficam de fora nome, CPF, endereço e valor.', 'minimizacao'),
    point('origem', 'Corta na origem: a consulta já devolve só esses campos, em vez de pedir ao modelo que ignore o resto.', 'minimizacao'),
    point('motivo', 'Dá o motivo prático: dado que não entra não vaza, e do que entra é preciso prestar contas.', 'lgpd-art6'),
    point('codigo', 'Não confunde com trocar o nome por um código: se dá para voltar à pessoa, continua sendo dado pessoal.', 'anonimo'),
  ],
  'explica-capacitacao': [
    point('bem', 'Dá um exemplo do que ele faz bem, tirado do trabalho de quem ouve.', 'expectativa'),
    point('mal', 'Mostra um erro que parece certo, e não só "às vezes ele erra".', 'confianca-demais'),
    point('chamar', 'Diz quando chamar uma pessoa com uma regra que dá para seguir: um valor, um tipo de caso, uma dúvida.', 'confianca-demais'),
    point('pessoa', 'Fala do que continua com a pessoa, para quem teme ser substituído.', 'expectativa'),
    point('minuto', 'Cabe em um minuto: até umas 150 palavras, lidas em voz alta, sem termo técnico.', 'expectativa'),
  ],
};
