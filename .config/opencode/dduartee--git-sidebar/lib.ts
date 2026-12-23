// Lógica pura do card git da sidebar — zero I/O, testável sem Solid.
// Fonte de dados: `git status --porcelain=v2 --branch --show-stash`,
// `git log -1` e listagem do git-dir (marcadores de operação).

export type GitState = {
  inRepo: boolean
  branch: string | null
  shortSha: string | null
  detached: boolean
  hasUpstream: boolean
  upstream: string | null
  ahead: number
  behind: number
  staged: number
  unstaged: number
  untracked: number
  conflicts: number
  stash: number
  op: "rebase" | "merge" | "cherry-pick" | "revert" | "bisect" | null
  wt: boolean
  last: { hash: string; subject: string; age: string } | null
}

export type CardLine = { text: string; fg: string; bold?: boolean }

const C = {
  head: "#38bdf8",
  dim: "#64748b",
  ok: "#22c55e",
  warn: "#f5c542",
  bad: "#ef4444",
} as const

const emptyState = (): GitState => ({
  inRepo: false,
  branch: null,
  shortSha: null,
  detached: false,
  hasUpstream: false,
  upstream: null,
  ahead: 0,
  behind: 0,
  staged: 0,
  unstaged: 0,
  untracked: 0,
  conflicts: 0,
  stash: 0,
  op: null,
  wt: false,
  last: null,
})

export function parseStatus(stdout: string): GitState {
  const s = emptyState()
  if (!stdout.trim()) return s
  s.inRepo = true
  let oid: string | null = null
  let head: string | null = null

  for (const line of stdout.split("\n")) {
    if (line.startsWith("# branch.oid ")) oid = line.slice(13).trim()
    else if (line.startsWith("# branch.head ")) head = line.slice(13).trim()
    else if (line.startsWith("# branch.upstream ")) {
      s.hasUpstream = true
      s.upstream = line.slice(18).trim()
    } else if (line.startsWith("# branch.ab ")) {
      const m = /\+(\d+) -(\d+)/.exec(line)
      if (m) {
        s.ahead = Number(m[1])
        s.behind = Number(m[2])
      }
    } else if (line.startsWith("# stash ")) s.stash = Number(line.slice(8).trim()) || 0
    else if (line.startsWith("u ")) s.conflicts++
    else if (line.startsWith("? ")) s.untracked++
    else if (line.startsWith("1 ") || line.startsWith("2 ")) {
      const xy = line.slice(2, 4)
      if (xy[0] !== ".") s.staged++
      if (xy[1] !== "." && xy[1] !== " ") s.unstaged++
    }
  }

  if (head === "(detached)" || head === null) {
    s.detached = true
    s.branch = null
    s.shortSha = oid ? oid.slice(0, 7) : null
  } else {
    s.branch = head
  }
  return s
}

const OPS: Array<[string[], GitState["op"]]> = [
  [["rebase-merge", "rebase-apply"], "rebase"],
  [["MERGE_HEAD"], "merge"],
  [["CHERRY_PICK_HEAD"], "cherry-pick"],
  [["REVERT_HEAD"], "revert"],
  [["BISECT_LOG"], "bisect"],
]

export function detectOp(gitdirFiles: string[]): GitState["op"] {
  for (const [names, op] of OPS) {
    if (names.some((n) => gitdirFiles.includes(n))) return op
  }
  return null
}

export function parseLog(line: string): GitState["last"] {
  const t = line.trim()
  if (!t) return null
  const parts = t.split("|")
  if (parts.length < 3) return null
  return {
    hash: parts[0],
    subject: parts.slice(1, -1).join("|"),
    age: parts[parts.length - 1],
  }
}

function repoName(dir: string): string {
  const clean = dir.replace(/\/+$/, "")
  const i = clean.lastIndexOf("/")
  return i >= 0 ? clean.slice(i + 1) : clean
}

/** Flat B (variante vencedora): label bold `git · repo[ wt]`, sem ▸ e sem session;
 * branch com @upstream (nome real), sujeira crua, último commit dim. */
export function buildCard(s: GitState, sessionID: string, dir: string): CardLine[] {
  const lines: CardLine[] = []

  if (!s.inRepo) {
    lines.push({ text: `git · sem repo (fora do git)`, fg: C.dim, bold: true })
    return lines
  }

  if (s.op) {
    lines.push({ text: `⚠ ${s.op} em andamento — não troque de branch`, fg: C.bad })
  }

  const wt = s.wt ? " wt" : ""
  lines.push({ text: `git · ${repoName(dir)}${wt}`, fg: C.head, bold: true })

  const where = s.detached ? `detached@${s.shortSha ?? "?"}` : (s.branch ?? "?")
  const up = !s.detached && s.hasUpstream && s.upstream ? `@${s.upstream}` : ""
  let sync: string
  if (!s.hasUpstream) sync = "⌂ sem upstream"
  else {
    const parts: string[] = []
    if (s.ahead > 0) parts.push(`↑${s.ahead}`)
    if (s.behind > 0) parts.push(`↓${s.behind}`)
    sync = parts.join(" ")
  }
  let branchLine = `${where}${up}${sync ? ` ${sync}` : ""}`
  if (branchLine.length > 44) branchLine = `${branchLine.slice(0, 43)}…`
  const branchFg = s.behind > 0 ? C.warn : s.detached ? C.warn : C.ok
  lines.push({ text: branchLine, fg: branchFg })

  const clean =
    s.staged === 0 && s.unstaged === 0 && s.untracked === 0 && s.stash === 0 && s.conflicts === 0
  if (clean) {
    lines.push({ text: `+0 *0 ?0 ⚑0 · limpo ✓`, fg: C.ok })
  } else {
    let d = `+${s.staged} *${s.unstaged} ?${s.untracked} ⚑${s.stash}`
    if (s.conflicts > 0) d += ` ✖${s.conflicts}`
    lines.push({ text: d, fg: s.conflicts > 0 ? C.bad : C.warn })
  }

  if (s.last) {
    const subject = s.last.subject.length > 18 ? `${s.last.subject.slice(0, 18)}…` : s.last.subject
    lines.push({ text: `last ${s.last.hash} ${subject} · ${s.last.age}`, fg: C.dim })
  }

  return lines
}
