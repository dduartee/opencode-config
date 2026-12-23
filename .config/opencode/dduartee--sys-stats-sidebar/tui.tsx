// Sidebar "sys stats" — CPU e RAM do host, slot sidebar.content.
// Dados: /proc/stat (delta entre amostras) e /proc/meminfo. Sem dependências.
// Texto selectable={false}: <text> selecionável engole o clique (opentui#112).
import { Plugin } from "@opencode/plugin/tui"
import { For, createSignal } from "solid-js"
import { readFile } from "node:fs/promises"
import { readdirSync, readFileSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { cpus, hostname, loadavg, uptime } from "node:os"
import {
  C,
  cpuPercent,
  gradientAt,
  hue,
  humanKB,
  memText,
  parseCpuStat,
  parseMeminfo,
  parsePidStat,
  pickTopCpu,
  pickTopMem,
  pctText,
  type CpuSample,
  type MemStats,
  type ProcStat,
} from "./lib"

const REFRESH_MS = 1500
const PROC_MS = 3000
const BAR = 10

type TopCpu = { name: string; pid: number; pct: number }
type TopMem = { name: string; pid: number; rssKB: number }
type State = {
  cpu?: number
  mem?: MemStats
  error?: string
  procCpu?: TopCpu
  procMem?: TopMem
}

/** Páginas → KB, uma vez por sessão (getconf existe no Linux). */
function pageKB(): number {
  try {
    const n = Number(execFileSync("getconf", ["PAGESIZE"], { encoding: "utf8" }).trim())
    return Number.isFinite(n) && n > 0 ? n / 1024 : 4
  } catch {
    return 4
  }
}

const T = (props: { fg?: string; children: string }) => (
  <text fg={props.fg} selectable={false}>
    {props.children}
  </text>
)

/** % do processo: evita "0%" para uso pequeno mas não nulo. */
const procPct = (pct: number) => (pct > 0 && pct < 1 ? "<1%" : `${Math.round(pct)}%`)

// Barra em degradê verde → amarelo → vermelho, célula por célula.
// Uma <text> por célula (em vez de um <text> com <span>): o fg do <span> não
// estava colorindo os blocos no render real, e o preenchimento saía branco.
// Células preenchidas seguem o degradê na posição; o trilho vazio fica cinza.
const Bar = (props: { value: number; width?: number }) => {
  const pct = () => Math.max(0, Math.min(100, props.value))
  const w = () => Math.max(0, props.width ?? BAR)
  const filled = () => Math.round((pct() / 100) * w())
  const cells = () =>
    Array.from({ length: w() }, (_, i) => ({
      ch: i < filled() ? "█" : "░",
      fg: i < filled() ? gradientAt(w() <= 1 ? 0 : i / (w() - 1)) : C.dim2,
    }))
  return (
    <box flexDirection="row">
      <For each={cells()}>
        {(cell) => (
          <text fg={cell.fg} selectable={false}>
            {cell.ch}
          </text>
        )}
      </For>
    </box>
  )
}

function readStats(): Promise<{ stat: string; meminfo: string }> {
  return Promise.all([readFile("/proc/stat", "utf8"), readFile("/proc/meminfo", "utf8")]).then(
    ([stat, meminfo]) => ({ stat, meminfo }),
  )
}

export default Plugin.define({
  id: "sys-stats.sidebar",
  setup(context) {
    const [state, setState] = createSignal<State>({})
    let prevCpu: CpuSample | undefined
    let disposed = false
    const PG_KB = pageKB()

    const refresh = async () => {
      try {
        const { stat, meminfo } = await readStats()
        const cur = parseCpuStat(stat)
        const mem = parseMeminfo(meminfo)
        if (!cur || !mem) throw new Error("formato inesperado de /proc")
        const cpu = cpuPercent(prevCpu, cur)
        prevCpu = cur
        if (!disposed) setState((s) => ({ ...s, cpu, mem, error: undefined }))
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        if (!disposed) setState((s) => ({ ...s, error: message.slice(0, 80) }))
      }
    }

    // Top processos: lê /proc/<pid>/stat de todos (1 arquivo por pid, ~20ms)
    // a cada 3s. CPU por delta de ticks; RAM pelo campo rss (páginas).
    let procPrev = new Map<number, number>()
    let procPrevTotal: number | undefined

    const sampleProcs = () => {
      try {
        const statNow = parseCpuStat(readFileSync("/proc/stat", "utf8"))
        const pids = readdirSync("/proc").filter((p) => /^\d+$/.test(p))
        const cur: ProcStat[] = []
        for (const pid of pids) {
          try {
            const parsed = parsePidStat(readFileSync(`/proc/${pid}/stat`, "utf8"))
            if (parsed) cur.push({ pid: Number(pid), ...parsed })
          } catch {
            // processo morreu entre o readdir e o read: ignora
          }
        }
        const procMem = pickTopMem(cur, PG_KB)
        const procCpu =
          statNow && procPrevTotal !== undefined
            ? pickTopCpu(procPrev, cur, statNow.total - procPrevTotal)
            : undefined
        if (statNow) procPrevTotal = statNow.total
        procPrev = new Map(cur.map((p) => [p.pid, p.ticks]))
        if (!disposed) setState((s) => ({ ...s, procCpu, procMem }))
      } catch {
        // /proc indisponível: mantém a última leitura
      }
    }

    // Primeira leitura só fixa a base do delta; a segunda, 400ms depois,
    // já mostra um % real de CPU sem esperar o ciclo completo.
    void refresh()
    sampleProcs()
    const warmup = setTimeout(() => void refresh(), 400)
    const timer = setInterval(() => void refresh(), REFRESH_MS)
    const procTimer = setInterval(sampleProcs, PROC_MS)

    const openDetail = () => {
      const s = state()
      if (s.error || !s.mem) {
        context.ui.dialog.alert({ title: "sys stats", message: `erro: ${s.error ?? "sem dados"}` })
        return
      }
      const load = loadavg().map((n) => n.toFixed(2)).join("  ")
      const up = Math.floor(uptime())
      const days = Math.floor(up / 86400)
      const hours = Math.floor((up % 86400) / 3600)
      const mins = Math.floor((up % 3600) / 60)
      const lines = [
        `CPU:   ${pctText(s.cpu ?? 0)} de uso`,
        `RAM:   ${memText(s.mem)} (${pctText(s.mem.pct)})`,
        `Top CPU: ${s.procCpu ? `${s.procCpu.name} (${procPct(s.procCpu.pct)})` : "—"}`,
        `Top RAM: ${s.procMem ? `${s.procMem.name} (${humanKB(s.procMem.rssKB)})` : "—"}`,
        `Livre: ${humanKB(s.mem.availableKB)}`,
        `Carga: ${load}`,
        `Uptime: ${days}d ${hours}h ${mins}m`,
        `Cores: ${cpus().length}`,
      ]
      context.ui.dialog.alert({ title: `sys stats · ${hostname()}`, message: lines.join("\n") })
    }

    const remove = context.ui.slot({
      append: "sidebar.content",
      render: () => {
        const s = state()
        if (s.error) {
          return <text fg={C.warn} selectable={false}>{`sys stats: ${s.error}`}</text>
        }
        return (
          <box flexDirection="column" onMouseDown={openDetail}>
            <text fg={C.head} bold={true} selectable={false}>{`sys ● ${hostname()}`}</text>
            <box flexDirection="row">
              <T fg={hue(s.cpu ?? 0)}>{"cpu "}</T>
              <Bar value={s.cpu ?? 0} />
              <T fg={hue(s.cpu ?? 0)}>{` ${pctText(s.cpu ?? 0)}`}</T>
            </box>
            <text fg={C.dim2} selectable={false}>
              {s.procCpu ? `  ↳ ${s.procCpu.name} ${procPct(s.procCpu.pct)}` : "  ↳ —"}
            </text>
            <box flexDirection="row">
              <T fg={hue(s.mem?.pct ?? 0)}>{"ram "}</T>
              <Bar value={s.mem?.pct ?? 0} />
              <T fg={hue(s.mem?.pct ?? 0)}>{` ${pctText(s.mem?.pct ?? 0)}`}</T>
              <T fg={C.dim}>{`  ${s.mem ? memText(s.mem) : "—"}`}</T>
            </box>
            <text fg={C.dim2} selectable={false}>
              {s.procMem ? `  ↳ ${s.procMem.name} ${humanKB(s.procMem.rssKB)}` : "  ↳ —"}
            </text>
          </box>
        )
      },
    })

    return () => {
      disposed = true
      remove()
      clearTimeout(warmup)
      clearInterval(timer)
      clearInterval(procTimer)
    }
  },
})
