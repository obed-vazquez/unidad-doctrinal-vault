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

**R2-9. Columnas visibles de inicio.** De inicio solo se ven los órdenes más usados: Biblias de 66 libros, católico moderno, ortodoxo griego y hebreo impreso, más autor, idioma y fecha. Los demás órdenes existen y se activan desde el botón "Columnas".

**R2-10. Número de libros por caja.** El número a la derecha de una caja solo aparece si la caja junta dos o más libros.

**R2-11. Nombre de la primera columna.** La primera columna se llama "Escritos" (no "Libros"), porque incluye cartas y otros textos.

**R2-12. Arrastre libre a los lados.** Se puede arrastrar la gráfica hacia la izquierda o la derecha aunque ya no haya contenido de ese lado, hasta dejar visible un tercio de la pantalla.
