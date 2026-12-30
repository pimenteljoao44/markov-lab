# Bibliotecas incluídas no projeto

Tudo aqui é cópia sem alterações. Assim o app não depende de CDN: nenhuma página busca código em outro site.

| Pasta | O quê | Versão | Origem | Licença |
|---|---|---|---|---|
| `d3/` | D3, diagrama e gráficos | 7.9.0 | pacote `d3` do npm, `dist/d3.min.js` | ISC |
| `katex/` | KaTeX, fórmulas | 0.16.11 | pacote `katex` do npm, `dist/` (só fontes woff2) | MIT |
| `fonts/` | Alfa Slab One e família Atkinson Hyperlegible | 5.3.0 | pacotes `@fontsource/*` do npm, subconjuntos latin e latin-ext | SIL OFL 1.1 |
| `supabase/` | supabase-js, a entrada na conta; só carrega para quem entrou ou pediu para entrar | 2.121.0 | pacote `@supabase/supabase-js` do npm, `dist/umd/supabase.js` | MIT |

`d3/index.js` e `fonts/fonts.css` não vêm dos pacotes: o primeiro expõe o D3 como módulo JavaScript e o segundo reúne as declarações `@font-face`.

Para atualizar, troque os arquivos pelos da versão nova, atualize esta tabela e rode os testes.
