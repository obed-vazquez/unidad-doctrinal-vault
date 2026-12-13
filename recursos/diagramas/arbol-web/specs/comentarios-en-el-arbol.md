# Comentarios en el árbol

## Objetivo

Permitir que quien edita el documento del árbol oculte temporalmente una línea, una rama o una raíz completa sin borrarla.

## Alcance

Incluye los comentarios `<!-- … -->` escritos en la sección del árbol del documento fuente. No incluye comentarios escritos desde el visor ni la conservación de los comentarios en el Markdown que exporta el modo Edición.

## Requisitos

- **RF-1.** Todo lo que esté entre `<!--` y `-->` dentro de la sección del árbol debe quedar fuera de los datos generados, ocupe una o varias líneas.
- **RF-2.** El texto que quede fuera del comentario en la misma línea debe leerse como si el comentario no existiera.
- **RF-3.** Las líneas no comentadas deben conservar el número de línea que tienen en el documento.
- **RF-4.** Si un comentario no se cierra, la generación debe detenerse con un error que indique la línea donde se abrió, sin reemplazar los datos anteriores.

## Reglas y casos límite

- Un encabezado dentro de un comentario no termina la sección del árbol.
- Si se comenta una respuesta, también debe comentarse la rama que cuelga de ella.

## Criterios de aceptación

`scripts/prueba_comentarios_arbol.py` comprueba:

- **(RF-1)** Una rama comentada en varias líneas y una línea comentada por completo no aparecen entre las líneas leídas.
- **(RF-2)** Una respuesta con un comentario en medio se lee sin él.
- **(RF-3)** La línea que sigue a un comentario de varias líneas conserva su número.
- **(RF-4)** Un comentario sin cerrar produce un error con el número de la línea donde se abrió.
