// A conta de um agente que faz uma tarefa em passos, com gente conferindo no caminho. Tudo aqui é chance exata, sem
// sorteio: os testes conferem com uma simulação pedido a pedido, que não conhece estas fórmulas.
//
// O que a conta supõe, e a tela diz: um erro não puxa o outro, refazer é uma tentativa nova, e quem confere percebe na
// mesma proporção o dia todo. Um passo errado estraga o pedido.

/** A tarefa: 20 passos, e o caminhão sai uma vez só, assim que o passo 12 (ou a conferência depois dele) termina. */
export const STEPS = 20;
export const GATE = 12;
/** Acertos por passo do agente de hoje e do que o fornecedor oferece. */
export const HIT = 0.95;
export const BETTER = 0.99;
/** Quando há erro no que foi feito, em quantas vezes quem confere percebe. */
export const NOTICE = 0.9;
/** E quando a pessoa cansa e aprova quase sem ler. */
export const TIRED = 0.3;

/**
 * checks: depois de que passos alguém confere. Cada conferência olha o que foi feito desde a anterior; se percebe erro,
 * essa parte é refeita e conferida de novo, até passar.
 *
 *   right  pedidos que terminam certos no sistema
 *   out    caminhões que saem com algum erro dos passos até o portão
 *   late   pedidos certos no sistema cujo caminhão tinha saído errado: corrigiu-se a tela, não a carga
 *   read   quantos passos quem confere lê, por pedido, contando o que volta
 *   first  por passo, a parte dos pedidos ainda sem erro na primeira vez que o passo termina
 *   after  por conferência, a parte sem erro depois dela: { passo: chance }
 */
export function runPlan(checks, { hit = HIT, notice = NOTICE, steps = STEPS, gate = GATE } = {}) {
  const marks = [...new Set(checks)].sort((a, b) => a - b);
  const first = [];
  const after = {};
  let right = 1;
  let read = 0;
  let out = null;
  let late = 0;
  let from = 0;
  for (const mark of [...marks, steps + 1]) {
    const seen = mark <= steps;
    const end = Math.min(mark, steps);
    for (let s = from + 1; s <= end; s++) first[s - 1] = right * hit ** (s - from);
    if (!seen) {
      if (out === null) out = 1 - right * hit ** (gate - from);
      const tail = hit ** (steps - from); // daqui ao fim ninguém confere: todo erro fica
      right *= tail;
      late *= tail;
      break;
    }
    const clean = hit ** (mark - from);
    const rounds = 1 / (1 - (1 - clean) * notice); // quantas vezes, em média, esta parte é feita
    const pass = clean * rounds; // chance de, no fim, esta parte ficar certa
    if (out === null && gate < mark) {
      // O caminhão sai na primeira passagem pelo portão. Se havia erro até ali e ele foi percebido, só o sistema se corrige.
      const bad = 1 - hit ** (gate - from);
      out = 1 - right * (1 - bad);
      late = right * bad * notice * pass;
    } else late *= pass;
    right *= pass;
    if (out === null && gate === mark) out = 1 - right;
    read += (mark - from) * rounds;
    after[mark] = right;
    from = mark;
  }
  return { right, out, late, read, first, after };
}

/** "De cada 100", do jeito que a tela mostra. As metas usam este número: o que a pessoa lê é o que vale. */
export const of100 = (p) => Math.round(100 * p);

/** Até quantos caminhões errados e a partir de quantos certos no sistema o plano resolve os dois lados. */
export const MAX_OUT = 8;
export const MIN_RIGHT = 86;
export function solves(plan) {
  const { right, out } = runPlan(plan);
  return of100(out) <= MAX_OUT && of100(right) >= MIN_RIGHT;
}

/** A conferência mais perto vai para depois do passo tocado. No empate vai a de antes. Tocar onde já há uma não muda nada. */
export function moveCheck(plan, step) {
  if (plan.includes(step)) return plan;
  const near = plan.reduce((best, c) => (Math.abs(c - step) < Math.abs(best - step) ? c : best));
  return plan.map((c) => (c === near ? step : c)).sort((a, b) => a - b);
}

/** De cada 100 tarefas, quantas saem inteiras certas, com `hits` acertos em cada 100 em cada passo. */
export const wholeTask = (steps, hits) => 100 * (hits / 100) ** steps;
