// Dicas em três níveis para as contas do treino: onde olhar, o que fazer e a conta pela metade. Nenhuma diz a resposta.
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.').replace('-', '−');
const places = (n) => String(n).split('').map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i)).filter(Boolean);

export function addHints(a, b) {
  const unit = b % 10;
  if (unit >= 7) return [`O ${fmt(b)} está perto de um número redondo.`, `Some ${fmt(b + 10 - unit)} e depois tire o que pôs a mais.`, `${fmt(a)} + ${fmt(b + 10 - unit)} = ${fmt(a + b + 10 - unit)}. Falta tirar ${10 - unit}.`];
  if (unit && b > 10) return [`Separe o ${fmt(b)} em ${fmt(b - unit)} e ${unit}.`, `Some primeiro ${fmt(b - unit)}, que não mexe nas unidades. Depois some ${unit}.`, `${fmt(a)} + ${fmt(b - unit)} = ${fmt(a + b - unit)}. Falta somar ${unit}.`];
  return [`O ${fmt(b)} é redondo: as unidades do ${fmt(a)} não mudam.`, 'Some só as dezenas e deixe as unidades como estão.', `${fmt(a - (a % 10))} + ${fmt(b)} = ${fmt(a - (a % 10) + b)}. Falta juntar ${a % 10}.`];
}

export function subHints(a, b) {
  const unit = b % 10;
  if (unit >= 7) return [`O ${fmt(b)} está perto de um número redondo.`, `Tire ${fmt(b + 10 - unit)} e depois devolva o que tirou a mais.`, `${fmt(a)} − ${fmt(b + 10 - unit)} = ${fmt(a - b - 10 + unit)}. Falta devolver ${10 - unit}.`];
  if (unit && b > 10) return [`Separe o ${fmt(b)} em ${fmt(b - unit)} e ${unit}.`, `Tire primeiro ${fmt(b - unit)}. Depois tire ${unit}.`, `${fmt(a)} − ${fmt(b - unit)} = ${fmt(a - b + unit)}. Falta tirar ${unit}.`];
  return [`O ${fmt(b)} é redondo: as unidades do ${fmt(a)} não mudam.`, 'Tire só as dezenas e deixe as unidades como estão.', `${fmt(a - (a % 10))} − ${fmt(b)} = ${fmt(a - (a % 10) - b)}. Falta juntar ${a % 10}.`];
}

export function mulHints(a, b) {
  const [big, small] = a >= b ? [a, b] : [b, a];
  if (big === 9) return ['Vezes 9 é quase vezes 10.', `Faça 10 × ${small} e tire um ${small}.`, `10 × ${small} = ${10 * small}. Falta tirar ${small}.`];
  if (big < 10) return ['Apoie no vizinho da tabuada que você sabe de cor.', `Faça ${big} × ${small - 1} e some mais um ${big}.`, `${big} × ${small - 1} = ${big * (small - 1)}. Falta somar ${big}.`];
  const parts = places(big);
  if (parts.length < 2) {
    const digit = Number(String(big)[0]);
    return [`O ${fmt(big)} é ${digit} seguido de ${String(big).length === 2 ? 'um zero' : 'zeros'}.`, `Faça ${digit} × ${fmt(small)} e devolva ${String(big).length === 2 ? 'o zero' : 'os zeros'}.`, `${digit} × ${fmt(small)} = ${fmt(digit * small)}. Falta devolver ${String(big).length === 2 ? 'o zero' : 'os zeros'}.`];
  }
  return [`Quebre o ${fmt(big)} em pedaços redondos.`, `São ${parts.map(fmt).join(' e ')}: multiplique cada um por ${fmt(small)} e some.`, `${parts.map((p) => `${fmt(p)} × ${fmt(small)} = ${fmt(p * small)}`).join('; ')}. Falta somar.`];
}

/** Só para divisão exata. */
export function divHints(a, b) {
  const q = a / b;
  const [first, ...more] = places(q);
  if (!more.length && q >= 10) {
    const tens = 10 ** (String(q).length - 1);
    const zero = tens === 10 ? 'o zero' : 'os zeros';
    return [`Deixe ${zero} do fim do ${fmt(a)} para depois.`, `Faça ${fmt(a / tens)} ÷ ${fmt(b)}.`, `${fmt(b)} × ${q / tens} = ${fmt(a / tens)}. Falta devolver ${zero}.`];
  }
  if (!more.length) return ['Pense na multiplicação ao contrário.', `${fmt(b)} vezes quanto dá ${fmt(a)}?`, q > 1 ? `${fmt(b)} × ${fmt(q - 1)} = ${fmt(b * (q - 1))}. Falta mais um ${fmt(b)}.` : 'Os dois números são iguais.'];
  return [`Quebre o ${fmt(a)} em pedaços que o ${fmt(b)} divide bem.`, `Comece pelo pedaço de ${fmt(first * b)}.`, `${fmt(first * b)} ÷ ${fmt(b)} = ${fmt(first)}. Falta dividir ${fmt(a - first * b)}.`];
}

/** Metade em duas partes: 460 é 400 e 60. */
function half(n) {
  const [first, ...more] = places(n);
  return more.length ? `Metade de ${fmt(first)} é ${fmt(first / 2)}. Falta a metade de ${fmt(n - first)}.` : `Pense em ${fmt(n)} repartido em dois.`;
}

export function percentHints(p, n) {
  const ten = `10% de ${fmt(n)} é ${fmt(n / 10)}.`;
  return {
    5: ['Comece por 10%, que é só dividir por 10.', '5% é a metade de 10%.', `${ten} Falta a metade disso.`],
    10: ['10% é uma de dez partes iguais.', 'Dividir por 10 é andar com a vírgula uma casa para a esquerda. Num número inteiro que termina em 0, basta tirar esse zero.', `Escreva ${fmt(n)} e tire o último zero.`],
    15: ['Comece por 10%, que é só dividir por 10.', '15% é 10% mais a metade de 10%.', `${ten} Falta somar a metade disso.`],
    20: ['Comece por 10%, que é só dividir por 10.', '20% é o dobro de 10%.', `${ten} Falta dobrar.`],
    25: ['25% é um quarto.', 'Um quarto é a metade da metade.', `A metade de ${fmt(n)} é ${fmt(n / 2)}. Falta a metade disso.`],
    30: ['Comece por 10%, que é só dividir por 10.', '30% é três vezes 10%.', `${ten} Falta fazer três vezes isso.`],
    50: ['50% é a metade.', 'Divida por 2, um pedaço de cada vez.', half(n)],
  }[p];
}
