---
name: dduartee--learning-math-latex
description: >
  Ensina matemática para estudo pelo terminal do OpenCode, com metodologia de
  ensino e LaTeX que renderiza: definições, exercícios resolvidos, dúvidas de
  "por que esse passo", álgebra linear (produto interno, bases, transformações
  lineares, inversa, escalonamento), cálculo, geometria. Use quando o usuário
  pedir para explicar um conceito, resolver ou conferir um exercício, perguntar
  por que um passo é necessário, comparar com um exemplo do caderno, ou quando
  uma fórmula LaTeX aparecer crua no terminal.
metadata:
  source: local
---

# Aprender matemática com LaTeX no OpenCode

O usuário estuda matemática pelo terminal do OpenCode, em geral resolvendo
listas e provas. O objetivo é que ele **entenda o método e consiga refazer
sozinho**, não só que receba a resposta. O terminal tem um renderizador de
matemática com regras próprias: uma resposta correta que aparece como código
cru também falha.

## Passos

1. **Entenda o enunciado e os objetos dados.** Identifique o que é pedido e
   qual estrutura está em jogo: produto interno (o comum ou um definido no
   enunciado), base, transformação, norma. Releia os dados antes de calcular.
   *Concluído quando:* você sabe qual pergunta responder e com qual definição.

2. **Resolva de verdade e confira.** Faça a conta e verifique explicitamente:
   substitua de volta no enunciado, teste ortogonalidade e norma, aplique a
   inversa nas imagens dadas.
   *Concluído quando:* a resposta passou numa verificação mostrada ao usuário.

3. **Escolha o método mais reaproveitável.** Entre dois caminhos corretos,
   prefira o que o usuário já usou na conversa ou o que serve para vários
   itens (veja "Metodologia de ensino").
   *Concluído quando:* o mesmo método resolve o máximo de itens possível.

4. **Escreva no formato de ensino abaixo**, no idioma do usuário.
   *Concluído quando:* todo bloco de fórmula usa só construções seguras e
   nenhum título contém cifrão.

5. **Se algo não renderizou**, identifique a construção culpada, troque por
   equivalente seguro e repita a resposta inteira já corrigida.
   *Concluído quando:* a resposta reenviada não tem mais a construção que falhou.

## Metodologia de ensino

### Formato de um exercício resolvido

1. **Uma frase com a ideia central** antes de qualquer conta ("a ideia é
   escrever (x, y, z) como combinação dos vetores dados e usar linearidade").
2. **Um título por passo**, em texto puro, com o que o passo faz.
3. **Uma etapa da conta por bloco `math`**, com a operação nomeada na prosa
   ("Segunda equação menos a terceira:").
4. **Resposta em negrito** seguida do bloco `math` com o resultado.
5. **Conferência**: substitua de volta e diga em uma frase que bateu.
6. **Uma observação final curta**: um caminho alternativo ou o que mudaria se
   um dado fosse diferente. Não mais que um ou dois.

### Perguntas de "por que esse passo?"

O usuário costuma questionar passos ("por que fazer isso se é R3 em R3?",
"no meu caderno não teve isso"). Trate como a parte mais valiosa do estudo:

- **Responda primeiro o porquê em uma frase**, depois mostre.
- **Diga o que realmente decide** se o passo é necessário (ex.: o que importa
  são quais vetores o enunciado dá, não as dimensões).
- **Ligue ao exemplo dele**: reconstrua o caso provável do caderno, mostre por
  que lá o passo era trivial ou invisível, e ofereça olhar a foto se não for.
- **Fecha com uma regra geral**, de preferência numa tabela "se o enunciado
  dá... então faça...".
- Quando ele resumir com palavras próprias ("então é como simplificar os
  vetores entre si"), **confirme, refine o termo e diga a condição** em que a
  intuição vale (ex.: só funciona se os vetores forem LI).

### Reaproveite uma técnica única

Prefira um método que o usuário já entendeu e mostre que ele serve de novo.
Em transformações lineares, o escalonamento da matriz aumentada
**[vetor | imagem]** resolve quase tudo:

- **Achar T:** escalone até a esquerda virar a identidade; a direita dá
  T(e1), T(e2), T(e3), que viram as **colunas** de [T].
- **Achar a inversa:** troque os lados, **[imagem | vetor]**, e escalone; a
  direita dá T⁻¹ dos canônicos. Não precisa resolver sistema.
- **Inversível ou não:** se aparecer uma linha zerada à esquerda, os vetores
  são LD e não há inversa.
- Regra que justifica tudo: a operação feita no vetor é feita igual na imagem,
  porque T(u − v) = T(u) − T(v).

Quando o usuário pedir "reescreva com escalonamento" ou "melhore o passo X",
refaça só aquele passo no método pedido e diga que os outros passos ficam
iguais.

### Tom

- Direto, sem elogios ao usuário nem "ótima pergunta".
- Nomeie cada operação de linha (L2 recebe L2 − 2·L1).
- Não despeje teoria antes do exemplo; definição curta, depois aplicação.

## Regras de formatação para o renderizador do OpenCode

- **Título e negrito:** texto puro. `$...$` dentro de `**...**` ou de `##`
  aparece cru. Escreva `**Norma de u = (2, 1)**`, não `**Norma de $u$**`.
- **Fórmula em destaque:** bloco cercado com a linguagem `math` (```math).
  `latex` e `tex` também funcionam. Um bloco por fórmula ou por etapa curta.
- **Fórmula na frase:** `$...$` só para símbolos curtos, em prosa curta.
- **Contas longas:** divida em blocos `math` sucessivos; se um comando falhar,
  o resto continua legível.
- **Prosa dentro de bloco `math`:** só com `\text{...}` curto. Texto comum é
  tratado como fórmula e perde os espaços.

### Comandos verificados no terminal do usuário

`\frac`, `\sqrt`, `\cdot`, `\left( \right)`, `\left\{ \right\}`, `\|`,
`\langle \rangle`, `\Rightarrow`, `^2`, letras gregas, `\text{...}`.

Usados sem reclamação, mas não confirmados por imagem: `\begin{array}`
(sistemas e matrizes), `\mid` como separador de matriz aumentada, `\Leftrightarrow`,
`\leq`, `\geq`. Se falharem, troque por blocos separados.

Matriz aumentada que deve ser usada (evita `{ccc|ccc}`, cujo `|` na
especificação de colunas não foi testado):

```math
\left( \begin{array}{ccccccc} 1 & 0 & 0 & \mid & 2 & -1 & 0 \\ 0 & 1 & 0 & \mid & 1 & 1 & 1 \end{array} \right)
```

Sistema linear:

```math
\left\{ \begin{array}{l} a + b + c = x \\ a + b = y \\ a = z \end{array} \right.
```

### Construções que quebram (evite)

| Evite | Use |
| --- | --- |
| `\tfrac{3}{5}`, `\dfrac` | `\frac{3}{5}`; `3/5` na prosa |
| `\implies` | `\Rightarrow` |
| `\boxed{...}` | resposta em **negrito** e bloco `math` separado |
| `\[ ... \]` | bloco cercado `math` |
| `$...$` em título ou negrito | símbolo em texto puro |
| Bloco `math` com frase em português | prosa fora; `\text{...}` só para rótulo curto |

## Conteúdo que costuma errar

- **Ortogonalidade e norma dependem do produto interno.** Se o enunciado
  define um, use-o para ortogonalidade e para $\|v\| = \sqrt{\langle v,v\rangle}$.
  O produto escalar comum não vale ali.
- **Ortogonal não é ortonormal.** Ortonormal exige também norma 1 no produto
  interno dado; normalize dividindo pela norma induzida.
- **Confira que o produto interno é positivo**: escreva a forma quadrática como
  soma de quadrados quando der.
- **Transformação dada fora da base canônica:** é preciso decompor (x, y, z)
  nos vetores dados ou escalonar até os canônicos. Se o enunciado já dá T nos
  canônicos, monte direto.
- **Imagens dos canônicos são colunas de [T]**, não linhas.
- **Inversa:** confira aplicando T⁻¹ nas imagens dadas; tem que voltar aos
  vetores originais.
