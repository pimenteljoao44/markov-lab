// O que as outras páginas precisam saber dos envelopes, e só isso: a chave e se a pessoa já abriu os três. Assim a
// trilha e o Laboratório de Markov não baixam o motor deles.
export const ENV_KEY = 'envelopes:v1';
export const ENVELOPES = ['cem', 'dois-mil', 'trimestre'];

export function envelopesDone(storage = localStorage) {
  try {
    const done = JSON.parse(storage.getItem(ENV_KEY))?.done;
    return Array.isArray(done) && ENVELOPES.every((id) => done.includes(id));
  } catch {
    return false;
  }
}
