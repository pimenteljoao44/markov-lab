// Gerador das perguntas de lógica do treino. Uma regra é uma árvore (E, OU, NÃO, fato); o texto, a resposta e a
// explicação saem todos dela. Com seis situações de trabalho e regras compostas na hora, a pergunta de hoje não é a
// de ontem: quem decora a frase não acerta, quem lê a regra acerta.

/**
 * Cada fato tem a frase afirmativa e a negativa. `thing` é do que se fala; `does`, o que acontece quando a regra vale.
 * `facts` são razões a favor; `against`, impedimentos: só eles entram negados, para a regra soar como as do trabalho.
 * O sujeito é sempre definido: "uma pessoa não confirmou" não nega "uma pessoa confirmou", porque outra pode ter confirmado.
 */
export const SCENARIOS = [
  { thing: 'o pedido', does: 'sai', ask: 'O pedido sai?', facts: [['o crédito está aprovado', 'o crédito não está aprovado'], ['há estoque', 'não há estoque'], ['o diretor autorizou', 'o diretor não autorizou'], ['o cadastro está completo', 'o cadastro não está completo']], against: [['o cliente está bloqueado', 'o cliente não está bloqueado'], ['há nota vencida', 'não há nota vencida']] },
  { thing: 'a versão', does: 'vai para produção', ask: 'A versão vai para produção?', facts: [['os testes passaram', 'os testes não passaram'], ['a revisão foi feita', 'a revisão não foi feita'], ['existe plano de volta', 'não existe plano de volta'], ['a janela está aberta', 'a janela não está aberta']], against: [['há erro grave aberto', 'não há erro grave aberto'], ['o sistema está congelado', 'o sistema não está congelado']] },
  { thing: 'o acesso', does: 'é liberado', ask: 'O acesso é liberado?', facts: [['a senha confere', 'a senha não confere'], ['o segundo fator foi confirmado', 'o segundo fator não foi confirmado'], ['o usuário está ativo', 'o usuário não está ativo'], ['a rede é conhecida', 'a rede não é conhecida']], against: [['a conta está suspensa', 'a conta não está suspensa'], ['a senha venceu', 'a senha não venceu']] },
  { thing: 'o alerta', does: 'dispara', ask: 'O alerta dispara?', facts: [['o disco está cheio', 'o disco não está cheio'], ['o serviço parou', 'o serviço não parou'], ['a fila está crescendo', 'a fila não está crescendo'], ['a falha se repetiu', 'a falha não se repetiu']], against: [['há manutenção marcada', 'não há manutenção marcada'], ['o servidor é de teste', 'o servidor não é de teste']] },
  { thing: 'a nota', does: 'é paga', ask: 'A nota é paga?', facts: [['o pedido de compra existe', 'o pedido de compra não existe'], ['a mercadoria chegou', 'a mercadoria não chegou'], ['o valor confere', 'o valor não confere'], ['o gestor aprovou', 'o gestor não aprovou']], against: [['há divergência aberta', 'não há divergência aberta'], ['a nota é repetida', 'a nota não é repetida']] },
  { thing: 'o agente', does: 'executa a ação', ask: 'O agente executa a ação?', facts: [['a ação pode ser desfeita', 'a ação não pode ser desfeita'], ['o valor está dentro do limite', 'o valor não está dentro do limite'], ['a fonte é confiável', 'a fonte não é confiável'], ['o responsável confirmou', 'o responsável não confirmou']], against: [['o pedido é suspeito', 'o pedido não é suspeito'], ['o modo de teste está ligado', 'o modo de teste não está ligado']] },
];

/** Para o "se… então": cada linha vai do que exige para o que é exigido, para a regra fazer sentido no trabalho. */
export const CHAINS = [
  [['o pedido foi faturado', 'o pedido não foi faturado'], ['o pedido foi aprovado', 'o pedido não foi aprovado'], ['o cadastro foi conferido', 'o cadastro não foi conferido']],
  [['a versão está em produção', 'a versão não está em produção'], ['os testes passaram', 'os testes não passaram'], ['o código foi revisado', 'o código não foi revisado']],
  [['a nota foi paga', 'a nota não foi paga'], ['o gestor aprovou', 'o gestor não aprovou'], ['a mercadoria chegou', 'a mercadoria não chegou']],
  [['o acesso foi liberado', 'o acesso não foi liberado'], ['a senha conferiu', 'a senha não conferiu'], ['o usuário está ativo', 'o usuário não está ativo']],
  [['o agente apagou o registro', 'o agente não apagou o registro'], ['o responsável confirmou', 'o responsável não confirmou'], ['a ação foi registrada', 'a ação não foi registrada']],
  [['o alerta disparou', 'o alerta não disparou'], ['o limite foi passado', 'o limite não foi passado'], ['a medição chegou', 'a medição não chegou']],
  [['o contrato foi assinado', 'o contrato não foi assinado'], ['o jurídico revisou', 'o jurídico não revisou'], ['a proposta foi aceita', 'a proposta não foi aceita']],
  [['o relatório foi enviado', 'o relatório não foi enviado'], ['o fechamento terminou', 'o fechamento não terminou'], ['os lançamentos foram conferidos', 'os lançamentos não foram conferidos']],
  [['o servidor foi trocado', 'o servidor não foi trocado'], ['a cópia foi testada', 'a cópia não foi testada'], ['a cópia terminou', 'a cópia não terminou']],
  [['o fornecedor foi contratado', 'o fornecedor não foi contratado'], ['o piloto deu certo', 'o piloto não deu certo'], ['os dados foram preparados', 'os dados não foram preparados']],
  [['a integração está ligada', 'a integração não está ligada'], ['a chave é válida', 'a chave não é válida'], ['o convênio está ativo', 'o convênio não está ativo']],
  [['o chamado foi encerrado', 'o chamado não foi encerrado'], ['o usuário confirmou', 'o usuário não confirmou'], ['a correção foi aplicada', 'a correção não foi aplicada']],
];

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const coin = (rand) => rand() < 0.5;
const cap = (s) => s[0].toUpperCase() + s.slice(1);
function shuffle(rand, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ── a árvore
const fact = (i) => ({ op: 'fact', i });
const not = (a) => ({ op: 'not', a });
const bin = (op, a, b) => ({ op, a, b });
const flip = (op) => (op === 'and' ? 'or' : 'and');
const WORD = { and: 'E', or: 'OU' };

/** Valor da regra. Um fato desconhecido vale null, e a regra só fica null quando ele realmente decide. */
export function evaluate(node, values) {
  if (node.op === 'fact') return values[node.i];
  if (node.op === 'not') {
    const v = evaluate(node.a, values);
    return v === null ? null : !v;
  }
  const [a, b] = [evaluate(node.a, values), evaluate(node.b, values)];
  const stop = node.op === 'or'; // no OU um verdadeiro já decide; no E, um falso
  if (a === stop || b === stop) return stop;
  return a === null || b === null ? null : !stop;
}

/** A regra por extenso. Dentro dela o NÃO vai em maiúsculas: é a palavra que mais se perde na leitura. */
export function say(node, facts, inner = false) {
  if (node.op === 'fact') return facts[node.i][0];
  if (node.op === 'not') return facts[node.a.i][1].replace(/\bnão\b/, 'NÃO');
  const text = `${say(node.a, facts, true)} ${WORD[node.op]} ${say(node.b, facts, true)}`;
  return inner ? `(${text})` : text;
}

/**
 * A regra inteira, com o "senão" à vista. Sem ele, "sai se X" não diria nada sobre X falso (é o que o nível 5 ensina),
 * e a mesma palavra teria dois sentidos no mesmo treino.
 */
const ruleText = (s, node) => `Regra: ${s.thing} ${s.does} se ${say(node, s.facts)}; senão, não.`;

const tf = (v) => (v ? 'verdadeiro' : 'falso');

/** O caminho: de dentro para fora, dizendo o que decide em cada nível. Parte que ainda não se sabe fica de fora. */
function explain(node, values, facts, end) {
  const lines = [];
  const visit = (n) => {
    const v = evaluate(n, values);
    if (n.op === 'fact' || v === null) return;
    if (n.op === 'not') {
      lines.push(`“${say(n, facts)}” é ${tf(v)}`);
      return;
    }
    visit(n.a);
    visit(n.b);
    // Um lado só já decide: dizer qual é o que ensina a ler a regra seguinte.
    const side = [n.a, n.b].find((x) => x.op === 'fact' && evaluate(x, values) === v);
    const which = side ? `, e “${say(side, facts)}” é ${tf(v)}` : '';
    const why = n.op === 'and' ? (v ? 'no E os dois lados precisam valer, e valem' : `no E basta um lado falso${which}`) : v ? `no OU basta um lado verdadeiro${which}` : 'no OU algum lado precisa valer, e nenhum vale';
    lines.push(n === node ? `${why}: ${end(v)}` : `“${say(n, facts)}” é ${tf(v)}: ${why}`);
  };
  visit(node);
  return `${cap(lines.join('. Depois, '))}.`;
}

const know = (values, facts, used) => used.filter((i) => values[i] !== null).map((i) => facts[i][values[i] ? 0 : 1]).join('; ');
const YES = ['Sim', 'Não'];

/** Escolhe a situação e quantos fatos dela entram, em ordem sorteada. */
function setup(rand, n) {
  const s = pick(rand, SCENARIOS);
  return { ...s, facts: [...s.facts, ...s.against], used: shuffle(rand, [0, 1, 2, 3]).slice(0, n) };
}

/** Troca um dos fatos por um impedimento, que entra na regra negado. */
function block(rand, s, chance) {
  if (rand() < chance) s.used[Math.floor(rand() * s.used.length)] = 4 + Math.floor(rand() * 2);
  return s.used.map((i) => (i > 3 ? not(fact(i)) : fact(i)));
}

const verdict = (s) => (v) => `${s.thing} ${v ? '' : 'não '}${s.does}`;

/** Dicas em três níveis: onde olhar, o que fazer e um pedaço do caminho. Nenhuma diz a resposta. */
function ruleHints(rule, values, facts) {
  const inner = [rule.a, rule.b].find((n) => n.op === 'and' || n.op === 'or');
  const truth = (n) => `“${say(n, facts)}” é ${tf(evaluate(n, values))}`;
  return [
    inner ? 'Comece pelo que está entre parênteses.' : `A palavra do meio é ${WORD[rule.op]}. O que ela exige dos dois lados?`,
    'No E, os dois lados precisam valer. No OU, basta um.',
    inner ? `${truth(inner)}. Agora junte com o resto da regra.` : `${truth(rule.a)} e ${truth(rule.b)}. Agora junte os dois.`,
  ];
}

function direct(rand, s, rule, skill = 'e-ou') {
  const values = s.facts.map(() => coin(rand));
  const v = evaluate(rule, values);
  return { prompt: `${ruleText(s, rule)}\nAgora: ${know(values, s.facts, s.used)}.\n${s.ask}`, options: YES, answer: v ? 0 : 1, how: explain(rule, values, s.facts, verdict(s)), skill, hints: ruleHints(rule, values, s.facts) };
}

/** Falta uma informação: dá para decidir assim mesmo? É o que um sistema faz quando para no meio de uma condição. */
function partial(rand) {
  const s = setup(rand, 3);
  const [a, b, c] = s.used.map(fact);
  const op = coin(rand) ? 'and' : 'or';
  const rule = coin(rand) ? bin(flip(op), bin(op, a, b), c) : bin(op, a, bin(flip(op), b, c));
  const values = s.facts.map(() => null);
  const hidden = pick(rand, s.used);
  for (const i of s.used) if (i !== hidden) values[i] = coin(rand);
  const v = evaluate(rule, values);
  const shown = s.facts[hidden][0];
  const how =
    v === null
      ? `Se “${shown}” for verdadeiro, ${verdict(s)(evaluate(rule, values.map((x, i) => (i === hidden ? true : x))))}; se for falso, ${verdict(s)(evaluate(rule, values.map((x, i) => (i === hidden ? false : x))))}. É essa informação que decide.`
      : `Tanto faz se “${shown}” é verdadeiro ou falso. ${explain(rule, values, s.facts, verdict(s))}`;
  return { prompt: `${ruleText(s, rule)}\nJá se sabe: ${know(values, s.facts, s.used)}.\nAinda não se sabe se ${shown}. Dá para decidir?`, options: [`Sim: ${verdict(s)(true)}`, `Sim: ${verdict(s)(false)}`, 'Ainda não'], answer: v === null ? 2 : v ? 0 : 1, how, skill: 'falta-info', hints: [
    'Experimente os dois casos: e se fosse verdadeiro? E se fosse falso?',
    'Se o resultado for o mesmo nos dois casos, já dá para decidir.',
    `Se “${shown}” for verdadeiro, ${verdict(s)(evaluate(rule, values.map((x, i) => (i === hidden ? true : x))))}. E se for falso?`,
  ] };
}

/** Negar uma regra composta: o E vira OU, o OU vira E, e cada parte é negada. */
function negation(rand) {
  const s = setup(rand, 2);
  const [a, b] = block(rand, s, 0.5);
  const op = coin(rand) ? 'and' : 'or';
  const neg = (n) => (n.op === 'not' ? n.a : not(n));
  const right = bin(flip(op), neg(a), neg(b));
  const wrong = [bin(op, neg(a), neg(b)), bin(flip(op), a, b)];
  const options = shuffle(rand, [right, ...wrong]);
  return { prompt: `${ruleText(s, bin(op, a, b))}\nQual frase diz o mesmo que “${s.thing} NÃO ${s.does}”?`, options: options.map((n) => cap(say(n, s.facts))), answer: options.indexOf(right), how: `Negar troca o ${WORD[op]} por ${WORD[flip(op)]} e nega cada parte. ${op === 'and' ? 'Basta uma das duas falhar, não precisam ser as duas.' : 'A regra só cai quando as duas falham.'}`, skill: 'negar', hints: [
    op === 'and' ? 'A regra pede as duas coisas. Quantas precisam falhar para ela cair?' : 'Para a regra, basta uma das duas. O que tem de acontecer para ela cair?',
    'Negar troca o E por OU, o OU por E, e nega cada parte.',
    `“${say(a, s.facts)}” vira “${say(neg(a), s.facts)}”. Faça o mesmo com a outra parte.`,
  ] };
}

const THREE = ['Sim', 'Não', 'Não dá para saber'];

/** Se… então: a regra anda para a frente e, ao contrário, só pela negação. As outras duas leituras são o erro clássico. */
function conditional(rand) {
  return { ...ifThen(rand), skill: 'se-entao' };
}
function ifThen(rand) {
  const chain = pick(rand, CHAINS);
  const say2 = (i, v) => chain[i][v ? 0 : 1];
  const only = coin(rand);
  // "p só se q" diz o mesmo que "se p, então q".
  const link = (p, q) => (only ? `${say2(p, true)} só se ${say2(q, true)}` : `se ${say2(p, true)}, então ${say2(q, true)}`);
  const same = only ? ' “Só se” quer dizer que a primeira parte exige a segunda.' : '';
  // A pergunta às vezes vem pela negativa: a resposta certa muda junto, e responder pelo jeito da frase não funciona.
  const straight = coin(rand);
  const ask = (i) => `É verdade que ${say2(i, straight)}?`;
  const sure = (v) => (v === straight ? 0 : 1);
  // A terceira dica diz onde o "agora" está em relação à seta. A negativa não está nem no começo nem na ponta: dizer que
  // está seria empurrar para o erro que este nível quer curar.
  const spot = (p, q, side, yes) => {
    if (side === 'p') return yes ? `“${say2(p, true)}” é o começo da seta: ande para a frente.` : `A seta sai de “${say2(p, true)}”, e agora é o contrário disso. Ela diz alguma coisa sobre esse caso?`;
    return yes ? `“${say2(q, true)}” é a ponta da seta. Dá para voltar por ela sem negar nada?` : `A seta chega em “${say2(q, true)}”, e isso não aconteceu. O que se conclui voltando e negando?`;
  };
  const hints = (p, q, side, yes) => [
    `Desenhe uma seta: de “${say2(p, true)}” para “${say2(q, true)}”.${only ? ' No “só se”, ela sai da primeira parte.' : ''}`,
    'Para a frente a seta sempre vale. Para trás, só se você negar as duas partes.',
    spot(p, q, side, yes),
  ];
  if (rand() < 0.3) {
    const rules = `Regras: ${link(0, 1)}; ${link(1, 2)}.`;
    return coin(rand)
      ? { prompt: `${rules}\nAgora: ${say2(2, false)}.\n${ask(0)}`, options: THREE, answer: sure(false), how: `Leio de trás para a frente, negando: ${say2(2, false)}, então ${say2(1, false)}, então ${say2(0, false)}.${same}`, hints: ['São duas setas, uma emendada na outra.', 'Para a frente as setas sempre valem. Para trás, só se você negar as duas partes.', `Comece por “${say2(2, false)}” e volte uma seta: o que isso diz sobre “${say2(1, true)}”?`] }
      : { prompt: `${rules}\nAgora: ${say2(0, true)}.\n${ask(2)}`, options: THREE, answer: sure(true), how: `Uma regra puxa a outra: ${say2(0, true)}, então ${say2(1, true)}, então ${say2(2, true)}.${same}`, hints: ['São duas setas, uma emendada na outra.', 'Para a frente as setas sempre valem. Para trás, só se você negar as duas partes.', `Comece por “${say2(0, true)}” e ande uma seta: “${say2(1, true)}”. E a próxima?`] };
  }
  const [p, q] = pick(rand, [[0, 1], [1, 2], [0, 2]]);
  const base = `Regra: ${link(p, q)}.\nAgora: `;
  return [
    { prompt: `${base}${say2(p, true)}.\n${ask(q)}`, options: THREE, answer: sure(true), how: `É a regra lida para a frente: ${say2(q, true)}.${same}`, hints: hints(p, q, 'p', true) },
    { prompt: `${base}${say2(q, false)}.\n${ask(p)}`, options: THREE, answer: sure(false), how: `Pela regra, sempre que ${say2(p, true)}, ${say2(q, true)}. Como ${say2(q, false)}, ${say2(p, false)}.${same}`, hints: hints(p, q, 'q', false) },
    { prompt: `${base}${say2(q, true)}.\n${ask(p)}`, options: THREE, answer: 2, how: `A regra não anda para trás. Esta situação também a respeita: ${say2(q, true)}; ${say2(p, false)}. Ler ao contrário é o erro mais comum.${same}`, hints: hints(p, q, 'q', true) },
    { prompt: `${base}${say2(p, false)}.\n${ask(q)}`, options: THREE, answer: 2, how: `A regra só fala dos casos em que ${say2(p, true)}. Fora deles, a outra parte pode valer ou não.${same}`, hints: hints(p, q, 'p', false) },
  ][Math.floor(rand() * 4)];
}

const LEVELS = {
  1: (r) => {
    const s = setup(r, 2);
    return direct(r, s, bin(coin(r) ? 'and' : 'or', ...s.used.map(fact)));
  },
  2: (r) => {
    const s = setup(r, 2);
    return direct(r, s, bin(coin(r) ? 'and' : 'or', ...block(r, s, 1)), 'nao');
  },
  3: (r) => {
    const s = setup(r, 3);
    const [a, b, c] = block(r, s, 0.5);
    const op = coin(r) ? 'and' : 'or';
    return direct(r, s, coin(r) ? bin(flip(op), bin(op, a, b), c) : bin(op, a, bin(flip(op), b, c)));
  },
  4: (r) => (coin(r) ? partial(r) : negation(r)),
  5: conditional,
};

export const logicQuestion = (level, rand) => LEVELS[level](rand);

/** Uma pergunta de uma habilidade só, para a que voltou: { level, ...pergunta }. */
export function logicSkill(id, level, rand) {
  const [at, make] = { 'e-ou': [level >= 3 ? 3 : 1, LEVELS[level >= 3 ? 3 : 1]], nao: [2, LEVELS[2]], 'falta-info': [4, partial], negar: [4, negation], 'se-entao': [5, conditional] }[id];
  return { level: at, ...make(rand) };
}
