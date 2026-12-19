# Conversión de los documentos de análisis a Argdown

## Objetivo

Generar, a partir de los documentos de análisis de la documentación de Unidad Doctrinal, la representación en Argdown de su argumentación dialéctica, y las versiones en inglés de los documentos y del Argdown, para que el visor las muestre en la vista «Análisis profundo» (ver `analisis-profundo.md`).

## Alcance

Incluye la lectura de los documentos de análisis sincronizados desde Google Drive, su conversión a Argdown, la inserción del Argdown en el Markdown del documento, las traducciones al inglés y el informe de los documentos que no se pudieron convertir.

No incluye corregir los documentos que no siguen la plantilla, ni la forma en que el visor muestra el resultado.

## Requisitos

### Estructura reconocida

- **RF-1.** La conversión debe reconocer cada sección por su nombre y no por su nivel de encabezado ni por su número.
- **RF-2.** La conversión debe reconocer las secciones de cada postura tanto en el primer nivel del documento como dentro de una sección que las agrupe (como «Árbol Dialéctico» o «Argumentos»).
- **RF-3.** La conversión debe reconocer los nombres de sección sin distinguir mayúsculas, acentos ni singular o plural (por ejemplo, «Definición», «Definiciones» y «Definiciónes»; «Versículos» y «Versiculos»).
- **RF-4.** La conversión debe reconocer la estructura aunque la exportación de Google Docs traiga sangría irregular o mezcle numeraciones (`1.` y `1)`).
- **RF-5.** Para generar el Argdown, el documento solo debe necesitar al menos una postura con una sección «A favor» o «En contra» que tenga contenido. Cualquier otra sección que falte se omite del Argdown sin impedir la conversión.

### Contenido del Argdown

- **RF-6.** Cada postura debe convertirse en un enunciado con su nombre y, si la sección de definiciones la describe, con el texto de esa descripción.
- **RF-7.** Si el documento analiza dos o más posturas, deben quedar marcadas como contrarias entre sí.
- **RF-8.** Cada elemento de «A favor» de una postura debe convertirse en un argumento que la apoya, y cada elemento de «En contra» en un argumento que la ataca.
- **RF-9.** Cada argumento debe conservar si viene de «Versículos» o de «Ideas o metáforas», la cita bíblica con su enlace cuando la tenga, y su argumentación.
- **RF-10.** Cada réplica (`R:`) debe convertirse en un argumento que ataca al argumento que replica, y cada contrarréplica en uno que ataca a la réplica, a cualquier profundidad.
- **RF-11.** Cada réplica escrita bajo la definición de una postura debe convertirse en un argumento que ataca a esa postura.
- **RF-12.** Cada título agrupador dentro de «A favor» o «En contra» debe convertirse en un grupo que contiene los argumentos que agrupa.
- **RF-13.** La sección de conclusiones («Conclusiones», «Conclusiones del Análisis» o «Conclusiones Provisionales del Análisis») debe convertirse en la resolución del análisis, con su texto o con su enlace si solo es un enlace. Si el documento no la tiene, el Argdown debe indicar que todavía no hay resolución.

### Documentos y generación

- **RF-14.** El Markdown generado de cada documento convertido debe contener su Argdown como un bloque de código de tipo `argdown`.
- **RF-15.** La conversión debe leer los documentos de análisis de la carpeta `apologética/` y también de `dialéctica/`.
- **RF-16.** La conversión debe ignorar las plantillas de «Procesos Análisis de Doctrinas» y sus copias.
- **RF-17.** Un documento que no cumpla RF-5 no debe producir un Argdown incompleto. La generación debe omitirlo e informar por qué.
- **RF-18.** Si un documento no se puede convertir, la generación debe continuar con los demás.
- **RF-19.** La conversión debe correr como parte de la generación del árbol, desde `arbol.ps1` y `run.ps1`, junto con el convertidor actual.

### Traducción

- **RF-20.** La generación debe producir la versión en inglés de cada documento vinculado desde el árbol.
- **RF-21.** La generación debe producir la versión en inglés de cada Argdown, con la misma estructura y con sus enunciados, argumentos y grupos traducidos.
- **RF-22.** La generación debe reutilizar las traducciones ya guardadas y mandar al traductor automático solo los fragmentos nuevos o modificados, nunca el documento completo.
- **RF-23.** Las traducciones guardadas deben quedar en el repositorio, para que una generación sin conexión reutilice todas las existentes.

### No funcionales

- **RNF-1.** Todo Argdown generado, en español y en inglés, debe ser válido según el analizador de Argdown, sin errores.

## Reglas y casos límite

- El texto de ejemplo que deja la plantilla (como `<Argumentación>`, `<Réplica>` o `<Contraréplica>`) no es contenido: no debe aparecer en el Argdown.
- Un elemento vacío (solo número, sin texto) no produce argumento.
- Un enlace interno roto del documento (marcadores de Google Docs) no detiene la conversión; el texto del enlace se conserva.
- Las imágenes del documento no aparecen en el Argdown.
- Si un documento contiene varios análisis, se convierten todas las posturas que cumplan RF-5.
- Si la traducción de un fragmento no está disponible, se conserva en español y la generación no se detiene.

## Criterios de aceptación

- **(RF-1, RF-2)** Un documento con las posturas bajo «Árbol Dialéctico» y otro con ellas en el primer nivel producen la misma estructura de Argdown.
- **(RF-3)** «Definiciónes», «Definiciones» y «Definición» se reconocen igual; «Versiculos» igual que «Versículos».
- **(RF-4)** Un documento con sangría irregular y numeración mixta produce el mismo Argdown que su versión limpia.
- **(RF-5)** Un documento con una sola postura y solo «En contra» produce Argdown.
- **(RF-6, RF-7)** El Argdown de un documento de prueba con dos posturas contiene dos enunciados con su nombre y el texto de su definición, marcados como contrarios.
- **(RF-8)** En ese Argdown, los argumentos de «A favor» apoyan a su postura y los de «En contra» la atacan.
- **(RF-9)** Un argumento de «Versículos» con cita conserva la cita, su enlace y su origen; uno de «Ideas o metáforas» conserva su origen.
- **(RF-10)** Una réplica con contrarréplicas hasta el tercer nivel produce tres argumentos, cada uno atacando al anterior.
- **(RF-11)** Una réplica bajo la definición de una postura produce un argumento que ataca a esa postura.
- **(RF-12)** Un título agrupador produce un grupo con sus argumentos dentro.
- **(RF-13)** Un documento con conclusiones produce la resolución; uno sin ellas produce el aviso de que no hay resolución.
- **(RF-14)** El Markdown generado de un documento convertido contiene un bloque `argdown` con su Argdown.
- **(RF-15)** Un documento de prueba en `dialéctica/` se convierte igual que uno en `apologética/`.
- **(RF-16)** Las plantillas y los archivos «Copy of …» de plantillas no producen Argdown.
- **(RF-17)** Un documento sin ninguna sección «A favor» ni «En contra» no produce Argdown, y la salida de la generación lo informa.
- **(RF-18)** Con un documento inválido entre varios válidos, los válidos se convierten.
- **(RF-19)** Al correr `arbol.ps1` o `run.ps1`, se generan los Argdown junto con los datos del árbol.
- **(RF-20)** Cada documento vinculado desde el árbol tiene su versión en inglés.
- **(RF-21)** Cada Argdown en español tiene su versión en inglés con la misma estructura.
- **(RF-22)** Al modificar un párrafo de un documento ya traducido y regenerar, solo ese fragmento se manda al traductor automático.
- **(RF-23)** Sin conexión, una regeneración sin cambios en los documentos produce las mismas versiones en inglés.
- **(RNF-1)** Todos los Argdown generados pasan el analizador de Argdown sin errores.
