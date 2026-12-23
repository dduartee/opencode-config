// Pure visuals for the recap plugin. Kept apart from the OpenCode runtime so
// they can be rendered in an OpenTUI preview/test with mock data.
//
// RecapCard: compact sidebar view — latest "Feito" items + click to open.
// RecapDialog: full recap + follow-up buttons sent to the agent.
import { For, Show, createSignal, type JSX } from "solid-js"
import type { SyntaxStyle } from "@opentui/core"
import { truncate, type RecapSection } from "./lib"

const HEAD = "#38bdf8"
const BODY = "#e2e8f0"
const DIM = "#64748b"
const GREEN = "#4ade80"
const AMBER = "#fbbf24"

export function RecapCard(props: {
  hasRecap: boolean
  done: string[]
  doneTotal: number
  pending: number
  age: string
  onOpen: () => void
}): JSX.Element {
  const [cols, setCols] = createSignal(0)
  const [hover, setHover] = createSignal(false)
  const recent = () => props.done.slice(-2)
  // Fallback matches a narrow sidebar; the measured width takes over on resize.
  const budget = () => Math.max(18, cols() > 0 ? cols() - 3 : 34)

  return (
    <box
      flexDirection="column"
      onMouseDown={props.hasRecap ? props.onOpen : undefined}
      onMouseOver={() => setHover(true)}
      onMouseOut={() => setHover(false)}
      ref={(r) => {
        if (r?.width > 0 && r.width !== cols()) setCols(r.width)
        r?.onSizeChange?.(() => {
          if (r.width > 0 && r.width !== cols()) setCols(r.width)
        })
      }}
    >
      <box flexDirection="row" justifyContent="space-between">
        <text fg={HEAD} bold={true} selectable={false}>
          recap
        </text>
        <Show when={props.age}>
          <text fg={DIM} selectable={false}>
            {props.age}
          </text>
        </Show>
      </box>

      <Show
        when={props.hasRecap}
        fallback={
          <box flexDirection="column" marginTop={1}>
            <text fg={DIM} selectable={false}>
              sem recap ainda
            </text>
            <text fg={DIM} selectable={false}>
              rode <span fg={HEAD}>/recap</span>
            </text>
          </box>
        }
      >
        <box flexDirection="column" marginTop={1}>
          <Show
            when={props.doneTotal > 0}
            fallback={
              <text fg={DIM} selectable={false}>
                sem itens no Feito
              </text>
            }
          >
            <text fg={DIM} selectable={false}>
              últimos feitos
            </text>
            <For each={recent()}>
              {(item) => (
                <box flexDirection="row">
                  <text fg={GREEN} bold={true} selectable={false}>
                    ✓{" "}
                  </text>
                  <text fg={BODY} selectable={false}>
                    {truncate(item, budget())}
                  </text>
                </box>
              )}
            </For>
            <Show when={props.doneTotal > recent().length}>
              <text fg={DIM} selectable={false}>
                +{props.doneTotal - recent().length} feitos anteriores
              </text>
            </Show>
          </Show>
        </box>

        <box marginTop={1}>
          <text fg={DIM} selectable={false}>
            <span fg={AMBER}>{props.pending > 0 ? `Falta ${props.pending}` : ""}</span>
            <span fg={DIM}>{props.pending > 0 ? " · " : ""}</span>
            <span fg={hover() ? "#7dd3fc" : HEAD}>clique p/ ver tudo</span>
          </text>
        </box>
      </Show>
    </box>
  )
}

function FollowUpRow(props: {
  icon: string
  color: string
  label: string
  onRun: () => void
}): JSX.Element {
  const [hover, setHover] = createSignal(false)
  return (
    <box
      flexDirection="row"
      backgroundColor={hover() ? "#1e293b" : "#0b1220"}
      paddingLeft={1}
      paddingRight={1}
      onMouseOver={() => setHover(true)}
      onMouseOut={() => setHover(false)}
      onMouseDown={() => props.onRun()}
    >
      <text fg={props.color} bold={true} selectable={false}>
        {props.icon}{" "}
      </text>
      <text fg={BODY} selectable={false}>
        {props.label}
      </text>
    </box>
  )
}

export function RecapDialog(props: {
  age: string
  sections: RecapSection[]
  followUps: string[]
  style: SyntaxStyle
  height: number
  onFollowUp: (item: string) => void
  onContinue: () => void
}): JSX.Element {
  return (
    <box flexDirection="column" gap={1}>
      <box flexDirection="row" justifyContent="space-between" paddingLeft={1} paddingRight={1}>
        <text fg={HEAD} bold={true} selectable={false}>
          recap da sessão
        </text>
        <Show when={props.age}>
          <text fg={DIM} selectable={false}>
            {props.age}
          </text>
        </Show>
      </box>

      <scrollbox height={props.height} flexGrow={1} scrollY={true} focused={true}>
        <box flexDirection="column" paddingLeft={1} paddingRight={1}>
          <text fg={DIM} bold={true} selectable={false}>
            follow-ups
          </text>
          <box flexDirection="column" marginTop={1}>
            <For each={props.followUps}>
              {(item) => (
                <FollowUpRow
                  icon="▶"
                  color={AMBER}
                  label={item}
                  onRun={() => props.onFollowUp(item)}
                />
              )}
            </For>
            <box marginTop={1}>
              <FollowUpRow
                icon="↻"
                color={HEAD}
                label="Continuar de onde parei"
                onRun={props.onContinue}
              />
            </box>
          </box>

          <box marginTop={2}>
            <text fg={DIM} bold={true} selectable={false}>
              recap completo
            </text>
          </box>
          <For each={props.sections}>
            {(section) => (
              <box flexDirection="column" marginTop={1}>
                <Show when={section.title}>
                  <text fg={section.color} bold={true} selectable={false}>
                    {section.title}
                  </text>
                </Show>
                <Show when={section.body}>
                  <markdown
                    content={section.body}
                    syntaxStyle={props.style}
                    fg={BODY}
                    selectable={false}
                  />
                </Show>
              </box>
            )}
          </For>
        </box>
      </scrollbox>

      <box paddingLeft={1}>
        <text fg={DIM} selectable={false}>
          clique em um follow-up para enviar · esc fecha
        </text>
      </box>
    </box>
  )
}
