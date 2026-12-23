// Pure helpers for the sys-stats sidebar: parsing /proc and formatting.
// No TUI/OpenCode imports, so it is testable with plain bun/node.

export type CpuSample = { busy: number; total: number }
export type MemStats = { totalKB: number; usedKB: number; availableKB: number; pct: number }

export const C = {
  head: "#38bdf8",
  dim: "#9ca3af",
  dim2: "#6b7280",
  ok: "#3ecf6d",
  warn: "#f5c542",
  bad: "#ff5f5f",
} as const

/** Cor por faixa de uso: verde < 50, amarelo < 75, vermelho >= 75. */
export function hue(pct: number): string {
  if (pct >= 75) return C.bad
  if (pct >= 50) return C.warn
  return C.ok
}

const clampPct = (pct: number) => Math.max(0, Math.min(100, pct))

/**
 * Primeira linha "cpu ..." do /proc/stat. `busy` exclui idle + iowait;
 * `total` soma user..steal (ignora guest, que já está em user/nice).
 */
export function parseCpuStat(content: string): CpuSample | undefined {
  const line = content.split("\n").find((l) => l.startsWith("cpu "))
  if (!line) return undefined
  const nums = line
    .trim()
    .split(/\s+/)
    .slice(1)
    .map((n) => Number(n))
  if (nums.length < 5 || nums.some((n) => !Number.isFinite(n))) return undefined
  const [user, nice, system, idle, iowait, irq = 0, softirq = 0, steal = 0] = nums
  const total = user + nice + system + idle + iowait + irq + softirq + steal
  const busy = total - idle - iowait
  return { busy, total }
}

/** % de CPU entre duas amostras (delta). Sem amostra anterior: 0. */
export function cpuPercent(prev: CpuSample | undefined, cur: CpuSample): number {
  if (!prev) return 0
  const total = cur.total - prev.total
  const busy = cur.busy - prev.busy
  if (total <= 0) return 0
  return clampPct((busy / total) * 100)
}

const memField = (content: string, name: string): number | undefined => {
  const m = content.match(new RegExp(`^${name}:\\s+(\\d+)\\s*kB`, "m"))
  return m ? Number(m[1]) : undefined
}

/** Memória usada = MemTotal - MemAvailable (fallback Free+Buffers+Cached). */
export function parseMeminfo(content: string): MemStats | undefined {
  const totalKB = memField(content, "MemTotal")
  if (totalKB === undefined || totalKB <= 0) return undefined
  const availableKB =
    memField(content, "MemAvailable") ??
    (memField(content, "MemFree") ?? 0) +
      (memField(content, "Buffers") ?? 0) +
      (memField(content, "Cached") ?? 0)
  const usedKB = Math.max(0, totalKB - availableKB)
  return { totalKB, usedKB, availableKB, pct: clampPct((usedKB / totalKB) * 100) }
}

/** KB → "13.9G" / "512M" (1 casa decimal em G). */
export function humanKB(kb: number): string {
  if (kb >= 1024 * 1024) return `${(kb / (1024 * 1024)).toFixed(1)}G`
  if (kb >= 1024) return `${Math.round(kb / 1024)}M`
  return `${Math.round(kb)}K`
}

/** Linha de uso de RAM: "13.9/16.0G". */
export function memText(m: MemStats): string {
  return `${humanKB(m.usedKB)}/${humanKB(m.totalKB)}`
}

/** "cpu" alinhado e % com sinal: " 61%". */
export function pctText(pct: number): string {
  return `${String(Math.round(clampPct(pct))).padStart(3)}%`
}

// ---------- degradê da barra: verde -> amarelo -> vermelho ----------

const GRADIENT = [C.ok, C.warn, C.bad] as const

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a)
  const [br, bg, bb] = hexToRgb(b)
  const ch = (x: number, y: number) => Math.round(x + (y - x) * t)
  return `#${[ch(ar, br), ch(ag, bg), ch(ab, bb)].map((v) => v.toString(16).padStart(2, "0")).join("")}`
}

/**
 * Cor do degradê em `t` (0..1): verde na ponta esquerda, amarelo no meio,
 * vermelho na direita. `t` é clampado.
 */
export function gradientAt(t: number): string {
  const x = Math.max(0, Math.min(1, t))
  if (x <= 0.5) return mix(GRADIENT[0], GRADIENT[1], x * 2)
  return mix(GRADIENT[1], GRADIENT[2], (x - 0.5) * 2)
}

// ---------- processos (top 1 CPU / RAM) ----------

export type ProcStat = { pid: number; name: string; ticks: number; rssPages: number }

/**
 * `/proc/<pid>/stat`: nome entre parênteses (pode conter espaços/parênteses),
 * utime/stime (campos 14/15) e rss em páginas (campo 24).
 */
export function parsePidStat(content: string): Omit<ProcStat, "pid"> | undefined {
  const open = content.indexOf("(")
  const close = content.lastIndexOf(")")
  if (open < 0 || close <= open) return undefined
  const name = content.slice(open + 1, close)
  const rest = content.slice(close + 2).trim().split(/\s+/)
  if (rest.length < 22) return undefined
  const utime = Number(rest[11])
  const stime = Number(rest[12])
  const rssPages = Number(rest[21])
  if (![utime, stime, rssPages].every(Number.isFinite)) return undefined
  return { name, ticks: utime + stime, rssPages }
}

/** Maior consumo de CPU no delta, como % da máquina inteira (0..100). */
export function pickTopCpu(
  prev: ReadonlyMap<number, number>,
  cur: ProcStat[],
  totalDelta: number,
): { name: string; pid: number; pct: number } | undefined {
  if (totalDelta <= 0) return undefined
  let best: { name: string; pid: number; pct: number } | undefined
  for (const p of cur) {
    const before = prev.get(p.pid)
    if (before === undefined) continue
    const delta = p.ticks - before
    if (delta <= 0) continue
    const pct = (delta / totalDelta) * 100
    if (!best || pct > best.pct) best = { name: p.name, pid: p.pid, pct }
  }
  return best
}

/** Processo com maior RSS. */
export function pickTopMem(
  cur: ProcStat[],
  pageKB = 4,
): { name: string; pid: number; rssKB: number } | undefined {
  let best: { name: string; pid: number; rssKB: number } | undefined
  for (const p of cur) {
    const rssKB = p.rssPages * pageKB
    if (!best || rssKB > best.rssKB) best = { name: p.name, pid: p.pid, rssKB }
  }
  return best
}



