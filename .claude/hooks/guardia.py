#!/usr/bin/env python3
"""Freno automático (27/12/2026): corta los comandos de git que no tienen vuelta o que publican sin revisar.
Lo corre Claude Code antes de cada comando (.claude/settings.json). Es una red contra descuidos, no seguridad:
un comando armado a propósito lo puede esquivar. Con salida 2, el comando no corre y Claude lee el motivo."""
import json
import os
import re
import shlex
import subprocess
import sys


def rama_actual(carpeta):
    try:
        return subprocess.run(["git", "branch", "--show-current"], cwd=carpeta, capture_output=True, text=True, timeout=5).stdout.strip()
    except Exception:
        return ""


def existe_rama(carpeta, nombre):
    try:
        # También las que están solo en GitHub: `git checkout <rama>` crea la local.
        return any(
            subprocess.run(["git", "show-ref", "-q", ref + nombre], cwd=carpeta, capture_output=True, timeout=5).returncode == 0
            for ref in ("refs/heads/", "refs/remotes/origin/")
        )
    except Exception:
        return False


def partes(comando):
    """Cada comando simple de la línea, en palabras. Lo que va entre comillas queda en una sola palabra."""
    lex = shlex.shlex(comando, posix=True, punctuation_chars=";&|()<>")
    lex.whitespace_split = True
    lex.commenters = ""
    actual, saltear = [], False
    for p in lex:
        if re.fullmatch(r"[<>&|]*[<>][<>&|]*", p):  # 2>&1, > archivo: ni el número ni el destino son palabras del comando
            if actual and actual[-1].isdigit():
                actual.pop()
            saltear = True
        elif re.fullmatch(r"[;&|()<>]+", p):
            yield actual
            actual, saltear = [], False
            if p[0] in "()":
                yield [p[0]]
        elif saltear:
            saltear = False
        else:
            actual.append(p)
    yield actual


PREFIJOS = {"if", "then", "elif", "else", "do", "while", "until", "!", "{", "time", "sudo", "env", "command", "exec", "nohup", "timeout"}


def sin_prefijos(palabras):
    """Saca lo que va antes del comando: variables, "then", "sudo", "timeout 60"."""
    i = 0
    while i < len(palabras):
        if palabras[i] not in PREFIJOS and not re.match(r"^\w+=", palabras[i]) and not (i and re.match(r"^(-|\d+[smh]?$)", palabras[i])):
            break
        i += 1
    return palabras[i:]


class Linea:
    """Recorre la línea en orden: un `cd` o un cambio de rama valen para lo que sigue."""

    def __init__(self, carpeta):
        self.carpeta = os.path.realpath(carpeta or os.getcwd())
        self.ramas = {}  # la que deja en cada carpeta un `git switch` de esta misma línea
        self.afuera = []  # lo que pasa adentro de un paréntesis no cambia la carpeta de lo que sigue

    def en_main(self, carpeta):
        return (self.ramas.get(carpeta) or rama_actual(carpeta)) == "main"

    def motivo(self, palabras):
        palabras = sin_prefijos(palabras)
        if not palabras:
            return None
        if palabras[0] == "(":
            self.afuera.append(self.carpeta)
        if palabras[0] == ")" and self.afuera:
            self.carpeta = self.afuera.pop()
        if palabras[0] == "cd":
            self.carpeta = os.path.realpath(os.path.join(self.carpeta, os.path.expanduser(palabras[1] if len(palabras) > 1 else "~")))
        if palabras[0] != "git":
            return None
        carpeta, i = self.carpeta, 1
        while i < len(palabras) and palabras[i].startswith("-"):
            if palabras[i] == "-C" and i + 1 < len(palabras):
                carpeta = os.path.realpath(os.path.join(carpeta, palabras[i + 1]))
            i += 2 if palabras[i] in ("-C", "-c") else 1
        if i >= len(palabras):
            return None
        orden, resto = palabras[i], palabras[i + 1:]
        if "--help" in resto or "-h" in resto:
            return None
        if orden in ("switch", "checkout") and "--" not in resto:
            nombres = [a for a in resto if not a.startswith("-")]
            crea = any(a in ("-c", "-C", "-b", "-B", "--create") for a in resto)
            sigue = any(a in ("-t", "--track") for a in resto)
            # `git checkout archivo` y `git checkout main archivo` no cambian de rama. "-" es la anterior: no se sabe cuál.
            if nombres and (crea or orden == "switch" or sigue or (len(nombres) == 1 and (nombres[0] == "main" or existe_rama(carpeta, nombres[0])))):
                self.ramas[carpeta] = nombres[0].split("/", 1)[-1] if sigue and not crea else nombres[0]
            elif "-" in resto:
                self.ramas[carpeta] = "-"
        if orden == "push":
            return self.motivo_push(resto, carpeta)
        if orden == "commit" and "--dry-run" not in resto and self.en_main(carpeta):
            return "estás en main. Creá la rama de la tarea primero."
        if orden in ("add", "stage"):
            if any(re.match(r"^-[a-zA-Z]*A", a) or a in ("--all", "*", ":/") or re.fullmatch(r"\.{1,2}(/\.{0,2})*", a) for a in resto):
                return "agregá los archivos por nombre: el repo es público y se puede colar un archivo con datos reales."
            if any(re.search(r"(^|/)[^/]*\.env(\*|\.(?!example$)[^/]*)?$|^(\./)?local(/|$)", a) for a in resto):
                return "ese archivo puede tener claves o datos reales y el repo es público."
        return None

    def motivo_push(self, resto, carpeta):
        if "--dry-run" in resto or "-n" in resto:
            return None
        if any(a == "--force" or re.match(r"^-[a-zA-Z]*f", a) or a.startswith("+") for a in resto):
            return "un push forzado puede borrar trabajo. En tu propia rama, --force-with-lease."
        nombres = [a for a in resto if not a.startswith("-")]
        destinos = [a.split(":")[-1].replace("refs/heads/", "") for a in nombres[1:]]
        de_la_rama = "HEAD" in destinos or "@" in destinos or (not destinos and "--tags" not in resto)
        if "--all" in resto or "--mirror" in resto or "main" in destinos or (de_la_rama and self.en_main(carpeta)):
            return "a main se llega con un Pull Request, porque main se publica solo."
        return None


def main():
    try:
        entrada = json.load(sys.stdin)
        comando = entrada.get("tool_input", {}).get("command", "")
        # El cuerpo de un heredoc es texto, no comandos.
        comando = re.sub(r"<<-?\s*(['\"]?)(\w+)\1(.*?)\n.*?\n\s*\2(?=\n|$)", r"\3", comando, flags=re.S)
        comando = comando.replace("\\\n", " ")
    except Exception:
        return 0  # si no se entiende la entrada, decide el permiso de siempre
    try:
        lista = list(partes(comando.replace("\n", " ; ")))
    except ValueError:  # una comilla sin cerrar (un apóstrofo en un comentario): renglón por renglón, lo que se entienda
        lista = []
        for renglon in comando.split("\n"):
            try:
                lista += partes(renglon)
            except ValueError:
                pass
    linea = Linea(entrada.get("cwd"))
    for palabras in lista:
        m = linea.motivo(palabras)
        if m:
            print("Frenado por .claude/hooks/guardia.py: " + m, file=sys.stderr)
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
