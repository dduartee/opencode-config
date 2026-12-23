import { describe, expect, test } from "bun:test"
import { parseStatus, detectOp, parseLog, buildCard, type GitState } from "../lib"

const clean = (s: Partial<GitState> = {}): GitState => ({
  inRepo: true,
  branch: "main",
  shortSha: null,
  detached: false,
  hasUpstream: true,
  upstream: "origin/main",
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
  ...s,
})

const card = (s: GitState, sid = "ses_abc123") => buildCard(s, sid, "/x").map((l) => l.text).join("\n")

describe("parseStatus (porcelain v2)", () => {
  test("detached head sem upstream (caso worktree opencode)", () => {
    const out = ["# branch.oid 77572c3cb81917903aea9547b303126c394017a0", "# branch.head (detached)", ""].join("\n")
    const s = parseStatus(out)
    expect(s.inRepo).toBe(true)
    expect(s.detached).toBe(true)
    expect(s.branch).toBeNull()
    expect(s.shortSha).toBe("77572c3")
    expect(s.hasUpstream).toBe(false)
  })

  test("branch com upstream, ab +2 -1, stash 3", () => {
    const out = [
      "# branch.oid abcdef1234567890",
      "# branch.head feature/x",
      "# branch.upstream origin/feature/x",
      "# branch.ab +2 -1",
      "# stash 3",
      "",
    ].join("\n")
    const s = parseStatus(out)
    expect(s.branch).toBe("feature/x")
    expect(s.hasUpstream).toBe(true)
    expect(s.ahead).toBe(2)
    expect(s.behind).toBe(1)
    expect(s.stash).toBe(3)
  })

  test("conta staged/unstaged/untracked/conflitos dos registros 1/u/?", () => {
    const out = [
      "# branch.oid abc",
      "# branch.head main",
      "1 M. N... 100644 100644 aaaa bbbb staged.ts",
      "1 .M N... 100644 100644 cccc dddd unstaged.ts",
      "1 MM N... 100644 100644 eeee ffff both.ts",
      "? novo.txt",
      "u UU N... 100644 100644 100644 gggg hhhh iiii conflito.ts",
      "",
    ].join("\n")
    const s = parseStatus(out)
    expect(s.staged).toBe(2) // M. e MM
    expect(s.unstaged).toBe(2) // .M e MM
    expect(s.untracked).toBe(1)
    expect(s.conflicts).toBe(1)
  })

  test("fora de repo: stdout vazio", () => {
    const s = parseStatus("")
    expect(s.inRepo).toBe(false)
    expect(s.branch).toBeNull()
  })
})

describe("detectOp", () => {
  test.each([
    [["rebase-merge"], "rebase"],
    [["rebase-apply"], "rebase"],
    [["MERGE_HEAD"], "merge"],
    [["CHERRY_PICK_HEAD"], "cherry-pick"],
    [["REVERT_HEAD"], "revert"],
    [["BISECT_LOG"], "bisect"],
    [[], null],
  ])("%j -> %s", (files, op) => {
    expect(detectOp(files as string[])).toBe(op)
  })
  test("rebase vence merge (precedência)", () => {
    expect(detectOp(["MERGE_HEAD", "rebase-merge"])).toBe("rebase")
  })
})

describe("parseLog", () => {
  test("hash|subject|age", () => {
    expect(parseLog("77572c3|docs: spec do ui-kit|34 minutes ago")).toEqual({
      hash: "77572c3",
      subject: "docs: spec do ui-kit",
      age: "34 minutes ago",
    })
  })
  test("linha vazia -> null", () => {
    expect(parseLog("")).toBeNull()
  })
})

describe("buildCard (escopo B + session id)", () => {
  test("fora de repo: avisa, flat (sem ▸) e sem session", () => {
    const c = card(clean({ inRepo: false, branch: null }), "ses_deadbeef")
    expect(c).toContain("sem repo")
    expect(c).not.toContain("ses_deadbeef")
    expect(c.startsWith("git ·")).toBe(true)
  })

  test("alerta de operação é a PRIMEIRA linha e vermelha", () => {
    const lines = buildCard(clean({ op: "rebase" }), "ses_x", "/x")
    expect(lines[0].text).toContain("rebase")
    expect(lines[0].text.toLowerCase()).toContain("não troque")
    expect(lines[0].fg).toBe("#ef4444")
  })

  test("detached mostra hash @", () => {
    const c = card(clean({ branch: null, detached: true, shortSha: "77572c3" }))
    expect(c).toContain("detached@77572c3")
  })

  test("sync: ↑2 ↓1 presentes; sem upstream usa ⌂", () => {
    expect(card(clean({ ahead: 2, behind: 1 }))).toContain("↑2 ↓1")
    expect(card(clean({ hasUpstream: false }))).toContain("⌂ sem upstream")
  })

  test("limpeza visível (zeros NÃO escondidos — dor das issues VS Code)", () => {
    const c = card(clean())
    expect(c).toContain("+0")
    expect(c).toContain("*0")
    expect(c).toContain("limpo")
  })

  test("dirty counts: +1 *2 ?3 ⚑2 ✖1", () => {
    const c = card(clean({ staged: 1, unstaged: 2, untracked: 3, stash: 2, conflicts: 1 }))
    expect(c).toContain("+1 *2 ?3 ⚑2 ✖1")
    expect(c).not.toContain("limpo")
  })

  test("último commit: hash + subject truncado + idade", () => {
    const c = card(clean({ last: { hash: "77572c3", subject: "docs: spec/plan do ui-kit — emendas", age: "34 minutes ago" } }))
    expect(c).toContain("77572c3")
    expect(c).toContain("34 minutes ago")
    expect(c.length).toBeLessThan(400) // subject truncado, nada de estouro
  })

  test("worktree marca wt", () => {
    expect(card(clean({ wt: true }))).toContain("wt")
  })
})

describe("flat B (variante vencedora 2026-10-01)", () => {
  test("parseStatus captura o NOME do upstream", () => {
    const s = parseStatus("# branch.oid abc\n# branch.head main\n# branch.upstream origin/main\n# branch.ab +1 -0\n")
    expect(s.upstream).toBe("origin/main")
    expect(s.hasUpstream).toBe(true)
  })

  test("label flat: 'git · x' bold, sem ▸, sem session", () => {
    const lines = buildCard(clean(), "ses_z", "/x")
    const label = lines.find((l) => l.text.startsWith("git ·"))
    expect(label?.text).toBe("git · x")
    expect(label?.bold).toBe(true)
    expect(lines.map((l) => l.text).join("\n")).not.toContain("session")
  })

  test("label marca wt: 'git · x wt'", () => {
    expect(card(clean({ wt: true }))).toContain("git · x wt")
  })

  test("@upstream na linha da branch (com sync)", () => {
    expect(card(clean({ upstream: "origin/main", ahead: 2, behind: 1 }))).toContain("main@origin/main ↑2 ↓1")
  })

  test("sem upstream: nenhum @ e mantém ⌂", () => {
    const c = card(clean({ hasUpstream: false, upstream: null }))
    expect(c).toContain("⌂ sem upstream")
    expect(c).not.toContain("@origin")
  })

  test("detached NÃO ganha @upstream (hash já usa @)", () => {
    const c = card(clean({ detached: true, branch: null, shortSha: "77572c3", hasUpstream: false, upstream: null }))
    expect(c).toContain("detached@77572c3")
    expect(c).not.toContain("detached@77572c3@")
  })

  test("linha da branch nunca estoura 44 colunas (trunca)", () => {
    const lines = buildCard(clean({ branch: "feature/very-long-name-here", upstream: "origin/feature/very-long-name-here", ahead: 12 }), "s", "/x")
    const branchLine = lines.find((l) => l.text.includes("@origin/"))
    expect(branchLine).toBeDefined()
    expect(branchLine!.text.length).toBeLessThanOrEqual(44)
  })
})
