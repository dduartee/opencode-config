# Origens das skills

Skills de terceiros não são vendorizadas neste repo; ficam em `~/.agents/skills` e são referenciadas por `metadata.source` no frontmatter. As 21 skills `dduartee--*` estão versionadas em `.agents/skills/`.

| Fonte | Skills |
|---|---|
| https://github.com/JuliusBrussee/caveman | 7 |
| https://github.com/addyosmani/agent-skills | 23 |
| https://github.com/ayghri/i-have-adhd | 1 |
| https://github.com/dduartee/opencode-config | 1 |
| https://github.com/dduartee/open-steps | 8 |
| https://github.com/dduartee/revisar-termos | 1 |
| https://github.com/humanlayer/skills | 2 |
| https://github.com/mattpocock/skills | 38 |
| https://github.com/morluto/rea | 1 |
| https://github.com/obra/superpowers | 1 |
| https://github.com/vercel-labs/agent-skills | 2 |
| https://github.com/vercel-labs/skills | 1 |
| `local` (sem remoto) | `dduartee--cross-model-review`, `dduartee--display-guided-debug`, `dduartee--editing-notebook-slides`, `dduartee--human-in-the-loop-debug`, `dduartee--incremental-hw-test-layers`, `dduartee--javascript-modeling`, `dduartee--learning-math-latex`, `dduartee--recap`, `dduartee--structured-log-parsing`, `dduartee--subagent-context-negotiation`, `dduartee--writing-runbooks` |

## Regra

- `metadata.source` é a URL do repositório git remoto de origem (`https://github.com/<owner>/<repo>`) ou `local` quando a skill não veio de um remoto.
- O nome no disco é `<owner>--<nome>`; na documentação o nome lógico é `<owner>:<nome>`.
- O `owner` corresponde ao dono no GitHub do repositório de origem.
