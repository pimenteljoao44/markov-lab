"""Mostra só as explicações de uma cópia do caderno: as entregas, que podem ter dado de trabalho, nunca são impressas.

python -X utf8 ler.py <arquivo>          lista os nomes e o tamanho de cada explicação
python -X utf8 ler.py <arquivo> <nome>   mostra uma
"""
import json
import sys


def explicacoes(caminho):
    with open(caminho, encoding='utf-8') as arquivo:
        copia = json.load(arquivo)
    if copia.get('format') != 'caderno-ia':
        sys.exit('Este arquivo não é uma cópia do caderno.')
    # Cada chave guarda um texto com JSON dentro, do jeito que estava no navegador.
    trilha = json.loads(copia.get('data', {}).get('trilha:v1', '{}'))
    notas = trilha.get('notes') or {}
    return {nome: texto.strip() for nome, texto in notas.items() if isinstance(texto, str) and texto.strip()}


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    notas = explicacoes(sys.argv[1])
    if len(sys.argv) > 2:
        print(notas.get(sys.argv[2]) or 'Não há explicação com esse nome nesta cópia.')
    elif notas:
        for nome, texto in notas.items():
            print(f'{nome}: {len(texto)} caracteres')
    else:
        print('Nenhuma explicação escrita nesta cópia.')
