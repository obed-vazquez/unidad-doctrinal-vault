/* Comprobación sin navegador del panel de creencias: qué abre la selección,
   qué conserva cada recorrido y cómo se busca una postura por su pregunta.

   Se ejecuta con `node prueba-creencias.js` desde recursos/diagramas/arbol-web/.
   Cubre los casos de specs/pruebas-creencias-opcionales.md que no dependen del
   DOM; los que sí (colores del resaltado, encuadre de la cámara, clics del
   cuestionario) siguen siendo verificación manual con ese documento. */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const datos = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'datos', 'posturas-creencias.json'), 'utf8')
);

const almacen = new Map();
const ventana = {
  localStorage: {
    getItem: (k) => (almacen.has(k) ? almacen.get(k) : null),
    setItem: (k, v) => almacen.set(k, String(v)),
    removeItem: (k) => almacen.delete(k)
  },
  matchMedia: () => ({ matches: false }),
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  setTimeout,
  clearTimeout
};
ventana.window = ventana;

const documento = {
  createElement(nombre) {
    if (nombre !== 'canvas') return {};
    return {
      getContext: () => ({
        font: '',
        measureText: (texto) => ({ width: texto.length * 7.1 })
      })
    };
  }
};

ventana.location = { search: '', pathname: '/index.html', href: 'file:///index.html' };
ventana.history = { replaceState() {} };

const contexto = vm.createContext(Object.assign(ventana, {
  document: documento,
  console,
  URLSearchParams, encodeURIComponent, decodeURIComponent,
  Map, Set, Math, JSON, Object, Array, String, Number, Boolean, isFinite,
  RegExp, Error, Infinity, Date
}));

['js/state.js', 'js/edits.js', 'js/layout.js', 'js/search.js', 'js/creencias.js']
  .forEach((archivo) => {
    vm.runInContext(fs.readFileSync(path.join(__dirname, archivo), 'utf8'), contexto, {
      filename: archivo
    });
  });

const Arbol = contexto.Arbol;
const Busqueda = Arbol.Busqueda;
const Creencias = Arbol.Creencias;
const grafo = Arbol.construirGrafo(datos);

const fallos = [];
function comprobar(nombre, condicion, detalle) {
  if (condicion) {
    console.log('  ok   ' + nombre);
  } else {
    console.log('  FALLA ' + nombre + (detalle ? ' → ' + detalle : ''));
    fallos.push(nombre);
  }
}

/* ---------------------------------------------------------- sujetos ------ */

const posturas = Busqueda.listaPosturasSueltas(datos, grafo);
const tradiciones = Busqueda.listaTradiciones(datos);

function postura(pid) {
  return posturas.filter((p) => p.posturaIds[0] === pid)[0];
}
function tradicion(nombre) {
  return tradiciones.filter((t) => t.nombre === nombre)[0];
}
const nodoDe = (pid) => grafo.idDePostura(pid);

/* Los sujetos se eligen por su lugar en el árbol, no por id: los ids se
   renumeran cada vez que el documento gana o pierde una postura. */
const nodoPostura = (pid) => grafo.nodos.get(nodoDe(pid));
const unaEntrada = (pid) => nodoPostura(pid).entradas.length === 1;
const conNombre = (pid) => !datos.postures[pid].is_unnamed;

// Todo lo que hay por encima de una postura, subiendo por el grafo. Es la
// cuenta independiente contra la que se compara lo que resuelve el panel.
function arribaDe(pid) {
  const nodos = new Set();
  const preguntas = new Set();
  const pila = [nodoDe(pid)];
  while (pila.length) {
    grafo.nodos.get(pila.pop()).entradas.forEach((a) => {
      if (a.tipo === 'respuesta') preguntas.add(a.preguntaId);
      if (nodos.has(a.desde)) return;
      nodos.add(a.desde);
      pila.push(a.desde);
    });
  }
  return { nodos, preguntas };
}
const profundidad = (pid) => arribaDe(pid).preguntas.size;

// Pregunta de dos respuestas, ambas a posturas con nombre y de una sola
// entrada, planteada por una postura también de una sola entrada. La más
// profunda de todas: así su camino pasa por convergencias y varios ejes.
const PREGUNTA_AB = Object.values(datos.questions).filter((q) =>
  q.answers.length === 2 && q.origin_posture_ids.length === 1
  && !datos.postures[q.origin_posture_ids[0]].is_root
  && unaEntrada(q.origin_posture_ids[0])
  && q.answers.every((a) => conNombre(a.target_posture_id) && unaEntrada(a.target_posture_id)))
  .sort((a, b) => profundidad(b.answers[0].target_posture_id)
    - profundidad(a.answers[0].target_posture_id))[0];
const RESPUESTA_A = PREGUNTA_AB.answers[1];
const ID_A = RESPUESTA_A.target_posture_id;
const ID_B = PREGUNTA_AB.answers[0].target_posture_id;
// La postura que plantea la pregunta, y la pregunta que lleva hasta ella.
const ID_ORIGEN = PREGUNTA_AB.origin_posture_ids[0];
const PREGUNTA_ORIGEN = nodoPostura(ID_ORIGEN).entradas[0].preguntaId;
const arribaA = arribaDe(ID_A);

// Otra rama: ni por encima ni por debajo de A, y con otra pregunta.
const enOtraRama = (pid) => unaEntrada(pid) && nodoPostura(pid).entradas[0].tipo === 'respuesta'
  && nodoPostura(pid).entradas[0].preguntaId !== PREGUNTA_AB.id
  && !arribaA.nodos.has(nodoDe(pid)) && !arribaDe(pid).nodos.has(nodoDe(ID_A));
const ID_C = posturas.map((p) => p.posturaIds[0])
  .filter((pid) => conNombre(pid) && enOtraRama(pid))
  .sort((a, b) => profundidad(b) - profundidad(a))[0];
const PREGUNTA_C = nodoPostura(ID_C).entradas[0].preguntaId;

// Destino de una respuesta cuya aclaración no se repite en el documento.
const normal = (texto) => Busqueda.normalizar
  ? Busqueda.normalizar(texto) : String(texto).toLowerCase();
const RESPUESTA_D = Object.values(datos.questions)
  .reduce((todas, q) => todas.concat(q.answers), [])
  .filter((a) => a.gloss && unaEntrada(a.target_posture_id)
    && posturas.filter((p) => p.busqueda.indexOf(normal(a.gloss)) !== -1).length <= 1)[0];
const ID_D = RESPUESTA_D.target_posture_id;

// Una religión profunda, y otra fuera del camino de A, ambas de una postura.
const religionesSimples = tradiciones.filter((t) =>
  t.posturaIds.length === 1 && unaEntrada(t.posturaIds[0]));
const RELIGION_A = religionesSimples.slice().sort((a, b) =>
  profundidad(b.posturaIds[0]) - profundidad(a.posturaIds[0]))[0];
const ID_RELIGION_A = RELIGION_A.posturaIds[0];
const RELIGION_B = religionesSimples.filter((t) => t !== RELIGION_A
  && enOtraRama(t.posturaIds[0]))[0];
const ID_RELIGION_B = RELIGION_B.posturaIds[0];

const POSTURA_A = postura(ID_A);
const POSTURA_B = postura(ID_B);
const POSTURA_C = postura(ID_C);
const POSTURA_D = postura(ID_D);

console.log('\n== Sujetos de prueba ==');
console.log('  A=' + POSTURA_A.nombre + ' · B=' + POSTURA_B.nombre + ' · C=' + POSTURA_C.nombre
  + ' · D=' + POSTURA_D.nombre + ' · religiones: ' + RELIGION_A.nombre + ', '
  + RELIGION_B.nombre);
comprobar('los seis sujetos del documento existen en el corpus',
  !!(POSTURA_A && POSTURA_B && POSTURA_C && POSTURA_D && RELIGION_A && RELIGION_B));

/* ------------------------------- la pregunta que lleva a la postura ------ */

console.log('\n== Pregunta y respuesta que definen una postura ==');

const entradaA = Creencias.entradaDePostura(grafo, datos, ID_A);
comprobar('la entrada de una postura es la pregunta que lleva a ella',
  entradaA && entradaA.pregunta.id === PREGUNTA_AB.id, entradaA && entradaA.pregunta.id);
comprobar('con la respuesta que efectivamente lleva a ella',
  entradaA && entradaA.clave === RESPUESTA_A.key && entradaA.respuesta.key === RESPUESTA_A.key,
  entradaA && entradaA.clave);

/* El caso que delataba el defecto: una postura plantea una pregunta, pero la
   que lleva HASTA ella es la anterior. Antes se tomaba la que plantea. */
const entradaOrigen = Creencias.entradaDePostura(grafo, datos, ID_ORIGEN);
comprobar('una postura que plantea pregunta propia se indexa por la que lleva a ella',
  entradaOrigen && entradaOrigen.pregunta.id === PREGUNTA_ORIGEN
  && PREGUNTA_ORIGEN !== PREGUNTA_AB.id,
  entradaOrigen && entradaOrigen.pregunta.id);

comprobar('la respuesta devuelta siempre pertenece a la pregunta devuelta',
  posturas.every((p) => {
    const e = Creencias.entradaDePostura(grafo, datos, p.posturaIds[0]);
    if (!e || !e.respuesta) return true;
    return (e.pregunta.answers || []).some((r) => r.key === e.respuesta.key);
  }));

/* ------------------------------------------------ búsqueda por pregunta -- */

console.log('\n== Búsqueda por pregunta y por respuesta ==');

const TEXTO_AB = PREGUNTA_AB.formal_text;
const porPregunta = Busqueda.filtrar(posturas, TEXTO_AB).map((p) => p.posturaIds[0]);
comprobar('buscar la pregunta devuelve las posturas que esa pregunta abre',
  porPregunta.indexOf(ID_B) !== -1 && porPregunta.indexOf(ID_A) !== -1,
  porPregunta.join(','));
comprobar('y no la postura que la formula',
  porPregunta.indexOf(ID_ORIGEN) === -1, porPregunta.join(','));

const PREGUNTA_RAIZ = datos.questions[datos.root_questions[0]];
const porRaiz = Busqueda.filtrar(posturas, PREGUNTA_RAIZ.formal_text).map((p) => p.posturaIds[0]);
comprobar('buscar la pregunta raíz encuentra las posturas que abre',
  PREGUNTA_RAIZ.answers.length > 0
  && PREGUNTA_RAIZ.answers.every((r) => porRaiz.indexOf(r.target_posture_id) !== -1),
  porRaiz.join(','));

const porRespuesta = Busqueda.filtrar(posturas, RESPUESTA_D.gloss).map((p) => p.posturaIds[0]);
comprobar('buscar el texto de una respuesta devuelve solo su destino',
  porRespuesta.length === 1 && porRespuesta[0] === ID_D, porRespuesta.join(','));

comprobar('la búsqueda ignora acentos y mayúsculas',
  Busqueda.filtrar(posturas, TEXTO_AB.toUpperCase()).length === porPregunta.length
  && Busqueda.filtrar(posturas, TEXTO_AB.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
    .length === porPregunta.length);

comprobar('un texto que no existe no devuelve nada',
  Busqueda.filtrar(posturas, 'xyzxyz-no-existe').length === 0);

comprobar('las religiones se buscan por nombre, no por pregunta',
  Busqueda.filtrar(tradiciones, RELIGION_A.nombre).indexOf(RELIGION_A) !== -1
  && Busqueda.filtrar(tradiciones, TEXTO_AB).length === 0);

/* -------------------------------------------------- posturas sin nombre -- */

console.log('\n== Posturas sin nombre ==');

comprobar('entran en la lista para poder buscarlas',
  posturas.some((p) => p.sinNombre));
comprobar('el panel no las enseña mientras no se busque nada',
  Busqueda.visiblesEnPanel(posturas, '', []).every((p) => !p.sinNombre));
const unaSinNombrePrevia = posturas.filter((p) => p.sinNombre)[0];
const textoSinNombre = Creencias.entradaDePostura(grafo, datos,
  unaSinNombrePrevia.posturaIds[0]).pregunta.formal_text;
comprobar('al buscar sí aparecen',
  Busqueda.visiblesEnPanel(Busqueda.filtrar(posturas, textoSinNombre), textoSinNombre, [])
    .indexOf(unaSinNombrePrevia) !== -1);

const unaSinNombre = unaSinNombrePrevia;
comprobar('una vez marcada sigue a la vista aunque se borre la búsqueda',
  Busqueda.visiblesEnPanel(posturas, '', [unaSinNombre.posturaIds[0]])
    .some((p) => p.posturaIds[0] === unaSinNombre.posturaIds[0]));
comprobar('y al desmarcarla vuelve a ocultarse',
  !Busqueda.visiblesEnPanel(posturas, '', [])
    .some((p) => p.posturaIds[0] === unaSinNombre.posturaIds[0]));
comprobar('se distinguen entre sí por la pregunta que lleva a ellas',
  posturas.filter((p) => p.sinNombre)
    .every((p) => !!Creencias.entradaDePostura(grafo, datos, p.posturaIds[0])));

/* ------------------------------------------------- apertura del panel ---- */

console.log('\n== Lo que el panel abre en el árbol ==');

const aperturaA = Creencias.apertura(grafo, datos, [POSTURA_A]);
const aperturaReligionA = Creencias.apertura(grafo, datos, [RELIGION_A]);

comprobar('la apertura de una postura llega hasta su nodo',
  aperturaA.nodos.has(nodoDe(ID_A)));
comprobar('y trae las respuestas de todo su camino',
  Object.keys(aperturaA.respuestas).sort().join() === Array.from(arribaA.preguntas).sort().join(),
  Object.keys(aperturaA.respuestas).length + ' de ' + arribaA.preguntas.size);

const soloRaiz = Arbol.nodosVisibles(grafo, {}, 'indagatorio', null, null);
comprobar('sin panel, el indagatorio arranca solo con la raíz',
  soloRaiz.size === 1, 'visibles=' + soloRaiz.size);

/* El defecto H-5: marcar una religión no volvía visibles sus nodos en los
   recorridos que se dibujan a partir de las respuestas. */
const conReligion = Arbol.nodosVisibles(grafo, {}, 'indagatorio', null, aperturaReligionA);
comprobar('marcar una religión abre el árbol hasta su postura en indagatorio',
  conReligion.has(nodoDe(ID_RELIGION_A)), 'visibles=' + conReligion.size);
comprobar('y también en limpio',
  Arbol.nodosVisibles(grafo, {}, 'limpio', null, aperturaReligionA).has(nodoDe(ID_RELIGION_A)));

comprobar('en el cuestionario las religiones no aportan resaltado',
  Creencias.resaltadoDeTradiciones(grafo, datos, [RELIGION_A], 'cuestionario').size === 0);
comprobar('fuera del cuestionario el resaltado cubre el camino entero',
  Creencias.resaltadoDeTradiciones(grafo, datos, [RELIGION_A], 'indagatorio')
    .has(nodoDe(ID_RELIGION_A)));

const coincidentesPostura = Creencias.nodosCoincidentes(grafo, [POSTURA_A]);
comprobar('la postura marcada coincide con su tarjeta en el árbol',
  coincidentesPostura.size === 1 && coincidentesPostura.has(nodoDe(ID_A)));
const coincidentesReligion = Creencias.nodosCoincidentes(grafo, [RELIGION_A]);
comprobar('la religión marcada coincide con la tarjeta de su postura',
  coincidentesReligion.size >= 1 && coincidentesReligion.has(nodoDe(ID_RELIGION_A)));

/* ------------------------------ cada recorrido conserva su regla --------- */

console.log('\n== El panel suma sin romper el recorrido ==');

const indagatorioA = Arbol.nodosVisibles(grafo, {}, 'indagatorio', null, aperturaA);
comprobar('el indagatorio sigue revelando el hermano de cada respuesta',
  indagatorioA.has(nodoDe(ID_B)), 'no apareció ' + POSTURA_B.nombre);
comprobar('y lo deja atenuado, no como parte de la ruta',
  Arbol.nodosDeshabilitados(grafo, {}, indagatorioA, aperturaA).has(nodoDe(ID_B)));
comprobar('sin atenuar nunca los nodos de la propia ruta',
  !Arbol.nodosDeshabilitados(grafo, {}, indagatorioA, aperturaA).has(nodoDe(ID_A)));

const limpioA = Arbol.nodosVisibles(grafo, {}, 'limpio', null, aperturaA);
comprobar('el limpio sigue enseñando una sola rama por pregunta',
  limpioA.has(nodoDe(ID_A)) && !limpioA.has(nodoDe(ID_B)));

const expandidos = new Set();
const exploracionA = Arbol.nodosVisibles(grafo, {}, 'exploracion', expandidos, aperturaA);
comprobar('en exploración la apertura abre la ruta sin tocar lo expandido',
  exploracionA.has(nodoDe(ID_A)) && expandidos.size === 0);

const exploracionReligion = Arbol.nodosVisibles(grafo, {}, 'exploracion', new Set(), aperturaReligionA);
comprobar('en exploración una religión deja visibles sus nodos (no los oculta)',
  exploracionReligion.has(nodoDe(ID_RELIGION_A)), 'visibles=' + exploracionReligion.size);

/* Dos posturas contrapuestas: las dos ramas quedan a la vista. */
const aperturaAB = Creencias.apertura(grafo, datos, [POSTURA_A, POSTURA_B]);
const indagatorioAB = Arbol.nodosVisibles(grafo, {}, 'indagatorio', null, aperturaAB);
comprobar('dos posturas contrarias abren sus dos ramas',
  indagatorioAB.has(nodoDe(ID_B)) && indagatorioAB.has(nodoDe(ID_A)));

/* ------------------------ cuestionario: solo preguntas definitorias ------- */

console.log('\n== Cuestionario: varias posturas en el panel ==');

function idsPreguntasDefinitorias(posturaIds) {
  var ids = new Set();
  posturaIds.forEach(function (pid) {
    var entrada = Creencias.entradaDePostura(grafo, datos, pid);
    if (entrada && entrada.pregunta) ids.add(entrada.pregunta.id);
  });
  return ids;
}

const definitoriasA = idsPreguntasDefinitorias([ID_A]);
comprobar('una postura muestra solo su pregunta definitoria (no ancestros)',
  definitoriasA.size === 1 && definitoriasA.has(PREGUNTA_AB.id), Array.from(definitoriasA).join(','));

const definitoriasAB = idsPreguntasDefinitorias([ID_B, ID_A]);
comprobar('dos posturas hermanas comparten una sola pregunta definitoria',
  definitoriasAB.size === 1 && definitoriasAB.has(PREGUNTA_AB.id), Array.from(definitoriasAB).join(','));

const definitoriasAC = idsPreguntasDefinitorias([ID_A, ID_C]);
comprobar('dos posturas de ramas distintas muestran sus dos preguntas definitorias',
  definitoriasAC.size === 2
  && definitoriasAC.has(PREGUNTA_AB.id) && definitoriasAC.has(PREGUNTA_C),
  Array.from(definitoriasAC).join(','));

// Una postura intermedia (tiene preguntas arriba y abajo): la que plantea la
// pregunta de A y B.
const definitoriasIntermedia = idsPreguntasDefinitorias([ID_ORIGEN]);
comprobar('postura intermedia: solo su pregunta, no las preguntas ancestro del camino',
  definitoriasIntermedia.size === 1 && definitoriasIntermedia.has(PREGUNTA_ORIGEN),
  Array.from(definitoriasIntermedia).join(','));

comprobar('en el nodo raíz no hay postura seleccionable (solo Existencia)',
  !!(datos.postures.PR1 && datos.postures.PR1.is_root));

const estadoQ1Contestada = {
  grafo: grafo,
  datos: datos,
  divulgacion: 'cuestionario',
  panelAbierto: true,
  posturasSueltas: ['P1'],
  posturasExploradasCuestionario: [],
  respuestas: { Q1: 'A' }
};
comprobar('Creacionismo con Q1 ya respondida no activa vista previa',
  !Creencias.enModoDefinitoriasCuestionario(estadoQ1Contestada));
comprobar('Creacionismo con Q1 ya respondida no cuenta como pendiente en el quiz',
  !(Creencias.posturasConPreguntaEnCuestionario(estadoQ1Contestada) || []).length);
comprobar('Creacionismo sigue marcado en el panel aunque Q1 ya esté respondida',
  estadoQ1Contestada.posturasSueltas.indexOf('P1') !== -1);

const resolucionA = Busqueda.resolver(grafo, datos, POSTURA_A);
const entradaDeA = Creencias.entradaDePostura(grafo, datos, ID_A);
const rutasSinDefinitoria = {};
Object.keys(resolucionA.respuestas).forEach(function (qid) {
  if (qid !== entradaDeA.pregunta.id) rutasSinDefinitoria[qid] = resolucionA.respuestas[qid];
});
const visiblesQuiz = Arbol.nodosVisibles(grafo, rutasSinDefinitoria, 'limpio', null);
let definitoriaPendiente = false;
visiblesQuiz.forEach(function (id) {
  var n = grafo.nodos.get(id);
  if (n && n.preguntaId === entradaDeA.pregunta.id
    && rutasSinDefinitoria[n.preguntaId] == null) definitoriaPendiente = true;
});
comprobar('Explorar en cuestionario deja pendiente la pregunta definitoria',
  definitoriaPendiente);

const pendientesExplorado = Creencias.preguntasDefinitorias(grafo, datos, [ID_ORIGEN]);
comprobar('tras Explorar la postura intermedia solo se muestra su pregunta definitoria',
  pendientesExplorado.length === 1 && pendientesExplorado[0].preguntaId === PREGUNTA_ORIGEN,
  pendientesExplorado.map(function (n) { return n.preguntaId; }).join(','));

const POSTURA_INTERMEDIA = postura(ID_ORIGEN);
const resolucionIntermedia = Busqueda.resolver(grafo, datos, POSTURA_INTERMEDIA);
const entradaIntermedia = Creencias.entradaDePostura(grafo, datos, ID_ORIGEN);
const rutasIntermedia = {};
Object.keys(resolucionIntermedia.respuestas).forEach(function (qid) {
  if (qid !== entradaIntermedia.pregunta.id) rutasIntermedia[qid] = resolucionIntermedia.respuestas[qid];
});
const estadoExplorado = {
  grafo: grafo,
  datos: datos,
  divulgacion: 'cuestionario',
  panelAbierto: false,
  posturasSueltas: [],
  posturasExploradasCuestionario: [ID_ORIGEN],
  rutasExploradas: rutasIntermedia,
  respuestas: {}
};
comprobar('la postura intermedia explorada activa modo definitorias',
  Creencias.enModoDefinitoriasCuestionario(estadoExplorado));
const defsExplorado = Creencias.preguntasDefinitorias(
  grafo, datos, Creencias.posturasConPreguntaEnCuestionario(estadoExplorado));
let limpioPendientes = 0;
Arbol.nodosVisibles(grafo, rutasIntermedia, 'limpio', null).forEach(function (id) {
  var n = grafo.nodos.get(id);
  if (n && n.preguntaId && rutasIntermedia[n.preguntaId] == null) limpioPendientes++;
});
comprobar('el escaneo limpio mostraría convergencias extra (regresión)',
  limpioPendientes > 1, 'pendientes=' + limpioPendientes);
comprobar('pero modo definitorias sigue mostrando solo la suya',
  defsExplorado.length === 1 && defsExplorado[0].preguntaId === PREGUNTA_ORIGEN,
  defsExplorado.map(function (n) { return n.preguntaId; }).join(','));

const aperturaAC = Creencias.apertura(grafo, datos, [POSTURA_A, POSTURA_C]);
comprobar('dos posturas de ramas distintas abren las dos',
  aperturaAC.nodos.has(nodoDe(ID_A)) && aperturaAC.nodos.has(nodoDe(ID_C)));

/* -------------------------------- el panel no reescribe nada del usuario - */

console.log('\n== El panel no toca lo que el usuario respondió ==');

const respuestasUsuario = { Q1: 'A', Q2: 'A' };
const antes = JSON.stringify(respuestasUsuario);
Arbol.nodosVisibles(grafo, respuestasUsuario, 'indagatorio', null, aperturaA);
comprobar('dibujar con la apertura no modifica las respuestas',
  JSON.stringify(respuestasUsuario) === antes);

const expandidosPrevios = new Set(['T:PR1']);
Arbol.nodosVisibles(grafo, {}, 'exploracion', expandidosPrevios, aperturaA);
comprobar('ni la expansión guardada del recorrido',
  expandidosPrevios.size === 1 && expandidosPrevios.has('T:PR1'));

/* Cerrar el panel es dejar de pasar la apertura: el árbol vuelve solo. */
comprobar('al cerrar el panel el árbol vuelve a su estado base',
  Arbol.nodosVisibles(grafo, {}, 'indagatorio', null, null).size === soloRaiz.size);

/* --------------------------------------------------------- predicados --- */

console.log('\n== Dónde opera cada control ==');

comprobar('las religiones quedan fuera del cuestionario',
  !Creencias.religionesDisponibles('cuestionario'));
comprobar('y operan en todos los demás recorridos',
  ['indagatorio', 'limpio', 'exploracion', 'completo', 'edicion']
    .every((r) => Creencias.religionesDisponibles(r)));

comprobar('«Explorar todas» está deshabilitado en el cuestionario',
  !Creencias.explorarTodasDisponible('cuestionario'));
comprobar('y habilitado en el resto',
  ['indagatorio', 'limpio', 'exploracion', 'completo', 'edicion']
    .every((r) => Creencias.explorarTodasDisponible(r)));

comprobar('el panel solo pinta si está abierto y hay algo marcado',
  !Creencias.afectaArbol(false, [RELIGION_A], [])
  && !Creencias.afectaArbol(true, [], [])
  && Creencias.afectaArbol(true, [], [ID_A]));

/* ------------------------------------------ expansión por recorrido ------ */

console.log('\n== Cajones de expansión ==');

const Estado = Arbol.Estado;
Estado.datos = datos;
Estado.grafo = grafo;
Estado._oyentes = [];
Estado.respuestas = {};
Estado.superpuestas = {};
Estado.rutasExploradas = {};
Estado.aperturaCreencias = null;
Estado.expandidosPorRecorrido = {};
Estado.expandidos = new Set();
Estado.divulgacion = 'exploracion';

Estado.expandidos = new Set(['T:PR1']);
Estado.sincronizarExpandidosGuardados();
Estado.fijarDivulgacion('limpio');
Estado.fijarDivulgacion('indagatorio');
comprobar('indagatorio, limpio y exploración comparten expansión',
  Estado.expandidos.has('T:PR1'), Array.from(Estado.expandidos).join(','));

Estado.fijarDivulgacion('completo');
Estado.expandidos = new Set(['T:P1']);
Estado.sincronizarExpandidosGuardados();
Estado.fijarDivulgacion('edicion');
comprobar('árbol completo y edición no se prestan la suya',
  !Estado.expandidos.has('T:P1'), Array.from(Estado.expandidos).join(','));

Estado.fijarDivulgacion('completo');
comprobar('y cada uno recupera la propia al volver',
  Estado.expandidos.has('T:P1'), Array.from(Estado.expandidos).join(','));

Estado.fijarDivulgacion('exploracion');
comprobar('el cajón compartido sigue intacto tras pasar por los separados',
  Estado.expandidos.has('T:PR1'), Array.from(Estado.expandidos).join(','));

/* --------------------------------------- las ramas fijadas sobreviven ---- */

console.log('\n== Ramas fijadas por «Explorar» ==');

Estado.expandidos = new Set();
Estado.expandidosPorRecorrido = {};
Estado.divulgacion = 'indagatorio';
Estado.rutasExploradas = Creencias.apertura(grafo, datos, [POSTURA_A]).respuestas;

comprobar('la rama fijada se ve sin que el usuario respondiera nada',
  Estado.visibles().has(nodoDe(ID_A)));

Estado.divulgacion = 'cuestionario';
comprobar('y sigue rigiendo dentro del cuestionario',
  Object.keys(Estado.respuestasEfectivas()).sort().join()
    === Array.from(arribaA.preguntas).sort().join(),
  Object.keys(Estado.respuestasEfectivas()).length + ' de ' + arribaA.preguntas.size);

Estado.divulgacion = 'limpio';
comprobar('en limpio dibuja su rama y no la hermana',
  Estado.visibles().has(nodoDe(ID_A)) && !Estado.visibles().has(nodoDe(ID_B)));

Estado.aperturaCreencias = Creencias.apertura(grafo, datos, [RELIGION_B]);
const conAmbas = Estado.visibles();
Estado.aperturaCreencias = null;
comprobar('cerrar el panel no colapsa la rama fijada',
  conAmbas.has(nodoDe(ID_RELIGION_B)) && Estado.visibles().has(nodoDe(ID_A))
  && !Estado.visibles().has(nodoDe(ID_RELIGION_B)));

/* ---------------- «Sin respuesta» tras «Explorar» en cuestionario -------- */

console.log('\n== «Sin respuesta» tras «Explorar» en cuestionario ==');

function preguntasPendientesQuiz(estado) {
  var resp = estado.respuestasEfectivas();
  var vis = Arbol.nodosVisibles(grafo, resp, 'limpio', estado.expandidos,
    null, estado.ramasSinRespuesta);
  var lista = [];
  var vistos = new Set();
  vis.forEach(function (id) {
    var n = grafo.nodos.get(id);
    if (!n || !n.preguntaId) return;
    if (resp[n.preguntaId] != null) return;
    if (estado.ramasSinRespuesta && estado.ramasSinRespuesta[n.preguntaId]) return;
    if (vistos.has(n.preguntaId)) return;
    vistos.add(n.preguntaId);
    lista.push(n.preguntaId);
  });
  return lista.sort();
}

// Una pregunta cuyas respuestas llevan todas a posturas sin nombre, con algún
// ancestro de varios ejes: al responderla quedan abiertos los otros ejes.
const PREGUNTA_SN = Object.values(datos.questions).find((q) =>
  q.answers.length === 2
  && q.answers.every((a) => !conNombre(a.target_posture_id) && unaEntrada(a.target_posture_id))
  && Array.from(arribaDe(q.answers[0].target_posture_id).nodos).some((id) =>
    grafo.nodos.get(id).salidas.filter((a) => a.tipo === 'eje').length > 1));
const idsSinNombre = PREGUNTA_SN.answers.map((a) => a.target_posture_id);
const ID_SN = idsSinNombre[0];
const posturasSN = Busqueda.filtrar(posturas, PREGUNTA_SN.formal_text);
comprobar('buscar esa pregunta devuelve sus dos posturas sin nombre',
  posturasSN.length === 2 && posturasSN.every((p) => p.sinNombre)
  && idsSinNombre.every((pid) => posturasSN.some((p) => p.posturaIds[0] === pid)),
  PREGUNTA_SN.id + ': ' + posturasSN.map((p) => p.posturaIds[0]).join(','));

Estado.respuestas = {};
Estado.rutasExploradas = {};
Estado.ramasSinRespuesta = {};
Estado.posturasExploradasCuestionario = [];
Estado.divulgacion = 'cuestionario';

const POSTURA_SN = posturasSN.find((p) => p.posturaIds[0] === ID_SN);
const resolucionSN = Busqueda.resolver(grafo, datos, POSTURA_SN);
const entradaSN = Creencias.entradaDePostura(grafo, datos, ID_SN);
const rutasSN = {};
Object.keys(resolucionSN.respuestas).forEach(function (qid) {
  if (qid !== entradaSN.pregunta.id) rutasSN[qid] = resolucionSN.respuestas[qid];
});
Estado.rutasExploradas = rutasSN;
Estado.posturasExploradasCuestionario = [ID_SN];

Estado.responder(entradaSN.pregunta.id, entradaSN.clave);
Estado.posturasExploradasCuestionario = Creencias.retirarPosturasContestadas(
  grafo, datos, Estado.posturasExploradasCuestionario, entradaSN.pregunta.id);

const antesSinRespuesta = preguntasPendientesQuiz(Estado);
comprobar('tras responder la definitoria quedan preguntas laterales abiertas',
  antesSinRespuesta.length > 0
  && antesSinRespuesta.indexOf(entradaSN.pregunta.id) === -1, antesSinRespuesta.join(','));
const LATERAL = antesSinRespuesta[0];

Estado.marcarSinRespuesta(LATERAL);
comprobar('marcar «Sin respuesta» conserva la marca en ramasSinRespuesta',
  !!Estado.ramasSinRespuesta[LATERAL]);
comprobar('marcar «Sin respuesta» no borra respuestas ya elegidas',
  Estado.respuestas[entradaSN.pregunta.id] === entradaSN.clave);
const despuesSinRespuesta = preguntasPendientesQuiz(Estado);
comprobar('marcar «Sin respuesta» elimina esa pregunta de las pendientes',
  despuesSinRespuesta.indexOf(LATERAL) === -1, despuesSinRespuesta.join(','));
comprobar('la pregunta ya respondida sigue fuera de las pendientes',
  despuesSinRespuesta.indexOf(entradaSN.pregunta.id) === -1);

/* ------------------------- camino de «Explorar» solo en el árbol (D-7) -- */

console.log('\n== Camino de «Explorar» fuera del Cuestionario ==');

/* Fuera del Cuestionario, el camino de «Explorar» abre el árbol hasta la
   postura y se queda hasta que el usuario lo cierra; nunca cuenta como
   respuesta para el Cuestionario ni se guarda. */
function prepararCaminoSoloArbol() {
  Estado._oyentes = [];
  Estado.fijarDivulgacion('indagatorio');
  Estado.respuestas = {};
  Estado.certezas = {};
  Estado.superpuestas = {};
  Estado.ramasSinRespuesta = {};
  Estado.posturasExploradasCuestionario = [];
  Estado.rutasExploradas = {};
  Estado.rutasSoloArbol = {};
  Object.keys(resolucionA.respuestas).forEach(function (qid) {
    Estado.rutasSoloArbol[qid] = resolucionA.respuestas[qid];
  });
  Estado.exploradoSoloArbol = 'A';
  Estado.seleccionado = nodoDe(ID_A);
}

prepararCaminoSoloArbol();
comprobar('el nodo explorado está a la vista', Estado.visibles().has(nodoDe(ID_A)));
comprobar('el camino explorado no cuenta como respuesta del Cuestionario',
  Estado.respuestasEfectivas()[PREGUNTA_ORIGEN] === undefined);
Estado.seleccionado = null;
comprobar('deseleccionar no cierra el árbol explorado', Estado.visibles().has(nodoDe(ID_A)));

prepararCaminoSoloArbol();
Estado.responder(PREGUNTA_AB.id, RESPUESTA_A.key);
comprobar('responder «' + RESPUESTA_A.key + '» en el camino explorado conserva la selección',
  Estado.seleccionado === nodoDe(ID_A), String(Estado.seleccionado));
comprobar('tras responder, el nodo explorado sigue visible',
  Estado.visibles().has(nodoDe(ID_A)));

prepararCaminoSoloArbol();
Estado.fijarDivulgacion('cuestionario');
comprobar('en el Cuestionario el camino explorado fuera de él no se dibuja',
  Estado.respuestasDelArbol()[PREGUNTA_ORIGEN] === undefined);
Estado.fijarDivulgacion('indagatorio');

Estado.rutasSoloArbol = {};
Estado.exploradoSoloArbol = null;
Estado.rutasExploradas = {};
Estado.respuestas = {};

/* «No responder» cierra una rama del Cuestionario. En los recorridos que se
   abren por expansión (Edición y Exploración libre) no debe impedir que
   «Explorar» deje abierto el camino al cerrar el panel de Creencias. */
['edicion', 'exploracion'].forEach(function (modo) {
  Estado.fijarDivulgacion('cuestionario');
  Estado.expandidos = new Set();
  Estado.expandidosPorRecorrido = {};
  Estado.ramasSinRespuesta = {};
  Estado.ramasSinRespuesta[PREGUNTA_ORIGEN] = true;
  Estado.fijarDivulgacion(modo);
  const destino = Estado.grafo.idDePostura(ID_A);

  Estado.aperturaCreencias = Creencias.apertura(Estado.grafo, datos, [postura(ID_A)]);
  comprobar(modo + ': con el panel abierto se ve la postura marcada, aun tras «No responder»',
    Estado.visibles().has(destino));

  Busqueda.resolver(Estado.grafo, datos, postura(ID_A)).nodos.forEach(function (id) {
    Estado.expandidos.add(id);
  });
  Estado.aperturaCreencias = null;
  comprobar(modo + ': tras «Explorar» la postura sigue visible con el panel cerrado, aun tras «No responder»',
    Estado.visibles().has(destino));
  comprobar(modo + ': abrir el árbol no quita la marca de «No responder»',
    !!Estado.ramasSinRespuesta[PREGUNTA_ORIGEN]);
});
Estado.ramasSinRespuesta = {};
Estado.expandidos = new Set();
Estado.expandidosPorRecorrido = {};
Estado.fijarDivulgacion('indagatorio');

/* ------------------------- «Filtrar posturas» de una tradición --------- */

console.log('\n== «Filtrar posturas» de una tradición ==');

(function () {
  const conUna = tradiciones.find((t) => t.posturaIds.length === 1);
  const conVarias = tradiciones.find((t) => t.posturaIds.length > 1
    && t.posturaIds.some((pid) => !conNombre(pid)));

  const todas = tradiciones.every((t) => {
    const ids = Creencias.posturasDeTradicion(posturas, t).map((p) => p.posturaIds[0]);
    return ids.length === new Set(t.posturaIds).size
      && ids.every((pid) => t.posturaIds.indexOf(pid) !== -1);
  });
  comprobar('el filtro muestra exactamente las posturas de cada tradición, con o sin nombre', todas);

  const filtradas = Creencias.posturasDeTradicion(posturas, conVarias);
  const ajena = posturas.find((p) => !p.sinNombre
    && conVarias.posturaIds.indexOf(p.posturaIds[0]) === -1);
  comprobar('buscar dentro del filtro no devuelve posturas de otras tradiciones',
    Busqueda.filtrar(filtradas, ajena.nombre).every((p) =>
      conVarias.posturaIds.indexOf(p.posturaIds[0]) !== -1));

  comprobar('con una sola postura, filtrar la marca y conserva lo ya marcado',
    Creencias.marcadasTrasFiltrar(conUna, ['otra']).join() === 'otra,' + conUna.posturaIds[0]);
  comprobar('filtrar otra vez no la desmarca ni la duplica',
    Creencias.marcadasTrasFiltrar(conUna, conUna.posturaIds).join() === conUna.posturaIds.join());
  comprobar('con varias posturas, filtrar no marca ninguna',
    Creencias.marcadasTrasFiltrar(conVarias, []).length === 0);

  const n = conVarias.nombre;
  comprobar('el filtro sigue con el panel abierto y la tradición marcada',
    Creencias.filtroVigente(n, true, [conUna.nombre, n]) === n);
  comprobar('cerrar el panel quita el filtro', Creencias.filtroVigente(n, false, [n]) === null);
  comprobar('desmarcar la tradición quita el filtro',
    Creencias.filtroVigente(n, true, [conUna.nombre]) === null);

  Estado.filtroPosturas = n;
  Estado.guardar();
  comprobar('el filtro no se guarda',
    !Array.from(almacen.values()).some((v) => v.indexOf('filtroPosturas') !== -1));
  Estado.filtroPosturas = null;
})();

/* ------------------------- camino hasta el nodo seleccionado ---------- */

console.log('\n== Camino dorado hasta el nodo seleccionado ==');

/* Seleccionar un nodo (también una postura sin nombre o atenuada) dibuja el
   camino desde la raíz hasta él. Es solo dibujo: no toca respuestas ni
   Creencias. */
(function () {
  Estado._oyentes = [];
  Estado.fijarDivulgacion('indagatorio');
  Estado.respuestas = {};
  Estado.rutasExploradas = {};
  Estado.rutasSoloArbol = {};
  Estado.tradiciones = [];
  Estado.posturasSueltas = [];
  Object.keys(resolucionA.respuestas).forEach(function (qid) {
    Estado.respuestas[qid] = resolucionA.respuestas[qid];
  });
  const visibles = Estado.visibles();
  const caminoUsuario = Estado.caminoElegido();
  const fuera = Array.from(visibles).filter(function (id) { return !caminoUsuario.has(id); });
  comprobar('hay nodos a la vista fuera del camino del usuario (los que se atenúan)', fuera.length > 0);
  const antesResp = JSON.stringify(Estado.respuestas);
  const antesCre = JSON.stringify([Estado.tradiciones, Estado.posturasSueltas]);
  let bien = true;
  fuera.concat(Array.from(caminoUsuario)).forEach(function (id) {
    const camino = Arbol.caminoHastaNodo(grafo, id, visibles, [caminoUsuario]);
    if (!camino || !camino.nodos.has(id)) { bien = false; return; }
    const tocaRaiz = grafo.raices.some(function (r) { return camino.nodos.has(r); });
    const todoVisible = Array.from(camino.nodos).every(function (n) { return visibles.has(n); });
    const aristasBien = Array.from(camino.aristas).every(function (aid) {
      const a = grafo.aristas.get(aid);
      return a && camino.nodos.has(a.desde) && camino.nodos.has(a.hasta);
    });
    if (!tocaRaiz || !todoVisible || !aristasBien || camino.aristas.size !== camino.nodos.size - 1) bien = false;
  });
  comprobar('el camino de cada nodo visible llega a la raíz solo por nodos visibles', bien);
  const enCamino = Array.from(caminoUsuario).filter(function (id) { return id !== nodoDe(ID_A); })[0];
  const caminoA = Arbol.caminoHastaNodo(grafo, nodoDe(ID_A), visibles, [caminoUsuario]);
  comprobar('para un nodo del camino del usuario, se sigue ese mismo camino',
    Array.from(caminoA.nodos).every(function (id) { return caminoUsuario.has(id); }), String(enCamino));
  comprobar('un nodo que no está a la vista no tiene camino',
    Arbol.caminoHastaNodo(grafo, 'no-existe', visibles, [caminoUsuario]) === null);
  comprobar('calcular el camino no cambia respuestas ni Creencias',
    JSON.stringify(Estado.respuestas) === antesResp
    && JSON.stringify([Estado.tradiciones, Estado.posturasSueltas]) === antesCre);

  /* El camino se dibuja solo para lo seleccionado con clic o doble clic; lo
     que selecciona «Explorar» sigue seleccionado, sin camino. */
  const nodoA = nodoDe(ID_A);
  Estado.seleccionar(nodoA);
  comprobar('un nodo seleccionado con clic tiene camino', Estado.nodoConCamino() === nodoA);
  Estado.marcarPorExplorar(nodoA);
  comprobar('«Explorar» deja el nodo seleccionado, pero sin camino, aunque antes tuviera clic',
    Estado.seleccionado === nodoA && Estado.nodoConCamino() === null);
  const qid = Object.keys(resolucionA.respuestas)[0];
  Estado.responder(qid, resolucionA.respuestas[qid]);
  comprobar('responder tras «Explorar» conserva la selección y no dibuja el camino',
    Estado.seleccionado === nodoA && Estado.nodoConCamino() === null);
  Estado.marcarPorClic(nodoA);
  comprobar('un clic en el nodo explorado sí dibuja su camino', Estado.nodoConCamino() === nodoA);
  Estado.seleccionar(null);
  comprobar('al deseleccionar no queda camino', Estado.nodoConCamino() === null);

  /* Marcar la selección es solo dibujo: lo marcado en Creencias se conserva. */
  Estado.posturasSueltas = [ID_A];
  const marcadas = JSON.stringify([Estado.tradiciones, Estado.posturasSueltas]);
  const conserva = [
    function () { Estado.marcarPorClic(nodoA); },
    function () { Estado.marcarPorExplorar(nodoA); },
    function () { Estado.seleccionar(nodoA); },
    function () { Estado.seleccionar(null); }
  ].every(function (accion) {
    accion();
    return JSON.stringify([Estado.tradiciones, Estado.posturasSueltas]) === marcadas;
  });
  comprobar('marcar o quitar la selección no cambia lo marcado en Creencias', conserva);
  Estado.posturasSueltas = [];

  /* Rama no elegida: tiene camino, y sigue deshabilitada para responder. */
  const deshabilitados = Arbol.nodosDeshabilitados(grafo, Estado.respuestasDelArbol(), Estado.visibles());
  const rechazado = Array.from(deshabilitados)[0];
  const caminoRechazado = rechazado
    && Arbol.caminoHastaNodo(grafo, rechazado, Estado.visibles(), [Estado.caminoElegido()]);
  comprobar('un nodo de una rama no elegida tiene camino y sigue deshabilitado',
    !!caminoRechazado && caminoRechazado.nodos.has(rechazado) && caminoRechazado.aristas.size > 0);
  Estado.respuestas = {};
})();

console.log('\n' + (fallos.length
  ? fallos.length + ' comprobación(es) fallidas: ' + fallos.join(' | ')
  : 'Todas las comprobaciones pasaron.') + '\n');
process.exit(fallos.length ? 1 : 0);
