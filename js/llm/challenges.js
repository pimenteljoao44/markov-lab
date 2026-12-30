// Desafios do laboratório: validadores puros sobre o estado.
// check(ctx) → { done, progress ∈ [0,1], live? }   ctx = { s, d }  (d = s.derived)
import { pct, num } from '../util.js';

export const context = (s) => ({ s, d: s.derived });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** A última frase de cada semente, entre as que passam no filtro. Só com a mesma janela: outra janela é outro modelo. */
function bySeed(s, keep) {
  const runs = s.runs.filter(keep);
  return [...new Map(runs.filter((r) => r.order === runs.at(-1).order).map((r) => [r.seed, r])).values()];
}
const cold = (r) => r.temperature === 0;
const hot = (r) => r.temperature >= 1.5;
/** Duas frases de sementes diferentes que saíram diferentes. */
function twoUnlike(s) {
  const runs = bySeed(s, hot);
  const last = runs.at(-1);
  const other = runs.find((r) => r.text !== last?.text);
  return other ? [other, last] : null;
}
/** Por que trocar a semente não vai adiantar. Vazio quando a semente é mesmo o que falta. */
const unknownStart = (d) => d.prompt.some((t) => !d.model.vocab.includes(t));
function stuck(s, d) {
  if (unknownStart(d)) return 'o começo tem uma palavra que o texto não conhece: volte para um começo conhecido';
  if (s.settings.temperature === 0) return 'com temperatura 0 não há sorteio: suba a temperatura para 1';
  if (s.settings.topK === 1 || s.settings.topP < 0.5) return 'os cortes quase não deixam escolha: solte o top-k e o top-p';
  return '';
}
const quote = (r) => `semente ${r.seed}: “${r.text.length > 90 ? `${r.text.slice(0, 90).trimEnd()}…` : r.text}”`;
/** A última frase com cada tamanho de janela, entre as compridas o bastante para medir cópia. */
const measured = (s, order) => s.runs.filter((r) => r.order === order && r.copied !== null).at(-1);
/** 100% de trechos copiados não quer dizer frase copiada: o modelo pode ter emendado pedaços de frases diferentes. */
const copyText = (copied) => `${pct(copied, 0)} dos trechos de 4 tokens existem no texto${copied === 1 ? ' (a frase inteira pode ser nova)' : ''}`;

export const LLM_CHALLENGES = [
  {
    id: 'janela',
    title: 'O modelo só olha para a janela',
    type: 'quiz',
    desc: 'Com contexto de 1 token, o que o modelo consulta para escolher o próximo token?',
    hints: ['Olhe a ficha “O que o modelo viu”: quantos tokens aparecem ali?', 'É a mesma regra do Laboratório de Markov: o próximo passo depende só de onde se está agora.'],
    quiz: () => ({
      options: [
        { label: 'A frase inteira escrita até agora', why: 'Ele não enxerga a frase inteira. Veja na ficha ao lado quais tokens ele realmente usou.' },
        { label: 'Só o último token', correct: true },
        { label: 'O texto de treino, relido a cada passo', why: 'O texto foi lido uma vez, para contar. Depois disso o modelo consulta só a tabela de contagens.' },
      ],
    }),
    success: 'Com janela de 1 token, o modelo é uma cadeia de Markov: cada token é um estado e o próximo depende só do atual.',
  },
  {
    id: 'deterministico',
    title: 'Mesma entrada, mesma saída',
    desc: 'Leve a temperatura a 0 e gere a frase duas vezes, trocando a semente entre uma e outra.',
    hints: ['A temperatura fica na barra abaixo do texto.', 'Clique em “Gerar frase”, depois em “Nova semente” e gere de novo: mudou alguma coisa?'],
    check: ({ s }) => {
      const zero = s.settings.temperature === 0;
      const n = bySeed(s, cold).length;
      return {
        done: zero && n >= 2,
        progress: (zero ? 0.4 : 0) + 0.3 * Math.min(2, n),
        live: !zero ? `temperatura em ${num(s.settings.temperature, 1)}` : n === 1 ? '1 de 2: agora troque a semente' : `${plural(n, 'semente', 'sementes')} de 2`,
      };
    },
    success: ({ s }) => {
      const [a, b] = bySeed(s, cold).slice(-2);
      return `${b ? `Sementes ${a.seed} e ${b.seed}, a mesma frase. ` : ''}Com temperatura 0 não há sorteio: vence sempre o mais provável, e a semente deixa de importar. É o ajuste para classificar, extrair e conferir.`;
    },
  },
  {
    id: 'surpresa',
    title: 'Aumente a surpresa',
    desc: 'Agora o contrário: temperatura em 1,5 ou mais e duas frases, cada uma com a sua semente.',
    hints: ['Suba a temperatura e veja as barras ficarem mais parecidas entre si.', 'Compare as frases com a do desafio anterior: qual você colocaria num relatório?'],
    check: ({ s, d }) => {
      const high = s.settings.temperature >= 1.5;
      const n = bySeed(s, hot).length;
      return {
        done: high && !!twoUnlike(s),
        progress: 0.4 * Math.min(1, s.settings.temperature / 1.5) + 0.3 * Math.min(2, n) * (n < 2 || twoUnlike(s) ? 1 : 0.5),
        heat: Math.min(1, s.settings.temperature / 1.5),
        live: !high ? `temperatura em ${num(s.settings.temperature, 1)}` : n === 0 ? 'gere uma frase' : n === 1 ? '1 de 2: agora troque a semente' : stuck(s, d) || (n > 3 ? 'deste começo sai sempre a mesma frase: apague parte dele' : 'as duas saíram iguais: troque a semente de novo'),
      };
    },
    success: ({ s }) => {
      const two = twoUnlike(s);
      return `${two ? `Mesmo começo, ${quote(two[0])}; ${quote(two[1])}. ` : ''}Temperatura alta dá chance ao improvável: mais variedade, mais frases que nunca existiram e mais erro. Serve para rascunho, não para registro.`;
    },
  },
  {
    id: 'nucleo',
    title: 'Corte a cauda',
    desc: 'Num ponto do texto com 4 ou mais opções, ajuste o top-p até sobrarem exatamente 2 tokens no sorteio.',
    hints: ['Apague o texto gerado: logo depois do começo costuma haver várias opções.', 'Abaixe o top-p devagar e conte as barras que continuam coloridas.'],
    check: ({ s, d }) => {
      const enough = d.dist.length >= 4;
      const cut = s.settings.topP < 1;
      return {
        done: enough && cut && d.kept === 2,
        progress: !enough ? 0 : d.kept === 2 && cut ? 1 : 1 / (1 + Math.abs(d.kept - 2)),
        live: enough ? `${plural(d.kept, 'token', 'tokens')} no sorteio, de ${d.dist.length}` : 'este ponto do texto tem menos de 4 opções',
      };
    },
    success: 'O top-p corta a cauda de opções improváveis, de onde vem parte dos absurdos, sem deixar o modelo determinístico.',
  },
  {
    id: 'inventa',
    title: 'Faça o modelo inventar',
    desc: 'Escreva um começo que termine numa palavra que o texto de treino não tem.',
    hints: ['Digite no campo “Comece com” uma palavra de outro assunto.', 'Repare que o modelo não avisa que não sabe: ele responde do mesmo jeito.'],
    check: ({ s, d }) => {
      const hasPrompt = d.prompt.length > 0;
      const unknown = hasPrompt && s.steps.length === 0 && d.seen.used === 0;
      return {
        done: unknown,
        progress: unknown ? 1 : hasPrompt ? 0.3 : 0,
        live: hasPrompt ? `o modelo reconheceu ${plural(d.seen.used, 'token', 'tokens')} do contexto` : 'digite um começo',
      };
    },
    success: 'Sem nunca ter visto o contexto, ele chuta pelo que é frequente e segue em frente com a mesma segurança. Num LLM grande o mecanismo é esse, só mais convincente. É por isso que se entrega o documento certo junto com a pergunta.',
  },
  {
    id: 'recita',
    title: 'Mais contexto, mais cópia',
    desc: 'Gere uma frase com contexto de 1 token e outra com 3. Compare a medida “cópia do texto”.',
    hints: ['O tamanho do contexto fica na barra abaixo do texto.', 'Com a janela maior, quantos caminhos diferentes ainda existem em cada ponto?'],
    check: ({ s, d }) => {
      const [narrow, wide] = [measured(s, 1), measured(s, 3)];
      const short = s.steps.length && d.copied === null;
      const manyShort = s.runs.length >= 4 && s.runs.slice(-4).every((r) => r.copied === null);
      const both = narrow && wide;
      return {
        done: !!both && wide.copied >= 0.8 && wide.copied > narrow.copied,
        progress: (narrow ? 0.45 : 0) + (wide ? 0.45 : 0),
        live: unknownStart(d)
          ? stuck(s, d)
          : short
            ? manyShort ? 'as frases deste texto são curtas demais para medir: use outro em “Trocar texto”' : 'esta frase é curta demais para medir: troque a semente'
          : both
            ? `com 1, ${pct(narrow.copied, 0)}; com 3, ${pct(wide.copied, 0)}: ${stuck(s, d) || `volte à janela de ${wide.copied < 0.8 ? 3 : 1} e troque a semente`}`
            : narrow
              ? `com 1, ${pct(narrow.copied, 0)}. Agora com contexto 3`
              : wide
                ? `com 3, ${pct(wide.copied, 0)}. Agora com contexto 1`
                : 'gere uma frase com contexto 1',
      };
    },
    success: ({ s }) => {
      const [narrow, wide] = [measured(s, 1), measured(s, 3)];
      const seen = narrow && wide ? `Com janela de 1, ${copyText(narrow.copied)}. Com janela de 3, ${pct(wide.copied, 0)}. ` : '';
      return `${seen}Janela maior deixa o texto coerente, mas com pouco texto de treino sobra, em muitos pontos, um caminho só: o modelo recita trechos. Para generalizar com contexto longo é preciso muito mais texto e uma rede no lugar da tabela.`;
    },
  },
  {
    id: 'ponte',
    title: 'Veja a cadeia',
    desc: 'Volte para contexto de 1 token e abra o modelo no Laboratório de Markov.',
    hints: ['O botão fica na ficha “A mesma coisa, como cadeia de Markov”.'],
    check: ({ s }) => ({
      done: s.flags.bridged,
      progress: s.flags.bridged ? 1 : s.settings.order === 1 ? 0.5 : 0,
      live: s.settings.order === 1 ? 'pronto para abrir' : `contexto de ${s.settings.order}: volte para 1`,
    }),
    success: 'Os potes do diagrama são os tokens mais frequentes, e as setas são as contagens. Tudo que você aprendeu sobre cadeias vale aqui.',
  },
];

export const byId = Object.fromEntries(LLM_CHALLENGES.map((c) => [c.id, c]));
