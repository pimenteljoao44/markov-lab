// Roda antes dos módulos, como script comum, para funcionar mesmo quando eles falham.
// Encaminha links antigos de modelo e avisa quando a página não consegue iniciar.
(function () {
  var root = document.documentElement;
  var bootSrc = document.currentScript.src;

  // Ninguém põe o caderno dentro de outro site, para enganar quem digita o código da conta. O certo é dizer isso no cabeçalho
  // (_headers), que o GitHub Pages não deixa configurar: aqui a página para antes de carregar e só oferece a porta de verdade.
  if (window.top !== window) {
    var mine = false;
    try {
      mine = Boolean(window.top.document);
    } catch (_) {
      // de outro endereço: o navegador nem deixa olhar
    }
    if (!mine) {
      window.stop();
      var door = document.createElement('a');
      door.href = location.href;
      door.target = '_blank';
      door.rel = 'noopener';
      door.textContent = 'Abrir o Caderno de IA na página dele';
      root.replaceChildren(document.createElement('body'));
      document.body.appendChild(door);
      return;
    }
  }

  // Links de modelo compartilhados antes de a trilha existir apontam para a página inicial:
  // eles seguem para o laboratório indicado em data-model-links, que é quem sabe abri-los.
  var target = root.getAttribute('data-model-links');
  if (target && location.hash.indexOf('#m=') === 0) {
    location.replace(target + location.hash);
    return;
  }

  // O servidor manda o navegador guardar os arquivos por alguns minutos. Quem estava aqui logo antes de uma publicação
  // pode juntar módulos velhos com novos, e a página não abre. Uma vez só, busca tudo de novo e recarrega; se não
  // resolver, o defeito é outro e a mensagem aparece.
  // A anotação é de cada página: a renovação de uma não busca os módulos da outra.
  var RENEWED = 'caderno:renovado:' + location.pathname;
  var DEADLINE = 20000; // servidor que aceita o pedido e não responde: melhor avisar do que esperar para sempre
  var renewing = false;
  var tried = false;
  function renew() {
    if (renewing) return true;
    if (tried || location.protocol === 'file:' || !window.fetch || !window.performance) return false;
    try {
      if (Date.now() - Number(sessionStorage.getItem(RENEWED)) < 120000) return false;
      sessionStorage.setItem(RENEWED, String(Date.now()));
    } catch (_) {
      return false; // sem onde anotar que já tentou, recarregar poderia não ter fim
    }
    renewing = tried = true;
    var wait = document.createElement('div');
    wait.className = 'boot-error';
    wait.setAttribute('role', 'status');
    wait.textContent = 'Atualizando a página…';
    (document.body || root).appendChild(wait);
    var files = performance.getEntriesByType('resource').map(function (r) { return r.name; }).filter(function (url) {
      return ours(url) && /\.(js|css)(\?|$)/.test(url);
    });
    var all = Promise.all(files.map(function (url) { return fetch(url, { cache: 'reload' }); }));
    var late = new Promise(function (_, fail) { setTimeout(fail, DEADLINE); });
    Promise.race([all, late]).then(
      function () {
        // De novo, agora: em rede lenta a busca pode passar do prazo, e a volta tentaria outra vez, sem fim.
        sessionStorage.setItem(RENEWED, String(Date.now()));
        location.reload();
      },
      function () {
        wait.remove();
        renewing = false;
        bootFailed();
      }
    );
    return true;
  }

  // Sem isto sobraria só a moldura, com botões que não respondem: melhor dizer o que houve.
  function bootFailed() {
    if (root.dataset.ready || document.getElementById('boot-error') || renew()) return;
    var local = location.protocol === 'file:';
    var box = document.createElement('div');
    box.id = 'boot-error';
    box.className = 'boot-error';
    box.setAttribute('role', 'alert');
    var title = document.createElement('b');
    title.textContent = local ? 'Esta página precisa de um servidor local.' : 'Não foi possível carregar esta página.';
    box.appendChild(title);
    box.appendChild(
      document.createTextNode(
        local
          ? 'Abrir o arquivo com dois cliques não funciona. Veja “Como rodar” no README.'
          : 'Recarregue a página (no computador, com Ctrl+Shift+R). Se o problema continuar, confira sua conexão.'
      )
    );
    if (!local) {
      // Aberto pelo ícone da Tela de Início, o caderno não tem o botão de recarregar do navegador.
      var again = document.createElement('button');
      again.type = 'button';
      again.className = 'btn';
      again.textContent = 'Recarregar';
      again.addEventListener('click', function () { location.reload(); });
      box.appendChild(again);
    }
    (document.body || root).appendChild(box);
  }

  // O guarda que abre o caderno sem internet (sw.js). Só onde o site foi publicado com a lista de arquivos: sem ela, ele se retira.
  // No endereço de quem desenvolve não entra, para ninguém editar um arquivo e continuar vendo o antigo.
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(new URL('../sw.js', bootSrc).href).catch(function () {});
    });
  }

  function ours(url) {
    try {
      return new URL(url).origin === self.origin;
    } catch (_) {
      return false;
    }
  }

  // Só conta o que é da própria página. Um script que outro programa do computador injeta,
  // e que a política de segurança bloqueia, não é falha do caderno.
  window.addEventListener(
    'error',
    function (e) {
      var el = e.target;
      if (el && el !== window) {
        if (el.tagName === 'SCRIPT' && el.type === 'module' && ours(el.src)) bootFailed();
        return;
      }
      if (ours(e.filename)) bootFailed();
    },
    true
  );
})();
