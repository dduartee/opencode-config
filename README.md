# opencode-config

Configuração pessoal do OpenCode de `dduartee`: plugins locais, skills próprias e base de configuração, já no padrão de nomes `owner--nome`.

## Padrão de nomes

- **Skills no disco e no frontmatter:** `<owner>--<nome>` (ex.: `dduartee--os-big-picture`).
- **Nome lógico na documentação:** `<owner>:<nome>` (ex.: `dduartee:os-big-picture`). Dois hífens são usados no disco porque `:` não é permitido em nomes de skill.
- **Plugins locais:** `<owner>--<nome>` em diretório e `package.json` (ex.: `dduartee--recap-sidebar`).
- **Origem:** todo `SKILL.md` tem `metadata.source` com a URL do repositório git remoto de origem, ou `local` quando não veio de um remoto.
- `owner` é o dono no GitHub do repositório de origem; skills próprias usam `dduartee`.

Validação das skills:

```bash
python3 scripts/lint-skills.py .agents/skills
```

## Layout

```text
.config/opencode/
  AGENTS.md                  # regras globais (inclui a convenção de skills)
  cli.json                   # preferências da CLI (paths sanitizados)
  opencode.json              # base sanitizada (sem paths de máquina/segredos)
  instructions/
  dduartee--recap-sidebar/   # plugin local
  dduartee--git-sidebar/
  dduartee--go-usage-sidebar/
  dduartee--session-sidebar/
  dduartee--sys-stats-sidebar/
.agents/skills/
  dduartee--*/SKILL.md       # 21 skills próprias
scripts/lint-skills.py
sources.md                   # origem das skills de terceiros e próprias
```

## Conteúdo

- **Skills próprias:** 21 skills `dduartee--*` em `.agents/skills/` (8 `os-*` de `dduartee/open-steps`, `revisar-termos` de `dduartee/revisar-termos`, `consolidar-handoffs` deste repo e 11 locais).
- **Plugins locais:** 5 sidebars em `.config/opencode/dduartee--*`.
- **Externos:** as demais 77 skills (`mattpocock`, `addyosmani`, `juliusbrussee`, `vercel-labs`, `humanlayer`, `obra`, `ayghri`, `morluto`, `zenbu-labs`) não são vendorizadas; veja `sources.md`.

## Configuração

- `opencode.json` e `cli.json` no repo são versões sanitizadas: paths absolutos da máquina viraram `~/.config/opencode/...` e comandos MCP usam binários do `PATH`.
- Na máquina local, o arquivo real pode conter paths absolutos, MCPs e variáveis de ambiente específicos. Ao restaurar em outra máquina, revise e mescle manualmente.
- O plugin `opencode-deepseek-search` é instalado via npm e não está incluído neste repo.
