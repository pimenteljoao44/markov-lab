// O menu do caderno, igual em todas as páginas. O HTML é o mesmo em cada uma (há teste para isso);
// aqui só se marca a página atual e se fecha a lista de laboratórios como um menu costuma fechar.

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
