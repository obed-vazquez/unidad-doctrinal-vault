# Diseño: análisis profundo con Argdown

Diseño para implementar `analisis-profundo.md` y `conversion-argdown.md` (issue #16). Describe cómo se construye; los requisitos viven en esas dos especificaciones.

## 1. Panorama

```
Google Drive ──sync_drive_markdown.py──▶ apologética/*.md
                                              │
                         convertir_posturas_creencias.py (ya existe)
                                              │  modelo del árbol + wikilinks
                                              ▼
                     argdown_analisis.py (nuevo, Python)
                       1. lee cada documento vinculado
                       2. lo convierte a un modelo dialéctico
                       3. escribe el bloque ```argdown dentro del .md
                       4. traduce por fragmentos (caché) → versión en inglés
                       5. escribe .argdown temporales (es/en)
                                              │
                     argdown_render.mjs (nuevo, Node + @argdown/cli)
                       valida y produce el SVG y el código resaltado
                                              │
                                              ▼
            datos/notas.cache.js        (ya existe; ahora incluye el bloque argdown)
            datos/notas-en.cache.js     (nuevo; documentos en inglés)
            datos/argdown.cache.js      (nuevo; fuente, código resaltado y SVG es/en)
            datos/traducciones-docs-en.cache.json (nuevo; caché de fragmentos)
                                              │
                                              ▼
            Visor: vista «Análisis profundo» (js/analisis.js, nuevo)
                   + js/vendor/argdown-map.js y .css (componente oficial)
```

Todo lo que el visor publicado necesita sale de `recursos/diagramas/arbol-web/datos/`, porque el flujo de GitHub Pages no copia `apologética/`. Por eso las vistas leen de los `*.cache.js`, que funcionan igual con `file://` y con `https://`.

## 2. Conversión (Python)

### 2.1 Lectura del documento

1. **Normalización de la exportación de Google Docs.** Cada línea se reduce a `(profundidad, marcador, texto)`. La profundidad sale de la sangría relativa (no de múltiplos fijos), el marcador acepta `1.` y `1)` indistintamente, y se quitan los escapes de Google (`\<`, `\!`, etc.) y los `#` de encabezado que Google mete dentro de los elementos de lista. Así se cumple RF-4 y la tolerancia de RF-1.
2. **Árbol de secciones.** Con esas líneas se arma un árbol genérico (cada elemento con sus hijos). El nivel de encabezado se ignora: solo importan el nombre y el anidamiento.
3. **Reconocimiento por nombre.** Los nombres se comparan normalizados: minúsculas, sin acentos y sin `s` final (RF-3). Nombres reconocidos:

| Rol | Nombres aceptados |
|---|---|
| Definiciones | Definición, Definiciones, Definiciónes |
| Agrupador de posturas | Árbol Dialéctico, Argumentos |
| A favor | A favor, Argumentos a favor |
| En contra | En contra, Argumentos en contra |
| Origen | Versículos / Versiculos, Bíblicos, Versículos bíblicos, Argumentos bíblicos; Ideas o metáforas, Ideas y metáforas, Otros argumentos |
| Conclusiones | Conclusiones, Conclusiones del Análisis, Conclusiones Provisionales del Análisis |
| Réplica | elemento que empieza con `R:` (con o sin negritas) |

4. **Postura.** Es cualquier sección que tenga como hija directa una sección «A favor» o «En contra». Su nombre es el título de esa sección. Se buscan en el primer nivel y dentro de un agrupador (RF-2).
5. **Definición de la postura.** Dentro de «Definiciones» se busca el elemento cuyo título en negritas o encabezado coincide, normalizado, con el nombre de la postura. Si no coincide ninguno, la postura queda solo con su nombre (RF-6). Las réplicas bajo esa definición atacan a la postura (RF-11).
6. **Argumento.** Cada elemento dentro de «Versículos», «Ideas o metáforas» o directamente bajo «A favor»/«En contra». Si empieza con un enlace o una referencia bíblica (`Mt 25:10-12`), esa referencia es su título y se conserva el enlace (RF-9). Si no, su título son las primeras palabras.
7. **Título agrupador.** Un elemento dentro de «A favor»/«En contra» que solo tiene título (encabezado o negritas, sin argumentación) y tiene hijos es un grupo (RF-12).
8. **Texto de ejemplo de la plantilla.** Se descarta todo texto entre `<…>` de la lista de marcadores de la plantilla (`<Argumentación…>`, `<Réplica>`, `<Contraréplica>`, `<Nombre Idea…>`) y los elementos que quedan vacíos. Además, la conversión lee la plantilla sincronizada («Plantilla de Definición de Análisis Apologético») y descarta toda línea idéntica a su contenido de ejemplo, comparando sin formato, acentos ni mayúsculas (RF-25); si la plantilla cambia, la lista cambia sola.
9. **Pestañas.** La sincronización pone `<!-- pestaña: Título -->` antes de cada pestaña publicada cuando son varias; la conversión parte el documento en esos marcadores y lee cada parte como un análisis aparte (RF-30).
10. **Duplicados.** Al terminar, se comparan los textos normalizados de todos los argumentos del documento; los repetidos se advierten con sus lugares y no se fusionan (RF-24).

### 2.2 Qué se restringe y por qué

La regla (RF-5): **cada análisis confronta exactamente dos posturas, cada una con «A favor» o «En contra» con al menos un argumento.**

- Se exige esa sección porque es lo único que le da dirección a un argumento: sin ella no se sabe si un texto apoya o ataca, y el diagrama no tendría flechas.
- Se exige que la postura sea el padre directo de «A favor»/«En contra» porque es la única forma de saber a qué postura apoya o ataca un argumento sin adivinar.
- Se exigen dos posturas porque un análisis dialéctico confronta dos: con una está incompleto y con tres o más es un recurso más que una dialéctica. En esos casos no hay Argdown, la salida da una advertencia y el visor sigue mostrando el Markdown.
- Todo lo demás es opcional: sin definiciones, la postura usa solo su nombre; sin conclusiones, el Argdown dice que todavía no hay resolución.

Si un documento no lo cumple, se omite y la salida informa, por ejemplo: `Sin Argdown: <documento> — tiene 3 postura(s) con argumentos («A», «B», «C»); un análisis lleva exactamente 2` (RF-17).

### 2.2.1 Pestañas de Google Docs (sincronización)

`scripts/pestanas_drive.py`, llamado desde `sync_drive_markdown.py`:

1. Lista las pestañas del documento con la API de Docs (`documents.get` con `includeTabsContent`). Con una sola, se exporta como siempre (RF-26).
2. Con varias, consulta `scripts/pestanas-documentos.json`: `documentos → <id del documento> → pestanas → <id de la pestaña> → {nombre, mostrar}`. Los nombres son solo referencia; se actualizan si cambian en Drive.
3. Si una pestaña no está configurada y hay consola, pregunta `¿Mostrarla en el vault y en el visor? [s/n]` y guarda la respuesta (RF-28). Sin consola, la primera pestaña se muestra, las demás se ocultan, nada se guarda y la salida lista las pendientes (RF-29).
4. Exporta cada pestaña visible por separado (`docs.google.com/document/d/<id>/export?format=md&tab=<tabId>`) y las une; con más de una, antepone el marcador de pestaña (RF-30).

### 2.3 Generación del Argdown

Plantilla de salida (ejemplo abreviado):

```argdown
===
title: Monergismo
===

# Posturas

[Monergismo]: Solo Dios obra la regeneración del pecador.
  >< [Sinergismo]

[Sinergismo]: El hombre coopera con la gracia en la regeneración.

# Monergismo: a favor

## Versículos

<Jn 6:44>: [Jn 6:44](https://bible.com/es/149/jhn.6.44.rvr1960) «Ninguno puede venir a mí…»; argumentación… #versículos
  +> [Monergismo]

<Réplica 1 a Jn 6:44>: Atraer no implica forzar… #réplica
  -> <Jn 6:44>

# Resolución

[Conclusión]: Todavía no hay resolución. #resolución
```

- Las relaciones se escriben como relaciones salientes desde cada argumento (`+>` apoya, `->` ataca), para que cada argumento pueda vivir en la sección de su grupo y el grupo se dibuje como recuadro (RF-12).
- Las secciones de Argdown (`#`, `##`) son los grupos: «Postura: a favor», «Postura: en contra», y dentro de ellas «Versículos», «Ideas o metáforas» y los títulos agrupadores.
- Etiquetas: `#versículos`, `#ideas`, `#réplica`, `#resolución`, para colorear y filtrar.
- Los títulos se hacen únicos agregando un número cuando se repiten (`<Jn 6:44 (2)>`).
- Se escapan los caracteres con significado en Argdown (`[`, `]`, `<`, `>`, `#` al inicio de palabra) dentro del texto, salvo en los enlaces Markdown, que Argdown sí admite.

### 2.4 Bloque dentro del Markdown (RF-14)

El bloque va al final del documento, entre marcadores HTML para que la generación lo reemplace sin duplicarlo:

~~~markdown
<!-- argdown:inicio (generado; no editar) -->
## Árbol dialéctico en Argdown
```argdown
…
```
<!-- argdown:fin -->
~~~

Como `apologética/` se reemplaza completa en cada sincronización, la generación siempre vuelve a insertar el bloque. El visor oculta este bloque en la forma Markdown (RF-5 de la vista) y lo usa para las otras dos formas.

### 2.5 Carpetas y exclusiones

- Se leen los documentos vinculados desde el árbol que estén en `apologética/` o `dialéctica/` (RF-15). Cuando se complete el cambio de nombre, solo hay que ajustar la constante de carpetas.
- Se excluyen las rutas que contienen «Procesos Análisis de Doctrinas» y los archivos que empiezan con «Copy of Plantilla» (RF-16).
- Un documento vinculado fuera de esas carpetas (por ejemplo, `recursos/definiciones/`) se clasifica como **recurso alterno**, no como análisis (RF-7 de la vista).

## 3. Traducción

- **Unidad de traducción: el fragmento.** Cada documento se parte en fragmentos: un encabezado, un párrafo o un elemento de lista. La sintaxis Markdown (marcadores de lista, sangría, `**`, enlaces) se separa del texto antes de traducir y se reconstruye después, para que la traducción no rompa el formato.
- **Caché.** `datos/traducciones-docs-en.cache.json` guarda `texto en español → texto en inglés`, igual que la caché actual del árbol (`traducciones-en.cache.json`). Se versiona en el repositorio (RF-23).
- **Primera carga.** Claude traduce ahora todos los documentos vinculados y llena la caché. A partir de ahí, la generación solo manda al traductor automático (MyMemory, con la misma función que ya usa `traducir_arbol_en.py`) los fragmentos que no estén en la caché, es decir, los nuevos o modificados (RF-22).
- **Argdown en inglés.** La traducción conserva las líneas del documento (se traduce línea por línea). El convertidor lee el documento traducido emparejando cada línea con la original: secciones, posturas, réplicas, agrupadores y marcas se deciden con la línea en español, y los textos salen de la traducción. Así la estructura es idéntica en ambos idiomas (RF-21) y no hace falta reconocer «In favor» o «Against». Los rótulos de grupo del Argdown en inglés son In favor, Against, Verses, Ideas or metaphors y Resolution.
- `scripts/argdown_analisis.py` corre la traducción antes de convertir, así que un solo comando produce el Markdown en inglés y el Argdown en los dos idiomas.
- Si un fragmento no se puede traducir (sin red o límite diario), se deja en español y se reintenta en la siguiente generación.

## 4. Render del Argdown (Node)

- Se agrega un `package.json` en la raíz con `@argdown/cli` como dependencia de desarrollo; `node_modules/` va al `.gitignore`. Node ya está instalado porque las pruebas del visor corren con él.
- `scripts/argdown_analisis.py` compara `package-lock.json` con `node_modules/.package-lock.json` y corre `npm ci` si falta algo o cambió una versión (RF-37). Si no se puede, termina con código 1 (RF-38).
- `scripts/argdown_render.mjs` recibe los `.argdown` temporales y, con `@argdown/cli`, produce por cada uno y por idioma:
  - el **SVG** del mapa,
  - el **código Argdown resaltado** (HTML),
  - la **vista HTML** de Argdown (RF-31), con el exportador oficial (`export-html` de `@argdown/node`, el mismo de la pestaña HTML del sandbox) en modo `headless`: solo el fragmento `<div class="argdown">`, sin `<head>`, sin la hoja `argdown.css` y sin el encabezado del frontmatter. `limpiarHtml` quita `data-line` y `has-line`, que el visor no usa, y cierra el `<span class="inference-rules">` que el exportador deja abierto en las inferencias,
  - la lista de errores del analizador.
- Si el analizador reporta un error, ese documento se queda sin Argdown, la generación sigue con los demás y al final termina con error nombrándolo (RF-18, RF-39, RNF-1). La prueba automática falla si algún Argdown tiene errores.
- El resultado se guarda en `datos/argdown.cache.js` como `window.__ARBOL_ARGDOWN__ = { "<ruta>": { es: { fuente, resaltado, html, svg }, en: {…} } }`.
- Se probó con `@argdown/cli` 2.0.0: el comando `web-component` produce el SVG y el código resaltado de un archivo de prueba sin problemas.

**Por qué el SVG se genera de antemano y no en el navegador:** el visor no tiene paso de build. Dibujar Argdown en el navegador exige empaquetar el analizador y Graphviz en WebAssembly (varios MB). Generarlo junto con los datos deja el visor liviano y el diagrama listo al abrirlo.

## 5. Visor

### 5.1 Componente del diagrama

- **Cambio respecto al primer diseño:** no se copia `@argdown/web-components`. Del componente solo se usaría el zoom y el desplazamiento, y eso se resuelve con unas 80 líneas propias en `js/analisis.js` sin agregar una dependencia descargada. Sigue sin CDN y funciona con `file://`.
- El SVG que ya viene generado se inserta tal cual. Se le quitan `width` y `height` para que llene el área, y el zoom y el desplazamiento cambian su `viewBox`. Son independientes del árbol:
  - rueda del ratón: zoom hacia el puntero;
  - arrastrar: mover el diagrama;
  - doble clic, o el botón `⤾`: ajustar a la vista;
  - botones `+` y `−`: acercar y alejar.
- Los colores del diagrama son los que fija `argdown.config.json` al generarlo; el marco y los controles usan las variables del tema del visor.
- **Títulos y zoom que revela (RF-19 a RF-22).**
  - **Disposición:** `argdown.config.json` pide a Argdown solo títulos (`map.statementLabelMode` y `map.argumentLabelMode` en `title`), así que Graphviz calcula la disposición con ellos. Los títulos salen de RF-33 de `conversion-argdown.md`.
  - **Generación:** `scripts/argdown_render.mjs` post-procesa el SVG. Toma el texto completo de cada nodo del modelo de Argdown (`map.nodes` → `statements` / `arguments`). Si es distinto del título, lo agrega dentro de la caja del nodo, envuelto en renglones y con el tamaño de letra más grande que quepa (entre 2 y 12 unidades), en `<g class="ap-n-texto" data-tam="…" opacity="0">`. El título queda en `<g class="ap-n-titulo">` y el nodo lleva la clase `ap-revela`. El globo del nodo (`xlink:title`) lleva el texto completo.
  - **Visor:** en cada cambio de zoom, `js/analisis.js` calcula el tamaño en pantalla de la letra del texto completo de cada nodo, que es `data-tam` por la escala efectiva del grupo del grafo. Entre 13 y 16 px cruza la opacidad del título y del texto, con una transición CSS de 220 ms. Un clic sin arrastre centra el nodo y anima el zoom (380 ms) hasta que esa letra mida 18 px. El zoom máximo es 80 veces la vista inicial, o más si hace falta para que la letra más chica del diagrama llegue a 24 px. Los umbrales eran 7–10 px y 13 px; el dueño pidió el 2026-12-20 que el texto completo apareciera solo con bastante más zoom, ya a un tamaño cómodo, sin agrandar la fuente. Son constantes al principio de `js/analisis.js` (`LETRA_REVELA_MIN`, `LETRA_REVELA_MAX`, `LETRA_LEGIBLE`, `LETRA_ZOOM_MAXIMO`). Con `prefers-reduced-motion`, no hay transición ni animación.

### 5.2 Disposición

La vista deja de ser una pestaña angosta del panel y pasa a ser un **panel de estudio** a la derecha del árbol:

```
┌──────────────────────────────┬───────────────────────────────────────┐
│                              │ ◀ Árbol   Análisis profundo    ⤢  ✕   │
│                              │ ¿Es la regeneración monergista?       │
│         ÁRBOL                │ ┌─────────┬─────────┬──────────┐      │
│   (se mueve, hace zoom       │ │Markdown │ Argdown │ Diagrama │      │
│    y se selecciona           │ └─────────┴─────────┴──────────┘      │
│    con el panel abierto)     │ [Monergismo.md] [La Predestinación.md]│
│                              │                                       │
│                              │   contenido de la forma elegida       │
│                              │                                       │
│                              │ ─ Recursos para profundizar ───────── │
│                              │   ▸ Tipos de inspiración bíblica      │
└──────────────────────────────┴───────────────────────────────────────┘
```

- **Árbol siempre activo (RF-10, RF-11).** El panel no tapa el árbol ni lo bloquea. Al seleccionar otro nodo, el panel cambia de contenido con una transición corta.
- **Ancho ajustable y modo ampliado (RF-13).** Se reutiliza el asa de arrastre que ya tiene el panel. El botón `⤢` amplía el panel a cerca del 75 % del ancho y deja una franja del árbol visible y usable; el mismo botón lo regresa.
- **Ir y volver al árbol (RF-12).** El botón `◀ Árbol` contrae el panel a una pestaña vertical en el borde derecho («Análisis»). Un clic en ella lo vuelve a abrir en la misma forma, documento y posición de lectura. El estado se guarda junto con el resto del estado del visor, así que también sobrevive a un cambio de idioma.
- **Selector de forma (RF-4).** Control segmentado `Markdown · Argdown · Diagrama`. Si el documento no tiene Argdown, las dos últimas opciones aparecen deshabilitadas con el aviso de RF-9 y la invitación a aportar.
- **Varios documentos (RF-6).** Fichas de documento debajo del selector; la forma elegida se conserva al cambiar de documento.
- **Recursos alternos (RF-7).** Sección plegable «Recursos para profundizar» al final, con las tarjetas Markdown que ya existen (`Arbol.Markdown.tarjeta`).
- **Sin selección o sin documento (RF-2, RF-8).** Estado vacío con ilustración ligera, un texto breve y el enlace «Aportar un análisis» al índice de apologética.
- **Botones «Analizar →»** de Detalle y Comparar abren este panel con el nodo seleccionado.
- **Modo Cuestionario (RF-17, RF-18 de la vista).** La tarjeta «Análisis de la pregunta» deja de abrir la nota suelta: abre este mismo panel con la pregunta actual. Al avanzar a otra pregunta con el panel abierto, el panel cambia a la nueva pregunta, igual que al seleccionar otro nodo en el árbol. Sin documento, la tarjeta muestra el aviso y la invitación a aportar.
- **Móvil.** En pantallas angostas el panel ocupa toda la pantalla y `◀ Árbol` lo contrae a una barra inferior.

### 5.3 Estilo

- Tipografía de lectura para el Markdown y para la vista HTML de Argdown, que comparten estilos (RF-31), y monoespaciada para el código Argdown resaltado («Ver código»).
- Transiciones de 150 a 200 ms al abrir, ampliar, contraer y cambiar de forma; se respeta `prefers-reduced-motion`.
- Colores del diagrama: apoyo en verde, ataque en rojo, contrarias en ámbar, resolución en el color de acento del visor, coherentes con la paleta actual.

### 5.4 Idioma (RF-14, RF-15)

- Con el visor en inglés, la forma Markdown lee de `notas-en.cache.js`; el Argdown y el diagrama, de la rama `en` de `argdown.cache.js`. Si falta la versión en inglés, se usa la española.
- Los textos nuevos de la vista se agregan a `js/i18n.js` en ambos idiomas.

### 5.5 Archivos del visor

- `js/analisis.js` (nuevo): clasifica los enlaces (análisis, recurso o plantilla), pinta el panel de estudio y maneja el zoom del diagrama. Solo reconstruye el contenido cuando cambia el sujeto, el documento, la forma o el idioma, para no perder la lectura ni el zoom en cada refresco del árbol.
- `css/analisis.css` (nuevo): estilos del panel, del Argdown resaltado, del diagrama y de la pestaña «Análisis».
- `js/app.js`: abre, amplía y contrae el panel; quita el aviso «En construcción».
- `js/state.js`: guarda `analisisForma`, `analisisDoc`, `analisisAmpliado` y `analisisContraido`.
- `js/markdown.js`: quita el bloque Argdown del Markdown y, con el visor en inglés, lee `notas-en.cache.js`.
- `js/cuestionario.js`: la tarjeta «Análisis de la pregunta» abre el panel y lo mantiene en la pregunta actual.
- **Clasificación de enlaces:**
  - Es **análisis** un enlace cuyo `vault_path` empieza con `apologética/` o `dialéctica/`.
  - Las **plantillas** (la carpeta «Procesos Análisis de Doctrinas» y los «Copy of Plantilla…») no se muestran.
  - Todo lo demás es **recurso alterno**.
  - En una postura dibujada junto con la pregunta que sale de ella (un solo nodo), se juntan los enlaces de ambas, sin repetir. Los de la pregunta que **lleva** a la postura no se juntan.
- **Texto dentro de la caja (RF-27):** Graphviz mide el texto al generar con la fuente de la PC (Georgia). Un teléfono que no la tiene usa otra más ancha (en Android, Noto Serif). Al montar el diagrama, `ajustarTextos` mide cada renglón con `getComputedTextLength`, es decir, con la fuente real del navegador. Para que la medida no se infle por el redondeo de texto diminuto, mide con zoom de lectura. Los renglones del título se centran en la caja. Si un renglón no cabe, todo el texto del nodo se reduce en la misma proporción. Se eligió esto en vez de autoalojar una fuente porque funciona con cualquier sustitución, no agrega archivos de fuente y no exige que la PC que genera tenga instalada la fuente.
- **Letra mínima del navegador:** el texto completo del zoom que revela se escribe con `font-size` 12 dentro de un grupo reducido con `transform` (`data-escala`). Con un `font-size` de 2 a 4 unidades, Chrome aplica su letra mínima y lo agranda fuera de la caja.
- **Gestos (RF-28):** `montarMapa` lleva un mapa de punteros activos. Con uno, arrastra; con dos, hace zoom con la razón de distancias, dejando fijo el punto del dibujo que está bajo el punto medio. Al pasar de dos dedos a uno, sigue arrastrando sin saltos. Dos toques en menos de 320 ms, sobre el mismo punto y fuera de un nodo, ajustan la vista. El lienzo tiene `touch-action: none`.
- **Paleta (RF-29), en `argdown.config.json`:**
  - Relaciones con colores Okabe-Ito: a favor `#2b8ad6` (azul), en contra `#e2672a` (naranja), socavamiento `#b25fae`, contrarias `#c9a227`.
  - `argdown_render.mjs` agrega el trazo por relación: en contra, discontinua; socavamiento, punteada; contrarias, raya-punto. También cambia el borde negro de los nodos por uno translúcido.
  - Rellenos claros y poco saturados, con texto `#16181f` (contraste de 11:1 o más). A favor y en contra llevan tintes de su relación. Las posturas son dorado, menta, rosa y lavanda. Las réplicas, lila tenue; los versículos, gris azulado; las ideas, crema.
- **Vista HTML de Argdown (RF-31):** la forma Argdown pinta `html` dentro de `.ap-ad.md-cuerpo`. Con `.md-cuerpo` hereda la tipografía, los títulos y los enlaces internos de la forma Markdown (el mismo manejador desplaza el panel hasta el `id` sin tocar la URL). Todo lo propio vive bajo `.ap-ad` en `css/analisis.css`, así que no afecta al resto del visor:
  - enunciados y argumentos de primer nivel como tarjetas (`--fondo-alto`, `--borde-suave`, `--radio-chico`) con el color de su etiqueta (`tag-postura-a`, `tag-favor`…) en el borde izquierdo;
  - cada relación lleva su símbolo de Argdown (`+>`, `->`, `><`) en una pastilla del color de la paleta del diagrama (apoyo `#2b8ad6`, ataque `#e2672a`, socava `#b25fae`, contrario `#c9a227`), con tonos más oscuros en tema claro para el contraste.
  - El interruptor «Ver código» (`data-ap="ver-codigo"`, `Estado.analisisVerCodigo`, no se guarda) cambia al código resaltado. Si el caché no trae `html`, se muestra el código y el interruptor no aparece.
- **Selector siempre visible (RF-30):** `#cuerpo-analisis` no se desplaza. `.ap` es una columna flexible del alto del panel: la cabecera, el título, la invitación y el selector no se encogen (`flex-shrink: 0`), y solo `.ap-contenido` se desplaza (`overflow: auto`) en las tres formas. Antes, en teléfono, el selector se encogía a 2–7 px dentro de la columna, y en Argdown, que no tenía desplazamiento propio, se desplazaba todo el panel y el selector quedaba fuera de la vista.
- **Disyuntiva padre (RF-25, RF-26):** `preguntaPadreConAnalisis` busca hacia arriba en los datos, a lo ancho, desde la postura: las preguntas que la tienen como respuesta (`answers[].target_posture_id`); si ninguna tiene análisis, las preguntas que llevan a sus posturas de origen (`origin_posture_ids`), y así sucesivamente. Con empate gana el número de pregunta menor. El botón de la invitación guarda un desvío en el contenedor (postura de origen y pregunta). Mientras siga seleccionada la misma postura, el panel pinta la pregunta. Al cambiar de selección, el desvío se descarta.
- `js/markdown.js` también oculta las marcas `{#id}` al final de un encabezado y las pone como `id` (RF-23). Un clic en un enlace `#id` dentro de un `.md-cuerpo` lleva a ese id sin cambiar la dirección (RF-24).
- `index.html`: carga `datos/argdown.cache.js`, `datos/notas-en.cache.js`, `js/analisis.js` y `css/analisis.css`, y agrega la pestaña «Análisis» del borde.
- `package.json` no declara `"type": "module"`: el script de render ya es `.mjs`, y esa declaración rompía las pruebas del visor, que usan `require`.

## 6. Integración con la generación (RF-19)

- `scripts/convertir-posturas-creencias.ps1` llama a la conversión después del convertidor actual, así que `arbol.ps1` y `run.ps1` la ejecutan sin cambios propios.
- Si Node o `@argdown/cli` no están instalados, la generación avisa cómo instalarlos (`npm install`), conserva el `argdown.cache.js` anterior y termina el resto sin fallar.

## 7. Pruebas

- `scripts/prueba_argdown_analisis.py`, con documentos de prueba pequeños, cubre los criterios de `conversion-argdown.md`: nombres variables, posturas en primer nivel o agrupadas, sangría y numeración mixta, una sola postura, réplicas a varios niveles, réplicas bajo la definición, grupos, conclusiones presentes y ausentes, exclusión de plantillas, documento inválido entre válidos, `dialéctica/`, bloque reemplazado sin duplicar y caché de traducción por fragmento.
- Una prueba con Node pasa cada Argdown generado por el analizador de Argdown y falla si hay errores (RNF-1).
- `prueba-modelo.js` agrega casos para la clasificación análisis / recurso alterno.

## 8. Fuera de este diseño

- Actualizar `ESPECIFICACION.md` con los nuevos archivos de datos se hace en la implementación, porque cambia la arquitectura de datos del visor.
- La parte opcional (RF-16 de la vista) sale sola con este diseño: la sincronización y la generación ya reconstruyen todo, así que no necesita trabajo aparte.
