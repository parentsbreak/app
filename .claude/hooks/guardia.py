#!/usr/bin/env python3
"""Freno automático (27/12/2026): corta los comandos de git que no tienen vuelta o que publican sin revisar.
Lo corre Claude Code antes de cada comando (.claude/settings.json). Es una red contra descuidos, no seguridad:
un comando armado a propósito lo puede esquivar. Con salida 2, el comando no corre y Claude lee el motivo."""
import json
import re
import shlex
import subprocess
import sys


def rama_actual(carpeta):
    try:
        return subprocess.run(["git", "branch", "--show-current"], cwd=carpeta or None, capture_output=True, text=True, timeout=5).stdout.strip()
    except Exception:
        return ""


def partes(comando):
    """Cada comando simple de la línea, en palabras. Lo que va entre comillas queda en una sola palabra."""
    lex = shlex.shlex(comando.replace("\n", " ; "), posix=True, punctuation_chars=";&|()")
    lex.whitespace_split = True
    lex.commenters = ""
    actual = []
    for p in lex:
        if re.fullmatch(r"[;&|()]+", p):
            yield actual
            actual = []
        else:
            actual.append(p)
    yield actual


def motivo(palabras, carpeta):
    while palabras and re.match(r"^\w+=", palabras[0]):
        palabras = palabras[1:]
    if not palabras or palabras[0] != "git":
        return None
    i = 1
    while i < len(palabras) and palabras[i].startswith("-"):
        if palabras[i] == "-C" and i + 1 < len(palabras):
            carpeta = palabras[i + 1]
        i += 2 if palabras[i] in ("-C", "-c") else 1
    if i >= len(palabras):
        return None
    orden, resto = palabras[i], palabras[i + 1:]
    if orden == "push":
        if any(a == "--force" or re.match(r"^-[a-zA-Z]*f", a) or a.startswith("+") for a in resto):
            return "un push forzado puede borrar trabajo. En tu propia rama, --force-with-lease."
        nombres = [a for a in resto if not a.startswith("-")]
        destinos = [a.split(":")[-1].replace("refs/heads/", "") for a in nombres[1:]]
        if "main" in destinos or ((not destinos or "HEAD" in destinos) and rama_actual(carpeta) == "main"):
            return "a main se llega con un Pull Request, porque main se publica solo."
    if orden == "commit" and "--dry-run" not in resto and rama_actual(carpeta) == "main":
        return "estás en main. Creá la rama de la tarea primero."
    if orden == "add":
        if any(a in ("-A", "--all", ".", "*", ":/") for a in resto):
            return "agregá los archivos por nombre: el repo es público y se puede colar un archivo con datos reales."
        if any(re.search(r"(^|/)(\.env(\.(?!example$)[^/]*)?|local(/.*)?)$", a) for a in resto):
            return "ese archivo puede tener claves o datos reales y el repo es público."
    return None


def main():
    try:
        entrada = json.load(sys.stdin)
        comando = entrada.get("tool_input", {}).get("command", "")
        # El cuerpo de un heredoc es texto, no comandos.
        comando = re.sub(r"<<-?\s*(['\"]?)(\w+)\1(.*?)\n.*?\n\s*\2(?=\n|$)", r"\3", comando, flags=re.S)
        lista = list(partes(comando))
    except Exception:
        return 0  # si no se entiende el comando, decide el permiso de siempre
    for palabras in lista:
        m = motivo(palabras, entrada.get("cwd"))
        if m:
            print("Frenado por .claude/hooks/guardia.py: " + m, file=sys.stderr)
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
