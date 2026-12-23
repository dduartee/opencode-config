// Sidebar "session" — mostra o session id da sessão ativa.
// Motivo: com 2+ sessões no mesmo diretório, o id na tela evita rodar comando
// na sessão errada (`opencode -s <id>`, skill retrospectiva, handoff).
// Copiar: seleção manual — arrasta o id e copia no terminal (ctrl+shift+C).
// Sem clique: mousedown em texto selecionável vira início de seleção e engole
// o handler (opentui). Texto NÃO leva selectable={false} — isso mata a seleção
// (shouldStartSelection retorna false). Decisão do usuário 2026-10-15.
// Slot: sidebar.content, prop `sessionID` (camelCase, confirmado nas docs V2).
// Largura é MEDIDA (sidebar redimensionável): nunca fixar orçamento de coluna.
import { Plugin } from "@opencode/plugin/tui"
import { createSignal } from "solid-js"
import { fitSession, textBudget } from "./lib"

const HEAD = "#38bdf8"
const DIM = "#64748b"

export default Plugin.define({
  id: "session.sidebar",
  setup(context) {
    const [cols, setCols] = createSignal(0)
    const [sid, setSid] = createSignal("")

    const remove = context.ui.slot({
      append: "sidebar.content",
      render: (args: Record<string, unknown>) => {
        // Defensivo: docs dizem camelCase; aceita snake_case também.
        const id = String(args?.sessionID ?? args?.session_id ?? "")
        if (id && id !== sid()) setSid(id)

        const budget = textBudget(cols())
        const current = sid()
        const shown = current ? (budget > 0 ? fitSession(current, budget) : current) : "(sem sessão)"

        return (
          <box
            flexDirection="column"
            ref={(r) => {
              if (r?.width > 0 && r.width !== cols()) setCols(r.width)
              r?.onSizeChange?.(() => {
                if (r.width > 0 && r.width !== cols()) setCols(r.width)
              })
            }}
          >
            <text fg={HEAD} bold={true}>
              session
            </text>
            <text fg={DIM}>{shown}</text>
          </box>
        )
      },
    })

    return () => remove()
  },
})
