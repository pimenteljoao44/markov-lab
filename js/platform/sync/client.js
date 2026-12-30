// Os pedidos que o caderno faz à conta, e mais nenhum: são as funções de supabase/migrations. Não sabe de tela nem de sessão.
// `call(função, argumentos)` → { data, error } é o `rpc` da biblioteca do Supabase, que põe o passe de acesso sozinha.
// O que volta é conferido antes de chegar ao motor, como tudo que vem de fora.

/** A sessão venceu, foi encerrada, ou a conta não existe mais. Só resolve entrando de novo; o que está no aparelho fica. */
export class SignedOut extends Error {}

// Códigos do banco e da API, e não o número da resposta: uma rede de empresa que bloqueia o site também responde 403.
const OUT = /^(28000|42501|PGRST30\d)$/;

const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isRev = Number.isSafeInteger;
const isKeys = (v) => Array.isArray(v) && v.every((key) => typeof key === 'string');
const isText = (r) => isMap(r) && typeof r.key === 'string' && typeof r.text === 'string' && isRev(r.format);
const isRow = (r) => isText(r) && isRev(r.rev) && !Number.isNaN(Date.parse(r.at)) && isKeys(r.by);

export function createRemote(call) {
  async function ask(name, args, valid) {
    const { data, error } = await call(name, args);
    if (error) throw new (OUT.test(error.code) ? SignedOut : Error)(`a conta recusou ${name}: ${error.message}`);
    if (!valid(data)) throw new Error(`a conta respondeu a ${name} algo que este caderno não entende`);
    return data;
  }
  return {
    /** As duas que o motor usa: o combinado está em engine.js. */
    pull: (revs) => ask('pull', { revs }, (d) => isMap(d) && !Number.isNaN(Date.parse(d.now)) && typeof d.epoch === 'string' && isMap(d.revs) && Object.values(d.revs).every(isRev) && Array.isArray(d.rows) && d.rows.every(isRow)),
    push: ({ key, text, rev, format, id, epoch }) => ask('push', { key, text, rev, format, id, epoch }, (d) => isMap(d) && (d.ok === true ? isRev(d.rev) : d.ok === false && (typeof d.reason === 'string' || d.row === null || isRow(d.row)))),
    /** Os dias que se pode recuperar, do mais novo ao mais velho: [{ day, keys }]. */
    days: () => ask('days', {}, (d) => Array.isArray(d) && d.every((x) => isMap(x) && /^\d{4}-\d\d-\d\d$/.test(x.day) && isKeys(x.keys))),
    /** O caderno como estava quando o dia começou: [{ key, text, format }]. Só lê; quem junta com o de agora é `recover`. */
    asOf: (day) => ask('as_of', { day }, (d) => Array.isArray(d) && d.every(isText)),
    /** Só passa com um código digitado nos últimos dez minutos. Sem ele, SignedOut: o remédio é o mesmo, pedir um código. */
    deleteAccount: () => ask('delete_account', {}, (d) => d === true),
  };
}
