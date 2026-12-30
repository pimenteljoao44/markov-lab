"""Mostra só as explicações de uma cópia do caderno: as entregas, que podem ter dado de trabalho, nunca são impressas.

python -X utf8 ler.py <arquivo>          lista os nomes e o tamanho de cada explicação
python -X utf8 ler.py <arquivo> <nome>   mostra uma
"""
import json
import sys

RUIM = 'Não consegui ler as explicações desta cópia. Guarde uma nova: botão "Guardar cópia", na página Hoje.'


def explicacoes(caminho):
    """{ nome: texto }. Qualquer nível pode vir estragado: a página exporta o que está guardado, sem consertar."""
    try:
        with open(caminho, encoding='utf-8-sig') as arquivo:
            copia = json.load(arquivo)
        if not isinstance(copia, dict) or copia.get('format') != 'caderno-ia':
            sys.exit('Este arquivo não é uma cópia do caderno.')
        # Cada chave guarda um texto com JSON dentro, do jeito que estava no navegador.
        guardado = copia.get('data', {}).get('trilha:v1')
        if guardado is None:
            return {}
        notas = json.loads(guardado).get('notes') or {}
        return {nome: texto.strip() for nome, texto in notas.items() if isinstance(texto, str) and texto.strip()}
    except FileNotFoundError:
        sys.exit('Não achei esse arquivo. Confira o caminho.')
    except (OSError, ValueError, AttributeError, TypeError):
        sys.exit(RUIM)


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
