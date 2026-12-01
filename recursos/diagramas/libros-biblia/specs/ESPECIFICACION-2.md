# Libros de la Biblia: especificación 2 (ordenar, agrupar y columnas visibles)

Complementa a `ESPECIFICACION.md`. Si algo choca, gana este archivo.

## Requerimientos

**R2-1. Ordenar con tres estados.** El botón ⇅ de cada columna pasa por tres estados en este orden, con cada clic:
1. Ordenada de arriba hacia abajo (flecha hacia abajo).
2. Ordenada de abajo hacia arriba (flecha hacia arriba).
3. Sin orden por esa columna (el ícono ⇅ normal).

**R2-2. Puede no haber orden.** Si ninguna columna está ordenando, los renglones salen en el orden base de la columna "Escritos".

**R2-3. Ordenar por varias columnas.** Cada columna a la que se le da clic en ⇅ se suma al final. La gráfica ordena primero por la primera que se eligió; si hay empate, por la segunda, y así. Cuando hay más de una, cada botón activo muestra su número de prioridad (1, 2, 3…).

**R2-4. Libros sin el dato.** Un renglón que no tiene el dato de la columna (fecha desconocida, autor desconocido, libro que no está en ese orden) siempre va al final, en cualquier dirección.

**R2-5. Selector "Ordenar por".** En la barra superior hay un selector con "Sin orden", la columna "Escritos", todos los órdenes y todas las columnas de dato. Elegir una deja esa columna como único orden, de arriba hacia abajo. El menú ⋯ de cada columna tiene la misma acción ("Ordenar solo por esta columna").

**R2-6. Agrupar es aparte de ordenar.** Las columnas de dato (autor, idioma, fecha, testamento, sección, subsección, tipo) se muestran libro por libro: cada renglón muestra su propio valor (por ejemplo "1405 a. C.", "Moisés", "Hebreo"). No forman grupos salvo que el usuario lo pida.

**R2-7. Selector "Agrupar por".** En la barra superior hay un selector con "Sin agrupar" y las columnas de dato. Al elegir una, esa columna junta en cajas los renglones con el mismo valor (para la fecha, por periodo) y los renglones se acomodan primero por ese valor, para que cada grupo quede junto. El menú ⋯ de una columna de dato tiene la misma acción ("Agrupar por esta columna"). Solo una columna de dato se agrupa a la vez.

**R2-8. Las columnas de dato van hasta la derecha.** Autor, idioma y fecha (y cualquier otra de dato) se dibujan después de todos los órdenes. La barra de la línea del tiempo va junto a la fecha.

**R2-9. Columnas visibles de inicio.** De inicio solo se ven los órdenes más usados: Biblias de 66 libros (con sus agrupaciones mayores), católico moderno y masorético impreso, más autor, idioma y fecha. De inicio no está activado "ocultar los libros que no están en este orden" en ninguna columna. La columna "Escritos" (todos los escritos) existe y se puede ocultar, pero de inicio está oculta para no confundir. Los demás órdenes existen y se activan desde el botón "Columnas".

**R2-10. Número de libros por caja.** El número a la derecha de una caja solo aparece si la caja junta dos o más libros.

**R2-11. Nombre de la primera columna.** La primera columna se llama "Escritos" (no "Libros"), porque incluye cartas y otros textos.

**R2-12. Arrastre libre.** Se puede arrastrar la gráfica en cualquier dirección (izquierda, derecha, arriba y abajo) aunque ya no haya contenido de ese lado. Solo se evita perderla del todo: siempre queda a la vista al menos un décimo de pantalla de contenido.

**R2-13. Botones + para agregar columnas.** A la izquierda de la tabla hay un botón + que abre una lista vertical: primero "Todos los escritos" (la columna Escritos) y después las tradiciones ocultas, cada una con su número de cajas. Un clic la agrega; las tradiciones nuevas aparecen a la derecha de las demás tradiciones, antes del marco de datos. En el marco "Datos de cada escrito" hay otro + con las columnas de dato ocultas. Si no hay ninguna columna de dato visible, el marco desaparece y queda solo una línea vertical punteada con su +. Para ocultar una columna se usa su menú ⋯. No hay botón de columnas en la barra superior.

**R2-14. La fecha y su línea del tiempo son una sola columna.** Comparten un solo encabezado (con ⇅ y ⋯ al final de la línea del tiempo) y un marco que las abarca a las dos.

**R2-15. Escala de la línea del tiempo por tramos.** De −1500 a 0 ocupa la mitad del ancho; de 0 a 100 d. C., un tercio, para que los libros del NT se distingan entre sí; de 100 a 1600, el resto. Hay una marca de corte en el 100.

**R2-16. Espacios entre renglones.** Los renglones van pegados. Solo hay espacio donde cambia el grupo mayor de la primera columna de orden (por ejemplo entre AT y NT), donde empiezan los libros que ese orden no tiene, y entre los grupos de la columna agrupada.

**R2-17. Vista inicial centrada.** Al abrir la página, si la gráfica cabe a lo ancho se muestra centrada; si no cabe, empieza desde la izquierda y desde arriba.

**R2-18. Las columnas de dato se distinguen de las tradiciones.** Autor, idioma, fecha y las demás columnas de dato van dentro de un marco punteado con un fondo tenue del color de acento y la etiqueta "Datos de cada escrito". Así se entiende que son datos del escrito y no órdenes de una tradición.

**R2-19. Líneas de liga.** Un renglón suelto no lleva línea hacia la columna de al lado, porque ya está a la par. Una caja de varios renglones lleva su llave. Cuando la columna anterior no tiene ese renglón (por ejemplo, del NT después de un orden que solo tiene el AT), una línea punteada lo une con la columna más cercana a la izquierda que sí lo tiene.

**R2-20. Las cajas no se parten.** Cuando se ordena por una tradición, un escrito que esa tradición no tiene, pero que otra columna visible junta en la misma caja con uno que sí tiene (por ejemplo Susana, Bel y la Oración de Azarías con Daniel, o las Adiciones a Ester con Ester), se pone justo después de ese libro y no al final. Solo se van al final los escritos que no tienen esa relación. Así la caja de Daniel del católico moderno queda en un solo pedazo.

**R2-21. Llave lejana.** Si una caja de varios renglones está lejos de la columna que tiene esos renglones, la llave queda pegada a esa columna de origen y una línea punteada sale de la punta de la llave hasta la caja.

**R2-22. Mover columnas.** Las tradiciones se mueven entre tradiciones (con sus agrupaciones) y los datos entre datos (la fecha con su línea del tiempo). La columna Escritos siempre va primero.
- Señal: al pasar el mouse por el encabezado aparece el ícono ⠿ a la izquierda del nombre y el cursor es una mano abierta. Sin el mouse encima, el ícono está oculto (en pantallas táctiles se ve tenue). Se agarra todo el encabezado menos los botones ⇅ y ⋯.
- Al arrastrar: el cursor es una mano cerrada; una copia de toda la columna (encabezado y cajas), sobre un fondo con borde de acento y sombra, sigue al puntero de lado a lado; la original queda tenue y las líneas de liga se atenúan. Una línea vertical de acento con una flecha arriba marca dónde caerá, solo en lugares válidos. Al arrastrar una tradición, el marco de datos se atenúa.
- Al soltar, la columna queda en su lugar con una animación corta de aparición. Esc cancela.
- Sin arrastrar: el menú ⋯ tiene "Mover a la izquierda" y "Mover a la derecha" (deshabilitados en los extremos).
- En pantalla táctil, arrastrar mueve la gráfica; una pulsación larga (unos 0.4 s) sobre el encabezado agarra la columna.

**R2-23. Juntar los escritos de una caja.** Aunque no haya ningún orden elegido, los escritos que una tradición visible junta en una caja (por ejemplo las Odas con la Oración de Manasés en el ortodoxo griego) se ponen juntos, para que la caja no se parta sin motivo. Prioridad: primero manda el orden elegido; después, las tradiciones de izquierda a derecha. Una tradición solo puede acercar escritos que ninguna columna más a su izquierda ya acomodó; si no puede juntar su caja, la caja se parte.

**R2-24. Escritos que faltan.** Cada tradición tiene en su menú ⋯ la opción "Marcar en las otras tradiciones los escritos de esta que les faltan". Está apagada de inicio en todas y se activa por columna.
- Sin la opción: un escrito que quedó dentro de la caja de otro (Susana, Bel y la Oración de Azarías dentro de Daniel; las Adiciones a Ester dentro de Ester) no ocupa renglón propio. La caja mide un renglón, del mismo alto que Daniel, pero conserva su color y su número de escritos (4). Si en alguna tradición visible ese escrito va solo en su propia caja, sí conserva su renglón. Con la columna Escritos visible, todos los escritos tienen renglón.
- Con la opción en una tradición: todos sus escritos tienen renglón, y en cada otra tradición visible que no tiene alguno de ellos se dibuja un hueco punteado con el nombre del escrito y, a la derecha, una etiqueta aparte, más chica y en cursiva, que dice "no está aquí". Por ejemplo, activada en el católico moderno, aparecen Tobías, Judit, Sabiduría, Susana, etc. como huecos en las Biblias de 66 libros y en el masorético. Las agrupaciones mayores no se parten por esos huecos.

**R2-25. Agrupaciones de la primera tradición a su izquierda.** Las agrupaciones mayores de la tradición que está más a la izquierda se dibujan a su izquierda, de la más gruesa a la más fina (Testamento, Sección, Subsección, y luego la tradición), con llaves que abren hacia lo que agrupan. Las de las demás tradiciones siguen a su derecha.

**R2-26. Nombres masoréticos.** "Hebreo impreso" se llama "Masorético impreso" y "Hebreo tiberiano" se llama "Masorético tiberiano (códices)". Su descripción aclara que ambos son el texto masorético: uno en el orden de las Biblias hebreas impresas y el otro en el de los códices de los masoretas de Tiberíades.

**R2-27. Las agrupaciones mandan cuando no hay orden.** Si no hay ninguna columna ordenando ni agrupando, la primera tradición (de izquierda a derecha) que tiene activadas sus agrupaciones mayores ordena los renglones en silencio, para que sus grupos (Torá, Profetas, Escritos…) queden enteros. Los escritos que esa tradición no tiene van al final. El botón ⇅ no se marca, porque el usuario no eligió ese orden.

**R2-28. Solo los escritos de las tradiciones visibles.** Si la columna Escritos está oculta, solo hay renglones para los escritos que tiene al menos una tradición visible; los datos de cada escrito (autor, idioma, fecha) se listan solo para esos. Con la columna Escritos visible se ven todos los escritos.

**R2-29. Estado en el enlace.** La dirección de la página guarda la vista: columnas visibles y su orden (`v`), columnas que ordenan y su sentido (`o`, con `~` para de abajo hacia arriba), dato agrupado (`g`), tradición que oculta lo que no tiene (`h`), tradiciones que marcan sus escritos donde faltan (`a`), tradiciones con agrupaciones mayores (`m`), tema (`tema`) e idioma (`l`). Los datos se escriben `_autor`, `_fecha`, etc. La dirección se actualiza con cada cambio, así que copiarla comparte la vista; al abrir un enlace con `v`, la tabla se arma igual, aunque el navegador tenga guardada otra vista.

**R2-30. QR en la imagen descargada.** El SVG y el PNG descargados llevan abajo una franja con el título de la gráfica, el texto "Escanea para abrir esta vista interactiva", la dirección del sitio y un QR con el enlace completo de esa vista. El QR va en negro sobre un cuadro blanco para que se pueda escanear en cualquier tema. Apunta al sitio publicado (doctrinal.whiteweb.mx) cuando la página se abre desde el disco, y a la propia dirección cuando se abre desde el sitio. El QR se genera en la página con una librería de licencia MIT incluida en el repo (`js/qrcode.js`).

**R2-31. Lo que no entra en la imagen.** El SVG y el PNG descargados no llevan controles: ni los botones +, ⇅ y ⋯, ni el ícono ⠿, ni la línea punteada de datos vacía (y la imagen se recorta para no dejar su espacio).

**R2-32. Quitar una columna.** Ya no está en el menú ⋯. Al pasar el mouse por el encabezado de una columna aparece en su esquina superior derecha una ✕ blanca en un círculo rojo; al hacer clic, la columna se quita. En pantallas táctiles la ✕ se ve siempre. No sale en la imagen descargada.

**R2-33. AT y NT de las Biblias de 66 libros.** Hay dos tradiciones más, ocultas por defecto: "Biblias de 66 libros · AT" (los mismos 39 libros, separados y en el mismo orden) y "Biblias de 66 libros · NT" (los mismos 27 libros en el mismo orden).
