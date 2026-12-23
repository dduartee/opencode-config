---
name: dduartee--writing-runbooks
description: >-
  Use when the user asks for a runbook, an operational record, or a repeatable
  procedure - "runbook", "registra o passo a passo", "documenta essa operacao",
  "isso precisa ser repetivel", "como eu reverto isso" - and when a session
  turns into an operation someone else would have to repeat: deploy, migration,
  release, credential rotation, toolchain install, incident recovery. Invoking
  this skill always writes the file.
metadata:
  source: local
---

# Writing Runbooks

## Overview

Invocar esta skill **escreve o arquivo**. Sempre. Um runbook é o registro que
sobrevive à sessão: duas colunas — o que se esperava e o que aconteceu —
escritas em momentos diferentes. O `Esperado` antes de rodar, o `Realizado`
depois. Quem executa pela primeira vez segue o `Esperado`; quem chega depois
lê o `Realizado`.

Escrever o `Esperado` depois é o que transforma o arquivo em ficção.

## Onde o arquivo vive

Um teste só: **existe um `.git` na árvore onde a operação vive?**

- **Sim** → `<projeto>/docs/runbooks/<operacao>.md`, dentro do repositório da
  coisa que ela opera.
- **Não** → `~/Documents/00-materiais/<tema>/`.

Serviço de máquina não tem repositório: é o segundo caso, e o arquivo vai para
o material — **não para a pasta do serviço**, que é onde a tentação coloca. A
pasta do serviço guarda o serviço; o material guarda o registro.

Um runbook de migração fora do git não tem histórico e não entra em pull
request — perde o leitor que mais precisa dele.

## Os três estados do `Realizado`

| Estado | Como se escreve |
|---|---|
| Executado, saída registrada | a saída literal, colada |
| Executado, saída não arquivada | `concluído sem erro, saída não arquivada` |
| Não executado | o passo fica vazio, e o motivo vai em `Se não` |

Vazio significa **não rodou**. Rodou e ninguém anotou é um terceiro estado, e
sem ele o arquivo afirma que algo não aconteceu que aconteceu.

## Auditoria antes de fechar

O runbook fica fechado quando todo item passa. São os que quebram na prática:

- **Todo comando do `Rollback` aponta para um arquivo que existe?** Confira com
  `ls`. Rollback para script que não está no disco não é rollback.
- **O rollback é o estado inverso, não o estado em que já se está?** Reverter
  um rollout de 5% para 5% não reverte nada.
- **Todo caminho citado existe nesta máquina?** `/srv/...` num serviço que roda
  em outro host é documentação de outro ambiente.
- **O dump do passo anterior é o rollback?** Em Postgres,
  `pg_dumpall --globals-only` carrega o verifier da senha e o servidor aceita
  gravar verifier já hasheado. Sem ele, a rotação é irreversível.
- **Arquivo de credencial em `600`?** `644` com segredo `live` é o estado
  padrão errado.
- **A última etapa que reverte algo pode ficar para outro dia?** Desativar a
  credencial antiga no mesmo dia troca uma revogação gratuita — por nenhuma.

Audite também o que o briefing não pediu. Rollback que aponta para o passo
errado é o defeito que mais aparece e nenhum checklist de briefing cita.

## Onde encostar

- **Estrutura e exemplo completo:** `RUNBOOK-FORMAT.md`
- **Enquanto o runbook existe**, `dduartee--os-step-by-step` entrega um passo por vez. Ele
  não reescreve a estrutura — só alimenta o passo que está rodando.

## Common Mistakes

| Errada | Correção |
|---|---|
| Documentar só o que deu certo, porque pediram | O procedimento que o leitor executa muda de forma. Passar a etapa que falhou é pior que omitir: o próximo toma o mesmo erro sem saber |
| Preencher o `Esperado` com o que se espera que vá dar | É o único momento em que ele ainda pode estar errado de verdade |
| Deixar `Realizado` vazio para poupar linha | Vazio é afirmação. "Não rodou" é uma afirmação |
| Inventar a saída de um comando para o arquivo ficar bonito | `saída não arquivada` é uma informação. A saída inventada é uma mentira |
| `--rollout 0.05` como rollback de um rollout em 5% | Rollback é `--rollout 0` |