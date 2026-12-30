# Caderno de IA aplicada

Um caderno para melhorar um pouco por dia em duas frentes: **raciocínio** (conta e lógica, do papel até a cabeça) e **profissão** (uma trilha de IA, da matemática ao agente governado). Tudo com laboratórios interativos no navegador. Cada módulo parte de um problema de trabalho, passa por um laboratório ou por algo que você constrói, e termina com você explicando o assunto por escrito.

Funciona direto no navegador. Não precisa de instalação nem de conta: sem ela, nada do que você digita ou cola sai do seu computador, e a página só fala com outro site se você clicar para assistir a uma aula no YouTube ou abrir um link de leitura.

## O que tem aqui

| Página | O que é |
|---|---|
| **Hoje e a trilha** (`index.html`) | A sessão de hoje, em até três passos, e embaixo o mapa das cinco fases. É a página inicial. |
| **Revisão** (`revisar.html`) | Cartões de termos e das suas próprias explicações, no ritmo certo para não esquecer. |
| **Entrega** (`entrega.html`) | Um modelo para cada entrega da trilha: ficha de fornecedor, prompts, piloto, escopo, lista de segurança, política, treinamento e material de apoio. Preencha e leve ao trabalho o que você estudou. |
| **Conta e lógica** (`raciocinio.html`) | Cinco perguntas por dia, e as quatro contas no papel, passo a passo, até caberem na cabeça. |
| **Laboratório de Markov** (`markov.html`) | Modele qualquer processo como estados e chances, simule e pergunte ao modelo. |
| **Do Markov ao LLM** (`llm.html`) | Treine um modelo de linguagem contando palavras e veja temperatura, top-k e top-p mudarem o sorteio. |
| **Vetores e similaridade** (`vectors.html`) | Arraste setas no plano, compare produto escalar, cosseno e distância e faça uma busca por significado entre dez textos. |
| **Descida de gradiente** (`gradiente.html`) | Ajuste uma reta a cinco pedidos, veja o erro virar uma curva e depois uma tigela em 3D, e desça até o fundo passo a passo, com a conta à mostra. |
| **Três envelopes** (`envelopes.html`) | Aposte quantos clientes ficarão inadimplentes, abra o envelope e explique a diferença: quanto um número balança por acaso, e o que levar para a reunião. |
| **Mesa de decisão** (`mesa.html`) | Uma etapa fica 77% mais rápida: quanto o processo inteiro encolhe? Aposte, compare duas mudanças e monte a mesa do seu processo. |
| **Busca em documentos** (`busca.html`) | Um assistente responde pelo manual e erra. Descubra se foi a busca, o modelo ou o manual, e meça a busca com perguntas de resposta conhecida. |
| **O agente de 95%** (`agente.html`) | Um agente acerta 95 de cada 100 em cada passo, e a tarefa tem 20. Aposte quantos pedidos saem certos, mude as conferências de lugar e veja o que não tem volta. |
| **Simulador de permissão** (`permissao.html`) | Se um e-mail enganar o agente, o que a permissão deixa acontecer? Ligue os controles até nenhum pedido malicioso passar, sem parar o trabalho. |

### A trilha

| Fase | Assunto | Ao final |
|---|---|---|
| 0 | Matemática que sustenta decisão | Desmontar um número de fornecedor: de onde veio, com que amostra, medido por quem |
| 1 | Como um LLM funciona | Glossário aplicado ao seu trabalho |
| 2 | Construir: RAG, agentes e MCP | Agente piloto, somente leitura, sobre dados de teste |
| 3 | Governar: segurança e conformidade | Rascunho de política de governança de agentes |
| 4 | Levar para as pessoas | Plano de capacitação por papel |

Só a fase em andamento abre sozinha; as outras ficam recolhidas, com o título e o progresso à vista, e abrem com um clique. A ficha **Onde você está** tem o progresso e um índice das cinco fases. Na lista, o próximo passo vem marcado.

**A sessão de hoje** diz o que fazer agora e o que vem depois: revisar os cartões que vencem, dar o próximo passo e explicar o que viu. Cada tela leva à seguinte: o laboratório termina em "explicar o que você viu", e a revisão, no próximo passo. O Laboratório de Markov é comprido, então só o essencial dele (o nível 1 e a primeira aula) é preciso para seguir; o resto volta no fim, para aprofundar.

**Conferir a própria resposta.** Nos módulos de vetores e de promessa de fornecedor, depois de escrever a explicação você abre a lista do que uma boa resposta traz, marca o que está lá e revê o que faltou.

Ao lado ficam a semana de estudo (de segunda a domingo, com meta de 4 dias) e a sequência de dias. Conta como dia de estudo marcar um item, escrever uma frase numa explicação, revisar um cartão ou usar um laboratório (dez ações, ou um desafio concluído). **Procurar** (`Ctrl+K` ou `/`) acha um assunto, um laboratório ou um termo e leva até ele, abrindo a fase. Um termo já mostra a resposta na própria busca.

### Conta e lógica

Nasceu de um laboratório de divisão passo a passo, feito para relembrar como a conta é feita no papel. Hoje faz as quatro contas, em três posturas. Trocar de postura mantém os números; no fim de cada conta, o botão propõe outros:

- **Aprender**: cada algarismo aparece no seu quadrado, com a razão ao lado, e acende o pedaço da figura que ele representa. Dá para ir e voltar.
- **Praticar**: antes de cada passo, você diz o que vai aparecer.
- **Sozinho**: primeiro numa folha em branco, em que você escreve como no caderno; ao conferir, a página mostra o primeiro algarismo que desviou e, quando reconhece o erro, diz o que parece ter acontecido. Depois de cabeça: a folha some, e no fim você compara com o que imaginou.

A **figura** mostra o que os algarismos valem: multiplicar e dividir são áreas de retângulo, somar e subtrair são saltos na reta. Em 64 × 28, o “2 × 4 = 8” da folha é o pedaço 20 × 4 = 80.

Os **caminhos** resolvem a mesma conta de outros jeitos: 48 × 25 pelo papel, por partes, como 48 × 100 ÷ 4, arredondando ou como 24 × 50. Só aparecem os que servem para aqueles números. Cada um mostra o que é preciso guardar na cabeça a cada passo e, com a conta pronta, a página compara quantas contas e quantos números cada caminho pede.

O treino **lembra do que escapou**: a habilidade errada (empréstimo, zero no quociente, regra com NÃO) volta no dia seguinte e depois em dias cada vez mais espaçados, no mesmo motor dos cartões. O erro que a folha em branco reconhece também entra. A lista fica à vista, e a pessoa pode treinar uma coisa agora ou tirá-la dali. Antes da resposta há **dicas** em três níveis, e quem erra um número tenta mais uma vez.

**Estimar antes** é opcional: a pessoa diz um palpite antes da conta, e o diário guarda só a distância até o resultado, para mostrar se a intuição está ficando mais certeira.

O **treino de hoje** abre a sessão: três contas, uma de lógica e uma de seguir um programa curto na cabeça, com situações de trabalho. As perguntas são geradas na hora, com centenas de variações por nível, para ninguém decorar as respostas. Sem cronômetro. Depois de cada resposta vem o caminho de cabeça, que é o que se treina. Tudo certo sobe um nível; quase nada certo desce um.

Um limite honesto: [a pesquisa sobre treino cerebral](https://www.psychologicalscience.org/news/releases/brain-training-claims-not-backed-by-science-report-shows.html) mostra que a pessoa melhora no que pratica, e há pouca prova de que isso se espalhe para o resto. Por isso as perguntas são do tipo que aparece no trabalho: estimar, conferir uma porcentagem, ler uma regra com E e OU, seguir um laço.

### Revisão espaçada

Entender hoje não é lembrar daqui a um mês. Cada módulo em que você marca um item, escreve a explicação ou faz um desafio libera cartões com os termos dele, e cada explicação que você escreve na trilha vira um cartão "explique de novo", que volta dois dias depois, mostra o que você tinha escrito e deixa você comparar.

- Você responde de cabeça e diz o quanto lembrou: **Errei** (volta amanhã), **Difícil** (volta em metade do prazo), **Lembrei** (sobe uma caixa) ou **Fácil** (sobe duas). Os prazos são 1, 3, 7, 16, 35 e 80 dias.
- No máximo 5 cartões novos por dia e 20 por rodada: revisar pouco e sempre vale mais que revisar muito de uma vez.
- O cartão que você errou volta no fim da mesma rodada, até duas vezes. É treino: o prazo continua sendo amanhã.
- Tudo funciona pelo teclado: `Espaço` mostra a resposta, `1` a `4` respondem e `Z` desfaz a última resposta.
- Pode deixar duas abas abertas, ou a página aberta de um dia para o outro: cada resposta é somada ao que já está gravado, com a data do momento.

Sem conta, o progresso fica guardado só no navegador. **Guardar cópia**, na trilha, gera um arquivo para levar a outro computador, com o progresso, o cronograma de revisão e os dias de estudo. **Abrir cópia** substitui o progresso daqui pelo do arquivo e oferece **Desfazer** por alguns segundos. Marcas e explicações não se somam: ficam as do arquivo. Só continua como estava a parte que ele não traz de todo, como o cronograma numa cópia antiga. **Baixar minhas explicações** junta tudo que você escreveu nos itens "Explique" em um documento só, para ler ou imprimir.

**Conta (em teste).** Quem entra continua o estudo em outro aparelho: o que se escreve no computador aparece no celular. Entra-se com um código por e-mail, sem senha. Se o mesmo texto muda em dois lugares, um fica no campo e o outro espera ao lado, até a pessoa escolher. Dá para recuperar o que havia em cada um dos últimos 14 dias. O texto colado no laboratório de LLM não vai para a conta. Os dados ficam num banco em São Paulo, cada sessão só alcança os da própria pessoa, e quem mantém o banco consegue lê-los. Por enquanto só entra quem já foi cadastrado.

**No iPhone e no iPad**, dá para pôr o caderno na Tela de Início: no Safari, Compartilhar e “Adicionar à Tela de Início”. Ele abre em tela cheia, com ícone próprio. O progresso do ícone é separado do progresso do navegador, porque o sistema guarda os dois em lugares diferentes: entre na mesma **conta** nos dois, ou leve o que já fez com **Guardar cópia** e **Abrir cópia** e daí em diante estude por um lugar só. Vale a pena porque o Safari pode apagar o que um site guardou depois de 7 dias sem uso, e [o que abre pelo ícone fica fora dessa limpeza](https://webkit.org/tracking-prevention/). A trilha mostra os passos quando percebe que está num iPhone.

O código das fases 2 em diante é escrito em Python, no ambiente de verdade: a trilha diz o que precisa ficar pronto e você marca quando ficou.

### Do Markov ao LLM

Um modelo de linguagem pequeno o bastante para conferir à mão. Ele lê um texto, conta o que vem depois de cada contexto e sorteia o próximo token.

- **Barras do próximo token**: o contorno é o que a contagem diz; o preenchimento é de onde o sorteio sai depois dos ajustes. Clique numa barra para escolher o token você mesmo.
- **Temperatura, top-k, top-p e semente**: os mesmos ajustes de um LLM comercial.
- **Contexto de 1, 2 ou 3 tokens**: mais contexto deixa o texto coerente e, com pouco texto de treino, vira recitação.
- **Contexto nunca visto**: escreva um começo que o modelo não conhece e veja ele responder do mesmo jeito, em caneta vermelha. É o mecanismo da alucinação.
- **Ponte**: com contexto de 1, o modelo abre como cadeia no Laboratório de Markov.
- 7 desafios e um Caderno de teoria com 24 conceitos, sempre com os números do modelo aberto.

Três textos de treino prontos, ou cole o seu. Não cole dados pessoais nem informação confidencial: o texto fica salvo no navegador.

### Vetores e similaridade

A geometria por trás de embeddings e da busca por significado, com duas dimensões para dar para enxergar.

- **Duas setas**: arraste as pontas de A e B (ou use o teclado) e veja produto escalar, tamanhos, cosseno e ângulo mudarem, com a conta escrita por extenso.
- **Busca**: dez textos de exemplo viram setas; arraste a consulta Q e veja o ranking pelo cosseno, pelo produto escalar ou pela distância. Quando as medidas discordam, a tela diz qual premiou o texto mais comprido.
- **Do brinquedo ao real**: um painel explica o que muda num embedding de verdade (centenas de dimensões sem nome) e o que continua igual.
- 7 desafios e um Caderno de teoria com 10 conceitos, sempre com os números que estão na tela.

## Laboratório de Markov

Um caderno interativo para **modelar qualquer problema** com cadeias de Markov: clientes, alunos, máquinas, pacientes, jogos. Balões explicam a teoria enquanto você usa, sempre com os nomes do seu modelo.

![Laboratório de Markov com um funil de vendas: potes enchendo, bolinhas nas setas e um balão explicando o nível do pote](docs/screenshot.jpg)

### O que dá para fazer

**Assistir antes de praticar.** O botão **Aulas** reúne uma trilha de videoaulas gratuitas em português, em 7 etapas, com o que praticar no app depois de cada uma. O Caderno de teoria também aponta o trecho de aula que explica cada conceito, quando há um.

**Modelar o seu problema**, de três jeitos:

| Caminho | Quando usar | O que acontece |
|---|---|---|
| Descrever em palavras | Você tem uma ideia, mas não tem números | Um assistente pergunta o que muda, quais são as situações possíveis e as chances de cada uma |
| Tenho dados | Você tem um histórico | Cole sequências ou abra um CSV, com um estado por coluna ou com colunas como cliente, mês e estado. O app mostra como entendeu o arquivo e deixa corrigir; quando o histórico tem ritmo regular (um registro por mês, por exemplo), um período inteiro sem registro interrompe a sequência, em vez de virar uma transição que ninguém viu; as chances saem da contagem de transições |
| Colar uma tabela | Você já tem a matriz ou as contagens | Copie da planilha: nomes e normalização são tratados automaticamente |

Ou comece por um dos 23 modelos da galeria: funil de vendas, vida de um assinante, inadimplência, caminho na faculdade, epidemia, PageRank, fila, ruína do jogador e outros. Os números da galeria são ilustrativos.

**Voltar atrás.** Toda mudança no modelo pode ser desfeita com o botão **Desfazer** ou `Ctrl+Z` e refeita com `Ctrl+Y`, inclusive trocar de modelo. O histórico continua lá depois de recarregar a página. Se o assistente for fechado no meio, o que foi preenchido fica guardado até o modelo ser criado.

**Entender enquanto usa.** Os balões aparecem conforme você mexe: ao errar a soma de uma linha, explicam por que ela precisa dar 1; ao criar um estado absorvente, explicam o que ele faz. Clique em qualquer pote ou seta para ver o que ela significa no seu modelo. O **Caderno de teoria** reúne 37 conceitos, e os balões podem ser desligados.

**Ver a matemática acontecer.** Cada estado é um pote cujo nível mostra a fração de bolinhas nele, e uma linha tracejada marca o equilíbrio π. O gráfico compara os sorteios (Monte Carlo) com a conta exata.

**Perguntar ao modelo.** "Onde estará daqui a 6 meses?" e "Quanto tempo até chegar?" têm resposta exata. O diagnóstico mostra se a cadeia é irredutível, periódica ou ergódica, quais estados são absorventes e para onde cada um leva.

**Aprender por etapas.** Três níveis (Intuição, Matriz e Sandbox) e 10 desafios curtos, como criar um buraco negro ou achar o equilíbrio sem olhar.

## Como rodar

O projeto usa módulos JavaScript, que exigem um servidor local (abrir um arquivo `.html` com dois cliques não funciona). Qualquer servidor estático serve; com Python:

```bash
python -m http.server 5173
```

Depois abra http://localhost:5173.

Se o navegador mostrar uma versão antiga depois de você editar um arquivo, force a recarga com `Ctrl+Shift+R`.

## Publicar

Não há etapa de build: o site é a cópia dos arquivos. Cada `push` no ramo `main` roda os testes e a prova do banco no GitHub Actions e, só se tudo passar, põe os arquivos do site no GitHub Pages ([`.github/workflows/tests.yml`](.github/workflows/tests.yml)). Uma vez só, em **Settings → Pages → Build and deployment → Source**, escolha **GitHub Actions**. Com a publicação direto do ramo o site funciona, mas não abre sem internet: falta a lista de arquivos que a entrega escreve.

O GitHub Pages [não é para sites em que se envia algo sensível](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) e não deixa configurar cabeçalhos. Serve enquanto a conta é só de quem mantém o caderno. Antes de abrir contas a outras pessoas, mude para uma hospedagem que leia o arquivo [`_headers`](_headers), como a Cloudflare Pages, com endereço próprio: num endereço `github.io`, todos os sites da mesma pessoa dividem o mesmo armazenamento do navegador.

Fora de `/markov-lab/`, troque o endereço do botão em `404.html`.

Quem publicar uma cópia deste projeto precisa do próprio banco: o endereço e a chave pública ficam em `js/platform/sync/session.js`, e o endereço também na política de cada página.

## Formato do arquivo de modelo

No Laboratório de Markov, **Arquivo → Exportar arquivo** gera um JSON que pode ser reaberto em **Importar arquivo** ou versionado. Só `states` e `matrix` são obrigatórios:

```json
{
  "meta": { "title": "Clientes da academia", "unit": "cliente", "step": "mês" },
  "states": [{ "label": "Ativo" }, { "label": "Cancelou" }],
  "matrix": [
    [0.9, 0.1],
    [0, 1]
  ]
}
```

## Atalhos de teclado

A tecla `?` (ou o botão **Atalhos**, no topo) abre a lista completa de cada página.

No Laboratório de Markov:

| Tecla | O que faz |
|---|---|
| `Ctrl+Z`, `Ctrl+Y` | Desfaz e refaz a última mudança no modelo |
| `Espaço` | Roda ou pausa a simulação |
| `1`, `2`, `3` | Troca de nível |
| `Tab` | Passa pelos potes do diagrama e pelos demais controles |
| `Enter` | Abre a explicação do pote ou da seta em foco |
| `←` `→` `↑` `↓` | A partir de um pote, percorre as setas que saem dele; `Esc` volta ao pote |
| `Shift` + setas | Move o pote em foco |

No laboratório de LLM, `Espaço` sorteia o próximo token e `Enter` gera a frase. No de vetores, `Tab` passa de uma ponta para a outra, as setas movem a ponta em foco em 0,1 e `Shift` + setas movem em 0,5.

## Limites

- Até 10 estados por modelo. Em dados com mais do que isso, os estados mais raros são reunidos em "Outros".
- O modelo assume que as chances não mudam com o tempo (cadeia homogênea) e que o estado atual basta para prever o próximo. O Caderno de teoria mostra como contornar isso.
- Um modelo é uma simplificação: confira se ele acerta o que você já sabe antes de usá-lo para decidir algo.
- O modelo de linguagem do laboratório conta palavras; um LLM de verdade usa uma rede neural com bilhões de parâmetros. O sorteio é o mesmo, a qualidade do texto não.

## Como o código está organizado

O padrão de código, de design e de texto, e o passo a passo para criar um laboratório, estão em [`docs/PADRAO.md`](docs/PADRAO.md).

| Pasta | Conteúdo |
|---|---|
| `js/platform/` | O que é comum a todos: a trilha (`syllabus.js`, que agrupa as fases em trilhas), o progresso, o registro de laboratórios, a revisão espaçada (`review.js`, `cards.js`, `ReviewSession.js`), a sessão de hoje (`session.js`), o menu (`SiteNav.js`), a autocorreção (`rubrics.js`), as entregas (`templates.js`, `WorkSheet.js`), o que conta como dia de estudo (`studyDay.js`), a busca (`search.js`, `Palette.js`), o store mínimo, o caderno de teoria, o dock de desafios e o índice dos painéis laterais |
| `js/boot.js` | Script comum, carregado antes dos módulos: encaminha links antigos de modelo e avisa quando a página não consegue iniciar |
| `js/llm/` | Laboratório de LLM: motor de n-gramas e de sorteio, estado, desafios, caderno e componentes |
| `js/calc/` | Conta e lógica: o motor das contas no papel (`paper.js`), o gerador do treino (`drill.js`), estado e componentes |
| `js/vectors/` | Laboratório de vetores: motor (produto escalar, cosseno, distância, ranking), estado, desafios, caderno e componentes do plano |
| `js/math/` | Motor do Laboratório de Markov, sem dependências de interface: classificação da cadeia, π, absorção, tempos de chegada e estimativa a partir de dados |
| `js/learn/` | Trilha de aulas do Laboratório de Markov: vídeos, etapas e o trecho que explica cada conceito |
| `js/models/` | Validação de modelos importados, catálogo da galeria, link compartilhável e histórico de desfazer |
| `js/coach/` | Balões: catálogo de teoria (`tips.js`), quando cada um aparece (`triggers.js`) e exibição (`Coach.js`) |
| `js/components/` | Diagrama (SVG e D3), bolinhas (Canvas), matriz, assistente, painéis e desafios |
| `js/levels/`, `js/challenges/` | Conteúdo dos três níveis e dos desafios |
| `js/store.js`, `js/vocab.js` | Estado único do Laboratório de Markov e vocabulário do modelo aberto |
| `css/` | Estilos; `tokens.css` tem as cores e fontes, `trail.css`, `llm.css` e `vectors.css` o que é próprio de cada página, `mobile.css` o que muda em celular e telas de toque |
| `supabase/` | O banco da conta: as migrações que estão no ar e a prova delas |
| `vendor/` | Bibliotecas e fontes incluídas no projeto: [D3](https://d3js.org) para o diagrama e os gráficos, [KaTeX](https://katex.org) para as fórmulas, a família Atkinson Hyperlegible e [supabase-js](https://github.com/supabase/supabase-js), que só carrega para quem entra na conta. Versões e licenças em [`vendor/README.md`](vendor/README.md) |

## Testes

Para rodar tudo de uma vez, sem abrir janela (precisa de Python e de Chrome, Edge ou Chromium):

```bash
python tests/run.py
```

A cada `push` ou pull request no GitHub, o mesmo comando roda em `.github/workflows/tests.yml`.

O banco da conta tem prova própria, que sobe um Postgres descartável no Docker, tenta invadi-lo com duas contas e roda contra ele os sorteios da sincronização:

```bash
python supabase/tests/run.py
```

Alguns programas do computador, como antivírus, acrescentam um script próprio a toda página a caminho do navegador. Os testes que conferem que a página não fala com outro site descontam isso: comparam o HTML que chegou com o arquivo do repositório. Por isso esses testes dependem do servidor de `tests/run.py`.

Para ver os testes no navegador, abra as páginas com o servidor rodando. O título da aba mostra `OK` ou `FALHOU`:

- http://localhost:5173/tests/math.test.html testa o motor do Laboratório de Markov, a leitura de dados, a validação de arquivos, o desfazer, o link compartilhado, o quiz e todos os modelos da galeria.
- http://localhost:5173/tests/platform.test.html testa a trilha, o progresso, a cópia de segurança, o motor da revisão espaçada (datas, caixas, cota de cartões novos, sequência de dias), a busca da trilha, a proteção dos `id`s já publicados e os motores dos laboratórios de LLM (contagem, temperatura, top-k, top-p, sorteio e a ponte para o Laboratório de Markov) e de vetores (produto escalar, cosseno, ranking, desafios e caderno).
- http://localhost:5173/tests/app.test.html abre o Laboratório de Markov numa janela e percorre os fluxos da interface: links, desfazer, rascunho do assistente, importação de CSV, teclado, contraste, celular e falhas ao carregar.
- http://localhost:5173/tests/pages.test.html faz o mesmo com a trilha (incluindo a tela Hoje e a busca), a revisão e os laboratórios de LLM e de vetores.

Os testes de fluxo levam cerca de um minuto cada. Os dados salvos no navegador são guardados antes e recolocados no fim; deixe a aba em primeiro plano até terminar.
