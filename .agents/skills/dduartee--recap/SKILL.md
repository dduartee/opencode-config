---
name: dduartee--recap
description: Escreve um recap da sessão atual na sidebar do OpenCode. Use quando o usuário pedir "recap", "recapitulação", "o que está acontecendo", "não sei o que está sendo feito", "atualiza o sidebar", "resumo da sessão", "me atualiza", ou quando o agente perceber que o usuário perdeu o contexto. Gera intenção, objetivo, o que falta e o que foi feito, e salva via recap_write.
metadata:
  source: local
---

# Recap da sessão (sidebar)

## Quando usar

- O usuário pede explicitamente um recap / recapitulação / "o que está acontecendo".
- O usuário diz que não sabe o que está sendo feito, perdeu o contexto, ou quer ser atualizado.
- Antes de uma pausa longa, ou ao retomar trabalho, para deixar o sidebar atualizado.
- Sempre que o usuário disser que "não sabe o que está acontecendo".

## O que fazer

1. Releia o contexto da sessão (mensagens recentes, arquivos tocados, commits, tarefas pendentes).
2. Escreva um recap curto **em Markdown**, com as seções abaixo:
   - `## Intenção`: o que o usuário quer alcançar.
   - `## Objetivo`: o resultado esperado.
   - `## Feito`: passos concluídos (commits, arquivos, decisões), em bullets.
   - `## Falta`: pendências e próximos passos que **o agente pode executar**, em bullets.
   - `## Ações do usuário` (opcional): o que só o usuário pode fazer (reiniciar o TUI, testar no aparelho). Estes itens não viram botões.
3. Escreva cada bullet de `Falta` como uma **ação curta e executável**. O sidebar transforma cada item em um botão de follow-up: o usuário clica e o agente recebe o item como prompt. Exemplo: "Provar o sheet do leitor no aparelho".
4. Use os recursos de Markdown que o sidebar renderiza:
   - `code` para arquivos, tools, comandos e identificadores (ex.: `recap_write`, `tui.tsx`).
   - **negrito** para termos-chave (ex.: **sidebar**, **sessão**, **plugin**).
   - `- ` para listas. Não escreva parágrafos longos.
   - O sidebar mostra os **2 últimos itens de Feito** e o contador de `Falta`. O popup mostra o recap completo.
5. Salve com a tool `recap_write` (namespace `recap`), passando o texto em `text`. O `session_id` pode ser omitido (detectado automaticamente).
6. Responda ao usuário de forma curta confirmando que o recap foi salvo no sidebar.

## Exemplo de recap

```markdown
## Intenção
Fechar as estranhezas de UX do CtrlAnimal (tickets 01-07).

## Objetivo
Implementar e provar cada ticket no aparelho.

## Feito
- Ticket 06 (`b845817`) fechado e provado.
- Ticket 07 (`c93c680`) fechado e provado.
- **614 testes** verdes.

## Falta
- Decidir o gate do brinco sem `blur`.
- Revisar o ticket 07 e corrigir o que faltar.

## Ações do usuário
- Autorizar o `push` dos commits locais.
- Provar o sheet do leitor no aparelho.
```

## Padrão de escrita: ASD-STE100 em português claro

O recap deve seguir o padrão ASD-STE100 (Simplified Technical English) adaptado para português claro. Regras:

- **Uma ideia por frase.** Frases curtas, no máximo ~20 palavras.
- **Voz ativa.** "O agente salvou o recap", não "o recap foi salvo pelo agente".
- **Palavras simples e comuns.** Evite jargão, siglas não explicadas e termos técnicos obscuros. Se precisar de um termo técnico, explique-o na primeira ocorrência.
- **Sem ambiguidade.** Evite "isso", "aquilo", "o mesmo" quando a referência não for óbvia. Repita o nome.
- **Um verbo de ação por instrução.** "Salve o arquivo e feche o editor" → duas frases.
- **Tempos verbais consistentes.** Use presente para o estado atual e passado para o que já foi feito.
- **Sem negações duplas.** "Não é impossível" → "é possível".
- **Listas e rótulos claros.** Use os rótulos: Intenção, Objetivo, Feito, Falta.
- **Sem floreios.** Sem adjetivos vazios ("incrível", "ótimo") e sem metáforas.

## Regras

- Seja conciso: o sidebar é estreito; prefira linhas curtas.
- Não invente fatos: só o que está na sessão.
- Se não houver contexto suficiente, pergunte ao usuário antes de escrever.
- Use `recap_clear` apenas se o usuário pedir para limpar.
- Cada bullet de `Falta` vira um botão: escreva uma ação que o agente possa executar sozinho, sem depender de contexto implícito.
- O que só o usuário pode fazer vai em `## Ações do usuário`, não em `Falta`.
- O usuário pode não saber o que está acontecendo: explique em uma frase o que você vai fazer antes de escrever.
- Escreva o recap em português claro seguindo o padrão ASD-STE100 (ver seção acima).