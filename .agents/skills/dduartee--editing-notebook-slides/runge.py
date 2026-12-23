#!/usr/bin/env python3
"""FIXO — não editar aqui. Copie para o projeto antes de adaptar.

Ferramentas do caderno Runge: checar, renderizar, preparar prévia visual.
Nunca escreve no .ipynb: executa em memória e converte para HTML.
"""
import os
import re
import subprocess
import sys
import urllib.request

os.environ["MPLBACKEND"] = "module://matplotlib_inline.backend_inline"

import nbformat
from nbclient import NotebookClient

PADRAO = "runge_feito.ipynb"
PORTA = 8137


def verificar(caminho):
    falhas = []
    nb = nbformat.read(caminho, as_version=4)
    nbformat.validate(nb)

    codigo = "\n".join("".join(c.source) for c in nb.cells if c.cell_type == "code")
    selecao = re.search(r"^\s*indice\s*=\s*(\d+)", codigo, re.M)
    if selecao is None:
        falhas.append("índice da função não encontrado")
    else:
        indice = int(selecao.group(1))
        if not 0 <= indice <= 6:
            falhas.append(f"índice {indice} fora da lista 0..6")

    for i, celula in enumerate(nb.cells):
        if celula.cell_type != "markdown":
            continue
        src = celula.source
        linhas = [l for l in src.splitlines() if l.strip()]
        prosa = re.sub(r"\$\$.*?\$\$", "", src, flags=re.S)
        prosa = re.sub(r"\$[^$]+\$", "", prosa)
        prosa = re.sub(r"[`*_#>|]", " ", prosa)
        if len(prosa.split()) > 80:
            falhas.append(f"célula {i}: {len(prosa.split())} palavras (teto 80)")
        if len(linhas) > 10:
            falhas.append(f"célula {i}: {len(linhas)} linhas (teto 10)")
        if "```" in src:
            falhas.append(f"célula {i}: bloco de código no markdown")
        if re.search(r"plt\.|subplots|fig,|\.show\(", src):
            falhas.append(f"célula {i}: código de plot no markdown")

    executado = nbformat.reads(nbformat.writes(nb), as_version=4)
    pasta = os.path.dirname(os.path.abspath(caminho)) or "."
    NotebookClient(executado, timeout=300, kernel_name="python3",
                   resources={"metadata": {"path": pasta}}).execute()

    figuras = sum(1 for c in executado.cells
                  for o in c.get("outputs", []) if o.output_type == "display_data")
    if figuras < 5:
        falhas.append(f"{figuras} figuras (esperadas 5)")

    linhas_tabela = []
    for celula in executado.cells:
        trechos = [o.text for o in celula.get("outputs", []) if o.output_type == "stream"]
        if any("E_n (uniforme)" in t for t in trechos):
            for t in trechos:
                linhas_tabela += t.splitlines()
    padrao = re.compile(r"^\s*(\d+)\s*\|\s*([\d.eE+-]+)\s*\|\s*([\d.eE+-]+)")
    pontos = [m for m in (padrao.match(l) for l in linhas_tabela) if m]
    if len(pontos) < 2:
        falhas.append("tabela de erro por grau não encontrada")
    else:
        uni_i, uni_f = (float(pontos[0].group(2)), float(pontos[-1].group(2)))
        cheb_i, cheb_f = (float(pontos[0].group(3)), float(pontos[-1].group(3)))
        if uni_f <= uni_i:
            falhas.append(f"Runge não apareceu: {uni_i:.2e} -> {uni_f:.2e}")
        if cheb_f >= cheb_i:
            falhas.append(f"Chebyshev não convergiu: {cheb_i:.2e} -> {cheb_f:.2e}")
        if cheb_f >= uni_f:
            falhas.append(f"Chebyshev não ganhou: {cheb_f:.2e} vs {uni_f:.2e}")

        finais = [c for c in executado.cells if c.cell_type == "markdown"]
        if finais:
            citados = [float(m.group(1)) * 10 ** int(m.group(2))
                       for m in re.finditer(r"(\d+(?:\.\d+)?)\\times10\^\{?(-?\d+)\}?",
                                            finais[-1].source)]
            esperados = [uni_i, uni_f, cheb_i, cheb_f]
            batidos = [any(abs(c - e) <= 0.1 * e for c in citados) for e in esperados]
            if sum(batidos) < 3:
                falhas.append("slide final cita números de outra função; esperados: "
                              + ", ".join(f"{e:.2e}" for e in esperados))

    if falhas:
        print("FALHA")
        for falha in falhas:
            print(" -", falha)
        return False
    print(f"OK — índice {selecao.group(1) if selecao else '?'}, "
          f"{figuras} figuras, slides dentro do limite")
    return True


def resolver_material(caminho):
    return os.path.abspath(os.environ.get("RUNGE_MATERIAL")
                           or os.path.dirname(os.path.abspath(caminho)) or ".")


def converter(caminho, material):
    subprocess.run([sys.executable, "-m", "nbconvert", "--to", "html",
                    "--embed-images", "--output-dir", material, caminho],
                   check=True, capture_output=True)


def servidor(material):
    try:
        urllib.request.urlopen(f"http://127.0.0.1:{PORTA}/", timeout=1)
        return
    except OSError:
        pass
    subprocess.Popen([sys.executable, "-m", "http.server", str(PORTA),
                      "--bind", "127.0.0.1", "--directory", material],
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                     start_new_session=True)
    print(f"servidor iniciado na porta {PORTA}")


def main():
    args = sys.argv[1:]
    acao = args[0] if args and args[0] in ("check", "render", "preview") else "check"
    caminho = next((a for a in args if a != acao), PADRAO)
    if not verificar(caminho):
        sys.exit(1)
    if acao == "check":
        return
    material = resolver_material(caminho)
    converter(caminho, material)
    nome = os.path.splitext(os.path.basename(caminho))[0] + ".html"
    print(f"HTML: {os.path.join(material, nome)}")
    if acao == "preview":
        servidor(material)
        print(f"Prévia: http://127.0.0.1:{PORTA}/{nome}")
        print("No Playwright: navegar, esperar MathJax, tirar screenshot e ler a imagem.")


if __name__ == "__main__":
    main()
