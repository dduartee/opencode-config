---
name: dduartee--javascript-modeling
description: Use when a human has to check a data model, a seed, or a business rule and prose would hide the mistake — several levels of indirection (type -> subtype -> entity), "what does each case resolve to", "how it is versus how it would be", or a reviewer asking to see the data itself.
metadata:
  source: local
---

# JavaScript Modeling

## Overview

A model that runs is checked; a model that is described is trusted. When the
data has paths a reader would have to trace by hand, publish the data as
`const` and the paths as `Map`, then let a function compute the answer.

## When to Use

- Several indirections: `entity -> subtype -> type -> animal`.
- The question is per case: "para cada tipo de animal", "para cada cliente".
- The question is a diff: what the defect did versus what the change does.
- A reviewer must verify a seed, a migration, or a query's effect on real rows.
- The data is small enough to paste (under ~40 rows).

Not for: a single lookup, a bug with one cause, or anything the reader will
copy into the app — there, show the real code.

## Shape

The answer starts with code. Copy this skeleton and fill it:

```js
// 1. tabelas: ids verbatim da fonte
const TIPOS_ANIMAL = [ /* { id, nome } */ ];
const ACOES = [ /* { id, nome, tipoAcao } */ ];
const INSUMOS = [ /* { id, nome, tipoInsumo, unidade } */ ];
const RECEITAS = [ /* { acao, insumo, qtd } */ ];

// 2. joins: um Map por caminho de FK, derivado das tabelas
const porId = xs => new Map(xs.map(x => [x.id, x]));
const animalDaAcao = new Map(/* acaoId -> tipoAnimalId */);
const animalDoInsumo = new Map(/* insumoId -> tipoAnimalId */);

// 3. leitor: computa, nunca literal
const leitor = caso => /* ... */;

// 4. os dois estados, mesma assinatura
const comoEra = caso => /* o defeito */;
const comoAgora = caso => /* o estado atual */;

// 5. um bloco de saída por caso nomeado pelo leitor
for (const caso of CASOS) console.log(/* ... */);

// 6. invariante: deve devolver []
const invariante = () => [ /* violações */ ];
console.log(invariante());
```

Four rules the skeleton cannot show:

- **ids verbatim** — from the source, gaps included; never invent a row.
- **one literal per fact** — every FK path is a `Map` derived from the table it
  points at, so no id appears twice.
- **computed, never asserted** — the per-case answer comes out of the functions;
  a hand-built table is the failure.
- **invariant pasted** — both the call and its result, in the answer.

Prose goes after the code: three sentences at most, and only what the code
cannot say — the recommendation and what must be decided. Concise applies to
the prose; a shorter answer is a shorter model, not a table about one.

## Self-check

- `const` tables and at least one derived `Map`? 
- `comoEra` and `comoAgora` with the same signature?
- a computed result for every case the reader named?
- the invariant call and its result, pasted?
- prose under three sentences?

A table of results with no code fails: those rows were computed in your head,
and the reader cannot recompute them.

## Example

```js
const TIPOS_ACAO = [{ id: 1, tipoAnimal: 1 }, { id: 3, tipoAnimal: 3 }];
const TIPOS_INSUMO = [{ id: 1, tipoAnimal: 1 }, { id: 5, tipoAnimal: 3 }];
const ACOES = [{ id: 3, nome: 'Vitaminas', tipoAcao: 3 }];
const INSUMOS = [
  { id: 4, tipoInsumo: 1, nome: 'Vitamina ADE', unidade: 'ml' },
  { id: 14, tipoInsumo: 5, nome: 'Vitamina ADE Suíno', unidade: 'ml' },
];
const RECEITAS = [{ acao: 3, insumo: 4, qtd: 5 }];  // insumo de corte em ação de suíno

const animalDaAcao = new Map(ACOES.map(a =>
  [a.id, TIPOS_ACAO.find(t => t.id === a.tipoAcao).tipoAnimal]));
const animalDoInsumo = new Map(INSUMOS.map(i =>
  [i.id, TIPOS_INSUMO.find(t => t.id === i.tipoInsumo).tipoAnimal]));

const comoAgora = animal => ACOES
  .filter(a => animalDaAcao.get(a.id) === animal)
  .map(a => RECEITAS
    .filter(r => r.acao === a.id && animalDoInsumo.get(r.insumo) === animal)
    .map(r => INSUMOS.find(i => i.id === r.insumo).nome)
    .join(', ') || 'sem insumo padrão');

console.log(comoAgora(3));  // ['sem insumo padrão']

const invariante = () => RECEITAS
  .filter(r => animalDoInsumo.get(r.insumo) !== animalDaAcao.get(r.acao));
console.log(invariante());  // [{ acao: 3, insumo: 4, qtd: 5 }]
```

A receita `(3, 4)` aponta para insumo de corte, então nunca aparece para o
suíno: falta um insumo de suíno, não um filtro melhor.

## Common Mistakes

| Mistake | Fix |
|---|---|
| Writing the per-case answer by hand (`Corte: [Aftosa]`) | Compute it from the tables; the computation is the answer |
| A comparison table instead of the model | The table is the run output, produced by the code, not by you |
| A second literal repeating a foreign key | A `Map` derived from the table it points at |
| Prose restating what the code already shows | Cut it; keep the recommendation |
| Model in the app's language out of habit | Classes hide the data; the point is data you can see |
| Importing the app's classes | Standalone: must run with `node` |
