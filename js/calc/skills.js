// O que o treino lembra: as habilidades que escaparam voltam depois de alguns dias, no mesmo motor dos cartões de revisão.
// Só entra aqui o que a pessoa errou. Quem acerta de primeira não ganha uma lista de tarefas.
// Este arquivo é leve de propósito: a página Hoje também o lê.
import { schedule, freshState, isDue } from '../platform/review.js';

/** Os ids ficam gravados no navegador das pessoas: não mudam. `kind` diz em que lugar do treino a habilidade entra. */
export const SKILLS = [
  { id: 'vai-um', kind: 'conta', title: 'Somar com “vai um”' },
  { id: 'emprestado', kind: 'conta', title: 'Subtrair pedindo emprestado' },
  { id: 'tabuada', kind: 'conta', title: 'Tabuada' },
  { id: 'vezes', kind: 'conta', title: 'Multiplicar números maiores' },
  { id: 'dividir', kind: 'conta', title: 'Dividir em pedaços' },
  { id: 'zero-quociente', kind: 'conta', title: 'Zero no meio do quociente' },
  { id: 'porcentagem', kind: 'conta', title: 'Porcentagem' },
  { id: 'tempo', kind: 'conta', title: 'Horas em minutos' },
  { id: 'grandeza', kind: 'conta', title: 'Ordem de grandeza' },
  { id: 'e-ou', kind: 'logica', title: 'Regra com E e OU' },
  { id: 'nao', kind: 'logica', title: 'Regra com NÃO' },
  { id: 'falta-info', kind: 'logica', title: 'Decidir com informação faltando' },
  { id: 'negar', kind: 'logica', title: 'Negar uma regra' },
  { id: 'se-entao', kind: 'logica', title: 'Se… então' },
  { id: 'sequencia', kind: 'codigo', title: 'Seguir linha por linha' },
  { id: 'repetir', kind: 'codigo', title: 'Laço que repete' },
  { id: 'condicao', kind: 'codigo', title: 'Laço com condição' },
  { id: 'enquanto', kind: 'codigo', title: 'Laço “enquanto”' },
];
export const skillOf = (id) => SKILLS.find((s) => s.id === id);

/**
 * O que uma resposta muda na memória. Errou: volta amanhã, sempre. Acertou: só conta se estava na hora de voltar,
 * porque acertar cinco vezes no mesmo dia não é lembrar. Com dica, o prazo não cresce tanto.
 * Devolve o mesmo objeto quando nada muda.
 */
export function noteSkill(skills, id, { ok, hints = 0 }, today) {
  if (!skillOf(id)) return skills;
  const before = skills[id];
  if (!ok) return { ...skills, [id]: schedule(before ?? freshState(today), 'again', today) };
  if (!before || !isDue(before, today)) return skills;
  return { ...skills, [id]: schedule(before, hints ? 'hard' : 'good', today) };
}

/** As habilidades que voltam hoje: primeiro as mais atrasadas, depois as que mais escaparam. */
export const dueSkills = (skills, today) =>
  Object.entries(skills)
    .filter(([, state]) => isDue(state, today))
    .sort(([a, x], [b, y]) => x.due.localeCompare(y.due) || y.lapses - x.lapses || a.localeCompare(b))
    .map(([id]) => id);
