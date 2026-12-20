// Valida cada Argdown con el analizador oficial y genera su SVG, su código
// resaltado y su vista HTML. Entrada: un JSON con [{ "clave": ..., "argdown": ... }].
// Salida (stdout): un JSON con [{ clave, errores: [...], svg, resaltado, html }].
//
// Uso: node scripts/argdown_render.mjs entrada.json > salida.json

import { readFileSync } from "node:fs";
import { argdown } from "@argdown/node";

const PROCESO = [
  "parse-input",
  "build-model",
  "build-map",
  "transform-closed-groups",
  "colorize",
  "export-dot",
  "export-svg",
  "highlight-source",
  "export-html",
];

// Vista HTML de Argdown (exportador oficial, la pestaña HTML del sandbox): solo
// el fragmento, sin <head>, sin la hoja argdown.css ni el encabezado del
// frontmatter. El visor lo estiliza con sus propias variables.
const HTML = { headless: true, createHeaderFromMetadata: false, cssFile: "" };

function errores(respuesta) {
  const lista = [];
  for (const e of respuesta.lexerErrors || []) {
    lista.push(`léxico, línea ${e.line}: ${e.message}`);
  }
  for (const e of respuesta.parserErrors || []) {
    const linea = e.token && e.token.startLine;
    lista.push(`sintaxis, línea ${linea ?? "?"}: ${e.message}`);
  }
  return lista;
}

// Estilo compartido: el frontmatter de cada bloque solo agrega su title.
const CONFIG = (() => {
  const ruta = new URL("../argdown.config.json", import.meta.url);
  const datos = JSON.parse(readFileSync(ruta, "utf8"));
  delete datos._comentario;
  return datos;
})();

// ---------------------------------------------------------------------------
// Texto completo dentro de cada nodo (zoom que revela, RF-20 del visor).
// El mapa se dibuja solo con títulos (argdown.config.json: labelMode title), así
// que Graphviz calcula la disposición con ellos. Aquí, a cada nodo cuyo texto
// completo (el globo xlink:title) es distinto de su título se le agrega ese
// texto ajustado a su caja, en letra pequeña, oculto (opacity 0). El visor
// alterna la opacidad del título y del texto según el zoom sobre el nodo.
// ---------------------------------------------------------------------------

const RE_NODO = new RegExp(
  '(<g id="node\\d+" class=")node(">\\n<title>[^<]*</title>\\n<g id="a_node\\d+"><a xlink:title=")' +
  '([^"]*)("\\s*>\\n)(<(?:path|polygon)[^>]*/>\\n)((?:<text[^>]*>[^<]*</text>\\n)+)(</a>\\n</g>\\n</g>)',
  "g",
);
const PADDING = 8;           // margen interior, en unidades del SVG
const INTERLINEA = 1.25;     // alto de línea / tamaño de letra
const ANCHO_LETRA = 0.52;    // ancho medio de un carácter / tamaño de letra (serif)
const LETRA_MAXIMA = 12;
const LETRA_MINIMA = 2;
const LETRA_BASE = 12;       // tamaño con que se escriben los renglones antes de reducirlos

function desescapar(texto) {
  return texto
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function escaparXml(texto) {
  return texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function comparable(texto) {
  return texto.replace(/\s+/g, " ").trim().replace(/[\s.…:;,]+$/, "").toLowerCase();
}

function caja(figura) {
  const numeros = (figura.match(/(?:d|points)="([^"]*)"/) || [, ""])[1].match(/-?\d+(?:\.\d+)?/g) || [];
  const xs = [];
  const ys = [];
  for (let i = 0; i + 1 < numeros.length; i += 2) {
    xs.push(Number(numeros[i]));
    ys.push(Number(numeros[i + 1]));
  }
  if (!xs.length) return null;
  return { x: Math.min(...xs), y: Math.min(...ys), ancho: Math.max(...xs) - Math.min(...xs), alto: Math.max(...ys) - Math.min(...ys) };
}

function envolver(texto, porLinea) {
  const lineas = [];
  let actual = "";
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    if (!actual) actual = palabra;
    else if ((actual + " " + palabra).length <= porLinea) actual += " " + palabra;
    else {
      lineas.push(actual);
      actual = palabra;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

// El tamaño de letra más grande con el que el texto cabe en la caja.
function ajustar(texto, ancho, alto) {
  for (let tam = LETRA_MAXIMA; tam >= LETRA_MINIMA; tam -= 0.25) {
    const lineas = envolver(texto, Math.max(8, Math.floor(ancho / (tam * ANCHO_LETRA))));
    if (lineas.length * tam * INTERLINEA <= alto) return { tam, lineas };
  }
  const tam = LETRA_MINIMA;
  const caben = Math.max(1, Math.floor(alto / (tam * INTERLINEA)));
  const lineas = envolver(texto, Math.max(8, Math.floor(ancho / (tam * ANCHO_LETRA))));
  if (lineas.length > caben) {
    lineas.length = caben;
    lineas[caben - 1] = lineas[caben - 1].replace(/\s*\S*$/, "") + "…";
  }
  return { tam, lineas };
}

// Texto plano de un enunciado o argumento del modelo (sin ligas ni énfasis).
function textoDe(lista) {
  const conTexto = (lista || []).filter((m) => m && m.text);
  const elegido = conTexto.find((m) => m.isCanonical) || conTexto[conTexto.length - 1];
  return elegido ? elegido.text : "";
}

function plano(texto) {
  return texto.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
}

// {id del nodo del mapa (n0, n1…): texto completo}
export function textosPorNodo(respuesta) {
  const textos = {};
  const recorrer = (nodo) => {
    if (!nodo) return;
    if (nodo.type === "statement-map-node" && respuesta.statements && respuesta.statements[nodo.title]) {
      textos[nodo.id] = plano(textoDe(respuesta.statements[nodo.title].members));
    } else if (nodo.type === "argument-map-node" && respuesta.arguments && respuesta.arguments[nodo.title]) {
      const arg = respuesta.arguments[nodo.title];
      textos[nodo.id] = plano(textoDe(arg.descriptions || arg.members));
    }
    (nodo.children || []).forEach(recorrer);
  };
  ((respuesta.map && respuesta.map.nodes) || []).forEach(recorrer);
  return textos;
}

const RE_ID_NODO = /<title>([^<]*)<\/title>/;

/* Además del color, cada relación tiene su trazo, para que se distingan sin
   depender del color (daltonismo, impresión en gris): a favor, continua;
   en contra, discontinua; socavamiento, punteada; contrarias, raya-punto. */
const TRAZOS = {
  attack: "7,4",
  undercut: "2,4",
  contrary: "8,3,2,3",
  contradictory: "8,3,2,3",
};
export function marcarRelaciones(svg) {
  return svg.replace(/<g id="edge\d+" class="edge">[\s\S]*?<\/g>\n<\/g>/g, (arista) => {
    const tipo = (arista.match(/xlink:title="([a-z]+)"/) || [])[1];
    const trazo = TRAZOS[tipo];
    if (!trazo) return arista;
    return arista.replace(/<path fill="none"/, `<path fill="none" stroke-dasharray="${trazo}"`);
  })
    // El borde negro de Graphviz se ve duro sobre fondo claro y no se ve sobre
    // el oscuro: un borde translúcido funciona en los dos.
    .replace(/stroke="black"/g, 'stroke="#16181f" stroke-opacity="0.35"');
}

export function agregarTextoCompleto(svg, textos = {}) {
  return svg.replace(RE_NODO, (todo, inicio, medio, globo, cierreA, figura, textosSvg, fin) => {
    const id = (todo.match(RE_ID_NODO) || [, ""])[1];
    const completo = textos[id] || desescapar(globo).replace(/\s+/g, " ").trim();
    // El globo del nodo (al pasar el puntero) lleva el texto completo.
    globo = escaparXml(completo).replace(/"/g, "&quot;");
    const textos_ = textosSvg;
    const conGlobo = `${inicio}node${medio}${globo}${cierreA}${figura}${textos_}${fin}`;
    const titulo = [...textos_.matchAll(/>([^<]*)<\/text>/g)].map((m) => desescapar(m[1])).join(" ");
    const marco = caja(figura);
    if (!completo || !marco || comparable(completo) === comparable(titulo)) return conGlobo;
    const ancho = marco.ancho - 2 * PADDING;
    const alto = marco.alto - 2 * PADDING;
    if (ancho <= 0 || alto <= 0) return conGlobo;
    const { tam, lineas } = ajustar(completo, ancho, alto);
    const fuente = (textos_.match(/font-family="([^"]*)"/) || [, "Georgia, serif"])[1];
    const color = (textos_.match(/fill="([^"]*)"/) || [, "#1a1d26"])[1];
    const arriba = marco.y + PADDING + (alto - lineas.length * tam * INTERLINEA) / 2;
    // Los renglones se escriben con letra de tamaño normal (LETRA_BASE) y el
    // grupo se reduce con una transformación. Con un font-size diminuto, los
    // navegadores que imponen una letra mínima (Chrome, sobre todo en Android)
    // agrandan el texto y lo sacan de la caja.
    const k = tam / LETRA_BASE;
    const x0 = marco.x + PADDING;
    const renglones = lineas.map((linea, i) => {
      const y = (arriba + tam * INTERLINEA * (i + 1) - tam * (INTERLINEA - 1) - tam * 0.15 - arriba) / k;
      return `<text xml:space="preserve" text-anchor="start" x="0" y="${y.toFixed(2)}" ` +
        `font-family="${fuente}" font-size="${LETRA_BASE}" fill="${color}">${escaparXml(linea)}</text>\n`;
    }).join("");
    return `${inicio}node ap-revela${medio}${globo}${cierreA}${figura}` +
      `<g class="ap-n-titulo">\n${textos_}</g>\n` +
      `<g class="ap-n-texto" data-tam="${tam.toFixed(2)}" data-escala="${k.toFixed(4)}" opacity="0" ` +
      `transform="translate(${x0.toFixed(2)} ${arriba.toFixed(2)}) scale(${k.toFixed(4)})">\n${renglones}</g>\n${fin}`;
  });
}

// Quita el envoltorio y los atributos que el visor no usa (data-line, has-line).
function limpiarHtml(html) {
  if (!html) return null;
  const limpio = String(html)
    .replace(/\s+data-line="\d+"/g, "")
    .replace(/\s*\bhas-line\b/g, "")
    .replace(/class="\s+/g, 'class="')
    // El exportador deja sin cerrar la regla de inferencia vacía
    // («<span class="inference-rules"></div>»); se cierra aquí.
    .replace(/(<span class="inference-rules">)(<\/div>)/g, "$1</span>$2")
    .trim();
  return limpio || null;
}

async function renderizar(entrada) {
  const respuesta = await argdown.runAsync({
    ...structuredClone(CONFIG),
    input: entrada.argdown,
    process: PROCESO,
    html: { ...HTML },
    logLevel: "error",
    throwExceptions: false,
  });
  const lista = errores(respuesta);
  return {
    clave: entrada.clave,
    errores: lista,
    svg: lista.length || !respuesta.svg ? null
      : marcarRelaciones(agregarTextoCompleto(respuesta.svg, textosPorNodo(respuesta))),
    resaltado: respuesta.highlightedSource || null,
    html: lista.length ? null : limpiarHtml(respuesta.html),
  };
}

const archivo = process.argv[2];
if (!archivo) {
  console.error("Uso: node scripts/argdown_render.mjs entrada.json");
  process.exit(2);
}
const entradas = JSON.parse(readFileSync(archivo, "utf8"));
const salida = [];
for (const entrada of entradas) {
  try {
    salida.push(await renderizar(entrada));
  } catch (error) {
    salida.push({ clave: entrada.clave, errores: [String(error && error.message || error)], svg: null, resaltado: null, html: null });
  }
}
process.stdout.write(JSON.stringify(salida));
