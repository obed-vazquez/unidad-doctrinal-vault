# Eventos de la línea del tiempo en el árbol

Estado: en curso (rama `analisis-profundo-argdown`). Todavía no hay ligas en
`recursos/posturas-creencias.md`: las coincidencias propuestas esperan la
revisión del dueño del documento.

## Propósito

Una pregunta o postura del árbol puede tener relación histórica con un evento
de la línea del tiempo bíblica (scripture-timeline, https://timeline.whiteweb.mx):
un concilio que la definió o la condenó, el documento que la formuló. El panel
de análisis profundo muestra esos eventos y lleva a la línea del tiempo.

## Requisitos

- **RF-E1. Liga en el documento fuente.** En `posturas-creencias.md` una
  pregunta o una postura puede llevar `{ [[evento:<id>]] }`, con el id fijo del
  evento en scripture-timeline (`src/app/data/timeline.data.ts`). Puede ir sola
  o junto a tradiciones o notas en el mismo grupo (`{Bautistas, [[evento:kehukee]]}`).
  No acepta mayúsculas distintas como ids distintos.
- **RF-E2. No es nota, tradición ni texto.** El convertidor no la cuenta como
  tradición ni como wikilink a una nota, y no aparece en el texto visible. Se
  guarda en `timeline_events` (lista de ids, en orden y sin repetir) de la
  pregunta o la postura; en una postura se juntan todas sus apariciones.
- **RF-E3. Datos del evento.** Al regenerar (`arbol.ps1`),
  `scripts/eventos_timeline.py` lee la línea del tiempo (carpeta hermana
  `../scripture-timeline` o la variable `SCRIPTURE_TIMELINE`) y escribe en
  `datos/eventos-timeline.cache.js` el año (o `yearText`), el título y la
  descripción corta en español e inglés (`timeline.en.ts`; sin traducción se usa
  el español), y la URL del evento. Solo los eventos ligados.
- **RF-E4. Avisos.** Un id que no existe en la línea del tiempo se avisa con la
  pregunta o postura que lo usa, y no entra al caché. Sin la carpeta de la
  línea del tiempo se conserva el caché anterior y se avisa.
- **RF-E5. Panel.** En el panel de análisis profundo, la sección «En la línea
  del tiempo» («On the timeline») muestra una tarjeta por evento (año, título,
  descripción corta) con el botón «Ver en la línea del tiempo ↗», que abre
  `https://timeline.whiteweb.mx/#/timeline?event=<id>` (más `&lang=en` en
  inglés) en otra pestaña. Va antes de «Recursos para profundizar», haya o no
  documento de análisis. Sin eventos no se muestra.
- **RF-E6. Sugerencias.** `python scripts/eventos_timeline.py --sugerir` lista
  candidatos (el título del evento aparece en el texto de la pregunta o postura,
  o en el documento ligado). Es solo un reporte: no escribe nada. El
  emparejamiento final lo decide el dueño del documento.

## Criterios de aceptación

- `scripts/prueba_eventos_timeline.py` pasa: lectura de ids, no se confunde con
  tradiciones ni wikilinks, lectura de eventos es/en, avisos de ids
  desconocidos, caché conservado sin la línea del tiempo, sugerencias.
- Sin ligas en el documento, el convertidor produce los mismos datos que antes
  (solo agrega `timeline_events: []`).
- Con una liga, el panel muestra la tarjeta en español y en inglés, y el botón
  abre el evento en la línea del tiempo.
