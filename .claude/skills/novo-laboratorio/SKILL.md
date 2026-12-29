---
name: novo-laboratorio
description: Passo a passo para criar ou ampliar um laboratório do caderno (página interativa com motor, desafios e testes). Use quando o pedido for um laboratório novo, um jeito novo dentro de um laboratório, ou uma visualização 2D/3D.
---

# Novo laboratório

Leia `docs/PADRAO.md` inteiro antes. Ele é a fonte; aqui está só a ordem de trabalho que deu certo.

1. **Para que serve.** Escreva em uma frase o problema de trabalho e a de qual frente é: raciocínio ou profissão. Se não couber em nenhuma, não é um laboratório.
2. **Motor primeiro**, em função pura, com o sorteio e a data como argumento. Teste em `tests/platform.test.html` contra uma conta **independente** (outro algoritmo, `BigInt`, ou um programa que só lê o texto da tela, como `tests/hooks/solve.js`). O motor concordar consigo mesmo não prova nada.
3. **Leia uma amostra** do que o motor escreve. Número certo com frase ambígua ensina errado.
4. **Tela** reaproveitando `js/platform/` e `css/components.css`. O menu é igual em todas as páginas: acrescente o link em todas.
5. **2D ou 3D?** 3D só para forma (superfície, sólido) e sempre com um 2D ao lado para ler valores. Animação só quando a mudança é o conteúdo. Sempre há os valores em texto.
6. **Saída.** Nenhum fim sem próximo passo (`afterLab`, `nextToday`).
7. **Percorra** em 1366×633 e 375×812, do começo ao fim, como quem nunca viu.
8. **Prove os testes:** reintroduza o defeito numa cópia descartável e veja o teste acusar.
9. `python tests/run.py` antes do commit. Durante o trabalho, `tests/pages.test.html?only=trecho` roda só uma parte.
10. Chame o agente `revisor` no diff. Só então pergunte se publica.
