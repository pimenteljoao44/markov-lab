// Gerador das perguntas de "seguir o código": um programa curto é uma árvore de comandos. O texto que a pessoa lê e a
// execução que dá a resposta saem da mesma árvore, e a explicação é o rastro de verdade, valor por valor.
//
// Comandos: ['set', nome, conta] · ['repeat', n, corpo] · ['for', nome, de, até, corpo]
//           ['if', condição, corpo, senão?] · ['while', condição, corpo] · ['swap', nome, conta, nome, conta]
// Contas: número, nome ou [sinal, a, b]. Condições: ['mod', nome, k, resto] · [comparação, a, b]

const SIGN = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, div: (a, b) => Math.floor(a / b), mod: (a, b) => a % b };
const COMPARE = { '>': (a, b) => a > b, '<': (a, b) => a < b, '≥': (a, b) => a >= b };
/** Mais passos que isso não cabe na cabeça, e um laço infinito nunca pode sair daqui. */
const MAX_STEPS = 60;

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const between = (rand, a, b) => a + Math.floor(rand() * (b - a + 1));

const sayMath = (e) => (Array.isArray(e) ? (e[0] === 'div' ? `parte inteira de ${sayMath(e[1])} ÷ ${sayMath(e[2])}` : e[0] === 'mod' ? `resto de ${sayMath(e[1])} ÷ ${sayMath(e[2])}` : `${sayMath(e[1])} ${e[0]} ${sayMath(e[2])}`) : String(e));
const sayTest = (t) => (t[0] === 'mod' ? `o resto de ${t[1]} ÷ ${t[2]} é ${t[3]}` : `${sayMath(t[1])} ${t[0]} ${sayMath(t[2])}`);

/** O programa como texto, com recuo de quatro espaços. */
export function print(program, depth = 0) {
  const pad = '    '.repeat(depth);
  return program
    .flatMap((c) => {
      const body = (b) => print(b, depth + 1);
      if (c[0] === 'set') return [`${pad}${c[1]} = ${sayMath(c[2])}`];
      if (c[0] === 'swap') return [`${pad}${c[1]}, ${c[3]} = ${sayMath(c[2])}, ${sayMath(c[4])}`];
      if (c[0] === 'repeat') return [`${pad}repita ${c[1]} vezes:`, body(c[2])];
      if (c[0] === 'for') return [`${pad}para ${c[1]} de ${c[2]} até ${c[3]}:`, body(c[4])];
      if (c[0] === 'while') return [`${pad}enquanto ${sayTest(c[1])}:`, body(c[2])];
      return [`${pad}se ${sayTest(c[1])}:`, body(c[2]), ...(c[3] ? [`${pad}senão:`, body(c[3])] : [])];
    })
    .join('\n');
}

/** Executa e devolve { env, trail }: os valores finais e, para cada nome, todos os valores por que passou. */
export function execute(program) {
  const env = {};
  const trail = {};
  let steps = 0;
  const math = (e) => (Array.isArray(e) ? SIGN[e[0]](math(e[1]), math(e[2])) : typeof e === 'number' ? e : env[e]);
  const test = (t) => (t[0] === 'mod' ? env[t[1]] % t[2] === t[3] : COMPARE[t[0]](math(t[1]), math(t[2])));
  const put = (name, v) => {
    env[name] = v;
    (trail[name] ||= []).push(v);
  };
  const run = (body) => {
    for (const c of body) {
      if (++steps > MAX_STEPS) throw new Error('programa longo demais');
      if (c[0] === 'set') put(c[1], math(c[2]));
      else if (c[0] === 'swap') {
        const [a, b] = [math(c[2]), math(c[4])];
        put(c[1], a);
        put(c[3], b);
      } else if (c[0] === 'repeat') for (let i = 0; i < c[1]; i++) run(c[2]);
      else if (c[0] === 'for') {
        for (let i = c[2]; i <= c[3]; i++) {
          env[c[1]] = i;
          run(c[4]);
        }
      } else if (c[0] === 'while') while (test(c[1])) run(c[2]);
      else if (test(c[1])) run(c[2]);
      else if (c[3]) run(c[3]);
    }
  };
  run(program);
  return { env, trail };
}

// ── os programas de cada nível. `idea` diz o que o programa faz, quando ele faz algo com nome.

const LEVELS = {
  1: (r) => {
    const [a, b] = pick(r, [['x', 'y'], ['total', 'taxa'], ['a', 'b']]);
    const lines = [['set', a, between(r, 2, 12)], ['set', b, r() < 0.5 ? between(r, 2, 9) : ['+', a, between(r, 1, 9)]]];
    const move = () => pick(r, [['set', a, ['+', a, b]], ['set', b, ['×', b, between(r, 2, 4)]], ['set', a, ['×', a, 2]], ['set', b, ['+', b, a]], ['set', a, ['+', a, between(r, 3, 15)]]]);
    lines.push(move(), move());
    return { program: lines, ask: pick(r, [a, b]) };
  },
  2: (r) => {
    const [x, y] = [between(r, 1, 9), between(r, 1, 5)];
    const n = between(r, 2, 5);
    return pick(r, [
      () => ({ program: [['set', 'x', x], ['repeat', n, [['set', 'x', ['+', 'x', y]]]]], ask: 'x', idea: `Somar ${y} por ${n} vezes é somar ${y * n} de uma vez` }),
      () => ({ program: [['set', 'x', between(r, 1, 3)], ['repeat', Math.min(n, 4), [['set', 'x', ['×', 'x', 2]], ['set', 'x', ['+', 'x', y]]]]], ask: 'x' }),
      () => ({ program: [['set', 'x', x], ['set', 'y', y], ['repeat', n, [['set', 'x', ['+', 'x', 'y']], ['set', 'y', ['+', 'y', 1]]]]], ask: pick(r, ['x', 'y']) }),
      () => ({ program: [['set', 'x', x + 30], ['repeat', n, [['set', 'x', ['−', 'x', y]]]], ['set', 'x', ['×', 'x', 2]]], ask: 'x' }),
    ])();
  },
  3: (r) => {
    const a = between(r, 1, 4);
    const b = a + between(r, 3, 5);
    const start = between(r, 0, 9);
    const k = between(r, 2, 4);
    return pick(r, [
      () => ({ program: [['set', 'total', start], ['for', 'i', a, b, [['set', 'total', ['+', 'total', 'i']]]]], ask: 'total', idea: `É a soma de ${a} até ${b}${start ? `, mais os ${start} do começo` : ''}` }),
      () => ({ program: [['set', 'total', start], ['for', 'i', a, b - 1, [['set', 'total', ['+', 'total', ['×', 'i', k]]]]]], ask: 'total' }),
      () => ({ program: [['set', 'x', k], ['for', 'i', 1, 3, [['set', 'x', ['+', ['×', 'x', 2], 'i']]]]], ask: 'x' }),
      () => ({ program: [['set', 'total', start], ['set', 'passo', 0], ['for', 'i', a, b, [['set', 'passo', ['+', 'passo', 2]], ['set', 'total', ['+', 'total', 'passo']]]]], ask: pick(r, ['passo', 'total']) }),
    ])();
  },
  4: (r) => {
    const b = between(r, 6, 11);
    const k = between(r, 2, 3);
    const rest = between(r, 0, k - 1);
    const from = between(r, 1, 3);
    const add = between(r, 1, 6);
    return pick(r, [
      () => ({ program: [['set', 'total', 0], ['for', 'i', from, b, [['if', ['mod', 'i', k, rest], [['set', 'total', ['+', 'total', 'i']]]]]]], ask: 'total', idea: `Só entram os números que deixam resto ${rest} na divisão por ${k}` }),
      () => ({ program: [['set', 'conta', add], ['for', 'i', from, b, [['if', ['mod', 'i', k, rest], [['set', 'conta', ['+', 'conta', 1]]]]]]], ask: 'conta', idea: 'O programa conta quantas vezes a condição vale' }),
      () => ({ program: [['set', 'x', add * 3], ['for', 'i', 1, from + 4, [['if', ['>', 'x', 10], [['set', 'x', ['−', 'x', k + 1]]], [['set', 'x', ['+', 'x', add]]]]]]], ask: 'x' }),
    ])();
  },
  5: (r) => {
    const n = between(r, 100, 989);
    const g = between(r, 2, 9);
    const [p, q] = pick(r, [[2, 3], [3, 5], [3, 4], [5, 7], [4, 7], [2, 5], [5, 8]]);
    const d = between(r, 3, 9);
    const x = between(r, 20, 60);
    return pick(r, [
      () => ({ program: [['set', 'n', n], ['set', 's', 0], ['while', ['>', 'n', 0], [['set', 's', ['+', 's', ['mod', 'n', 10]]], ['set', 'n', ['div', 'n', 10]]]]], ask: 's', idea: 'O programa soma os algarismos: o resto por 10 pega o último, e a divisão o joga fora' }),
      () => ({ program: [['set', 'a', q * g], ['set', 'b', p * g], ['while', ['>', 'b', 0], [['swap', 'a', 'b', 'b', ['mod', 'a', 'b']]]]], ask: 'a', idea: `É o algoritmo de Euclides: acha o maior número que divide ${q * g} e ${p * g}` }),
      () => ({ program: [['set', 'x', x], ['set', 'vezes', 0], ['while', ['≥', 'x', d], [['set', 'x', ['−', 'x', d]], ['set', 'vezes', ['+', 'vezes', 1]]]]], ask: pick(r, ['x', 'vezes']), idea: `Tirar ${d} até não dar mais é dividir: em vezes fica o quociente e em x, o resto` }),
      () => ({ program: [['set', 'a', between(r, 1, 3)], ['set', 'b', between(r, 1, 4)], ['repeat', between(r, 3, 5), [['swap', 'a', 'b', 'b', ['+', 'a', 'b']]]]], ask: 'b', idea: 'Cada valor novo é a soma dos dois anteriores' }),
      () => ({ program: [['set', 'x', 2 ** between(r, 3, 6) * pick(r, [1, 3, 5])], ['set', 'vezes', 0], ['while', ['mod', 'x', 2, 0], [['set', 'x', ['div', 'x', 2]], ['set', 'vezes', ['+', 'vezes', 1]]]]], ask: pick(r, ['x', 'vezes']), idea: 'O programa divide por 2 enquanto o número é par' }),
    ])();
  },
};

/** "x começa em 3 e passa por 8, 16: termina em 32." */
function story(name, values) {
  const [first, ...rest] = values;
  if (!rest.length) return `${name} recebe ${first} e não muda mais.`;
  const middle = rest.slice(0, -1);
  return `${name} começa em ${first}${middle.length ? `, passa por ${middle.join(', ')}` : ''} e termina em ${rest.at(-1)}.`;
}

export function traceQuestion(level, rand) {
  const { program, ask, idea } = LEVELS[level](rand);
  const { env, trail } = execute(program);
  return { prompt: `${print(program)}\nQuanto vale ${ask} no fim?`, answer: env[ask], how: `${idea ? `${idea}. ` : ''}${story(ask, trail[ask])}` };
}
