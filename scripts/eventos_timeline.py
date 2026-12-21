#!/usr/bin/env python3
"""Trae al visor los eventos de la línea del tiempo ligados desde el árbol.

En `recursos/posturas-creencias.md`, una pregunta o una postura puede llevar
`{ [[evento:<id>]] }`, con el id fijo de un evento de scripture-timeline. El
convertidor del árbol los deja en `timeline_events`; este script lee esos ids,
busca cada evento en la línea del tiempo (src/app/data/timeline.data.ts y, para
el inglés, timeline.en.ts) y guarda en `datos/eventos-timeline.cache.js` su
año, título y descripción corta en español e inglés. Nada se escribe en la
línea del tiempo.

Uso:
    python scripts/eventos_timeline.py              # genera el caché
    python scripts/eventos_timeline.py --sugerir    # solo reporta candidatos

La carpeta de scripture-timeline se toma de la variable SCRIPTURE_TIMELINE o,
si no existe, de la carpeta hermana del vault (../scripture-timeline). Sin ella
se conserva el caché anterior y se avisa.
"""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
WEB = REPO / "recursos" / "diagramas" / "arbol-web"
DATOS_ARBOL = WEB / "datos" / "posturas-creencias.json"
NOTAS = WEB / "datos" / "notas.cache.js"
CACHE = WEB / "datos" / "eventos-timeline.cache.js"
URL_TIMELINE = "https://timeline.whiteweb.mx/#/timeline?event={id}"

# Un campo `nombre: '…'`, `nombre: "…"` o `nombre: `…`` de un objeto TypeScript.
RE_CAMPO = re.compile(
    r"\b(id|year|yearText|title|shortDesc|era)\s*:\s*"
    r"(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"|`((?:[^`\\]|\\.)*)`|(true|false))",
    re.DOTALL,
)
# Una traducción `'<id>.<campo>': { src: '…', text: `…` }` de timeline.en.ts.
RE_TRADUCCION = re.compile(
    r"'([a-z0-9-]+)\.(title|shortDesc)'\s*:\s*\{[^{}]*?text\s*:\s*"
    r"(?:`((?:[^`\\]|\\.)*)`|'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\")",
    re.DOTALL,
)


def carpeta_timeline() -> Path:
    return Path(os.environ.get("SCRIPTURE_TIMELINE") or REPO.parent / "scripture-timeline")


def texto_plano(valor: str) -> str:
    """Sin HTML, sin escapes de TypeScript y con espacios compactos."""

    valor = re.sub(r"\$\{[^}]*\}", "", valor)
    valor = valor.replace("\\'", "'").replace('\\"', '"').replace("\\`", "`")
    valor = re.sub(r"<[^>]+>", "", valor)
    return " ".join(html.unescape(valor).split())


def leer_eventos(carpeta: Path) -> dict[str, dict]:
    """{id: {year, yearText, era, es: {title, short}, en: {title, short}}}."""

    datos = (carpeta / "src" / "app" / "data" / "timeline.data.ts").read_text(encoding="utf-8")
    eventos: dict[str, dict] = {}
    actual: dict | None = None
    for m in RE_CAMPO.finditer(datos):
        campo = m.group(1)
        valor = next((g for g in m.groups()[1:] if g is not None), "")
        if campo == "id":
            actual = {"id": valor, "year": "", "yearText": "", "era": False,
                      "es": {"title": "", "short": ""}, "en": {"title": "", "short": ""}}
            eventos[valor] = actual
        elif actual is None:
            continue
        elif campo == "era":
            actual["era"] = valor == "true"
        elif campo in ("year", "yearText"):
            actual[campo] = texto_plano(valor)
        elif campo == "title" and not actual["es"]["title"]:
            actual["es"]["title"] = texto_plano(valor)
        elif campo == "shortDesc" and not actual["es"]["short"]:
            actual["es"]["short"] = texto_plano(valor)
    ingles = carpeta / "src" / "app" / "data" / "timeline.en.ts"
    if ingles.is_file():
        for m in RE_TRADUCCION.finditer(ingles.read_text(encoding="utf-8")):
            evento = eventos.get(m.group(1))
            if not evento:
                continue
            valor = next(g for g in m.groups()[2:] if g is not None)
            evento["en"]["title" if m.group(2) == "title" else "short"] = texto_plano(valor)
    # Los objetos con id pero sin título (guías, etiquetas) no son eventos.
    eventos = {k: v for k, v in eventos.items() if v["es"]["title"]}
    # Sin traducción, el inglés muestra el español (como la línea del tiempo).
    for evento in eventos.values():
        for campo in ("title", "short"):
            evento["en"][campo] = evento["en"][campo] or evento["es"][campo]
    return eventos


def ids_ligados(datos: dict) -> dict[str, list[str]]:
    """{id de evento: [«pregunta Q1» / «postura P3», …]} en el orden del árbol."""

    ligados: dict[str, list[str]] = {}
    for tipo, coleccion in (("pregunta", datos.get("questions", {})), ("postura", datos.get("postures", {}))):
        for clave, item in coleccion.items():
            for event_id in item.get("timeline_events") or []:
                ligados.setdefault(event_id, []).append(f"{tipo} {clave}")
    return ligados


def escribir_cache(eventos: dict[str, dict], destino: Path = CACHE) -> None:
    salida = {}
    for event_id in sorted(eventos):
        e = eventos[event_id]
        salida[event_id] = {
            "year": e["yearText"] or e["year"],
            "url": URL_TIMELINE.format(id=event_id),
            "es": e["es"],
            "en": e["en"],
        }
    payload = json.dumps(salida, ensure_ascii=False, indent=1)
    destino.write_text(
        "/* Generado por scripts/eventos_timeline.py; no editar a mano. */\n"
        "/* Eventos de la línea del tiempo ligados desde el árbol ({ [[evento:<id>]] }). */\n"
        f"window.__ARBOL_EVENTOS_TIMELINE__ = {payload};\n",
        encoding="utf-8", newline="\n")


def generar(datos: dict, carpeta: Path, destino: Path = CACHE) -> list[str]:
    """Escribe el caché y devuelve las advertencias."""

    ligados = ids_ligados(datos)
    if not (carpeta / "src" / "app" / "data" / "timeline.data.ts").is_file():
        aviso = f"no encuentro la línea del tiempo en {carpeta}"
        if not destino.exists():
            escribir_cache({}, destino)
        return [aviso + ("; se conserva el caché anterior" if ligados else "")]
    eventos = leer_eventos(carpeta)
    avisos = []
    elegidos = {}
    for event_id, donde in ligados.items():
        if event_id in eventos:
            elegidos[event_id] = eventos[event_id]
        else:
            avisos.append(f"el evento «{event_id}» no existe en la línea del tiempo ({', '.join(donde)})")
    escribir_cache(elegidos, destino)
    return avisos


# ---------------------------------------------------------------- sugerencias --

def normalizar(texto: str) -> str:
    texto = unicodedata.normalize("NFD", texto.lower())
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    return " ".join(re.sub(r"[^a-z0-9]+", " ", texto).split())


PALABRAS_VACIAS = {"de", "del", "la", "el", "los", "las", "y", "en", "a", "the", "of", "and", "un", "una"}


def frases_de_evento(evento: dict) -> list[str]:
    """Frases que, si aparecen tal cual, sugieren que el texto habla del evento:
    el título completo, el título sin paréntesis y lo que va entre paréntesis."""

    titulo = evento["es"]["title"]
    frases = {titulo, re.sub(r"\s*\([^)]*\)", "", titulo)}
    frases.update(re.findall(r"\(([^)]+)\)", titulo))
    salida = []
    for frase in frases:
        n = normalizar(frase)
        palabras = [p for p in n.split() if p not in PALABRAS_VACIAS]
        # Una sola palabra corta (p. ej. «LXX», «Arrio») da demasiados falsos positivos.
        if len(n) >= 6 and (len(palabras) >= 2 or len(n) >= 8):
            salida.append(n)
    return sorted(set(salida), key=len, reverse=True)


def notas_por_ruta() -> dict[str, str]:
    if not NOTAS.is_file():
        return {}
    fuente = NOTAS.read_text(encoding="utf-8")
    try:
        return json.loads(fuente[fuente.index("{"): fuente.rindex("}") + 1])
    except ValueError:
        return {}


def sugerir(datos: dict, eventos: dict[str, dict]) -> list[dict]:
    """Candidatos evento → pregunta/postura. Solo un reporte: no escribe nada."""

    notas = notas_por_ruta()
    textos = []  # (sujeto, descripción, texto normalizado, de dónde)
    for tipo, coleccion in (("pregunta", datos.get("questions", {})), ("postura", datos.get("postures", {}))):
        for clave, item in coleccion.items():
            nombre = item.get("formal_text") or item.get("label") or clave
            propio = " ".join(filter(None, [item.get("formal_text"), item.get("colloquial_hint"),
                                            item.get("label")]))
            textos.append((f"{tipo} {clave}", nombre, normalizar(propio), "su texto"))
            for enlace in item.get("wikilinks") or []:
                ruta = enlace.get("vault_path")
                nota = notas.get(ruta or "") if ruta else None
                if nota:
                    textos.append((f"{tipo} {clave}", nombre, normalizar(nota),
                                   f"el documento ligado «{Path(ruta).stem}»"))
    candidatos = []
    vistos = set()
    for event_id, evento in eventos.items():
        if evento.get("era"):
            continue
        for frase in frases_de_evento(evento):
            patron = re.compile(r"\b" + re.escape(frase) + r"\b")
            for sujeto, nombre, texto, origen in textos:
                if (event_id, sujeto) in vistos or not patron.search(texto):
                    continue
                vistos.add((event_id, sujeto))
                candidatos.append({"evento": event_id, "titulo": evento["es"]["title"], "anio": evento["year"],
                                   "sujeto": sujeto, "nombre": nombre, "frase": frase, "origen": origen})
    return candidatos


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--sugerir", action="store_true", help="solo reporta candidatos; no escribe nada")
    args = parser.parse_args(argv)
    datos = json.loads(DATOS_ARBOL.read_text(encoding="utf-8"))
    carpeta = carpeta_timeline()
    if args.sugerir:
        if not (carpeta / "src" / "app" / "data" / "timeline.data.ts").is_file():
            print(f"No encuentro la línea del tiempo en {carpeta}.")
            return 1
        candidatos = sugerir(datos, leer_eventos(carpeta))
        print(f"Candidatos (evento → pregunta/postura): {len(candidatos)}")
        for c in candidatos:
            print(f"  {c['evento']} ({c['anio']}, «{c['titulo']}») → {c['sujeto']}: {c['nombre'][:90]}"
                  f" — «{c['frase']}» aparece en {c['origen']}")
        return 0
    avisos = generar(datos, carpeta)
    ligados = ids_ligados(datos)
    print(f"Eventos de la línea del tiempo: {len(ligados) - sum('no existe' in a for a in avisos)} ligados desde el árbol.")
    for aviso in avisos:
        print(f"  Advertencia: {aviso}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
