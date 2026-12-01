# Gráfica de agrupación de los libros del Antiguo Testamento

## Objetivo

Mostrar, en una sola gráfica de árbol, cómo los 39 libros del Antiguo Testamento se agrupan en los 24 de la Biblia hebrea, en los 22 de Josefo (*Contra Apión* 1.8), en sus 3 grupos y en el total. Está dirigida a quien estudia el canon y quiere ver de un vistazo qué libros se cuentan juntos en cada tradición.

## Alcance

Incluye la gráfica, su leyenda, la comprobación de los totales, una nota sobre la reconstrucción, el cambio de tema y de idioma, el detalle de cada caja y la descarga como SVG o PNG. No incluye otros cánones (católico, ortodoxo) ni el orden del Tanaj.

## Arquitectura

- `index.html`: página. Contiene también los estilos propios de la gráfica (`#estilos-svg`), que se incrustan en el SVG exportado.
- `css/estilos.css`: estilos de la página, con los mismos tokens de color y tipografía que la tabla comparativa y el árbol.
- `js/datos.js`: datos en el orden en que se dibujan: categoría → libro de Josefo → libro hebreo → libros. Solo los grupos que se forman en una capa llevan `color`.
- `js/i18n.js`: textos en español e inglés.
- `js/app.js`: construye el modelo, comprueba los totales, dibuja el SVG y maneja la interacción.

La gráfica se genera a partir de los datos: alturas, posiciones, espacios, colores, sombreados y conectores se calculan; no hay coordenadas escritas a mano.

## Requisitos

### Capas y cajas

**RF-1.** La gráfica debe dibujarse de izquierda a derecha en 5 columnas con estos encabezados: «39 libros», «24 · hebrea», «22 · Josefo» (con el subtítulo «Contra Apión 1.8, ~95 d.C.»), «3 grupos» y «Total».

**RF-2.** Cada caja debe mostrar su nombre a la izquierda y, a la derecha, cuántos de los 39 libros contiene.

**RF-3.** Una caja de una capa superior debe medir de alto lo mismo que todos sus hijos juntos, incluidos los espacios entre ellos, y quedar alineada con ellos.

**RF-4.** Los nombres deben ir horizontales. Si un nombre no cabe en su caja, debe reducirse su tamaño hasta que quepa.

**RF-5.** La caja de Josefo de Jueces y Rut debe decir «Jueces + Rut», y la de Jeremías y Lamentaciones, en dos líneas, «Jeremías +» / «Lamentaciones».

**RF-6.** Cada caja de categoría debe mostrar su nombre, «N de Josefo» y «N libros». La caja del total debe mostrar «Total» y «39 libros».

### Conectores

**RF-7.** Cuando dos o más cajas se juntan en una, deben unirse con una llave vertical que abarque a los hijos y cuyo pico apunte al centro vertical de la caja padre.

**RF-8.** Cuando una sola caja pasa a la siguiente capa, debe unirse con una línea horizontal corta.

### Espacios

**RF-9.** El espacio vertical entre dos libros consecutivos debe depender del grupo más cercano que comparten: 2 unidades si están en el mismo grupo hebreo, 6 si están en el mismo libro de Josefo, 10 si están en la misma categoría y 24 si están en categorías distintas.

### Color y sombreado

**RF-10.** Cada capa debe usar su propia familia de color, sin repetir colores entre capas: azules en la capa hebrea, rosas o magentas en la de Josefo, verde (De Moisés), morado (De profetas) y coral (Himnos y consejos) en la de 3 grupos, y gris en el total.

**RF-11.** Dentro de una capa, cada grupo debe tener un tono distinto de su familia.

**RF-12.** Una caja debe recibir color propio solo en la capa donde junta dos o más hijos.

**RF-13.** Una caja que pasa a la siguiente capa sin juntarse con otra debe conservar el color de la capa donde se formó. Si nunca se juntó con nada, debe quedar en gris neutro.

**RF-14.** Toda caja de las capas hebrea, de Josefo o de 3 grupos que junta dos o más hijos debe añadir un sombreado ligero y semitransparente de su tono sobre el área de sus predecesores, desde la primera columna hasta antes de la propia caja. Los sombreados de distintas capas deben superponerse y mezclarse.

**RF-15.** La caja del total no debe añadir sombreado, porque cubriría toda la gráfica con un velo uniforme.

**RF-16.** En un panel plegable que flota sobre la esquina inferior izquierda de la gráfica debe haber una leyenda con: azules = se juntan en la capa hebrea; rosas = se juntan en la capa de Josefo; verde, morado y coral = los 3 grupos; gris = total; gris neutro = libro que pasa sin juntarse. Las muestras deben tomarse de los mismos colores que la gráfica.

### Comprobación y nota

**RF-17.** Al cargar, la página debe comprobar que las capas tienen 39, 24, 22, 3 y 1 cajas, que cada categoría tiene los libros de Josefo y los libros esperados (5/5, 13/30 y 4/4), y que cada caja contiene exactamente la suma de los libros de sus hijos. Si algo no cuadra, debe mostrar un aviso visible con el detalle.

**RF-18.** En el mismo panel debe mostrarse la comprobación: 39 → 24 (−11 por Los Doce; −4 por Samuel, Reyes, Crónicas y Esdras + Nehemías) → 22 (−2 por Rut y Lamentaciones) → 3 → 1.

**RF-19.** En el mismo panel debe mostrarse una nota que diga que Josefo solo da los totales 5 / 13 / 4 (*Contra Apión* 1.8, §§ 38–41), que la asignación de libros es la reconstrucción más aceptada y que existen variantes menores, y que la columna hebrea sigue el orden de Josefo, no el del Tanaj.

### Interacción

**RF-20.** Al pasar el cursor sobre una caja, o al enfocarla con el teclado, deben atenuarse las cajas, los conectores y los sombreados que no sean esa caja o sus predecesores, y debe aparecer un detalle con su nombre, su capa y la lista de libros que contiene.

**RF-20b.** El detalle de Esdras, de Esdras + Nehemías en la capa hebrea y de Esdras + Nehemías en la capa de Josefo debe incluir una nota: Josefo usa 1 Esdras como fuente en *Antigüedades judías* (11.1–158), pero eso no altera el conteo de 22.

**RF-21.** Un toque o clic en una caja debe fijar el detalle hasta tocar la misma caja, tocar fuera de la gráfica o pulsar Escape.

**RF-22.** Debe haber un botón para alternar entre tema oscuro y claro. El tema debe recordarse entre visitas y poder fijarse con el parámetro `?tema=claro` u `?tema=oscuro`.

**RF-23.** Debe haber un botón para alternar entre español e inglés. El idioma debe recordarse entre visitas y poder fijarse con el parámetro `?l=en` o `?l=es`.

**RF-24.** Debe haber botones para descargar la gráfica como SVG y como PNG, en el tema y el idioma actuales y con el fondo del tema. El SVG descargado debe verse igual fuera de la página.

**RF-25.** Debe haber un enlace de vuelta a la página principal del vault.

### Navegación de la gráfica

**RF-26.** La gráfica debe ocupar todo el ancho y alto de la ventana debajo del encabezado. Al abrir debe mostrarse completa y centrada si así se lee; si no, ajustada al ancho (sin pasar de la escala mínima legible), desde arriba.

**RF-27.** Sobre la gráfica, la rueda del ratón debe acercar y alejar, tomando como centro el punto bajo el cursor. Un desplazamiento horizontal del panel táctil debe mover la vista a los lados.

**RF-28.** Arrastrar con el botón principal, o con un dedo, debe mover la vista. Pellizcar con dos dedos debe acercar y alejar. Un arrastre no debe fijar ni cerrar el detalle de una caja.

**RF-29.** Debe haber botones para acercar, alejar y volver a la vista inicial, y una pista visible en pantallas anchas que diga cómo hacer zoom y mover.

**RF-30.** El zoom debe ir desde ver la gráfica completa hasta 4 veces la escala ajustada al ancho, y la vista no debe poder salirse de la gráfica.

**RF-31.** Las descargas en SVG y PNG deben contener siempre la gráfica completa, sin importar el zoom ni la posición de la vista.

### No funcionales

**RNF-1.** La página no debe tener desplazamiento horizontal en ningún ancho de pantalla; la gráfica se recorre con zoom y arrastre dentro de su marco.

**RNF-2.** En ambos temas, las cajas deben usar rellenos semitransparentes y el texto el color principal del tema.

**RNF-3.** La página no debe depender de servicios externos ni de un paso de compilación.

**RF-32.** El panel de leyenda y notas debe abrir desplegado solo si cabe al lado de la gráfica sin taparla; si no, debe abrir plegado.

## Criterios de aceptación

- **(RF-1, RF-2, RF-5, RF-6)** Las 5 columnas muestran sus encabezados. Cada caja muestra su nombre y su número. Las cajas de Josefo dicen «Jueces + Rut» y «Jeremías +» / «Lamentaciones». La categoría De profetas dice «De profetas / 13 de Josefo / 30 libros» y el total «Total / 39 libros».
- **(RF-3)** El borde superior de cada caja coincide con el de su primer hijo, y el inferior con el de su último hijo.
- **(RF-4)** En español y en inglés ningún nombre se sale de su caja ni se encima con el número.
- **(RF-7, RF-8)** Samuel, Reyes, Crónicas, Esdras + Nehemías y Los Doce tienen llave entre las columnas 1 y 2. Jueces + Rut y Jeremías + Lamentaciones tienen llave entre las columnas 2 y 3. Las 3 categorías y el total tienen llave. Todas las demás transiciones usan una línea corta.
- **(RF-9)** Medidos en el SVG: entre 1 Samuel y 2 Samuel hay 2 unidades; entre Jueces y Rut, 6; entre Ezequiel y Oseas y entre Malaquías y Daniel, 10; entre Deuteronomio y Josué, 24.
- **(RF-10, RF-11)** Los cinco grupos hebreos son cinco azules distintos. En la capa de Josefo solo Jueces + Rut y Jeremías + Lamentaciones son rosas.
- **(RF-12, RF-13)** En la capa de Josefo, Samuel conserva el mismo azul que en la capa hebrea y no añade sombreado. Génesis y Ester son gris neutro en todas sus capas.
- **(RF-14, RF-15)** La zona de 1 Samuel y 2 Samuel en la columna 1 tiene un tinte azul. La zona de Jueces y Rut en las columnas 1 y 2 tiene un tinte rosa, superpuesto al morado de De profetas. La gráfica no tiene un tinte gris general.
- **(RF-16)** La leyenda muestra las cinco entradas con muestras de los mismos colores que la gráfica.
- **(RF-17)** Con los datos actuales no aparece el aviso. Si se mueve un libro a otra categoría en `datos.js`, aparece el aviso con la categoría afectada.
- **(RF-18, RF-19)** La comprobación y la nota aparecen en el panel, en el idioma actual.
- **(RF-20b)** Al pasar el cursor sobre Esdras o sobre cualquiera de las dos cajas de Esdras + Nehemías, el detalle muestra la nota sobre 1 Esdras; sobre Nehemías, no.
- **(RF-20, RF-21)** Al pasar el cursor sobre «Los Doce» de la capa de Josefo, quedan resaltados ella, Los Doce hebreo y los 12 libros, y el detalle lista los 12. Un toque fija el detalle y Escape lo cierra.
- **(RF-22, RF-23)** `?tema=claro&l=en` abre la página en tema claro y en inglés. Al alternar el tema o el idioma y recargar la página, se conserva la elección.
- **(RF-24)** El SVG descargado, abierto en una pestaña aparte, se ve igual que en la página, con su fondo. El PNG tiene el doble de resolución que el SVG.
- **(RF-25)** El enlace lleva a `index.html` en la raíz del vault.
- **(RF-26)** En una ventana de 2560 × 1440 px, la gráfica abre completa y centrada, y la zona de zoom y arrastre ocupa toda la ventana bajo el encabezado. A 1280 × 800 px abre ajustada al ancho y mostrando los encabezados. A 400 px abre con el texto legible y la columna de los 39 libros a la vista.
- **(RF-32)** A 2560 × 1440 px el panel abre desplegado sin tapar la gráfica; a 1280 × 800 px abre plegado.
- **(RF-27)** Con la rueda hacia arriba sobre «Samuel», la vista se acerca y «Samuel» sigue bajo el cursor. Con la rueda sobre la gráfica, la página no se desplaza.
- **(RF-28)** Arrastrar con el ratón mueve la vista y, al soltar sobre una caja, no se fija su detalle. En un teléfono, un dedo mueve la vista y dos dedos hacen zoom.
- **(RF-29)** Los botones de acercar y alejar cambian la escala alrededor del centro, y el de ajustar devuelve la vista inicial.
- **(RF-30)** Al alejar al máximo se ve la gráfica completa. Al arrastrar más allá de un borde, la vista se detiene en él.
- **(RF-31)** Con la vista acercada sobre Los Doce, el SVG descargado contiene las 5 columnas completas.
- **(RNF-1)** A 1280 px y a 400 px de ancho, la página no se desplaza a lo ancho.
- **(RNF-2)** En ambos temas el texto de las cajas se lee sobre su relleno.
- **(RNF-3)** La página funciona abierta directamente desde el disco (`file://`).
