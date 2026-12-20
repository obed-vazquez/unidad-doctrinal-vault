#!/usr/bin/env python3
"""Traduce al inglés los documentos de análisis vinculados desde el árbol.

La traducción es por fragmento (cada línea del Markdown, sin su sangría, viñeta
ni marca de encabezado) y se guarda en una caché versionada:
recursos/diagramas/arbol-web/datos/traducciones-docs-en.cache.json (RF-22, RF-23).
Al regenerar, solo los fragmentos que no están en la caché se mandan al
traductor automático (MyMemory); nunca el documento completo. Si un fragmento no
se puede traducir, se conserva en español y la generación sigue.

Los enlaces, las anclas de Google y las URL se sustituyen por marcadores antes de
traducir y se restituyen después, así que cambiar una liga no invalida la caché.
Un documento escrito en inglés se publica tal cual.

Salida: datos/notas-en.cache.js (window.__ARBOL_NOTAS_EN__ = {ruta: markdown}).

Para la traducción inicial hecha a mano:
  python scripts/traducir_docs_en.py --exportar-pendientes pendientes.json
  (se traduce el JSON: {fragmento: traducción})
  python scripts/traducir_docs_en.py --importar traducidos.json
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path

import argdown_analisis as a
from traducir_arbol_en import traducir_remoto

DATOS = a.REPO / "recursos" / "diagramas" / "arbol-web" / "datos"
CACHE = DATOS / "traducciones-docs-en.cache.json"
NOTAS_EN = DATOS / "notas-en.cache.js"
NOTAS_EN_GLOBAL = "__ARBOL_NOTAS_EN__"

RE_LINEA = re.compile(r"^(\s*(?:>\s*)*(?:(?:\d+[.)]|[*+\-])\s+)?(?:#{1,6}\s+)?)(.*?)(\s*)$")
# Lo que no se traduce: destino de enlaces, anclas {#…}, URL sueltas e imágenes.
RE_PROTEGIDO = re.compile(
    r"!\[[^\]]*\]\[[^\]]*\]"          # ![][image1]
    r"|!\[[^\]]*\]\([^)]*\)"          # ![alt](url)
    r"|\]\([^)\s]*\)"                 # ](url) de un enlace
    r"|\{#[^}]*\}"                    # {#ancla}
    r"|https?://[^\s)\]>]+"           # URL suelta
)
RE_MARCADOR = re.compile(r"⟦(\d+)⟧")
RE_SIN_TRADUCIR = re.compile(r"^\s*(<!--.*-->|\[[^\]]+\]:\s*<?data:.*)\s*$")

# La detección de idioma vive en argdown_analisis (también decide ahí cómo se
# convierte un documento escrito en inglés).
puntaje_idioma = a.puntaje_idioma
esta_en_ingles = a.esta_en_ingles


def proteger(contenido: str) -> tuple[str, list[str]]:
    guardados: list[str] = []

    def sustituir(m: re.Match) -> str:
        guardados.append(m.group(0))
        return f"⟦{len(guardados) - 1}⟧"

    return RE_PROTEGIDO.sub(sustituir, contenido), guardados


def restituir(texto: str, guardados: list[str]) -> str | None:
    """Vuelve a poner lo protegido; None si la traducción perdió algún marcador."""

    encontrados = [int(n) for n in RE_MARCADOR.findall(texto)]
    if sorted(encontrados) != list(range(len(guardados))):
        return None
    return RE_MARCADOR.sub(lambda m: guardados[int(m.group(1))], texto)


def fragmentos(markdown: str):
    """(índice de línea, prefijo, fragmento protegido, guardados, sufijo) de cada
    línea con texto traducible."""

    for i, linea in enumerate(markdown.split("\n")):
        if RE_SIN_TRADUCIR.match(linea):
            continue
        m = RE_LINEA.match(linea)
        prefijo, contenido, sufijo = m.group(1), m.group(2), m.group(3)
        if not re.search(r"[A-Za-zÁÉÍÓÚÑáéíóúñ]", contenido):
            continue
        protegido, guardados = proteger(contenido)
        if not re.search(r"[A-Za-zÁÉÍÓÚÑáéíóúñ]", RE_MARCADOR.sub("", protegido)):
            continue
        yield i, prefijo, protegido, guardados, sufijo


def cargar_cache(ruta: Path = CACHE) -> dict[str, str]:
    if ruta.is_file():
        return json.loads(ruta.read_text(encoding="utf-8"))
    return {}


def guardar_cache(cache: dict[str, str], ruta: Path = CACHE) -> None:
    ordenado = dict(sorted(cache.items()))
    ruta.write_text(json.dumps(ordenado, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")


class Traductor:
    def __init__(self, cache: dict[str, str], remoto: bool = True):
        self.cache = cache
        self.remoto = remoto
        self.nuevos = 0
        self.fallidos = 0

    def fragmento(self, protegido: str) -> str | None:
        if protegido in self.cache:
            return self.cache[protegido]
        if esta_en_ingles(protegido):
            return protegido
        if not self.remoto:
            return None
        traducido = traducir_remoto(protegido)
        time.sleep(0.18)
        if traducido and len(RE_MARCADOR.findall(traducido)) == len(RE_MARCADOR.findall(protegido)):
            self.cache[protegido] = traducido
            self.nuevos += 1
            return traducido
        self.fallidos += 1
        return None


def traducir_documento(markdown: str, traductor: Traductor) -> str:
    markdown = a.quitar_bloque(markdown)
    if esta_en_ingles(markdown):
        return markdown
    lineas = markdown.split("\n")
    for i, prefijo, protegido, guardados, sufijo in fragmentos(markdown):
        traducido = traductor.fragmento(protegido)
        if traducido is None:
            continue
        restituido = restituir(traducido, guardados)
        if restituido is not None:
            lineas[i] = prefijo + restituido + sufijo
    return "\n".join(lineas)


def pendientes(rutas: list[str], cache: dict[str, str]) -> list[str]:
    faltan: dict[str, None] = {}
    for ruta in rutas:
        archivo = a.REPO / ruta
        if not archivo.is_file():
            continue
        markdown = a.quitar_bloque(archivo.read_text(encoding="utf-8"))
        if esta_en_ingles(markdown):
            continue
        for _, _, protegido, _, _ in fragmentos(markdown):
            if protegido not in cache and not esta_en_ingles(protegido):
                faltan[protegido] = None
    return list(faltan)


def escribir_notas_en(notas: dict[str, str], destino: Path = NOTAS_EN) -> None:
    payload = json.dumps(notas, ensure_ascii=False, indent=2)
    destino.write_text(
        "/* Generado por scripts/traducir_docs_en.py; no editar a mano. */\n"
        "/* Documentos de análisis vinculados, en inglés (respaldo file://). */\n"
        f"window.{NOTAS_EN_GLOBAL} = {payload};\n",
        encoding="utf-8", newline="\n")


def traducir(rutas: list[str], remoto: bool = True) -> dict[str, str]:
    cache = cargar_cache()
    traductor = Traductor(cache, remoto)
    notas: dict[str, str] = {}
    for ruta in rutas:
        archivo = a.REPO / ruta
        if archivo.is_file():
            notas[ruta] = traducir_documento(archivo.read_text(encoding="utf-8"), traductor)
    guardar_cache(cache)
    escribir_notas_en(notas)
    print(f"Traducción: {len(notas)} documentos en inglés; {traductor.nuevos} fragmentos nuevos "
          f"traducidos; {traductor.fallidos} se quedaron en español.")
    return notas


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--exportar-pendientes", type=Path, help="escribe los fragmentos sin traducción y termina")
    p.add_argument("--importar", type=Path, help="agrega a la caché un JSON {fragmento: traducción}")
    p.add_argument("--sin-traductor", action="store_true", help="no consulta MyMemory; solo la caché")
    p.add_argument("rutas", nargs="*", help="rutas del vault (por omisión: las vinculadas desde el árbol)")
    args = p.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    rutas = args.rutas or a.documentos_vinculados()
    if args.importar:
        cache = cargar_cache()
        nuevos = json.loads(args.importar.read_text(encoding="utf-8"))
        validos = {k: v for k, v in nuevos.items()
                   if v and len(RE_MARCADOR.findall(k)) == len(RE_MARCADOR.findall(v))}
        cache.update(validos)
        guardar_cache(cache)
        print(f"Importados {len(validos)} de {len(nuevos)} fragmentos a la caché.")
        return 0
    if args.exportar_pendientes:
        faltan = pendientes(rutas, cargar_cache())
        args.exportar_pendientes.write_text(
            json.dumps({f: "" for f in faltan}, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"{len(faltan)} fragmentos pendientes → {args.exportar_pendientes}")
        return 0
    traducir(rutas, remoto=not args.sin_traductor)
    return 0


if __name__ == "__main__":
    sys.exit(main())
