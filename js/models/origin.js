// De onde o modelo aberto partiu. Um desafio pede para a pessoa construir algo; sem saber o que já veio pronto, abrir um
// modelo da galeria resolveria o desafio sozinho. A origem viaja dentro da cadeia: desfazer e trocar de nível a levam junto.

export const numbersOf = (matrix) => matrix.map((r) => r.map((v) => +(+v).toFixed(6)).join(' ')).join('|');

/** `d`: a análise da cadeia, que quem chama já tem. `own`: a pessoa montou ou trouxe o modelo, em vez de abrir um pronto. */
export function originOf(chain, d, own = false) {
  return {
    own,
    names: chain.states.map((s) => s.label),
    numbers: numbersOf(chain.matrix),
    islands: d.classes.filter((c) => c.closed).length,
    slowest: d.absorption ? Math.max(...d.absorption.expectedSteps) : 0,
  };
}

/** A origem salva passa pela mesma desconfiança do resto. Null quando não serve: o store refaz a partir do modelo. */
export function sanitizeOrigin(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.names) || typeof o.numbers !== 'string') return null;
  if (!Number.isFinite(o.islands) || !Number.isFinite(o.slowest)) return null;
  return { own: o.own === true, names: o.names.slice(0, 10).map((x) => String(x).slice(0, 24)), numbers: o.numbers.slice(0, 2000), islands: o.islands, slowest: o.slowest };
}

/** Quanto do modelo já é da pessoa: nomes trocados (o nome que o programa dá não conta) e chances mudadas. */
export function ownWork(chain) {
  const o = chain.origin;
  return {
    own: o.own,
    names: chain.states.filter((s) => !o.names.includes(s.label) && !/^Estado \d+$/.test(s.label)).length,
    numbers: numbersOf(chain.matrix) !== o.numbers,
  };
}
