#!/usr/bin/env python3
"""Pruebas de las ligas del árbol a eventos de la línea del tiempo."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from convertir_posturas_creencias import (  # noqa: E402
    display_text, parse_groups, parse_wikilinks, strip_event_links, timeline_event_ids)
import eventos_timeline as et  # noqa: E402

DATOS_TS = """
export const TIMELINE: TimelineNode[] = [
  { id: 'era-x', era: true, year: '300 a.C.', title: 'Una era', shortDesc: 'Era.' },
  {
    id: 'kehukee',
    year: '1827',
    title: 'Declaración de Kehukee',
    tags: ['historia'],
    shortDesc: 'La Asociación de <em>Kehukee</em> rechaza las misiones.',
    fullDesc: `Texto largo con title: 'falso' dentro.`,
  },
  { id: 'nicea', year: '325', yearText: 'año 325', title: "Concilio de Nicea", shortDesc: 'Credo.' },
];
"""
EN_TS = """
export const EN = {
  'kehukee.title': { src: 'a', text: `The Kehukee Declaration` },
  'kehukee.shortDesc': { src: 'b', text: `The association rejects missions.` },
};
"""


class Ligas(unittest.TestCase):
    def test_ids_en_orden_y_sin_repetir(self):
        texto = "¿Pregunta? { [[evento:nicea]], [[Evento: Kehukee]] } { [[evento:nicea]] }"
        self.assertEqual(timeline_event_ids(texto), ["nicea", "kehukee"])

    def test_no_es_tradicion_ni_nota_ni_texto(self):
        raw = "Postura {Bautistas, [[evento:kehukee]]}"
        self.assertEqual([t["name"] for t in parse_groups(raw)], ["Bautistas"])
        self.assertEqual(parse_groups("Postura { [[evento:kehukee]] }"), [])
        self.assertEqual(parse_wikilinks(raw, Path("."), Path(".")), [])
        self.assertNotIn("evento", display_text(raw))

    def test_quitar_ligas_limpia_comas(self):
        self.assertEqual(" ".join(strip_event_links("A {[[evento:x]], B}").split()), "A {B}")
        self.assertEqual(" ".join(strip_event_links("A {B, [[evento:x]]}").split()), "A {B}")


class Eventos(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        base = Path(self.dir.name) / "src" / "app" / "data"
        base.mkdir(parents=True)
        (base / "timeline.data.ts").write_text(DATOS_TS, encoding="utf-8")
        (base / "timeline.en.ts").write_text(EN_TS, encoding="utf-8")
        self.carpeta = Path(self.dir.name)

    def tearDown(self):
        self.dir.cleanup()

    def test_lee_eventos_es_en(self):
        ev = et.leer_eventos(self.carpeta)
        k = ev["kehukee"]
        self.assertEqual(k["year"], "1827")
        self.assertEqual(k["es"]["title"], "Declaración de Kehukee")
        self.assertEqual(k["es"]["short"], "La Asociación de Kehukee rechaza las misiones.")
        self.assertEqual(k["en"]["title"], "The Kehukee Declaration")
        # sin traducción, el inglés usa el español
        self.assertEqual(ev["nicea"]["en"]["title"], "Concilio de Nicea")
        self.assertEqual(ev["nicea"]["yearText"], "año 325")

    def test_genera_cache_y_avisa_ids_desconocidos(self):
        datos = {"questions": {"Q1": {"timeline_events": ["nicea", "inexistente"]}},
                 "postures": {"P1": {"timeline_events": ["kehukee"]}}}
        destino = self.carpeta / "cache.js"
        avisos = et.generar(datos, self.carpeta, destino)
        self.assertEqual(len(avisos), 1)
        self.assertIn("inexistente", avisos[0])
        self.assertIn("pregunta Q1", avisos[0])
        texto = destino.read_text(encoding="utf-8")
        self.assertIn("window.__ARBOL_EVENTOS_TIMELINE__", texto)
        self.assertIn('"year": "año 325"', texto)
        self.assertIn("#/timeline?event=kehukee", texto)
        self.assertNotIn("inexistente", texto)

    def test_sin_linea_del_tiempo_conserva_cache(self):
        destino = self.carpeta / "cache.js"
        destino.write_text("anterior", encoding="utf-8")
        avisos = et.generar({"questions": {"Q1": {"timeline_events": ["x"]}}, "postures": {}},
                            self.carpeta / "no-existe", destino)
        self.assertTrue(avisos)
        self.assertEqual(destino.read_text(encoding="utf-8"), "anterior")

    def test_sugerencias_por_titulo(self):
        ev = et.leer_eventos(self.carpeta)
        datos = {"questions": {"Q1": {"formal_text": "¿Aceptas el Concilio de Nicea?", "wikilinks": []}},
                 "postures": {"P1": {"label": "Era cualquiera", "wikilinks": []}}}
        c = et.sugerir(datos, ev)
        self.assertEqual([(x["evento"], x["sujeto"]) for x in c], [("nicea", "pregunta Q1")])


if __name__ == "__main__":
    unittest.main()
