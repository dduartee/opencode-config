---
name: dduartee--editing-notebook-slides
description: Use when changing a Jupyter notebook's cells, markdown text, or rendered figures — including .ipynb edits with nbformat, slide-like explanations, and visual checks with screenshots.
metadata:
  source: local
---

# Editing notebook slides

## Overview

Um caderno é código executável mais slides. Toda mudança tem três saídas: células corretas, texto curto e figura conferida. `slide` é a palavra-âncora: cada markdown abre um slide, não um comentário de linha de código.

## Quando usar

- Pedido para editar, criar ou revisar um `.ipynb`.
- Texto de markdown sendo corrigido várias vezes pelo humano.
- Gráfico que pode estar desatualizado, com seleção de função deixada de teste, ou intervalo que corta o pico.
- Antes de converter para HTML ou tirar print do notebook.

## Regra rápida

| Ação | Forma |
|---|---|
| Editar células | Um script `nbformat` com patches por índice e `assert` no texto antigo. Nunca `sed` no JSON, nunca uma dezena de heredocs. |
| Markdown | Até 80 palavras de prosa e 10 linhas; uma ideia; explica a **função** ou o **resultado**, não a linha de código. Sem bloco de código, sem `plt.`. |
| Código de plot | Células separadas, adjacentes, sem markdown entre elas — o humano as minimiza. |
| Funções | Geradores com `append`, argumentos explícitos `(n, ini, fim)`, sem `return [... for ...]`. |
| Executar | `nbclient` em memória com `MPLBACKEND=module://matplotlib_inline.backend_inline`. Nunca editar outputs à mão. |
| Checar | Um script único: `nbformat.validate`, executar, contar figuras, medir o markdown e verificar o resultado numérico. |
| Conferir visual | Pedir permissão antes de screenshot; abrir a URL que o script imprime, esperar o MathJax assentar e olhar a imagem. |

## Script incluído

`runge.py` é fixo: **não editar aqui**. Para adaptar, copie para o projeto e edite a cópia.

Chame pelo interpretador do projeto, a partir da pasta do caderno:

`.venv/bin/python ~/.agents/skills/dduartee--editing-notebook-slides/runge.py preview runge_novo.ipynb`

Ações: `check` (padrão), `render`, `preview`. O HTML e a prévia vão para a pasta do caderno; para usar outra pasta, defina `RUNGE_MATERIAL`.

`editar.py` também é fixo: aplica `inserir`/`substituir`/`remover` por índice com `assert` de tipo, texto e ausência, lendo o trecho de um arquivo.

| Forma de editar | Quando usar |
|---|---|
| `editar.py` + `patch.json` | edições repetidas, mais de uma célula, ou quando os asserts precisam ser reutilizáveis |
| heredoc `nbformat` com `assert` | edição única e pequena; um comando, sem arquivos auxiliares |

As duas formas foram testadas na mesma cópia: geraram 20 células com fontes e saídas idênticas, e a checagem passou com 6 figuras.

## Critério de pronto

A checagem passa, as figuras esperadas existem, o HTML foi regenerado do notebook e a imagem renderizada foi efetivamente olhada. "O código rodou" não é pronto.

## Erros já vistos neste projeto

| Sintoma | Causa | Defesa |
|---|---|---|
| Apresentação mostra a função errada | índice de teste ficou no notebook entregue | conferir a seleção e os números do slide final contra a varredura executada, não contra um número fixo |
| Markdown com ~200 palavras | explicação linha a linha | contar palavras na checagem |
| Curva cortada no máximo | intervalo escolhido sem olhar o pico | centralizar no máximo e dimensionar pela meia-altura |
| HTML velho depois de editar | conversão sem reexecutar | renderizar de novo após cada mudança |
