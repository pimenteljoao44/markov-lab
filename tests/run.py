#!/usr/bin/env python3
"""Roda as páginas de teste num navegador sem janela e resume o resultado.

Uso: python tests/run.py

Não precisa de instalação: usa só a biblioteca padrão do Python e o Chrome, o Edge
ou o Chromium que já estiver na máquina (ou o caminho em CHROME_PATH).
Sai com código 0 se tudo passar e 1 se algo falhar. É o que a CI executa.
"""
import functools
import http.server
import json
import os
import queue
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ["tests/math.test.html", "tests/platform.test.html", "tests/sync.test.html", "tests/app.test.html", "tests/pages.test.html"]
TIMEOUT_S = 300
PROFILE = "markov-lab-tests-"
NAMES = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome", "msedge"]
WINDOWS_PATHS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]
MAC_PATHS = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]


def find_browser():
    custom = os.environ.get("CHROME_PATH")
    if custom:
        return custom
    for name in NAMES:
        found = shutil.which(name)
        if found:
            return found
    for path in WINDOWS_PATHS + MAC_PATHS:
        if Path(path).exists():
            return path
    return None


def with_extension(path):
    """A hospedagem serve conta.html também em /conta. Aqui também, para os testes abrirem as páginas dos dois jeitos."""
    name = path.split("?")[0].strip("/")
    return f"/{name}.html" if name and "." not in name and (ROOT / f"{name}.html").is_file() else path


def serve(reports, rpc=None):
    """Serve o projeto e recebe o resultado que cada página de teste envia ao terminar.

    `rpc(função, pedido)`: leva um pedido da página ao banco de prova. Só supabase/tests/run.py usa.
    """

    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def end_headers(self):
            # Cada fluxo abre uma página inteira. Com o cache a suíte leva um terço do tempo, e não há risco de
            # arquivo velho: cada execução usa outra porta e um perfil novo do navegador.
            self.send_header("Cache-Control", "max-age=600")
            super().end_headers()

        def do_GET(self):
            # /__raw/<arquivo> entrega o arquivo como texto puro. Programas que alteram páginas a caminho
            # do navegador (um antivírus, por exemplo) só mexem em HTML: assim os testes conseguem ver a
            # página como está no repositório e descontar o que foi injetado no caminho.
            self.raw = self.path.startswith("/__raw/")
            if self.raw:
                self.path = self.path[len("/__raw"):]
            # /__with/<gancho>/<página> entrega a página com tests/hooks/<gancho>.js rodando antes de tudo: é como se testa a
            # conta sem falar com a conta de verdade. Os outros arquivos pedidos por ali chegam como estão.
            if self.path.startswith("/__with/"):
                hook, _, self.path = self.path[len("/__with/"):].partition("/")
                self.path = with_extension("/" + self.path)
                name = self.path.split("?")[0]
                if name.endswith(".html") and hook.isalnum():
                    page = (ROOT / name.lstrip("/")).read_text(encoding="utf-8").replace("<script", f'<script src="tests/hooks/{hook}.js"></script><script', 1).encode()
                    self.send_response(200)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.send_header("Content-Length", str(len(page)))
                    self.end_headers()
                    self.wfile.write(page)
                    return
            self.path = with_extension(self.path)
            super().do_GET()

        def guess_type(self, path):
            return "text/plain; charset=utf-8" if getattr(self, "raw", False) else super().guess_type(path)

        def do_POST(self):
            size = int(self.headers.get("Content-Length", 0))
            body = json.loads(self.rfile.read(size))
            if rpc and self.path.startswith("/__rpc/"):
                reply = json.dumps(rpc(self.path[len("/__rpc/"):], body)).encode()
                self.send_response(200)
                self.send_header("Content-Length", str(len(reply)))
                self.end_headers()
                self.wfile.write(reply)
                return
            reports.put(body)
            self.send_response(204)
            self.end_headers()

    handler = functools.partial(Handler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def run_page(browser, base, page, reports):
    url = f"{base}/{page}{'&' if '?' in page else '?'}report=1"
    profile = tempfile.mkdtemp(prefix=PROFILE)
    flags = [
        "--headless=new",
        "--disable-gpu",
        "--window-size=1400,1000",
        "--no-first-run",
        "--no-default-browser-check",
        f"--user-data-dir={profile}",
    ]
    if os.environ.get("CI"):
        flags.append("--no-sandbox")  # as máquinas da CI não oferecem o sandbox do Chrome
    proc = subprocess.Popen([browser, *flags, url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        return reports.get(timeout=TIMEOUT_S)
    except queue.Empty:
        return None
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
        # O navegador ainda segura arquivos por um instante depois de fechar: sem insistir, a pasta ficaria para sempre.
        for _ in range(20):
            shutil.rmtree(profile, ignore_errors=True)
            if not os.path.exists(profile):
                break
            time.sleep(0.25)


def sweep():
    """Apaga perfis de execuções antigas que morreram no meio. Só os deste programa, e só os de mais de uma hora."""
    for old in Path(tempfile.gettempdir()).glob(f"{PROFILE}*"):
        if time.time() - old.stat().st_mtime > 3600:
            shutil.rmtree(old, ignore_errors=True)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    browser = find_browser()
    if not browser:
        print("Não encontrei Chrome, Edge ou Chromium. Indique o caminho em CHROME_PATH.")
        return 1
    print(f"Navegador: {browser}")

    sweep()
    reports = queue.Queue()
    server = serve(reports)
    base = f"http://127.0.0.1:{server.server_address[1]}"
    ok = True
    for page in PAGES:
        report = run_page(browser, base, page, reports)
        if report is None:
            print(f"✗ {page}: não terminou em {TIMEOUT_S} s")
            ok = False
            continue
        print(f"{'✓' if not report['failed'] else '✗'} {page}: {report['passed']} passaram, {report['failed']} falharam")
        for failure in report["failures"]:
            print(f"    ✗ {failure}")
        ok = ok and not report["failed"]
    server.shutdown()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
