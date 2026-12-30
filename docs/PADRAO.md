# Padrão do caderno

Como este projeto é construído, para que cada laboratório novo pareça ter sido feito no mesmo dia que os outros. Vale para quem escreve código à mão e para quem pede ajuda a um assistente de IA.

## O que é o caderno

Uma trilha de estudo de IA em cinco fases (`js/platform/syllabus.js`) com laboratórios interativos. Cada módulo da trilha tem a mesma forma:

1. **Um problema de trabalho**, escrito como pergunta.
2. **O mínimo para assistir ou ler**, com link para a fonte.
3. **Um laboratório** (quando mexer ensina mais que ler) ou **uma prática** fora do caderno.
4. **Uma explicação por escrito**, feita pela pessoa, sem consultar.

Se um conteúdo novo não cabe nessa forma, ele ainda não está pronto para entrar.

## A jornada vem antes das peças

Toda tela responde a três perguntas: **onde estou, o que faço agora, o que vem depois.** Uma peça boa que não leva à seguinte é um beco, e é no beco que se para de estudar.

- A página inicial é a **sessão de hoje** (`js/platform/session.js`): no máximo três passos por fazer, só um com botão cheio. Começa pelo aquecimento, que é curto: a primeira tarefa do dia não pode ser a maior. A trilha é o mapa, logo abaixo.
- Nenhum fim sem saída: laboratório, revisão e entrega terminam num botão que leva ao próximo passo (`afterItem`, `onward`). Botão principal apagado é defeito.
- O menu do alto é o mesmo em todas as páginas, letra por letra. O que é só de um laboratório fica na linha do título dele.
- Laboratório comprido diz o que é **essencial** (`essential` em `labs.js`): feito o essencial, a trilha anda, e o resto volta depois como "aprofundar".
- Amarelo, na trilha, é a cor do próximo passo e de mais nada.
- No celular, o enunciado do desafio vem antes do laboratório. No notebook comum (1366×633 de área útil), o que se arrasta cabe inteiro na tela.
- Antes de publicar, percorra as telas do começo ao fim, nos dois tamanhos. Teste verde não mostra confusão.

## Regras que não se negociam

| Regra | Por quê |
|---|---|
| Sem etapa de build, sem dependência instalada. Módulos ES servidos por qualquer servidor estático. | O projeto tem que abrir daqui a cinco anos, e no GitHub Pages, sem manutenção. |
| A página não fala com outro site. Bibliotecas e fontes ficam em `vendor/`. Há duas exceções, e as duas dependem de um gesto: o vídeo do YouTube, depois do clique, e o banco da conta, depois de a pessoa entrar ou pedir para entrar. | O que a pessoa digita ou cola só sai do computador dela se ela quiser uma conta, e o texto colado no laboratório de LLM não sai nem assim. Os testes de fluxo conferem isso. |
| Cada página traz uma política de segurança de conteúdo (`Content-Security-Policy`) que só deixa carregar o que é dela e, em `connect-src`, falar com o banco da conta. Por isso não há script embutido no HTML nem atributo `on...=`: script vai em arquivo, evento vai em `addEventListener`. | A regra de cima deixa de depender só dos testes: é o navegador que barra o que vier de fora, inclusive se um texto colado escapar da validação. |
| Tudo que vem de fora (arquivo, link, texto colado, `localStorage`) é validado ao entrar e escapado ao ir para a tela (`escapeHtml`). | Salvamento corrompido ou texto com marcação não pode quebrar nem injetar nada na página. |
| Nenhum dado de empresa, pessoa ou cliente no repositório. Exemplos falam de "uma indústria com ERP". | O site é público. Há um teste que falha se um nome de empresa entrar no conteúdo. |
| O motor de cada laboratório é função pura, sem tocar na tela, e tem teste. | É o que permite confiar no número que aparece para quem está aprendendo. |
| Todo fluxo novo ganha um teste de fluxo. `python tests/run.py` precisa passar antes de qualquer commit. | A suíte é a única garantia de que um laboratório novo não quebrou um antigo. |

## Como o código é organizado

```
index.html          a trilha (página inicial)
markov.html         Laboratório de Markov
llm.html            Do Markov ao LLM
vectors.html        Vetores e similaridade
gradiente.html      Descida de gradiente
raciocinio.html     Conta e lógica: treino diário e contas no papel
revisar.html        Revisão espaçada
envelopes.html      Três envelopes: apostar, abrir e explicar a diferença
agente.html         O agente de 95%: apostar, mudar as conferências de lugar e decidir
mesa.html           Mesa de decisão: quanto uma mudança vale no processo inteiro
busca.html          Busca em documentos: de quem foi o erro, e como medir a busca
permissao.html      Simulador de permissão: o que passa se um e-mail enganar o agente
entrega.html        Folha para preencher uma entrega
conta.html          Entrar, recuperar um dia, escolher entre versões, sair e excluir
sw.js               abre o caderno sem internet: guarda uma versão inteira e troca tudo de uma vez
_headers, 404.html  o que só a hospedagem pode dizer, e a página de erro
manifest.webmanifest, icons/  nome e ícone de quem põe o caderno na tela de início
js/platform/        o que é comum: trilha, progresso, registro de laboratórios, store, caderno e dock
js/llm/, js/vectors/, js/gradient/ um laboratório cada: motor, estado, desafios, caderno, componentes
js/platform/sync/   a conta. account.js é leve e vai em toda página; o resto só carrega para quem entrou: merge.js junta, engine.js
                    sincroniza, client.js faz os pedidos, session.js fala com a biblioteca, keeper.js decide quando, versions.js e
                    others.js cuidam do texto que perdeu a vez, AccountPage.js é a tela
supabase/           o banco da conta: migrations/ é o que está no ar, tests/run.py o prova num Postgres descartável (Docker)
js/math, js/models, js/coach, js/components, js/levels, js/challenges, js/learn
                    o Laboratório de Markov (anterior à plataforma; mantém a estrutura original)
css/tokens.css      cores, fontes e raios; nenhum outro arquivo define cor solta sem motivo
css/<pagina>.css    só o que é próprio daquela página
tests/              uma página de teste por assunto, todas rodadas por tests/run.py; claims.js guarda as frases que se provam
```

### Estilo de código

- JavaScript moderno, sem transpilar: módulos ES, `const`, funções pequenas, sem classe onde uma função basta.
- **Comentário explica o porquê**, em português, em frase completa. O que o código faz, o próprio código diz.
- Cada arquivo abre com um comentário de uma ou duas linhas dizendo para que ele existe.
- Nomes de código em inglês (`nextCounts`, `phaseProgress`); texto de interface e comentários em português.
- Um estado único por página, mudado só por `update(mutador, ...tags)`. Componente escuta as tags que o afetam e nunca guarda cópia do estado.
- HTML montado com template string; toda variável que não é número passa por `escapeHtml`.
- Redesenhar um trecho usa `keepFocus`, para o teclado não voltar ao topo da página.
- Controle que a pessoa arrasta ou digita é desenhado uma vez e só tem o valor atualizado.
- Número na tela usa vírgula decimal (`num`, `pct` em `js/util.js`).

### Estilo visual

A metáfora é um **caderno de laboratório**: mesa azulada, folha quadriculada, tinta azul-marinho, marca-texto amarelo para o que importa e caneta vermelha para o que está errado.

- Cores, fontes e raios vêm de `css/tokens.css`. Vermelho (`--pen`) é reservado para erro e para o que o modelo fez sem base.
- Títulos em Alfa Slab One; texto em Atkinson Hyperlegible; número e token em Atkinson Hyperlegible Mono.
- Fichas (`.card`), botões (`.btn`, `.text-btn`), ajuda (`.q`), janelas (`dialog.studio`, `dialog.notebook`) e dock de desafios já existem: laboratório novo reaproveita.
- Texto com contraste de pelo menos 4,5:1. Cor nunca é o único sinal: vem com texto, ícone ou traço.
- Alvo de toque de pelo menos 24 px. A página cabe em 360 px de largura sem rolagem lateral.
- Tudo funciona pelo teclado, com foco visível, e todo controle tem nome para leitor de tela.
- Animação respeita `prefers-reduced-motion`.

### Frase que se prova

Teste de motor confere a conta, não a frase. Numa leitura de todos os textos, dezessete estavam errados com a suíte inteira verde. Por isso:

- Texto com número que muda com o modelo é montado por função pura (`js/models/answers.js`), e o teste lê a frase pronta e refaz a conta por outro caminho, em todos os modelos do catálogo e nos casos de canto (estado sem saída, linha vazia, chance de 99,8%).
- Afirmação fixa que ensina uma regra entra em `tests/claims.js`: a frase como está no arquivo, os casos em que vale e **um caso fora da condição, em que ela tem de falhar**. Se não falha ali, a condição não está escrita ou não importa.
- "Sempre", "nunca", "quanto mais" e "por isso" pedem a condição na própria frase. Se a condição não cabe, a frase está grande demais.
- Desafio que pede para construir compara com `chain.origin` (`js/models/origin.js`), o modelo como foi aberto: abrir um pronto não pode concluir nada.

### Estilo de texto

- Fala direto com a pessoa, em frases curtas, sem jargão antes de explicá-lo.
- Todo conceito aparece **com os números do modelo que está aberto**, não com um exemplo genérico.
- Todo conceito termina em consequência prática: o que isso muda numa decisão de trabalho.
- Erro explica o que houve e o que fazer. Nunca culpa a pessoa.

## Contrato de um laboratório

Um laboratório é uma página com cinco peças. O laboratório de LLM (`js/llm/`) é o modelo a copiar.

| Peça | Arquivo de referência | O que precisa ter |
|---|---|---|
| Motor | `js/llm/ngram.js`, `sampling.js` | Funções puras. Sem DOM, sem `localStorage`, sem `Math.random` solto: o sorteio usa `mulberry32` com semente. |
| Estado | `js/llm/state.js` | `createStore` de `js/platform/tinyStore.js`, um `derive` que recalcula tudo, `sanitize` para o que vem do salvamento e uma chave própria de `localStorage`. |
| Desafios | `js/llm/challenges.js` | Lista com `id`, `title`, `desc`, `hints`, `success` e `check(ctx) → { done, progress, live }` puro, ou `quiz`. Desenhados por `js/platform/LabDock.js`. |
| Caderno de teoria | `js/llm/tips.js` | Conceitos por assunto, cada um com `body(ctx)` usando números do estado e, se couber, `math(ctx)` em KaTeX. Desenhado por `js/platform/LabNotebook.js`. Todo botão `?` aponta para um conceito. |
| Problema real | textos e exemplos do laboratório | Pelo menos um cenário de trabalho, genérico, que a pessoa reconheça. E uma ficha "No trabalho" ligando o conceito a uma decisão. |

O `success` de cada desafio é onde a lição fica escrita: diz o que a pessoa acabou de ver e por que importa.

### Para criar um laboratório

1. Escreva o motor e os testes dele em `tests/platform.test.html`. Só siga quando os números baterem com a conta feita à mão.
2. Crie `js/<nome>/state.js`, os desafios e o caderno.
3. Crie `<nome>.html` copiando a moldura de `llm.html` (política de segurança, `js/boot.js`, cabeçalho, folha, fichas, dock) e ligue o índice dos painéis laterais com `js/platform/SideNav.js` e `css/<nome>.css` só com o que for próprio.
4. Copie o menu das outras páginas e acrescente o laboratório novo em todas. No ponto de entrada, chame `initSiteNav()` e `placeDock()` (`js/platform/SiteNav.js`), passe `exit: () => afterLab('<id>')` ao dock e chame `watchLab()` (`js/platform/studyDay.js`), para o uso contar como dia de estudo. Há teste para cada um.
5. Registre em `js/platform/labs.js`: `href`, as chaves de `localStorage`, de onde vem o progresso e, em `tags`, as palavras que a pessoa procuraria. O item correspondente já existe em `syllabus.js` como planejado.
6. Escreva os testes de fluxo em `tests/pages.test.html`: abre, não fala com outro site, sobrevive a recarregar, sobrevive a salvamento corrompido, cabe no celular, todo controle tem nome.
7. Rode `python tests/run.py`.

### Conta e lógica: o que muda

É usado todo dia (`daily` em `labs.js`), então abrir o treino não conta como começar o módulo dele. O motor escreve a folha inteira e diz em que passo cada algarismo aparece: a tela nunca faz conta. As perguntas de lógica e de código são árvores (`logic.js`, `trace.js`): texto, resposta e explicação saem da mesma árvore, e o teste resolve pelo texto com outro programa (`tests/hooks/solve.js`). Cada nível precisa de pelo menos 500 perguntas diferentes, porque menos que isso se decora. Pergunta nova no treino traz sempre o caminho de cabeça (`how`), e o teste refaz cada igualdade escrita nele. Fato de lógica tem sujeito definido (“o responsável confirmou”, nunca “uma pessoa confirmou”), senão a frase com “não” deixa de ser a negação. Programa do treino faz uma coisa por linha. Na postura Sozinho, a pergunta (`blind`) não pode entregar um número do caminho.

Um caminho (`strategies.js`) tem a mesma forma de passos da folha, então as três posturas valem para ele sem código novo. Ele só aparece quando serve para os números da conta. `hold` diz o que guardar depois de cada passo, e o teste cobra as duas pontas: nada usado sem ter sido guardado, nada guardado sem uso. Toda operação é um passo com `eq` e `ask`, e o papel é contado com a mesma régua (`free` marca o que não é conta), com casos conferidos à mão no teste. A comparação mostra contagens, não um vencedor: qual caminho é mais fácil depende da pessoa.

O diagnóstico (`diagnose.js`) separa fato de hipótese. O lugar do desvio é fato: o primeiro algarismo diferente, na ordem em que a conta é feita. A causa é hipótese, começa por "parece que" e só é dita quando a regra de erro, aplicada à conta inteira, dá exatamente o que a pessoa escreveu; se duas regras dão o mesmo, as duas são ditas. O algarismo certo não é entregue: quem quiser abre o passo e volta para a folha, que fica como estava. Regra de erro nova entra com um teste que comete o erro por conta própria.

A memória do treino (`skills.js`) usa o motor da revisão (`schedule`, `isDue`). Só entra o que a pessoa errou; acertar só conta na hora marcada, porque repetir no mesmo dia não é lembrar. O que volta ocupa no máximo duas contas, uma de lógica e uma de código, e nunca a primeira pergunta. Da folha em branco só vai para a memória o erro em que todas as hipóteses apontam para a mesma habilidade. Quem lembra cinco vezes na hora marcada firmou, e a habilidade sai da lista. O que voltou não basta para subir de nível, e o treino de uma coisa só não vale pelo do dia. O `id` de uma habilidade não muda depois de publicado. Toda pergunta traz `hints`, da mais leve à mais forte, e nenhuma pode conter a resposta.

O diário de palpites (`guess.js`) só diz que a intuição mudou quando a diferença passa do que o acaso faria (soma de postos, vinte palpites de cada lado). O teste sorteia pessoas com a mesma pontaria do começo ao fim e cobra que quase nenhuma receba a notícia. Palpite de conta já vista não entra.

A revisão guarda também `moves`: quantas vezes cada nota foi dada em cada caixa. São só contagens, para mais tarde estimar a chance de lembrar em cada caixa.

A figura (`figure.js`) é geometria pura e se liga à folha pelo campo `part` de cada passo: o algarismo e o pedaço que ele vale acendem juntos. Figura fora de escala avisa que está; número que não cabe legível não é desenhado, e a tela diz por quê. Ao praticar, a figura não pode mostrar a resposta da pergunta seguinte.

### Descida de gradiente: o que muda

A superfície em 3D tem projeção própria (`surface.js`), sem biblioteca: ortográfica, para o que está longe não parecer mais baixo. Ela mostra a forma; os valores se leem no mapa ao lado, que usa as mesmas faixas de cor. O mapa tem a mesma escala nos dois eixos, senão a descida não cruzaria as curvas de nível em ângulo reto. Canvas não é lido por leitor de tela: a posição e o erro estão sempre em texto. No celular, arrastar o dedo sobre o desenho rola a página; só a bola se arrasta.

Os pedidos foram escolhidos para dar conta de cabeça (o fundo é a = 2 e b = 10). Mudar um deles muda as frases dos desafios e do caderno. A superfície de “Duas covas” é inventada, e a tela diz isso.

### Três envelopes: o que muda

Não é laboratório: não tem dock, não tem id na trilha e não conta no progresso. É onde a pessoa responde ao problema do módulo antes de estudar (`start`, em `syllabus.js`), e a chave dele viaja na cópia de segurança pelo laboratório de Markov (`storage`, em `labs.js`), de quem usa a regra.

A ordem é sempre a mesma: apostar, ver o modelo, abrir, explicar a diferença. A aposta não muda depois de ver o resultado, a resposta errada explica em vez de cobrar, e pular é permitido sem que a tela finja que a pessoa disse algo. Aposta só vale a pena onde a intuição costuma falhar: não espalhe o formato por todas as telas.

A faixa (`band`) sai da fórmula, e o envelope (`openEnvelope`), de um sorteio cliente a cliente que não a conhece. "Dentro" e "fora" se decidem em clientes, nunca em "de cada 100", porque o arredondamento mudaria a resposta em 5% das vezes. As três aberturas têm semente fixa e a tela diz isso; os cinquenta envelopes seguintes são sorteados na hora. Nada antes do terceiro pode contar que a regra vai mudar: há teste para a página, a descrição e o convite.

As contagens são sempre até o mês, nunca só do mês, e a frase diz isso ("ao todo"). A régua de bolso (`pocketBand`) parte dos casos **esperados**. Comparar um mês com outro é outra conta (`BETWEEN`), porque os dois balançam; com a folga da primeira, um em cada quatro meses iguais pareceria diferente. As duas acertam em umas 9 de cada 10 vezes, e a segunda só com praticamente o mesmo total de clientes nos dois meses: com 10% a mais, em 2.000, já erra uma em cada três. Há teste para os dois lados da condição. "Casos", na ficha, são sempre os inadimplentes; o total se chama clientes.

A mecânica é comum às histórias em partes: `js/platform/storyState.js` guarda (primeira aposta, passo, duas abas, recomeçar) e `js/platform/StorySheet.js` desenha (abas, foco, rolagem, clique duplo). Uma história nova só escreve o motor, os textos, `draw(i, s, step)` e `end(i)`.

Duas abas se juntam ao gravar (`mergeSaved`): vale o passo mais adiantado e a primeira aposta de cada pergunta; recomeçar numa vale para as duas. Logo depois que a folha muda, cliques do mouse são ignorados por pouco mais de meio segundo (`SETTLE`), menos nas abas do topo: a folha rola, e o resto de um clique duplo cairia numa resposta que a pessoa não leu.

### O agente de 95%: o que muda

É laboratório (tem id na trilha e conta no progresso), no formato dos envelopes: três partes, aposta de um toque, sem dock e sem desafios. Fazer as três não abre os cartões do módulo na revisão (`opensCards: false`, em `labs.js`): apostar não é ter estudado.

A conta (`js/agent/engine.js`) é fechada, e o teste a confere em todos os 1.140 jeitos de pôr três conferências, andando a tarefa passo a passo, e com um sorteio pedido a pedido. "Percebe 9 de cada 10 vezes" fala da parte conferida, não de cada erro: são contas diferentes. O caminhão sai uma vez só, na primeira vez que o passo 12 termina, ou depois da conferência posta ali.

São sempre três conferências, e tocar num passo traz a mais próxima. Mexer nelas não passa pelo `render` da folha: ela rolaria, trocaria o foco e engoliria o toque seguinte. A meta cobra as duas contas, caminhão e sistema, e usa os números arredondados que a pessoa lê. A lista de passos só aparece depois da aposta, porque a barra do passo 12 entrega a resposta.

A ordem dos passos segue a de um ERP. O agente só prepara a nota: ela é emitida junto com a saída do caminhão, depois da conferência. Com "emitir" num passo dele, o exercício premiaria um agente que emite sem ninguém aceitar, o contrário da lição. "Caminhão errado" é o que saiu com qualquer erro dos passos 1 a 12, e a tela define isso antes da aposta. Quem mudar um nome confere as duas coisas.

Quem estende `StorySheet` e trata cliques próprios chama `tooSoon(e)` antes de tudo, e `settle()` quando troca o que está embaixo do ponteiro sem redesenhar a folha.

### Mesa, busca e permissão: o que muda

As três são histórias em partes, com `StorySheet` e `storyState`, e nenhuma abre os cartões do módulo (`opensCards: false`).

**Mesa** (`js/desk/`). A folha da pessoa tem chave própria (`SHEET_KEY`), fora da história: "Rever a história" não pode apagar o processo que ela digitou, e um campo corrompido não pode custar os outros. Na ferramenta só a média vira número. "Quantos saem no prazo" depende de como os tempos variam, e isso a pessoa não digitou: calcular a partir das médias inventaria um dado. O texto que se copia diz que é rascunho, de onde saiu cada tempo, **o que cada mudança supõe** (de quanto para quanto, e para onde os pedidos voltam) e o que falta; com tempo chutado, a média sai em dias inteiros. Antes de toda gravação a mesa chama `catchUp()`: se outra aba gravou, a folha dela é a que vale, e o que se fez aqui entra por cima. Desfazer uma retirada devolve só o que saiu (`putBack`), e não a folha antiga. Uma parte que é ferramenta entra em `tools`, no `storyState`: feita uma vez, continua aberta quando a história recomeça.

**Busca** (`js/retrieval/`). A busca é de verdade, por palavras; as respostas do assistente foram escritas por nós, e a tela avisa. Cada caso tem de ter um culpado só, defensável com o que está à vista. Todo número medido diz com que perguntas foi medido, as de quem fez o manual ou as do cliente: a diferença entre elas é a lição. Quem mexer no manual ou nas perguntas reconfere os números da história: o teste refaz tudo por outro caminho.

**Permissão** (`js/guard/`). Não simula modelo nenhum: a pergunta é sempre "se ele for enganado, o que a permissão deixa?". Por isso a instrução no prompt nunca aparece como barreira, e sem usuário próprio nenhum controle segura. A mesma regra vale em todas as partes: quem só lê ainda escreve e-mail, então ainda vaza e ainda promete. A linha de um pedido que passa diz só o caminho aberto, para a pessoa descobrir qual controle falta. Ensina defesa: não mostre o texto que engana um modelo.

**Tutor** (`js/platform/tutor.js` e a skill `tutor`). A página monta o texto e a pessoa copia: nada é enviado. O botão só existe com a lista aberta, porque os pontos vão no texto. A skill lê uma explicação por vez, com `ler.py`, e nunca as entregas.

**Reencontro.** Um cartão com `after` (em `cards.js`) entra na revisão três dias depois da experiência de que fala, com outro caso, mesmo que o módulo não tenha começado. A página da experiência marca o dia ao terminar, e o que ela promete sai do cronograma (`reunionText`). Cada cartão vale sozinho, porque as notas separam os dois. Enquanto a experiência não foi feita, ele também não aparece na busca da trilha: a resposta dele é a conclusão dela.

### Quando não criar um laboratório

Quando o assunto é um documento (política, plano, lista de verificação) ou código que só faz sentido no ambiente de verdade (Python, banco, servidor). Nesses casos o item entra na trilha como `entrega` ou `pratica`, com uma descrição do que precisa ficar pronto. Simular no navegador o que só existe de verdade fora dele ensina a coisa errada.

## Dois lugares ao mesmo tempo: abas, aparelhos e a conta

Vale já para duas abas, e a conta torna rotina. O que está gravado é a verdade, e a memória da página é que pode estar velha.

- **Antes de gravar, releia** e ponha por cima só o que se mudou aqui (`merged` em `Trail.js`, `updateWork`, `updateCalc`, `saveNow` em `js/main.js`). Gravar a memória inteira apaga o que veio de fora.
- **O campo com o cursor também mostra o que chegou.** Escondê-lo parece cuidado, e foi o nosso erro: a tecla seguinte apaga um texto que a pessoa nem viu. Atualize o valor no lugar, sem refazer a lista, e devolva o cursor.
- **Texto que mudou nos dois lados nunca se emenda nem se joga fora.** Um fica no campo, e o outro vai inteiro para `trilha:outras` (`setAside`), antes de gravar por cima. Folha da Mesa e modelo de Markov valem inteiros, com a mesma regra.
- **Uma aba parada não grava.** O que ela atualiza por causa de outra leva a tag `other-tab`.
- **A junção (`merge.js`) é função pura e dá o mesmo quando aplicada duas vezes**, porque a resposta da rede se perde. Por isso contagem fica com o maior valor, e nunca com a soma.
- **Chave nova** entra em `RULES` ou em `LOCAL_ONLY`, em `merge.js`. Há teste. O texto colado no laboratório de LLM não sobe nunca: a tela promete.
- **Nunca adivinhe se um envio chegou.** A resposta se perde, e o próprio envio pode chegar minutos depois de se ter desistido dele. Cada envio leva uma etiqueta, e a conta diz de quem é cada revisão (`common`, em `engine.js`). Duas regras de adivinhação passaram nos testes daqui: uma perdia texto, e a outra trazia o velho de volta em todos os aparelhos.
- **O texto que perdeu a vez sobe antes da chave que o tirou do campo, e a versão escolhida só sai da lista da conta depois que o campo subir** (`settle`). Ao contrário, um celular que parasse no meio deixaria a conta e o notebook sem ele.
- **Cada ida para a lista de versões é um acontecimento novo, com etiqueta própria** (`again`, em `others.js`). O mesmo texto pode esperar, ser escolhido e perder a vez de novo: sem a etiqueta, quem o escolheu o tirava do único lugar em que ele ainda estava. Pelo mesmo motivo, comparar textos não basta quando o campo foi e voltou (`displaced`). O defeito passou por 200 histórias sorteadas e só apareceu em mil: ao mexer na lista, sorteie de outra semente com `tests/sync.test.html?only=^três&de=1000`.
- **Nada sai do aparelho sem conferir na hora.** `wipe`, em `AccountPage.js`, é o único caminho, e confere com a tranca que tudo está na conta ou num arquivo. Estar igual à última conversa não basta: se a conta foi excluída em outro lugar, aquele pode ser o único caderno que restou. O navegador não conta se um download deu certo, então quem diz que tem o arquivo é a pessoa.
- **Aparelho esvaziado invalida a memória das outras abas** (`watchCleared`, em `account.js`). Uma aba de laboratório esquecida devolvia o modelo de quem saiu, e ele ia para a conta de quem entrasse depois.
- **Ação sem volta não aceita toque duplo nem acontece sozinha**: descartar ignora o segundo toque colado no primeiro e tem Desfazer; pergunta séria abre com o foco no título, e não na resposta, e só aceita resposta depois de 0,7 segundo; excluir a conta espera o botão, mesmo com o código completo.
- **As páginas não sabem que a conta existe.** Gravam no aparelho como sempre e escutam o aviso `storage`, que `keeper.js` dispara para a própria aba. Página nova que não se redesenha com esse aviso entra em `STILL`, em `keeper.js`. O que ainda está só na tela é gravado em `whenLeaving`.
- **Tudo guardado é silêncio.** O menu diz só "Conta"; texto e cor aparecem quando há algo a fazer (`initAccount`, em `SiteNav.js`).
- **Frase que diz onde o texto fica usa `keptWhere()`**: "só neste aparelho" é mentira para quem tem conta.
- Para testar uma tela com conta, `boot(página, { account })` em `tests/pages.test.html`: a biblioteca de verdade roda contra uma conta de mentira (`tests/hooks/account.js`), e nada sai do computador.
- Mudou o formato de algo gravado, aumente `FORMAT`: um aparelho com o site velho não pode apagar da conta o que não conhece.
- `tests/sync.test.html` sorteia três aparelhos em qualquer ordem e um sozinho com a rede perdendo respostas. Regra nova entra no sorteio (`act`), senão ele fica verde sem provar nada.

### O banco

- **O navegador só alcança funções, nunca tabelas.** As tabelas ficam no esquema `caderno`, que a API não enxerga. A pessoa é sempre a da sessão (`caderno.me()`), e nunca um argumento.
- **Função nova em `public` nasce fechada.** Dê `grant execute` só a `authenticated`. O teste chama toda função de `public` sem conta e cobra a recusa.
- **Uma gravação por vez em cada caderno** (a trava em `push`). Sem ela, oito aparelhos juntos tiveram 314 gravações aceitas em 40 revisões: o resto sumiu sem aviso.
- **Migração aplicada não se edita**: mudança é arquivo novo em `supabase/migrations/`. Antes de aplicar, `python supabase/tests/run.py`, que também roda o sorteio dos aparelhos contra o SQL de verdade.
- **O passado só se lê.** `as_of` devolve o caderno como estava num dia, e quem o traz de volta é o aparelho (`recover`, em `engine.js`), juntando-o com o de agora sem tirar nada. Sincroniza antes, na mesma trava: recuperar por cima de um aparelho atrasado não acha o que falta, e a rodada seguinte o apaga. O primeiro desenho gravava por cima no banco, com um "desfazer": repetir o pedido apagava o único exemplar do texto, e desfazer apagava o que outro aparelho tinha escrito nesse meio-tempo.
- Recuperar um dia não é backup: as versões estão no mesmo banco. Ao restaurar um backup de verdade, troque `epoch`, senão os aparelhos tomam o que falta por apagado. Depois disso não se sabe quem é o mais novo: um aparelho parado pode pôr o texto dele no campo, e o outro espera ao lado.
- **Antes de abrir o cadastro:** limite de ritmo de gravação por conta. Os tetos seguram o tamanho (uma conta cheia ocupa uns 7 MB), mas não quantas vezes se grava, e cada gravação deixa espaço para o Postgres limpar depois.

## Sem internet

`sw.js` guarda no aparelho uma versão inteira do site e serve de lá. A versão nova é baixada ao lado, só o que mudou, e entra de uma vez ao abrir a página seguinte: misturar módulos de duas versões é uma página que não abre. Por isso cada aba continua na versão em que abriu, até ser aberta de novo.

- Só existe onde o site foi publicado com `arquivos.json`, que `.github/entrega.py` escreve. No endereço de desenvolvimento não entra.
- **Para desligar**, publique sem `arquivos.json`: ele apaga o que guardou e se retira. O mesmo acontece quando não há espaço para duas versões, para ninguém ficar preso na velha.
- Pasta ou tipo de arquivo novo no site entra em `SITE`, em `.github/entrega.py`. Há teste.
- `python tests/offline.py` liga e desliga o servidor e troca a versão no meio. Rode ao mexer em `sw.js` ou na entrega: precisa do pacote playwright, e por isso o GitHub não a roda.

## Na tela de início do iPhone

O caderno aberto pelo ícone é outro lugar, e não o mesmo site numa janela sem barra (`js/platform/homeScreen.js`):

- **O progresso é separado** do que está no navegador, e o sistema não avisa. Por isso a ficha do progresso diz coisas diferentes no navegador do iPhone e no ícone. Em troca, o ícone fica fora da limpeza de 7 dias do Safari. A fonte das duas afirmações é a [página do WebKit](https://webkit.org/tracking-prevention/).
- **Baixar pode prender a pessoa** numa tela sem volta ([defeito relatado no WebKit](https://bugs.webkit.org/show_bug.cgi?id=290847)). Todo arquivo sai por `saveFile`, que lá usa a folha de compartilhar. Nunca crie um link com `download` direto. A mensagem de sucesso vai dentro de `done`: quem desiste na folha não guardou nada.
- **Não há botão de voltar nem de recarregar.** O menu do alto está em toda página, e a mensagem de erro do `boot.js` traz o seu próprio botão.
- Página nova copia as quatro linhas do cabeçalho (ícone, manifesto, nome e cor). Há teste.
- O desenho do ícone (`icons/app.svg`) cabe no círculo central de 80% e não tem transparência, que o iPhone pinta de preto. Mudou o desenho, gere os três PNG de novo.
- O manifesto não tem `id`: um relativo valeria para o domínio inteiro, que é dividido com outros projetos.

## Mexendo na trilha

- `id` de item nunca muda depois de publicado: é a chave do progresso de quem já está estudando. O mesmo vale para o `id` de um cartão de revisão (`js/platform/cards.js`): é a chave do cronograma. Há teste com a lista dos ids publicados, de itens e de cartões: ao publicar cartões novos, acrescente os ids à lista `PUBLISHED_CARDS`.
- A trilha é uma lista de trilhas (`TRACKS` em `syllabus.js`), cada uma com suas fases. Trilha nova entra no fim da lista, com prefixo nos ids de fase, módulo e item; a Fase 0 de matemática e os laboratórios de matemática não mudam de lugar.
- O GitHub Pages manda guardar os arquivos por dez minutos: quem estava no site logo antes de uma publicação pode juntar módulos velhos com novos. `js/boot.js` busca tudo de novo e recarrega uma vez quando a página não abre. Ao conferir uma publicação, renove os módulos (`cache: 'reload'`) antes de concluir que algo falhou.
- O que está gravado no `localStorage` é a verdade, não a memória da página: antes de gravar por cima, leia de novo, porque outra aba pode ter mudado. E a data de hoje se pergunta na hora (`currentDay()`), nunca se guarda ao abrir a página.
- Módulo novo traz cartões em `cards.js`: um termo por conceito, em pergunta e resposta curtas, com exemplo de ERP em geral. O teste exige que todo módulo tenha pelo menos um.
- Todo módulo termina com um item `explica`. Há teste para isso.
- Todo módulo diz para que serve no trabalho (`use`, uma frase).
- **Autocorreção** (`rubrics.js`): de 3 a 5 pontos que uma boa resposta traz, cada um ligado a um cartão do módulo. A lista só aparece depois de a pessoa escrever e pedir. **Modelo de entrega** (`templates.js`): campos com orientação e exemplo, e "pronta quando". Os ids de pontos e campos publicados não mudam (`PUBLISHED_POINTS` e `PUBLISHED_FIELDS` nos testes).
- Toda explicação tem autocorreção e toda entrega tem modelo. Quem cria uma nova escreve também a lista ou o modelo, e o teste cobra. Um ponto se confere olhando o texto; quando uma resposta vaga o marcaria, ele diz o que não conta. O cartão ligado tem de ensinar aquele ponto, porque é o que "Rever este ponto" abre: o trecho que ensina fica em `TAUGHT`, nos testes. A pergunta da explicação tem de levar aos pontos: cobrar o que ela não pede é injusto.
- Os exemplos dos modelos contam um caso só, do escopo ao material de apoio, e os fatos que se repetem têm de bater entre as folhas (há teste). Exemplo é o que a pessoa copia: não pode declarar garantia que o próprio caso não tem. O que é lei ou norma se lê na fonte, e a fonte fica no comentário de `templates.js`.
- Aula ou leitura nova diz quanto tempo leva e em que língua está (`about`), conferido na fonte.
- Link novo é conferido antes de entrar, e a data no topo de `syllabus.js` é atualizada.
