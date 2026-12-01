/* Textos de interfaz en español e inglés. */

(function (global) {
  "use strict";

  global.I18N = {
    es: {
      tituloPagina: "Agrupación de los libros del Antiguo Testamento",
      subtitulo: "39 → 24 → 22 → 3 → 1",
      volver: "Unidad Doctrinal",
      volverTitulo: "Volver a la página principal",
      ariaGrafica: "Gráfica de árbol: los 39 libros del Antiguo Testamento agrupados en los 24 de la Biblia hebrea, los 22 de Josefo, sus 3 grupos y el total.",

      capas: [
        { titulo: "39 libros", sub: "Antiguo Testamento" },
        { titulo: "24 · hebrea", sub: "Biblia hebrea" },
        { titulo: "22 · Josefo", sub: "Contra Apión 1.8, ~95 d.C." },
        { titulo: "3 grupos", sub: "Según Josefo" },
        { titulo: "Total", sub: "Antiguo Testamento" }
      ],

      deJosefo: function (n) { return n + " de Josefo"; },
      tanajSecciones: { T: ["T", "Torá"], P: ["P", "Profetas"], E: ["E", "Escritos"] },
      tanajDetalle: function (seccion, pos) { return "Tanaj: " + seccion + ", n.º " + pos; },
      libros: function (n) { return n === 1 ? "1 libro" : n + " libros"; },
      total: "Total",

      leyendaTitulo: "Leyenda",
      pieResumen: "Leyenda y notas",
      leyenda: {
        hebrea: "Azules: se juntan en la capa hebrea",
        josefo: "Rosas: se juntan en la capa de Josefo",
        grupos: "Verde, morado y coral: los 3 grupos",
        total: "Gris: total",
        neutro: "Gris neutro: libro que pasa sin juntarse",
        tanaj: "Posición en el Tanaj: T = Torá, P = Profetas, E = Escritos"
      },

      comprobacionTitulo: "Comprobación",
      comprobacion: "39 libros → 24 hebreos (−11 por Los Doce; −4 por Samuel, Reyes, Crónicas y Esdras + Nehemías) → 22 de Josefo (−2 por Rut y Lamentaciones) → 3 grupos (5 + 13 + 4) → 1 total (5 + 30 + 4 = 39 libros).",

      notaTitulo: "Nota",
      nota: [
        "Josefo solo da los totales 5 / 13 / 4 (Contra Apión 1.8, §§ 38–41). Qué libro va en cada grupo es la reconstrucción más aceptada entre los estudiosos; existen variantes menores.",
        "La columna «24 · hebrea» sigue el orden de Josefo, no el del Tanaj. La etiqueta de cada caja (por ejemplo, P3) indica su sección y posición en el Tanaj, según el orden de las Biblias hebreas impresas; el Talmud (Bava Batra 14b) da un orden algo distinto."
      ],

      descargarSvg: "SVG",
      descargarSvgTitulo: "Descargar la gráfica como SVG",
      descargarPng: "PNG",
      descargarPngTitulo: "Descargar la gráfica como imagen PNG",
      idiomaBoton: "EN",
      idiomaTitulo: "Cambiar a inglés",
      temaTitulo: "Cambiar entre tema oscuro y claro",
      acercar: "Acercar",
      alejar: "Alejar",
      ajustar: "Ajustar al ancho",
      pistaVista: "Rueda: zoom · Arrastrar: mover",

      detalleCapa: "Capa",
      detalleContiene: function (n) { return n === 1 ? "Contiene 1 libro" : "Contiene " + n + " libros:"; },
      errorTotales: "Los totales de los datos no cuadran: ",
      nombreArchivo: "agrupacion-libros-at"
    },

    en: {
      tituloPagina: "How the Old Testament books are grouped",
      subtitulo: "39 → 24 → 22 → 3 → 1",
      volver: "Unidad Doctrinal",
      volverTitulo: "Back to the main page",
      ariaGrafica: "Tree chart: the 39 books of the Old Testament grouped into the 24 of the Hebrew Bible, the 22 of Josephus, his 3 groups and the total.",

      capas: [
        { titulo: "39 books", sub: "Old Testament" },
        { titulo: "24 · Hebrew", sub: "Hebrew Bible" },
        { titulo: "22 · Josephus", sub: "Against Apion 1.8, c. AD 95" },
        { titulo: "3 groups", sub: "According to Josephus" },
        { titulo: "Total", sub: "Old Testament" }
      ],

      deJosefo: function (n) { return n + " of Josephus"; },
      tanajSecciones: { T: ["T", "Torah"], P: ["P", "Prophets"], E: ["W", "Writings"] },
      tanajDetalle: function (seccion, pos) { return "Tanakh: " + seccion + ", no. " + pos; },
      libros: function (n) { return n === 1 ? "1 book" : n + " books"; },
      total: "Total",

      leyendaTitulo: "Legend",
      pieResumen: "Legend and notes",
      leyenda: {
        hebrea: "Blues: joined in the Hebrew layer",
        josefo: "Pinks: joined in the Josephus layer",
        grupos: "Green, purple and coral: the 3 groups",
        total: "Gray: total",
        neutro: "Neutral gray: book that passes through unjoined",
        tanaj: "Position in the Tanakh: T = Torah, P = Prophets, W = Writings"
      },

      comprobacionTitulo: "Check",
      comprobacion: "39 books → 24 Hebrew (−11 for The Twelve; −4 for Samuel, Kings, Chronicles and Ezra + Nehemiah) → 22 of Josephus (−2 for Ruth and Lamentations) → 3 groups (5 + 13 + 4) → 1 total (5 + 30 + 4 = 39 books).",

      notaTitulo: "Note",
      nota: [
        "Josephus only gives the totals 5 / 13 / 4 (Against Apion 1.8, §§ 38–41). Which book goes in each group is the reconstruction most widely accepted among scholars; minor variants exist.",
        "The “24 · Hebrew” column follows Josephus’s order, not that of the Tanakh. Each box’s tag (e.g. P3) gives its section and position in the Tanakh, following printed Hebrew Bibles; the Talmud (Bava Batra 14b) gives a slightly different order."
      ],

      descargarSvg: "SVG",
      descargarSvgTitulo: "Download the chart as SVG",
      descargarPng: "PNG",
      descargarPngTitulo: "Download the chart as a PNG image",
      idiomaBoton: "ES",
      idiomaTitulo: "Switch to Spanish",
      temaTitulo: "Toggle dark and light theme",
      acercar: "Zoom in",
      alejar: "Zoom out",
      ajustar: "Fit to width",
      pistaVista: "Wheel: zoom · Drag: pan",

      detalleCapa: "Layer",
      detalleContiene: function (n) { return n === 1 ? "Contains 1 book" : "Contains " + n + " books:"; },
      errorTotales: "The data totals do not add up: ",
      nombreArchivo: "old-testament-book-grouping"
    }
  };
})(window);
