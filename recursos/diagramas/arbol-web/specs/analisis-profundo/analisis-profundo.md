# Análisis profundo

## Objetivo

Permitir que quien explora el árbol de posturas y creencias estudie a fondo una pregunta o una postura con el documento de análisis que ya existe en la documentación de Unidad Doctrinal. Lo ve como texto, como Argdown y como diagrama de su argumentación dialéctica, sin perder el árbol de vista.

## Alcance

Incluye la vista «Análisis profundo» del visor: el documento de análisis en Markdown, el análisis en Argdown como texto y como diagrama, los recursos alternos vinculados, las versiones en inglés, los avisos cuando no hay documento o el documento no tiene Argdown, la convivencia de esta vista con el árbol y su apertura desde el modo Cuestionario.

No incluye:

- La generación del Argdown ni de las traducciones (ver `conversion-argdown.md`).
- Cruzar el recorrido de quien explora con las posturas para señalar tensiones o implicaciones.
- Editar los documentos o el Argdown desde el visor.

## Requisitos

### Contenido

- **RF-1.** La vista «Análisis profundo» debe mostrar el análisis de la pregunta o postura seleccionada en el árbol, en lugar del aviso «En construcción».
- **RF-2.** Si no hay ninguna pregunta ni postura seleccionada, la vista debe indicar que se seleccione una.
- **RF-3.** Si la pregunta o postura seleccionada tiene un documento de análisis vinculado, la vista debe mostrar ese documento en Markdown, con el contenido de la última sincronización desde Google Drive.
- **RF-4.** Si ese documento tiene Argdown, la vista debe permitir ver también el Argdown como texto y como diagrama, y alternar entre las tres formas: Markdown, Argdown y diagrama.
- **RF-5.** La forma Markdown no debe repetir el bloque Argdown que ya se muestra en las otras dos formas.
- **RF-6.** Si la pregunta o postura tiene varios documentos de análisis vinculados, la vista debe permitir ver cada uno.
- **RF-7.** Los documentos vinculados que no son análisis (por ejemplo, las definiciones de `recursos/`) deben mostrarse aparte del análisis, como recursos alternos, en Markdown.
- **RF-8.** Si la pregunta o postura no tiene un documento de análisis vinculado, la vista debe indicarlo y hacerle saber al usuario que puede aportar un análisis.
- **RF-9.** Si el documento vinculado no tiene Argdown, la vista debe mostrar el Markdown, indicar que ese documento todavía no tiene diagrama y hacerle saber al usuario que puede aportar en él.

### Convivencia con el árbol

- **RF-10.** Mientras la vista está abierta, el árbol debe seguir visible y se debe poder mover, acercar, alejar y seleccionar nodos en él.
- **RF-11.** Al seleccionar otra pregunta o postura en el árbol con la vista abierta, la vista debe mostrar el análisis de la nueva selección.
- **RF-12.** Desde la vista se debe poder volver al árbol con una sola acción, y desde el árbol volver a la vista con una sola acción, conservando la forma (Markdown, Argdown o diagrama) que estaba abierta.
- **RF-13.** Se debe poder cambiar el espacio que ocupa la vista frente al árbol, incluida una forma ampliada para leer.

### Diagrama: títulos y texto completo al acercarse

- **RF-19.** De lejos, cada nodo del diagrama muestra solo su título corto (ver RF-33 de `conversion-argdown.md`). La disposición del diagrama se calcula con los títulos.
- **RF-20.** Al acercarse a un nodo cuyo texto completo es distinto de su título, el título se desvanece y aparece el texto completo dentro de la misma caja, en letra pequeña. La transición es suave y depende del zoom efectivo sobre ese nodo. Al alejarse vuelve el título. Los nodos cuyo título es su texto completo no cambian.
- **RF-21.** Un clic en un nodo lo centra y hace un zoom animado hasta que su texto completo se pueda leer.
- **RF-22.** RF-20 y RF-21 funcionan igual en español y en inglés y en los temas claro y oscuro. Con «reducir movimiento» activado en el sistema, los cambios son inmediatos, sin animación.

### Diagrama: legibilidad en cualquier dispositivo

- **RF-27.** Ningún texto del diagrama se sale de la caja de su nodo, en ningún dispositivo ni con ninguna fuente que el navegador use en lugar de la prevista.
- **RF-28.** En pantallas táctiles: un dedo arrastra el diagrama, dos dedos hacen zoom centrado en su punto medio y el doble toque fuera de un nodo ajusta a la vista. El toque en un nodo hace lo mismo que el clic (RF-21). En escritorio sigue el zoom con la rueda.
- **RF-29.** Las relaciones a favor y en contra se distinguen por el color y también por el trazo (en contra, discontinua), así que se distinguen también con daltonismo o en gris. Los colores tienen buen contraste en los temas claro y oscuro.
- **RF-30.** La cabecera, el título y el selector Markdown · Argdown · Diagrama están siempre visibles en las tres formas, en teléfono, tableta y escritorio. Solo se desplaza el contenido de la forma.
- **RF-31.** La forma Argdown muestra la vista HTML de Argdown (la de la pestaña HTML del sandbox de Argdown: enunciados, argumentos y sus relaciones como documento formateado), no el código fuente. Se ve como parte del panel: la misma tipografía, tamaños y colores de tema claro u oscuro que la forma Markdown, y los colores de la paleta del diagrama para las relaciones a favor y en contra. Sus enlaces internos llevan al enunciado o argumento dentro del panel. Un interruptor «Ver código» dentro de la forma muestra el código fuente resaltado; por defecto se ve el HTML.

### Postura: la disyuntiva de la que sale

- **RF-25.** Una postura no abre por sí sola el análisis de la pregunta que lleva a ella. Su vista muestra solo sus documentos propios, o el aviso de aportar de RF-8 si no tiene.
- **RF-26.** Si la pregunta que lleva a la postura tiene documento de análisis, la vista muestra aparte una invitación: «Esta postura responde a «‹pregunta›». ¿Quieres analizar esa disyuntiva?». Si esa pregunta no tiene documento, se usa la pregunta ancestro más cercana que sí tenga. Con el botón, la vista muestra el análisis de esa pregunta igual que si se hubiera seleccionado la pregunta, con un botón para volver a la postura. Al seleccionar otro nodo, la vista vuelve a mostrar el análisis de la nueva selección.

### Markdown: marcas de ancla

- **RF-23.** Las marcas `{#id}` que la exportación de Google Drive deja al final de un encabezado no se muestran en el Markdown pintado. Cada marca se usa como id de su encabezado.
- **RF-24.** Un enlace interno del documento (`#id`) lleva, dentro del mismo panel, al encabezado con ese id, sin abrir otra pestaña ni cambiar la dirección de la página. Si no hay encabezado con ese id (por ejemplo, anclas de Google Docs como `#heading=h.…`), el clic no hace nada. El archivo `.md` no se modifica.

### Modo Cuestionario

- **RF-17.** En el modo Cuestionario, la tarjeta «Análisis de la pregunta» debe abrir la vista «Análisis profundo» con el análisis de la pregunta actual, con las mismas formas y recursos que desde el árbol.
- **RF-18.** Si la pregunta actual no tiene un documento de análisis vinculado, la tarjeta debe indicarlo y hacerle saber al usuario que puede aportar un análisis, como en RF-8.

### Idioma

- **RF-14.** Con el visor en inglés, el Markdown, el Argdown y el diagrama deben mostrarse en su versión en inglés.
- **RF-15.** Los textos propios de la vista (títulos, botones, avisos e invitaciones a aportar) deben mostrarse en el idioma del visor.

### Opcional

- **RF-16.** *(Opcional.)* Cuando un documento cambie en Google Drive y se regenere el árbol, las tres formas deben mostrar la versión nueva.

## Reglas y casos límite

- Las imágenes del documento se muestran en la forma Markdown si están disponibles.
- Si un documento no tiene versión en inglés, con el visor en inglés se muestra en español.
- Un vínculo a un archivo que no existe se trata como si la pregunta o postura no tuviera documento (RF-8).
- En el diagrama se puede mover y hacer zoom sin afectar al árbol, y al revés.

## Criterios de aceptación

- **(RF-1)** Con una pregunta seleccionada, la vista ya no muestra el aviso «En construcción».
- **(RF-2)** Sin selección, la vista pide seleccionar una pregunta o postura.
- **(RF-3)** Al seleccionar una pregunta con documento vinculado, la forma Markdown muestra el contenido del documento sincronizado.
- **(RF-4)** En una pregunta cuyo documento tiene Argdown, se puede alternar entre Markdown, Argdown y diagrama.
- **(RF-5)** La forma Markdown de ese documento no muestra el bloque Argdown.
- **(RF-6)** Una pregunta con dos documentos de análisis permite ver los dos.
- **(RF-7)** Una pregunta vinculada a un análisis y a una definición muestra la definición aparte, como recurso alterno.
- **(RF-8)** Una pregunta sin documento muestra el aviso y la invitación a aportar.
- **(RF-9)** Una pregunta cuyo documento no tiene Argdown muestra el Markdown, el aviso de que no tiene diagrama y la invitación a aportar.
- **(RF-10)** Con la vista abierta, se puede arrastrar el árbol, hacer zoom y seleccionar un nodo.
- **(RF-11)** Con la vista abierta, al seleccionar otro nodo cambia el análisis mostrado.
- **(RF-12)** Con el diagrama abierto, al ir al árbol y volver, la vista sigue en el diagrama.
- **(RF-13)** Se puede cambiar el ancho de la vista y ampliarla para leer.
- **(RF-19)** En el diagrama de Monergismo, sin acercarse, los nodos muestran títulos cortos y no párrafos.
- **(RF-20)** Al acercarse con la rueda a un nodo de texto largo, su título se desvanece y aparece el texto completo dentro de la caja. Al alejarse vuelve el título. Un nodo cuyo título es su texto completo no cambia.
- **(RF-21)** Un clic en un nodo lo deja centrado, con su texto completo legible.
- **(RF-22)** Lo anterior se cumple en inglés y en ambos temas. Con «reducir movimiento», el cambio es inmediato.
- **(RF-27)** En un teléfono Android, al acercarse a cualquier nodo de los cinco diagramas, el título y el texto completo quedan dentro de la caja.
- **(RF-28)** En el teléfono, el pellizco acerca y aleja sobre el punto entre los dedos, un dedo mueve el diagrama y el doble toque en un espacio vacío lo ajusta.
- **(RF-29)** Las flechas en contra se ven discontinuas y las a favor continuas, en ambos temas.
- **(RF-30)** En el teléfono, con la forma Argdown y tras desplazar el texto hasta abajo, el selector sigue visible y permite cambiar a Markdown o Diagrama.
- **(RF-31)** En Monergismo, la forma Argdown muestra las tarjetas de enunciados y argumentos con sus relaciones, sin código fuente ni la hoja de estilos de Argdown, con la tipografía del Markdown, en tema claro y oscuro, y sin desborde horizontal en el teléfono. Un clic en un enunciado enlazado desplaza el panel hasta él sin cambiar la URL. «Ver código» muestra el código resaltado y «◀ Ver documento» vuelve al HTML. En inglés se ve la versión en inglés.
- **(RF-25)** Al seleccionar la postura Monergismo, la vista no abre el documento de Monergismo: muestra el aviso de aportar.
- **(RF-26)** Junto al aviso aparece la invitación con la pregunta «¿Esa conversión es obra exclusiva de Dios…?». Su botón abre el análisis de Monergismo con sus tres formas, y «◀ Volver a «Monergismo»» regresa a la postura. Lo mismo con Sinergismo, y en inglés.
- **(RF-23)** En el Markdown de Monergismo, el encabezado se lee «Monergismo [Folder, Base, Pub]», sin «{#monergismo-…}».
- **(RF-24)** En ese encabezado, el enlace «Base» lleva al propio encabezado dentro del panel y no abre otra pestaña.
- **(RF-17)** En el modo Cuestionario, en una pregunta con documento, la tarjeta «Análisis de la pregunta» abre la vista con ese documento y permite alternar entre Markdown, Argdown y diagrama.
- **(RF-18)** En una pregunta sin documento, la tarjeta muestra el aviso y la invitación a aportar.
- **(RF-14, RF-15)** Al cambiar el visor a inglés, el documento, el Argdown, el diagrama y los textos de la vista aparecen en inglés.
- **(RF-16)** Tras cambiar un documento en Google Drive y regenerar, las tres formas muestran el cambio.
