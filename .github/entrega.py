#!/usr/bin/env python3
"""Separa os arquivos que vão ao ar e escreve a lista deles: python3 .github/entrega.py <pasta>

Não é uma etapa de build: cada arquivo sai como está no repositório. A lista (arquivos.json) traz a impressão digital de cada um,
e é por ela que o guarda sw.js sabe o que mudou e troca de versão sem misturar arquivos. Sem a lista, ele se desliga.
"""
import hashlib
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ['*.html', '_headers', 'favicon.svg', 'manifest.webmanifest', 'sw.js', 'css', 'icons', 'js', 'vendor']
# Servidos sempre pela rede: a página de erro é do servidor, e um guarda velho não pode entregar a si mesmo.
ONLINE = {'404.html', '_headers', 'sw.js'}


def deliver(out):
    out.mkdir(parents=True)
    for pattern in SITE:
        found = sorted(ROOT.glob(pattern))
        if not found:
            sys.exit(f'{pattern}: não existe')
        for path in found:
            (shutil.copytree if path.is_dir() else shutil.copy)(path, out / path.name)
    files = {}
    for path in sorted(p for p in out.rglob('*') if p.is_file()):
        name = path.relative_to(out).as_posix()
        if name not in ONLINE and not name.endswith('.md') and path.name != 'LICENSE' and not path.name.startswith('OFL'):
            files[name] = hashlib.sha256(path.read_bytes()).hexdigest()[:16]
    version = hashlib.sha256(json.dumps(files).encode()).hexdigest()[:12]
    (out / 'arquivos.json').write_text(json.dumps({'version': version, 'files': files}), encoding='utf-8')
    return version, len(files)


if __name__ == '__main__':
    print('Versão {}, {} arquivos'.format(*deliver(Path(sys.argv[1]).resolve())))
