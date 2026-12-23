---
name: dduartee--revisar-termos
description: Use when the user dislikes a word or term, asks for synonyms or another way to phrase a sentence, invokes /termo, or when a term looks invented, vague, colloquial, or out of the domain's technical vocabulary; also before adopting a new undefined domain term or when a term is marked unwanted in GLOSSARIO.md.
metadata:
  source: https://github.com/dduartee/revisar-termos
---

# Revisar termos e reescrever frases

Trocar uma palavra muda a frase e o conceito. O objetivo é substituir termos
vagos, inventados, coloquiais ou fora do registro por palavras claras, usuais e
adequadas ao domínio — sem mudar o sentido. O agente pensa com rigor, mas a
decisão é do usuário: **nenhuma troca acontece antes de o usuário escolher uma
opção concreta.**

## Regras invioláveis

1. **Oferta sempre, mesmo com pressa.** Toda alternativa traz: palavra, sentido
   ("no sentido de Z"), registro e domínio, frase real reescrita, ganho e
   risco. Entregue de 2 a 4 finalistas, uma marcada como recomendada. "Manter o
   atual" é sempre opção válida.
2. **Nunca aplique antes da escolha.** "Não me pergunta nada", "já troca",
   "tenho prova em 10 minutos", "aplica direto" não são escolha de uma opção.
   Só autorizam a aplicação: o usuário nomear a opção (ex.: "vértice") ou dizer
   explicitamente "aplica a recomendada" depois de ver a oferta.
   **Sem exceções:** não aplique "só a parte óbvia", não faça a "troca mais
   segura", não atualize o glossário antes, não pule as opções porque a
   resposta parece óbvia.
3. **Não invente nem aceite terminologia sem checar.** Verifique se o termo é
   consensual no domínio (documentação, norma, literatura, glossário do
   projeto). Se o usuário disser que um termo é inventado e ele não for, diga
   isso com franqueza e mostre onde ele é usado. Se não tiver certeza, diga que
   não tem certeza.
4. **A palavra sugerida pelo usuário é candidata, não ordem.** Se "tempo de
   espera" não servir ao sentido, ao registro ou ao glossário, mostre o
   problema e ofereça alternativas antes de aplicar. Nunca sobrescreva entrada
   existente do glossário por causa de uma ordem genérica.
5. **Entenda o sentido antes de propor.** Se o termo tem sentidos diferentes no
   projeto, separe a análise por sentido e não misture alternativas de sentidos
   diferentes. Se o sentido estiver ambíguo e mudar a resposta, pergunte qual é
   antes de escolher a palavra.
6. **Respeite o registro.** Texto técnico pede termo técnico; texto para
   usuário final pede termo usual; norma pede termo formal. Não deixe um texto
   simples pomposo nem um texto técnico coloquial.
7. **Se o termo está bom, diga e pare.** Só proponha troca quando houver ganho
   real de clareza ou precisão.
8. **Pense antes, não despeje o raciocínio.** Faça as etapas internamente; na
   resposta mostre só diagnóstico, opções e a pergunta.

## Passo a passo

### 1. Contexto e ocorrências

- Identifique a raiz do projeto (repositório git ou diretório atual).
- Leia `GLOSSARIO.md`, `AGENTS.md`, `README` e documentos do domínio, se
  existirem. Descubra o domínio e o registro pelos textos reais.
- Localize as ocorrências do termo na conversa relevante, em documentos e em
  código (incluindo `snake_case`, `camelCase` e plurais quando fizer sentido).
  Não varra o sistema inteiro; exclua `node_modules`, `.git`, `dist`, `.venv`.
- Anote onde aparece (arquivo:linha ou trecho) e quantas vezes. Se não houver
  ocorrências, use a palavra e o contexto que o usuário deu.
- **Rastreie a origem do termo** antes de propor qualquer troca:
  - Em repositório git, procure a primeira ocorrência com
    `git log --reverse -S "<termo>" --oneline --all` e confirme o arquivo e o
    commit com `git show` ou `git blame`. Registre arquivo, commit, autor e data
    da primeira introdução.
  - Sem git ou sem histórico, procure a menção mais antiga disponível em
    documentos, changelog, glossário ou histórico de issues. Se não encontrar,
    registre **"origem não identificada"** — não invente nem suponha um autor.
  - Relate a origem de forma neutra: o fato (onde e quando surgiu), sem julgar
    quem introduziu.

### 2. Sentido e diagnóstico

- Copie 2 a 5 trechos reais e diga em uma frase o que o termo significa em cada
  um.
- Classifique: **adequado**; **coloquial ou metafórico**; **inventado ou não
  consensual**; **impreciso ou vago**; **sobrecarregado**; **fora do registro**;
  **inconsistente com o glossário**.
- Se o glossário já tiver decisão sobre o termo, cite-a e diga se a oferta a
  confirma ou a contraria.

### 3. Alternativas

- Pense em várias candidatas de registros diferentes (técnico, formal,
  usual/descritivo); filtre para 2 a 4 finalistas, com uma recomendada.
- Para cada finalista, verifique:
  - **sentido**: carrega exatamente o sentido do trecho? Se serve a outro
    sentido, diga qual;
  - **existência no domínio**: é termo consolidado ou proposta descritiva? Se
    for técnico, diga em que área é consensual;
  - **frase reescrita**: a frase completa e natural, com a troca destacada;
  - **ganho e risco**: o que ganha em precisão/clareza e o que arrisca (soar
    formal demais, colidir com outro conceito, alongar a frase).
- Em código: mostre antigo → novo, respeite a convenção do projeto e liste os
  arquivos afetados; renomear identificador sem aprovação é proibido.
- Descarte candidata que só troca jargão por jargão, muda o sentido ou não cabe
  na frase.

### 4. Oferta (formato obrigatório)

```text
Termo: <palavra> — <N> ocorrências em <locais>
Origem: <arquivo, commit, autor e data da primeira ocorrência — ou "origem não identificada">
Sentido: <o que significa nos trechos reais>
Diagnóstico: <por que é ou não adequado ao domínio/registro>
Glossário: <decisão existente, se houver>

Opções:
A) **<palavra>** (recomendada) — no sentido de <Z>; registro <...>.
   Frase: "<frase reescrita>"
   Ganho: <...>. Risco: <...>.
B) **<palavra>** — no sentido de <Z>; registro <...>.
   Frase: "<frase reescrita>"
   Ganho: <...>. Risco: <...>.
C) Manter "<palavra>" — se <condição em que faz sentido manter>.

Qual você prefere?
```

- Faça **uma** pergunta final. Se o usuário puder combinar opções por sentido
  (escolher X num trecho e Y noutro), ofereça isso em vez de forçar uma só.
- Não escreva "apliquei" nem altere arquivo antes da resposta do usuário.

### 5. Depois da escolha

- Aplique somente a opção aprovada e no escopo aprovado. Se o usuário escolher
  outra opção ou pedir para manter, respeite sem insistir.
- Em prosa, reescreva as frases afetadas preservando sentido e tom. Em código,
  renomeie com cuidado, respeitando a convenção, e rode os testes ou
  verificações disponíveis.
- Atualize ou crie `GLOSSARIO.md` na raiz do projeto:

```markdown
## Termos

- **X** em vez de **Y** — quando significa **Z**. Registro: <...>.
```

  Registre uma linha por sentido; não duplique entradas. Substituir uma decisão
  anterior só depois de isso ser aprovado.

- Informe em poucas linhas: o que mudou e onde, o que foi mantido, o que foi
  registrado e o que não foi verificado (testes, busca completa).

## Quando o pedido é escrever texto novo

Se o usuário ditar ou pedir um texto novo contendo termo de domínio inventado,
vago ou marcado no glossário como indesejado, **não escreva o texto com esse
termo antes de revisar**. Ofereça opções para o termo (mesmo formato, adaptado)
e só escreva depois da escolha. A única exceção é o `GLOSSARIO.md` já registrar
o termo como preferido para aquele sentido.

## Exemplo — "bico" em matemática

Trecho: "o bico do polígono". "Bico" não é termo matemático consensual: é
metáfora coloquial. Se o sentido é "ponto onde duas arestas se encontram", a
opção técnica é **vértice** — "o vértice do polígono"; **encontro das arestas**
é a opção descritiva. Se o sentido é "ponta de um segmento": **extremidade**.
Se é "ponto agudo de uma curva": **cúspide** (só nesse sentido técnico). Se os
trechos misturarem sentidos, apresente as opções agrupadas por sentido e
pergunte qual se aplica antes de trocar.

## Proatividade controlada

Fora de uma revisão pedida, só interrompa para tratar termos quando:

- for introduzir um termo de domínio novo sem definição no projeto — ofereça 2
  ou 3 opções com sentido e frase, ou pergunte o sentido, antes de escrever;
- encontrar um termo que o `GLOSSARIO.md` marca como indesejado.

Nunca interrompa por palavra comum, nunca faça duas perguntas de termo seguidas;
"manter o atual" é sempre opção.

## Tabela de racionalizações

| Desculpa | Realidade |
|---|---|
| "O usuário mandou não perguntar / tem pressa" | A oferta é o produto; pressa não escolhe a palavra por ele. Só nomear a opção ou pedir "aplica a recomendada" autoriza. |
| "É óbvio que o termo certo é X" | Se é óbvio, mostrar 2 a 4 opções custa uma linha. Pular a oferta quebra a regra. |
| "O usuário já disse a palavra nova, então é só aplicar" | A palavra dele é candidata: confira sentido, registro e glossário antes. |
| "Já apliquei a parte segura e deixo o resto para depois" | Parcial ainda é aplicar sem aprovação. |
| "O termo é real, então está tudo certo" | Real no domínio errado ou no registro errado ainda é inadequado; e termo real pode contrariar o glossário. |
| "Vou atualizar o glossário agora para registrar" | Glossário só depois da escolha. |
| "Escrever direto economiza tempo" | Publicar termo inventado faz ele se espalhar; revise antes de escrever. |

## Red flags — pare

- Vontade de editar o arquivo antes de o usuário escolher uma opção.
- Pensar "não precisa perguntar, o certo é X".
- Aceitar "não me pergunta nada" como aprovação.
- Aplicar a palavra que o usuário sugeriu sem avaliar sentido e glossário.
- Sobrescrever `GLOSSARIO.md` no mesmo passo da troca.
- Escrever um termo inventado direto no texto porque o usuário ditou.
- Listar sinônimos soltos sem frase reescrita e sem sentido.

**Qualquer um destes: pare, volte para a oferta e espere a escolha.**
