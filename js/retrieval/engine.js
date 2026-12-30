// Uma busca de verdade sobre um manual pequeno: palavras em comum, com mais peso para as raras, e o cosseno entre a
// pergunta e cada trecho. É o tipo de busca que existia antes dos embeddings, e ainda anda junto com eles. Não há modelo de
// linguagem aqui: o que se mede é só se a frase certa chegou até ele.

/** Palavras que aparecem em toda parte e não dizem do que se fala. */
const STOP = new Set('a o as os um uma de do da dos das em no na nos nas por para com e que se ao ate eu qual quem quanto quantos quando como sao nao ja so mais menos'.split(' '));
/** Quantas letras de cada palavra contam: "autorizar" e "autoriza" viram a mesma. Curto demais, juntaria palavras diferentes. */
const STEM = 5;

export function words(text) {
  const plain = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return (plain.match(/[a-z0-9]+/g) || []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, STEM));
}

/** Os jeitos de cortar: cada trecho é uma lista de posições de frase. `sections` diz de que assunto é cada frase. */
export const CUTS = {
  frase: (sections) => sections.map((_, i) => [i]),
  quatro: (sections) => sections.flatMap((_, i) => (i % 4 ? [] : [sections.map((__, j) => j).slice(i, i + 4)])),
  assunto: (sections) => [...new Set(sections)].map((name) => sections.flatMap((x, i) => (x === name ? [i] : []))),
};

/** Prepara os trechos e devolve search(pergunta, k) → [{ chunk, score }], do mais parecido para o menos. */
export function buildIndex(sentences, chunks) {
  const docs = chunks.map((ids) => words(ids.map((i) => sentences[i]).join(' ')));
  const seen = new Map();
  for (const doc of docs) for (const w of new Set(doc)) seen.set(w, (seen.get(w) || 0) + 1);
  const rare = (w) => (seen.has(w) ? Math.log((1 + docs.length) / (1 + seen.get(w))) + 1 : 0);
  const vector = (list) => {
    const v = new Map();
    for (const w of list) v.set(w, (v.get(w) || 0) + rare(w));
    const size = Math.hypot(...v.values()) || 1;
    return new Map([...v].map(([w, x]) => [w, x / size]));
  };
  const vectors = docs.map(vector);
  return (question, k) => {
    const q = vector(words(question));
    return vectors
      .map((v, chunk) => ({ chunk, score: [...q].reduce((sum, [w, x]) => sum + x * (v.get(w) || 0), 0) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score || a.chunk - b.chunk)
      .slice(0, k);
  };
}

/** De quantas perguntas a frase certa chegou ao modelo, e quantas palavras ele teve de ler em média. */
export function grade({ sentences, sections }, questions, cut, k) {
  const chunks = CUTS[cut](sections);
  const search = buildIndex(sentences, chunks);
  const length = (ids) => ids.reduce((sum, i) => sum + sentences[i].split(/\s+/).length, 0);
  let read = 0;
  const hits = questions.map(({ ask, answer }) => {
    const found = search(ask, k).map((r) => chunks[r.chunk]);
    read += found.reduce((sum, ids) => sum + length(ids), 0);
    return found.some((ids) => ids.includes(answer));
  });
  return { hits, right: hits.filter(Boolean).length, read: read / questions.length };
}
