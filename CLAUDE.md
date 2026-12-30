# Para o assistente de IA que for mexer neste projeto

Este repositório é um caderno de estudo de IA: uma trilha em cinco fases e laboratórios interativos. Antes de escrever código, leia `docs/PADRAO.md`. Ele é a fonte do padrão de código, de design e de texto; este arquivo só resume o que não pode ser esquecido.

## O que nunca fazer

- Adicionar etapa de build, gerenciador de pacotes, framework ou dependência por CDN.
- Fazer a página pedir qualquer coisa a outro site, a não ser o banco da conta, e só depois de a pessoa entrar ou pedir para entrar.
- Colocar nome de empresa, pessoa, cliente ou dado interno em código, texto, teste ou exemplo. O site é público.
- Mudar o `id` de um item da trilha, de um desafio, de um conceito ou de um cartão de revisão já publicado.
- Mover os arquivos do Laboratório de Markov de lugar sem que isso tenha sido pedido.
- Dizer que algo funciona sem ter rodado `python tests/run.py`.

## O que sempre fazer

- Seguir a forma do módulo: problema de trabalho, mínimo para assistir, laboratório ou prática, explicação por escrito.
- Motor em função pura com teste; interface só depois de o motor estar conferido.
- Comentário em português explicando o porquê.
- Validar o que entra (arquivo, link, colagem, `localStorage`) e escapar o que vai para a tela.
- Reaproveitar `js/platform/` e as classes de `css/components.css` antes de criar algo novo.
- Incluir teste de fluxo para cada comportamento novo.
- Pensar na jornada antes da peça: toda tela diz onde a pessoa está, o que faz agora e o que vem depois. Nenhum fim sem saída.
- Antes de entregar, analisar criticamente: percorrer as telas no notebook e no celular, tentar quebrar e contar o que falhou.

## Comandos

```bash
python -m http.server 5173     # abrir em http://localhost:5173
python tests/run.py            # roda as cinco páginas de teste num navegador sem janela
python supabase/tests/run.py   # prova o banco da conta num Postgres descartável; rode ao mexer em supabase/ ou em js/platform/sync/
python tests/offline.py        # prova o caderno sem internet; rode ao mexer em sw.js ou em .github/entrega.py
```

## Próximos laboratórios

Todos os que a trilha prometia já abrem. Um laboratório novo se registra em `js/platform/labs.js` sem `href` enquanto está planejado: ele aparece na trilha como "em construção" e não conta no progresso.
