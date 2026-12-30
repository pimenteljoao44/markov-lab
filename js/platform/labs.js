// Registro dos laboratórios: o único lugar que sabe onde cada um mora e onde ele guarda o progresso.
// Um laboratório sem `href` está planejado: aparece na trilha, mas não conta no progresso.
// `essential` é a parte de cada lista que basta para seguir na trilha. O resto continua contando e volta como "aprofundar".
// `tags` são as palavras que a pessoa procuraria e que o título e o resumo não trazem (usadas pela busca).
import { CHALLENGES } from '../challenges/definitions.js';
import { COURSE } from '../learn/course.js';
import { LLM_CHALLENGES } from '../llm/challenges.js';
import { LLM_KEY } from '../llm/state.js';
import { VEC_CHALLENGES } from '../vectors/challenges.js';
import { VEC_KEY } from '../vectors/state.js';
import { GRAD_IDS, GRAD_KEY } from '../gradient/progress.js';
import { CALC_KEY, GOALS } from '../calc/state.js';
import { ENV_KEY } from '../envelopes/progress.js';
import { AGENT_KEY, AGENT_PARTS } from '../agent/progress.js';
import { DESK_KEY, DESK_PARTS, SHEET_KEY } from '../desk/progress.js';
import { RAG_KEY, RAG_PARTS } from '../retrieval/progress.js';
import { GUARD_KEY, GUARD_PARTS } from '../guard/progress.js';

export const LABS = {
  raciocinio: {
    title: 'Conta e lógica',
    href: 'raciocinio.html',
    blurb: 'Faça as quatro contas no papel, passo a passo, até caberem na cabeça, e treine cinco perguntas por dia.',
    tags: 'divisão, multiplicação, soma, subtração, tabuada, porcentagem, cálculo mental, raciocínio lógico, condição, resto',
    storage: [CALC_KEY],
    daily: true, // usado todo dia no aquecimento: isso não quer dizer que a pessoa começou o módulo dele
    counts: 'metas concluídas',
    progress: [{ key: CALC_KEY, field: 'completed', ids: GOALS.map((g) => g.id), essential: ['ver', 'treino'] }],
  },
  markov: {
    title: 'Laboratório de Markov',
    href: 'markov.html',
    blurb: 'Modele um processo como estados e chances, simule e pergunte ao modelo.',
    tags: 'matriz de transição, probabilidade, estado absorvente, distribuição estacionária, simulação',
    storage: ['markovlab:v3', 'markovlab:course', 'markovlab:coach', ENV_KEY], // os envelopes usam a regra de um modelo daqui
    counts: 'desafios e etapas de aula concluídos',
    progress: [
      { key: 'markovlab:v3', field: 'completed', ids: CHALLENGES.map((c) => c.id), essential: CHALLENGES.filter((c) => c.level === 1).map((c) => c.id) },
      { key: 'markovlab:course', field: 'done', ids: COURSE.map((s) => s.id), essential: [COURSE[0].id] },
    ],
  },
  llm: {
    title: 'Do Markov ao LLM',
    href: 'llm.html',
    blurb: 'Treine um modelo de linguagem contando palavras e veja temperatura, top-k e top-p mudarem o sorteio.',
    tags: 'token, bigrama, contexto, semente, alucinação, entropia',
    storage: [LLM_KEY, 'llmlab:caderno'],
    counts: 'desafios concluídos',
    progress: [{ key: LLM_KEY, field: 'completed', ids: LLM_CHALLENGES.map((c) => c.id) }],
  },
  vetores: {
    title: 'Vetores e similaridade',
    href: 'vectors.html',
    blurb: 'Arraste setas no plano, compare produto escalar, cosseno e distância, e faça uma busca por significado.',
    tags: 'embedding, busca semântica, norma, álgebra linear, similaridade',
    storage: [VEC_KEY, 'vectorlab:caderno'],
    counts: 'desafios concluídos',
    progress: [{ key: VEC_KEY, field: 'completed', ids: VEC_CHALLENGES.map((c) => c.id) }],
  },
  gradiente: {
    title: 'Descida de gradiente',
    href: 'gradiente.html',
    blurb: 'Ajuste uma reta a cinco pedidos, veja o erro virar uma tigela em 3D e desça até o fundo passo a passo.',
    tags: 'treinar modelo, derivada, taxa de aprendizado, perda, loss, mínimo local, regressão, peso, parâmetro',
    storage: [GRAD_KEY, 'gradlab:caderno'],
    counts: 'desafios concluídos',
    progress: [{ key: GRAD_KEY, field: 'completed', ids: GRAD_IDS, essential: ['na-mao', 'sinal', 'em-25', 'explode', 'quem-ajusta'] }],
  },
  mesa: {
    title: 'Mesa de decisão',
    href: 'mesa.html',
    blurb: 'Uma etapa fica 77% mais rápida. Quanto o processo inteiro encolhe? Compare mudanças e monte a mesa do seu processo.',
    tags: 'fornecedor, promessa, gargalo, tempo de ciclo, lead time, retrabalho, média, régua, processo, custo, comparação',
    storage: [DESK_KEY, SHEET_KEY],
    opensCards: false, // como no agente: apostar não é ter estudado o módulo
    counts: 'partes concluídas',
    progress: [{ key: DESK_KEY, field: 'done', ids: DESK_PARTS, essential: DESK_PARTS.slice(0, 2) }],
  },
  recuperacao: {
    title: 'Busca em documentos',
    href: 'busca.html',
    blurb: 'Um assistente responde pelo manual e erra. Foi a busca, o modelo ou o manual? Descubra, e meça a busca com perguntas de resposta conhecida.',
    tags: 'RAG, recuperação, retrieval, trecho, chunk, busca semântica, citação, alucinação, manual, base de conhecimento',
    storage: [RAG_KEY],
    opensCards: false,
    counts: 'partes concluídas',
    progress: [{ key: RAG_KEY, field: 'done', ids: RAG_PARTS }],
  },
  agente: {
    title: 'O agente de 95%',
    href: 'agente.html',
    blurb: 'Aposte quantos pedidos um agente acerta sozinho e decida onde uma pessoa entra, antes do que não tem volta.',
    tags: 'laço do agente, aprovação humana, human in the loop, erro acumulado, irreversível, conferência, confiabilidade, automação',
    storage: [AGENT_KEY],
    opensCards: false, // apostar aqui não é ter estudado o módulo: os cartões entram quando a pessoa escreve ou marca algo dele
    counts: 'partes concluídas',
    progress: [{ key: AGENT_KEY, field: 'done', ids: AGENT_PARTS }],
  },
  permissao: {
    title: 'Simulador de permissão',
    href: 'permissao.html',
    blurb: 'Se um e-mail enganar o agente, o que a permissão deixa acontecer? Ligue os controles até nada passar, sem parar o trabalho.',
    tags: 'segurança, injeção de prompt, prompt injection, menor privilégio, vazamento, e-mail malicioso, perfil, aprovação',
    storage: [GUARD_KEY],
    opensCards: false,
    counts: 'partes concluídas',
    progress: [{ key: GUARD_KEY, field: 'done', ids: GUARD_PARTS }],
  },
};
