// Usado só pelos testes: uma pessoa imaginária na tela da conta. Ela escreve, perde a rede, tem a sessão encerrada, usa outro
// aparelho, exclui a conta por lá, recarrega e toca em qualquer botão, em qualquer ordem. Só é honesta: diz que tem o arquivo
// quando ele saiu mesmo. O juiz pergunta, a cada passo, se todo texto que ninguém tirou ainda existe em algum lugar, se nada
// foi parar na conta de outra pessoa, se a tela não mente e se há para onde ir.
import { TRAIL_KEY, OTHERS_KEY } from '../../js/platform/progress.js';
import { LLM_KEY } from '../../js/llm/state.js';
import { mulberry32 } from '../../js/math/rng.js';

const HELD = ['reload', 'export', 'resend']; // não mudam o caderno, ou precisam de um minuto de espera
const wordsIn = (text) => text?.match(/w\d+x\d+\./g) ?? [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** `t` são as ferramentas de pages.test.html. Devolve o que a pessoa fez, para o teste saber se variou. */
export async function wander(t, seed, steps) {
  const { $, $$, win, text, saved, account, setAccount, rowOf, boot, ready, idle, reload, until, assert, type, people, KEYS, ME } = t;
  const emails = [ME, 'outra@exemplo.com'];
  const rand = mulberry32(seed * 101);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const story = [];
  const words = new Map(); // palavra → de que conta ela é, ou null se foi escrita sem conta
  const gone = new Set(); // tiradas de propósito
  const files = []; // o que está mesmo na pasta de downloads
  let serial = 0;
  let last = false; // o último arquivo pedido saiu?
  let skew = 0;

  const mineOnly = KEYS.filter((k) => !/^(conta|teste):/.test(k));
  const device = () => mineOnly.map((k) => localStorage.getItem(k) ?? '').join(' ');
  const cloud = (email) => JSON.stringify(account().users[email]?.rows ?? {});
  const owner = () => emails.find((email) => account().ids[email] === saved('conta:sync')?.owner) ?? null;
  const tale = () => `história ${seed}: ${story.slice(-10).join(' → ')}`;

  /** Espera a tela parar, e prepara a página se ela acabou de abrir. */
  const settle = async () => {
    await ready();
    const page = win();
    if (!page.wandered) {
      page.wandered = true;
      const clock = page.performance.now.bind(page.performance);
      page.performance.now = () => clock() + skew; // ler a pergunta leva tempo, e o teste não precisa esperar
      page.addEventListener('error', (e) => story.push(`ERRO ${e.message}`));
      page.addEventListener('unhandledrejection', (e) => story.push(`ERRO ${e.reason?.message}`));
      page.URL.createObjectURL = (blob) => {
        last = rand() < 0.7; // às vezes o navegador bloqueia o download, e não conta a ninguém
        if (last) new Response(blob).text().then((content) => files.push(content)); // já: depois que a página fecha, o arquivo dela não se lê mais
        return '#';
      };
    }
    await idle();
    await until(() => !/Tirando o caderno|Olhando a sua conta/.test(text('#account h2')) && !$('#account').hasAttribute('aria-busy'), `sair da espera. ${tale()}`, 9000);
  };

  const fresh = (mine) => {
    const word = `w${seed}x${++serial}.`;
    words.set(word, mine);
    return word;
  };
  const note = (change) => {
    const trail = saved(TRAIL_KEY) ?? { checks: [], notes: {} };
    trail.notes ??= {};
    const id = pick(['explica-processos', 'explica-rag']);
    trail.notes[id] = change(trail.notes[id] ?? '');
    localStorage.setItem(TRAIL_KEY, JSON.stringify(trail));
  };
  const drop = (list) => list.forEach((word) => gone.add(word));

  async function judge(did) {
    const kept = `${device()} ${emails.map(cloud).join(' ')} ${files.join(' ')}`;
    for (const [word, mine] of words) {
      assert(gone.has(word) || kept.includes(word), `${word} não está mais em lugar nenhum. ${tale()}`);
      for (const email of emails) assert(!mine || mine === email || !cloud(email).includes(word), `${word}, de ${mine}, foi parar na conta de ${email}. ${tale()}`);
    }
    assert(!story.some((x) => x.startsWith('ERRO')), tale());
    assert(text('#account h2') && $$('#account button, #account a').some((b) => !b.disabled && b.offsetParent), `beco sem saída. ${tale()}`);
    if (did?.pressed && /Ele continua na sua conta/.test(text('#account'))) {
      for (const word of wordsIn(did.before)) assert(gone.has(word) || cloud(did.owner).includes(word), `a tela diz que ${word} continua na conta, e não. ${tale()}`);
    }
  }

  const actions = {
    write() {
      const word = fresh(owner());
      note((old) => `${old} ${word}`.trim());
      story.push(`escreveu ${word}`);
    },
    replace() {
      const word = fresh(owner());
      note((old) => {
        drop(wordsIn(old));
        return word;
      });
      story.push(`trocou por ${word}`);
    },
    paste() {
      const word = fresh(owner());
      const lab = saved(LLM_KEY) ?? { corpus: 'proprio', custom: '' };
      localStorage.setItem(LLM_KEY, JSON.stringify({ ...lab, custom: `${lab.custom ?? ''} ${word}` }));
      story.push(`colou ${word} no LLM`);
    },
    network() {
      const how = pick(['', '', '', 'offline', 'down', 'pull']);
      setAccount((s) => Object.assign(s, how === 'pull' ? { fail: '', only: 'pull' } : { fail: how, only: '' }));
      story.push(`rede ${how || 'boa'}`);
      win().dispatchEvent(new (win().Event)('online'));
    },
    elsewhere() {
      const email = pick(emails);
      if (!account().users[email]) return;
      const word = fresh(email);
      setAccount((s) => {
        const { rows } = s.users[email];
        const value = JSON.parse(rows[TRAIL_KEY]?.text ?? '{"checks":[],"notes":{}}');
        value.notes['explica-rag'] = `${value.notes['explica-rag'] ?? ''} ${word}`.trim();
        rows[TRAIL_KEY] = rowOf(TRAIL_KEY, value, (rows[TRAIL_KEY]?.rev ?? 0) + 1);
      });
      story.push(`${email} escreveu ${word} em outro aparelho`);
    },
    erased() {
      const email = pick(emails);
      if (!account().users[email]) return;
      drop(wordsIn(cloud(email)).filter((word) => !device().includes(word))); // quem exclui a conta tira o que só estava nela
      setAccount((s) => Reflect.deleteProperty(s.users, email));
      story.push(`conta de ${email} excluída em outro aparelho`);
    },
    expired() {
      win().localStorage.removeItem('conta:sessao');
      story.push('a sessão sumiu');
    },
    async refresh() {
      story.push('recarregou');
      await Promise.race([reload(), sleep(6000)]); // se a página já estava abrindo de novo sozinha, o aviso não vem duas vezes
    },
    press() {
      const did = { pressed: true, before: device(), owner: owner() };
      const form = $('[data-form]');
      const buttons = $$('#account [data-do], #account [data-version-use], #account [data-version-drop]').filter((b) => !b.disabled && b.offsetParent && !HELD.includes(b.dataset.do) && (b.dataset.do !== 'sure' || last));
      skew += 1500;
      if (form && (rand() < 0.75 || !buttons.length)) {
        const input = form.querySelector('input');
        const value = input.name === 'email' ? pick(emails) : rand() < 0.9 ? '12345678' : '00000000';
        if (form.dataset.form === 'erase-now' && value === '12345678') drop(wordsIn(cloud(did.owner)).filter((word) => !device().includes(word)));
        story.push(`${form.dataset.form}: ${value}`);
        type(input, value);
        form.requestSubmit();
      } else if (buttons.length) {
        const button = pick(buttons);
        const name = button.dataset.do ?? (button.matches('[data-version-use]') ? 'usar esta' : 'descartar');
        story.push(`tocou em ${name}`);
        if (name === 'descartar' && button.textContent === 'Descartar mesmo') {
          const rest = device().replace(localStorage.getItem(OTHERS_KEY) ?? '', '');
          drop(wordsIn(button.closest('.other').textContent).filter((word) => !rest.includes(word)));
        }
        if (name === 'leave-anyway') drop(wordsIn(localStorage.getItem(LLM_KEY)));
        if (name === 'detach' || name === 'join') for (const word of wordsIn(device())) words.set(word, null); // passou a ser de quem decidir
        button.click();
      }
      return did;
    },
  };
  const odds = [['write', 0.16], ['replace', 0.04], ['paste', 0.03], ['network', 0.1], ['elsewhere', 0.04], ['erased', 0.025], ['expired', 0.025], ['refresh', 0.04], ['press', 1]];

  await boot('conta.html', { account: { ...people(), ids: { [ME]: 'u1', 'outra@exemplo.com': 'u2' } } });
  await settle();
  actions.write();
  for (let i = 0; i < steps; i++) {
    let dice = rand();
    const [name] = odds.find(([, chance]) => (dice -= chance) < 0);
    const did = await actions[name]();
    await sleep(40);
    await settle();
    // Caderno que ficou sem conta é de quem o tem na mão: a tela diz que ele sobe com a próxima entrada.
    if (!saved('conta:sync')?.owner) for (const word of wordsIn(device())) words.set(word, null);
    await judge(did);
  }
  return story;
}
