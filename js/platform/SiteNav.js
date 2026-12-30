// O menu do caderno, igual em todas as páginas. O HTML é o mesmo em cada uma (há teste para isso);
// aqui só se marca a página atual e se fecha a lista de laboratórios como um menu costuma fechar.

import { accountState, versionsWaiting, watchCleared } from './sync/account.js';

const pageOf = (href) => new URL(href, location.href).pathname.replace(/\/$/, '/index.html');

export function initSiteNav(nav = document.querySelector('.site-nav')) {
  if (!nav) return;
  const here = pageOf(location.href);
  const labs = nav.querySelector('details');
  for (const a of nav.querySelectorAll('a')) {
    // "Trilha" e "Procurar" são lugares da página Hoje: só um link por página diz "você está aqui".
    if (a.hash || pageOf(a.href) !== here) continue;
    a.setAttribute('aria-current', 'page');
    if (labs.contains(a)) labs.classList.add('current');
  }
  document.addEventListener('click', (e) => {
    if (labs.open && (!labs.contains(e.target) || e.target.closest('a'))) labs.open = false;
  });
  labs.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !labs.contains(e.relatedTarget)) labs.open = false;
  });
  labs.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !labs.open) return;
    e.stopPropagation();
    labs.open = false;
    labs.querySelector('summary').focus();
  });
  watchCleared();
  initAccount(nav.querySelector('.nav-account'));
}

/**
 * O link da conta. Com tudo guardado ele só diz "Conta": aviso é para quando há algo a fazer. É também aqui que a
 * sincronização começa, porque o menu está em toda página, e só para quem entrou: os outros não baixam nada dela.
 */
function initAccount(link) {
  let keeper = null;
  let status = null;
  let others = 0;
  const say = () => {
    const state = accountState();
    const trouble = state === 'in' && ({ old: 'Recarregue a página', refused: 'Falta guardar', full: 'Sem espaço' }[status?.state] || (status?.late && 'Falta guardar'));
    const todo = { again: 'Entrar de novo', choose: 'Terminar de entrar' }[state] || trouble || (others && `Outra versão (${others})`);
    const text = todo || (state === 'out' ? 'Entrar' : 'Conta');
    if (link.textContent !== text) link.textContent = text;
    link.classList.toggle('todo', Boolean(todo));
    link.hash = others && todo && !trouble && state !== 'again' && state !== 'choose' ? 'versoes' : '';
  };
  /** Só o que a tela da conta mostra: um aviso que leva a uma lista vazia não sai nunca. */
  const count = async () => {
    others = versionsWaiting() ? (await import('./sync/versions.js')).waiting().length : 0;
    say();
  };
  const wake = () => {
    say();
    count().catch(() => {});
    if (accountState() !== 'in') return;
    keeper ??= import('./sync/keeper.js').then((k) => {
      k.watch((next) => {
        status = next;
        count().catch(say);
      });
      return k;
    });
    keeper.then((k) => k.start(), () => (keeper = null)); // sem internet para buscar o módulo: a próxima página tenta
  };
  window.addEventListener('storage', (e) => (e.key === null || e.key.startsWith('conta:') || e.key === 'trilha:outras') && wake());
  wake();
}

/**
 * No celular o desafio vem antes do laboratório: é ele que diz o que fazer, e embaixo ninguém o acharia.
 * Move o elemento de verdade, em vez de só trocar a ordem no CSS, para o teclado e o leitor de tela seguirem a mesma ordem.
 */
export function placeDock(dock, main) {
  const narrow = matchMedia('(max-width: 720px)');
  const place = () => (narrow.matches ? main.before(dock) : main.after(dock));
  narrow.addEventListener('change', place);
  place();
}
