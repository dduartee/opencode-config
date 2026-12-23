import { describe, expect, test } from "bun:test"
import { labelLine, rowMeta, metaLine, detailText, rateText, hue, alertText, type Full, type Meter } from "../lib"

const NOW = Date.parse("2026-10-01T12:00:00Z")
const meter = (p: Partial<Meter> = {}): Meter => ({ pct: 0, resetSec: 0, ...p })
const full = (d: Partial<Full> = {}): Full => ({ plan: "Go", fetchedAt: "2026-10-01T11:59:00Z", ...d })

describe("flat B", () => {
  test("label da seção: 'OpenCode Go ● Go'", () => {
    expect(labelLine(full())).toBe("OpenCode Go ● Go")
    expect(labelLine({})).toBe("OpenCode Go ● Go")
  })

  test("rowMeta alinha % e mostra $ usado/$ limite", () => {
    expect(rowMeta(meter({ pct: 100, usedUSD: 30, limitUSD: 30 }))).toBe("100% $30/$30 🔥")
  })

  test("rowMeta sem $ (fallback CLI só tem %) usa —", () => {
    expect(rowMeta(meter({ pct: 12.4 }))).toBe(" 12% —/—")
  })

  test("rowMeta <75% sem 🔥", () => {
    expect(rowMeta(meter({ pct: 10, usedUSD: 0, limitUSD: 12 }))).toBe(" 10% $0/$12")
  })

  test("metaLine: taxa + ↻idade (flat B — sem modelos, cabem numa linha)", () => {
    const rate = { pctPerMin: 0, minsToLimit: undefined, alert: false }
    expect(metaLine(full(), rate, NOW)).toBe("↗0.00%/min · estável · ↻1min")
  })

  test("metaLine NUNCA estoura 46 colunas (sidebar real)", () => {
    const rate = { pctPerMin: 0, minsToLimit: undefined, alert: false }
    const line = metaLine(full({ modelCount: 43 }), rate, NOW)
    expect(line.length).toBeLessThanOrEqual(46)
  })

  test("modelCount aparece no detail (não na meta)", () => {
    expect(detailText(full({ modelCount: 43 }), undefined, NOW)).toContain("Modelos no plano: 43")
  })

  test("metaLine sem rate: avisa que quer histórico", () => {
    expect(metaLine(full(), undefined, NOW)).toContain("sem histórico")
  })

  test("hue: verde <50, amarelo <75, vermelho ≥75", () => {
    expect(hue(10)).toBe("#3ecf6d")
    expect(hue(50)).toBe("#f5c542")
    expect(hue(75)).toBe("#ff5f5f")
  })

  test("rateText com limite em <60min vira alerta ⚠", () => {
    expect(rateText({ pctPerMin: 2, minsToLimit: 30, alert: true })).toContain("⚠")
  })
})

describe("detalhe (dialog) — renova/balance/reset", () => {
  const d = full({
    endsAt: "2026-10-12T00:00:00Z",
    useBalance: true,
    rolling: meter({ pct: 40, usedUSD: 4, limitUSD: 10, resetSec: 900 }),
    weekly: meter({ pct: 100, usedUSD: 30, limitUSD: 30, resetSec: 7200 }),
  })

  test("head traz plano + renova + use balance", () => {
    const t = detailText(d, undefined, NOW)
    expect(t).toContain("Plano: Go")
    expect(t).toMatch(/renova \d{2}\/\d{2}\/\d{4}/)
    expect(t).toContain("Use balance: on")
  })

  test("cada medidor ocupa 2 linhas (não estoura o dialog)", () => {
    const lines = detailText(d, undefined, NOW).split("\n")
    const rolling = lines.findIndex((l) => l.startsWith("Rolling"))
    expect(lines[rolling + 1].startsWith("         ")).toBe(true)
    expect(lines[rolling]).toContain("40%")
  })

  test("medidor ausente vira '—'", () => {
    expect(detailText(full(), undefined, NOW)).toContain("Monthly: —")
  })
})

describe("toast de janela 5h ≥75", () => {
  test("alertText com pct + reset", () => {
    expect(alertText(meter({ pct: 88, resetSec: 5400 }))).toBe("janela 5h em 88% — reseta em 1h30m")
  })
})
