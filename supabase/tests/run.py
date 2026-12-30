"""Prova o banco da conta num Postgres descartável: aplica as migrações, tenta invadir, grava de vários lugares ao mesmo
tempo e roda contra ele os testes sorteados da sincronização, no navegador.

Uso: python supabase/tests/run.py      (precisa do Docker e da imagem postgres:15)
"""
import concurrent.futures
import importlib.util
import json
import pathlib
import queue
import subprocess
import sys
import threading
import time

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('pages', HERE.parents[1] / 'tests/run.py')
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)
NAME = 'caderno-prova'
WHO = '00000000-0000-4000-8000-000000000001'
# Oito aparelhos da mesma conta, cada um lendo a revisão e gravando em cima, sem combinar nada.
RACE = "select coalesce((public.pull() -> 'revs' ->> 'trilha:log')::bigint, 0) as rev \\gset\ninsert into won select (public.push('trilha:log', '{}', :rev, 1, 'e', (public.pull() ->> 'epoch')::uuid) ->> 'rev')::bigint;\n"


def docker(*args, text=None):
    return subprocess.run(['docker', *args], input=text, capture_output=True, encoding='utf-8')


def sql(text):
    done = docker('exec', '-i', NAME, 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1', text=text)
    return done.returncode == 0, (done.stdout + done.stderr).strip()


def prove(migrations):
    """Banco zerado, migrações e provas. Devolve a primeira falha, ou nada."""
    sql('drop database if exists prova with (force); drop role if exists anon; drop role if exists authenticated;')
    docker('exec', NAME, 'psql', '-U', 'postgres', '-qc', 'drop database if exists prova with (force)')
    ok, out = sql('create database prova;')
    if not ok:
        return out
    use = '\\connect prova\n'
    ok, out = sql(use + (HERE / 'supabase.sql').read_text(encoding='utf-8') + migrations)
    if not ok:
        return f'migração: {out}'
    ok, out = sql(use + (HERE / 'caderno.sql').read_text(encoding='utf-8'))
    if not ok or not out.endswith('tudo certo'):
        return out
    sql(use + f"""create table won (rev bigint); insert into auth.users (id) values ('{WHO}');
        alter database prova set request.jwt.claims = '{{"sub":"{WHO}"}}';""")
    docker('exec', '-i', NAME, 'sh', '-c', 'cat > /tmp/race.sql', text=RACE)
    race = docker('exec', NAME, 'pgbench', '-U', 'postgres', '-n', '-c', '8', '-j', '4', '-t', '40', '-f', '/tmp/race.sql', 'prova')
    if race.returncode:
        return f'ao mesmo tempo: {race.stderr}'
    ok, out = sql(use + "select count(rev), count(distinct rev), max(rev), (select rev from caderno.progress where key = 'trilha:log'), count(*) from won;")
    wrote, distinct, top, final, tries = map(int, out.split('|'))
    if not wrote == distinct == top == final or tries != 320 or wrote == tries:
        return f'ao mesmo tempo: {wrote} gravações aceitas viraram {distinct} revisões, e a conta parou na {final} ({tries} tentativas)'
    return None


class Bridge:
    """Leva os pedidos da página de teste ao banco, como a API do Supabase levaria: com o papel e a sessão de quem pediu."""

    def __init__(self):
        run = ['docker', 'exec', '-i', NAME, 'sh', '-c', 'psql -U postgres -qAt prova 2>&1']
        self.psql = subprocess.Popen(run, stdin=subprocess.PIPE, stdout=subprocess.PIPE, encoding='utf-8')
        self.lock = threading.Lock()

    def __call__(self, name, body):
        quote = lambda v: "'" + (v if isinstance(v, str) else json.dumps(v)).replace("'", "''") + "'"
        args = ', '.join(f'{k} => {quote(v)}' for k, v in body['args'].items())
        who = body['who']
        with self.lock:
            self.psql.stdin.write(f"""insert into auth.users (id) values ('{who}') on conflict do nothing;
                begin; set local request.jwt.claims = '{{"sub":"{who}"}}'; set local role authenticated;
                select public.{name}({args}); commit;\n\\echo fim\n""")
            self.psql.stdin.flush()
            lines = []
            while (line := self.psql.stdout.readline().rstrip('\n')) != 'fim':
                lines.append(line)
        if len(lines) == 1 and not lines[0].startswith('ERROR'):
            return {'data': json.loads(lines[0]), 'error': None}
        return {'data': None, 'error': {'code': 'teste', 'message': ' '.join(lines)}}

    def close(self):
        self.psql.stdin.close()
        self.psql.wait()


def draw(name):
    """Um dos sorteios de tests/sync.test.html com este banco do outro lado. Devolve a falha, ou nada."""
    reports = queue.Queue()
    bridge = Bridge()
    server = pages.serve(reports, bridge)
    try:
        base = f'http://127.0.0.1:{server.server_address[1]}'
        report = pages.run_page(pages.find_browser(), base, f'tests/sync.test.html?banco=1&only={name}', reports)
    finally:
        server.shutdown()
        bridge.close()
    if not report:
        return f'sorteio {name}: não terminou'
    if report['failed'] or report['passed'] != 1:
        return f"sorteio {name}: {report['passed']} passaram; {report['failures']}"
    return None


def main():
    docker('rm', '-f', NAME)
    started = docker('run', '-d', '--rm', '--name', NAME, '--network', 'none', '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', 'postgres:15', '-c', 'fsync=off', '-c', 'synchronous_commit=off')
    if started.returncode:
        sys.exit(f'O Postgres não subiu: {started.stderr.strip()}')
    try:
        # A imagem sobe, configura e reinicia: só vale quando responde por TCP, o que ela não faz na primeira vez.
        for _ in range(60):
            if docker('exec', NAME, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres').returncode == 0:
                break
            time.sleep(0.5)
        fail = prove(''.join(p.read_text(encoding='utf-8') for p in sorted((HERE.parent / 'migrations').glob('*.sql'))))
        if not fail:
            # Um aparelho com a rede caindo, e três ao mesmo tempo. Cada um com o seu navegador e a sua ligação ao banco.
            with concurrent.futures.ThreadPoolExecutor() as pool:
                fail = next(filter(None, pool.map(draw, ['^um%20aparelho%20s%C3%B3', *(f'^tr%C3%AAs%20aparelhos&de={n}' for n in (0, 200, 400))])), None)
    finally:
        docker('rm', '-f', NAME)
    if fail:
        sys.exit(f'FALHOU: {fail}')
    print('Banco: tudo certo')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
