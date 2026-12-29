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
- **RF-5.** Para generar el Argdown, cada análisis del documento debe confrontar exactamente dos posturas, cada una con al menos una sección «A favor» o «En contra» que tenga contenido. Cualquier otra sección que falte se omite del Argdown sin impedir la conversión. Un análisis con una sola postura se considera incompleto, y uno con tres o más, un recurso y no una dialéctica: ninguno de los dos produce Argdown, la salida lo advierte y el visor sigue mostrando su Markdown.

### Contenido del Argdown

- **RF-6.** Cada postura debe convertirse en un enunciado con su nombre y, si la sección de definiciones la describe, con el texto de esa descripción.
- **RF-7.** Las dos posturas de cada análisis deben quedar marcadas como contrarias entre sí.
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
- **RF-36.** La generación debe producir, en español y en inglés, la vista HTML de cada Argdown con el exportador HTML oficial de Argdown, para la forma Argdown del visor. Solo el fragmento del documento, sin la hoja de estilos de Argdown, bien formado, y con sus enlaces internos apuntando a enunciados y argumentos del mismo fragmento.
- **RF-37.** La generación debe instalar por sí misma las dependencias de Argdown cuando falten o cuando no coincidan con las versiones fijadas en el proyecto, y no debe reinstalarlas en los demás casos.
- **RF-38.** Si las dependencias no se pueden instalar o falta Node, la generación debe terminar con código de error e indicar el motivo. Los datos del árbol y el texto Argdown sí se generan, y los diagramas anteriores se conservan.
- **RF-39.** Si un documento cumple RF-5 pero se queda sin diagrama, la generación debe terminar con código de error y nombrar el documento.
- **RF-24.** Si el mismo argumento aparece en más de un lugar del documento (por ejemplo, en «A favor» de una postura y en «En contra» de la otra), la generación debe advertirlo indicando dónde aparece, sin fusionarlos. Dos argumentos son el mismo cuando su texto completo coincide sin tomar en cuenta formato, acentos, mayúsculas ni espacios repetidos.
- **RF-25.** La conversión debe ignorar todo texto idéntico al contenido de ejemplo de la plantilla vigente (el versículo de ejemplo con su argumentación, réplica y contrarréplica, los enlaces de ejemplo, el título agrupador de ejemplo y los nombres «Idea1» e «Idea 2»). Una postura que solo tenga ese contenido no cuenta como postura.

### Argumentos conjuntos y múltiples

La estructura se marca de forma explícita al inicio del argumento con corchetes escritos a mano: `[Conjunto]` o `[Múltiple]` (en inglés, `[Joint]` o `[Multiple]`; el dueño eligió estos nombres el 2026-12-20). Se siguen aceptando los nombres anteriores, `[Varias conclusiones]` y `[Multiple conclusions]`, y `[Multiple]` sin acento en español. La palabra puede llevar liga a su definición. Google exporta los corchetes escritos a mano con diagonal (`\[Conjunto\]`), así que la marca se lee del texto exportado sin limpiar: solo cuenta si los corchetes vienen con diagonal, al inicio del elemento, con la palabra exacta adentro (ligada o no). Una liga sola, como `[Conjunto](…)`, nunca es marca.

- **RF-31.** Un argumento marcado `[Conjunto]` debe convertirse en una estructura de premisas y conclusión: su texto es la conclusión y cada elemento hijo que no sea réplica es una premisa que solo vale junto con las demás. Una réplica bajo una premisa ataca esa premisa; una réplica bajo el argumento ataca la inferencia.
- **RF-32.** Un argumento marcado `[Múltiple]` debe convertirse en un argumento base que apoya a cada uno de sus elementos hijos (que no sean réplica) como conclusión; cada conclusión apoya o ataca a la postura según su lado. Una réplica bajo una conclusión la ataca; una réplica bajo el argumento ataca la base.

### Títulos del diagrama

El diagrama muestra un título corto por nodo. El texto completo queda en las vistas Argdown y Markdown y en el globo del nodo (al pasar el puntero). Los títulos salen de reglas fijas, sin LLM.

- **RF-33.** El título de cada argumento sale de la primera regla que aplique:
  1. **Título explícito del autor:** `[Título: …]` o `[Title: …]` al inicio del elemento, escrito con corchetes a mano. Va después de «R:» y de una marca de estructura, si las hay. Se aplica la misma regla de corchetes escapados que en las marcas: cuenta solo si Google lo exporta como `\[Título: …\]`. El título se quita del texto del argumento.
  2. **La frase en negritas** con la que empieza el elemento. No cuenta una negrita que solo contiene la cita del versículo.
  3. **En versículos:** la cita, una raya y el comienzo de la argumentación, sin la frase citada; por ejemplo, «Hch 2:38 — El mandato de Pedro integra…». La cita se reconoce al principio del elemento o justo después de la frase citada («“…” (Zac 1:3). …»). Si no hay argumentación, se usa el comienzo de la frase citada.
  4. **En lo demás:** las primeras palabras, cortadas con «…».
- **RF-34.** Las réplicas llevan el prefijo «R:» en su título.
- **RF-35.** Un título derivado no pasa de 60 caracteres. En versículos, la parte de la argumentación no pasa de 45 caracteres después de la cita. El corte se hace en límite de palabra y termina en «…». El título explícito del autor se corta con la misma regla de 60 caracteres. Un título repetido dentro del documento recibe « (2)», « (3)»…

### Pestañas de Google Docs

- **RF-26.** Un documento de Google Docs con una sola pestaña debe sincronizarse igual que siempre.
- **RF-27.** En un documento con varias pestañas, la sincronización debe publicar solo las pestañas marcadas para mostrarse en `scripts/pestanas-documentos.json`, que guarda, por documento y por pestaña, si se muestra o se oculta.
- **RF-28.** Por cada pestaña que no esté en ese archivo, la sincronización debe preguntar en la consola si se muestra o se oculta y guardar la respuesta en el archivo.
- **RF-29.** Sin consola interactiva, una pestaña sin configurar no se pregunta ni se guarda: la primera pestaña del documento se muestra y las demás se ocultan, y la salida avisa qué pestañas quedan pendientes de decidir.
- **RF-30.** Si se muestran varias pestañas de un documento, el Markdown debe indicar dónde empieza cada una, y la conversión debe tratar cada pestaña como un análisis aparte.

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
- Si un documento contiene varios análisis (o varias pestañas publicadas), se convierten los análisis que cumplan RF-5 y se advierte de los demás.
- Un encabezado de más de 90 caracteres, o más adentro que su «A favor» o «En contra», es un argumento y nunca el nombre de una postura.
- «Ideas», «Metáforas», «Ideas o metáforas», «Ideas y metáforas» y «Otros argumentos» son la misma sección (en inglés, «Ideas», «Metaphors», «Ideas or metaphors», «Ideas and metaphors» y «Other arguments»).
- «A favor» y «Argumentos a favor» son la misma sección, igual que «En contra» y «Argumentos en contra» (en inglés, «In favor» y «Arguments in favor», «Against» y «Arguments against»).
- «Versículos», «Bíblicos», «Versículos bíblicos» y «Argumentos bíblicos» son la misma sección (en inglés, «Verses», «Biblical», «Biblical verses», «Bible verses» y «Biblical arguments»).
- Sin marca, cada elemento hijo de un argumento se convierte como argumento propio (ver RF-31 y RF-32 para las marcas).
- El Argdown en inglés (RF-21) se genera de la traducción línea por línea del documento, pero la estructura (secciones, posturas, réplicas, agrupadores, marcas) se decide con la línea original; así tiene exactamente la forma del Argdown en español. Si la traducción no tiene las mismas líneas o pestañas que el original, ese documento se queda sin Argdown en inglés y se informa como advertencia.
- Un documento escrito originalmente en inglés también se convierte, con los nombres de sección de la plantilla en inglés (`_Template_.md`): «In favor», «Against», «Verses», «Ideas or metaphors» / «Ideas and metaphors», «Definition», «Conclusion», «Pending». Su Argdown sale con rótulos en inglés y no se traduce al español: el visor muestra el original en los dos idiomas, igual que su Markdown. El título del bloque en el Markdown es «Dialectical tree in Argdown». (Decisión del dueño del proyecto, 19 de diciembre de 2026.)
- El contenido de ejemplo de la plantilla en inglés se ignora igual que el de la española (RF-25): `<Argumentation>`, `<Rebuttal>`, `<counter-Rebuttal>`, «Title grouping(sub)» y el versículo de ejemplo «Mt 25.10-12», aunque se haya cambiado la versión entre paréntesis o el enlace.
- Una postura que se quedó con el nombre de ejemplo de la plantilla («idea1», «Idea2», «Idea1»…) no está nombrada: ese análisis no produce Argdown y la salida pide nombrarla.
- Si la traducción de un fragmento no está disponible, se conserva en español y la generación no se detiene.

## Criterios de aceptación

- **(RF-1, RF-2)** Un documento con las posturas bajo «Árbol Dialéctico» y otro con ellas en el primer nivel producen la misma estructura de Argdown.
- **(RF-3)** «Definiciónes», «Definiciones» y «Definición» se reconocen igual; «Versiculos» igual que «Versículos».
- **(RF-3)** Un documento con «Argumentos a favor», «ARGUMENTOS EN CONTRA», «Bíblicos» o «Argumentos bíblicos», y «Otros argumentos» produce el mismo análisis que con «A favor», «En contra», «Versículos» e «Ideas y metáforas».
- **(RF-4)** Un documento con sangría irregular y numeración mixta produce el mismo Argdown que su versión limpia.
- **(RF-5)** Un documento con dos posturas, una de ellas solo con «En contra», produce Argdown. Uno con una sola postura, o con tres, no produce Argdown y la salida lo advierte.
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
- **(RF-24)** Un documento con el mismo argumento en «A favor» de una postura y en «En contra» de la otra produce una advertencia que nombra ambos lugares, y el Argdown conserva los dos argumentos.
- **(RF-25)** Un documento igual a la plantilla sin llenar no produce Argdown; una réplica idéntica a la réplica de ejemplo no aparece en el Argdown.
- **(RF-33, RF-34, RF-35)** Un versículo con `\[Título: El mandato de Pedro\]` tiene ese título en el Argdown, y la marca ya no aparece en su texto. Una réplica con `\[Title: …\]` se titula «R: …». Un elemento que empieza en negritas se titula con esa frase. Un versículo sin título se titula «cita — comienzo de la argumentación…», y un texto largo, con sus primeras palabras y «…». Con solo una liga (`[Título](…)`) no hay título explícito.
- **(Inglés original)** Un documento escrito en inglés con la plantilla en inglés produce Argdown con rótulos en inglés, el mismo para los dos idiomas, sin el versículo ni la réplica de ejemplo de la plantilla; uno cuyas posturas siguen llamándose «idea1» e «Idea2» no produce Argdown.
- **(RF-31)** Un argumento `\[Conjunto\]` con dos hijos produce una estructura de dos premisas y su conclusión; una réplica bajo la primera premisa la ataca y una réplica bajo el argumento ataca la inferencia. Con la palabra ligada (`\[[Conjunto](…)\]`) se obtiene lo mismo; con solo la liga (`[Conjunto](…)`) no hay estructura.
- **(RF-32)** Un argumento `\[Múltiple\]` con dos hijos produce un argumento que apoya a dos conclusiones, y cada conclusión apoya a la postura.
- **(RF-26)** Un documento de una sola pestaña se exporta igual que antes del cambio.
- **(RF-27)** Un documento con una pestaña marcada para ocultarse no contiene el texto de esa pestaña en su Markdown.
- **(RF-28)** Al sincronizar en una terminal un documento con una pestaña nueva, se pregunta por ella y la respuesta queda en `scripts/pestanas-documentos.json`; en la siguiente sincronización ya no se pregunta.
- **(RF-29)** Al sincronizar sin consola, la pestaña nueva no se pregunta, el archivo no cambia, se publica solo la primera pestaña y la salida nombra las pendientes.
- **(RF-30)** Un documento con dos pestañas publicadas, cada una con un análisis de dos posturas, produce un Argdown con los dos análisis.
- **(RF-36)** Cada documento con Argdown trae su vista HTML en los dos idiomas: empieza con `<div class="argdown">`, no contiene `<head>`, `<link>`, `<style>` ni `<script>`, cada etiqueta se cierra en orden y todo enlace `#id` apunta a un id del fragmento.
- **(RF-37)** En un clon nuevo con Node, la primera generación instala las dependencias y produce los diagramas; la segunda no instala nada. Si cambian las versiones fijadas, la siguiente generación las vuelve a instalar.
- **(RF-38)** Sin Node, o sin conexión y sin las dependencias, `arbol.ps1` y `run.ps1` terminan con código distinto de 0, muestran el motivo y no muestran «Listo».
- **(RF-39)** Un documento con dos posturas cuyo diagrama no se produce hace que la generación termine con código distinto de 0 y aparece nombrado en una línea de error.
- **(RNF-1)** Todos los Argdown generados pasan el analizador de Argdown sin errores.
