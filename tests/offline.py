"""Prova do caderno sem internet: entrega o site numa pasta, abre, desliga o servidor e abre de novo.

Uso: python tests/offline.py      (precisa do pacote playwright: pip install playwright && playwright install chromium)

Fica fora de tests/run.py porque precisa ligar e desligar o servidor e trocar a versão publicada no meio.
"""
import http.server
import importlib.util
import json
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('entrega', ROOT / '.github/entrega.py')
entrega = importlib.util.module_from_spec(spec)
spec.loader.exec_module(entrega)

PLACE = '/markov-lab/'  # no GitHub Pages o caderno mora numa pasta, e não na raiz do endereço


class Site:
    """Serve uma pasta como as hospedagens que tiram o .html do endereço: é o caso mais difícil para o guarda."""

    def __init__(self, folder):
        self.folder, self.on, self.sick, self.asked = folder, True, False, []
        site = self

        class Handler(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                if not site.on:
                    self.connection.close()  # sem internet
                    return
                path = self.path.split('?')[0]
                if not path.startswith(PLACE) or (site.sick and path != PLACE + 'sw.js'):
                    self.send_error(404)
                    return
                path = path[len(PLACE):]
                site.asked.append(path)
                if path.endswith('.html'):
                    self.send_response(308)
                    self.send_header('Location', PLACE + ('' if path == 'index.html' else path[:-5]))
                    self.end_headers()
                    return
                self.path = 'index.html' if not path else path if '.' in path.split('/')[-1] else path + '.html'
                super().do_GET()

            def translate_path(self, path):
                return str(Path(site.folder) / path)

        self.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.base = f'http://localhost:{self.server.server_address[1]}{PLACE}'


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    work = Path(tempfile.mkdtemp(prefix='caderno-offline-'))
    first, second = work / 'um', work / 'dois'
    entrega.deliver(first)
    shutil.copytree(first, second)
    entrega_js = second / 'js/platform/sync/account.js'
    entrega_js.write_text(entrega_js.read_text(encoding='utf-8') + '\nwindow.versaoNova = true;\n', encoding='utf-8')
    entrega_list = json.loads((second / 'arquivos.json').read_text(encoding='utf-8'))
    entrega_list['version'] = 'nova'
    entrega_list['files']['js/platform/sync/account.js'] = entrega.hashlib.sha256(entrega_js.read_bytes()).hexdigest()[:16]
    (second / 'arquivos.json').write_text(json.dumps(entrega_list), encoding='utf-8')

    site = Site(first)
    failures = []

    def check(ok, what):
        print(('✓ ' if ok else '✗ ') + what)
        if not ok:
            failures.append(what)

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context().new_page()
        broken = []
        page.on('pageerror', lambda e: broken.append(str(e)))

        def open_(path):
            page.goto(site.base + path)
            page.wait_for_selector('html[data-ready]', timeout=15000)

        state = "caches.open('caderno-estado').then((c) => c.match(new URL('estado', location.origin + '/markov-lab/').href)).then((r) => r ? r.json() : null)"

        def until(expression, seconds=20):
            end = time.time() + seconds
            while time.time() < end:
                if page.evaluate(expression):
                    return True
                time.sleep(0.2)
            return False

        open_('')
        page.evaluate("navigator.serviceWorker.register('/markov-lab/sw.js')")  # é o que boot.js faz quando o endereço tem cadeado
        check(until(f'{state}.then((s) => s && s.ready)'), 'na primeira visita, guarda uma versão inteira sem atrapalhar')
        open_('')
        site.on = False
        for path in ('', 'conta', 'markov.html', 'entrega#entrega-ficha', 'vectors'):
            open_(path)
            check(not page.query_selector('#boot-error'), f'sem internet, abre /{path}')
        check(not broken, f'nenhum erro: {broken[:2]}')

        site.on, site.folder, site.asked = True, second, []
        open_('')
        check(not page.evaluate('window.versaoNova === true'), 'com versão nova no ar, a página que abre é inteira da antiga')
        check(until(f"{state}.then((s) => s.ready === 'nova')"), 'e a nova é preparada ao lado')
        got = [x for x in site.asked if x.startswith(('js/', 'css/', 'vendor/'))]
        check(got == ['js/platform/sync/account.js'], f'só baixa o que mudou: {got[:4]}')
        page_two = page.context.new_page()
        page_two.goto(site.base + 'revisar')
        page_two.wait_for_selector('html[data-ready]')
        check(page_two.evaluate('window.versaoNova === true'), 'a página seguinte já é inteira da nova')
        late = "fetch('js/platform/sync/account.js').then((r) => r.text()).then((t) => t.includes('versaoNova'))"
        check(page.evaluate(late) is False and page_two.evaluate(late) is True, 'e a aba que já estava aberta continua recebendo os arquivos da dela')
        page_two.close()
        open_('revisar')
        open_('revisar')  # a aba só larga a versão antiga na abertura seguinte
        check(page.evaluate("caches.keys().then((k) => k.filter((n) => n !== 'caderno-estado').join())") == 'caderno-nova', 'e a antiga sai do aparelho')

        # Um arquivo que não confere: a versão pela metade nunca entra.
        entrega_list['version'] = 'quebrada'
        entrega_list['files']['js/trilha.js'] = '0' * 16
        (second / 'arquivos.json').write_text(json.dumps(entrega_list), encoding='utf-8')
        open_('')
        time.sleep(1.5)
        open_('')
        check(page.evaluate(state)['current'] == 'nova', 'versão que chega pela metade não entra')

        site.sick = True
        open_('')
        time.sleep(1)
        site.sick = False
        check(page.evaluate(state)['current'] == 'nova', 'o servidor respondendo 404 a tudo por um instante não apaga a cópia')

        # Sem espaço para duas versões: não pode ficar preso na velha, nem juntar as duas.
        entrega.shutil.copytree(first, work / 'cheio')
        site.folder = work / 'cheio'
        disk = page.context.new_cdp_session(page)
        disk.send('Storage.overrideQuotaForOrigin', {'origin': site.base.split(PLACE)[0], 'quotaSize': 4_500_000})
        lists = json.loads((first / 'arquivos.json').read_text(encoding='utf-8'))
        for path in lists['files']:
            if path.startswith('js/') or path.endswith('.html'):
                file = site.folder / path
                file.write_bytes(file.read_bytes() + (b'<i hidden id="cheia"></i>' if path.endswith('.html') else b'\nwindow.cheia = true;\n'))
                lists['files'][path] = entrega.hashlib.sha256(file.read_bytes()).hexdigest()[:16]
        lists['version'] = 'cheia'
        (site.folder / 'arquivos.json').write_text(json.dumps(lists), encoding='utf-8')
        seen = []
        for _ in range(4):
            open_('')
            seen.append(page.evaluate("[window.cheia === true, Boolean(document.querySelector('#cheia'))]"))
            page.evaluate("navigator.serviceWorker.register('/markov-lab/sw.js')")
            time.sleep(2)
        check(seen[-1] == [True, True] and all(a == b for a, b in seen) and not broken, f'com o aparelho cheio, a versão nova chega inteira mesmo assim: {seen} {broken[:1]}')
        disk.send('Storage.overrideQuotaForOrigin', {'origin': site.base.split(PLACE)[0]})
        site.folder = second

        (second / 'arquivos.json').unlink()
        open_('')
        check(until("navigator.serviceWorker.getRegistrations().then((r) => r.length === 0)") and page.evaluate('caches.keys().then((k) => k.length)') == 0, 'sem a lista no site, o guarda apaga tudo e se retira')

        # O mesmo servidor em outro endereço faz as vezes de um site alheio.
        (second / 'alheio.html').write_text(f'<iframe src="{site.base}conta"></iframe>', encoding='utf-8')
        page.goto(site.base.replace('localhost', '127.0.0.1') + 'alheio')
        time.sleep(1.5)
        inside = page.frames[1].evaluate("document.body.innerText + '|' + document.scripts.length")
        check(inside == 'Abrir o Caderno de IA na página dele|0', f'dentro de outro site, a conta não abre: {inside[:80]}')
        browser.close()
    site.server.shutdown()
    shutil.rmtree(work, ignore_errors=True)
    print('Sem internet: tudo certo' if not failures else f'{len(failures)} falharam')
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main())
