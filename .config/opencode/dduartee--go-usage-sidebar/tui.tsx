// Sidebar "OpenCode Go usage" — slot sidebar.content.
// FASE COMPARAÇÃO: variantes A/B/C + extras (rate %/min, spark, $, modelos, toast).
// Dados: API do console direto (microCents → $); fallback: binário opencode-go-usage.
// Histórico: context.storage.store (disco, sincroniza entre instâncias TUI).
// Cookies: ~/.config/opencode-go-usage/{auth,console_session} (permissão 600).
import { Plugin } from "@opencode/plugin/tui"
import { createSignal } from "solid-js"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { existsSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { Progress } from "../ui-kit/components"
import {
  labelLine,
  rowMeta,
  metaLine,
  detailText,
  alertText,
  hue,
  pctOf,
  age,
  rateText,

  C,
  type Meter,
  type Full,
  type Rate,
} from "./lib"

const exec = promisify(execFile)

const BIN = join(homedir(), ".local", "bin", "opencode-go-usage")
const COOKIE_DIR = join(homedir(), ".config", "opencode-go-usage")
const AUTH_FILE = join(COOKIE_DIR, "auth")
const CONSOLE_FILE = join(COOKIE_DIR, "console_session")
const WORKSPACE = "wrk_01KQQY7Z5THQJXYTHS2BYWJ87B"
const REFRESH_MS = 60_000
const BAR = 10
const RATE_WINDOW_MS = 10 * 60_000
const HISTORY_MS = 24 * 60 * 60_000
const HISTORY_MAX = 400

type Sample = { t: number; p: number }
type State = { data?: Full; rate?: Rate; error?: string }

// Texto sempre selectable=false: <text> selecionável engola mouse (opentui#112).
const T = (props: { fg?: string; children: string }) => (
  <text fg={props.fg} selectable={false}>
    {props.children}
  </text>
)

// ---------- detalhe (dialog: ctrl+g / clique) ----------

// ---------- variantes de design ----------

type Ctx = { theme: { text: { base: string } } }

// Flat B (variante vencedora): label bold + 1 linha por janela + meta única dim.
// Sem Card/moldura; clique no bloco abre o dialog de detalhe (mesmo do design B).
function card(d: Full, _ctx: Ctx, rate?: Rate, _samples: Sample[] = [], onClick?: () => void) {
  const rows = [
    ["5h", d.rolling],
    ["wk", d.weekly],
    ["mo", d.monthly],
  ] as const
  return (
    <box flexDirection="column" onMouseDown={onClick}>
      <text fg={C.head} bold={true} selectable={false}>{labelLine(d)}</text>
      {rows.map(([label, m]) => (
        <box flexDirection="row" key={label}>
          <T fg={hue(pctOf(m))}>{`${label} `}</T>
          <Progress value={pctOf(m)} width={BAR} />
          <T fg={hue(pctOf(m))}>{` ${rowMeta(m)}`}</T>
        </box>
      ))}
      <T fg={rate?.alert ? C.bad : C.dim}>{metaLine(d, rate)}</T>
    </box>
  )
}

function readCookie(name: string): string {
  const file = name === "auth" ? AUTH_FILE : CONSOLE_FILE
  if (!existsSync(file)) return ""
  return readFileSync(file, "utf8").trim()
}

type RawMeters = {
  fiveHour?: { resetsAt?: string; limitMicroCents?: string; usedMicroCents?: string }
  week?: { resetsAt?: string; limitMicroCents?: string; usedMicroCents?: string }
  month?: { resetsAt?: string; limitMicroCents?: string; usedMicroCents?: string }
}

// Rota primária: API do console (traz microCents → $, renovação, useBalance).
async function fetchApi(): Promise<Full> {
  const auth = readCookie("auth")
  const con = readCookie("console_session")
  if (!auth) throw new Error("cookies pendentes (auth)")
  const cookie = [auth && `auth=${auth}`, con && `__Host-console_session=${con}`].filter(Boolean).join("; ")
  const headers = { cookie, "x-org-id": WORKSPACE }
  const [st, md] = await Promise.all([
    fetch("https://opencode.ai/console/api/go/status", { headers, signal: AbortSignal.timeout(15_000) }).then((r) => {
      if (!r.ok) throw new Error(`status http ${r.status}`)
      return r.json() as Promise<Record<string, any>>
    }),
    fetch("https://opencode.ai/zen/go/v1/models", { headers, signal: AbortSignal.timeout(15_000) })
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, any>>) : null))
      .catch(() => null),
  ])
  const m = st?.access?.meters as RawMeters | undefined
  if (!m) throw new Error("payload sem meters")
  const now = Date.now()
  const conv = (x?: RawMeters["fiveHour"]): Meter | undefined => {
    if (!x) return
    const limit = Number(x.limitMicroCents ?? 0) / 1e8
    const used = Number(x.usedMicroCents ?? 0) / 1e8
    const resetSec = x.resetsAt ? Math.max(0, (Date.parse(x.resetsAt) - now) / 1000) : 0
    return { pct: limit > 0 ? (used / limit) * 100 : 0, resetSec, usedUSD: used, limitUSD: limit }
  }
  return {
    rolling: conv(m.fiveHour),
    weekly: conv(m.week),
    monthly: conv(m.month),
    plan: "Go",
    fetchedAt: new Date().toISOString(),
    endsAt: st?.access?.endsAt as string | undefined,
    useBalance: st?.useBalance as boolean | undefined,
    modelCount: Array.isArray(md?.data) ? md.data.length : undefined,
  }
}

// Fallback: binário (só % — sem $, sem extras).
async function fetchCli(): Promise<Full> {
  if (!existsSync(BIN)) throw new Error("bin ausente: ~/.local/bin/opencode-go-usage")
  if (!existsSync(AUTH_FILE)) throw new Error("cookies pendentes (auth)")
  const env: Record<string, string | undefined> = { ...process.env, OPENCODE_WORKSPACE: WORKSPACE }
  const con = readCookie("console_session")
  if (con) env.OPENCODE_CONSOLE_COOKIE = con
  const { stdout } = await exec(BIN, ["-cookie-file", AUTH_FILE, "-json"], {
    env: env as NodeJS.ProcessEnv,
    timeout: 20_000,
  })
  const j = JSON.parse(stdout) as {
    rolling?: { percent: number; reset_in_sec: number }
    weekly?: { percent: number; reset_in_sec: number }
    monthly?: { percent: number; reset_in_sec: number }
    plan?: string
    fetched_at?: string
  }
  const conv = (x?: { percent: number; reset_in_sec: number }): Meter | undefined =>
    x && { pct: x.percent, resetSec: x.reset_in_sec }
  return { rolling: conv(j.rolling), weekly: conv(j.weekly), monthly: conv(j.monthly), plan: j.plan, fetchedAt: j.fetched_at }
}

// ---------- rate (%/min sobre janela de 10min) ----------

// Reset de quota (janela 5h virou) = queda de % entre amostras. Dentro da
// mesma janela o % só sobe; qualquer queda grande = janela nova. Corta tudo
// antes da última queda pra taxa/spark não misturarem pré/pós-reset.
const RESET_DROP = 0.1
function afterReset(samples: Sample[]): Sample[] {
  let start = 0
  for (let i = 1; i < samples.length; i++) {
    if (samples[i].p < samples[i - 1].p - RESET_DROP) start = i
  }
  return start === 0 ? samples : samples.slice(start)
}

function computeRate(samples: Sample[], rolling?: Meter): Rate | undefined {
  const now = Date.now()
  const win = afterReset(samples.filter((s) => now - s.t <= RATE_WINDOW_MS && now - s.t <= HISTORY_MS))
  if (win.length < 2) return
  const first = win[0]
  const last = win[win.length - 1]
  const dtMin = (last.t - first.t) / 60_000
  if (dtMin < 1) return
  const pctPerMin = (last.p - first.p) / dtMin
  const minsToLimit = pctPerMin > 0 && last.p < 100 ? (100 - last.p) / pctPerMin : undefined
  const alert = minsToLimit !== undefined && rolling !== undefined && minsToLimit < rolling.resetSec / 60
  return { pctPerMin, minsToLimit, alert }
}

// ---------- detalhe (dialog: ctrl+g / clique) ----------
function detailFor(s: State): string {
  if (s.error) return `erro: ${s.error}`
  if (!s.data) return "sem dados"
  return detailText(s.data, s.rate)
}

// ---------- variantes de design ----------

// ---------- plugin ----------

export default Plugin.define({
  id: "go-usage.sidebar",
  setup(context) {
    const [state, setState] = createSignal<State>({ error: "carregando..." })

    // Histórico global: storage.store (disco, sync entre instâncias) + espelho
    // em memória como fallback se o store falhar.
    type History = { samples: Sample[] }
    let memSamples: Sample[] = []
    let storeGet: (() => History) | undefined
    let storeSet: ((fn: (d: History) => void) => unknown) | undefined
    try {
      const [h, u] = context.storage.store("go-usage-history", { initial: { samples: [] as Sample[] } })
      storeGet = typeof h === "function" ? (h as () => History) : () => (h as History)
      storeSet = u as (fn: (d: History) => void) => unknown
    } catch {
      storeGet = undefined
    }

    const trim = (arr: Sample[]): Sample[] => {
      const cutoff = Date.now() - HISTORY_MS
      return arr.filter((s) => s.t >= cutoff).slice(-HISTORY_MAX)
    }

    const getSamples = (): Sample[] => {
      try {
        const v = storeGet?.()
        if (v && Array.isArray(v.samples) && v.samples.length >= memSamples.length) return trim(v.samples)
      } catch {
        /* fallback mem */
      }
      return trim(memSamples)
    }

    const pushSample = (s: Sample) => {
      memSamples = trim(afterReset([...memSamples, s]))
      try {
        void Promise.resolve(
          storeSet?.((d) => {
            d.samples = trim(afterReset([...(d.samples ?? []), s]))
          }),
        )
      } catch {
        /* store indisponível — memória mantém */
      }
    }

    const refresh = async () => {
      try {
        const data = await fetchApi().catch((e) => {
          if (existsSync(BIN)) return fetchCli()
          throw e
        })
        if (data.rolling) pushSample({ t: Date.now(), p: data.rolling.pct })
        const rate = computeRate(getSamples(), data.rolling)
        setState({ data, rate })
      } catch (err) {
        const e = err as { stderr?: string; message?: string }
        const msg = (e.stderr || e.message || "erro desconhecido").trim()
        setState({ error: msg.slice(0, 90) })
      }
    }

    void refresh()
    const timer = setInterval(() => void refresh(), REFRESH_MS)

    // Dialog de detalhe — aberto por ctrl+g E por clique no sidebar.
    const openDetail = () =>
      context.ui.dialog.alert({ title: "OpenCode Go usage", message: detailFor(state()) })

    // keymap.layer() só dentro do render do slot app (Keymap.Provider nasce no mount).
    let disposeLayer: (() => void) | undefined
    const removeApp = context.ui.slot({
      append: "app",
      render: () => {
        const layer = context.keymap.layer(() => ({
          mode: "global" as const,
          commands: [
            {
              id: "go-usage.detail",
              title: "Go usage — detalhe das janelas",
              group: "Go",
              bind: "ctrl+g",
              palette: true,
              slash: { name: "go-usage" },
              enabled: () => true,
              suggested: true,
              run: () => openDetail(),
            },
          ],
          bindings: ["go-usage.detail"],
        }))
        if (typeof layer === "function") disposeLayer = layer
        return null
      },
    })

    // Toast ao iniciar sessão se janela 5h ≥75% (uma vez por sessão).
    let toastedFor: string | undefined
    const maybeToast = (sessionID?: string) => {
      const m = state().data?.rolling
      const pct = pctOf(m)
      if (sessionID && sessionID !== toastedFor && pct >= 75) {
        toastedFor = sessionID
        void context.ui.toast.show({
          title: "OpenCode Go",
          message: alertText(m),
          duration: 6000,
        })
      }
    }

    const remove = context.ui.slot({
      append: "sidebar.content",
      render: (args: { sessionID?: string }) => {
        maybeToast(args?.sessionID)
        const s = state()
        if (s.error || !s.data) {
          return (
            <text fg="#f5c542" selectable={false} onMouseDown={openDetail}>
              {`Go usage: ${s.error ?? "sem dados"}`}
            </text>
          )
        }
        // Flat B: o próprio bloco é o hint (clique abre o dialog); a linha extra
        // "clique = detalhe · ctrl+g" saiu no flat (protótipo B).
        return card(s.data, context, s.rate, [], openDetail)
      },
    })

    return () => {
      remove()
      removeApp()
      clearInterval(timer)
      if (typeof disposeLayer === "function") disposeLayer()
    }
  },
})
