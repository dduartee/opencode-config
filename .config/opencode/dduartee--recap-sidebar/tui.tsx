// recap sidebar — TUI part.
// Compacting view for the active session in `sidebar.content`:
//   - latest "Feito" items + pending count + freshness stamp
//   - click opens a dialog with the full recap (Markdown) and follow-ups
//   - each "Falta" item becomes a button that prompts the agent
// Text is selectable={false}: selectable <text> swallows mouse events (opentui#112).
import { Plugin } from "@opencode/plugin/tui"
import { createMemo, createSignal } from "solid-js"
import { SyntaxStyle } from "@opentui/core"
import { existsSync, readFileSync, statSync } from "node:fs"
import { parseRecap, recapPath, relativeTime, summarizeRecap } from "./lib"
import { RecapCard, RecapDialog } from "./card"

const HEAD = "#38bdf8"
const BODY = "#e2e8f0"
const DIM = "#64748b"

// Register semantic styles for the Markdown renderer. Names follow the
// OpenTUI markdown scopes ("markup.*"), so **bold**, `code`, links, lists and
// quotes all get distinct colors instead of a flat wall of text.
function createMarkdownStyle(context: any): SyntaxStyle {
  const owner = context?.renderer?.nativeScene
  return SyntaxStyle.fromStyles(
    {
      default: { fg: BODY },
      "markup.heading": { fg: HEAD, bold: true },
      "markup.strong": { fg: "#f8fafc", bold: true },
      "markup.italic": { fg: BODY, italic: true },
      "markup.raw": { fg: "#f0abfc" },
      "markup.list": { fg: DIM },
      "markup.quote": { fg: DIM, italic: true },
      "markup.strikethrough": { fg: DIM },
      "markup.link": { fg: HEAD },
      "markup.link.label": { fg: HEAD, underline: true },
      "markup.link.url": { fg: DIM, underline: true },
    },
    owner,
  )
}

export default Plugin.define({
  id: "recap.sidebar",
  setup(context) {
    const [sid, setSid] = createSignal("")
    const [text, setText] = createSignal("")
    const [mtime, setMtime] = createSignal(0)
    const [now, setNow] = createSignal(Date.now())

    const style = createMarkdownStyle(context)
    // Parsing is memoized so an unchanged recap does not rebuild the tree.
    const sections = createMemo(() => parseRecap(text()))
    const summary = createMemo(() => summarizeRecap(sections()))

    const refresh = (id?: string) => {
      const target = id ?? sid()
      if (!target) {
        setText("")
        setMtime(0)
        return
      }
      const path = recapPath(target)
      try {
        if (!existsSync(path)) {
          setText("")
          setMtime(0)
          return
        }
        const next = readFileSync(path, "utf8")
        // Avoid rebuilding the markdown tree when nothing changed.
        if (next !== text()) setText(next)
        setMtime(statSync(path).mtimeMs)
      } catch {
        setText("")
        setMtime(0)
      }
    }

    const sendFollowUp = async (target: string, prompt: string, okMessage: string) => {
      try {
        await (context.client as any).session.prompt({
          sessionID: target,
          text: prompt,
          delivery: "queue",
        })
        context.ui.toast.show({
          title: "recap",
          message: okMessage,
          variant: "success",
          duration: 3000,
        })
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        context.ui.toast.show({
          title: "recap",
          message: `falha ao enviar: ${message.slice(0, 80)}`,
          variant: "error",
          duration: 5000,
        })
      }
    }

    // Click on the sidebar card: full recap + actionable follow-ups.
    const openDetail = () => {
      refresh()
      const target = sid()
      const list = parseRecap(text())
      if (!target || list.length === 0) {
        context.ui.toast.show({
          title: "recap",
          message: "sem recap para mostrar",
          variant: "warning",
          duration: 2500,
        })
        return
      }
      const data = summarizeRecap(list)
      const age = mtime() > 0 ? relativeTime(Date.now(), mtime()) : ""
      // Wide dialog for long recaps; height follows the terminal.
      const height = Math.max(10, Math.min(22, ((context.renderer as any).height ?? 30) - 14))
      context.ui.dialog.show(() => (
        <RecapDialog
          age={age}
          sections={list}
          followUps={data.followUps}
          style={style}
          height={height}
          onFollowUp={(item) => {
            context.ui.dialog.clear()
            void sendFollowUp(
              target,
              `Execute este follow-up da sessão:\n\n${item}\n\nAo terminar, atualize o recap da sessão com a tool recap_write.`,
              "follow-up enviado ao agente",
            )
          }}
          onContinue={() => {
            context.ui.dialog.clear()
            void sendFollowUp(
              target,
              "Continue o trabalho desta sessão de onde parou. Leia o recap atual, execute o que falta e, ao terminar, atualize o recap com a tool recap_write.",
              "continuação enviada ao agente",
            )
          }}
        />
      ))
      context.ui.dialog.set({ size: "large", centered: true })
    }

    const remove = context.ui.slot({
      append: "sidebar.content",
      render: (args: Record<string, unknown>) => {
        const id = String(args?.sessionID ?? args?.session_id ?? "")
        if (id && id !== sid()) {
          setSid(id)
          refresh(id)
        }

        return (
          <RecapCard
            hasRecap={sections().length > 0}
            done={summary().done}
            doneTotal={summary().doneTotal}
            pending={summary().followUps.length}
            age={mtime() > 0 ? relativeTime(now(), mtime()) : ""}
            onOpen={openDetail}
          />
        )
      },
    })

    const timer = setInterval(() => {
      const stamp = Date.now()
      // Only update the clock when the visible age label changes.
      if (mtime() > 0 && relativeTime(stamp, mtime()) !== relativeTime(now(), mtime())) {
        setNow(stamp)
      }
      refresh()
    }, 4000)

    return () => {
      remove()
      clearInterval(timer)
      // The renderer must finish its last frame before the style is freed.
      void Promise.resolve()
        .then(() => context.renderer.idle?.())
        .then(() => style.destroy())
        .catch(() => {
          try {
            style.destroy()
          } catch {}
        })
    }
  },
})
