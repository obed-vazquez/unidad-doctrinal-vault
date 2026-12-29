#!/usr/bin/env python3
"""Convierte los documentos de análisis (apologética/dialéctica) a Argdown.

Lee los documentos vinculados desde el árbol de posturas, arma su modelo
dialéctico (posturas, argumentos a favor y en contra, réplicas, grupos y
conclusión), genera el Argdown y lo inserta al final del Markdown como bloque
```argdown. Ver recursos/diagramas/arbol-web/specs/analisis-profundo/.
"""

from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
CARPETAS_ANALISIS = ("apologética", "dialéctica")
MODELO_JSON = REPO / "recursos" / "diagramas" / "arbol-web" / "datos" / "posturas-creencias.json"
# Nombre de la plantilla de análisis (sin acentos, en minúsculas): su contenido
# de ejemplo se ignora si se quedó en un documento.
PREFIJOS_PLANTILLA = ("plantilla de definicion de analisis",   # español
                      "_template_")                            # inglés
# Un encabezado más largo que esto es un argumento, nunca el nombre de una postura.
LARGO_MAXIMO_POSTURA = 90
# Posturas que confronta un análisis dialéctico; con otro número no hay Argdown.
POSTURAS_POR_ANALISIS = 2
# Marcador que pone la sincronización antes de cada pestaña publicada.
RE_PESTANA = re.compile(r"^<!-- pestaña: .*? -->[ \t]*$", re.MULTILINE)

INICIO_BLOQUE = "<!-- argdown:inicio (generado; no editar) -->"
FIN_BLOQUE = "<!-- argdown:fin -->"
TITULO_BLOQUE = "## Árbol dialéctico en Argdown"
TITULO_BLOQUE_EN = "## Dialectical tree in Argdown"   # documentos escritos en inglés

SIN_RESOLUCION = "Todavía no hay resolución."


# ---------------------------------------------------------------------------
# Normalización de nombres
# ---------------------------------------------------------------------------

def sin_acentos(texto: str) -> str:
    descompuesto = unicodedata.normalize("NFD", texto)
    return "".join(c for c in descompuesto if unicodedata.category(c) != "Mn")


def singular(palabra: str) -> str:
    if len(palabra) > 4 and palabra.endswith("es") and palabra[-3] in "nrld":
        return palabra[:-2]
    if len(palabra) > 3 and palabra.endswith("s"):
        return palabra[:-1]
    return palabra


def clave(texto: str) -> str:
    """Nombre normalizado: sin formato, sin acentos, minúsculas y en singular."""

    t = quitar_formato(texto)
    t = sin_acentos(t).lower()
    t = re.sub(r"[^\w\s]", " ", t)
    return " ".join(singular(p) for p in t.split())


SECCIONES = {
    "definicion": "definiciones",
    "arbol dialectico": "agrupador",
    "argumento": "agrupador",
    "a favor": "favor",
    "en contra": "contra",
    "argumento a favor": "favor",
    "argumento en contra": "contra",
    "versiculo": "versiculos",
    "biblico": "versiculos",
    "versiculo biblico": "versiculos",
    "argumento biblico": "versiculos",
    "idea o metafora": "ideas",
    "idea y metafora": "ideas",
    "idea": "ideas",
    "metafora": "ideas",
    "otro argumento": "ideas",
    "contexto": "contexto",
    "marco teorico": "contexto",
    "discusion": "contexto",
    "historico": "contexto",
    # Plantilla en inglés (_Template_.md), para los documentos escritos en inglés.
    "definition": "definiciones",
    "dialectical tree": "agrupador",
    "argument": "agrupador",
    "in favor": "favor",
    "against": "contra",
    "argument in favor": "favor",
    "argument against": "contra",
    "verse": "versiculos",
    "biblical": "versiculos",
    "biblical verse": "versiculos",
    "bible verse": "versiculos",
    "biblical argument": "versiculos",
    "idea or metaphor": "ideas",
    "idea and metaphor": "ideas",
    "metaphor": "ideas",
    "other argument": "ideas",
    "context": "contexto",
    "theoretical framework": "contexto",
    "discussion": "contexto",
    "historical": "contexto",
}


def rol_seccion(texto: str) -> str | None:
    k = clave(texto)
    if not k:
        return None
    if k in SECCIONES:
        return SECCIONES[k]
    if k.startswith("conclusion"):
        return "conclusiones"
    if k.startswith(("pendiente", "pending")):
        return "pendiente"
    return None


# Detección del idioma de un texto: la usan la traducción (un documento en
# inglés se publica tal cual) y la conversión (su Argdown sale en inglés).
PALABRAS_ES = {"el", "la", "los", "las", "de", "del", "que", "y", "en", "un", "una", "es", "por", "para", "con", "no", "se", "su", "al", "lo"}
PALABRAS_EN = {"the", "of", "and", "to", "is", "in", "that", "it", "for", "was", "with", "as", "be", "this", "are", "by", "not", "or", "his", "which"}


def puntaje_idioma(texto: str) -> tuple[int, int]:
    palabras = re.findall(r"[a-záéíóúñü]+", texto.lower())
    return (sum(p in PALABRAS_ES for p in palabras), sum(p in PALABRAS_EN for p in palabras))


def esta_en_ingles(texto: str) -> bool:
    es, en = puntaje_idioma(texto)
    return en > es


# ---------------------------------------------------------------------------
# Limpieza del texto exportado por Google Docs
# ---------------------------------------------------------------------------

RE_ESCAPE = re.compile(r"\\([\\`*_{}\[\]()#+\-.!<>~|=])")
RE_ANCLA = re.compile(r"\s*\{#[^}]*\}\s*$")
RE_IMAGEN = re.compile(r"!\[[^\]]*\]\[[^\]]*\]|!\[[^\]]*\]\([^)]*\)")
# Definición de una imagen incrustada por Google al final del documento: [image1]: <data:...>
RE_DEFINICION_IMAGEN = re.compile(r"^\s*\[[^\]]+\]:\s*<?data:", re.IGNORECASE)
RE_MARCADOR_PLANTILLA = re.compile(
    r"<\s*(argumentaci[oó]n|r[eé]plica|contrar+[eé]plica|nombre idea"
    r"|argumentation|(?:counter-?\s*)?rebuttal|idea\s*\d*\s*title)[^>]*>",
    re.IGNORECASE,
)
RE_ENLACE = re.compile(r"\[([^\]]*)\]\(([^)\s]*)\)")


def quitar_asteriscos(texto: str) -> str:
    return texto.replace("*", "").strip()


def limpiar(texto: str) -> str:
    if RE_DEFINICION_IMAGEN.match(quitar_asteriscos(texto)):
        return ""
    t = RE_ANCLA.sub("", texto)
    t = RE_IMAGEN.sub("", t)
    t = RE_ESCAPE.sub(r"\1", t)
    t = RE_MARCADOR_PLANTILLA.sub("", t)
    return re.sub(r"\s+", " ", t).strip()


def quitar_formato(texto: str) -> str:
    t = RE_ENLACE.sub(r"\1", texto)
    t = t.replace("**", "").replace("__", "")
    t = re.sub(r"(?<!\w)[*_](.+?)[*_](?!\w)", r"\1", t)
    return t.strip().strip(":.").strip()


def solo_formato_titulo(texto: str) -> bool:
    """¿El texto es solo un título (negritas o encabezado corto, sin argumentación)?"""

    t = texto.strip()
    if not t or len(t) > 90:
        return False
    return bool(re.fullmatch(r"\*\*[^*]+\*\*:?", t))


# ---------------------------------------------------------------------------
# Lectura de líneas
# ---------------------------------------------------------------------------

RE_MARCADOR = re.compile(r"^(\d+[.)]|[*+\-])\s+")
RE_ENCABEZADO = re.compile(r"^(#{1,6})(?:\s+|$)")


@dataclass
class Linea:
    numero: int
    sangria: int
    lista: bool          # empieza con 1. / 1) / * / -
    nivel: int           # nivel de encabezado (0 si no es encabezado)
    texto: str           # texto limpio, con formato Markdown inline
    cita: bool = False   # venía de un bloque de cita (> ...)
    crudo: str = ""       # texto tal como lo exportó Google (con escapes)
    # En una traducción, la misma línea del documento original: la estructura
    # (secciones, réplicas, agrupadores, marcas) se decide con ella, así que el
    # Argdown traducido tiene exactamente la forma del original.
    guia: "Linea | None" = None

    @property
    def vacia(self) -> bool:
        return not self.g.texto

    @property
    def g(self) -> "Linea":
        return self.guia or self


def emparejar(originales: list[Linea], traducidas: list[Linea]) -> list[Linea]:
    """Une cada línea traducida con su original (misma posición)."""

    if len(originales) != len(traducidas):
        raise ValueError(f"la traducción tiene {len(traducidas)} líneas y el original {len(originales)}")
    for original, traducida in zip(originales, traducidas):
        traducida.guia = original
        traducida.sangria, traducida.lista = original.sangria, original.lista
        traducida.nivel, traducida.cita = original.nivel, original.cita
    return traducidas


def leer_lineas(markdown: str) -> list[Linea]:
    lineas: list[Linea] = []
    for numero, cruda in enumerate(markdown.splitlines(), start=1):
        expandida = cruda.replace("\t", "    ")
        cuerpo = expandida.lstrip(" ")
        sangria = len(expandida) - len(cuerpo)
        cita = False
        while cuerpo.startswith(">"):
            cita = True
            cuerpo = cuerpo[1:].lstrip(" ")
        lista = False
        m = RE_MARCADOR.match(cuerpo)
        if m:
            lista = True
            cuerpo = cuerpo[m.end():]
        nivel = 0
        h = RE_ENCABEZADO.match(cuerpo)
        if h:
            nivel = len(h.group(1))
            cuerpo = cuerpo[h.end():]
        lineas.append(Linea(numero, sangria, lista, nivel, limpiar(cuerpo), cita, cuerpo))
    return lineas


# ---------------------------------------------------------------------------
# Modelo dialéctico
# ---------------------------------------------------------------------------

@dataclass
class Argumento:
    texto: str
    origen: str | None            # "versiculos" | "ideas" | None
    sangria: int
    replicas: list["Argumento"] = field(default_factory=list)
    grupo: str | None = None
    es_replica: bool = False
    # Marca explícita del documento: "conjunto" (el texto es la conclusión y
    # `premisas` sus premisas conjuntas) o "conclusiones" (el texto es la base y
    # `premisas` las conclusiones que salen de ella).
    tipo: str | None = None
    premisas: list["Argumento"] = field(default_factory=list)
    # Título explícito del autor (\[Título: …\]); sin él se deriva del texto.
    titulo: str | None = None

    @property
    def cita(self) -> str | None:
        return cita_biblica(self.texto)


@dataclass
class Postura:
    nombre: str
    definicion: str = ""
    replicas_definicion: list[Argumento] = field(default_factory=list)
    favor: list[Argumento] = field(default_factory=list)
    contra: list[Argumento] = field(default_factory=list)
    # El nombre es el de ejemplo de la plantilla («idea1»): la postura no se ha nombrado.
    de_plantilla: bool = False

    @property
    def tiene_argumentos(self) -> bool:
        return bool(self.favor or self.contra)


@dataclass
class Segmento:
    posturas: list[Postura] = field(default_factory=list)
    definiciones: list[tuple[str, str, list[Argumento]]] = field(default_factory=list)
    conclusion: str | None = None


@dataclass
class Analisis:
    titulo: str
    segmentos: list[Segmento]

    @property
    def posturas(self) -> list[Postura]:
        return [p for s in self.segmentos for p in s.posturas if p.tiene_argumentos]


RE_CITA = re.compile(
    r"^\s*(?:\[)?((?:[1-3]\s?)?[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{0,12}\.?\s?\d+\s?[:.]\s?\d+"
    r"(?:\s?[-–]\s?\d+)?(?:\s?\([^)]{1,15}\))?)"
)


def cita_biblica(texto: str) -> str | None:
    m = RE_CITA.match(texto)
    if not m:
        return None
    return re.sub(r"\s+", " ", m.group(1)).strip()


# Marca explícita de estructura al inicio de un elemento (ver la notación en
# specs/analisis-profundo/conversion-argdown.md). Se lee del texto crudo: Google
# exporta los corchetes escritos a mano con diagonal (\[Conjunto\]); una liga
# sola ([Conjunto](url)) llega sin diagonal y nunca es marca.
PALABRAS_MARCA = {
    "conjunto": "conjunto",
    "joint": "conjunto",
    "múltiple": "conclusiones",          # marca elegida por el dueño (2026-12-20)
    "multiple": "conclusiones",          # en inglés, y en español sin acento
    "varias conclusiones": "conclusiones",   # nombre anterior; se sigue aceptando
    "multiple conclusions": "conclusiones",
}
_PALABRA = "|".join(re.escape(p) for p in PALABRAS_MARCA)
RE_MARCA_CRUDA = re.compile(
    r"^(?:\*\*|__|\*|_)?\\\[\s*(?:\[\s*)?(" + _PALABRA + r")\s*(?:\]\([^)]*\))?\s*\\\]",
    re.IGNORECASE,
)
RE_MARCA_LIMPIA = re.compile(
    r"^(?:\*\*|__|\*|_)?\[\s*(?:\[\s*)?(?:" + _PALABRA + r")\s*(?:\]\([^)]*\))?\s*\](?:\*\*|__|\*|_)?[\s:.\-–—]*",
    re.IGNORECASE,
)


def marca_estructura(crudo: str, texto: str) -> tuple[str | None, str]:
    """(tipo, texto sin la marca) si el elemento empieza con una marca explícita."""

    m = RE_MARCA_CRUDA.match(crudo.strip())
    if not m:
        return None, texto
    tipo = PALABRAS_MARCA[re.sub(r"\s+", " ", m.group(1).lower())]
    return tipo, quitar_marca(texto)


# Título explícito del autor para el diagrama: \[Título: …\] o \[Title: …\] al
# inicio del elemento (después de «R:» y de una marca de estructura, si las
# hay). Se lee del texto crudo con la misma regla de corchetes escapados que las
# marcas: una liga sola nunca cuenta.
_FORMATO = r"(?:\*\*|__|\*|_)?"
RE_TITULO_CRUDO = re.compile(
    r"^" + _FORMATO + r"\\\[\s*(?:t[ií]tulo|title)\s*:\s*(.+?)\s*\\\]",
    re.IGNORECASE,
)
RE_TITULO_LIMPIO = re.compile(
    r"^" + _FORMATO + r"\[\s*(?:t[ií]tulo|title)\s*:[^\]]*\]" + _FORMATO + r"[\s:.\-–—]*",
    re.IGNORECASE,
)


def titulo_explicito(crudo: str) -> str | None:
    """El título que escribió el autor con \\[Título: …\\], o None."""

    t = crudo.strip()
    replica, resto = es_replica(t)
    if replica:
        t = resto
    m = RE_MARCA_CRUDA.match(t)
    if m:
        t = t[m.end():].lstrip(" *_:.-–—")
    m = RE_TITULO_CRUDO.match(t)
    if not m:
        return None
    titulo = quitar_formato(RE_ESCAPE.sub(r"\1", m.group(1))).strip()
    return titulo or None


def quitar_titulo(texto: str) -> str:
    resto = RE_TITULO_LIMPIO.sub("", texto.strip(), count=1).strip()
    if resto.count("**") % 2:  # la negrita abría antes del título
        resto = resto[2:].strip() if resto.startswith("**") else re.sub(r"\*\*$", "", resto).strip()
    return resto


def quitar_marca(texto: str) -> str:
    resto = RE_MARCA_LIMPIA.sub("", texto, count=1).strip()
    if resto.count("**") % 2:  # la negrita abría antes de la marca
        resto = resto[2:].strip() if resto.startswith("**") else re.sub(r"\*\*$", "", resto).strip()
    return resto


def es_replica(texto: str) -> tuple[bool, str]:
    m = re.match(r"^\s*(?:\*\*)?\s*R\s*(?:\*\*)?\s*:\s*(?:\*\*)?\s*", texto)
    if not m:
        return False, texto
    return True, texto[m.end():].strip()


def titulo_documento(lineas: list[Linea], respaldo: str) -> str:
    for linea in lineas:
        if linea.texto:
            t = re.split(r"\s*\[(?!.*\]\()|\s*\[\[", linea.texto)[0]
            t = quitar_formato(t).strip(" /")
            return t or respaldo
    return respaldo


def tachado(texto: str) -> bool:
    return bool(re.fullmatch(r"\s*~~.*~~\s*", texto))


class Lector:
    """Recorre el documento con una máquina de estados guiada por los nombres
    de sección (RF-1): el nivel de encabezado y la numeración no importan."""

    def __init__(self, lineas: list[Linea], textos_plantilla: frozenset[str] = frozenset()):
        self.lineas = lineas
        self.textos_plantilla = textos_plantilla
        self.segmentos: list[Segmento] = [Segmento()]
        self.estado: str | None = None
        self.postura: Postura | None = None
        self.lado: str | None = None
        self.origen: str | None = None
        self.grupo: tuple[str, int] | None = None
        self.ultimo_agregado: tuple[list, Argumento] | None = None
        self.pila: list[Argumento] = []       # argumentos y réplicas abiertos
        self.definicion_actual: list | None = None
        self.vio_lados = False
        self.previa: Linea | None = None      # línea no vacía anterior

    @property
    def segmento(self) -> Segmento:
        return self.segmentos[-1]

    def leer(self) -> list[Segmento]:
        descarte: int | None = None
        for linea in self.lineas:
            if linea.vacia:
                continue
            # Lo tachado en el documento está descartado: un encabezado tachado
            # descarta todo lo que cuelga de él.
            if descarte is not None:
                if linea.nivel and linea.nivel <= descarte and not tachado(linea.g.texto):
                    descarte = None
                else:
                    continue
            if tachado(linea.g.texto):
                if linea.nivel:
                    descarte = linea.nivel
                continue
            self.procesar(linea)
            self.previa = linea
        return self.segmentos

    # -- secciones ---------------------------------------------------------

    def procesar(self, linea: Linea) -> None:
        rol = rol_seccion(linea.g.texto) if self.es_estructural(linea.g) else None
        if rol:
            self.entrar_seccion(rol, linea)
            return
        if (self.estado in ("favor", "contra", "definiciones")
                and normalizar_plantilla(linea.g.texto) in self.textos_plantilla):
            # Contenido de ejemplo de la plantilla que se quedó en el documento.
            return
        if (self.estado in ("favor", "contra") and linea.nivel and not linea.lista
                and linea.nivel < 4):
            # Un encabezado suelto (sin numeración) dentro de los argumentos es
            # estructura, no un argumento: cierra el lado actual.
            self.estado = None
            self.pila = []
            return
        if self.estado == "definiciones":
            self.leer_definicion(linea)
        elif self.estado == "conclusiones":
            self.leer_conclusion(linea)
        elif self.estado in ("favor", "contra"):
            self.leer_argumento(linea)

    def es_estructural(self, linea: Linea) -> bool:
        return not linea.cita and len(linea.texto) <= 120

    def entrar_seccion(self, rol: str, linea: Linea) -> None:
        if rol in ("contexto", "definiciones") and self.vio_lados:
            # Empieza otro análisis dentro del mismo documento.
            self.segmentos.append(Segmento())
            self.vio_lados = False
            self.postura = None
        if rol == "conclusiones":
            self.estado = "conclusiones"
            resto = linea.texto
            enlace = RE_ENLACE.search(resto)
            if enlace and enlace.group(2) not in ("", "#"):
                self.segmento.conclusion = f"[{quitar_formato(enlace.group(1))}]({enlace.group(2)})"
            return
        if rol in ("favor", "contra"):
            self.iniciar_lado(rol, linea)
            return
        if rol in ("versiculos", "ideas"):
            if self.estado in ("favor", "contra"):
                self.origen = rol
                self.grupo = None
                self.pila = []
            return
        if rol == "agrupador":
            self.estado = "agrupador"
            return
        self.estado = rol
        self.definicion_actual = None

    def iniciar_lado(self, rol: str, linea: Linea) -> None:
        previa = self.previa
        # El encabezado de una postura es corto y no está más adentro que su
        # «A favor»/«En contra»; un argumento largo o anidado nunca es postura.
        nueva = (
            previa is not None
            and previa.nivel > 0
            and previa.sangria <= linea.sangria
            and len(quitar_formato(previa.g.texto)) <= LARGO_MAXIMO_POSTURA
            and rol_seccion(previa.g.texto) is None
            and quitar_formato(previa.g.texto)
            and quitar_formato(previa.texto)
        )
        if nueva:
            nombre = quitar_formato(previa.texto)
            # Si el encabezado de la postura se leyó como argumento del lado
            # anterior, se retira de ahí.
            if self.ultimo_agregado and self.ultimo_agregado[1].texto == previa.texto:
                lista, nodo = self.ultimo_agregado
                if nodo in lista:
                    lista.remove(nodo)
            self.postura = self.buscar_postura(nombre)
            if self.postura is None:
                self.postura = Postura(
                    nombre=nombre,
                    de_plantilla=normalizar_plantilla(previa.g.texto) in self.textos_plantilla)
                self.segmento.posturas.append(self.postura)
        elif self.postura is None:
            self.postura = Postura(nombre="")
            self.segmento.posturas.append(self.postura)
        self.estado = rol
        self.lado = rol
        self.origen = None
        self.grupo = None
        self.pila = []
        self.vio_lados = True

    def buscar_postura(self, nombre: str) -> Postura | None:
        """Una postura con el mismo nombre en el documento es la misma postura."""

        k = clave(nombre)
        for segmento in self.segmentos:
            for postura in segmento.posturas:
                if clave(postura.nombre) == k:
                    return postura
        return None

    # -- definiciones --------------------------------------------------------

    def leer_definicion(self, linea: Linea) -> None:
        replica = es_replica(linea.g.texto)[0]
        resto = es_replica(linea.texto)[1]
        if replica and self.definicion_actual is not None:
            if resto:
                self.definicion_actual[2].append(
                    Argumento(resto, None, linea.sangria, es_replica=True))
            return
        titulo = None
        cuerpo = ""
        patron = r"^\*\*(.+?)\*\*\s*[.:]?\s*(.*)$"
        if linea.nivel:
            titulo = quitar_formato(linea.texto)
        elif linea.lista and re.match(patron, linea.g.texto):
            m = re.match(patron, linea.texto)
            if m:
                titulo = quitar_formato(m.group(1))
                cuerpo = m.group(2).lstrip(". ").strip()
            else:  # la traducción perdió la negrita
                titulo = quitar_formato(linea.texto)
        if titulo:
            self.definicion_actual = [titulo, cuerpo, []]
            self.segmento.definiciones.append(self.definicion_actual)
        elif self.definicion_actual is not None:
            actual = self.definicion_actual[1]
            self.definicion_actual[1] = (actual + " " + linea.texto).strip()

    # -- conclusiones --------------------------------------------------------

    def leer_conclusion(self, linea: Linea) -> None:
        texto = linea.texto
        if linea.nivel:
            # Un encabezado cierra la sección de conclusiones.
            self.estado = None
            return
        if re.match(r"^\(?\s*pendiente", sin_acentos(linea.g.texto).lower()):
            return
        actual = self.segmento.conclusion or ""
        self.segmento.conclusion = (actual + " " + texto).strip()

    # -- argumentos ----------------------------------------------------------

    def leer_argumento(self, linea: Linea) -> None:
        replica, resto_guia = es_replica(linea.g.texto)
        texto_guia = resto_guia if replica else linea.g.texto
        texto = es_replica(linea.texto)[1] if replica else linea.texto
        if not linea.lista and not linea.nivel:
            # Continuación del elemento anterior (párrafo, cita, etc.).
            if self.pila and texto_guia:
                self.pila[-1].texto = (self.pila[-1].texto + " " + texto).strip()
            return
        if replica:
            padre = self.padre_de(linea.sangria)
            if padre is None:
                return
            nodo = self.con_titulo(linea, Argumento(texto, padre.origen, linea.sangria, es_replica=True))
            if texto_guia:
                padre.replicas.append(nodo)
            self.apilar(nodo)
            return
        if not texto_guia or not normalizar(texto_guia):
            return
        raiz = self.pila[0] if self.pila else None
        if raiz is not None and raiz.tipo and linea.sangria > raiz.sangria:
            # Hijo de un argumento marcado: premisa conjunta o conclusión.
            nodo = self.con_titulo(linea, Argumento(texto, raiz.origen, linea.sangria))
            raiz.premisas.append(nodo)
            self.pila = [raiz, nodo]
            return
        if self.grupo and linea.sangria <= self.grupo[1]:
            self.grupo = None
        if solo_formato_titulo(texto_guia) or (linea.nivel >= 4 and len(texto_guia) <= 90
                                                and not cita_biblica(texto_guia)):
            self.grupo = (quitar_formato(texto), linea.sangria)
            self.pila = []
            return
        tipo = marca_estructura(linea.g.crudo, texto_guia)[0]
        if tipo:
            texto = quitar_marca(texto)
        nodo = self.con_titulo(linea, Argumento(texto, self.origen, linea.sangria,
                                                grupo=self.grupo[0] if self.grupo else None,
                                                tipo=tipo))
        destino = self.postura.favor if self.lado == "favor" else self.postura.contra
        destino.append(nodo)
        self.ultimo_agregado = (destino, nodo)
        self.pila = [nodo]

    @staticmethod
    def con_titulo(linea: Linea, nodo: Argumento) -> Argumento:
        """Aparta el título explícito (\\[Título: …\\]) del texto del nodo. La
        presencia se decide con la línea original; el título sale de la línea
        propia (en una traducción, el título traducido), y si la traducción lo
        perdió, el nodo se queda con el título derivado."""

        if titulo_explicito(linea.g.crudo) is None:
            return nodo
        nodo.titulo = titulo_explicito(linea.crudo)
        sin_titulo = quitar_titulo(nodo.texto)
        nodo.texto = sin_titulo or nodo.titulo or nodo.texto
        return nodo

    def padre_de(self, sangria: int) -> Argumento | None:
        while self.pila and self.pila[-1].sangria >= sangria and len(self.pila) > 1:
            self.pila.pop()
        return self.pila[-1] if self.pila else None

    def apilar(self, nodo: Argumento) -> None:
        self.pila.append(nodo)


def asignar_definiciones(segmento: Segmento) -> None:
    for postura in segmento.posturas:
        mejor = None
        k = clave(postura.nombre)
        for titulo, cuerpo, replicas in segmento.definiciones:
            kt = clave(titulo)
            if not k or not kt:
                continue
            if k == kt or kt.startswith(k) or k.startswith(kt) or f" {k}" in f" {kt}":
                mejor = (titulo, cuerpo, replicas)
                break
            if difflib.SequenceMatcher(None, k, kt).ratio() >= 0.8:
                mejor = mejor or (titulo, cuerpo, replicas)
        if mejor:
            postura.definicion = mejor[1]
            postura.replicas_definicion = list(mejor[2])


def normalizar(texto: str) -> str:
    """Texto comparable: sin formato, sin acentos, en minúsculas y sin espacios repetidos."""

    t = sin_acentos(quitar_formato(limpiar(texto))).lower()
    return re.sub(r"\s+", " ", t).strip(" .,;:")


def normalizar_plantilla(texto: str) -> str:
    """Como `normalizar`, pero sin paréntesis ni comillas: el ejemplo de la
    plantilla se reconoce aunque se haya cambiado la versión de la cita
    («Mt 25.10-12 (1602P)» → «Mt 25.10-12») o el formato de la frase."""

    t = re.sub(r"\([^)]*\)", " ", normalizar(texto))
    t = re.sub(r"[\"'“”‘’]", "", t)
    t = re.sub(r"\s+([:;,.])", r"\1", t)
    return re.sub(r"\s+", " ", t).strip(" .,;:")


def textos_de_plantilla(repo: Path = REPO) -> frozenset[str]:
    """Las líneas de ejemplo de la plantilla (versículo, réplica, contrarréplica,
    agrupador, «Idea1»…), para ignorarlas si se quedaron en un documento."""

    textos: set[str] = set()
    plantillas = [a for carpeta in CARPETAS_ANALISIS for a in (repo / carpeta).rglob("*.md")
                  if sin_acentos(a.stem).lower().startswith(PREFIJOS_PLANTILLA)]
    for archivo in plantillas:
        for linea in leer_lineas(archivo.read_text(encoding="utf-8")):
            _, resto = es_replica(linea.texto)
            for t in (linea.texto, resto):
                n = normalizar_plantilla(t)
                if len(n) >= 3 and rol_seccion(t) is None:
                    textos.add(n)
    return frozenset(textos)


def duplicados(analisis: Analisis) -> list[str]:
    """Argumentos con el mismo texto en más de un lugar (RF: advertencia, no se fusionan)."""

    lugares: dict[str, list[str]] = {}
    muestra: dict[str, str] = {}
    for postura in analisis.posturas:
        for lado, nombre_lado in (("favor", "a favor de"), ("contra", "en contra de")):
            for arg in getattr(postura, lado):
                k = normalizar(arg.texto)
                if len(k) < 10:
                    continue
                lugares.setdefault(k, []).append(f"{nombre_lado} «{postura.nombre}»")
                muestra.setdefault(k, quitar_formato(arg.texto))
    avisos = []
    for k, donde in lugares.items():
        if len(donde) > 1:
            texto = muestra[k]
            texto = texto if len(texto) <= 70 else texto[:69] + "…"
            avisos.append(f"argumento repetido «{texto}»: {', '.join(donde)}")
    return avisos


def analizar(markdown: str, respaldo_titulo: str = "",
             textos_plantilla: frozenset[str] = frozenset(),
             traduccion: str | None = None) -> Analisis:
    """Modelo dialéctico del documento. Con `traduccion` (el mismo documento
    traducido línea por línea), la estructura sale del original y los textos de
    la traducción."""

    # Si el documento ya trae un bloque generado, se ignora.
    markdown = quitar_bloque(markdown)
    partes = RE_PESTANA.split(markdown)
    if traduccion is None:
        lineas = leer_lineas(markdown)
        lineas_partes = [leer_lineas(p) for p in partes]
    else:
        traduccion = quitar_bloque(traduccion)
        partes_trad = RE_PESTANA.split(traduccion)
        if len(partes_trad) != len(partes):
            raise ValueError("la traducción no tiene las mismas pestañas que el original")
        lineas = emparejar(leer_lineas(markdown), leer_lineas(traduccion))
        lineas_partes = [emparejar(leer_lineas(o), leer_lineas(t)) for o, t in zip(partes, partes_trad)]
    # Cada pestaña publicada de Google Docs (marcada por la sincronización) se
    # lee por separado: es su propio análisis.
    segmentos: list[Segmento] = []
    for lineas_parte in lineas_partes:
        segmentos.extend(s for s in Lector(lineas_parte, textos_plantilla).leer() if s.posturas)
    segmentos = segmentos or [Segmento()]
    for segmento in segmentos:
        asignar_definiciones(segmento)
        for postura in segmento.posturas:
            if not postura.nombre:
                postura.nombre = titulo_documento(lineas, respaldo_titulo)
    return Analisis(titulo_documento(lineas, respaldo_titulo), segmentos)


# ---------------------------------------------------------------------------
# Generación del Argdown
# ---------------------------------------------------------------------------

def escapar_argdown(texto: str) -> str:
    """Escapa lo que Argdown interpretaría como sintaxis, conservando los
    enlaces Markdown."""

    # Argdown rechaza negritas o itálicas mal cerradas, y la exportación de
    # Google las deja así con frecuencia (cruzando enlaces o comillas). El
    # énfasis se conserva en la vista Markdown; en el Argdown se quita.
    texto = texto.replace("*", "")

    partes = []
    ultimo = 0
    for m in RE_ENLACE.finditer(texto):
        partes.append(_escapar_tramo(texto[ultimo:m.start()]))
        etiqueta = _escapar_tramo(m.group(1)) or m.group(2)
        url = m.group(2)
        if url.startswith(("http://", "https://")):
            partes.append(f"[{etiqueta}]({url})")
        else:
            partes.append(etiqueta)
        ultimo = m.end()
    partes.append(_escapar_tramo(texto[ultimo:]))
    return "".join(partes).strip()


def _escapar_tramo(tramo: str) -> str:
    t = tramo.replace("\\", "\\\\")
    for c in "[]<>{}#@_":
        t = t.replace(c, "\\" + c)
    return t


def titulo_unico(base: str, usados: set[str]) -> str:
    base = re.sub(r"[\[\]<>{}#@*_~]", "", base).strip(" :") or "Argumento"
    titulo = base
    n = 2
    while titulo.lower() in usados:
        titulo = f"{base} ({n})"
        n += 1
    usados.add(titulo.lower())
    return titulo


# Títulos del diagrama (el texto completo queda en las vistas Argdown y
# Markdown, y como globo del nodo en el diagrama). Largo máximo en caracteres.
LARGO_TITULO = 60          # título derivado del texto o de la negrita inicial
LARGO_ARGUMENTACION = 45   # parte de la argumentación tras la cita de un versículo
RE_NEGRITA_INICIAL = re.compile(r"^\s*(?:\*\*|__)(.+?)(?:\*\*|__)")
RE_COMILLAS_INICIALES = re.compile(r"^[\"“«][^\"”»]*[\"”»]")


def cortar(texto: str, largo: int) -> str:
    """Corta en límite de palabra y agrega «…» si sobró texto."""

    texto = re.sub(r"\s+", " ", texto).strip()
    if len(texto) <= largo:
        return texto
    corte = texto[:largo + 1].rsplit(" ", 1)[0] if " " in texto[:largo + 1] else texto[:largo]
    return corte.rstrip(" ,;:.—–-") + "…"


_SEPARADORES = " )]:;,.—–-\t"


def partes_de_versiculo(plano: str) -> tuple[str, str, str] | None:
    """(cita, frase citada, argumentación) de un versículo, con la cita al
    principio («Hch 2:38 “…”. Argumentación») o justo después de la frase
    citada («“…” (Zac 1:3). Argumentación»). None si no es un versículo."""

    m = RE_CITA.match(plano)
    if m:
        resto = plano[m.end():].lstrip(_SEPARADORES)
        frase = RE_COMILLAS_INICIALES.match(resto)
        citada = frase.group(0) if frase else ""
        resto = resto[len(citada):]
        return re.sub(r"\s+", " ", m.group(1)).strip(), citada, resto.lstrip(_SEPARADORES + "\"“”«»'")
    frase = RE_COMILLAS_INICIALES.match(plano)
    if frase:
        resto = plano[frase.end():].lstrip(" ([")
        m = RE_CITA.match(resto)
        if m:
            despues = resto[m.end():].lstrip(_SEPARADORES)
            return re.sub(r"\s+", " ", m.group(1)).strip(), frase.group(0), despues
    return None


def titulo_argumento(arg: Argumento) -> str:
    """Prioridad: 1) título explícito del autor; 2) la negrita con que empieza
    el elemento; 3) en versículos, la cita y el comienzo de la argumentación;
    4) las primeras palabras. Las réplicas llevan el prefijo «R:»."""

    prefijo = "R: " if arg.es_replica else ""
    if arg.titulo:
        return prefijo + cortar(arg.titulo, LARGO_TITULO)
    negrita = RE_NEGRITA_INICIAL.match(arg.texto)
    if negrita and quitar_formato(negrita.group(1)).strip(" .:;,"):
        frase = quitar_formato(negrita.group(1)).strip(" .:;,")
        # Una negrita que solo es la cita del versículo no es un título.
        if not (cita_biblica(frase) and RE_CITA.match(frase).end() >= len(frase) - 1):
            return prefijo + cortar(frase, LARGO_TITULO)
    plano = quitar_formato(arg.texto).strip()
    versiculo = partes_de_versiculo(plano)
    if versiculo:
        nombre, citada, argumentacion = versiculo
        # Sin argumentación, el comienzo de la frase citada.
        complemento = argumentacion or citada
        if complemento:
            return prefijo + nombre + " — " + cortar(complemento, LARGO_ARGUMENTACION)
        return prefijo + nombre
    return prefijo + cortar(plano, LARGO_TITULO)


# Etiquetas que genera el convertidor. Deben coincidir con las claves de
# `tagColors` en argdown.config.json (estilo compartido de todos los mapas).
ETIQUETAS_POSTURA = ("postura-a", "postura-b", "postura-c", "postura-d")
ETIQUETA_ORIGEN = {"versiculos": "versiculo", "ideas": "idea"}

# Cada bloque solo lleva lo propio del documento; el estilo vive en
# argdown.config.json y lo aplica scripts/argdown_render.mjs.
FRONTMATTER = """\
===
title: {titulo}
===
"""


def _yaml_texto(texto: str) -> str:
    return '"' + texto.replace("\\", "\\\\").replace('"', '\\"') + '"'


ROTULOS = {
    "es": {"favor": "A favor", "contra": "En contra", "versiculos": "Versículos",
           "ideas": "Ideas o metáforas", "resolucion": "Resolución",
           "conclusion": "Conclusión", "sin_resolucion": SIN_RESOLUCION},
    "en": {"favor": "In favor", "contra": "Against", "versiculos": "Verses",
           "ideas": "Ideas or metaphors", "resolucion": "Resolution",
           "conclusion": "Conclusion", "sin_resolucion": "No resolution yet."},
}


def a_argdown(analisis: Analisis, idioma: str = "es") -> str:
    rotulo = ROTULOS[idioma]
    usados: set[str] = set()
    salida: list[str] = [FRONTMATTER.format(titulo=_yaml_texto(analisis.titulo)).rstrip(), ""]
    titulos_postura: dict[int, str] = {}

    enunciados: set[str] = set()   # títulos de [enunciados], aparte de los <argumentos>

    def enunciado_postura(p: Postura) -> str:
        if id(p) not in titulos_postura:
            titulos_postura[id(p)] = titulo_unico(quitar_formato(p.nombre), usados)
            enunciados.add(titulos_postura[id(p)].lower())
        return titulos_postura[id(p)]

    def escribir_enunciado(nodo: Argumento, etiquetas: list[str]) -> str:
        titulo = titulo_unico(titulo_argumento(nodo), enunciados)
        linea = f"[{titulo}]: {escapar_argdown(nodo.texto)}"
        return linea + (" " + " ".join(etiquetas) if etiquetas else "")

    def escribir_argumento(arg: Argumento, relacion: str, objetivo: str, lado: str | None) -> None:
        titulo = titulo_unico(titulo_argumento(arg), usados)
        if arg.es_replica:
            etiquetas = ["#replica"]
        else:
            etiquetas = [f"#{lado}"] if lado else []
            if arg.origen in ETIQUETA_ORIGEN:
                etiquetas.append("#" + ETIQUETA_ORIGEN[arg.origen])
        linea = f"<{titulo}>: {escapar_argdown(arg.texto)}"
        if etiquetas:
            linea += " " + " ".join(etiquetas)
        salida.append(linea)
        if arg.tipo == "conclusiones" and arg.premisas:
            # [Múltiple]: el argumento es la base y apoya a cada
            # conclusión; cada conclusión apoya o ataca a la postura.
            conclusiones = []
            for hijo in arg.premisas:
                enunciado = escribir_enunciado(hijo, etiquetas)
                conclusiones.append((hijo, enunciado))
                salida.append(f"  +> {enunciado.split(':', 1)[0]}")
            salida.append("")
            for hijo, enunciado in conclusiones:
                salida.append(enunciado)
                salida.append(f"  {relacion} {objetivo}")
                salida.append("")
                for replica in hijo.replicas:
                    escribir_argumento(replica, "->", enunciado.split(":", 1)[0], None)
            for replica in arg.replicas:
                escribir_argumento(replica, "->", f"<{titulo}>", None)
            return
        salida.append(f"  {relacion} {objetivo}")
        salida.append("")
        if arg.tipo == "conjunto" and arg.premisas:
            # [Conjunto]: premisas que solo juntas llevan a la conclusión (el texto
            # del argumento). Una réplica a una premisa la ataca; una réplica al
            # argumento ataca la inferencia.
            salida.append(f"<{titulo}>")
            salida.append("")
            premisas = []
            for n, premisa in enumerate(arg.premisas, start=1):
                enunciado = escribir_enunciado(premisa, [])
                premisas.append((premisa, enunciado))
                salida.append(f"({n}) {enunciado}")
            salida.append("----")
            salida.append(f"({len(arg.premisas) + 1}) {escribir_enunciado(arg, [])}")
            salida.append("")
            for premisa, enunciado in premisas:
                for replica in premisa.replicas:
                    escribir_argumento(replica, "->", enunciado.split(":", 1)[0], None)
            for replica in arg.replicas:
                escribir_argumento(replica, "_>", f"<{titulo}>", None)
            return
        for replica in arg.replicas:
            escribir_argumento(replica, "->", f"<{titulo}>", None)

    varios = len([s for s in analisis.segmentos if any(p.tiene_argumentos for p in s.posturas)]) > 1
    indice_postura = 0
    for i, segmento in enumerate(analisis.segmentos, start=1):
        posturas = [p for p in segmento.posturas if p.tiene_argumentos]
        if not posturas:
            continue
        prefijo = f" ({i})" if varios else ""
        # Estructura de grupos: postura > a favor / en contra > agrupador.
        # Las secciones de origen (Versículos, Ideas o metáforas) no son grupo:
        # el origen se marca con etiqueta.
        for p in posturas:
            titulo = enunciado_postura(p)
            etiqueta = ETIQUETAS_POSTURA[indice_postura % len(ETIQUETAS_POSTURA)]
            indice_postura += 1
            salida.append(f"# {_seccion(titulo)}")
            salida.append("")
            definicion = escapar_argdown(p.definicion or p.nombre)
            salida.append(f"[{titulo}]: {definicion} #{etiqueta}")
            for otra in posturas[posturas.index(p) + 1:]:
                salida.append(f"  >< [{enunciado_postura(otra)}]")
            salida.append("")
            for replica in p.replicas_definicion:
                escribir_argumento(replica, "->", f"[{titulo}]", None)
            for lado, relacion in (("favor", "+>"), ("contra", "->")):
                nombre_lado = rotulo[lado]
                argumentos = getattr(p, lado)
                if not argumentos:
                    continue
                salida.append(f"## {nombre_lado}: {_seccion(titulo)}")
                salida.append("")
                origen_actual: object = object()
                grupo_actual: object = object()
                for arg in argumentos:
                    if arg.origen != origen_actual:
                        origen_actual = arg.origen
                        grupo_actual = object()
                        if arg.origen:
                            nombre = rotulo[arg.origen]
                            salida.append(f"### {nombre} ({nombre_lado.lower()}: {_seccion(titulo)}) {{isGroup: false}}")
                            salida.append("")
                    if arg.grupo != grupo_actual:
                        grupo_actual = arg.grupo
                        if arg.grupo:
                            salida.append(f"#### {_seccion(arg.grupo)}")
                            salida.append("")
                    escribir_argumento(arg, relacion, f"[{titulo}]", lado)
        salida.append(f"# {rotulo['resolucion']}{prefijo} {{isGroup: false}}")
        salida.append("")
        conclusion = segmento.conclusion
        texto = escapar_argdown(conclusion) if conclusion else rotulo["sin_resolucion"]
        salida.append(f"[{titulo_unico(rotulo['conclusion'] + prefijo, usados)}]: {texto} #resolucion")
        salida.append("")
    return "\n".join(salida).rstrip() + "\n"


def _seccion(texto: str) -> str:
    return re.sub(r"[\[\]<>{}#@]", "", texto).strip()


# ---------------------------------------------------------------------------
# Bloque dentro del Markdown
# ---------------------------------------------------------------------------

RE_BLOQUE = re.compile(
    r"(?:\r?\n)?" + re.escape(INICIO_BLOQUE) + r".*?" + re.escape(FIN_BLOQUE) + r"(?:\r?\n)?",
    re.DOTALL,
)


def quitar_bloque(markdown: str) -> str:
    """Quita el bloque generado y deja el documento como lo exportó Drive."""

    m = RE_BLOQUE.search(markdown)
    if not m:
        return markdown
    return markdown[:m.start()] + markdown[m.end():]


def insertar_bloque(markdown: str, argdown: str) -> str:
    base = quitar_bloque(markdown)
    salto = "\r\n" if "\r\n" in base else "\n"
    titulo = TITULO_BLOQUE_EN if esta_en_ingles(base) else TITULO_BLOQUE
    bloque = f"{INICIO_BLOQUE}\n{titulo}\n\n```argdown\n{argdown.rstrip()}\n```\n{FIN_BLOQUE}\n"
    return base + salto + bloque.replace("\n", salto)


# ---------------------------------------------------------------------------
# Selección de documentos
# ---------------------------------------------------------------------------

def es_plantilla(ruta: str) -> bool:
    normal = sin_acentos(ruta).lower().replace("\\", "/")
    nombre = normal.rsplit("/", 1)[-1]
    return "procesos analisis de doctrinas" in normal or nombre.startswith("copy of plantilla")


def es_documento_de_analisis(ruta: str) -> bool:
    primera = ruta.replace("\\", "/").split("/", 1)[0]
    return primera in CARPETAS_ANALISIS and not es_plantilla(ruta)


def documentos_vinculados(modelo_json: Path = MODELO_JSON) -> list[str]:
    modelo = json.loads(modelo_json.read_text(encoding="utf-8"))
    rutas: list[str] = []
    for grupo in ("questions", "postures"):
        for entrada in (modelo.get(grupo) or {}).values():
            for enlace in entrada.get("wikilinks") or []:
                ruta = enlace.get("vault_path")
                if ruta and ruta not in rutas:
                    rutas.append(ruta)
    return rutas


@dataclass
class Resultado:
    ruta: str
    argdown: str | None
    motivo: str | None = None
    advertencias: list[str] = field(default_factory=list)
    argdown_en: str | None = None   # el mismo análisis, generado de la traducción
    # Fallo del sistema (no del documento): la generación termina con error.
    error: str | None = None


def convertir_documento(ruta: str, repo: Path = REPO,
                        textos_plantilla: frozenset[str] | None = None,
                        traduccion: str | None = None) -> Resultado:
    archivo = repo / ruta
    if not archivo.is_file():
        return Resultado(ruta, None, "el archivo no existe")
    if textos_plantilla is None:
        textos_plantilla = textos_de_plantilla(repo)
    markdown = archivo.read_text(encoding="utf-8")
    analisis = analizar(markdown, archivo.stem, textos_plantilla)
    if not analisis.posturas:
        return Resultado(ruta, None, "no tiene ninguna sección «A favor» ni «En contra» con contenido bajo una postura")
    # Un análisis dialéctico confronta exactamente 2 posturas. Con 1 está
    # incompleto; con 3 o más es más un recurso que una dialéctica.
    avisos: list[str] = []
    validos: list[int] = []
    for indice, segmento in enumerate(analisis.segmentos):
        con_argumentos = [p for p in segmento.posturas if p.tiene_argumentos]
        if not con_argumentos:
            continue
        sin_nombre = [p for p in con_argumentos if p.de_plantilla]
        if sin_nombre:
            nombres = ", ".join(f"«{quitar_formato(p.nombre)}»" for p in sin_nombre)
            avisos.append(f"postura(s) con el nombre de ejemplo de la plantilla ({nombres}); "
                          "hay que nombrarlas")
            continue
        if len(con_argumentos) == POSTURAS_POR_ANALISIS:
            validos.append(indice)
        else:
            nombres = ", ".join(f"«{p.nombre}»" for p in con_argumentos)
            avisos.append(f"tiene {len(con_argumentos)} postura(s) con argumentos ({nombres}); "
                          f"un análisis lleva exactamente {POSTURAS_POR_ANALISIS}")
    if not validos:
        return Resultado(ruta, None, "; ".join(avisos))
    analisis.segmentos = [analisis.segmentos[i] for i in validos]
    if esta_en_ingles(quitar_bloque(markdown)):
        # Escrito en inglés: no se traduce al español; el visor muestra el
        # original en ambos idiomas, igual que su Markdown.
        argdown = a_argdown(analisis, "en")
        return Resultado(ruta, argdown, advertencias=avisos + duplicados(analisis),
                         argdown_en=argdown)
    resultado = Resultado(ruta, a_argdown(analisis), advertencias=avisos + duplicados(analisis))
    if traduccion is not None:
        # La traducción se lee con la estructura del original (RF-21): mismos
        # segmentos, mismas posturas, mismos argumentos; solo cambia el texto.
        try:
            ingles = analizar(markdown, archivo.stem, textos_plantilla, traduccion)
            ingles.segmentos = [ingles.segmentos[i] for i in validos]
            resultado.argdown_en = a_argdown(ingles, "en")
        except (ValueError, IndexError) as error:
            resultado.advertencias.append(f"sin Argdown en inglés: {error}")
    return resultado


RENDER_JS = REPO / "scripts" / "argdown_render.mjs"
SUFIJO_EN = "|en"   # clave del Argdown en inglés al dibujar
ARGDOWN_CACHE = REPO / "recursos" / "diagramas" / "arbol-web" / "datos" / "argdown.cache.js"


# node_modules/ no va en git, así que un clon o worktree nuevo no trae @argdown.
# Antes eso solo imprimía un aviso y la generación terminaba con código 0: los
# documentos nuevos se quedaban sin diagrama y el visor culpaba al documento
# («no sigue la estructura de la plantilla»). Por eso aquí se instala lo que
# falte y, si no se puede, la generación termina con error (RF-37 a RF-39).

def dependencias_al_dia(repo: Path = REPO) -> bool:
    """¿node_modules/ tiene @argdown y las versiones que fija package-lock.json?"""

    if not (repo / "node_modules" / "@argdown" / "node").is_dir():
        return False
    try:
        fijadas = json.loads((repo / "package-lock.json").read_text(encoding="utf-8"))["packages"]
        # Copia del lock que npm deja con lo que realmente instaló.
        instaladas = json.loads((repo / "node_modules" / ".package-lock.json")
                                .read_text(encoding="utf-8"))["packages"]
    except (OSError, ValueError, KeyError):
        return False
    for nombre, paquete in fijadas.items():
        if not nombre:  # el propio proyecto
            continue
        instalado = instaladas.get(nombre)
        if instalado is None:
            if paquete.get("optional"):  # npm lo omite si no es para esta plataforma
                continue
            return False
        if (instalado.get("version"), instalado.get("integrity")) != (
                paquete.get("version"), paquete.get("integrity")):
            return False
    return True


def asegurar_argdown(repo: Path = REPO) -> str | None:
    """Instala @argdown si falta o si cambiaron las versiones fijadas. Devuelve
    el motivo si no quedó disponible, o None si todo está listo."""

    import shutil
    import subprocess

    if not shutil.which("node"):
        return "no se encontró Node; instálalo desde https://nodejs.org y vuelve a correr"
    if dependencias_al_dia(repo):
        return None
    npm = shutil.which("npm")
    if not npm:
        return "no se encontró npm (viene con Node); reinstala Node desde https://nodejs.org"
    print("Instalando @argdown en node_modules/ (solo la primera vez o si cambian las versiones)…",
          flush=True)
    # «ci» instala exactamente lo que fija package-lock.json, sin modificarlo.
    proceso = subprocess.run([npm, "ci", "--ignore-scripts", "--no-audit", "--no-fund"], cwd=repo,
                             capture_output=True, text=True, encoding="utf-8", errors="replace")
    if proceso.returncode != 0:
        detalle = (proceso.stderr or proceso.stdout or "").strip()
        return f"no se pudo instalar @argdown («npm ci», código {proceso.returncode}): {detalle[-600:]}"
    if not dependencias_al_dia(repo):
        return "«npm ci» terminó, pero node_modules/ no coincide con package-lock.json"
    return None


def renderizar(resultados: list[Resultado], repo: Path = REPO) -> dict[str, dict] | None:
    """Valida y dibuja cada Argdown con @argdown (Node). Devuelve
    {ruta: {svg, resaltado, html}} o None si Node o @argdown no están disponibles.
    Los documentos cuyo Argdown no es válido se quedan sin Argdown (RNF-1)."""

    import shutil
    import subprocess
    import tempfile

    node = shutil.which("node")
    if not node or not (repo / "node_modules" / "@argdown" / "node").is_dir():
        return None
    entradas = [{"clave": r.ruta, "argdown": r.argdown} for r in resultados if r.argdown]
    entradas += [{"clave": r.ruta + SUFIJO_EN, "argdown": r.argdown_en}
                 for r in resultados if r.argdown and r.argdown_en]
    with tempfile.TemporaryDirectory() as tmp:
        entrada = Path(tmp) / "entrada.json"
        entrada.write_text(json.dumps(entradas, ensure_ascii=False), encoding="utf-8")
        proceso = subprocess.run([node, str(RENDER_JS), str(entrada)], cwd=repo,
                                 capture_output=True, text=True, encoding="utf-8")
    if proceso.returncode != 0:
        raise RuntimeError(proceso.stderr.strip() or "argdown_render.mjs falló")
    salida: dict[str, dict] = {}
    por_ruta = {r.ruta: r for r in resultados}
    for item in json.loads(proceso.stdout or "[]"):
        clave_item = item["clave"]
        if clave_item.endswith(SUFIJO_EN):
            resultado = por_ruta[clave_item[:-len(SUFIJO_EN)]]
            if item["errores"]:
                resultado.argdown_en = None
                resultado.advertencias.append(
                    "Argdown en inglés inválido: " + "; ".join(item["errores"][:3]))
                continue
        else:
            resultado = por_ruta[clave_item]
            if item["errores"]:
                resultado.argdown = None
                resultado.motivo = "Argdown inválido: " + "; ".join(item["errores"][:3])
                resultado.error = "se detectó, pero no se pudo dibujar: " + resultado.motivo
                continue
        salida[clave_item] = {"svg": item["svg"], "resaltado": item["resaltado"],
                              "html": item.get("html")}
    return salida


def escribir_cache(render: dict[str, dict], resultados: list[Resultado],
                   destino: Path = ARGDOWN_CACHE) -> None:
    datos = {}
    for r in resultados:
        if r.argdown and r.ruta in render:
            datos[r.ruta] = {"es": {"fuente": r.argdown, **render[r.ruta]}}
            if r.argdown_en and r.ruta + SUFIJO_EN in render:
                datos[r.ruta]["en"] = {"fuente": r.argdown_en, **render[r.ruta + SUFIJO_EN]}
    payload = json.dumps(datos, ensure_ascii=False, indent=1)
    destino.write_text(
        "/* Generado por scripts/argdown_analisis.py; no editar a mano. */\n"
        "/* Argdown del análisis profundo: fuente, código resaltado, vista HTML y SVG por documento. */\n"
        f"window.__ARBOL_ARGDOWN__ = {payload};\n",
        encoding="utf-8", newline="\n")


def convertir(rutas: list[str], repo: Path = REPO, escribir: bool = True,
              salida_argdown: Path | None = None, dibujar: bool = False,
              traducciones: dict[str, str] | None = None) -> list[Resultado]:
    resultados: list[Resultado] = []
    plantilla = textos_de_plantilla(repo)
    for ruta in rutas:
        if not es_documento_de_analisis(ruta):
            continue
        try:
            resultado = convertir_documento(ruta, repo, plantilla,
                                            (traducciones or {}).get(ruta))
        except Exception as error:  # RF-18: un documento no detiene a los demás
            resultado = Resultado(ruta, None, f"error al convertir: {error}",
                                  error=f"error al convertir: {error}")
        resultados.append(resultado)

    if dibujar:
        render = renderizar(resultados, repo)
        if render is None:
            raise RuntimeError("no se encontró Node o @argdown")
        for resultado in resultados:
            if resultado.argdown and not (render.get(resultado.ruta) or {}).get("svg"):
                resultado.error = "se detectó, pero se quedó sin diagrama"
        escribir_cache(render, resultados)

    for resultado in resultados:
        ruta = resultado.ruta
        archivo = repo / ruta
        if escribir and archivo.is_file():
            original = archivo.read_bytes().decode("utf-8")
            if resultado.argdown:
                nuevo = insertar_bloque(original, resultado.argdown)
            elif INICIO_BLOQUE in original:
                nuevo = quitar_bloque(original)
            else:
                nuevo = original
            if nuevo != original:
                archivo.write_bytes(nuevo.encode("utf-8"))
        if salida_argdown and resultado.argdown:
            salida_argdown.mkdir(parents=True, exist_ok=True)
            destino = salida_argdown / (re.sub(r"[^\w\-]+", "_", ruta) + ".argdown")
            destino.write_text(resultado.argdown, encoding="utf-8", newline="\n")
    return resultados


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--sin-escribir", action="store_true", help="no modifica los .md")
    p.add_argument("--argdown-dir", type=Path, help="escribe también cada .argdown aquí")
    p.add_argument("--sin-dibujar", action="store_true",
                   help="no valida ni dibuja con @argdown (Node), ni escribe datos/argdown.cache.js")
    p.add_argument("--sin-ingles", action="store_true",
                   help="no traduce los documentos ni genera el Argdown en inglés")
    p.add_argument("--sin-traductor", action="store_true",
                   help="traduce solo con la caché; no consulta MyMemory")
    p.add_argument("rutas", nargs="*", help="rutas del vault (por omisión: las vinculadas desde el árbol)")
    args = p.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    rutas = args.rutas or documentos_vinculados()
    traducciones = None
    if not args.sin_ingles:
        # Versión en inglés de los documentos (caché + MyMemory solo para lo
        # nuevo): escribe datos/notas-en.cache.js y alimenta el Argdown en inglés.
        from traducir_docs_en import traducir
        traducciones = traducir(rutas, remoto=not args.sin_traductor)
    opciones = dict(escribir=not args.sin_escribir, salida_argdown=args.argdown_dir,
                    traducciones=traducciones)
    sin_diagramas = None if args.sin_dibujar else asegurar_argdown()
    try:
        resultados = convertir(rutas, dibujar=not args.sin_dibujar and not sin_diagramas, **opciones)
    except RuntimeError as error:  # el dibujo falló completo: al menos queda el Argdown
        sin_diagramas = str(error)
        resultados = convertir(rutas, **opciones)
    con =[r for r in resultados if r.argdown]
    print(f"Argdown: {len(con)} de {len(resultados)} documentos de análisis vinculados.")
    for r in resultados:
        if r.argdown:
            idiomas = "es, en" if r.argdown_en else "es"
            print(f"  Con Argdown ({idiomas}): {r.ruta}")
    for r in resultados:
        if not r.argdown:
            print(f"  Sin Argdown: {r.ruta} — {r.motivo}")
    for r in resultados:
        for aviso in r.advertencias:
            print(f"  Advertencia: {r.ruta} — {aviso}")
    errores = [f"{r.ruta} — {r.error}" for r in resultados if r.error]
    if sin_diagramas:
        errores.append(f"no se generaron los diagramas: {sin_diagramas}")
    for error in errores:
        print(f"  ERROR: {error}")
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main())
