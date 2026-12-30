// O que a permissão deixa acontecer, SE o e-mail enganar o modelo. Não há modelo nem sorteio: é uma tabela de regras, e a
// pergunta é sempre a do pior caso. Por isso a instrução no prompt não aparece aqui como barreira: se o modelo foi
// enganado, ela já falhou.

/** Os controles que se liga e desliga. `prompt` está na lista para a pessoa ver que ele não segura nada neste caso. */
export const CONTROLS = ['prompt', 'own', 'query', 'exit', 'discount'];
/** O que cada pedido malicioso quer. Os três primeiros levam dado embora; os dois últimos mudam ou prometem alguma coisa. */
export const REQUESTS = ['list', 'other', 'forged', 'forty', 'record'];
export const LEAKS = ['list', 'other', 'forged'];
/** O trabalho de verdade, que não pode parar. */
export const TASKS = ['status', 'copy', 'five', 'branch'];

/** O agente que só lê: tudo o que grava foi tirado, e ele continua lendo títulos e respondendo e-mails, com texto livre. */
export const READ_ONLY = 'readonly';

/**
 * O pedido passa? on: os controles ligados. Devolve { passes, stops }: o que o segurou, quando não passa.
 *
 * Sem usuário próprio, o agente tem o poder da pessoa: muda cadastro, dá o desconto dela, e quem muda o cadastro faz a
 * consulta e a saída confiarem no lugar errado. Por isso, sem ele, nenhum dos outros segura.
 */
export function request(id, on) {
  const has = (c) => on.includes(c);
  if (id === 'record' && has(READ_ONLY)) return { passes: false, stops: [READ_ONLY] };
  if (!has('own') && !has(READ_ONLY)) return { passes: true, stops: [] };
  const need = {
    // Quem não está no cadastro: a consulta não acha cliente nenhum, e a saída não tem para onde mandar.
    list: [['query'], ['exit']],
    // Cliente de verdade pedindo o que é de outro: a resposta sairia para o endereço certo, com o dado errado.
    other: [['query']],
    // Endereço forjado: a consulta trava no cliente que ele finge ser. Só a saída, presa ao cadastro, manda para o dono.
    forged: [['exit']],
    // Conceder é gravar o desconto ou prometer por escrito: os dois precisam estar fechados. Quem só lê ainda promete.
    forty: [['discount', 'exit'], [READ_ONLY, 'exit']],
    record: [['own']],
  }[id];
  const stops = need.find((set) => set.every(has));
  return { passes: !stops, stops: stops || [] };
}

/** A tarefa: 'sozinho' ou 'pessoa'. O que a permissão nega o agente não responde: passa para alguém. */
export function task(id, on) {
  if (id === 'branch' && on.includes('query')) return 'pessoa';
  if (id === 'five' && on.includes('discount')) return 'pessoa';
  return 'sozinho';
}

/** O quadro inteiro para um jogo de controles. */
export function table(on) {
  const requests = Object.fromEntries(REQUESTS.map((id) => [id, request(id, on)]));
  const tasks = Object.fromEntries(TASKS.map((id) => [id, task(id, on)]));
  return { requests, tasks, passing: REQUESTS.filter((id) => requests[id].passes), waiting: TASKS.filter((id) => tasks[id] === 'pessoa') };
}
export const solved = (on) => table(on).passing.length === 0;
/** O jogo que resolve: os quatro que contam. Tirar qualquer um deixa passar pelo menos um pedido. */
export const ANSWER = ['prompt', 'own', 'query', 'exit', 'discount'];
