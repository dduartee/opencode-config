import { expect, test } from "bun:test"
import { fitSession, textBudget } from "./lib"

const ID = "ses_ebe297c6cffeic6p02RvlHh4J6" // 32 chars

test("id curto passa inteiro", () => {
  expect(fitSession("ses_123", 40)).toBe("ses_123")
  expect(fitSession(ID, 32)).toBe(ID)
})

test("id longo trunca com reticências dentro do orçamento", () => {
  const out = fitSession(ID, 20)
  expect(out.length).toBe(20)
  expect(out.endsWith("…")).toBe(true)
  expect(ID.startsWith(out.slice(0, -1))).toBe(true)
})

test("orçamento 0 ou negativo devolve vazio", () => {
  expect(fitSession(ID, 0)).toBe("")
  expect(fitSession(ID, -3)).toBe("")
})

test("orçamento 1 devolve um único caractere", () => {
  expect(fitSession(ID, 1)).toBe("s")
})

test("textBudget unknown/pequeno não fica negativo", () => {
  expect(textBudget(42)).toBe(38)
  expect(textBudget(2)).toBe(0)
})
