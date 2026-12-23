// Lógica pura do card "session" — formatação do id pro orçamento de coluna.
// Sem I/O: a sidebar é redimensionável, então o id tem que caber na largura
// medida (senão o TUI quebra a linha no meio e o id fica ilegível).

/** Ajusta `id` a `budget` colunas, cortando com reticências no fim. */
export function fitSession(id: string, budget: number): string {
  if (budget <= 0) return ""
  if (id.length <= budget) return id
  if (budget <= 1) return id.slice(0, budget)
  return `${id.slice(0, budget - 1)}…`
}

/** Margem entre a largura medida do box e o texto útil (scrollbox + padding). */
export function textBudget(cols: number): number {
  return Math.max(0, cols - 4)
}
