# Especificación: Traducciones del árbol

## 1. Objetivo

Que quien consulte el árbol en español o en inglés encuentre cada postura y tradición con el nombre con el que se conoce en ese idioma, y que las preguntas y aclaraciones en inglés signifiquen lo mismo que en español.

## 2. Alcance

**Incluye:**
- La traducción al inglés de las preguntas formales y coloquiales, las respuestas, las aclaraciones, las posturas con nombre y las tradiciones de `posturas-creencias.md`.
- Los nombres en español de posturas y tradiciones que provienen de otro idioma.

**No incluye:**
- Los textos de la interfaz del visor (botones, menús y mensajes).
- Los textos que el usuario crea o cambia en el modo Edición.
- Las definiciones obtenidas de Wikipedia.
- Las notas enlazadas.

## 3. Requisitos

### Contenido

- **RF-1.** Todos los textos del alcance deben tener traducción al inglés.
- **RF-2.** Cada pregunta, respuesta y aclaración en inglés debe conservar el significado del español. Ante la misma creencia, la respuesta a una pregunta debe ser la misma en los dos idiomas.
- **RF-3.** Las preguntas en inglés deben estar redactadas como preguntas.

### Nombres

- **RF-4.** Si una iglesia u organización usa un nombre oficial en el idioma de destino, para sí misma o para una doctrina propia, se debe usar ese nombre, aunque no sea la traducción literal.
- **RF-5.** Si no hay un nombre oficial, se debe usar el término establecido en el idioma de destino. Si tampoco lo hay, se debe traducir el significado según el contexto del árbol.
- **RF-6.** *Fundamento Último* se debe traducir siempre como *Ultimate Ground*.
- **RF-7.** En los nombres de posturas, «Postura» no se debe traducir como *Posture*.
- **RF-8.** Los nombres de las escuelas y doctrinas de la India se deben escribir en inglés sin signos diacríticos.
- **RF-9.** Dos posturas distintas no deben tener el mismo nombre en inglés. Lo mismo aplica a las tradiciones.
- **RF-10.** La traducción del nombre de una postura debe conservar las marcas `*` (término sugerido) y `?` (nombre dudoso).

### Actualización

- **RF-11.** Al regenerar el árbol, las traducciones corregidas se deben conservar mientras no cambie su texto en español.
- **RF-12.** Al regenerar el árbol, los textos nuevos o modificados en español se deben traducir automáticamente. Esas traducciones se deben revisar conforme a esta especificación antes de publicarlas.

## 4. Reglas y casos límite

- **Sinónimos con el mismo nombre en inglés:** el nombre se escribe una sola vez. Ejemplo: «Monotelitismo / monotelismo» es *Monothelitism*.
- **Expresiones en latín:** se conservan. Ejemplos: *Sola Scriptura* y *Creatio ex materia*.
- **Traducción automática no disponible:** se muestra el texto en español, nunca una traducción incompleta.

Ejemplos de RF-4 y RF-5:

| Español | Inglés | Traducción incorrecta |
|---|---|---|
| Bautistas Libres | Free Will Baptists | Free Baptists |
| Progreso eterno\* | Eternal progression\* | Eternal progress\* |
| Ortodoxia oriental (no calcedonense) | Oriental Orthodoxy (non-Chalcedonian) | Eastern Orthodoxy (non-Chalcedonian) |
| Pecado original | Original Sin | Fall of man |
| Motor inmóvil | Unmoved mover | Stationary motor |

## 5. Criterios de aceptación

- **CA-1 (RF-1).** En inglés, ningún texto del alcance aparece sin traducir. Los nombres que se escriben igual en los dos idiomas, como *Iglesia ni Cristo*, cuentan como traducidos.
- **CA-2 (RF-2).** Al comparar cada texto en los dos idiomas, ninguno cambia el sentido de la pregunta, la respuesta o la aclaración. En particular, se conservan las negaciones y las relaciones entre las partes. Ejemplo: «¿Al morir un niño, va a un lugar diferente al cielo?» pregunta por un lugar que no es el cielo, no por un lugar dentro de él.
- **CA-3 (RF-3).** Todas las preguntas en inglés terminan con signo de interrogación y tienen la estructura de una pregunta.
- **CA-4 (RF-4).** Cada nombre oficial coincide con el que usa la organización en sus publicaciones en ese idioma.
- **CA-5 (RF-5).** Cada término establecido aparece con ese significado en fuentes de referencia del idioma de destino. Los demás nombres expresan el significado que la postura tiene en el árbol.
- **CA-6 (RF-6).** En los textos en inglés, *Fundamento Último* no tiene ninguna otra traducción.
- **CA-7 (RF-7).** Ningún nombre de postura en inglés contiene la palabra *Posture*.
- **CA-8 (RF-8).** Ningún nombre en inglés de una escuela o doctrina de la India tiene signos diacríticos.
- **CA-9 (RF-9).** No hay nombres en inglés repetidos entre las posturas con nombre ni entre las tradiciones.
- **CA-10 (RF-10).** Cada nombre de postura tiene las mismas marcas `*` y `?` en los dos idiomas.
- **CA-11 (RF-11).** Después de corregir una traducción y regenerar el árbol sin cambiar su texto en español, se conserva la corrección.
- **CA-12 (RF-12).** Después de cambiar un texto en español y regenerar el árbol, aparece una traducción de ese texto nuevo. Antes de publicarla, se comprueba con los demás criterios de esta sección.
