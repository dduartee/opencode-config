# Runbook — formato

Estrutura do arquivo. Cabeçalho diz o escopo e o risco; cada passo diz o que
faz, o que se espera, o que aconteceu e como sair se der errado.

```markdown
# <Operação: o que muda, em uma linha>

Escopo:       <alvo exato — host, banco, serviço, faixa>
Data:         <quando>
Executado por: <quem>
Reversível:   <sim | parcial | não — e por quê>
Dry-run:      <como testar antes de tocar o alvo>

---

## Passo 1 — <verbo no imperativo>

O que faz:  <uma linha. O efeito observável, não o comando.>

```bash
<comando>
```

**Esperado** — escrito antes de rodar
```
<saída que deve aparecer>
```

**Realizado**
```

Verificar:
```bash
<comando que falha se o passo não aconteceu>
```

Se não vier <X>: <o que significa, e o que fazer>. <Se o passo for
irreversível, diga isso aqui, não só no Rollback.>

---

## Passo N — ...

<mesma forma>

---

## Rollback

```bash
<comando, na ordem de desfazer>
```

O que o rollback **não** desfaz: <o que fica para trás mesmo depois dele>.
```

## Regras que o formato carrega

- **`Esperado` nunca é preenchido depois do passo rodar.** Se o passo já rodou
  e o campo está vazio, ele vira `saída não arquivada`, não uma expectativa.
- **`Realizado` vazio significa que o passo não rodou.** Se rodou e a saída não
  está arquivada, escreva isso — ver os três estados no `SKILL.md`.
- **`Verificar` é um comando que falha.** Um comando que imprime informação e
  sai com 0 não verifica nada.
- **O último `Se não` antes de uma etapa irreversível** carrega o risco em
  voz alta, no ponto em que o leitor vai decidir.
- **`Rollback` cita arquivos que existem.** Confira com `ls` antes de fechar.

## Nome do arquivo

O nome é o índice. Quem procura "como reverter o deploy de ontem" procura por
`rollback`, não por `release-2026-09-30`.

- Versionado: `docs/runbooks/<verbo>-<alvo>.md` — `migrar-billing-v3.md`,
  `rotacionar-credencial-gateway.md`
- Infra da máquina: `~/Documents/00-materiais/<tema>/` com `INDEX.md` na raiz
  ligando os arquivos