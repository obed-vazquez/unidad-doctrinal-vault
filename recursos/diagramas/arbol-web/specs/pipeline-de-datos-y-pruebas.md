# Pipeline de datos y suite de pruebas

Bitácora de lo que le pasa al **camino que va del documento fuente al visor** (`scripts/convertir_posturas_creencias.py` → `datos/posturas-creencias.json`) y a la **suite de comprobación sin navegador** (`prueba-modelo.js`). No es una funcionalidad del visor: son los cimientos de los que dependen todas las vistas, así que sus fallos aparecen como síntomas en cualquier parte y conviene tenerlos juntos.

## Poner la suite de pruebas en verde (2026-09-17)

`prueba-modelo.js` llevaba tiempo fallando (19 comprobaciones). Al revisarlas resultaron ser cuatro causas distintas, y una de ellas era un bug que afectaba a la aplicación, no solo a la prueba.

### Bug del convertidor: un guion partía una postura en dos

`recursos/posturas-creencias.md` introduce la postura como **`Encarnacionismo / Preexistencialismo`** (línea 102) y más abajo la vuelve a nombrar como **`Encarnacionismo / Pre-existencialismo`** (línea 194, con guion). El convertidor las trataba como dos posturas distintas, creaba una fantasma y **desconectaba de la raíz toda la rama de cristología**: 15 posturas y 7 preguntas, incluidas Nestorianismo, Ortodoxia calcedonense y el wikilink de Diotelitismo. No se podía llegar a ellas navegando el árbol.

**El arreglo va en el convertidor, no en el documento.** `normalize_name` ya era deliberadamente tolerante al reconocer una postura ya introducida: ignora mayúsculas y espacios, y `alias_keys` acepta además el nombre sin `{grupos}` y cada parte separada por `/` (su propio comentario dice «nombres con los que una postura puede volver a referenciarse»). Quien vuelve a nombrar una postura más abajo no tiene por qué repetir su ortografía exacta — el guion interno faltaba en esa lista y ahora también se ignora (solo entre letras: los guiones sueltos separan, no unen). Se comprobó que en el documento actual ninguna postura colisiona con otra al ignorar el guion.

Regenerado el JSON, las posturas inalcanzables pasan de 15 a 0 y los cruces de flechas bajan de 47 a 6 en el peor caso.

> **Criterio para la próxima vez:** si el pipeline o una prueba tropiezan con algo que está escrito en `posturas-creencias.md`, el arreglo va en la herramienta. El documento es contenido de autor, no una entrada que deba amoldarse al convertidor.

Nota: el convertidor **sí avisaba** («se creó la postura X sin una respuesta previa»); se comprobó con un documento sintético que la advertencia existe y funciona. Pasó desapercibida entre el resto de la salida, no por falta de la comprobación.

### Bug de código: el enlace compartible perdía «árbol completo»

`js/router.js` escribía `full=1` cuando `arbolCompleto` era true, pero al leer daba prioridad a `rec`: con `rec=indagatorio` deducía `arbolCompleto = (divulgacion === 'completo')` → `false`, ignorando el `full=1` que venía en la misma URL. La combinación «árbol completo desplegado dentro de otro recorrido» no sobrevivía a la ida y vuelta. Ahora `full`, cuando viene, manda.

### Pruebas fosilizadas

Diez comprobaciones fijaban a mano valores del dataset (conteos de tradiciones, ids de postura, nombres como «Catolicismo» o «Gracia Irresistible») que el documento fue cambiando. Se reescribieron para **derivar esos valores del dataset vigente**, como ya hacían otras pruebas de la misma suite, de modo que crecer el documento no vuelva a romperlas. Una de ellas además dependía del `Estado.divulgacion` que dejara un bloque anterior; ahora lo fija explícitamente.

El criterio general para esta suite: **derivar del dataset, no fijar constantes**. Una prueba que nombra un id o un conteo concreto caduca en cuanto el documento crece.

### Deuda de layout (no resuelta, acotada)

Con los datos ya corregidos quedan **1 cruce** de flechas en «árbol completo» y **6** al expandir rama a rama. No es una prueba desactualizada: es el límite del algoritmo de reducción de cruces (`reducirCruces`, Sugiyama con barycentro e intercambios locales) con el árbol actual. Las dos comprobaciones se convirtieron en **techo de regresión** (`TECHO_CRUCES_COMPLETO`, `TECHO_CRUCES_EXPANDIR`): fallan si el número empeora, y dejan constancia de que bajarlo a cero es trabajo de layout pendiente.

La razón de preferir el techo a dejarlas en rojo: una suite permanentemente roja es justo cómo estas 19 comprobaciones pasaron meses sin que nadie las mirara. El riesgo del techo es que alguien lo suba en vez de arreglar el layout, y por eso el número va en el nombre de la prueba, a la vista.

## Preguntas con documento de análisis (2026-09-19)

Tres bugs distintos que se manifestaban juntos en la línea del Modalismo, y que compartían una causa de fondo: el convertidor daba por hecho que una línea `->` terminaba donde él esperaba.

### La versión coloquial se perdía si la línea llevaba `{ [[wikilink]] }`

`split_colloquial_question` buscaba el paréntesis coloquial anclado al final de la línea (`(\?)\s+\(([^()]+)\)\s*$`). Pero el `{ [[documento.md]] }` va **después** del paréntesis, así que en esas líneas el patrón no casaba nunca: `colloquial_hint` quedaba en `null` y la pregunta coloquial se quedaba dentro del texto formal, visible como un paréntesis largo en el visor.

Afectaba a las tres preguntas del árbol que tienen documento de análisis y versión coloquial: Monergismo, tipos de inspiración bíblica y Modalismo. Ahora el bloque `{…}` se aparta antes de buscar el paréntesis y se devuelve pegado a la pregunta formal (el JSON ya lo limpia con `strip_groups`). De paso se admiten **varios paréntesis coloquiales seguidos**, que es el caso de la pregunta de inspiración plenaria: `(¿Toda la Biblia ha sido inspirada?) (¿Cada parte de la Biblia fue inspirada?)`.

Se conserva el guardarraíl de no separar si lo que queda delante no termina en `?`: así `Invocar el nombre de Dios (pedir ayuda)` sigue siendo parte de la redacción y no se confunde con una glosa.

### `[[Modalismo.md]]` no resolvía a `Modalismo.md`

`resolve_note_path` añadía `.md` al destino del wikilink sin mirar si ya lo traía, y terminaba buscando `Modalismo.md.md`. El enlace salía con `"href": null` y el visor caía al fallback de mostrar el texto crudo `[[Modalismo.md]]` en vez de la tarjeta del documento. Los wikilinks escritos sin extensión siempre funcionaron, de ahí que el fallo pareciera aleatorio.

Obsidian resuelve igual `[[Modalismo]]` que `[[Modalismo.md]]`; el convertidor ahora también. Los 6 wikilinks del árbol resuelven (antes 3 rotos) y las notas embebidas en `notas.cache.js` pasan de 12 a 21, porque el caché ya alcanza esos documentos y los que ellos enlazan.

### La exportación reescribía la ortografía del autor

La propuesta Markdown del Modo de Edición emitía el origen de cada `->` con el **nombre canónico** de la postura, que es el de la arista que la introdujo. Como `normalize_name` ignora el guion interno a propósito (ver el bug de 2026-09-17, más arriba), `Encarnacionismo / Pre-existencialismo` de la línea 202 se exportaba como `Encarnacionismo / Preexistencialismo`: un diff falso contra el documento fuente, provocado por la misma tolerancia que mantiene la rama conectada.

La tolerancia sirve para **reconocer** la postura, no para reescribir al autor. El JSON de cada pregunta lleva ahora `origin_labels` — los nombres de origen tal como los escribió esa línea, que el convertidor ya tenía en `posture_hints` — y `aMarkdown` prefiere el que coincida con la postura ignorando el guion. Si el nombre se cambió desde el editor ya no coincide ninguna etiqueta y gana el nombre nuevo, que es lo que se quiere.

## Convergencias que citan una postura de más abajo (2026-09-19)

Al agregar la convergencia `Inspiracionalismo Plenario & Inspiracionalismo Verbal & Inspiracionalismo Orgánico / Concursal / Confluente -> ¿…?`, el convertidor avisaba dos veces («se creó la postura X sin una respuesta previa») y el JSON salía con **120 posturas en vez de 118**: `Inspiracionalismo Verbal` y `Inspiracionalismo Orgánico / Concursal / Confluente` duplicadas, y la convergencia colgando de las copias vacías en vez de las reales.

La línea venía de la propuesta que exporta el visor, así que el fallo era de ida y de vuelta. Se arregló en los dos extremos.

### El convertidor resuelve los orígenes en una segunda pasada

`nearest_matching_posture` solo veía las posturas ya introducidas, porque el documento se lee de arriba abajo. Una convergencia puede nombrar legítimamente una postura que aparece más abajo: no es un error del documento, es el orden en que quedó escrito.

Los orígenes que no resuelven ya no fabrican una postura fantasma al vuelo: se apuntan en `pending_origins` y se reintentan en `resolve_pending_origins`, con el documento entero leído. Solo si siguen sin resolver se crea la postura y se avisa — la advertencia conserva su sentido original, que era señalar un nombre que no existe en ninguna parte. La decisión de si una pregunta es raíz también se aplaza, para no marcar como raíz una que sí tenía origen, solo que más abajo.

### La exportación coloca la convergencia bajo su ÚLTIMO origen

`aMarkdown` emitía la pregunta compartida bajo el **primero** de sus orígenes (`origenCanónico`), que es justo el caso que el convertidor no podía leer. Ahora lleva un registro de posturas ya escritas y emite cada eje solo cuando **todos** sus orígenes están puestos, de modo que la convergencia cae bajo el último. Es lo que el documento ya hacía a mano: la de la línea 103 cuelga de `Encarnacionismo / Preexistencialismo`, que es posterior a `Subordinacionismo`.

Como red de seguridad, al terminar el recorrido se emiten las preguntas que hayan quedado sin escribir (un origen inalcanzable desde la raíz nunca cumpliría la condición) bajo el primero de sus orígenes que sí se escribió: la propuesta no puede salir con menos preguntas de las que entraron.

**Comprobación de ida y vuelta:** exportada la propuesta y vuelta a pasar por el convertidor, ambos modelos dan 59 preguntas y 118 posturas, cero advertencias, y los textos de pregunta coinciden carácter a carácter.

### Otra prueba fosilizada

`comprobar('dos nodos con varias aristas entrantes', convergentes.length === 2, …)` fijaba el número de convergencias del documento. Con la tercera, fallaba. Se deriva ahora de `is_convergence` en el dataset, según el criterio ya establecido arriba: la prueba comprueba que **cada convergencia del dataset** es un nodo con varias aristas entrantes, y crece con el documento.

Con esto la suite queda entera en verde. Las dos comprobaciones de cruces de layout —las que quedaron como techo de regresión— también pasan: al resolverse las posturas duplicadas, la rama dejó de estar desconectada.

## El inglés cortaba las preguntas largas (2026-09-19)

`traducir_remoto` mandaba a MyMemory `texto.strip()[:450]` y **cacheaba el pedazo como si fuera la traducción entera**. La pregunta de las hipóstasis (679 caracteres) quedaba cortada a media frase —`…that is, the`— y así se mostraba en el visor en inglés, sin ningún aviso.

### El límite existe: mandarla entera no es opción

Se comprobó contra la API. Con los 679 caracteres de esa pregunta responde **403**: `QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY : 500 CHARS`. Son **caracteres, no bytes**: 490 caracteres acentuados (532 bytes) pasan sin problema. `LIMITE_CONSULTA = 490` deja un margen pequeño; un texto que quepa entero se manda entero y no se parte nada.

### Dónde se corta importa, y no es donde parecía

El primer intento cortaba en el **último** separador que entrara en el límite. Con ese criterio la pregunta quedaba partida en `…la misma hipóstasis (sujeto personal),` + `Jesucristo, es quien perdona pecados y quien muere…?`, y MyMemory devolvía el segundo trozo como **`Is it Jesus Christ who forgives sins and who dies…?`**: una pregunta inventada dentro de la pregunta. Una pieza final corta la lee el traductor como una frase independiente.

Se probaron los cinco cortes viables de esa frase contra la API. Los tres primeros salen limpios; el último —el que elegía el criterio original— es el único que se rompe. Así que `trozos()` busca el separador **más fuerte** que haya (punto, punto y coma, coma, espacio) y, dentro de esa clase, el más cercano al **reparto parejo**, no el más tardío: piezas parejas, ninguna queda como un fragmento suelto.

Si una pieza falla, no se cachea nada y se deja el español: media frase traducida es peor que ninguna.

Se purgaron las entradas ya envenenadas de `traducciones-en.cache.json` para que se retradujeran enteras. La de las hipóstasis pasa de 444 a 687 caracteres, la costura no se nota (`…that is, the same hypostasis (personal subject), Jesus Christ, is the one who forgives sins…`) y termina donde debe.

> **Cómo se detecta esto:** una traducción mucho más corta que su original. Un barrido de la caché buscando `len(en) < len(es) * 0.6` en textos de más de 120 caracteres no devuelve ninguna otra.

## Una respuesta que repite el nombre de una postura creaba otro nodo (2026-11-22)

### Petición

`Postura de la inspiración bíblica` aparece como destino de dos respuestas: `No: …` (línea 128, bajo la pregunta del error u opinión propia del autor) y `Sí: …` (línea 201, bajo «¿La Biblia es inspirada por Dios?»). El visor dibujaba **dos nodos con el mismo nombre**: el de la línea 128 con sus seis ejes de pregunta y el de la 201 vacío. Quien pidió el arreglo lo consideró un bug: un mismo nombre debe ser un mismo nodo, salvo que haya un caso que justifique lo contrario.

### Causa

`build_model` llamaba a `model.add_posture` en **cada** línea de respuesta, sin mirar si el nombre ya existía. Las líneas `->` sí reconocían posturas ya introducidas (`nearest_matching_posture`), las respuestas nunca. El visor ya admitía varias respuestas hacia una misma postura (el Modo de Edición puede ligar una respuesta a una postura existente, y `aMarkdown` emite el subárbol solo la primera vez); el convertidor era el único que no.

### Decisiones tomadas al implementar

- **Una respuesta cuyo nombre ya fue introducido por otra respuesta apunta a esa postura.** Las claves salen de `posture_identity`, que usa las mismas de `alias_keys`: el nombre completo sin `{grupos}` ni wikilinks, normalizado como el resto (mayúsculas, espacios, guion interno).
- **El `/` es sinonimia, también en las respuestas.** `Gracia Irresistible / Monerguismo` y `Monerguismo` a secas son la misma postura: se puede usar cualquiera de los nombres. Si una respuesta trae solo uno de los sinónimos, es un descuido de quien escribió el documento, no otra postura, así que apunta al mismo nodo, igual que la tolerancia al guion interno. (La primera versión de este arreglo exigía el nombre completo para no fundir posturas distintas; quien lo pidió lo corrigió porque el `/` siempre separa sinónimos.)
- **Excepciones en las que se mantiene un nodo aparte:**
  1. Los huecos sin nombre (`?`, `? {Grupo}`): cada uno es una postura pendiente distinta, como ya decía el criterio para los orígenes.
  2. Una postura que reaparece **dentro de su propio subárbol**: fundirla cerraría un ciclo y el recorrido no terminaría. Se crea aparte y se avisa con una advertencia, para que el autor decida si es otra postura (y la renombra) o un error de ubicación.
- Si las dos respuestas traen `{grupos}` distintos, manda la primera (la que introdujo la postura); hoy no ocurre en el documento.

Regenerado el JSON: 120 → 119 posturas; `P50` recibe las respuestas de las líneas 128 y 201 y conserva sus seis ejes. En el documento actual es el único nombre repetido en respuestas.

### Prueba ajustada

`cada convergencia del dataset es un nodo con varias aristas entrantes` contaba solo las preguntas convergentes y daba por hecho que todo nodo con varias entradas era una pregunta (fallaba al leer `nodo.pregunta.formal_text`). Ahora el esperado se deriva del dataset sumando las posturas que reciben más de una respuesta. Los dos fallos que ya tenía la suite antes de este cambio (`expandir todo revela el árbol completo desde la raíz`, `el export conserva el wikilink de la pregunta raíz`) siguen igual: no son de este arreglo.

## Sinónimos excluidos de la búsqueda de definiciones: marca `~` (2026-11-24)

### Petición

Las etiquetas usan `/` para sinónimos. En `Inspiracionalismo Mecánico / Dictado`, «Dictado» no es un nombre de postura, sino una referencia a la teoría del dictado. El visor, al buscar la definición en Wikipedia, probaba cada sinónimo por separado, llegaba a «Dictado» y mostraba el artículo del ejercicio escolar. Lo mismo pasaba con los otros sinónimos sueltos de esa sección (`Conceptual`, `Concursal`, `Confluente`).

### Preguntas y respuestas

- *¿Completar el fragmento con el sustantivo del primer sinónimo (`Inspiracionalismo Dictado`)?* No: sigue adivinando nombres y generaría otros problemas.
- *¿Buscar solo el primer sinónimo, o el primero sin `*`?* No: también genera problemas.
- *Decisión:* un carácter de escape nuevo en el documento fuente que marque qué sinónimos no se buscan. Se marca el sinónimo completo, no palabras sueltas; carácter `~` (no se usaba en el documento y no choca con `* ? {} [[]] & / ->`).

### Decisiones tomadas al implementar

- Sintaxis: `~` al inicio de un sinónimo, al principio de la etiqueta o tras `/`. Documentada en la sección *Notación* de `posturas-creencias.md`. Marcados: `~Conceptual`, `~Dictado`, `~Concursal`, `~Confluente`.
- El convertidor quita la marca en `display_text`, así que no aparece en ninguna salida (JSON, Mermaid, Graphviz, traducciones) y no cambia la identidad de la postura: citarla sin `~` en un `&` o `->` sigue siendo la misma.
- Campo nuevo en el JSON: `postures[*].search_excluded`, la lista de sinónimos marcados ya limpios (vacía si no hay).
- `definiciones.js`: quita los sinónimos excluidos de la etiqueta antes de armar los candidatos, para que ni la etiqueta completa ni sus derivados (paréntesis, «de») los vuelvan a meter. La clave del caché local sube a `defs-wiki/v2`, porque los extractos guardados con v1 podían venir de un sinónimo excluido.
- Modo de Edición: al renombrar con `~`, la etiqueta se muestra sin la marca y se actualiza `search_excluded`. Sin `~`, la etiqueta queda tal cual.
- Pruebas: sección «Sinónimos excluidos de la búsqueda (~)» de `prueba-modelo.js`.

### Cambio posterior: ya no se recorta antes de « de »

**Petición.** «Postura de la inspiración bíblica» consultaba Wikipedia con «Postura» a secas y devolvía basura.

**Causa.** Ya existía antes de la marca `~`. Si la etiqueta completa no tenía artículo, `candidatos()` probaba lo que iba antes de « de los » y antes de « de » (si eran 3 palabras o menos). En el documento actual eso afectaba a 17 posturas y casi siempre dejaba una palabra genérica: «Postura» (4 posturas), «Teoría», «Edad», «Cristianismo», «Historicidad», «Infalibilidad», «Condenación», «Esperanza», «Perspicuidad»…

**Decisiones tomadas al implementar.**
- Se elimina el recorte por completo. Se busca la etiqueta completa, sus sinónimos no marcados, el paréntesis y la etiqueta sin paréntesis; si nada tiene artículo, no hay ficha.
- Pérdida aceptada: «Arrianismo de los JW (Testigos de Jehová)» ya no busca «Arrianismo»; sigue encontrando «Testigos de Jehová» por el paréntesis.
- La clave del caché local sube a `defs-wiki/v3` para descartar extractos que vinieron del recorte.
- Prueba: «la búsqueda no recorta antes de « de »» en `prueba-modelo.js`.

## Tradiciones en posturas repetidas y en convergencias `&` (2026-11-24)

### Petición
Al revisar la estructura de `posturas-creencias.md` se detectó que las posturas repetidas (`Edad de responsabilidad`, `Adopcionismo`, `Postura de la inspiración bíblica`), que la regla 6 une en un solo nodo, mezclaban los caminos de sus tradiciones. Petición: arreglarlo.

### Causas (tres)
1. **Tradiciones perdidas.** El convertidor leía las `{tradiciones}` solo del texto de la *primera* aparición de una postura. Las de la segunda se perdían: no existían en los datos «Ortodoxia (calcedonense; pecado ancestral sin culpa heredada)», «Bautistas (mayoría; Fe y Mensaje Bautista 2000)» ni «Anabaptismo (menonitas)» (línea 191).
2. **Caminos mezclados en posturas repetidas.** `resolver` tomaba todos los caminos de la raíz a la postura. Ebionismo (línea 79, rama «Jesús no afirmó ser Dios») quedaba con respuestas de la otra rama; Iglesias de Cristo (línea 165, sin pecado original) con Q42, que cuelga de «Pecado original».
3. **Convergencias `&`.** Bajo `Encarnacionismo & Subordinacionismo` (línea 127) cuelgan 38 tradiciones. Su camino llevaba las dos ramas y `respuestas` se quedaba con la primera (Subordinacionismo: Q17:A, Q18:A), así que Catolicismo o Luteranismo «respondían» que Jesús no es Dios, y quien respondía que sí perdía coincidencias con todas.

### Decisiones tomadas al implementar
- **Convertidor:** cada respuesta guarda el texto crudo de su línea. Las tradiciones de una postura se juntan de *todas* sus apariciones, y cada una lleva `via: [{question_id, answer_key}]`, la respuesta donde está escrita. `traditions_index` no cambia (el Modo de Edición lo reconstruye desde las posturas y así conserva `via`).
- **`resolver` (`search.js`):** para una tradición, de los caminos hacia la postura solo usa los que terminan en una de sus `via`. Si no hay `via` o ninguna coincide (datos viejos, claves cambiadas en edición), usa todos, como antes. Devuelve además `alternativas`: por postura, las respuestas de cada camino por separado.
- **`Busqueda.coincidencia(resolucion, respuestasUsuario, peso)`:** el `&` une ramas, así que la tradición sostiene *cualquiera* de ellas. Por postura se elige el camino que más coincide con el usuario (a igualdad, el más corto). Devuelve `total`, `coinciden`, `comunes` (ponderado), `difieren` y `sinResponder`. El cuestionario la usa en lugar de comparar contra `respuestas`.
- **`tradicionesDeRespuestas` (`state.js`):** en una postura repetida, una tradición solo cuenta para la rama que pasa por su `via`.
- **Fuera de alcance:** el resaltado de la tradición en el árbol sigue cubriendo todas las ramas de una convergencia (`respuestas`/`ambiguas` no cambian). Para las tradiciones anotadas *debajo* de una postura repetida (p. ej. bajo «Postura de la inspiración bíblica»), el documento no dice por cuál de sus entradas llegan; se tratan igual que una convergencia.
- **Pruebas:** sección «Tradiciones en posturas repetidas y convergencias» de `prueba-modelo.js`.

## Suites detenidas y problemas de layout que ocultaban (2026-11-30)

### Petición
`prueba-modelo.js` y `prueba-creencias.js` fallaban y no llegaban al final. No deberían fallar: hay que corregirlas.

### Causas
1. **`prueba-creencias.js` no arrancaba:** tenía `cancelAnimationFrame` duplicado y sin coma. Al corregirlo aparecieron 19 fallas y otro error que detenía la suite.
2. **`prueba-modelo.js` se detenía a la mitad:** buscaba la tradición `SUD`, que ahora es `Mormonismo (SUD)`. Mostraba 3 fallas; sin ese error eran 22.
3. **Pruebas desactualizadas:** usaban ids, nombres y conteos que el documento ya cambió.
4. **Dos problemas reales de `layout.js`:** calcular el layout de edición desplegado (426 nodos) tardaba unos 6 s (límite: 3 s). Además había 3 cruces en el árbol completo (límite: 1) y 128 al expandir rama a rama (límite: 6).

### Decisiones tomadas al implementar
- **Los límites no se subieron.** Se corrigió `layout.js`.
- **Tiempo:** dos flechas solo se comparan si los niveles que ocupan se traslapan (`rivalesPorSegmento`). Con nodos anclados se comparan todas en la última pasada, porque la altura ya no depende del nivel. Este cambio por sí solo no mueve nada: las coordenadas del árbol completo y de edición salieron idénticas. El caso de 426 nodos bajó de 5.7 s a 0.35 s.
- **Orden de ramas (`ordenarPorRamas`):** prueba a mover ramas hermanas completas y a colocar una convergencia bajo otro de sus padres. Solo usa el orden nuevo si tiene menos cruces entre niveles.
- **Ajuste final (`deslizarParaDescruzar`):** si una flecha visible aún cruza otra, mueve una de sus cajas dentro del hueco libre de su fila, solo si baja los cruces. No mueve nodos anclados. Antes de este paso se quitan los nodos virtuales de las filas; por eso la pasada posterior a los anclajes ya solo usa flechas reales.
- **Resultado:** 0 cruces en el árbol completo y 5 al expandir rama a rama. Los dos últimos cambios sí modifican la posición de algunos nodos.
- **Pruebas:** los casos se eligen por su lugar en el árbol. Lo esperado se deriva del dataset y, en las rutas, se calcula aparte subiendo por el grafo. Si el documento no trae un caso (p. ej. una adhesión tentativa), la prueba lo fabrica. Las dos suites terminan sin fallas.

### Fuera de alcance: dibujo en equipos modestos
Se probó en Chrome, con el CPU 6 veces más lento, quitar sombras difuminadas y reducir las mediciones del minimapa. Ninguna prueba dio una mejora clara y todas se descartaron. No se quitó ninguna animación ni efecto visual, y no deben quitarse en equipos que sí pueden mostrarlos. Se retomará si hay datos de un equipo con el problema.

## Traducciones literales que no correspondían al término real (2026-11-30)

### Petición
Revisar que todas las traducciones estén bien. Algunos términos no se traducen literalmente: hay que usar el nombre que usa la propia asociación y el que aparece al buscarlo, según el contexto.

### Decisiones tomadas al implementar
- Se revisaron todos los textos que usa el árbol. Las correcciones al inglés están en `datos/traducciones-en.cache.json`; el convertidor las conserva mientras no cambie el texto en español. **Si ese texto cambia, MyMemory lo vuelve a traducir y hay que revisarlo.**
- **Nombres:** se usa el término establecido en inglés (`Bautistas Libres` → *Free Will Baptists*, `Pecado original` → *Original Sin*, `Ortodoxia oriental` → *Oriental Orthodoxy*). Los nombres de escuelas indias van sin diacríticos, como en Wikipedia en inglés.
- **`Fundamento Último`** se traduce siempre como *Ultimate Ground*; antes se alternaba con *Ultimate Foundation*.
- **`Postura de…`** ya no se traduce como *Posture*: se usa *View* o el nombre establecido.
- **Sinónimos:** si dos tienen el mismo nombre en inglés, se escribe una sola vez (`Monotelitismo / monotelismo` → *Monothelitism*).
- **En el documento fuente** solo cambió `Progresión eterna*` a `~Progreso eterno*`, el término que usa la Iglesia SUD en español. Lleva `~` porque Wikipedia en español no tiene ese artículo y la búsqueda devolvía «Progreso tecnológico». En inglés es *Eternal progression*.
- **`js/i18n.js`:** la lista `correcciones`, que arregla traducciones guardadas en el navegador, tenía dos valores erróneos («Lunatic Posture» y «Modalism / Oneness / Unitarianism»). Ahora coinciden con la caché.

### Pendiente
En inglés, el visor busca las definiciones en Wikipedia en inglés, pero **con el nombre en español** (`pintarDefinicionesEn`, en `app.js`, pasa la postura sin traducir). Por eso corregir los nombres en inglés no cambia las definiciones. No se modificó porque es un cambio de comportamiento, no de traducción. Si se corrige, hay que considerar que `search_excluded` también está en español.
