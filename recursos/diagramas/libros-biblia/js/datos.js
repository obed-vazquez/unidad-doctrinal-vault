/* Datos de la gráfica: categoría → libro de Josefo → libro hebreo → libros sueltos.
   El orden de las listas es el orden en que se dibujan, de arriba abajo.
   `color` solo se da a los grupos que se forman en esa capa (uniones reales);
   los grupos de un solo hijo heredan el color de su hijo o quedan en gris neutro. */

(function (global) {
  "use strict";

  function libro(es, en) { return { es: es, en: en }; }

  // Nota que aparece en el detalle de Esdras y de Esdras + Nehemías.
  var NOTA_ESDRAS = {
    es: "En Antigüedades judías (11.1–158) Josefo usa 1 Esdras (el Esdras A griego) como fuente para narrar el regreso del exilio, pero eso no altera el conteo de 22: en esta casilla va Esdras + Nehemías.",
    en: "In Jewish Antiquities (11.1–158) Josephus uses 1 Esdras (the Greek Esdras A) as his source for the return from exile, but this does not change the count of 22: this slot is Ezra + Nehemiah."
  };

  // Libro hebreo de un solo libro: pasa sin juntarse.
  function suelto(es, en) { return { libros: [libro(es, en)] }; }

  // Libro de Josefo que es un único libro hebreo.
  function solo(hebreo) { return { hebreos: [hebreo] }; }

  global.LIBROS_BIBLIA = {
    categorias: [
      {
        id: "moises",
        es: "De Moisés", en: "Of Moses",
        color: "hsl(145, 55%, 42%)",
        esperado: { josefo: 5, libros: 5 },
        josefo: [
          solo(suelto("Génesis", "Genesis")),
          solo(suelto("Éxodo", "Exodus")),
          solo(suelto("Levítico", "Leviticus")),
          solo(suelto("Números", "Numbers")),
          solo(suelto("Deuteronomio", "Deuteronomy"))
        ]
      },
      {
        id: "profetas",
        es: "De profetas", en: "Of the prophets",
        color: "hsl(268, 62%, 63%)",
        esperado: { josefo: 13, libros: 30 },
        josefo: [
          solo(suelto("Josué", "Joshua")),
          {
            es: ["Jueces + Rut"], en: ["Judges + Ruth"],
            color: "hsl(330, 78%, 60%)",
            hebreos: [suelto("Jueces", "Judges"), suelto("Rut", "Ruth")]
          },
          solo({
            es: "Samuel", en: "Samuel", color: "hsl(215, 85%, 60%)",
            libros: [libro("1 Samuel", "1 Samuel"), libro("2 Samuel", "2 Samuel")]
          }),
          solo({
            es: "Reyes", en: "Kings", color: "hsl(198, 88%, 50%)",
            libros: [libro("1 Reyes", "1 Kings"), libro("2 Reyes", "2 Kings")]
          }),
          solo({
            es: "Crónicas", en: "Chronicles", color: "hsl(228, 72%, 66%)",
            libros: [libro("1 Crónicas", "1 Chronicles"), libro("2 Crónicas", "2 Chronicles")]
          }),
          solo({
            es: "Esdras + Nehemías", en: "Ezra + Nehemiah", color: "hsl(188, 72%, 44%)",
            nota: NOTA_ESDRAS,
            libros: [
              { es: "Esdras", en: "Ezra", nota: NOTA_ESDRAS },
              libro("Nehemías", "Nehemiah")
            ]
          }),
          solo(suelto("Ester", "Esther")),
          solo(suelto("Job", "Job")),
          solo(suelto("Isaías", "Isaiah")),
          {
            es: ["Jeremías +", "Lamentaciones"], en: ["Jeremiah +", "Lamentations"],
            color: "hsl(298, 58%, 58%)",
            hebreos: [suelto("Jeremías", "Jeremiah"), suelto("Lamentaciones", "Lamentations")]
          },
          solo(suelto("Ezequiel", "Ezekiel")),
          solo({
            es: "Los Doce", en: "The Twelve", color: "hsl(208, 72%, 46%)",
            libros: [
              libro("Oseas", "Hosea"), libro("Joel", "Joel"), libro("Amós", "Amos"),
              libro("Abdías", "Obadiah"), libro("Jonás", "Jonah"), libro("Miqueas", "Micah"),
              libro("Nahúm", "Nahum"), libro("Habacuc", "Habakkuk"), libro("Sofonías", "Zephaniah"),
              libro("Hageo", "Haggai"), libro("Zacarías", "Zechariah"), libro("Malaquías", "Malachi")
            ]
          }),
          solo(suelto("Daniel", "Daniel"))
        ]
      },
      {
        id: "himnos",
        es: "Himnos y consejos", en: "Hymns and counsel",
        color: "hsl(12, 82%, 63%)",
        esperado: { josefo: 4, libros: 4 },
        josefo: [
          solo(suelto("Salmos", "Psalms")),
          solo(suelto("Proverbios", "Proverbs")),
          solo(suelto("Eclesiastés", "Ecclesiastes")),
          solo(suelto("Cantares", "Song of Songs"))
        ]
      }
    ],

    total: { color: "hsl(215, 9%, 56%)" },

    // Sección y posición de cada libro hebreo en el Tanaj, según el orden de
    // las Biblias hebreas impresas: Torá (1–5), Profetas (1–8), Escritos (1–11).
    // Clave: nombre en español de la caja de la capa hebrea.
    tanaj: {
      "Génesis": ["T", 1], "Éxodo": ["T", 2], "Levítico": ["T", 3], "Números": ["T", 4], "Deuteronomio": ["T", 5],
      "Josué": ["P", 1], "Jueces": ["P", 2], "Samuel": ["P", 3], "Reyes": ["P", 4],
      "Isaías": ["P", 5], "Jeremías": ["P", 6], "Ezequiel": ["P", 7], "Los Doce": ["P", 8],
      "Salmos": ["E", 1], "Proverbios": ["E", 2], "Job": ["E", 3], "Cantares": ["E", 4],
      "Rut": ["E", 5], "Lamentaciones": ["E", 6], "Eclesiastés": ["E", 7], "Ester": ["E", 8],
      "Daniel": ["E", 9], "Esdras + Nehemías": ["E", 10], "Crónicas": ["E", 11]
    },

    // Cantidad de cajas que debe tener cada capa, de izquierda a derecha.
    esperadoPorCapa: [39, 24, 22, 3, 1]
  };
})(window);
