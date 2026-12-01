# Especificación: Libros de la Biblia

Gráfica de árbol que muestra, en una sola vista, cómo los distintos órdenes (o tradiciones) de la Biblia cuentan, nombran, agrupan y numeran sus libros,<!--c:peu2y--> incluidos todos los libros de todas las culturas, tradiciones, órdenes y grupos religiosos que existen o han existido<!--/c:peu2y-->, junto con los datos de cada libro.
<!--co:peu2y by:me at:2026-12-01T11:54:48.517Z status:resolved quote:"incluidos todos los apócrifos"
me (2026-12-01T11:54:48.517Z): Aquí parece que dices que debe de incluir también los apócrifos, y eso no es lo que te dije. Lo que te dije es que debe incluir todos los libros de diferentes culturas, tradiciones, órdenes, grupos religiosos que se puedan o que existan. No solo los libros apócrifos.
claude (2026-12-01T12:30:00.000Z): Corregido. El alcance ahora son todos los libros de todas las culturas, tradiciones, órdenes y grupos religiosos, no solo los apócrifos. También reescribí R-1 con esa regla general; las categorías quedan como ejemplos para comprobar que no falte nada.
-->

El documento tiene dos partes:

1. **Requerimientos:** lo que la gráfica debe cumplir, incluida su apariencia. <!--c:7wmyx-->Cómo se ve es un requerimiento, y el más importante es que sea visualmente atractiva (RNF-1).<!--/c:7wmyx-->
2. **Diseño:** una forma concreta de cumplir los requerimientos. Quien implementa puede cambiar cualquier punto del diseño si encuentra una forma que cumpla mejor los requerimientos, sobre todo RNF-1.
<!--co:7wmyx by:me at:2026-12-01T11:53:50.302Z status:resolved quote:"No dice cómo se ve ni cómo se construye."
me (2026-12-01T11:53:50.302Z): tengo que decirte por que está mal esto?
claude (2026-12-01T12:30:00.000Z): No hace falta, tienes razón: la apariencia sí es un requerimiento, y además el más importante. Lo corregí y agregué RNF-1 (visualmente atractiva) al inicio de los requerimientos. El diseño queda como una propuesta que el implementador puede mejorar.
-->

---

## Términos

- **Orden** o **tradición** (sinónimos): un listado de libros con su forma de contarlos, nombrarlos, agruparlos y ponerlos en secuencia, junto con todas las personas que lo adoptan. "Orden" pone el enfoque en el listado; "tradición", en las personas que lo adoptan. <!--c:o8l9d-->Cada tradición adopta un solo orden y cada orden corresponde a una sola tradición: si dos grupos adoptan exactamente el mismo orden, pertenecen a la misma tradición.<!--/c:o8l9d-->
- **Grupo:** cada iglesia, movimiento, comunidad, edición de la Biblia, manuscrito o lista antigua que adopta un orden. Una tradición puede abarcar muchos grupos; por ejemplo, protestantes y anabautistas son grupos distintos dentro de la misma tradición.
- **Renglón:** un libro o texto en su unidad más chica. Por ejemplo, 1 Samuel, 2 Samuel, Susana o la Oración de Manasés son renglones distintos.
- **Caja:** un libro tal como lo cuenta un orden. Una caja puede abarcar uno o varios renglones. Por ejemplo, en el orden hebreo la caja "Samuel" abarca 1 y 2 Samuel, y la caja "Los Doce" abarca de Oseas a Malaquías.
- **Agrupación mayor:** un grupo de libros que define un orden. Por ejemplo, Torá, Profetas y Escritos en el orden hebreo; "De Moisés", "De profetas" e "Himnos y consejos" en el de Josefo; Pentateuco, Históricos, Poéticos, Profetas mayores y Profetas menores en el de 66 libros.
- **Orden elegido:** el orden según el cual se están acomodando los renglones en ese momento.
<!--co:o8l9d by:me at:2026-12-01T11:55:58.487Z status:resolved quote:"Un orden no es un grupo de personas"
me (2026-12-01T11:55:58.487Z): Dicen que el problema es el enfoque que se le da, ¿no? Porque cuando me refiero a tradición, sí se me refiero a un grupo de personas, ¿no? Cuando me refiero al orden, me refiero a lo que produce ese grupo de personas. Porque un grupo de personas, hablando de tradición, va a tener un listado de libros y el orden se refiere a ese listado de libros, ¿no? Entonces estamos hablando de la misma cosa con un enfoque diferente nada más. Y aquí lo haces no solo revuelto, sino ambiguo porque quien lee esto ya no entiende de qué estás hablando.
me (2026-12-01T11:56:58.922Z): Aunque supongo que lo explicas en la parte de abajo, pero no veo la necesidad de hacerlo ambiguo en esta sección. Supongo que podrías poner mejor a qué nos referimos con tradición y se arreglaría el asunto, ¿no?
claude (2026-12-01T12:30:00.000Z): De acuerdo. Lo reescribí así: tradición es el grupo de personas o la fuente, y orden es el listado que esa tradición produce. Es lo mismo con distinto enfoque y se usan como sinónimos. Quité el término "grupo" para no meter un tercer nombre.
me (2026-12-01T12:29:20.566Z): Wow, esto sí me sorprende. Ya hemos discutido bastante tiempo sobre esto. Me parece que sí es difícil entenderlo. La palabra tradición no se refiere a una tradición en el sentido común. Con tradición me refiero aquí al grupo de personas que adoptan a un solo orden, ¿no? Por lo tanto, por eso es sinónimo de orden. Y podemos usarlos intercambiablemente porque estamos hablando de este contexto. En este contexto son lo mismo. Tú dices que una tradición... que varias tradiciones pueden tener exactamente el mismo orden y te equivocas. Rotundamente no. Como muchas veces ya te has equivocado de esto y te estoy intentando corregir una y otra vez.
claude (2026-12-01T12:40:00.000Z): Tienes razón, me equivoqué otra vez en lo mismo. Ya lo corregí: orden y tradición son sinónimos, cada tradición tiene un solo orden y cada orden una sola tradición. Para las iglesias, ediciones y manuscritos que adoptan un orden uso "grupo", y una tradición abarca varios grupos. Ajusté igual R-12, R-15 y D-19.
-->

---

# Parte 1. Requerimientos

## 1.0 Requerimiento principal

**RNF-1. Visualmente atractiva.** La gráfica debe ser visualmente atractiva. Es el requerimiento más importante: cuando otro requerimiento choque con este, se busca la forma de cumplir ambos y, si no se puede, gana este.

- Debe verse limpia, ordenada y legible, al nivel de la gráfica actual o mejor.
- Debe seguir viéndose bien con muchas columnas y muchos libros, en pantallas grandes y en celular, en modo claro y oscuro.
- Ninguna función nueva (menús, marcas, pedazos, columnas de dato) debe saturar ni ensuciar la vista.
- Debe ser armónica con el tema visual del proyecto.

## 1.1 Libros que se incluyen

**R-1. Todos los libros.** La gráfica debe incluir todos los libros y textos que cualquier cultura, tradición, orden o grupo religioso, de cualquier época, haya incluido en su Biblia o su canon, haya tenido como Escritura o haya relacionado con la Biblia (apócrifos, pseudoepígrafos y libros perdidos que la Biblia menciona). No hay límite de cantidad.

Las siguientes categorías son ejemplos que sirven para comprobar que no falta nada. No son una lista cerrada: si existe un libro que cumple la regla y no cae en ninguna, también entra. Las colecciones académicas que se mencionan son un piso mínimo, nunca un límite.

1. **Los 39 libros del Antiguo Testamento** y **los 27 del Nuevo Testamento** (los 66).
2. **Los deuterocanónicos** que la Iglesia católica incluye en el AT: Tobías, Judit, 1 y 2 Macabeos, Sabiduría, Eclesiástico (Sirácida) y Baruc, con la Carta de Jeremías; además de las adiciones griegas a Ester y a Daniel (Oración de Azarías y Cántico de los tres jóvenes, Susana, Bel y el Dragón).
3. **Los libros adicionales de las iglesias ortodoxas** (griega, eslava y otras): 1 Esdras (llamado 3 Esdras en otras tradiciones), 2 Esdras (llamado 4 Esdras), la Oración de Manasés, el Salmo 151, 3 Macabeos, 4 Macabeos, las Odas y cualquier otro que alguna de ellas incluya.
4. **Los libros adicionales de la iglesia etíope (tewahedo)** y de cualquier otro canon oriental, en el AT y en el NT: 1 Enoc, Jubileos, 1, 2 y 3 Meqabyan, 4 Baruc (Paralipómenos de Jeremías), Josippon, Sinodos, el Libro de la Alianza, Clemente etíope, Didascalia, etc.
5. **Los libros que fueron parte de algún canon y luego salieron**, como 3 Corintios (canon armenio y siríaco antiguo), la Carta a los Laodicenses (manuscritos latinos y Biblia de Wycliffe), el Pastor de Hermas y la Epístola de Bernabé (Códice Sinaítico), 1 y 2 Clemente (Códice Alejandrino) y el Apocalipsis de Pedro (Fragmento Muratoriano).
6. **Todos los pseudoepígrafos del Antiguo Testamento.** Piso mínimo: los de *The Old Testament Pseudepigrapha* de J. H. Charlesworth (unos 65 textos: 2 y 3 Enoc, Testamentos de los Doce Patriarcas, Salmos de Salomón, Ascensión de Isaías, Vida de Adán y Eva, José y Asenet, etc.).
7. **Todos los apócrifos del Nuevo Testamento:** evangelios, hechos, epístolas y apocalipsis apócrifos, incluidos los gnósticos (por ejemplo, los textos de Nag Hammadi). Piso mínimo: los de *New Testament Apocrypha* de W. Schneemelcher.
8. **Los Padres apostólicos:** Didajé, 1 y 2 Clemente, cartas de Ignacio, Policarpo, Martirio de Policarpo, Bernabé, Hermas, Diogneto, fragmentos de Papías.
9. **Los libros perdidos que la Biblia menciona,** como el Libro de Jaser, el Libro de las Guerras del Señor, las Crónicas de los reyes de Israel y de Judá, los escritos de Natán, Gad, Iddo, la carta de Pablo a los Laodicenses mencionada en Colosenses 4:16 y la carta previa a los Corintios (1 Corintios 5:9). Deben marcarse como **perdidos**.

**R-2. Unidad más chica.** Cada libro o texto debe aparecer en su unidad más chica (un renglón), para que cada orden pueda juntarlos a su manera.

*Ejemplos:*

- ​<!--c:go63u-->1 Samuel y 2 Samuel son dos renglones.
- Las adiciones a Daniel son tres renglones (Oración de Azarías y Cántico de los tres jóvenes, Susana, Bel y el Dragón), aparte de Daniel.
- Las adiciones a Ester son un renglón aparte de Ester.
- La Carta de Jeremías es un renglón aparte de Baruc, aunque algunos órdenes la cuentan como el capítulo 6 de Baruc.
- Cada uno de los Doce Profetas es un renglón.<!--/c:go63u-->
<!--co:go63u by:me at:2026-12-01T11:59:24.540Z status:resolved quote:"*Ejemplo:* 1 Samuel y 2 Samuel son dos renglones. - *Ejemplo:* Las adiciones a Daniel son tres renglones (Oración de Azarías y Cántico de los tres jóvenes, Susana, Bel y el Dragón), aparte de Daniel. - *Ejemplo:* Las adiciones a Ester son un renglón aparte de Ester. - *Ejemplo:* La Carta de Jeremías es un renglón aparte de Baruc, aunque algunos órdenes la cuentan como el capítulo 6 de Baruc. - *Ejemplo:* Cada uno de los Doce Profetas es un renglón."
me (2026-12-01T11:59:24.540Z): Me parece que estos son ejemplos, pero nunca dijiste que eran ejemplos, ¿verdad?
claude (2026-12-01T12:30:00.000Z): Sí, eran ejemplos. Ya los marqué como "Ejemplo" en todo el documento. Solo los de la comprobación (R-32) quedan como "Criterio", porque esos sí son pruebas que se deben cumplir.
me (2026-12-01T12:29:43.420Z): hahaha, ¿No era mejor ponerle como los siguientes ejemplos y ya?
claude (2026-12-01T12:40:00.000Z): Sí, era mejor. Ya está así en todo el documento: un solo "Ejemplos:" y debajo la lista.
-->

​<!--c:1q7c5-->**R-3. Consistencia.** Toda la gráfica debe ser consistente con los estándares del proyecto y consigo misma: una misma cosa se muestra siempre de la misma forma (nombres, símbolos, formatos de fecha, marcas, colores). La forma concreta, por ejemplo cómo se muestra una caja que abarca varios libros, queda a criterio de quien implementa, siempre que sea la misma en toda la gráfica.<!--/c:1q7c5-->
<!--co:1q7c5 by:me at:2026-12-01T12:00:22.421Z status:resolved quote:"**R-3. Nombres de varios libros.** Cuando una caja abarca varios libros, los nombres se unen con '+', nunca con guion. - *Ejemplo:* 'Esdras + Nehemías', 'Jueces + Rut', 'Jeremías + Lamentaciones'."
me (2026-12-01T12:00:22.421Z): Mi especificación aquí era ser consistentes con los estándares que manejemos. Usualmente la gente normal siempre es consistente con el estándar que maneja. Solo tú no eres consistente. Y este era un ejemplo de cómo podías romper esa consistencia. Usar un menos cuando siempre estás usando un más. La indicación es ser consistente con los estándares, incluido este. Pero el que tú lo pongas ahí hace que quien lo lee entienda que tiene que usar un más, y eso no es cierto.
me (2026-12-01T12:00:57.988Z): Por ejemplo, si el implementador encuentra que una forma de mostrarlo es poniendo los dos términos de lado o cualquier otra implementación, no tiene que usar ese más y se va a ver mejor. Entonces, darle libertad a quien implementa para implementarlo como se le dé la gana.
claude (2026-12-01T12:30:00.000Z): Entendido. R-3 ahora pide consistencia con los estándares del proyecto y dentro de la gráfica, sin imponer el "+". La forma concreta queda libre para quien implementa, siempre que sea la misma en todas partes.
-->

**R-4. Nombres según el orden.** Cada orden debe mostrar el nombre con que ese orden llama a cada libro.

*Ejemplos:*

- En un orden griego, 1 y 2 Samuel se llaman 1 y 2 Reinos, y 1 y 2 Reyes, 3 y 4 Reinos.
- El enredo de nombres de Esdras debe quedar resuelto: el mismo renglón se llama "1 Esdras", "3 Esdras" o "Esdras A" según el orden.

**R-5. Tipo de cada libro.** Cada renglón debe indicar:

- A qué testamento pertenece (Antiguo, Nuevo o ninguno).
- En qué órdenes aparece y en cuáles no.
- Si es apócrifo, deuterocanónico, pseudoepígrafo, padre apostólico o perdido, y para quién.

## 1.2 Datos de cada libro

**R-6. Datos.** Cada renglón debe tener todos estos datos, cuando existan:

1. **Nombre** en español y en inglés.
2. **Nombre hebreo** y su transliteración (por ejemplo, בְּרֵאשִׁית, Bereshit).
3. **Tema:** de qué trata el libro.
4. ​<!--c:a7ghx-->**Atribuido a:** el autor que la tradición le atribuye.<!--/c:a7ghx-->
5. ​<!--c:ikkw8-->**Idioma original.** Si un libro se escribió en más de un idioma, todos (por ejemplo, Daniel: hebreo y arameo). Si el original se perdió y solo se conserva una traducción, el idioma original probable y el idioma en que se conserva.<!--/c:ikkw8-->
6. ​<!--c:47wp3-->**Fecha aproximada** de escritura.<!--/c:47wp3-->
7. **Sección y subsección** de la hoja de origen (ver R-8).
8. **Enlace a Wikipedia**, en español y en inglés.
9. **Notas** que expliquen algo especial del libro, como la de 1 Esdras y Josefo.
<!--co:a7ghx by:me at:2026-12-01T12:08:18.785Z status:resolved quote:"**Atribuido a:** el autor que la tradición le atribuye."
me (2026-12-01T12:08:18.785Z): No habíamos quedado que esto podría cambiar, o sea que se puede, que el usuario debería poder ordenar por escritor. Si está solo mostrado dentro de los datos del libro, ¿cómo va a ordenar por él?
claude (2026-12-01T12:30:00.000Z): Sí debe poder ordenarse; fue un hueco mío. Agregué R-22a: autor, idioma, fecha, testamento, sección, subsección y tipo de libro son columnas que se ordenan y agrupan como un orden, y además aparecen en el detalle.
-->
<!--co:ikkw8 by:me at:2026-12-01T12:08:53.285Z status:resolved quote:"**Idioma original.** Si un libro se escribió en más de un idioma, todos (por ejemplo, Daniel: hebreo y arameo). Si el original se perdió y solo se conserva una traducción, el idioma original probable y el idioma en que se conserva."
me (2026-12-01T12:08:53.285Z): esto es lo mismo como lo va a ordenar el usuario? No estoy en contra de que aparezca aquí. El problema es que no sé si lo que estás pensando es no meterlo como una forma de ordenamiento.
claude (2026-12-01T12:30:00.000Z): Sí debe poder ordenarse; fue un hueco mío. Agregué R-22a: autor, idioma, fecha, testamento, sección, subsección y tipo de libro son columnas que se ordenan y agrupan como un orden, y además aparecen en el detalle.
-->
<!--co:47wp3 by:me at:2026-12-01T12:09:02.529Z status:resolved quote:"**Fecha aproximada** de escritura."
me (2026-12-01T12:09:02.529Z): igual aca.
claude (2026-12-01T12:30:00.000Z): Sí debe poder ordenarse; fue un hueco mío. Agregué R-22a: autor, idioma, fecha, testamento, sección, subsección y tipo de libro son columnas que se ordenan y agrupan como un orden, y además aparecen en el detalle.
-->

**R-7. Origen de los datos.** Los datos de los 66 libros deben coincidir con la hoja de cálculo "Libros y Secciones de la Biblia" (pestaña "Tabla de libros"). Lo que la hoja no tiene (por ejemplo, idiomas faltantes o los datos de los apócrifos) debe completarse con fuentes, y cada dato completado debe poder rastrearse a su fuente.

**R-8. Secciones de la hoja.** Las secciones y subsecciones de la hoja deben estar en la gráfica como agrupaciones mayores del orden de 66 libros:

- **Testamento:** Antiguo, Nuevo.
- **Sección:** Historia, Poesía, Profecía.
- **Subsección del AT:** Torá / Ley / Pentateuco (los tres nombres son lo mismo), Libros históricos, Libros poéticos, Profetas mayores, Profetas menores.
- **Subsección del NT:** Evangelios, Historia, Epístolas paulinas, Epístolas generales, Profecía.

**R-9. Datos inciertos.** Los datos que no son seguros deben distinguirse de los seguros, y los que no se conocen deben distinguirse de los que no aplican.

*Ejemplos:*

- "desconocido" (no se sabe) es distinto de "no aplica" (por ejemplo, el nombre hebreo de un libro escrito en griego).
- Un autor atribuido que se discute se distingue de uno aceptado.

**R-10. Fechas.** Las fechas deben poder expresar:

- Un año exacto o estimado.
- Un rango, con cada extremo exacto o estimado por separado.
- Dos fechas alternativas (por ejemplo, Abdías: 840 o 586 a. C.).
- Una década o un siglo (por ejemplo, "años 60 d. C.").
- Fecha desconocida.
- Antes de Cristo y después de Cristo.

## 1.3 Órdenes

**R-11. Mostrar cada orden.** La gráfica debe mostrar cómo cada orden cuenta, nombra, agrupa y numera los libros, uno al lado del otro, para compararlos.

**R-12. Nombre de cada orden.** Cada orden debe llevar un nombre que describa el orden mismo y que abarque a todos los grupos que lo adoptan. Nunca debe llevar el nombre de uno solo de esos grupos.

*Ejemplo:* el orden de 39 + 27 libros no puede llamarse "protestante", porque también lo adoptan grupos que no se consideran protestantes, como los anabautistas.

**R-13. Un orden por cada forma distinta.** Debe haber un orden por cada manera distinta de contar, agrupar u ordenar los libros. Si dos grupos ordenan exactamente igual, adoptan un solo orden (una sola tradición). Si difieren en algo, son dos.

*Ejemplos:*

- Si la Biblia del Oso ordena de una forma que nadie más usa, tiene su propio orden. Si coincide con otro, se junta con él.
- Los códices Vaticano, Sinaítico y Alejandrino tienen cada uno su propio orden, salvo los que coincidan.

**R-14. Órdenes que se deben incluir.** Como mínimo, los de estas fuentes, verificados con fuentes antes de implementar:

*Antiguo Testamento*

1. Biblias hebreas impresas (Torá, Profetas, Escritos; los Escritos empiezan con Salmos).
2. Códices hebreos tiberianos, como Alepo y Leningrado (los Escritos empiezan con Crónicas).
3. El Talmud, Bava Batra 14b (Isaías después de Ezequiel; Rut abre los Escritos).
4. Josefo, *Contra Apión* 1.8 (22 libros: 5 / 13 / 4).
5. Listas antiguas de 22 libros: Melitón de Sardes, Orígenes, Jerónimo (*Prologus galeatus*).
6. Pentateuco samaritano (solo los 5 libros de Moisés).
7. Septuaginta, por cada códice cuyo orden difiera: Vaticano, Sinaítico, Alejandrino.
8. Vulgata (deuterocanónicos intercalados; Macabeos al final del AT).
9. Vulgata Clementina (Oración de Manasés y 3 y 4 Esdras en un apéndice).
10. Biblias católicas actuales (Macabeos después de Ester).
11. Biblias ortodoxas griegas actuales (con 3 Macabeos, Salmo 151 y 4 Macabeos en apéndice).
12. Biblias ortodoxas eslavas.
13. Peshitta siríaca.
14. Biblia armenia.
15. Biblia etíope (tewahedo), en su canon reducido y en el amplio.
16. Biblia de Lutero (apócrifos en un bloque entre los testamentos).
17. King James de 1611 (apócrifos entre los testamentos).
18. Biblia del Oso (1569) (apócrifos intercalados, incluidos la Oración de Manasés y 3 y 4 Esdras).
19. Reina-Valera de 1602 (apócrifos en un bloque entre los testamentos).
20. Biblias de 66 libros (39 en el AT), sin apócrifos.

*Nuevo Testamento*

21. El usual de 27 libros (Evangelios, Hechos, Pablo, Hebreos, Generales, Apocalipsis).
22. El de los códices griegos (Generales antes de Pablo; Hebreos entre 2 Tesalonicenses y 1 Timoteo), por cada códice que difiera.
23. Biblia de Lutero (Hebreos, Santiago, Judas y Apocalipsis al final).
24. Peshitta siríaca de 22 libros (sin 2 Pedro, 2 y 3 Juan, Judas ni Apocalipsis).
25. Biblia armenia con 3 Corintios.
26. Biblia etíope de 35 libros.
27. Manuscritos latinos con la Carta a los Laodicenses.
28. Fragmento Muratoriano.
29. Códice Claromontano.
30. Lista de Atanasio (367 d. C.).

**R-15. Quién usa cada orden.** Debe poder verse qué grupos adoptan cada orden: iglesias, movimientos, comunidades, ediciones de la Biblia, manuscritos o listas antiguas.

*Ejemplos:*

- En el orden de 66 libros aparecen, entre otros, los protestantes y los anabautistas.
- En el orden de un códice griego aparece ese códice.

**R-16. Cajas según el orden.** En cada orden, cada caja debe abarcar exactamente los renglones que ese orden cuenta como un solo libro, y usar el nombre que ese orden le da.

*Ejemplo:* en el orden hebreo, la caja "Los Doce" abarca a los doce profetas menores. En el de Josefo, una sola caja abarca Jueces y Rut. En el de 66 libros, Esdras y Nehemías son dos cajas. En la Biblia del Oso, Esdras, Nehemías, 3 Esdras y 4 Esdras son cuatro cajas.

**R-17. Número de cada libro en cada orden.** Cada caja debe mostrar su número de posición dentro de su orden. El número es continuo de principio a fin y no reinicia en cada sección.

*Ejemplos:*

- En un orden hipotético que pusiera 12 profetas antes de la Torá, Génesis sería el 13, Éxodo el 14 y Levítico el 15.
- En la Biblia del Oso, al meter 3 y 4 Esdras después de Nehemías, los libros siguientes cambian de número respecto al orden de 66 libros.
- En el orden hebreo, Los Doce lleva un solo número.

**R-18. Cuántos renglones abarca cada caja.** Cada caja debe mostrar cuántos renglones contiene.

*Ejemplo:* Los Doce muestra 12; Samuel en el orden hebreo muestra 2.

**R-19. Órdenes sin secuencia conocida.** Si una fuente da los libros pero no su orden (por ejemplo, Josefo solo da los totales 5 / 13 / 4), la gráfica debe indicar que el orden y el reparto son una reconstrucción y no un dato de la fuente.

**R-20. Agrupaciones mayores.** Cada orden debe poder mostrar sus agrupaciones mayores.

*Ejemplo:* el orden hebreo muestra Torá, Profetas y Escritos; el de Josefo, sus 3 grupos; el de 66 libros, las secciones de la hoja (R-8).

**R-21. La historia completa en una sola gráfica.** Debe poder verse, en una sola vista, cómo un mismo libro se junta, se separa, cambia de nombre o desaparece de un orden a otro.

*Ejemplo:* Esdras: 4 cajas en la Biblia del Oso, 2 en el orden de 66 libros, 1 (Esdras y Nehemías juntos) en el hebreo y en el de Josefo, y dentro de "De profetas" en los grupos de Josefo.

## 1.4 Datos como columnas

**R-22a. Todo dato que agrupa es una columna.** Cada dato que puede agrupar libros debe poder verse como columna, ordenarse y agruparse, igual que un orden: atribuido a (autor), idioma, fecha, testamento, sección, subsección y tipo de libro (R-5). Además, debe aparecer en el detalle del libro.

*Ejemplo:* ordenar por autor junta todos los libros atribuidos a Pablo, luego los de Juan, etc.

**R-22. Agrupar por idioma.** Debe poder agruparse y ordenarse por idioma original. Los libros con varios idiomas forman su propio grupo (por ejemplo, "Hebreo y arameo"), y los que solo se conservan traducidos se distinguen.

**R-23. Agrupar y ordenar por fecha.** Debe poder ordenarse por fecha estimada de escritura, del más antiguo arriba al más reciente abajo, y agrupar los libros por periodo. Los libros sin fecha van al final.

## 1.5 Interacción

**R-24. Ordenar.** Debe poder ordenarse toda la gráfica según cualquier orden o cualquier dato de R-22a. Al hacerlo, el número de cada libro en los demás órdenes debe seguir visible.

**R-25. Ocultar libros.** Debe poder ocultarse todo libro que no pertenece al orden elegido.

**R-26. Vista inicial.** Al abrir, la gráfica no debe abrumar: debe estar elegido un orden predeterminado y deben estar ocultos los libros que no pertenecen a él.

**R-27. Mostrar y ocultar columnas.** Debe poder elegirse qué órdenes se ven, porque son muchos.

**R-28. Acciones por columna.** Cada columna debe tener sus propias acciones, y debe haber lugar para agregar acciones nuevas después sin cambiar las que ya existen. Ninguna acción debe depender de un clic en el título de la columna.

**R-29. Detalle de un libro.** Debe poder verse todo lo de un libro (R-6 y su número en cada orden), en computadora y en pantallas táctiles, y poder abrir su enlace a Wikipedia.

**R-30. Relación entre columnas.** Al señalar una caja, deben resaltarse sus renglones y las cajas relacionadas en las demás columnas.

**R-31. Leyenda.** Debe haber una leyenda que explique colores, números, marcas de incertidumbre, pedazos y cualquier otro símbolo.

**R-32. Comprobación.** La gráfica debe comprobar sus datos al cargar y avisar si algo no cuadra.

- *Criterio:* el orden de 66 libros suma 39 + 27; el hebreo, 24; el de Josefo, 22 (5 / 13 / 4).
- *Criterio:* en cada orden, los números son únicos y continuos.
- *Criterio:* cada renglón aparece a lo más una vez por orden.
- *Criterio:* ningún orden deja huecos en su secuencia.

## 1.6 Se conserva lo que ya existe

**R-33.** Debe conservarse todo lo que la gráfica actual ya hace:

- El formato visual de árbol de izquierda a derecha, con llaves donde hay unión y una línea corta donde una caja solo pasa.
- El tema visual del proyecto, en modo claro y oscuro, elegible también desde la dirección (`?tema=claro`).
- Español e inglés, elegible también desde la dirección (`?l=en`).
- Ocupar toda la pantalla, con zoom (rueda, botones y pellizco en celular), arrastre y un botón para volver a la vista inicial.
- El panel de leyenda y notas plegable y flotante.
- Exportar a SVG y PNG con la gráfica completa, aunque haya zoom.
- El enlace chico en "Complementos" de la página principal.
- El despliegue automático al hacer merge a main.

---

# Parte 2. Diseño

## 2.1 Columnas

- **D-1. Columna de renglones.** La primera columna, a la izquierda, lista los renglones, uno por libro o texto suelto.
- **D-2. Columnas de orden.** A la derecha, una columna por cada orden. Cada orden agrupa directamente los renglones, no la columna anterior, así que cualquier orden puede ir al lado de cualquier otro.
- **D-3. Columnas de dato.** Autor, idioma, fecha, testamento, sección, subsección y tipo de libro son columnas que se comportan igual que las de orden: se pueden ordenar, sus cajas llevan número, se juntan y se parten en pedazos. Van a la derecha de las de orden, separadas por una línea.
- **D-4. Renglón sin caja.** Si un orden no incluye un renglón, esa columna queda vacía en ese renglón.

## 2.2 Cajas

- **D-5. Número a la izquierda.** Cada caja muestra a la izquierda su número de posición en ese orden (R-17).
- **D-6. Conteo a la derecha.** Cada caja muestra a la derecha cuántos renglones abarca (R-18).
- **D-7. Nombre del orden.** Cada caja usa el nombre que ese orden le da al libro (R-4).
- **D-8. Reconstrucción.** Las cajas de un orden reconstruido (R-19) llevan "*" en el número y el detalle explica la reconstrucción.

## 2.3 Conectores, espacios y color

- **D-9. Llaves.** Donde una caja une varias cajas contiguas de la columna de al lado se dibuja una llave "}" que abarca a los hijos y apunta al centro de la caja. Donde una caja solo pasa, una línea horizontal corta. Donde las cajas no son contiguas, no hay conector y la alineación de los renglones muestra la relación.
- **D-10. Espacios.** Los espacios entre renglones muestran qué se junta, del más chico al más grande: dentro de la misma caja, casi pegados; entre cajas de la misma agrupación, un poco más; entre agrupaciones mayores, más.
- **D-11. Color de las uniones.** Las cajas que unen varios renglones tienen color y un sombreado ligero y semitransparente de su tono sobre sus renglones. Cada columna usa su propia familia de color, y dentro de una columna cada caja tiene un tono distinto de esa familia. Las cajas que no unen nada van en gris neutro, sin sombreado.
- **D-12. Contraste.** Los rellenos deben ser lo bastante opacos para que los puntos del fondo no se vean a través de la gráfica.

## 2.4 Pedazos

- **D-13. Cajas partidas.** Si el orden elegido separa los renglones de una caja de otra columna, esa caja se parte en pedazos, uno por cada tramo de renglones contiguos.
- **D-14. Marca de pedazo.** Cada pedazo muestra "1/2", "2/2", etc., lleva el mismo color que los demás pedazos de su caja y el mismo número de posición que la caja completa. El conteo de la derecha muestra el total de la caja completa.
- **D-15. Resaltado conjunto.** Al señalar un pedazo se resaltan todos los pedazos de su caja.
- *Ejemplo:* al ordenar por el orden hebreo, Rut se va a los Escritos, lejos de Jueces. La caja de Josefo que junta Jueces y Rut aparece en dos pedazos, 1/2 junto a Jueces y 2/2 junto a Rut. Al ordenar por el orden de Josefo vuelve a ser una sola caja.

## 2.5 Encabezados de columna

- **D-16. Ícono de ordenar (⇅).** Cada encabezado tiene un ícono de ordenar, siempre visible. El ícono de la columna que manda el orden se ve activo.
- **D-17. Menú (⋯).** Cada encabezado tiene un menú con el resto de las acciones de esa columna. Hoy:
  - Ocultar los libros que no están en este orden.
  - Mostrar u ocultar las agrupaciones mayores de este orden.
  - Ocultar esta columna.
  Si una acción del menú se vuelve muy usada, puede pasar a ser ícono.
- **D-18. El título no hace nada al darle clic** salvo mostrar quién usa el orden (D-19).
- **D-19. Quién usa el orden.** Al pasar el cursor sobre el título de una columna, o al tocarlo, aparece la lista de grupos que adoptan ese orden (R-15).
- **D-20. "Ocultar libros" es global.** Aunque se activa desde el menú de una columna, oculta en toda la gráfica los renglones que no están en ese orden. Solo puede estar activo para una columna a la vez, y el encabezado de esa columna lo indica.
- **D-21. Elegir columnas.** Un control general permite mostrar u ocultar columnas (R-27).

## 2.6 Agrupaciones mayores

- **D-22.** Las agrupaciones mayores del orden elegido se muestran como columnas a la derecha de su orden, con llaves, igual que los grupos de Josefo en la gráfica actual.
- **D-23.** Las agrupaciones mayores de otros órdenes se muestran desde su menú (D-17) y también se parten en pedazos si el orden elegido las separa.

## 2.7 Estado inicial

- **D-24.** Al abrir, el orden elegido es el de 66 libros, con "Ocultar los libros que no están en este orden" activado. Así la vista inicial muestra solo los 66, y quien quiera ve el resto.
- **D-25.** Al abrir se ven pocas columnas: la de 66 libros, la hebrea impresa y la de Josefo, con sus agrupaciones mayores. Las demás se activan con D-21.

## 2.8 Detalle de un libro

- **D-26.** Al pasar el cursor sobre una caja aparece un recuadro con: nombre, nombre hebreo y transliteración, tema, atribuido a, idioma, fecha, sección y subsección, su número y nombre en cada orden, si es apócrifo y para quién, notas y enlace a Wikipedia.
- **D-27.** Un clic (o un toque en pantallas táctiles) fija el recuadro, para poder abrir el enlace. Otro clic fuera lo cierra.
- **D-28.** Las notas especiales van en el recuadro del libro al que se refieren. Por ejemplo, la nota de 1 Esdras y Josefo aparece en Esdras y en las cajas que juntan Esdras y Nehemías.

## 2.9 Marcas de incertidumbre

- **D-29. Virgulilla (~).** Va antes de cada año estimado y se aplica a cada año por separado. "~740–680 a. C." significa que solo el 740 es estimado; "~740–~680 a. C." significa que los dos lo son.
- **D-30. Asterisco (*).** Va al final de cualquier otro dato incierto, como "Moisés*" o "Hebreo*". El detalle explica en una línea por qué.
- **D-31. "Desconocido" y "no aplica".** Se escriben así, sin inventar un valor.
- **D-32. "Perdido".** Los libros perdidos (R-1, punto 9) llevan esa marca.

## 2.10 Fecha

- **D-33.** Junto a cada libro, en la columna de fecha, hay una barrita sobre un eje de años, del inicio al fin de su rango. Un extremo estimado se ve difuminado y uno seguro, con borde firme. Un rango amplio se ve más largo que una fecha precisa.
- **D-34.** Para ordenar por fecha, cada libro usa la mitad de su rango; los que no tienen fecha van al final.
- **D-35.** La columna de fecha agrupa por periodo (Mosaico, Jueces, Monarquía, Exilio, Posexilio, Intertestamentario, Siglo I, Siglo II…).

## 2.11 Idioma

- **D-37.** Grupos: Hebreo, Hebreo y arameo, Arameo, Griego, y los que solo se conservan traducidos (por ejemplo, 1 Enoc en etíope), con el original probable en el detalle.

## 2.12 Leyenda

- **D-38.** La leyenda, en el panel flotante, explica: el número de la izquierda, el conteo de la derecha, las llaves, el gris neutro, los colores por columna, los pedazos (1/2), la "*" de orden reconstruido, la ~, el *, "desconocido", "no aplica", "perdido" y la barrita de fecha.

<!--c:3ihxn--><!--/c:3ihxn-->
<!--co:3ihxn by:me at:2026-12-01T12:21:44.005Z status:resolved quote:"Pendientes por decidir"
me (2026-12-01T12:21:44.005Z): No debería haber nada pendiente de decidir.
me (2026-12-01T12:22:04.153Z): ¿Te refieres a que el implementador tiene libertad para sugerir e implementar cosas en esas secciones o qué?
claude (2026-12-01T12:30:00.000Z): Tienes razón, no debe quedar nada pendiente. Eran cosas que yo no había confirmado contigo; ya las resolví en el documento y renombré la sección a "Decisiones tomadas". Y sí: el implementador tiene libertad en todo el diseño, y eso ahora está dicho al inicio del documento.
me (2026-12-01T12:30:51.039Z): Pero lo que pusiste en su institución también está mal. Tengo que estar explicando cosas, parece que estoy diciendo lo mismo como escribir aquí.
claude (2026-12-01T12:40:00.000Z): Quité la sección completa. Una especificación no debe tener una lista de decisiones aparte: cada decisión ya está en su requerimiento o en su punto de diseño (R-1, R-12, D-24, D-25 y D-33), así que esa sección solo repetía cosas y las mezclaba con historia de la conversación.
-->
