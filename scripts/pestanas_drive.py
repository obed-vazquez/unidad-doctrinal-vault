#!/usr/bin/env python3
"""Pestañas de documento de Google Docs en la sincronización de Drive.

Google exporta todas las pestañas de un documento pegadas en un solo Markdown.
Este módulo decide, pestaña por pestaña, cuáles se muestran:

- Documento con una sola pestaña: se exporta igual que siempre.
- Documento con varias: se consulta scripts/pestanas-documentos.json. Por cada
  pestaña que no esté configurada se pregunta en la consola si se muestra o se
  oculta, y la respuesta se guarda en ese archivo (versionado).
- Sin consola interactiva: la primera pestaña sin configurar se muestra (es el
  documento) y las demás se ocultan; nada se guarda y la salida avisa que quedan
  pendientes de decidir.

Las pestañas que se muestran se exportan una por una y se unen en el .md; antes
de cada una va un marcador <!-- pestaña: Título --> para que el convertidor a
Argdown y el visor sepan dónde empieza cada pestaña.
"""

from __future__ import annotations

import json
import logging
import sys
import time
from dataclasses import dataclass
from pathlib import Path

CONFIG = Path(__file__).resolve().parent / "pestanas-documentos.json"
MARCADOR = "<!-- pestaña: {titulo} -->"
EXPORTAR_URL = "https://docs.google.com/document/d/{id}/export"

log = logging.getLogger("sync_drive")


@dataclass
class Pestana:
    id: str
    titulo: str


def pestanas_planas(tabs: list[dict] | None) -> list[Pestana]:
    """Las pestañas en el orden en que se ven, con las subpestañas tras su madre."""

    salida: list[Pestana] = []
    for t in tabs or []:
        p = t.get("tabProperties") or {}
        salida.append(Pestana(p.get("tabId", ""), p.get("title") or "(sin título)"))
        salida.extend(pestanas_planas(t.get("childTabs")))
    return salida


class Pestanas:
    """Estado de una corrida: servicios de Google, configuración y pendientes."""

    def __init__(self, creds, config: Path = CONFIG, interactivo: bool | None = None):
        from google.auth.transport.requests import AuthorizedSession
        from googleapiclient.discovery import build

        self.docs = build("docs", "v1", credentials=creds, cache_discovery=False)
        self.sesion = AuthorizedSession(creds)
        self.ruta_config = config
        self.config = self._leer_config()
        self.interactivo = sys.stdin.isatty() if interactivo is None else interactivo
        self.pendientes: list[str] = []
        self.cambio = False

    # -- configuración -------------------------------------------------------

    def _leer_config(self) -> dict:
        if self.ruta_config.is_file():
            datos = json.loads(self.ruta_config.read_text(encoding="utf-8"))
        else:
            datos = {}
        datos.setdefault("documentos", {})
        return datos

    def guardar(self) -> None:
        if not self.cambio:
            return
        datos = {
            "_comentario": (
                "Qué pestañas de cada Google Doc se publican. Lo escribe "
                "scripts/sync_drive_markdown.py al preguntar en la consola; se puede "
                "editar a mano (mostrar: true/false). Clave: id del documento y de la pestaña."
            ),
            "documentos": self.config["documentos"],
        }
        self.ruta_config.write_text(
            json.dumps(datos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
        )
        log.info("Pestañas: configuración guardada en %s", self.ruta_config.name)

    def decidir(self, doc_id: str, doc_nombre: str, pestanas: list[Pestana]) -> list[Pestana]:
        """Las pestañas que se muestran, en orden."""

        doc = self.config["documentos"].setdefault(doc_id, {"nombre": doc_nombre, "pestanas": {}})
        doc["nombre"] = doc_nombre
        mostrar: list[Pestana] = []
        for indice, p in enumerate(pestanas):
            entrada = doc["pestanas"].get(p.id)
            if entrada is None:
                decision = self._preguntar(doc_nombre, p, indice, len(pestanas))
                if decision is None:
                    # Sin consola: la primera se muestra (es el documento), las demás no.
                    decision = indice == 0
                    self.pendientes.append(
                        f"«{doc_nombre}» › «{p.titulo}» ({'se muestra' if decision else 'se oculta'}) "
                        f"[documento {doc_id}, pestaña {p.id}]"
                    )
                else:
                    doc["pestanas"][p.id] = {"nombre": p.titulo, "mostrar": decision}
                    self.cambio = True
            else:
                decision = bool(entrada.get("mostrar"))
                if entrada.get("nombre") != p.titulo:
                    entrada["nombre"] = p.titulo
                    self.cambio = True
            if decision:
                mostrar.append(p)
        if not doc["pestanas"]:
            del self.config["documentos"][doc_id]
        return mostrar

    def _preguntar(self, doc_nombre: str, p: Pestana, indice: int, total: int) -> bool | None:
        if not self.interactivo:
            return None
        print(
            f"\nEl documento «{doc_nombre}» tiene {total} pestañas. "
            f"Pestaña nueva {indice + 1}/{total}: «{p.titulo}».",
            flush=True,
        )
        while True:
            try:
                r = input("  ¿Mostrarla en el vault y en el visor? [s = mostrar / n = ocultar]: ")
            except EOFError:
                return None
            r = r.strip().lower()
            if r in ("s", "si", "sí", "y", "yes"):
                return True
            if r in ("n", "no"):
                return False

    # -- Google --------------------------------------------------------------

    def listar(self, doc_id: str) -> list[Pestana] | None:
        """Las pestañas del documento, o None si no se pudieron leer."""

        try:
            d = self.docs.documents().get(
                documentId=doc_id,
                includeTabsContent=True,
                fields="tabs(tabProperties(tabId,title),childTabs(tabProperties(tabId,title),childTabs(tabProperties(tabId,title))))",
            ).execute()
        except Exception as error:  # noqa: BLE001 — se exporta el documento entero
            log.warning("Pestañas: no se pudieron leer las de %s (%s); se exporta completo.", doc_id, error)
            return None
        return pestanas_planas(d.get("tabs"))

    def exportar_pestana(self, doc_id: str, pestana: Pestana, cabeceras: dict[str, str]) -> bytes:
        espera = 1.0
        for intento in range(6):
            r = self.sesion.get(
                EXPORTAR_URL.format(id=doc_id),
                params={"format": "md", "tab": pestana.id},
                headers=cabeceras,
                timeout=120,
            )
            if r.status_code == 200:
                return r.content
            if r.status_code not in (429, 500, 502, 503, 504) or intento == 5:
                raise RuntimeError(f"HTTP {r.status_code} al exportar la pestaña «{pestana.titulo}»")
            time.sleep(espera)
            espera = min(espera * 2, 30)
        raise RuntimeError("no se pudo exportar")  # pragma: no cover

    def exportar(self, doc_id: str, doc_nombre: str, cabeceras: dict[str, str]) -> bytes | None:
        """El Markdown del documento con solo las pestañas que se muestran, o None
        si el documento tiene una sola pestaña (o no se pudieron leer) y debe
        exportarse como siempre."""

        pestanas = self.listar(doc_id)
        if not pestanas or len(pestanas) < 2:
            return None
        visibles = self.decidir(doc_id, doc_nombre, pestanas)
        ocultas = [p.titulo for p in pestanas if p not in visibles]
        log.info(
            "Pestañas de «%s»: se muestran %s; se ocultan %s",
            doc_nombre,
            [p.titulo for p in visibles] or "ninguna",
            ocultas or "ninguna",
        )
        partes: list[bytes] = []
        for p in visibles:
            contenido = self.exportar_pestana(doc_id, p, cabeceras).rstrip()
            if len(visibles) > 1:
                contenido = MARCADOR.format(titulo=p.titulo).encode("utf-8") + b"\n\n" + contenido
            partes.append(contenido)
        return b"\n\n".join(partes) + b"\n" if partes else b""

    def resumen(self) -> None:
        if self.pendientes:
            log.warning(
                "Pestañas pendientes de decidir (no hay consola para preguntar; corre "
                "la sincronización en una terminal): %s",
                "; ".join(self.pendientes),
            )
