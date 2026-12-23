#!/usr/bin/env python3
"""FIXO — não editar aqui. Copie para o projeto antes de adaptar.

Aplica patches de células com asserts. Uso:

  python editar.py <caderno> <patch.json>

patch.json:
  {"assert_celulas": [{"indice": 17, "tipo": "code", "contem": "rotulos = {"}],
   "assert_ausente": ["com_polo"],
   "inserir": [{"indice": 18, "tipo": "code", "arquivo": "trecho.py"}],
   "substituir": [{"indice": 0, "tipo": "markdown", "arquivo": "novo.md"}]}
"""
import json
import sys

import nbformat
from nbformat.v4 import new_code_cell, new_markdown_cell


def celula_nova(item):
    texto = open(item["arquivo"], encoding="utf-8").read()
    fabrica = new_code_cell if item["tipo"] == "code" else new_markdown_cell
    return fabrica(texto)


def main():
    if len(sys.argv) != 3:
        sys.exit("Uso: python editar.py <caderno> <patch.json>")
    caderno, caminho_patch = sys.argv[1:3]
    patch = json.load(open(caminho_patch, encoding="utf-8"))
    nb = nbformat.read(caderno, as_version=4)

    for expect in patch.get("assert_celulas", []):
        i = expect["indice"]
        celula = nb.cells[i]
        assert celula.cell_type == expect["tipo"], f"célula {i}: tipo diferente"
        if "contem" in expect:
            assert expect["contem"] in celula.source, f"célula {i}: texto ausente"
    for texto in patch.get("assert_ausente", []):
        assert not any(texto in "".join(c.source) for c in nb.cells), f"já existe: {texto}"

    for item in patch.get("substituir", []):
        nb.cells[item["indice"]] = celula_nova(item)
    for item in patch.get("inserir", []):
        nb.cells.insert(item["indice"], celula_nova(item))
    for i in sorted(patch.get("remover", []), reverse=True):
        del nb.cells[i]

    nbformat.validate(nb)
    nbformat.write(nb, caderno)
    print("ok", len(nb.cells))


if __name__ == "__main__":
    main()
