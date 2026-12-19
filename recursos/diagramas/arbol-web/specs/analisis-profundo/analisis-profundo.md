# Análisis profundo

## Objetivo

Permitir que quien explora el árbol de posturas y creencias estudie a fondo una pregunta o una postura con el documento de análisis que ya existe en la documentación de Unidad Doctrinal. Lo ve como texto, como Argdown y como diagrama de su argumentación dialéctica, sin perder el árbol de vista.

## Alcance

Incluye la vista «Análisis profundo» del visor: el documento de análisis en Markdown, el análisis en Argdown como texto y como diagrama, los recursos alternos vinculados, las versiones en inglés, los avisos cuando no hay documento o el documento no tiene Argdown, y la convivencia de esta vista con el árbol.

No incluye:

- La generación del Argdown ni de las traducciones (ver `conversion-argdown.md`).
- Cruzar el recorrido de quien explora con las posturas para señalar tensiones o implicaciones.
- Editar los documentos o el Argdown desde el visor.
- La sección «Análisis de la pregunta» del modo Cuestionario, que conserva su comportamiento.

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
- **(RF-14, RF-15)** Al cambiar el visor a inglés, el documento, el Argdown, el diagrama y los textos de la vista aparecen en inglés.
- **(RF-16)** Tras cambiar un documento en Google Drive y regenerar, las tres formas muestran el cambio.
