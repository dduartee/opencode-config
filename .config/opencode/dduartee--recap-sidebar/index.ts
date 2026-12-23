// recap sidebar — server part.
// Expõe tools `recap_write`/`recap_read`/`recap_clear` para o agente registrar
// um recap (texto livre) da sessão atual. O recap é gravado em arquivo por
// session id e lido pelo TUI part (sidebar.content).
import { Plugin } from "@opencode/plugin"
import { mkdirSync, writeFileSync, readFileSync, existsSync, unlinkSync } from "node:fs"
import { RECAP_DIR, recapPath } from "./lib"

function ensureDir() {
  try { mkdirSync(RECAP_DIR, { recursive: true }) } catch {}
}

export default Plugin.define({
  id: "recap.sidebar.server",
  async setup(ctx) {
    ensureDir()
    await ctx.tool.transform((editor) => {
      editor.namespace({ name: "recap", description: "Session recap tools" })
      editor.add({
        name: "write",
        description:
          "Write/replace the recap for the current (or given) session. Markdown is rendered in the sidebar. Prefer sections: Intenção, Objetivo, Feito, Falta (bullets for lists). Each Falta bullet becomes a clickable follow-up button in the recap popup.",
        input: {
          type: "object",
          properties: {
            text: { type: "string" },
            session_id: { type: "string" },
          },
          required: ["text"],
          additionalProperties: false,
        },
        options: { namespace: "recap", codemode: true },
        execute: async (input, context) => {
          const sid = (input as { session_id?: string }).session_id || context.sessionID
          if (!sid) return { content: "no session id available" }
          ensureDir()
          const content = (input as { text: string }).text
          writeFileSync(recapPath(sid), content, "utf8")
          return { content: `recap saved for ${sid}` }
        },
      })
      editor.add({
        name: "read",
        description: "Read the recap for the current (or given) session.",
        input: {
          type: "object",
          properties: { session_id: { type: "string" } },
          additionalProperties: false,
        },
        options: { namespace: "recap", codemode: true },
        execute: async (input, context) => {
          const sid = (input as { session_id?: string }).session_id || context.sessionID
          if (!sid) return { content: "no session id available" }
          const p = recapPath(sid)
          if (!existsSync(p)) return { content: "(no recap)" }
          return { content: readFileSync(p, "utf8") }
        },
      })
      editor.add({
        name: "clear",
        description: "Clear the recap for the current (or given) session.",
        input: {
          type: "object",
          properties: { session_id: { type: "string" } },
          additionalProperties: false,
        },
        options: { namespace: "recap", codemode: true },
        execute: async (input, context) => {
          const sid = (input as { session_id?: string }).session_id || context.sessionID
          if (!sid) return { content: "no session id available" }
          const p = recapPath(sid)
          try { if (existsSync(p)) unlinkSync(p) } catch {}
          return { content: `recap cleared for ${sid}` }
        },
      })
    })
    // Comando slash /recap: pede ao agente para gerar e salvar o recap da sessão.
    await ctx.command.transform((editor) => {
      editor.add({
        name: "recap",
        description: "Gera e salva um recap (intenção, objetivo, o que falta) da sessão atual na sidebar.",
        execute: async ({ sessionID, prompt, delivery }) => {
          await ctx.session.prompt({
            ...prompt,
            sessionID,
            text:
              "Gere um recap da sessão atual em Markdown, com as seções: Intenção, Objetivo, Feito, Falta. " +
              "Use bullets no Feito e no Falta. Cada bullet de Falta vira um botão de follow-up, então escreva ações curtas e executáveis. " +
              "Use `code` para arquivos, tools e comandos, e **negrito** para termos-chave. " +
              "Escreva em português claro (ASD-STE100), sem inventar fatos. " +
              "Depois chame a tool recap_write com esse texto (session_id pode ser omitido). Responda curto.",
            delivery,
          })
        },
      })
    })
  },
})