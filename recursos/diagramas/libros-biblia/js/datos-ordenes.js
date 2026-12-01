/* Órdenes (tradiciones): qué libros incluye cada una, cómo los junta, cómo
   los nombra y en qué secuencia los pone. Cada caja es un libro tal como lo
   cuenta ese orden y abarca uno o varios renglones (ver datos-libros.js). */
(function (global) {
  "use strict";

  // c(es, en, renglones...) — caja con nombre propio; un id suelto usa el nombre del renglón.
  function c(es, en) { return { n: [es, en], r: Array.prototype.slice.call(arguments, 2) }; }
  function g(es, en, cuantas) { return [[es, en], cuantas]; }
  function ids(s) { return s.split(" "); }

  var TORA = ids("gen exo lev num deu");
  var AT39 = ids("gen exo lev num deu jos jue rut 1sa 2sa 1re 2re 1cr 2cr esd neh est job sal pro ecl can isa jer lam eze dan os joel am abd jon miq nah hab sof hag zac mal");
  var DOCE = ids("os joel am abd jon miq nah hab sof hag zac mal");
  var EVANG = ids("mt mc lc jn");
  var PABLO = ids("rom 1co 2co gal ef fil col 1ts 2ts 1ti 2ti tit flm");
  var GENER = ids("stg 1pe 2pe 1jn 2jn 3jn jud");
  var NT27 = [].concat(EVANG, ["hch"], PABLO, ["heb"], GENER, ["ap"]);
  var NT_CODICE = [].concat(EVANG, ["hch"], GENER, ids("rom 1co 2co gal ef fil col 1ts 2ts heb 1ti 2ti tit flm"), ["ap"]);

  var doceCaja = c.apply(null, ["Los Doce", "The Twelve"].concat(DOCE));
  var samuel = c("Samuel", "Samuel", "1sa", "2sa");
  var reyes = c("Reyes", "Kings", "1re", "2re");
  var cronicas = c("Crónicas", "Chronicles", "1cr", "2cr");
  var esdNeh = c("Esdras y Nehemías", "Ezra and Nehemiah", "esd", "neh");

  // Nombres griegos de Samuel–Reyes y Crónicas.
  var reinos = [c("1 Reinos", "1 Kingdoms", "1sa"), c("2 Reinos", "2 Kingdoms", "2sa"), c("3 Reinos", "3 Kingdoms", "1re"), c("4 Reinos", "4 Kingdoms", "2re")];
  var paralip = [c("1 Paralipómenos", "1 Paralipomenon", "1cr"), c("2 Paralipómenos", "2 Paralipomenon", "2cr")];
  var esdrasGr = [c("Esdras A (1 Esdras)", "Esdras A (1 Esdras)", "1esd"), c("Esdras B (Esdras y Nehemías)", "Esdras B (Ezra–Nehemiah)", "esd", "neh")];
  var esterGr = c("Ester", "Esther", "est", "estg");
  var danielGr = c("Daniel", "Daniel", "sus", "dan", "aza", "bel");
  var danielLat = c("Daniel", "Daniel", "dan", "aza", "sus", "bel");
  var barucCarta = c("Baruc", "Baruch", "bar", "cjer");

  var ORDENES = [
    // ---------------------------------------------------------------
    {
      id: "o66", tipo: "ambos",
      nombre: ["Biblias de 66 libros", "66-book Bibles"],
      desc: ["39 libros en el Antiguo Testamento y 27 en el Nuevo, sin apócrifos. Es el orden de la hoja \"Libros y Secciones de la Biblia\".",
             "39 books in the Old Testament and 27 in the New, without apocrypha. It is the order of the sheet \"Libros y Secciones de la Biblia\"."],
      grupos: [["Protestantes", "Protestants"], ["Anabautistas", "Anabaptists"], ["Evangélicos y pentecostales", "Evangelicals and Pentecostals"], ["Restauracionistas", "Restorationists"], ["Reina-Valera moderna, NVI, LBLA, KJV moderna, ESV y casi todas las Biblias de 66 libros", "Modern Reina-Valera, NIV, ESV, modern KJV and almost every 66-book Bible"]],
      cajas: AT39.concat(NT27),
      agrup: [
        { nivel: ["Testamento", "Testament"], grupos: [g("Antiguo Testamento", "Old Testament", 39), g("Nuevo Testamento", "New Testament", 27)] },
        { nivel: ["Sección", "Section"], grupos: [g("Historia", "History", 17), g("Poesía", "Poetry", 5), g("Profecía", "Prophecy", 17), g("Nuevo Pacto", "New Covenant", 27)] },
        { nivel: ["Subsección", "Subsection"], grupos: [g("Torá / Ley / Pentateuco", "Torah / Law / Pentateuch", 5), g("Libros históricos", "Historical books", 12), g("Libros poéticos", "Poetic books", 5), g("Profetas mayores", "Major prophets", 5), g("Profetas menores", "Minor prophets", 12), g("Evangelios", "Gospels", 4), g("Historia", "History", 1), g("Epístolas paulinas", "Pauline epistles", 13), g("Epístolas generales", "General epistles", 8), g("Profecía", "Prophecy", 1)] }
      ],
      esperado: 66
    },
    {
      id: "o66AT", tipo: "AT",
      nombre: ["Biblias de 66 libros · AT", "66-book Bibles · OT"],
      desc: ["Solo la parte del Antiguo Testamento de las Biblias de 66 libros: los mismos 39 libros, separados y en el mismo orden.",
             "Only the Old Testament part of the 66-book Bibles: the same 39 books, counted separately and in the same order."],
      grupos: [["Protestantes, evangélicos y casi todas las Biblias de 66 libros", "Protestants, Evangelicals and almost every 66-book Bible"]],
      cajas: AT39,
      agrup: [
        { nivel: ["Sección", "Section"], grupos: [g("Historia", "History", 17), g("Poesía", "Poetry", 5), g("Profecía", "Prophecy", 17)] },
        { nivel: ["Subsección", "Subsection"], grupos: [g("Torá / Ley / Pentateuco", "Torah / Law / Pentateuch", 5), g("Libros históricos", "Historical books", 12), g("Libros poéticos", "Poetic books", 5), g("Profetas mayores", "Major prophets", 5), g("Profetas menores", "Minor prophets", 12)] }
      ],
      esperado: 39
    },
    {
      id: "o66NT", tipo: "NT",
      nombre: ["Biblias de 66 libros · NT", "66-book Bibles · NT"],
      desc: ["Solo la parte del Nuevo Testamento de las Biblias de 66 libros: los mismos 27 libros y en el mismo orden.",
             "Only the New Testament part of the 66-book Bibles: the same 27 books in the same order."],
      grupos: [["Protestantes, evangélicos y casi todas las Biblias de 66 libros", "Protestants, Evangelicals and almost every 66-book Bible"]],
      cajas: NT27,
      agrup: [
        { nivel: ["Subsección", "Subsection"], grupos: [g("Evangelios", "Gospels", 4), g("Historia", "History", 1), g("Epístolas paulinas", "Pauline epistles", 13), g("Epístolas generales", "General epistles", 8), g("Profecía", "Prophecy", 1)] }
      ],
      esperado: 27
    },
    // ---------------------------------------------------------------
    {
      id: "hebImp", tipo: "AT",
      nombre: ["Masorético impreso", "Printed Masoretic"],
      desc: ["Texto masorético en el orden de las Biblias hebreas impresas. Torá, Profetas y Escritos; los Escritos abren con Salmos. Samuel, Reyes, Crónicas, Esdras y Nehemías y Los Doce cuentan como un libro cada uno.",
             "Masoretic text in the order of printed Hebrew Bibles. Torah, Prophets and Writings; the Writings open with Psalms. Samuel, Kings, Chronicles, Ezra–Nehemiah and the Twelve count as one book each."],
      grupos: [["Biblias hebreas impresas desde la Biblia rabínica de Bomberg (1524–25)", "Printed Hebrew Bibles since the Bomberg Rabbinic Bible (1524–25)"], ["Casi todos los Tanaj judíos actuales", "Almost every Jewish Tanakh today"]],
      cajas: TORA.concat(["jos", "jue", samuel, reyes, "isa", "jer", "eze", doceCaja, "sal", "pro", "job", "can", "rut", "lam", "ecl", "est", "dan", esdNeh, cronicas]),
      agrup: [
        { nivel: ["Sección", "Section"], grupos: [g("Torá", "Torah", 5), g("Profetas (Neviim)", "Prophets (Nevi'im)", 8), g("Escritos (Ketuvim)", "Writings (Ketuvim)", 11)] },
        { nivel: ["Subsección", "Subsection"], grupos: [g("Torá", "Torah", 5), g("Profetas anteriores", "Former prophets", 4), g("Profetas posteriores", "Latter prophets", 4), g("Libros poéticos", "Poetic books", 3), g("Cinco rollos", "Five scrolls", 5), g("Otros escritos", "Other writings", 3)] }
      ],
      esperado: 24
    },
    {
      id: "hebTib", tipo: "AT",
      nombre: ["Masorético tiberiano (códices)", "Tiberian Masoretic (codices)"],
      desc: ["Texto masorético en el orden de los códices de los masoretas de Tiberíades: como el impreso, pero los Escritos abren con Crónicas.", "Masoretic text in the order of the codices of the Tiberian Masoretes: like the printed order, but the Writings open with Chronicles."],
      grupos: [["Códice de Alepo", "Aleppo Codex"], ["Códice de Leningrado", "Leningrad Codex"], ["Ediciones críticas basadas en ellos (BHS)", "Critical editions based on them (BHS)"]],
      cajas: TORA.concat(["jos", "jue", samuel, reyes, "isa", "jer", "eze", doceCaja, cronicas, "sal", "job", "pro", "rut", "can", "ecl", "lam", "est", "dan", esdNeh]),
      agrup: [{ nivel: ["Sección", "Section"], grupos: [g("Torá", "Torah", 5), g("Profetas", "Prophets", 8), g("Escritos", "Writings", 11)] }],
      esperado: 24
    },
    {
      id: "talmud", tipo: "AT",
      nombre: ["Talmúdico (Bava Batra 14b)", "Talmudic (Bava Batra 14b)"],
      desc: ["Isaías va después de Ezequiel y Rut abre los Escritos.", "Isaiah comes after Ezekiel and Ruth opens the Writings."],
      grupos: [["Talmud de Babilonia, Bava Batra 14b", "Babylonian Talmud, Bava Batra 14b"]],
      cajas: TORA.concat(["jos", "jue", samuel, reyes, "jer", "eze", "isa", doceCaja, "rut", "sal", "job", "pro", "ecl", "can", "lam", "dan", "est", esdNeh, cronicas]),
      agrup: [{ nivel: ["Sección", "Section"], grupos: [g("Torá", "Torah", 5), g("Profetas", "Prophets", 8), g("Escritos", "Writings", 11)] }],
      esperado: 24
    },
    {
      id: "josefo", tipo: "AT", reconstruido: true,
      nombre: ["De Josefo (22 libros)", "Josephus (22 books)"],
      desc: ["Contra Apión 1.8 (§§ 38–41), hacia el 95 d. C. Josefo solo da los totales 5 / 13 / 4; qué libro va en cada grupo y en qué orden es la reconstrucción más aceptada.",
             "Against Apion 1.8 (§§ 38–41), around AD 95. Josephus only gives the totals 5 / 13 / 4; which book goes in each group, and in what order, is the most widely accepted reconstruction."],
      grupos: [["Flavio Josefo, Contra Apión", "Flavius Josephus, Against Apion"]],
      cajas: TORA.concat(["jos", c("Jueces y Rut", "Judges and Ruth", "jue", "rut"), samuel, reyes, cronicas, esdNeh, "est", "job", "isa", c("Jeremías y Lamentaciones", "Jeremiah and Lamentations", "jer", "lam"), "eze", doceCaja, "dan", "sal", "pro", "ecl", "can"]),
      agrup: [{ nivel: ["Grupo", "Group"], grupos: [g("De Moisés", "Of Moses", 5), g("De profetas", "Of prophets", 13), g("Himnos y consejos", "Hymns and precepts", 4)] }],
      esperado: 22, esperadoGrupos: [5, 13, 4]
    },
    {
      id: "jeronimo", tipo: "AT",
      nombre: ["Lista de 22 de Jerónimo", "Jerome's list of 22"],
      desc: ["Prologus galeatus (hacia 391): 22 libros como las letras del alfabeto hebreo, en Ley, Profetas y Hagiógrafos.", "Prologus galeatus (around 391): 22 books like the letters of the Hebrew alphabet, in Law, Prophets and Hagiographa."],
      grupos: [["Jerónimo, Prologus galeatus", "Jerome, Prologus galeatus"]],
      cajas: TORA.concat(["jos", c("Jueces y Rut", "Judges and Ruth", "jue", "rut"), samuel, reyes, "isa", c("Jeremías y Lamentaciones", "Jeremiah and Lamentations", "jer", "lam"), "eze", doceCaja, "job", "sal", "pro", "ecl", "can", "dan", cronicas, esdNeh, "est"]),
      agrup: [{ nivel: ["Sección", "Section"], grupos: [g("Ley", "Law", 5), g("Profetas", "Prophets", 8), g("Hagiógrafos", "Hagiographa", 9)] }],
      esperado: 22
    },
    {
      id: "melito", tipo: "AT",
      nombre: ["Lista de Melitón de Sardes", "Melito of Sardis's list"],
      desc: ["Hacia el 170, citada por Eusebio (Historia eclesiástica 4.26). Números va antes de Levítico; no menciona Ester, Nehemías ni Lamentaciones por separado.",
             "Around 170, quoted by Eusebius (Church History 4.26). Numbers comes before Leviticus; it does not mention Esther, Nehemiah or Lamentations separately."],
      grupos: [["Melitón de Sardes", "Melito of Sardis"]],
      cajas: ["gen", "exo", "num", "lev", "deu", "jos", "jue", "rut", c("Reinos (cuatro)", "Kingdoms (four)", "1sa", "2sa", "1re", "2re"), c("Crónicas (dos)", "Chronicles (two)", "1cr", "2cr"), "sal", c("Proverbios o Sabiduría", "Proverbs or Wisdom", "pro"), "ecl", "can", "job", "isa", "jer", doceCaja, "dan", "eze", "esd"],
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Antiguo Testamento", "Old Testament", 21)] }]
    },
    {
      id: "samar", tipo: "AT",
      nombre: ["Samaritano", "Samaritan"],
      desc: ["Solo los cinco libros de Moisés.", "Only the five books of Moses."],
      grupos: [["Samaritanos", "Samaritans"], ["Pentateuco samaritano", "Samaritan Pentateuch"]],
      cajas: TORA.slice(),
      agrup: [{ nivel: ["Sección", "Section"], grupos: [g("Torá", "Torah", 5)] }],
      esperado: 5
    },
    // ---------------------------------------------------------------
    {
      id: "vaticano", tipo: "ambos",
      nombre: ["Códice Vaticano", "Codex Vaticanus"],
      desc: ["Siglo IV. Poéticos antes que proféticos, Los Doce antes de Isaías, sin Macabeos. En el NT, las cartas generales van antes de Pablo y Hebreos después de 2 Tesalonicenses. El final del NT se perdió.",
             "4th century. Poetic books before prophetic ones, the Twelve before Isaiah, no Maccabees. In the NT, the general letters come before Paul and Hebrews after 2 Thessalonians. The end of the NT is lost."],
      grupos: [["Códice Vaticano (B)", "Codex Vaticanus (B)"]],
      cajas: TORA.concat(["jos", "jue", "rut"], reinos, paralip, esdrasGr, ["sal", "pro", "ecl", "can", "job", "sab", "sir", esterGr, "jdt", "tob"], DOCE, ["isa", "jer", "bar", "lam", "cjer", "eze", danielGr], NT_CODICE.slice(0, NT_CODICE.indexOf("heb") + 1)),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Antiguo Testamento", "Old Testament", 45), g("Nuevo Testamento", "New Testament", 22)] }],
      nota: ["La caja de Daniel incluye Susana, Azarías y Bel, como en la versión griega.", "The Daniel box includes Susanna, Azariah and Bel, as in the Greek version."]
    },
    {
      id: "sinaitico", tipo: "ambos", reconstruido: true,
      nombre: ["Códice Sinaítico", "Codex Sinaiticus"],
      desc: ["Siglo IV, con partes perdidas del AT. Ester, Tobías, Judit y Macabeos tras los históricos; proféticos antes que poéticos. En el NT, Pablo antes de Hechos; al final, Bernabé y Hermas.",
             "4th century, with parts of the OT lost. Esther, Tobit, Judith and Maccabees after the histories; prophets before poetry. In the NT, Paul before Acts; at the end, Barnabas and Hermas."],
      grupos: [["Códice Sinaítico (א)", "Codex Sinaiticus (א)"]],
      cajas: TORA.concat(["jos", "jue", "rut"], reinos, paralip, [esdrasGr[1], esterGr, "tob", "jdt", "1mac", "4mac", "isa", "jer", "lam"], DOCE, ["sal", "pro", "ecl", "can", "sab", "sir", "job"], EVANG, PABLO.slice(0, 9), ["heb"], ids("1ti 2ti tit flm hch"), GENER, ["ap", "bern", "hermas"]),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Antiguo Testamento", "Old Testament", 42), g("Nuevo Testamento", "New Testament", 27), g("Anexos", "Appendix", 2)] }],
      nota: ["Faltan hojas del AT: la reconstrucción sigue a Swete. Ezequiel y Daniel se perdieron.", "OT leaves are missing; the reconstruction follows Swete. Ezekiel and Daniel are lost."]
    },
    {
      id: "alejandrino", tipo: "ambos",
      nombre: ["Códice Alejandrino", "Codex Alexandrinus"],
      desc: ["Siglo V. Los Doce antes de Isaías; Ester, Tobías, Judit, Esdras y cuatro Macabeos antes de los poéticos; Salmos con el 151 y las Odas. En el NT, generales antes de Pablo; al final, 1 y 2 Clemente.",
             "5th century. The Twelve before Isaiah; Esther, Tobit, Judith, Esdras and four Maccabees before poetry; Psalms with 151 and the Odes. In the NT, general letters before Paul; at the end, 1 and 2 Clement."],
      grupos: [["Códice Alejandrino (A)", "Codex Alexandrinus (A)"]],
      cajas: TORA.concat(["jos", "jue", "rut"], reinos, paralip, DOCE, ["isa", "jer", "bar", "lam", "cjer", "eze", danielGr, esterGr, "tob", "jdt"], esdrasGr, ["1mac", "2mac", "3mac", "4mac", c("Salmos (con el 151)", "Psalms (with 151)", "sal", "s151"), c("Odas", "Odes", "odas", "man"), "job", "pro", "ecl", "can", "sab", "sir", "salsal"], NT_CODICE, ["1clem", "2clem"]),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Antiguo Testamento", "Old Testament", 51), g("Nuevo Testamento", "New Testament", 27), g("Anexos", "Appendix", 2)] }],
      nota: ["Los Salmos de Salomón aparecen en el índice; sus hojas se perdieron.", "The Psalms of Solomon appear in the table of contents; their leaves are lost."]
    },
    // ---------------------------------------------------------------
    {
      id: "vulgata", tipo: "ambos",
      nombre: ["Vulgata Clementina", "Clementine Vulgate"],
      desc: ["1592. Deuterocanónicos intercalados, Macabeos al final del AT y un apéndice con la Oración de Manasés y 3 y 4 Esdras. Samuel y Reyes se llaman 1–4 Reyes; Esdras y Nehemías, 1 y 2 Esdras.",
             "1592. Deuterocanonical books interspersed, Maccabees at the end of the OT and an appendix with the Prayer of Manasseh and 3 and 4 Esdras. Samuel and Kings are 1–4 Kings; Ezra and Nehemiah, 1 and 2 Esdras."],
      grupos: [["Vulgata Clementina", "Clementine Vulgate"], ["Douay-Rheims", "Douay-Rheims"], ["Biblias católicas que siguen la Vulgata", "Catholic Bibles that follow the Vulgate"]],
      cajas: TORA.concat(["jos", "jue", "rut", c("1 Reyes", "1 Kings", "1sa"), c("2 Reyes", "2 Kings", "2sa"), c("3 Reyes", "3 Kings", "1re"), c("4 Reyes", "4 Kings", "2re")], paralip, [c("1 Esdras", "1 Esdras", "esd"), c("2 Esdras", "2 Esdras", "neh"), "tob", "jdt", esterGr, "job", "sal", "pro", "ecl", "can", "sab", "sir", "isa", "jer", "lam", barucCarta, "eze", danielLat], DOCE, ["1mac", "2mac"], NT27, ["man", c("3 Esdras", "3 Esdras", "1esd"), c("4 Esdras", "4 Esdras", "5esd", "4esd", "6esd")]),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Antiguo Testamento", "Old Testament", 46), g("Nuevo Testamento", "New Testament", 27), g("Apéndice", "Appendix", 3)] }],
      esperado: 76
    },
    {
      id: "catolico", tipo: "ambos",
      nombre: ["Católico moderno", "Modern Catholic"],
      desc: ["73 libros: los deuterocanónicos intercalados y los Macabeos después de Ester. Las adiciones van dentro de Ester y Daniel, y la Carta de Jeremías es Baruc 6.",
             "73 books: the deuterocanonical books interspersed and Maccabees after Esther. The additions go inside Esther and Daniel, and the Letter of Jeremiah is Baruch 6."],
      grupos: [["Iglesia católica", "Catholic Church"], ["Biblia de Jerusalén, Nácar-Colunga, NAB y la mayoría de las Biblias católicas actuales", "Jerusalem Bible, NAB and most Catholic Bibles today"]],
      cajas: TORA.concat(ids("jos jue rut 1sa 2sa 1re 2re 1cr 2cr esd neh tob jdt"), [esterGr, "1mac", "2mac", "job", "sal", "pro", "ecl", "can", "sab", "sir", "isa", "jer", "lam", barucCarta, "eze", danielLat], DOCE, NT27),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Antiguo Testamento", "Old Testament", 46), g("Nuevo Testamento", "New Testament", 27)] }],
      esperado: 73
    },
    {
      id: "ortGriego", tipo: "AT",
      nombre: ["Ortodoxo griego", "Greek Orthodox"],
      desc: ["Septuaginta como la usa hoy la Iglesia de Grecia: 1 Esdras, 3 Macabeos, el Salmo 151 y las Odas (con la Oración de Manasés); 4 Macabeos en apéndice.",
             "The Septuagint as the Church of Greece uses it today: 1 Esdras, 3 Maccabees, Psalm 151 and the Odes (with the Prayer of Manasseh); 4 Maccabees in an appendix."],
      grupos: [["Iglesia ortodoxa de Grecia", "Church of Greece"], ["Iglesias ortodoxas de tradición griega", "Orthodox churches of the Greek tradition"]],
      cajas: TORA.concat(["jos", "jue", "rut"], reinos, paralip, esdrasGr, ["tob", "jdt", esterGr, "1mac", "2mac", "3mac", c("Salmos (con el 151)", "Psalms (with 151)", "sal", "s151"), c("Odas", "Odes", "odas", "man"), "job", "pro", "ecl", "can", "sab", "sir"], DOCE, ["isa", "jer", "bar", "lam", "cjer", "eze", danielGr, "4mac"]),
      agrup: [{ nivel: ["Sección", "Section"], grupos: [g("Históricos", "Historical", 22), g("Poéticos", "Poetic", 8), g("Proféticos", "Prophetic", 19), g("Apéndice", "Appendix", 1)] }]
    },
    {
      id: "ortEslavo", tipo: "AT",
      nombre: ["Ortodoxo eslavo", "Slavonic Orthodox"],
      desc: ["Como la Biblia sinodal rusa: 2 Esdras es el 1 Esdras griego y 3 Esdras es el 4 Esdras latino; la Oración de Manasés va al final de 2 Crónicas; Macabeos y 3 Esdras al final.",
             "As in the Russian Synodal Bible: 2 Esdras is the Greek 1 Esdras and 3 Esdras is the Latin 4 Esdras; the Prayer of Manasseh closes 2 Chronicles; Maccabees and 3 Esdras at the end."],
      grupos: [["Iglesia ortodoxa rusa", "Russian Orthodox Church"], ["Biblia sinodal", "Synodal Bible"], ["Iglesias ortodoxas eslavas", "Slavic Orthodox churches"]],
      cajas: TORA.concat(["jos", "jue", "rut"], reinos, [paralip[0], c("2 Paralipómenos", "2 Paralipomenon", "2cr", "man"), c("1 Esdras", "1 Esdras", "esd"), "neh", c("2 Esdras", "2 Esdras", "1esd"), "tob", "jdt", esterGr, "job", c("Salmos (con el 151)", "Psalms (with 151)", "sal", "s151"), "pro", "ecl", "can", "sab", "sir", "isa", "jer", "lam", "cjer", "bar", "eze", danielLat, "os", "joel", "am", "abd", "jon", "miq", "nah", "hab", "sof", "hag", "zac", "mal", "1mac", "2mac", "3mac", c("3 Esdras", "3 Esdras", "5esd", "4esd", "6esd")]),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Antiguo Testamento", "Old Testament", 50)] }]
    },
    // ---------------------------------------------------------------
    {
      id: "lutero", tipo: "ambos",
      nombre: ["De Lutero", "Luther's"],
      desc: ["1534. Los apócrifos en un bloque entre los testamentos. En el NT, Hebreos, Santiago, Judas y Apocalipsis al final.",
             "1534. The apocrypha in a block between the testaments. In the NT, Hebrews, James, Jude and Revelation at the end."],
      grupos: [["Biblia de Lutero", "Luther Bible"], ["Iglesias luteranas de habla alemana", "German-speaking Lutheran churches"]],
      cajas: AT39.slice(0, 22).concat(ids("isa jer lam eze dan"), DOCE, ["jdt", "sab", "tob", "sir", barucCarta, "1mac", "2mac", c("Fragmentos de Ester", "Pieces of Esther", "estg"), c("Fragmentos de Daniel", "Pieces of Daniel", "sus", "bel", "aza"), "man"], EVANG, ["hch"], PABLO, ids("1pe 2pe 1jn 2jn 3jn heb stg jud ap")),
      agrup: [{ nivel: ["Sección", "Section"], grupos: [g("Antiguo Testamento", "Old Testament", 39), g("Apócrifos", "Apocrypha", 10), g("Nuevo Testamento", "New Testament", 27)] }]
    },
    {
      id: "kjv1611", tipo: "ambos",
      nombre: ["King James de 1611", "King James 1611"],
      desc: ["Los apócrifos en un bloque entre los testamentos, empezando por 1 y 2 Esdras.", "The apocrypha in a block between the testaments, starting with 1 and 2 Esdras."],
      grupos: [["King James Version de 1611", "1611 King James Version"], ["Biblias inglesas con apócrifos (Bishops', Geneva)", "English Bibles with apocrypha (Bishops', Geneva)"]],
      cajas: AT39.concat([c("1 Esdras", "1 Esdras", "1esd"), c("2 Esdras", "2 Esdras", "5esd", "4esd", "6esd"), "tob", "jdt", c("Resto de Ester", "Rest of Esther", "estg"), "sab", "sir", barucCarta, c("Cántico de los tres jóvenes", "Song of the Three Children", "aza"), "sus", "bel", "man", "1mac", "2mac"], NT27),
      agrup: [{ nivel: ["Sección", "Section"], grupos: [g("Antiguo Testamento", "Old Testament", 39), g("Apócrifos", "Apocrypha", 14), g("Nuevo Testamento", "New Testament", 27)] }],
      esperado: 80
    },
    {
      id: "oso", tipo: "ambos", reconstruido: true,
      nombre: ["Biblia del Oso (1569)", "Bear Bible (1569)"],
      desc: ["Casiodoro de Reina. Los apócrifos intercalados como en la Vulgata, incluidos la Oración de Manasés y 3 y 4 Esdras.",
             "Casiodoro de Reina. The apocrypha interspersed as in the Vulgate, including the Prayer of Manasseh and 3 and 4 Esdras."],
      grupos: [["Biblia del Oso, Casiodoro de Reina", "Bear Bible, Casiodoro de Reina"]],
      cajas: AT39.slice(0, 14).concat(["man", "esd", "neh", c("3 Esdras", "3 Esdras", "1esd"), c("4 Esdras", "4 Esdras", "5esd", "4esd", "6esd"), "tob", "jdt", esterGr, "job", "sal", "pro", "ecl", "can", "sab", "sir", "isa", "jer", "lam", barucCarta, "eze", danielLat], DOCE, ["1mac", "2mac"], NT27),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Antiguo Testamento", "Old Testament", 49), g("Nuevo Testamento", "New Testament", 27)] }],
      nota: ["Orden reconstruido a partir de la Vulgata y de descripciones de la edición; falta cotejarlo con un facsímil.", "Order reconstructed from the Vulgate and descriptions of the edition; it still needs to be checked against a facsimile."]
    },
    // ---------------------------------------------------------------
    {
      id: "peshitta", tipo: "NT",
      nombre: ["Siríaco de 22 libros", "22-book Syriac"],
      desc: ["La Peshitta: sin 2 Pedro, 2 y 3 Juan, Judas ni Apocalipsis. Las tres cartas generales van antes de Pablo.", "The Peshitta: without 2 Peter, 2 and 3 John, Jude or Revelation. The three general letters come before Paul."],
      grupos: [["Peshitta", "Peshitta"], ["Iglesia asiria del Oriente", "Assyrian Church of the East"]],
      cajas: EVANG.concat(["hch", "stg", "1pe", "1jn"], PABLO, ["heb"]),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Nuevo Testamento", "New Testament", 22)] }],
      esperado: 22
    },
    {
      id: "armenio", tipo: "NT",
      nombre: ["Armenio con 3 Corintios", "Armenian with 3 Corinthians"],
      desc: ["Durante siglos la Biblia armenia incluyó 3 Corintios después de 2 Corintios.", "For centuries the Armenian Bible included 3 Corinthians after 2 Corinthians."],
      grupos: [["Iglesia apostólica armenia (histórica)", "Armenian Apostolic Church (historically)"]],
      cajas: EVANG.concat(["hch"], GENER, ["rom", "1co", "2co", "3cor"], ids("gal ef fil col 1ts 2ts heb 1ti 2ti tit flm ap")),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Nuevo Testamento", "New Testament", 28)] }]
    },
    {
      id: "etiopeNT", tipo: "NT",
      nombre: ["Etíope de 35 libros", "35-book Ethiopian"],
      desc: ["Canon amplio de la Iglesia ortodoxa etíope: los 27 más Sinodos, el Libro de la Alianza, Clemente y la Didascalia.", "Broader canon of the Ethiopian Orthodox Church: the 27 plus the Sinodos, the Book of the Covenant, Clement and the Didascalia."],
      grupos: [["Iglesia ortodoxa etíope Tewahedo", "Ethiopian Orthodox Tewahedo Church"]],
      cajas: NT27.concat([c("Sinodos (4 libros)", "Sinodos (4 books)", "sinod"), c("Libro de la Alianza (2 libros)", "Book of the Covenant (2 books)", "kidan"), "qalem", "didas"]),
      agrup: [{ nivel: ["Sección", "Section"], grupos: [g("Nuevo Testamento", "New Testament", 27), g("Libros de orden eclesiástico", "Church order books", 4)] }],
      nota: ["Sinodos cuenta como 4 libros y la Alianza como 2, para dar 35; aquí van como una caja cada uno.", "The Sinodos counts as 4 books and the Covenant as 2, to make 35; here each is one box."]
    },
    {
      id: "etiopeAT", tipo: "AT", reconstruido: true,
      nombre: ["Etíope (Antiguo Testamento)", "Ethiopian (Old Testament)"],
      desc: ["Iglesia ortodoxa etíope: con 1 Enoc, Jubileos, Meqabyan, 4 Baruc y Josipón. El orden varía entre manuscritos.", "Ethiopian Orthodox Church: with 1 Enoch, Jubilees, Meqabyan, 4 Baruch and Josippon. The order varies between manuscripts."],
      grupos: [["Iglesia ortodoxa etíope Tewahedo", "Ethiopian Orthodox Tewahedo Church"], ["Iglesia ortodoxa eritrea", "Eritrean Orthodox Church"]],
      cajas: ["1hen", "jub"].concat(TORA, ["jos", "jue", "rut"], reinos, paralip, [c("1 Esdras (Esdras y Nehemías)", "1 Ezra (Ezra and Nehemiah)", "esd", "neh"), c("2 Esdras", "2 Ezra", "1esd"), c("Esdras Sutuel", "Ezra Sutuel", "5esd", "4esd", "6esd"), "tob", "jdt", esterGr, "1meq", "2meq", "3meq", "josip", "job", c("Salmos (con el 151)", "Psalms (with 151)", "sal", "s151"), "pro", "ecl", "can", "sab", "sir", "isa", "jer", "lam", barucCarta, "4bar", "eze", danielLat], DOCE, ["man"]),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Antiguo Testamento", "Old Testament", 53)] }],
      nota: ["No hay un orden fijo; esta secuencia sigue listas publicadas por la Iglesia y debe tomarse como aproximada.", "There is no fixed order; this sequence follows lists published by the Church and should be taken as approximate."]
    },
    {
      id: "laodicea", tipo: "NT",
      nombre: ["Latino con Laodicenses", "Latin with Laodiceans"],
      desc: ["Muchos manuscritos de la Vulgata y la Biblia de Wycliffe incluyen la Carta a los Laodicenses después de Colosenses.", "Many Vulgate manuscripts and the Wycliffe Bible include the Epistle to the Laodiceans after Colossians."],
      grupos: [["Manuscritos medievales de la Vulgata", "Medieval Vulgate manuscripts"], ["Biblia de Wycliffe", "Wycliffe Bible"]],
      cajas: EVANG.concat(["hch"], ids("rom 1co 2co gal ef fil col laod 1ts 2ts 1ti 2ti tit flm heb"), GENER, ["ap"]),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Nuevo Testamento", "New Testament", 28)] }]
    },
    {
      id: "muratori", tipo: "NT", reconstruido: true,
      nombre: ["Fragmento Muratoriano", "Muratorian Fragment"],
      desc: ["Hacia el 170–200 (fecha discutida). Lista de Roma; las cartas de Pablo en un orden propio; admite la Sabiduría y el Apocalipsis de Pedro. El principio se perdió.",
             "Around 170–200 (date disputed). A list from Rome; Paul's letters in their own order; it accepts Wisdom and the Apocalypse of Peter. The beginning is lost."],
      grupos: [["Fragmento Muratoriano", "Muratorian Fragment"]],
      cajas: ["mt", "mc", "lc", "jn", "hch", "1co", "2co", "ef", "fil", "col", "gal", "1ts", "2ts", "rom", "flm", "tit", "1ti", "2ti", "jud", c("Juan (dos cartas)", "John (two letters)", "1jn", "2jn"), "sab", "ap", "appe"],
      agrup: [{ nivel: ["Sección", "Section"], grupos: [g("Recibidos", "Received", 23)] }],
      nota: ["Mateo y Marcos se deducen: el texto conservado empieza al final de la mención de Marcos.", "Matthew and Mark are inferred: the surviving text begins at the end of Mark's mention."]
    },
    {
      id: "claromontano", tipo: "NT",
      nombre: ["Lista del Códice Claromontano", "Codex Claromontanus list"],
      desc: ["Siglo VI (lista quizá del III–IV). Evangelios en orden Mateo, Juan, Marcos, Lucas; incluye Bernabé, Hermas, Hechos de Pablo y el Apocalipsis de Pedro; faltan Filipenses, Tesalonicenses y Hebreos.",
             "6th century (list perhaps from the 3rd–4th). Gospels in the order Matthew, John, Mark, Luke; includes Barnabas, Hermas, Acts of Paul and the Apocalypse of Peter; Philippians, Thessalonians and Hebrews are missing."],
      grupos: [["Códice Claromontano (D)", "Codex Claromontanus (D)"]],
      cajas: ["mt", "jn", "mc", "lc", "rom", "1co", "2co", "gal", "ef", "1ti", "2ti", "tit", "col", "flm", "1pe", "2pe", "stg", "1jn", "2jn", "3jn", "jud", "bern", "ap", "hch", "hermas", "hchpab", "appe"],
      agrup: [{ nivel: ["Sección", "Section"], grupos: [g("Lista", "List", 27)] }]
    },
    {
      id: "atanasio", tipo: "NT",
      nombre: ["Carta de Atanasio (367)", "Athanasius's letter (367)"],
      desc: ["Carta festal 39: primera lista con exactamente los 27 libros del NT, con las cartas generales antes de Pablo.", "Festal Letter 39: the first list with exactly the 27 NT books, with the general letters before Paul."],
      grupos: [["Atanasio de Alejandría", "Athanasius of Alexandria"]],
      cajas: NT_CODICE.slice(),
      agrup: [{ nivel: ["Testamento", "Testament"], grupos: [g("Nuevo Testamento", "New Testament", 27)] }],
      esperado: 27
    }
  ];

  global.LIBROS_BIBLIA_ORDENES = ORDENES;
})(window);
