// Busca na trilha: itens, módulos, fases e termos de revisão. Função pura sobre um índice montado uma vez.
// Ignora acento e caixa ("ate" acha "até"), exige que todas as palavras digitadas apareçam e põe o título na frente do texto.

const fold = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = (s) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Quem procura "gradientes" ou "alucinações" quer o mesmo que "gradiente" e "alucinação".
 * Só tira o plural mais comum do português; não tenta ser um dicionário.
 */
function singulars(w) {
  if (w.length < 5 || !w.endsWith('s')) return [];
  const out = [w.slice(0, -1)];
  if (w.endsWith('oes')) out.push(`${w.slice(0, -3)}ao`);
  else if (w.endsWith('ais')) out.push(`${w.slice(0, -2)}l`);
  else if (w.endsWith('eis')) out.push(`${w.slice(0, -2)}l`);
  else if (w.endsWith('es')) out.push(w.slice(0, -2));
  return out;
}

export const KIND_LABEL = { fase: 'Fase', modulo: 'Módulo', termo: 'Termo', experiencia: 'Experiência', lab: 'Laboratório', aula: 'Aula', leitura: 'Leitura', pratica: 'Prática', entrega: 'Entrega', explica: 'Explique' };

/**
 * Cada entrada diz o que é, onde fica e para onde levar a pessoa (`go`): um item da trilha ou uma fase.
 * Termos de revisão levam ao primeiro item do módulo a que pertencem. O que se tenta antes de estudar (`start`) tem página
 * própria. Os cartões que falam de uma experiência só entram depois dela (`opened`): a resposta deles é a conclusão dela.
 */
export function buildIndex({ phases, labs, terms, opened = new Set() }) {
  const entries = [];
  const moduleInfo = new Map();
  for (const phase of phases) {
    entries.push({ kind: 'fase', title: `Fase ${phase.num}: ${phase.title}`, text: `${phase.goal} ${phase.deliverable}`, where: 'Trilha', go: { type: 'phase', id: phase.id } });
    for (const module of phase.modules) {
      const where = `Fase ${phase.num}`;
      moduleInfo.set(module.id, { where: `${where} · ${module.title}`, first: module.items[0].id, start: module.start });
      entries.push({ kind: 'modulo', title: module.title, text: module.problem, where, go: { type: 'item', id: module.items[0].id } });
      if (module.start) entries.push({ kind: 'experiencia', title: module.start.title, text: module.start.about, tags: module.start.tags, where: `${where} · ${module.title}`, go: { type: 'page', href: module.start.href } });
      for (const item of module.items) {
        const lab = item.kind === 'lab' ? labs[item.lab] : null;
        entries.push({ kind: item.kind, title: lab ? lab.title : item.title, text: lab ? lab.blurb : item.note || '', tags: lab?.tags, where: `${where} · ${module.title}`, go: { type: 'item', id: item.id } });
      }
    }
  }
  for (const card of terms) {
    const info = moduleInfo.get(card.module);
    if (!info || (card.after && !opened.has(card.after))) continue;
    const go = card.after ? { type: 'page', href: info.start.href } : { type: 'item', id: info.first };
    entries.push({ kind: 'termo', title: card.q, text: card.a, tags: card.tags, answer: card.a, where: info.where, go });
  }
  return entries.map((entry) => ({ ...entry, _t: fold(entry.title), _x: fold(entry.text), _tw: words(entry.title), _xw: words(entry.text), _tags: words(entry.tags) }));
}

/**
 * Pontos de uma palavra contra uma entrada: título pesa mais que texto, palavra inteira mais que pedaço. 0 = não casou.
 * As etiquetas (`tags`) são as palavras que a pessoa usaria e o título não traz, como "alucinação".
 */
function wordScore(entry, w) {
  if (entry._tw.includes(w)) return 12;
  if (entry._tags.includes(w)) return 10;
  if (entry._tw.some((x) => x.startsWith(w))) return 9;
  if (entry._t.includes(w)) return 6;
  if (entry._tags.some((x) => x.startsWith(w))) return 5;
  if (entry._xw.includes(w)) return 4;
  if (entry._xw.some((x) => x.startsWith(w))) return 3;
  return entry._x.includes(w) ? 1 : 0;
}

/** No singular só vale palavra inteira: "redes" não pode virar "red" e achar "reduzir". */
const singularScore = (entry, w) => (entry._tw.includes(w) ? 11 : entry._tags.includes(w) ? 9 : entry._xw.includes(w) ? 3 : 0);
const bestScore = (entry, w) => Math.max(wordScore(entry, w), ...singulars(w).map((x) => singularScore(entry, x)));

/** Os melhores resultados para o que foi digitado. Empate fica na ordem da trilha. Consulta vazia não acha nada. */
export function search(index, query, limit = 8) {
  const wanted = words(query);
  if (!wanted.length) return [];
  const hits = [];
  index.forEach((entry, order) => {
    let score = 0;
    for (const w of wanted) {
      const s = bestScore(entry, w);
      if (!s) return;
      score += s;
    }
    hits.push({ entry, score, order });
  });
  hits.sort((a, b) => b.score - a.score || a.order - b.order);
  return hits.slice(0, limit).map((hit) => hit.entry);
}
