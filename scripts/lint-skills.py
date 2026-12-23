#!/usr/bin/env python3
"""Valida as skills em ~/.agents/skills no padrão owner--nome.

Regras:
  - diretório e frontmatter `name` devem ser iguais;
  - formato: owner--nome, minúsculas/dígitos/hífens, sem hífen no início/fim;
  - até 64 caracteres;
  - sem nomes duplicados;
  - SKILL.md com frontmatter e `description` não vazia.
"""
import os
import re
import sys

SKILLS_DIR = os.path.expanduser(sys.argv[1]) if len(sys.argv) > 1 else os.path.expanduser("~/.agents/skills")
NAME_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?--[a-z0-9]+(?:-[a-z0-9]+)*$")
FRONTMATTER_RE = re.compile(r"^---\r?\n(.*?)\r?\n---\r?\n", re.S)


def main() -> int:
    errors = []
    warnings = []
    seen = {}

    if not os.path.isdir(SKILLS_DIR):
        print(f"ERRO: diretório não encontrado: {SKILLS_DIR}")
        return 1

    entries = sorted(os.listdir(SKILLS_DIR))
    for entry in entries:
        path = os.path.join(SKILLS_DIR, entry)

        if os.path.islink(path):
            if not os.path.exists(path):
                warnings.append(f"{entry}: symlink quebrado -> {os.readlink(path)}")
                continue

        if not os.path.isdir(path):
            warnings.append(f"{entry}: entrada que não é diretório")
            continue

        if len(entry) > 64:
            errors.append(f"{entry}: nome com {len(entry)} caracteres (máx. 64)")
        if not NAME_RE.match(entry):
            errors.append(f"{entry}: nome fora do padrão owner--nome")
        if entry in seen:
            errors.append(f"{entry}: nome duplicado")
        seen[entry] = path

        skill_md = os.path.join(path, "SKILL.md")
        if not os.path.isfile(skill_md):
            errors.append(f"{entry}: SKILL.md ausente")
            continue

        try:
            text = open(skill_md, encoding="utf-8").read()
        except Exception as exc:
            errors.append(f"{entry}: não foi possível ler SKILL.md ({exc})")
            continue

        match = FRONTMATTER_RE.match(text)
        if not match:
            errors.append(f"{entry}: SKILL.md sem frontmatter")
            continue

        fm = match.group(1)
        name_match = re.search(r"(?m)^name:\s*(.*?)\s*$", fm)
        if not name_match:
            errors.append(f"{entry}: frontmatter sem campo name")
            continue
        name = name_match.group(1).strip().strip("\"'")
        if name != entry:
            errors.append(f"{entry}: frontmatter name='{name}' difere do diretório")

        desc_match = re.search(r"(?m)^description:\s*(.*?)\s*$", fm)
        if not desc_match or desc_match.group(1).strip() in ("", "''", '""'):
            errors.append(f"{entry}: description vazia ou ausente")

        meta_match = re.search(r"(?ms)^metadata:\s*\n(.*?)(?=^\S|\Z)", fm)
        source_match = None
        if meta_match:
            source_match = re.search(r"(?m)^  source:\s*(.*?)\s*$", meta_match.group(1))
        if not source_match:
            errors.append(f"{entry}: metadata.source ausente")
        else:
            source = source_match.group(1).strip().strip("\"'")
            if source != "local" and not re.match(r"^https?://\S+$", source):
                errors.append(f"{entry}: metadata.source inválido ('{source}')")

    for warning in warnings:
        print(f"AVISO: {warning}")
    for error in errors:
        print(f"ERRO: {error}")

    valid = len(seen)
    print(f"{valid} skills validadas, {len(errors)} erro(s), {len(warnings)} aviso(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
