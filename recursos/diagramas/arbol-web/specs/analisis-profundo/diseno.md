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
| A favor | A favor |
| En contra | En contra |
| Origen | Versículos / Versiculos, Ideas o metáforas |
| Conclusiones | Conclusiones, Conclusiones del Análisis, Conclusiones Provisionales del Análisis |
| Réplica | elemento que empieza con `R:` (con o sin negritas) |

4. **Postura.** Es cualquier sección que tenga como hija directa una sección «A favor» o «En contra». Su nombre es el título de esa sección. Se buscan en el primer nivel y dentro de un agrupador (RF-2).
5. **Definición de la postura.** Dentro de «Definiciones» se busca el elemento cuyo título en negritas o encabezado coincide, normalizado, con el nombre de la postura. Si no coincide ninguno, la postura queda solo con su nombre (RF-6). Las réplicas bajo esa definición atacan a la postura (RF-11).
6. **Argumento.** Cada elemento dentro de «Versículos», «Ideas o metáforas» o directamente bajo «A favor»/«En contra». Si empieza con un enlace o una referencia bíblica (`Mt 25:10-12`), esa referencia es su título y se conserva el enlace (RF-9). Si no, su título son las primeras palabras.
7. **Título agrupador.** Un elemento dentro de «A favor»/«En contra» que solo tiene título (encabezado o negritas, sin argumentación) y tiene hijos es un grupo (RF-12).
8. **Texto de ejemplo de la plantilla.** Se descarta todo texto entre `<…>` de la lista de marcadores de la plantilla (`<Argumentación…>`, `<Réplica>`, `<Contraréplica>`, `<Nombre Idea…>`) y los elementos que quedan vacíos.

### 2.2 Qué se restringe y por qué

La regla es lo menos restrictiva posible (RF-5): **basta una postura con «A favor» o «En contra» que tenga al menos un argumento.**

- Se exige esa sección porque es lo único que le da dirección a un argumento: sin ella no se sabe si un texto apoya o ataca, y el diagrama no tendría flechas.
- Se exige que la postura sea el padre directo de «A favor»/«En contra» porque es la única forma de saber a qué postura apoya o ataca un argumento sin adivinar.
- Todo lo demás es opcional: sin definiciones, la postura usa solo su nombre; sin conclusiones, el Argdown dice que todavía no hay resolución; con una sola postura, no hay relación de contrarias.

Si un documento no lo cumple, se omite y la salida informa: `Sin Argdown: <documento> — no tiene ninguna sección «A favor» ni «En contra» bajo una postura.` (RF-17).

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
- **Argdown en inglés.** No se convierte el documento traducido; se traduce el modelo dialéctico ya armado en español, enunciado por enunciado, con la misma caché. Así la estructura es idéntica en ambos idiomas (RF-21) y no hace falta reconocer «In favor» o «Against».
- Si un fragmento no se puede traducir (sin red o límite diario), se deja en español y se reintenta en la siguiente generación.

## 4. Render del Argdown (Node)

- Se agrega un `package.json` en la raíz con `@argdown/cli` como dependencia de desarrollo; `node_modules/` va al `.gitignore`. Node ya está instalado porque las pruebas del visor corren con él.
- `scripts/argdown_render.mjs` recibe los `.argdown` temporales y, con `@argdown/cli`, produce por cada uno y por idioma:
  - el **SVG** del mapa,
  - el **código Argdown resaltado** (HTML),
  - la lista de errores del analizador.
- Si el analizador reporta un error, ese documento se queda sin Argdown, la salida lo informa y la generación sigue (RF-18, RNF-1). La prueba automática falla si algún Argdown tiene errores.
- El resultado se guarda en `datos/argdown.cache.js` como `window.__ARBOL_ARGDOWN__ = { "<ruta>": { es: { fuente, resaltado, svg }, en: {…} } }`.
- Se probó con `@argdown/cli` 2.0.0: el comando `web-component` produce el SVG y el código resaltado de un archivo de prueba sin problemas.

**Por qué el SVG se genera de antemano y no en el navegador:** el visor no tiene paso de build. Dibujar Argdown en el navegador exige empaquetar el analizador y Graphviz en WebAssembly (varios MB). Generarlo junto con los datos deja el visor liviano y el diagrama listo al abrirlo.

## 5. Visor

### 5.1 Componente del diagrama

- Se copia a `js/vendor/` el componente oficial `@argdown/web-components` 2.0.2 (`argdown-map.js`, la versión UMD de 67 KB, y `argdown-map.css`), igual que ya se hace con `marked.min.js`. Sin CDN, para que funcione con `file://`.
- El diagrama se muestra con `<argdown-map>` y el SVG en su ranura `map`. El componente trae su propio zoom y desplazamiento, independientes del árbol.
- Los colores del SVG se ajustan con las variables CSS del componente para que combinen con el tema claro y oscuro del visor.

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
- **Móvil.** En pantallas angostas el panel ocupa toda la pantalla y `◀ Árbol` lo contrae a una barra inferior.

### 5.3 Estilo

- Tipografía de lectura para el Markdown (ancho de línea limitado, interlineado generoso) y monoespaciada para el Argdown resaltado.
- Transiciones de 150 a 200 ms al abrir, ampliar, contraer y cambiar de forma; se respeta `prefers-reduced-motion`.
- Colores del diagrama: apoyo en verde, ataque en rojo, contrarias en ámbar, resolución en el color de acento del visor, coherentes con la paleta actual.

### 5.4 Idioma (RF-14, RF-15)

- Con el visor en inglés, la forma Markdown lee de `notas-en.cache.js`; el Argdown y el diagrama, de la rama `en` de `argdown.cache.js`. Si falta la versión en inglés, se usa la española.
- Los textos nuevos de la vista se agregan a `js/i18n.js` en ambos idiomas.

### 5.5 Archivos del visor

- `js/analisis.js` (nuevo): pinta el panel de estudio y escucha los cambios de selección e idioma.
- `js/app.js`: abre, amplía y contrae el panel; quita el aviso «En construcción».
- `js/state.js`: guarda la forma, el documento, el modo ampliado y la contracción.
- `js/markdown.js`: opción para ocultar el bloque `argdown` generado.
- `index.html`, `css/`: estructura y estilos del panel; carga de `datos/argdown.cache.js`, `datos/notas-en.cache.js` y el componente.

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
