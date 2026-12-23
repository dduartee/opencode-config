// Lógica de apresentação (pura, testável) do card "OpenCode Go" — flat B.
// A camada de dados (cookies/API) fica no tui.tsx; aqui só formatação.

export type Meter = { pct: number; resetSec: number; usedUSD?: number; limitUSD?: number }
export type Rate = { pctPerMin: number; minsToLimit?: number; alert: boolean }
export type Full = {
  plan?: string
  fetchedAt?: string
  endsAt?: string
  useBalance?: boolean
  modelCount?: number
  rolling?: Meter
  weekly?: Meter
  monthly?: Meter
}

export const C = {
  head: "#38bdf8",
  dim: "#9ca3af",
  dim2: "#6b7280",
  ok: "#3ecf6d",
  warn: "#f5c542",
  bad: "#ff5f5f",
} as const

export function hue(pct: number): string {
  if (pct >= 75) return C.bad
  if (pct >= 50) return C.warn
  return C.ok
}

export const pctOf = (m?: Meter) => (m ? Math.round(m.pct) : 0)
export const flag = (m?: Meter) => (m && m.pct >= 75 ? " 🔥" : "")
export const money = (v?: number) => (v === undefined ? "—" : `$${v.toFixed(2).replace(/\.00$/, "")}`)

export function age(iso?: string, now = Date.now()): string {
  return iso ? `${Math.max(0, Math.round((now - Date.parse(iso)) / 60_000))}min` : "?"
}

export function dateBR(iso?: string): string {
  return iso ? new Date(iso).toLocaleDateString("pt-BR") : "?"
}

export function humanReset(sec: number): string {
  if (sec < 3600) return `${Math.max(1, Math.round(sec / 60))}m`
  if (sec < 86400) return `${Math.floor(sec / 3600)}h${Math.round((sec % 3600) / 60)}m`
  return `${Math.floor(sec / 86400)}d${Math.round((sec % 86400) / 3600)}h`
}

export function humanMins(m: number): string {
  const t = Math.max(1, Math.round(m))
  if (t < 60) return `~${t}min`
  const h = Math.floor(t / 60)
  if (h >= 24) return `~${Math.floor(h / 24)}d${h % 24}h`
  return `~${h}h${t % 60}m`
}

export function rateText(r?: Rate): string {
  if (!r) return "↗ sem histórico (quer 10min)"
  const dir = r.pctPerMin >= 0 ? "↗" : "↘"
  const rate = `${dir}${Math.abs(r.pctPerMin).toFixed(2)}%/min`
  if (r.minsToLimit === undefined) return `${rate} · estável`
  return r.alert ? `${rate} · limite ${humanMins(r.minsToLimit)} ⚠` : `${rate} · limite ${humanMins(r.minsToLimit)}`
}

/** Flat B: label da seção — `OpenCode Go ● Go` (sem moldura). */
export function labelLine(d: Full): string {
  return `OpenCode Go ● ${d.plan ?? "Go"}`
}

/** Flat B: `100% $30/$30 🔥` — % alinhado, $ depois. */
export function rowMeta(m?: Meter): string {
  return `${String(pctOf(m)).padStart(3)}% ${money(m?.usedUSD)}/${money(m?.limitUSD)}${flag(m)}`
}

export const ROWS = [
  ["5h", "rolling"],
  ["wk", "weekly"],
  ["mo", "monthly"],
] as const satisfies ReadonlyArray<readonly [string, "rolling" | "weekly" | "monthly"]>

/**
 * Flat B: meta única dim = taxa + idade da leitura. NÃO inclui nº de modelos:
 * a linha estourava ~50 col e quebrava em 2 linhas na sidebar real (46 col) —
 * o nº de modelos vive no dialog de detalhe.
 */
export function metaLine(d: Full, rate?: Rate, now = Date.now()): string {
  return [rateText(rate), `↻${age(d.fetchedAt, now)}`].join(" · ")
}

/** Linha de alerta 5h ≥75 (usada no toast). */
export function alertText(m?: Meter, now = Date.now()): string {
  return `janela 5h em ${pctOf(m)}% — reseta em ${humanReset(m?.resetSec ?? 0)}`
}

/** Detalhe (dialog) — 2 linhas por medidor (largura fixa do dialog.alert). */
export function detailText(d: Full, rate?: Rate, now = Date.now()): string {
  const line = (name: string, m?: Meter): string[] => {
    if (!m) return [`${name}: —`]
    const pct = Math.round(m.pct)
    const filled = Math.round((pct / 100) * 40)
    const bars = "█".repeat(filled) + "░".repeat(40 - filled)
    const reset = m.resetSec > 0 ? `resets em ${humanReset(m.resetSec)}` : ""
    const usd = m.usedUSD !== undefined ? `$${m.usedUSD.toFixed(2)}/$${m.limitUSD?.toFixed(2)}` : ""
    const l2 = [usd, reset].filter(Boolean).join(" · ")
    return [`${name.padEnd(8)} ${bars} ${pct}%`, ...(l2 ? [`         ${l2}`] : [])]
  }
  const head = [
    `Plano: ${d.plan ?? "Go"}${d.endsAt ? ` · renova ${dateBR(d.endsAt)}` : ""}`,
    d.useBalance !== undefined ? `Use balance: ${d.useBalance ? "on" : "off"}` : "",
    d.modelCount !== undefined ? `Modelos no plano: ${d.modelCount}` : "",
    rateText(rate),
    "",
  ].filter(Boolean)
  return [...head, ...line("Rolling", d.rolling), ...line("Weekly", d.weekly), ...line("Monthly", d.monthly), "",
    `Atualizado: ${d.fetchedAt ? new Date(d.fetchedAt).toLocaleString("pt-BR") : "?"}`].join("\n")
}