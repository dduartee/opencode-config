// Sidebar "git" — onde estou (repo/wt/branch) + como estou (sujeira, sync,
// operação pendente) + session id. Escopo B (spec via brainstorming 2026-10-01).
// Dados: 3 chamadas git (status v2 / git-dir / log -1) a cada 5s; diretório da
// sessão via client.session.get, fallback process.cwd().
import { Plugin } from "@opencode/plugin/tui"
import { createSignal } from "solid-js"
import { execFile } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { parseStatus, detectOp, parseLog, buildCard, type GitState, type CardLine } from "./lib"

const OP_FILES = ["rebase-merge", "rebase-apply", "MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "BISECT_LOG"]

function run(cwd: string, args: string[]): Promise<string> {
  return new Promise((res) =>
    execFile("git", args, { cwd, timeout: 4000, maxBuffer: 1_000_000 }, (e, out) => res(e ? "" : out)),
  )
}

function repoAt(dir: string): boolean {
  try {
    fs.statSync(path.join(dir, ".git"))
    return true
  } catch {
    return false
  }
}

async function collect(dir: string): Promise<GitState | null> {
  if (!repoAt(dir)) {
    const s = parseStatus("")
    s.inRepo = false
    return s
  }
  const status = await run(dir, ["status", "--porcelain=v2", "--branch", "--show-stash"])
  const s = parseStatus(status)
  if (!s.inRepo) return null // git falhou transitório — mantém estado anterior
  const gitDir = (await run(dir, ["rev-parse", "--absolute-git-dir"])).trim()
  if (gitDir) {
    try {
      s.op = detectOp(fs.readdirSync(gitDir))
    } catch {
      /* git-dir ilegível */
    }
  }
  try {
    s.wt = fs.statSync(path.join(dir, ".git")).isFile()
  } catch {
    /* ignore */
  }
  s.last = parseLog(await run(dir, ["log", "-1", "--format=%h|%s|%cr"]))
  return s
}

export default Plugin.define({
  id: "git.sidebar",
  setup(context) {
    const [state, setState] = createSignal<GitState | null>(null)
    const [dir, setDir] = createSignal<string | null>(null)
    let currentSid = ""
    let disposed = false

    const refresh = async () => {
      const d = dir()
      if (!d) return
      const st = await collect(d)
      if (!disposed && st) setState(st)
    }

    // Fonte do "onde estou": context.location.directory = o mesmo diretório que o
    // footer do opencode exibe (projeto da instância). session.get falhou nos2
    // shapes empiricamente (via=none no probe) — não é fonte confiável.
    const loc = (context as unknown as { location?: { directory?: string } }).location
    const resolvedDir = loc?.directory || process.cwd()
    setDir(resolvedDir)
    void refresh()

    const timer = setInterval(() => void refresh(), 5000)

    const remove = context.ui.slot({
      append: "sidebar.content",
      render: (args: Record<string, unknown>) => {
        const id = String(args?.session_id ?? args?.sessionID ?? "")
        if (id && id !== currentSid) currentSid = id
        const st = state()
        // Flat B (variante vencedora): sem Card/borda; renderiza as linhas do
        // buildCard na ordem (alerta → label bold → branch/sujeira/last).
        const lines: CardLine[] = st
          ? buildCard(st, currentSid || "-", dir() ?? "?")
          : [{ text: "git …", fg: "#64748b", bold: true }]
        return (
          <box flexDirection="column">
            {lines.map((l) => (
              <text fg={l.fg} bold={l.bold ?? false} selectable={false}>
                {l.text}
              </text>
            ))}
          </box>
        )
      },
    })

    return () => {
      disposed = true
      clearInterval(timer)
      remove()
    }
  },
})
