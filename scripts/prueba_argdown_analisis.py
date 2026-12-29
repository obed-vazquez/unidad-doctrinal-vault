"""Pruebas del convertidor de documentos de análisis a Argdown.

Uso: python scripts/prueba_argdown_analisis.py
Requisitos: recursos/diagramas/arbol-web/specs/analisis-profundo/conversion-argdown.md
Las pruebas de validez (RNF-1) usan @argdown (Node); se omiten si no está instalado
(«npm install» en la raíz del repo).
"""

import contextlib
import io
import json
import re
import shutil
import subprocess
import tempfile
import textwrap
import unittest
from pathlib import Path
from unittest import mock

import argdown_analisis as a

# Documento de prueba con el estilo de la exportación de Google Docs:
# encabezados dentro de listas, escapes, numeración mixta y sangría irregular.
DOCUMENTO = textwrap.dedent("""\
    ## Doctrina de prueba \\[[Base](#base), [Pub](https://example.com/pub)\\]

    1. # Definiciónes

       1. **Postura Uno**. La primera postura se define así.
          1. **R:** La definición de la primera es ambigua.
       2. **Postura Dos**. La segunda postura se define así.

    2. # Conclusiones Provisionales del Análisis

       [La conclusión del análisis](https://example.com/conclusion)

    3. # Árbol Dialéctico

       1. ## Postura Uno

          1. ### A Favor

             1. #### Versiculos

                1) # [Jn 3:16](https://bible.com/jn.3.16) **“De tal manera amó Dios al mundo”**. Argumentación del versículo.
                   1) # **R:** Réplica al versículo.
                      1) **R:** Contrarréplica a la réplica.
                         1) **R:** Tercer nivel de réplica.
                2) ##### **Agrupador de prueba**
                   1) Argumento dentro del agrupador.

             2. #### Ideas o metáforas

                1) **\\[Conjunto\\]** Existe un ser inteligente que legisló las leyes naturales.
                   1) Existen leyes de la naturaleza.
                      1) **R:** Las leyes naturales son descriptivas.
                   2) Toda ley requiere un legislador.
                   3) **R:** Las premisas no llevan a esa conclusión.
                2) \\[[Múltiple](https://example.com/def)\\] Jesucristo es el centro de autoridad.
                   1) El Antiguo Testamento tiene autoridad.
                   2) El Nuevo Testamento tiene autoridad.
                3) [Conjunto](https://example.com/def) es una palabra con liga, no una marca.
                4) Argumento repetido en ambas posturas.

          2. ### En Contra

             1. #### Ideas y Metáforas

                1) Argumento en contra de la primera.

       2. ## Postura Dos

          1. ### En Contra

             1. #### Versículos

                1) Argumento repetido en ambas posturas.
    """)

PLANTILLA = textwrap.dedent("""\
    1. ## Idea1
       1. ### A Favor
          1. #### Versiculos
             1) # [Mt 25:10-12](https://bible.com/mat.25.10-12) **“...vinieron también las otras vírgenes”**
                1) # **R:** \\<Réplica\\> [¿De qué está hablando?](https://docs.google.com/x)
             2) ##### **Título agrupador (subtemas)**
    """)

PLANTILLA_EN = textwrap.dedent("""\
    1. # idea1
       1. ## In favor
          1. ### Verses
             1) # [Mt 25.10-12 (1602P)](https://ebible.org/x): **"...the bridegroom came...";** \\<Argumentation\\>
                1) # **R:** \\<Rebuttal\\>
                   1) **R:** \\<counter-Rebuttal\\>
             2) #### Title grouping(sub)
          2. ### Ideas or metaphors
       2. ## Against
    2. # Idea2
       1. ## In favor
       2. ## Against
    """)

# Documento escrito en inglés con la plantilla en inglés; conserva restos de
# la plantilla (el versículo de ejemplo con otra versión y la réplica vacía).
DOCUMENTO_EN = textwrap.dedent("""\
    ## **The Bible is the Word of God** \\[[Base](https://docs.google.com/document/d/abc)\\]

    Description of the topic and the two points of view that are discussed in this analysis.

    1. # The Bible is the Word of God
       1. ## **In favor**
          1. ### **Verses**
             1) [2 Tim 3:16](https://bible.com/2ti.3.16): all Scripture is given by inspiration of God.
                1) **R:** The verse speaks of the Old Testament only.
             2) [Mt 25.10-12](http://bible.com/1/mat.25.10-12): "...the bridegroom came...";
                1) **R:** \\<Rebuttal\\>
          2. ### **Ideas or Metaphors**
             1) The prophecies that were fulfilled show that it comes from God.
       2. ## **Against**
          1. ### **Verses**
             1) The people have modified the text over the centuries.
    2. # The Bible is a human book
       1. ## **In favor**
          1. ### **Ideas and Metaphors**
             1) It was written by many authors over many centuries.
       2. ## **Against**
          1. ### **Verses**
             1) The authors agree with each other although they lived in different times.
    """)

# Escrito en inglés pero sin nombrar las posturas: quedó «idea1» / «Idea2».
SIN_NOMBRES_EN = textwrap.dedent("""\
    1. # idea1
       1. ## In favor
          1. ### Verses
             1) A real argument that was written in the template.
    2. # Idea2
       1. ## Against
          1. ### Ideas or metaphors
             1) Another real argument that was written in the template.
    """)

UNA_POSTURA = textwrap.dedent("""\
    1. # Sola
       1. ## A Favor
          1. Un argumento.
    """)

TRES_POSTURAS = textwrap.dedent("""\
    1. # Una
       1. ## A Favor
          1. Argumento de una.
    2. # Dos
       1. ## A Favor
          1. Argumento de dos.
    3. # Tres
       1. ## En Contra
          1. Argumento de tres.
    """)

DOS_PESTANAS = textwrap.dedent("""\
    <!-- pestaña: Primera -->

    1. # Alfa
       1. ## A Favor
          1. Argumento de alfa.
    2. # Beta
       1. ## En Contra
          1. Argumento contra beta.

    <!-- pestaña: Segunda -->

    1. # Gamma
       1. ## A Favor
          1. Argumento de gamma.
    2. # Delta
       1. ## A Favor
          1. Argumento de delta.
    """)


def node_disponible() -> bool:
    return bool(shutil.which("node")) and (a.REPO / "node_modules" / "@argdown" / "node").is_dir()


class Repo:
    """Un repositorio temporal con la carpeta apologética/ y la plantilla."""

    def __init__(self, documentos: dict[str, str]):
        self.tmp = tempfile.TemporaryDirectory()
        self.raiz = Path(self.tmp.name)
        plantilla = self.raiz / "apologética" / "Análisis de Doctrinas" / "Procesos Análisis de Doctrinas"
        plantilla.mkdir(parents=True)
        (plantilla / "Plantilla de Definición de Análisis Apologético.md").write_text(PLANTILLA, encoding="utf-8")
        (plantilla / "_Template_.md").write_text(PLANTILLA_EN, encoding="utf-8")
        for ruta, texto in documentos.items():
            archivo = self.raiz / ruta
            archivo.parent.mkdir(parents=True, exist_ok=True)
            archivo.write_text(texto, encoding="utf-8")

    def convertir(self, ruta: str) -> a.Resultado:
        return a.convertir_documento(ruta, self.raiz)

    def cerrar(self):
        self.tmp.cleanup()


RUTA = "apologética/Análisis de Doctrinas/Prueba.md"


class Conversion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.repo = Repo({RUTA: DOCUMENTO})
        cls.resultado = cls.repo.convertir(RUTA)
        cls.argdown = cls.resultado.argdown or ""

    @classmethod
    def tearDownClass(cls):
        cls.repo.cerrar()

    def test_genera_argdown(self):  # RF-5, RF-14
        self.assertIsNotNone(self.resultado.argdown, self.resultado.motivo)

    def test_posturas_contrarias_con_definicion(self):  # RF-6, RF-7
        self.assertIn("[Postura Uno]: La primera postura se define así. #postura-a", self.argdown)
        self.assertIn("  >< [Postura Dos]", self.argdown)

    def test_replica_de_la_definicion_ataca_la_postura(self):  # RF-11
        self.assertRegex(self.argdown, r"La definición de la primera es ambigua\. #replica\n  -> \[Postura Uno\]")

    def test_cita_con_enlace_y_origen(self):  # RF-8, RF-9
        self.assertIn("<Jn 3:16 — Argumentación del versículo>: [Jn 3:16](https://bible.com/jn.3.16)", self.argdown)
        self.assertRegex(self.argdown, r"#favor #versiculo\n  \+> \[Postura Uno\]")

    def test_replicas_en_cadena(self):  # RF-10
        self.assertRegex(self.argdown, r"Réplica al versículo\. #replica\n  -> <Jn 3:16 — Argumentación del versículo>")
        self.assertRegex(self.argdown, r"Contrarréplica a la réplica\. #replica\n  -> <R: Réplica al versículo>")
        self.assertRegex(self.argdown, r"Tercer nivel de réplica\. #replica\n  -> <R: Contrarréplica a la réplica>")

    def test_agrupador(self):  # RF-12
        self.assertIn("#### Agrupador de prueba", self.argdown)

    def test_ideas_y_metaforas_es_seccion(self):  # reglas: nombres de la sección de ideas
        self.assertIn("## En contra: Postura Uno", self.argdown)
        self.assertRegex(self.argdown, r"Argumento en contra de la primera\. #contra #idea\n  -> \[Postura Uno\]")

    def test_conclusion(self):  # RF-13
        self.assertIn("[La conclusión del análisis](https://example.com/conclusion) #resolucion", self.argdown)

    def test_bloque_en_el_markdown(self):  # RF-14
        md = a.insertar_bloque(DOCUMENTO, self.argdown)
        self.assertIn("```argdown", md)
        self.assertEqual(a.quitar_bloque(md), DOCUMENTO)

    def test_conjunto(self):  # notación [Conjunto]
        self.assertIn("(1) [Existen leyes de la naturaleza]: Existen leyes de la naturaleza.", self.argdown)
        self.assertIn("(2) [Toda ley requiere un legislador]: Toda ley requiere un legislador.", self.argdown)
        self.assertRegex(self.argdown, r"----\n\(3\) \[Existe un ser inteligente que legisló las leyes naturales\]")
        # R: bajo una premisa la ataca; R: bajo el argumento ataca la inferencia.
        self.assertRegex(self.argdown, r"descriptivas\. #replica\n  -> \[Existen leyes de la naturaleza\]")
        self.assertRegex(self.argdown, r"no llevan a esa conclusión\. #replica\n  _> <Existe un ser inteligente que legisló las leyes naturales>")
        self.assertNotIn("Conjunto", self.argdown.split("Existe un ser")[0].rsplit("\n", 2)[-1])

    def test_multiple(self):  # notación [Múltiple] (antes [Varias conclusiones])
        self.assertRegex(self.argdown, r"<Jesucristo es el centro de autoridad>: Jesucristo es el centro de autoridad\.[^\n]*\n"
                                       r"  \+> \[El Antiguo Testamento tiene autoridad\]\n"
                                       r"  \+> \[El Nuevo Testamento tiene autoridad\]")
        self.assertRegex(self.argdown, r"\[El Nuevo Testamento tiene autoridad\]: [^\n]*\n  \+> \[Postura Uno\]")

    def test_liga_sola_no_es_marca(self):  # una liga sola nunca cuenta
        self.assertIn("[Conjunto](https://example.com/def) es una palabra con liga", self.argdown)

    def test_duplicados(self):  # RF-24
        self.assertEqual(len(self.resultado.advertencias), 1)
        aviso = self.resultado.advertencias[0]
        self.assertIn("Argumento repetido en ambas posturas", aviso)
        self.assertIn("a favor de «Postura Uno»", aviso)
        self.assertIn("en contra de «Postura Dos»", aviso)
        self.assertEqual(self.argdown.count("Argumento repetido en ambas posturas"), 2 * 2)  # título y texto, dos veces

    @unittest.skipUnless(node_disponible(), "sin Node o @argdown")
    def test_valido_para_argdown(self):  # RNF-1
        render = a.renderizar([self.resultado])
        self.assertIn(RUTA, render, self.resultado.motivo)
        self.assertIn("<svg", render[RUTA]["svg"])

    @unittest.skipUnless(node_disponible(), "sin Node o @argdown")
    def test_svg_con_titulo_y_texto_completo(self):  # RF-19, RF-20 del visor
        svg = a.renderizar([self.resultado])[RUTA]["svg"]
        # Un nodo de texto largo trae su título y, aparte y oculto, el texto completo.
        nodo = re.search(r'<g id="node\d+" class="node ap-revela">[\s\S]*?</a>', svg)
        self.assertIsNotNone(nodo)
        self.assertIn('class="ap-n-titulo"', nodo.group(0))
        self.assertRegex(nodo.group(0), r'class="ap-n-texto" data-tam="[\d.]+" data-escala="[\d.]+" opacity="0"')
        # Los renglones se escriben con letra normal y el grupo se reduce: con un
        # font-size diminuto, la letra mínima del navegador los sacaría de la caja.
        self.assertRegex(nodo.group(0), r'transform="translate\([-\d. ]+\) scale\([\d.]+\)"')
        self.assertIn('font-size="12"', nodo.group(0))
        # Las relaciones en contra llevan trazo discontinuo, además del color.
        self.assertRegex(svg, r'<a xlink:title="attack">\n<path fill="none" stroke-dasharray="7,4"')
        # El texto completo de la definición de la postura va dentro del nodo y en su globo.
        self.assertIn("La primera postura se define así.", svg)
        self.assertRegex(svg, r'xlink:title="La primera postura se define así\.')
        # Un nodo cuyo título es su texto completo no cambia.
        corto = re.search(r'class="(node[^"]*)">\n<title>[^<]*</title>\n<g id="a_node\d+"><a '
                          r'xlink:title="Argumento en contra de la primera\.?"', svg)
        self.assertIsNotNone(corto)
        self.assertEqual(corto.group(1), "node")

    @unittest.skipUnless(node_disponible(), "sin Node o @argdown")
    def test_vista_html_de_argdown(self):  # RF-31 del visor
        html = a.renderizar([self.resultado])[RUTA]["html"]
        self.assertIsNotNone(html)
        # Solo el fragmento del exportador oficial: sin <head>, sin hoja argdown.css
        # ni encabezado del frontmatter, y sin los atributos que el visor no usa.
        self.assertTrue(html.startswith('<div class="argdown">'))
        for prohibido in ("<html", "<head", "<link", "<style", "<script", "<header", "data-line", "has-line"):
            self.assertNotIn(prohibido, html)
        self.assertIn('class="statement', html)
        self.assertIn('class="argument', html)
        self.assertIn("La primera postura se define así.", html)
        # Enunciados con etiqueta y relaciones con su clase, para el estilo del visor.
        self.assertRegex(html, r'class="[^"]*\btag-postura-a\b')
        self.assertRegex(html, r'class="[^"]*\b(support|attack|contradiction)\b[^"]*\brelation\b')
        # HTML bien formado: cada etiqueta abierta se cierra en orden.
        pila = []
        for cierre, nombre in re.findall(r"<(/?)([a-z][a-z0-9]*)\b[^>]*>", html):
            if nombre in ("br", "hr", "img"):
                continue
            if cierre:
                self.assertTrue(pila and pila[-1] == nombre, f"</{nombre}> sin abrir")
                pila.pop()
            else:
                pila.append(nombre)
        self.assertEqual(pila, [])
        # Los enlaces internos apuntan a ids que existen dentro del fragmento.
        ids = set(re.findall(r'\bid="([^"]+)"', html))
        for destino in re.findall(r'href="#([^"]+)"', html):
            self.assertIn(destino, ids)


def traducir_prueba(texto: str) -> str:
    """Traducción línea por línea de DOCUMENTO. Los nombres de sección se traducen
    a propósito con palabras que el convertidor no reconoce: la estructura debe
    salir del original."""

    cambios = [
        ("Definiciónes", "Meanings"), ("Conclusiones Provisionales del Análisis", "Provisional findings"),
        ("Árbol Dialéctico", "Dialectic tree"), ("A Favor", "Supporting"), ("En Contra", "Opposing"),
        ("Versiculos", "Scripture"), ("Versículos", "Scripture"), ("Ideas o metáforas", "Images"),
        ("Ideas y Metáforas", "Images"), ("Postura Uno", "Position One"), ("Postura Dos", "Position Two"),
        ("Réplica al versículo", "Reply to the verse"), ("Conjunto", "Joint"),
        ("Existen leyes de la naturaleza", "There are laws of nature"),
        ("Argumento en contra de la primera", "Argument against the first"),
    ]
    for es, en in cambios:
        texto = texto.replace(es, en)
    return texto


class Ingles(unittest.TestCase):  # RF-21: Argdown en inglés con la estructura del original
    @classmethod
    def setUpClass(cls):
        cls.repo = Repo({RUTA: DOCUMENTO})
        cls.resultado = a.convertir_documento(RUTA, cls.repo.raiz, None, traducir_prueba(DOCUMENTO))
        cls.es = cls.resultado.argdown or ""
        cls.en = cls.resultado.argdown_en or ""

    @classmethod
    def tearDownClass(cls):
        cls.repo.cerrar()

    def test_genera_ingles(self):
        self.assertTrue(self.en, self.resultado.advertencias)

    def test_misma_forma(self):
        for marca in ("<", "  +>", "  ->", "  _>", "  ><", "#replica", "----", "#versiculo", "#idea"):
            self.assertEqual(self.es.count(marca), self.en.count(marca), marca)

    def test_textos_y_rotulos_en_ingles(self):
        self.assertIn("[Position One]: La primera postura se define así. #postura-a", self.en)
        self.assertIn("## In favor: Position One", self.en)
        self.assertIn("### Verses (in favor: Position One) {isGroup: false}", self.en)
        self.assertIn("### Ideas or metaphors (against: Position One) {isGroup: false}", self.en)
        self.assertIn("(1) [There are laws of nature]: There are laws of nature.", self.en)
        self.assertIn("# Resolution {isGroup: false}", self.en)
        self.assertRegex(self.en, r"Reply to the verse\. #replica\n  -> <Jn 3:16 — ")

    def test_lineas_distintas_no_genera(self):
        r = a.convertir_documento(RUTA, self.repo.raiz, None, DOCUMENTO + "\nlínea extra\n")
        self.assertIsNotNone(r.argdown)
        self.assertIsNone(r.argdown_en)
        self.assertTrue(any("inglés" in aviso for aviso in r.advertencias))

    @unittest.skipUnless(node_disponible(), "sin Node o @argdown")
    def test_valido_para_argdown(self):
        render = a.renderizar([self.resultado])
        self.assertIn(RUTA + a.SUFIJO_EN, render, self.resultado.advertencias)


DOCUMENTO_TITULOS = textwrap.dedent("""\
    1. # Alfa
       1. ## A Favor
          1. ### Versículos
             1) \\[Título: El mandato de Pedro\\] [Hch 2:38](https://bible.com/act.2.38) “Arrepentíos, y bautícese cada uno”. El mandato de Pedro integra el bautismo en la conversión.
                1) **R:** \\[Title: Orden de los verbos\\] El perdón se une al arrepentimiento, no al bautismo.
             2) \\[[Título](https://example.com/def)\\]: una liga sola no es título; el elemento sigue con su texto.
    2. # Beta
       1. ## En Contra
          1. ### Ideas o metáforas
             1) \\[Conjunto\\] \\[Título: Argumento de la ley\\] Toda ley tiene legislador.
                1) Existen leyes.
                2) Toda ley requiere legislador.
    """)


class Titulos(unittest.TestCase):  # títulos del diagrama
    def arg(self, texto, replica=False):
        return a.Argumento(texto, None, 0, es_replica=replica)

    def test_titulo_explicito(self):
        repo = Repo({"apologética/titulos.md": DOCUMENTO_TITULOS})
        try:
            argdown = repo.convertir("apologética/titulos.md").argdown or ""
        finally:
            repo.cerrar()
        self.assertIn("<El mandato de Pedro>: [Hch 2:38]", argdown)
        self.assertNotIn("Título: El mandato", argdown)
        self.assertIn("<R: Orden de los verbos>: El perdón se une", argdown)
        # Con una marca de estructura delante, el título también cuenta.
        self.assertIn("<Argumento de la ley>", argdown)
        self.assertIn("(3) [Argumento de la ley]: Toda ley tiene legislador.", argdown)
        # Una liga sola nunca es título.
        self.assertNotIn("<Título>", argdown)

    def test_negrita_inicial(self):
        self.assertEqual(a.titulo_argumento(self.arg("**La fe es un don.** Lo dice Ef 2:8 con claridad.")),
                         "La fe es un don")

    def test_versiculo_con_argumentacion(self):
        titulo = a.titulo_argumento(self.arg(
            "[Hch 2:38](https://bible.com/act.2.38) “Arrepentíos, y bautícese cada uno”. "
            "El mandato de Pedro integra el bautismo en la conversión del creyente."))
        self.assertTrue(titulo.startswith("Hch 2:38 — El mandato de Pedro"), titulo)
        self.assertTrue(titulo.endswith("…"), titulo)
        self.assertLessEqual(len(titulo), len("Hch 2:38 — ") + a.LARGO_ARGUMENTACION + 1)

    def test_versiculo_sin_argumentacion(self):
        # Sin argumentación, la cita y el comienzo de la frase citada.
        self.assertEqual(a.titulo_argumento(self.arg("[Jn 3:16](https://bible.com/jn.3.16) “De tal manera amó Dios”")),
                         "Jn 3:16 — “De tal manera amó Dios”")
        self.assertEqual(a.titulo_argumento(self.arg("[Ro 9:16](https://bible.com/rom.9.16)")), "Ro 9:16")

    def test_frase_citada_antes_de_la_cita(self):
        titulo = a.titulo_argumento(self.arg(
            "“Volveos a mí, y yo me volveré a vosotros” ([Zac 1:3](https://bible.com/zec.1.3)). "
            "El llamado supone que el hombre puede responder."))
        self.assertEqual(titulo, "Zac 1:3 — El llamado supone que el hombre puede…")

    def test_primeras_palabras(self):
        largo = "Si Dios es perfecto, puede hacer cosas perfectas y criaturas perfectas sin necesidad de un manual."
        titulo = a.titulo_argumento(self.arg(largo))
        self.assertTrue(titulo.endswith("…"))
        self.assertLessEqual(len(titulo), a.LARGO_TITULO + 1)
        self.assertEqual(a.titulo_argumento(self.arg("Texto corto.")), "Texto corto")

    def test_replica_con_prefijo(self):
        self.assertEqual(a.titulo_argumento(self.arg("Una réplica corta.", replica=True)), "R: Una réplica corta")


RUTA_EN = "apologética/Análisis de Doctrinas/Written in English.md"


class EscritoEnIngles(unittest.TestCase):  # documentos escritos en inglés con la plantilla en inglés
    @classmethod
    def setUpClass(cls):
        cls.repo = Repo({RUTA_EN: DOCUMENTO_EN, "apologética/sin-nombres.md": SIN_NOMBRES_EN})
        cls.resultado = cls.repo.convertir(RUTA_EN)
        cls.argdown = cls.resultado.argdown or ""

    @classmethod
    def tearDownClass(cls):
        cls.repo.cerrar()

    def test_genera_argdown(self):
        self.assertTrue(self.argdown, self.resultado.motivo)
        self.assertIn("#postura-a", self.argdown)
        self.assertIn("#postura-b", self.argdown)

    def test_rotulos_en_ingles(self):
        self.assertIn("## In favor: The Bible is the Word of God", self.argdown)
        self.assertIn("## Against: The Bible is a human book", self.argdown)
        self.assertIn("### Ideas or metaphors", self.argdown)
        self.assertNotIn("A favor", self.argdown)

    def test_replica(self):
        self.assertIn("The verse speaks of the Old Testament only. #replica", self.argdown)

    def test_ignora_el_ejemplo_de_la_plantilla(self):
        self.assertNotIn("bridegroom", self.argdown)
        self.assertNotIn("Rebuttal", self.argdown)

    def test_original_en_ambos_idiomas(self):
        # No se traduce al español: el visor muestra el original en los dos idiomas.
        self.assertEqual(self.resultado.argdown_en, self.argdown)

    def test_titulo_del_bloque_en_ingles(self):
        md = a.insertar_bloque(DOCUMENTO_EN, self.argdown)
        self.assertIn(a.TITULO_BLOQUE_EN, md)
        self.assertNotIn(a.TITULO_BLOQUE, md)

    def test_posturas_sin_nombrar_no_generan(self):
        resultado = self.repo.convertir("apologética/sin-nombres.md")
        self.assertIsNone(resultado.argdown)
        self.assertIn("nombre de ejemplo de la plantilla", resultado.motivo)

    @unittest.skipUnless(node_disponible(), "Node o @argdown/node no están instalados")
    def test_valido_para_argdown(self):
        render = a.renderizar([self.resultado])
        self.assertIn(RUTA_EN, render, self.resultado.advertencias)
        self.assertIn(RUTA_EN + a.SUFIJO_EN, render, self.resultado.advertencias)
        self.assertIn("<svg", render[RUTA_EN]["svg"])


class Restricciones(unittest.TestCase):
    def setUp(self):
        self.repo = Repo({
            "apologética/una.md": UNA_POSTURA,
            "apologética/tres.md": TRES_POSTURAS,
            "apologética/plantilla-sin-llenar.md": PLANTILLA,
            "apologética/pestanas.md": DOS_PESTANAS,
            "dialéctica/dos.md": DOCUMENTO,
            "otra/dos.md": DOCUMENTO,
        })

    def tearDown(self):
        self.repo.cerrar()

    def test_una_postura_no_genera(self):  # RF-5, RF-17
        r = self.repo.convertir("apologética/una.md")
        self.assertIsNone(r.argdown)
        self.assertIn("exactamente 2", r.motivo)

    def test_tres_posturas_no_genera(self):  # RF-5
        r = self.repo.convertir("apologética/tres.md")
        self.assertIsNone(r.argdown)
        self.assertIn("tiene 3 postura(s)", r.motivo)

    def test_plantilla_sin_llenar_no_genera(self):  # RF-25
        self.assertIsNone(self.repo.convertir("apologética/plantilla-sin-llenar.md").argdown)

    def test_pestanas_como_analisis_aparte(self):  # RF-30
        r = self.repo.convertir("apologética/pestanas.md")
        self.assertIsNotNone(r.argdown, r.motivo)
        self.assertIn("[Alfa]", r.argdown)
        self.assertIn("[Gamma]", r.argdown)
        self.assertIn("# Resolución (1)", r.argdown)
        self.assertIn("# Resolución (2)", r.argdown)

    def test_carpetas(self):  # RF-15, RF-16
        self.assertTrue(a.es_documento_de_analisis("dialéctica/dos.md"))
        self.assertFalse(a.es_documento_de_analisis("otra/dos.md"))
        self.assertTrue(a.es_plantilla("apologética/Análisis de Doctrinas/Procesos Análisis de Doctrinas/x.md"))
        self.assertTrue(a.es_plantilla("apologética/Copy of Plantilla de Definición.md"))

    def test_un_error_no_detiene_a_los_demas(self):  # RF-18
        resultados = a.convertir(["apologética/no-existe.md", "dialéctica/dos.md"], self.repo.raiz, escribir=False)
        self.assertIsNone(resultados[0].argdown)
        self.assertIsNotNone(resultados[1].argdown)

    def test_idempotente(self):  # RF-14: regenerar no cambia nada
        a.convertir(["dialéctica/dos.md"], self.repo.raiz)
        archivo = self.repo.raiz / "dialéctica/dos.md"
        primero = archivo.read_bytes()
        a.convertir(["dialéctica/dos.md"], self.repo.raiz)
        self.assertEqual(archivo.read_bytes(), primero)


class Dependencias(unittest.TestCase):  # RF-37 a RF-39
    def setUp(self):
        self.repo = Repo({"apologética/dos.md": DOCUMENTO})
        self.addCleanup(self.repo.cerrar)
        self.raiz = self.repo.raiz
        self.lock("package-lock.json", "2.0.3")

    def lock(self, ruta, version):
        archivo = self.raiz / ruta
        archivo.parent.mkdir(parents=True, exist_ok=True)
        archivo.write_text(json.dumps({"packages": {
            "": {"name": "x"} if ruta == "package-lock.json" else {},
            "node_modules/@argdown/node": {"version": version, "integrity": version},
        }}), encoding="utf-8")

    def instalar(self, version="2.0.3"):
        (self.raiz / "node_modules" / "@argdown" / "node").mkdir(parents=True, exist_ok=True)
        self.lock("node_modules/.package-lock.json", version)

    def asegurar(self, npm_ci, programas=("node", "npm")):
        """Corre asegurar_argdown sin tocar la red: npm_ci hace de «npm ci»."""
        with mock.patch("shutil.which", lambda p: p if p in programas else None), \
                mock.patch("subprocess.run", side_effect=npm_ci) as corrida, \
                contextlib.redirect_stdout(io.StringIO()):
            return a.asegurar_argdown(self.raiz), corrida.call_count

    def test_instala_si_falta(self):
        def npm_ci(orden, **_):
            self.assertEqual(orden[:2], ["npm", "ci"])
            self.instalar()
            return subprocess.CompletedProcess(orden, 0, "", "")
        self.assertEqual(self.asegurar(npm_ci), (None, 1))
        self.assertEqual(self.asegurar(npm_ci), (None, 0))  # ya instalado: no se repite

    def test_reinstala_si_cambian_las_versiones(self):
        self.instalar("2.0.2")
        self.assertFalse(a.dependencias_al_dia(self.raiz))
        self.instalar("2.0.3")
        self.assertTrue(a.dependencias_al_dia(self.raiz))

    def test_instalacion_fallida(self):
        motivo, _ = self.asegurar(lambda orden, **_: subprocess.CompletedProcess(orden, 1, "", "sin red"))
        self.assertIn("sin red", motivo)

    def test_sin_node(self):
        motivo, veces = self.asegurar(None, programas=())
        self.assertIn("Node", motivo)
        self.assertEqual(veces, 0)

    def correr_main(self, **parches):
        salida = io.StringIO()
        convertir = a.convertir
        with mock.patch.object(a, "convertir", lambda rutas, **k: convertir(rutas, self.raiz, **k)), \
                mock.patch.object(a, "escribir_cache"), contextlib.redirect_stdout(salida):
            with contextlib.ExitStack() as pila:
                for nombre, valor in parches.items():
                    pila.enter_context(mock.patch.object(a, nombre, lambda *_, _v=valor: _v))
                codigo = a.main(["--sin-ingles", "apologética/dos.md"])
        return codigo, salida.getvalue()

    def test_main_termina_con_error_sin_argdown(self):
        codigo, salida = self.correr_main(asegurar_argdown="no se pudo instalar")
        self.assertEqual(codigo, 1)
        self.assertIn("ERROR: no se generaron los diagramas: no se pudo instalar", salida)

    def test_main_nombra_el_documento_sin_diagrama(self):
        codigo, salida = self.correr_main(asegurar_argdown=None, renderizar={})
        self.assertEqual(codigo, 1)
        self.assertIn("ERROR: apologética/dos.md — se detectó, pero se quedó sin diagrama", salida)

    def test_main_correcto(self):
        codigo, salida = self.correr_main(asegurar_argdown=None,
                                          renderizar={"apologética/dos.md": {"svg": "<svg/>"}})
        self.assertEqual(codigo, 0, salida)
        self.assertNotIn("ERROR", salida)


class Lectura(unittest.TestCase):
    def test_nombres_de_seccion(self):  # RF-3
        for nombre in ("Definiciónes", "Definiciones", "Definición"):
            self.assertEqual(a.rol_seccion(nombre), "definiciones")
        for nombre in ("Versiculos", "Versículos", "Bíblicos", "BIBLICOS", "Versículos bíblicos",
                       "Argumentos Bíblicos", "Biblical", "Biblical verses", "Bible verses", "Biblical arguments"):
            self.assertEqual(a.rol_seccion(nombre), "versiculos", nombre)
        for nombre in ("A favor", "Argumentos a Favor", "argumentos a favor", "ARGUMENTOS A FAVOR",
                       "Argumento a favor", "Arguments in favor"):
            self.assertEqual(a.rol_seccion(nombre), "favor", nombre)
        for nombre in ("En contra", "Argumentos en Contra", "argumentos en contra", "ARGUMENTOS EN CONTRA",
                       "Argumento en contra", "Arguments against"):
            self.assertEqual(a.rol_seccion(nombre), "contra", nombre)
        for nombre in ("Ideas", "Metáforas", "Ideas o metáforas", "Ideas y Metáforas",
                       "Otros Argumentos", "OTROS ARGUMENTOS", "Otro argumento", "Other arguments"):
            self.assertEqual(a.rol_seccion(nombre), "ideas", nombre)

    def test_variantes_dan_el_mismo_analisis(self):  # RF-3
        variante = (DOCUMENTO.replace("A Favor", "Argumentos a Favor").replace("En Contra", "ARGUMENTOS EN CONTRA")
                    .replace("Versiculos", "Bíblicos").replace("Versículos", "Argumentos bíblicos")
                    .replace("Ideas y Metáforas", "Otros Argumentos"))
        self.assertIn("Otros Argumentos", variante)
        self.assertNotEqual(variante, DOCUMENTO)
        self.assertEqual(a.analizar(variante), a.analizar(DOCUMENTO))

    def test_marca(self):
        casos = {
            r"**\[Conjunto\]** Existe": ("conjunto", "Existe"),
            r"\[[Conjunto](https://x)\] Existe": ("conjunto", "Existe"),
            r"\[Joint\] Something": ("conjunto", "Something"),
            r"\[Varias conclusiones\]: La base": ("conclusiones", "La base"),
            r"\[Multiple conclusions\] Base": ("conclusiones", "Base"),
            r"\[Múltiple\] La base": ("conclusiones", "La base"),
            r"**\[Multiple\]** Base": ("conclusiones", "Base"),
            r"\[múltiple\]: la base": ("conclusiones", "la base"),
            r"[Conjunto](https://x) Existe": (None, "[Conjunto](https://x) Existe"),
            r"\[el\] texto": (None, "[el] texto"),
        }
        for crudo, esperado in casos.items():
            self.assertEqual(a.marca_estructura(crudo, a.limpiar(crudo)), esperado, crudo)

    def test_parrafo_largo_no_es_postura(self):
        largo = "Un argumento muy largo " * 6
        doc = textwrap.dedent(f"""\
            1. # Uno
               1. ## A Favor
                  1. ### Ideas
                     1. # {largo}
               2. ## En Contra
                  1. Contra uno.
            2. # Dos
               1. ## A Favor
                  1. A favor de dos.
            """)
        nombres = [p.nombre for p in a.analizar(doc).posturas]
        self.assertEqual(nombres, ["Uno", "Dos"])


if __name__ == "__main__":
    unittest.main()
