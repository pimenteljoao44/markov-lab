// Resolve as perguntas do treino lendo só o texto que a pessoa lê. É de propósito outro programa: não usa nada de
// js/calc, para o teste comparar duas contas independentes em vez de o gerador concordar consigo mesmo.

const clean = (s) => s.trim().replace(/[.?]$/, '').toLowerCase();
/** Tira o "não" da frase e diz se ele estava lá: "não há estoque" e "há estoque" são o mesmo fato. */
const parts = (sentence) => {
  const s = clean(sentence);
  const bare = s.replace(/(^|\s)não /, '$1');
  return { key: bare, value: bare === s };
};

/** Lê "a E (b OU c)" e devolve uma função dos fatos. Parênteses, E e OU: nunca há dois sinais no mesmo nível. */
function parseRule(text) {
  let i = 0;
  const tokens = text.match(/\(|\)| E | OU |[^()]+?(?= E | OU |\)|$)/g).map((t) => t.trim()).filter(Boolean);
  const atom = () => {
    if (tokens[i] === '(') {
      i++;
      const inside = expr();
      i++;
      return inside;
    }
    const { key, value } = parts(tokens[i++]);
    return Object.assign((facts) => facts[key] === value, { keys: [key] });
  };
  const expr = () => {
    let left = atom();
    while (tokens[i] === 'E' || tokens[i] === 'OU') {
      const and = tokens[i++] === 'E';
      const [a, b] = [left, atom()];
      left = Object.assign((facts) => (and ? a(facts) && b(facts) : a(facts) || b(facts)), { keys: [...a.keys, ...b.keys] });
    }
    return left;
  };
  return expr();
}

const facts = (text) => Object.fromEntries(text.split('; ').map((s) => parts(s)).map(({ key, value }) => [key, value]));
const worlds = (keys) => Array.from({ length: 2 ** keys.length }, (_, n) => Object.fromEntries(keys.map((k, i) => [k, Boolean((n >> i) & 1)])));

/** Índice da opção certa de uma pergunta de lógica. */
export function solveLogic(prompt, options) {
  const line = (start) => prompt.split('\n').find((l) => l.startsWith(start))?.slice(start.length).trim().replace(/\.$/, '');
  const truth = prompt.match(/É verdade que (.+)\?$/);
  if (truth) {
    const rules = (line('Regras:') ?? line('Regra:')).split('; ').map((r) => (r.includes(' só se ') ? r.split(' só se ') : r.match(/^se (.+), então (.+)$/).slice(1)).map(parts));
    const now = parts(line('Agora:'));
    const goal = parts(truth[1]);
    const keys = [...new Set([...rules.flat(), now, goal].map((p) => p.key))];
    const possible = worlds(keys).filter((w) => w[now.key] === now.value && rules.every(([p, q]) => w[p.key] !== p.value || w[q.key] === q.value));
    const seen = new Set(possible.map((w) => w[goal.key] === goal.value));
    return seen.size === 2 ? 2 : seen.has(true) ? 0 : 1;
  }
  const rule = parseRule(line('Regra:').match(/^.+? se (.+); senão, não$/)[1]);
  if (/^Qual frase diz o mesmo que “.+ NÃO .+”\?$/m.test(prompt)) {
    const all = worlds([...new Set(rule.keys)]);
    const right = options.map((o) => parseRule(o[0].toLowerCase() + o.slice(1))).map((o) => all.every((w) => o(w) !== rule(w)));
    return right.filter(Boolean).length === 1 ? right.indexOf(true) : -1;
  }
  const hidden = prompt.match(/Ainda não se sabe se (.+)\. Dá para decidir/);
  if (hidden) {
    const { key } = parts(hidden[1]);
    const known = facts(line('Já se sabe:'));
    const [yes, no] = [rule({ ...known, [key]: true }), rule({ ...known, [key]: false })];
    return yes !== no ? 2 : yes ? 0 : 1;
  }
  return rule(facts(line('Agora:'))) ? 0 : 1;
}

/** Executa, linha por linha, o programa escrito na pergunta e devolve o valor pedido. */
export function solveTrace(prompt) {
  const lines = prompt.split('\n');
  const asked = lines.pop().match(/Quanto vale (\S+) no fim/)[1];
  const env = {};
  const value = (t) => {
    t = t.trim();
    let m;
    if ((m = t.match(/^(.+) \+ (.+)$/))) return value(m[1]) + value(m[2]);
    if ((m = t.match(/^(.+) − (.+)$/))) return value(m[1]) - value(m[2]);
    if ((m = t.match(/^(.+) ÷ (.+) \(sem o resto\)$/))) return Math.floor(value(m[1]) / value(m[2]));
    if ((m = t.match(/^resto de (.+) ÷ (.+)$/))) return value(m[1]) % value(m[2]);
    if ((m = t.match(/^(.+) × (.+)$/))) return value(m[1]) * value(m[2]);
    return /^\d+$/.test(t) ? Number(t) : env[t];
  };
  const test = (t) => {
    let m;
    if ((m = t.match(/^o resto de (\S+) ÷ (\d+) é (\d+)$/))) return env[m[1]] % m[2] === Number(m[3]);
    m = t.match(/^(.+) ([><≥]) (.+)$/);
    const [a, b] = [value(m[1]), value(m[3])];
    return m[2] === '>' ? a > b : m[2] === '<' ? a < b : a >= b;
  };
  const depth = (l) => l.match(/^ */)[0].length / 4;
  const run = (from, to) => {
    for (let i = from; i < to; ) {
      const d = depth(lines[i]);
      const text = lines[i].trim();
      let end = i + 1;
      while (end < to && depth(lines[end]) > d) end++;
      let m;
      if ((m = text.match(/^repita (\d+) vezes:$/))) for (let k = 0; k < m[1]; k++) run(i + 1, end);
      else if ((m = text.match(/^para (\S+) de (\d+) até (\d+):$/))) {
        for (let k = Number(m[2]); k <= m[3]; k++) {
          env[m[1]] = k;
          run(i + 1, end);
        }
      } else if ((m = text.match(/^enquanto (.+):$/))) while (test(m[1])) run(i + 1, end);
      else if ((m = text.match(/^se (.+):$/))) {
        const ok = test(m[1]);
        if (ok) run(i + 1, end);
        if (lines[end]?.trim() === 'senão:' && depth(lines[end]) === d) {
          const start = end + 1;
          end = start;
          while (end < to && depth(lines[end]) > d) end++;
          if (!ok) run(start, end);
        }
      } else {
        const [name, sum] = text.split(' = ');
        env[name] = value(sum);
      }
      i = end;
    }
  };
  run(0, lines.length);
  return env[asked];
}

/** Valor de uma conta escrita por extenso, com parênteses e precedência: "(3 + 7) × 5 ÷ 2". */
export function solveExpr(text) {
  const t = text.match(/\d+|[()+−×÷]/g);
  let i = 0;
  const atom = () => {
    if (t[i++] !== '(') return Number(t[i - 1]);
    const v = sum();
    i++;
    return v;
  };
  const chain = (next, ops) => () => {
    let v = next();
    while (ops[t[i]]) v = ops[t[i++]](v, next());
    return v;
  };
  const product = chain(atom, { '×': (a, b) => a * b, '÷': (a, b) => a / b });
  const sum = chain(product, { '+': (a, b) => a + b, '−': (a, b) => a - b });
  return sum();
}

/** Conta simples escrita na pergunta ("47 + 38"). Só para os níveis que mostram a conta inteira. */
export function solveSum(prompt) {
  const [a, sign, b] = prompt.replace(/\./g, '').split(' ');
  return { '+': +a + +b, '−': a - b, '×': a * b, '÷': a / b }[sign];
}
