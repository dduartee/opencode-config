// Pure helpers for the recap plugin: file location, section parsing, and
// relative timestamps. No TUI or OpenCode imports so both the server and TUI
// parts can use it, and so it is testable with plain bun/node.
import { join } from "node:path"
import { homedir } from "node:os"

export const RECAP_DIR = join(homedir(), ".local", "share", "opencode", "recap")

export function safeName(sid: string): string {
  return String(sid).replace(/[^a-zA-Z0-9_-]/g, "_")
}

export function recapPath(sid: string): string {
  return join(RECAP_DIR, `${safeName(sid)}.md`)
}

export type RecapSection = {
  key: string
  title: string
  body: string
  color: string
}

const VIOLET = "#c084fc"
const SKY = "#38bdf8"
const GREEN = "#4ade80"
const AMBER = "#fbbf24"
const SLATE = "#94a3b8"

const KNOWN: Record<string, { title: string; color: string }> = {
  intencao: { title: "Intenção", color: VIOLET },
  objetivo: { title: "Objetivo", color: SKY },
  feito: { title: "Feito", color: GREEN },
  concluido: { title: "Concluído", color: GREEN },
  falta: { title: "Falta", color: AMBER },
  pendente: { title: "Pendente", color: AMBER },
  pendencias: { title: "Pendências", color: AMBER },
  bloqueio: { title: "Bloqueio", color: AMBER },
  "proximos passos": { title: "Próximos passos", color: SKY },
  "follow-up": { title: "Follow-up", color: AMBER },
  "follow-ups": { title: "Follow-ups", color: AMBER },
  followups: { title: "Follow-ups", color: AMBER },
  "acoes do usuario": { title: "Ações do usuário", color: SLATE },
  usuario: { title: "Ações do usuário", color: SLATE },
  contexto: { title: "Contexto", color: SLATE },
  resumo: { title: "Resumo", color: SLATE },
  notas: { title: "Notas", color: SLATE },
}

// Lowercase and strip diacritics: "Intenção" -> "intencao".
function keyOf(label: string): string {
  return label
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase()
}

function sectionFor(title: string, body: string): RecapSection {
  const key = keyOf(title)
  const known = KNOWN[key]
  return {
    key,
    title: known?.title ?? title.trim(),
    body,
    color: known?.color ?? SKY,
  }
}

// Split on semicolons that are not inside parentheses, brackets, or inline code.
// "a; b (c; d); `e; f`" -> ["a", "b (c; d)", "`e; f`"]
export function splitTopLevel(text: string): string[] {
  const out: string[] = []
  let depth = 0
  let start = 0
  let inTick = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === "`") {
      inTick = !inTick
      continue
    }
    if (inTick) continue
    if (c === "(" || c === "[") depth++
    else if (c === ")" || c === "]") depth = Math.max(0, depth - 1)
    else if (c === ";" && depth === 0) {
      const part = text.slice(start, i).trim()
      if (part) out.push(part)
      start = i + 1
    }
  }
  const last = text.slice(start).trim()
  if (last) out.push(last)
  return out
}

const BULLET = /^([-*+]|\d+[.)])\s+/

function isStructured(line: string): boolean {
  return BULLET.test(line) || /^#{1,6}\s/.test(line) || /^>\s?/.test(line)
}

// Turn a section body into markdown that reads well in a narrow sidebar:
// one-line "a; b; c" becomes a bullet list, and existing markdown lists stay.
export function formatBody(raw: string): string {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length === 0) return ""
  if (lines.length === 1 && !isStructured(lines[0])) {
    const parts = splitTopLevel(lines[0])
    if (parts.length > 1) return parts.map((part) => `- ${part}`).join("\n")
    return lines[0]
  }
  return lines.join("\n")
}

const HEADING = /^#{1,6}\s+(.+?)\s*#*$/
const BOLD_HEADING = /^\*\*(.+?)\*\*\s*(?::\s*(.*))?$/
const LABEL = /^([^:]{1,40}?)\s*:\s*(.*)$/

function cleanLabel(label: string): string {
  return label.replace(/^[*_`]+|[*_`]+$/g, "").trim()
}

// "Intenção: texto" inside a heading line still becomes a known section.
function splitTitle(title: string): { title: string; body: string } {
  const colon = title.indexOf(":")
  if (colon > 0) {
    const head = cleanLabel(title.slice(0, colon))
    if (KNOWN[keyOf(head)]) return { title: head, body: title.slice(colon + 1).trim() }
  }
  return { title: cleanLabel(title), body: "" }
}

// Parse free-form text or markdown into ordered sections. Accepts:
//   ## Intenção          Intenção: texto       **Intenção**
// Unknown headings still become sections; text before the first heading is
// kept as an untitled intro section.
export function parseRecap(text: string): RecapSection[] {
  const source = String(text ?? "").replace(/\r\n/g, "\n")
  if (!source.trim()) return []

  const sections: RecapSection[] = []
  let intro: string[] = []
  let current: RecapSection | undefined

  const flush = () => {
    if (!current) return
    current.body = formatBody(current.body)
    sections.push(current)
    current = undefined
  }

  for (const raw of source.split("\n")) {
    const line = raw.trim()
    if (!line) {
      if (current) current.body += "\n"
      continue
    }

    const heading = HEADING.exec(line) ?? BOLD_HEADING.exec(line)
    if (heading && heading[1].trim()) {
      const parsed = splitTitle(heading[1])
      // A "**Label**" line can carry its body after the colon.
      const body = heading[2] ?? parsed.body
      flush()
      current = sectionFor(parsed.title, body)
      continue
    }

    const label = LABEL.exec(line)
    if (label) {
      const name = cleanLabel(label[1])
      if (KNOWN[keyOf(name)]) {
        flush()
        current = sectionFor(name, label[2])
        continue
      }
    }

    if (current) {
      current.body += (current.body.endsWith("\n") || current.body === "" ? "" : "\n") + line
    } else {
      intro.push(line)
    }
  }
  flush()

  if (intro.length > 0) {
    sections.unshift({
      key: "intro",
      title: "",
      body: formatBody(intro.join("\n")),
      color: SLATE,
    })
  }
  return sections
}

// Strip inline Markdown for compact labels and for prompts sent to the agent.
// Code spans are handled first so identifiers keep their underscores.
export function toPlain(text: string): string {
  return String(text ?? "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
}

export function truncate(text: string, max: number): string {
  const plain = toPlain(text)
  if (max <= 1 || plain.length <= max) return plain
  return plain.slice(0, max - 1).trimEnd() + "…"
}

// One section body -> individual actionable lines ("- item" stays one item).
export function sectionItems(body: string): string[] {
  return String(body ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => splitTopLevel(line.replace(/^([-*+]|\d+[.)])\s+/, "")))
    .map(toPlain)
    .filter(Boolean)
}

export type RecapSummary = {
  done: string[]
  doneTotal: number
  followUps: string[]
}

const DONE_KEYS = new Set(["feito", "concluido"])
const PENDING_KEYS = new Set([
  "falta",
  "pendente",
  "pendencias",
  "bloqueio",
  "proximos passos",
  "follow-up",
  "follow-ups",
  "followups",
])

// Compact data for the sidebar plus the actions for the popup. "Falta" items
// become follow-up buttons; duplicates are removed.
export function summarizeRecap(sections: RecapSection[]): RecapSummary {
  const done: string[] = []
  const followUps: string[] = []
  const seen = new Set<string>()

  for (const section of sections) {
    if (DONE_KEYS.has(section.key)) done.push(...sectionItems(section.body))
    if (!PENDING_KEYS.has(section.key)) continue
    for (const item of sectionItems(section.body)) {
      if (seen.has(item)) continue
      seen.add(item)
      followUps.push(item)
    }
  }

  return { done, doneTotal: done.length, followUps }
}

export function relativeTime(now: number, then: number): string {
  const seconds = Math.max(0, Math.round((now - then) / 1000))
  if (seconds < 15) return "agora"
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h`
  return `${Math.round(hours / 24)}d`
}
