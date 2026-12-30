// O que as outras páginas precisam saber dos envelopes, e só isso: a chave e se a pessoa já abriu os três. Assim a
// trilha e o Laboratório de Markov não baixam o motor deles.
export const ENV_KEY = 'envelopes:v1';
export const ENVELOPES = ['cem', 'dois-mil', 'trimestre'];

function saved(storage) {
  try {
    return JSON.parse(storage.getItem(ENV_KEY)) || {};
  } catch {
    return {};
  }
}

export function envelopesDone(storage = localStorage) {
  const { done } = saved(storage);
  return Array.isArray(done) && ENVELOPES.every((id) => done.includes(id));
}

/** Já há aposta guardada, ou envelope terminado antes de recomeçar: existe o que perder. */
export function envelopesStarted(storage = localStorage) {
  const { done, bets } = saved(storage);
  return (Array.isArray(done) && done.length > 0) || Object.keys(bets || {}).length > 0;
}
