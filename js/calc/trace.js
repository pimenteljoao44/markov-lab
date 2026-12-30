// Gerador das perguntas de "seguir o código": um programa curto é uma árvore de comandos. O texto que a pessoa lê e a
// execução que dá a resposta saem da mesma árvore, e a explicação é o rastro de verdade, valor por valor.
//
// Comandos: ['set', nome, conta] · ['repeat', n, corpo] · ['for', nome, de, até, corpo]
//           ['if', condição, corpo, senão?] · ['while', condição, corpo]
// Uma linha faz uma coisa só: "a, b = b, a + b" enganaria quem lê de cima para baixo, que é o que se treina aqui.
// Contas: número, nome ou [sinal, a, b]. Condições: ['mod', nome, k, resto] · [comparação, a, b]

const SIGN = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, div: (a, b) => Math.floor(a / b), mod: (a, b) => a % b };
const COMPARE = { '>': (a, b) => a > b, '<': (a, b) => a < b, '≥': (a, b) => a >= b };
/** Mais passos que isso não cabe na cabeça, e um laço infinito nunca pode sair daqui. */
const MAX_STEPS = 60;

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const between = (rand, a, b) => a + Math.floor(rand() * (b - a + 1));

const sayMath = (e) => (Array.isArray(e) ? (e[0] === 'div' ? `${sayMath(e[1])} ÷ ${sayMath(e[2])} (sem o resto)` : e[0] === 'mod' ? `resto de ${sayMath(e[1])} ÷ ${sayMath(e[2])}` : `${sayMath(e[1])} ${e[0]} ${sayMath(e[2])}`) : String(e));
const sayTest = (t) => (t[0] === 'mod' ? `o resto de ${t[1]} ÷ ${t[2]} é ${t[3]}` : `${sayMath(t[1])} ${t[0]} ${sayMath(t[2])}`);

/** O programa como texto, com recuo de quatro espaços. */
export function print(program, depth = 0) {
  const pad = '    '.repeat(depth);
  return program
    .flatMap((c) => {
      const body = (b) => print(b, depth + 1);
      if (c[0] === 'set') return [`${pad}${c[1]} = ${sayMath(c[2])}`];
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
      else if (c[0] === 'repeat') for (let i = 0; i < c[1]; i++) run(c[2]);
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
      () => ({ program: [['set', 'x', x], ['repeat', n, [['set', 'x', ['+', 'x', y]]]]], ask: 'x', idea: `Somar ${y} por ${n} vezes é somar ${n} × ${y} = ${n * y} de uma vez` }),
      () => ({ program: [['set', 'x', between(r, 1, 3)], ['repeat', Math.min(n, 4), [['set', 'x', ['×', 'x', 2]], ['set', 'x', ['+', 'x', y]]]]], ask: 'x' }),
      () => ({ program: [['set', 'x', x], ['set', 'y', y], ['repeat', n, [['set', 'x', ['+', 'x', 'y']], ['set', 'y', ['+', 'y', 1]]]]], ask: pick(r, ['x', 'y']) }),
      () => ({ program: [['set', 'x', x + 30], ['repeat', n, [['set', 'x', ['−', 'x', y]]]], ['set', 'x', ['×', 'x', 2]]], ask: 'x', idea: `Tirar ${y} por ${n} vezes é tirar ${n} × ${y} = ${n * y} de uma vez. A última linha não se repete` }),
    ])();
  },
  3: (r) => {
    const a = between(r, 1, 4);
    const b = a + between(r, 3, 5);
    const count = b - a + 1;
    const start = between(r, 0, 9);
    const k = between(r, 2, 4);
    return pick(r, [
      () => ({ program: [['set', 'total', start], ['for', 'i', a, b, [['set', 'total', ['+', 'total', 'i']]]]], ask: 'total', idea: `De ${a} até ${b} são ${count} números, e a soma deles é (${a} + ${b}) × ${count} ÷ 2 = ${((a + b) * count) / 2}${start ? `. Falta juntar o ${start} do começo` : ''}` }),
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
    const pass = [];
    for (let i = from; i <= b; i++) if (i % k === rest) pass.push(i);
    const one = pass.length === 1;
    const which = one ? `A condição vale só para o ${pass[0]}` : `A condição vale para ${pass.slice(0, -1).join(', ')} e ${pass.at(-1)}`;
    return pick(r, [
      () => ({ program: [['set', 'total', 0], ['for', 'i', from, b, [['if', ['mod', 'i', k, rest], [['set', 'total', ['+', 'total', 'i']]]]]]], ask: 'total', idea: `${which}: ${one ? 'só ele entra' : 'só esses entram'} na soma` }),
      () => ({ program: [['set', 'achados', add], ['for', 'i', from, b, [['if', ['mod', 'i', k, rest], [['set', 'achados', ['+', 'achados', 1]]]]]]], ask: 'achados', idea: `${which}: ${one ? 'só ele' : 'cada um'} soma 1` }),
      () => ({ program: [['set', 'x', add * 3], ['for', 'i', 1, from + 4, [['if', ['>', 'x', 10], [['set', 'x', ['−', 'x', k + 1]]], [['set', 'x', ['+', 'x', add]]]]]]], ask: 'x', idea: `O i só conta as voltas: são ${from + 4}` }),
    ])();
  },
  5: (r) => {
    const n = between(r, 100, 989);
    const digits = String(n).split('');
    const g = between(r, 2, 9);
    const [p, q] = pick(r, [[2, 3], [3, 5], [3, 4], [5, 7], [4, 7], [2, 5], [5, 8]]); // sem divisor comum: o maior divisor é g
    const d = between(r, 3, 9);
    const times = between(r, 3, 8);
    const rest = between(r, 0, d - 1);
    const x = d * times + rest;
    return pick(r, [
      () => ({ program: [['set', 'n', n], ['set', 's', 0], ['while', ['>', 'n', 0], [['set', 's', ['+', 's', ['mod', 'n', 10]]], ['set', 'n', ['div', 'n', 10]]]]], ask: 's', idea: `O resto por 10 pega o último algarismo, e a divisão o joga fora. É a soma dos algarismos: ${digits.join(' + ')} = ${digits.reduce((s, c) => s + Number(c), 0)}` }),
      () => ({ program: [['set', 'a', q * g], ['set', 'b', p * g], ['while', ['>', 'b', 0], [['set', 'sobra', ['mod', 'a', 'b']], ['set', 'a', 'b'], ['set', 'b', 'sobra']]]], ask: 'a', idea: `É o algoritmo de Euclides: chega ao maior número que divide ${q * g} e ${p * g} sem sobra` }),
      () => ({ program: [['set', 'x', x], ['set', 'vezes', 0], ['while', ['≥', 'x', d], [['set', 'x', ['−', 'x', d]], ['set', 'vezes', ['+', 'vezes', 1]]]]], ask: pick(r, ['x', 'vezes']), idea: `Tirar ${d} até não dar mais é dividir: ${d} cabe ${times} vezes em ${x} e sobra ${rest}` }),
      () => ({ program: [['set', 'a', between(r, 1, 3)], ['set', 'b', between(r, 1, 4)], ['repeat', between(r, 3, 5), [['set', 'novo', ['+', 'a', 'b']], ['set', 'a', 'b'], ['set', 'b', 'novo']]]], ask: 'b', idea: 'Cada valor novo é a soma dos dois anteriores' }),
      () => ({ program: [['set', 'x', 2 ** between(r, 3, 6) * pick(r, [1, 3, 5])], ['set', 'vezes', 0], ['while', ['mod', 'x', 2, 0], [['set', 'x', ['div', 'x', 2]], ['set', 'vezes', ['+', 'vezes', 1]]]]], ask: pick(r, ['x', 'vezes']), idea: 'O programa divide por 2 enquanto o número é par' }),
    ])();
  },
};

/** Os valores por que cada variável passou, uma por linha, com a perguntada no fim: "x: 3 → 8 → 16." */
function story(trail, ask) {
  const names = [...Object.keys(trail).filter((n) => n !== ask), ask];
  return names.map((n) => `${n}: ${trail[n].join(' → ')}.`).join('\n');
}

/** A habilidade é a do comando mais difícil que o programa usa. */
function skillIn(program) {
  const has = (name, body = program) => body.some((c) => c[0] === name || c.some((x) => Array.isArray(x) && Array.isArray(x[0]) && has(name, x)));
  return has('while') ? 'enquanto' : has('if') ? 'condicao' : has('for') || has('repeat') ? 'repetir' : 'sequencia';
}

const WHAT = {
  sequencia: 'Cada linha usa o valor de agora, não o do começo.',
  repetir: 'As linhas com recuo se repetem; as sem recuo acontecem uma vez só.',
  condicao: 'A cada volta, confira a condição antes de mexer na variável.',
  enquanto: 'Antes de cada volta, confira se a condição ainda vale. Quando ela falhar, pare.',
};

/** Dicas: uma coluna por variável, a regra do comando e as primeiras linhas do rastro. */
function traceHints(program, trail, ask) {
  const skill = skillIn(program);
  const long = [ask, ...Object.keys(trail)].find((n) => trail[n].length > 2);
  let third;
  if (skill === 'sequencia') {
    const { env } = execute(program.slice(0, 2));
    third = `Depois das duas primeiras linhas, ${Object.entries(env).map(([n, v]) => `${n} vale ${v}`).join(' e ')}. Continue daí.`;
  } else third = long ? `Na coluna do ${long}: ${trail[long][0]} → ${trail[long][1]} → … Continue daí.` : `O ${ask} começa em ${trail[ask][0]}. Siga as linhas a partir daí.`;
  return ['Faça uma coluna para cada variável e anote toda mudança.', WHAT[skill], third];
}

/** Uma pergunta de uma habilidade só, para a que voltou: { level, ...pergunta }. */
export function traceSkill(id, level, rand) {
  const at = { sequencia: 1, repetir: level >= 3 ? 3 : 2, condicao: 4, enquanto: 5 }[id];
  let q = traceQuestion(at, rand);
  while (q.skill !== id) q = traceQuestion(at, rand);
  return { level: at, ...q };
}

export function traceQuestion(level, rand) {
  const { program, ask, idea } = LEVELS[level](rand);
  const { env, trail } = execute(program);
  return { prompt: `${print(program)}\nQuanto vale ${ask} no fim?`, answer: env[ask], how: `${idea ? `${idea}.\n` : ''}${story(trail, ask)}`, skill: skillIn(program), hints: traceHints(program, trail, ask) };
}
