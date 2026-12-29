// O que o laboratório "Conta e lógica" guarda: níveis, dias de treino, as metas que contam na trilha,
// as habilidades que escaparam e o diário de palpites.
import { isDay, sanitizeState } from '../platform/review.js';
import { SKILLS } from './skills.js';

export const CALC_KEY = 'raciocinio:v1';
/** Fica aqui, e não no treino, porque a página Hoje lê este arquivo e não precisa baixar os geradores. */
export const MAX_LEVEL = 5;

/** Metas do laboratório: as três posturas, do papel até a cabeça, dois caminhos para a mesma conta e o primeiro treino. */
export const GOALS = [
  { id: 'ver', title: 'Aprender: ver uma conta inteira, passo a passo' },
  { id: 'prever', title: 'Praticar: prever cada passo antes de ele aparecer' },
  { id: 'folha', title: 'Sozinho: escrever uma conta inteira na folha em branco' },
  { id: 'esconder', title: 'De cabeça: fazer uma conta com o papel escondido' },
  { id: 'caminhos', title: 'Caminhos: fazer a mesma conta de dois jeitos' },
  { id: 'treino', title: 'Treino: terminar as cinco perguntas de um dia' },
];
const MAX_DAYS = 120;
const MAX_GUESSES = 300;
/** Os primeiros palpites ficam para sempre: é com eles que os de agora são comparados. */
const KEEP_FIRST = 20;
const level = (v) => (Number.isInteger(v) && v >= 1 && v <= MAX_LEVEL ? v : 1);

/**
 * { completed, level: { conta, logica }, days: { dia: { right, total } }, skills: { id: estado }, guess, guesses }, sempre válido.
 * Salvamento de antes das habilidades e dos palpites abre igual: os campos novos nascem vazios.
 */
export function loadCalc(storage = localStorage) {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(CALC_KEY)) || {};
  } catch {
    /* salvamento corrompido: começa do nível 1 */
  }
  const days = {};
  if (saved.days && typeof saved.days === 'object') {
    for (const [day, r] of Object.entries(saved.days).sort().slice(-MAX_DAYS)) {
      if (isDay(day) && Number.isInteger(r?.right) && Number.isInteger(r?.total) && r.right >= 0 && r.right <= r.total && r.total <= 1000) days[day] = { right: r.right, total: r.total };
    }
  }
  const skills = {};
  for (const { id } of SKILLS) {
    const state = sanitizeState(saved.skills?.[id]);
    if (state) skills[id] = state;
  }
  const ids = GOALS.map((g) => g.id);
  return {
    completed: Array.isArray(saved.completed) ? ids.filter((id) => saved.completed.includes(id)) : [],
    level: { conta: level(saved.level?.conta), logica: level(saved.level?.logica) },
    days,
    skills,
    guess: saved.guess === true,
    // Só a distância de cada palpite: 0,16 é 16% longe do resultado.
    guesses: (Array.isArray(saved.guesses) ? saved.guesses : []).filter((x) => typeof x === 'number' && x >= 0 && x < 1e9).filter((_, i, all) => i < KEEP_FIRST || i >= all.length - (MAX_GUESSES - KEEP_FIRST)),
  };
}

/** Muda por cima do que está salvo agora: outra aba pode ter treinado também. */
export function updateCalc(change, storage = localStorage) {
  const calc = loadCalc(storage);
  change(calc);
  try {
    storage.setItem(CALC_KEY, JSON.stringify(calc));
    return true;
  } catch {
    return false;
  }
}

export const warmedUp = (day, storage = localStorage) => Boolean(loadCalc(storage).days[day]);
