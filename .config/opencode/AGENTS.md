# Regras globais

## Buscas com grep

- **NUNCA** rode `grep -r`, `grep -R` ou `rg` com `/`, `~` ou outro diretório raiz/home como alvo. Isso varre o sistema inteiro e pode travar a CPU e o disco por horas.
- Sempre limite a busca a um diretório de projeto específico, por exemplo `grep -rn "termo" ./src`.
- Exclua diretórios pesados: `--exclude-dir={node_modules,.git,.venv,dist,build,target}`.
- Se não souber onde procurar, use `find` com `-maxdepth` ou `glob` antes de qualquer busca recursiva.
- Prefira `timeout 60 grep ...` em buscas que possam demorar.

## Skills

- Skills ficam em `~/.agents/skills/<owner>--<nome>/` e o `name` do frontmatter do `SKILL.md` deve ser igual ao nome do diretório.
- `owner` é o dono no GitHub do repositório de origem; skills próprias usam `dduartee`.
- Na documentação, o nome lógico é `<owner>:<nome>` (ex.: `dduartee:os-big-picture`); no disco e no frontmatter usa-se `owner--nome` porque `:` não é permitido em nomes de skill.
- Todo `SKILL.md` deve ter `metadata.source` no frontmatter: a URL do repositório git remoto de origem (`https://github.com/<owner>/<repo>`) ou `local` quando a skill não veio de um remoto.
- Ao criar ou renomear uma skill, rode `python3 ~/.agents/lint-skills.py` para validar padrão, tamanho (máx. 64), duplicatas, frontmatter e `metadata.source`.
- O gerenciador de plugins (`.skill-lock.json`) pode recriar skills com os nomes antigos ao atualizar; se isso acontecer, renomeie novamente para `owner--nome`.
