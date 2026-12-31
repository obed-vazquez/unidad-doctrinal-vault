/* Modelo de grafo, estado de la aplicación y persistencia local.
   Se carga como script clásico (no módulo) para que index.html funcione
   también con doble clic sobre file://, donde los módulos ES están vetados. */

(function (global) {
  'use strict';

  var Arbol = global.Arbol || (global.Arbol = {});
  var CLAVE_ALMACEN = 'arbol-posturas/v1';

  /* ------------------------------------------------------------ grafo ---- */

  /* Reglas de nodo (especificación §4.1):
     - Una postura con un solo eje cuya pregunta no converge se dibuja como
       TARJETA UNIFICADA: postura y pregunta comparten un recuadro.
     - Una postura sin ejes es una tarjeta terminal.
     - Una postura con dos o más ejes, o cuyo eje es una pregunta compartida
       por varias posturas, se parte: la postura ocupa su nodo base y cada
       pregunta cuelga en un recuadro de acento.
     Las preguntas convergentes (`A & B -> ...`) son un nodo único con varias
     aristas entrantes; nunca se duplican. */
  function construirGrafo(datos, opciones) {
    var nodos = new Map();
    var aristas = new Map();
    var raices = [];
    var separarSiempre = !!(opciones && opciones.separarSiempre);

    function preguntaEsSuelta(qid) {
      if (separarSiempre) return true;
      var q = datos.questions[qid];
      if (!q) return true;
      var origenes = q.origin_posture_ids || [];
      if (origenes.length !== 1) return true;
      var p = datos.postures[origenes[0]];
      return !p || (p.question_axes || []).length !== 1;
    }

    function idDePostura(pid) {
      var p = datos.postures[pid];
      var ejes = (p && p.question_axes) || [];
      if (ejes.length > 1) return 'B:' + pid;
      if (ejes.length === 1 && preguntaEsSuelta(ejes[0])) return 'B:' + pid;
      return 'T:' + pid;
    }

    function idDePregunta(qid) { return 'P:' + qid; }

    function anfitrionDePregunta(qid) {
      if (preguntaEsSuelta(qid)) return idDePregunta(qid);
      return 'T:' + datos.questions[qid].origin_posture_ids[0];
    }

    function crear(id, tipo, posturaId, preguntaId) {
      var nodo = {
        id: id,
        tipo: tipo,
        posturaId: posturaId || null,
        preguntaId: preguntaId || null,
        postura: posturaId ? datos.postures[posturaId] : null,
        pregunta: preguntaId ? datos.questions[preguntaId] : null,
        salidas: [],
        entradas: []
      };
      nodos.set(id, nodo);
      return nodo;
    }

    Object.keys(datos.postures).forEach(function (pid) {
      var postura = datos.postures[pid];
      var ejes = postura.question_axes || [];
      var id = idDePostura(pid);
      if (id.charAt(0) === 'T') {
        var qid = ejes.length === 1 ? ejes[0] : null;
        crear(id, 'tarjeta', pid, qid);
      } else {
        crear(id, 'postura', pid, null);
      }
    });

    Object.keys(datos.questions).forEach(function (qid) {
      if (preguntaEsSuelta(qid)) crear(idDePregunta(qid), 'pregunta', null, qid);
    });

    function conectar(desde, hasta, tipo, extra) {
      if (!nodos.has(desde) || !nodos.has(hasta)) return null;
      var id = desde + '>' + hasta + '#' + (extra && extra.clave ? extra.clave : tipo);
      if (aristas.has(id)) return aristas.get(id);
      var arista = {
        id: id, desde: desde, hasta: hasta, tipo: tipo,
        clave: extra && extra.clave || null,
        etiqueta: extra && extra.etiqueta || '',
        glosa: extra && extra.glosa || null,
        preguntaId: extra && extra.preguntaId || null
      };
      aristas.set(id, arista);
      nodos.get(desde).salidas.push(arista);
      nodos.get(hasta).entradas.push(arista);
      return arista;
    }

    Object.keys(datos.postures).forEach(function (pid) {
      var id = idDePostura(pid);
      if (id.charAt(0) !== 'B') return;
      (datos.postures[pid].question_axes || []).forEach(function (qid) {
        conectar(id, idDePregunta(qid), 'eje', { preguntaId: qid });
      });
    });

    Object.keys(datos.questions).forEach(function (qid) {
      var pregunta = datos.questions[qid];
      var desde = anfitrionDePregunta(qid);
      (pregunta.answers || []).forEach(function (respuesta) {
        conectar(desde, idDePostura(respuesta.target_posture_id), 'respuesta', {
          clave: respuesta.key,
          etiqueta: respuesta.label,
          glosa: respuesta.gloss,
          preguntaId: qid
        });
      });
    });

    (datos.root_postures || []).forEach(function (pid) { raices.push(idDePostura(pid)); });
    if (!raices.length) {
      (datos.root_questions || []).forEach(function (qid) { raices.push(anfitrionDePregunta(qid)); });
    }
    if (!raices.length) {
      nodos.forEach(function (nodo, id) { if (!nodo.entradas.length) raices.push(id); });
    }

    return {
      datos: datos,
      nodos: nodos,
      aristas: aristas,
      raices: raices,
      idDePostura: idDePostura,
      idDePregunta: idDePregunta,
      anfitrionDePregunta: anfitrionDePregunta,
      preguntaEsSuelta: preguntaEsSuelta
    };
  }

  /* Todos los descendientes de un nodo (recursivo, siguiendo salidas), con un
     Set por nodo para no duplicar en convergencias. Se memoriza en el propio
     grafo, que es inmutable mientras no se reconstruya. */
  function descendientesDeNodoMapa(grafo) {
    if (grafo._descendientesDeNodo) return grafo._descendientesDeNodo;
    var bajo = new Map();
    function recoger(id) {
      if (bajo.has(id)) return bajo.get(id);
      var acumulado = new Set();
      bajo.set(id, acumulado);
      var nodo = grafo.nodos.get(id);
      if (nodo) {
        nodo.salidas.forEach(function (arista) {
          acumulado.add(arista.hasta);
          recoger(arista.hasta).forEach(function (nieto) { acumulado.add(nieto); });
        });
      }
      return acumulado;
    }
    grafo.nodos.forEach(function (_, id) { recoger(id); });
    grafo._descendientesDeNodo = bajo;
    return bajo;
  }

  function descendientesDeNodo(grafo, nodoId) {
    return descendientesDeNodoMapa(grafo).get(nodoId) || new Set();
  }

  /* R8 de specs/convergencias.md: al seleccionar una pregunta compartida o
     cualquiera de sus posturas de origen, el grupo completo (la pregunta,
     todas sus posturas de origen y las aristas "eje" que las unen) se
     resalta junto. Solo aplica a Modo de Edición (llamado desde app.js solo
     cuando Estado.divulgacion === 'edicion'); null si no hay nada que unir. */
  function grupoConvergenciaDeSeleccion(grafo, datos, seleccionadoId) {
    if (!grafo || !datos || !seleccionadoId) return null;
    var nodoSel = grafo.nodos.get(seleccionadoId);
    if (!nodoSel) return null;

    function grupoDesdePregunta(qid) {
      var idPregunta = grafo.idDePregunta(qid);
      var nodoPregunta = grafo.nodos.get(idPregunta);
      if (!nodoPregunta) return null;
      var nodos = new Set([idPregunta]);
      var aristas = new Set();
      nodoPregunta.entradas.forEach(function (arista) {
        if (arista.tipo !== 'eje') return;
        aristas.add(arista.id);
        nodos.add(arista.desde);
      });
      return { nodos: nodos, aristas: aristas };
    }

    if (nodoSel.tipo === 'pregunta' && nodoSel.preguntaId) {
      var pregunta = datos.questions[nodoSel.preguntaId];
      if (!pregunta || !pregunta.is_convergence) return null;
      return grupoDesdePregunta(nodoSel.preguntaId);
    }
    if (nodoSel.posturaId) {
      var postura = datos.postures[nodoSel.posturaId];
      var ejesConvergentes = ((postura && postura.question_axes) || []).filter(function (qid) {
        var q = datos.questions[qid];
        return q && q.is_convergence;
      });
      if (!ejesConvergentes.length) return null;
      var nodosU = new Set([seleccionadoId]);
      var aristasU = new Set();
      ejesConvergentes.forEach(function (qid) {
        var parcial = grupoDesdePregunta(qid);
        if (!parcial) return;
        parcial.nodos.forEach(function (id) { nodosU.add(id); });
        parcial.aristas.forEach(function (id) { aristasU.add(id); });
      });
      return { nodos: nodosU, aristas: aristasU };
    }
    return null;
  }

  /* Cuántos nodos distintos cuelgan de cada nodo, en el árbol entero y no solo
     en lo que está desplegado. Las ramas se comparten (convergencias), así que
     se unen conjuntos en vez de sumar: un nodo al que se llega por dos caminos
     se cuenta una vez. Se memoriza en el propio grafo, que es inmutable
     mientras no se reconstruya. */
  function descendientesPorNodo(grafo) {
    if (grafo.conteoDescendientes) return grafo.conteoDescendientes;
    var bajo = descendientesDeNodoMapa(grafo);
    var conteo = new Map();
    grafo.nodos.forEach(function (_, id) { conteo.set(id, (bajo.get(id) || new Set()).size); });
    grafo.conteoDescendientes = conteo;
    return conteo;
  }

  /* Cuántos nodos abre cada respuesta: el nodo al que lleva, más todo lo que
     cuelga de él. Es lo que se anuncia en su botón antes de pulsarlo. Con
     convergencias dos respuestas hermanas pueden compartir parte del subárbol,
     así que sus pesos pueden sumar más que el conteo del nodo padre, que no
     cuenta dos veces lo compartido. */
  function pesoDeRespuestas(grafo) {
    if (grafo.pesoRespuestas) return grafo.pesoRespuestas;
    var debajo = descendientesPorNodo(grafo);
    var pesos = {};
    grafo.aristas.forEach(function (arista) {
      if (arista.tipo !== 'respuesta' || !arista.preguntaId || !arista.clave) return;
      pesos[arista.preguntaId + ':' + arista.clave] = 1 + (debajo.get(arista.hasta) || 0);
    });
    grafo.pesoRespuestas = pesos;
    return pesos;
  }

  /* Qué tradiciones recorren cada respuesta: las del nodo al que lleva más
     las de todo lo que cuelga de él. Una tradición ubicada en un nodo abraza
     toda la rama que sube hasta la raíz, así que cuenta para cada respuesta
     del camino, no solo para la última. Sin duplicados, sin notas y en orden
     alfabético. Si se da `indice` (traditions_index), solo se aceptan los
     nombres que figuran en él. */
  function tradicionesDeRespuestas(grafo, indice) {
    if (grafo.tradicionesRespuestas) return grafo.tradicionesRespuestas;
    var bajo = descendientesDeNodoMapa(grafo);
    var aristaDeRespuesta = {};
    grafo.aristas.forEach(function (arista) {
      if (arista.tipo === 'respuesta' && arista.preguntaId && arista.clave) {
        aristaDeRespuesta[arista.preguntaId + ':' + arista.clave] = arista;
      }
    });
    var porRespuesta = {};
    grafo.aristas.forEach(function (arista) {
      if (arista.tipo !== 'respuesta' || !arista.preguntaId || !arista.clave) return;
      var ids = [arista.hasta].concat(Array.from(bajo.get(arista.hasta) || []));
      var rama = new Set(ids);
      /* Una postura repetida en el documento es un nodo al que llegan varias
         respuestas; cada tradición está escrita en una de ellas (`via`) y
         solo cuenta para la rama que pasa por esa respuesta. */
      function cuentaEnRama(tradicion) {
        if (!tradicion.via || !tradicion.via.length) return true;
        return tradicion.via.some(function (via) {
          var a = aristaDeRespuesta[via.question_id + ':' + via.answer_key];
          return !a || a === arista || rama.has(a.desde);
        });
      }
      var nombres = [];
      ids.forEach(function (id) {
        var nodo = grafo.nodos.get(id);
        var postura = nodo && nodo.postura;
        if (!postura || postura.is_root) return;
        (postura.traditions || []).forEach(function (tradicion) {
          if (!tradicion.name || tradicion.is_note) return;
          if (indice && !indice[tradicion.name]) return;
          if (!cuentaEnRama(tradicion)) return;
          if (nombres.indexOf(tradicion.name) === -1) nombres.push(tradicion.name);
        });
      });
      nombres.sort(function (a, b) { return a.localeCompare(b, 'es'); });
      porRespuesta[arista.preguntaId + ':' + arista.clave] = nombres;
    });
    grafo.tradicionesRespuestas = porRespuesta;
    return porRespuesta;
  }

  /* Indagatorio, limpio y exploración libre comparten expansión; cuestionario,
     árbol completo y edición guardan la suya por separado. */
  function slotExpandidos(divulgacion) {
    var modo = normalizarDivulgacion(divulgacion);
    if (modo === 'cuestionario') return 'cuestionario';
    if (modo === 'completo') return 'completo';
    if (modo === 'edicion') return 'edicion';
    return 'general';
  }

  function clonarSet(conjunto) {
    return new Set(conjunto ? Array.from(conjunto) : []);
  }

  /* true legacy = árbol completo; false/omitido = indagatorio (árbol). */
  function normalizarDivulgacion(valor) {
    if (valor === true) return 'completo';
    if (valor === false || valor == null) return 'indagatorio';
    if (valor === 'cuestionario' || valor === 'indagatorio' || valor === 'limpio'
      || valor === 'exploracion' || valor === 'completo'
      || valor === 'edicion') return valor;
    return 'cuestionario';
  }

  /* Divulgación progresiva. En indagatorio, responder revela TODAS las
     posturas destino (también la no elegida). En limpio y cuestionario,
     solo la elegida. En exploración, un conjunto de nodos expandidos abre
     todas sus salidas. */
  function nodosVisibles(grafo, respuestas, divulgacion, expandidos, apertura, ramasSinRespuesta) {
    var modo = normalizarDivulgacion(divulgacion);
    ramasSinRespuesta = ramasSinRespuesta || {};
    /* Lo que el panel de creencias deja abierto mientras está desplegado. Se
       suma a las reglas del recorrido en vez de sustituirlas: cada modo sigue
       decidiendo qué enseña de una pregunta abierta, así que el indagatorio
       conserva sus hermanos y el limpio su rama única. */
    var abiertasPanel = (apertura && apertura.respuestas) || {};
    var nodosPanel = (apertura && apertura.nodos) || null;
    var visibles = new Set();
    if (modo === 'completo') {
      grafo.nodos.forEach(function (_, id) { visibles.add(id); });
      return visibles;
    }
    /* «No responder» cierra una rama del Cuestionario, no del árbol que se
       abre por expansión: ahí manda lo que el usuario expandió. Si la marca
       contara, «Explorar» abriría el camino solo mientras el panel de
       Creencias siguiera abierto y lo perdería al cerrarlo. */
    var porExpansion = modo === 'exploracion' || modo === 'edicion';
    var pila = grafo.raices.slice();
    while (pila.length) {
      var id = pila.pop();
      if (visibles.has(id)) continue;
      visibles.add(id);
      var nodo = grafo.nodos.get(id);
      if (!nodo) continue;
      var abierto;
      if (porExpansion) {
        abierto = !!(expandidos && expandidos.has(id))
          || !!(nodosPanel && nodosPanel.has(id));
      } else {
        abierto = nodo.tipo === 'postura'
          || (nodo.preguntaId && (respuestas[nodo.preguntaId] != null
            || abiertasPanel[nodo.preguntaId] != null));
      }
      if (!abierto) continue;
      if (!porExpansion && nodo.preguntaId && ramasSinRespuesta[nodo.preguntaId]) continue;
      nodo.salidas.forEach(function (arista) {
        if (arista.tipo === 'control') return;
        if ((modo === 'limpio' || modo === 'cuestionario') && arista.tipo === 'respuesta'
          && respuestas[arista.preguntaId] !== arista.clave
          && abiertasPanel[arista.preguntaId] !== arista.clave) return;
        pila.push(arista.hasta);
      });
    }
    if (grafo.forzarNodos && grafo.forzarNodos.size) {
      grafo.forzarNodos.forEach(function (fid) {
        var pilaF = [fid];
        while (pilaF.length) {
          var hid = pilaF.pop();
          if (!hid || visibles.has(hid)) continue;
          visibles.add(hid);
          var hn = grafo.nodos.get(hid);
          if (!hn) continue;
          (hn.salidas || []).forEach(function (arista) {
            if (arista.tipo === 'control') return;
            pilaF.push(arista.hasta);
          });
        }
      });
    }
    if (modo === 'edicion') {
      /* El + y el «nuevo eje» viven en el nivel de los hijos. Con la rama
         replegada no se muestran: hay que abrirla. Un nodo sin hijos reales
         sí los enseña, para poder crear el primero. */
      var extra = [];
      visibles.forEach(function (vid) {
        var n = grafo.nodos.get(vid);
        if (!n) return;
        var abierto = !!(expandidos && expandidos.has(vid));
        var tieneReales = n.salidas.some(function (arista) {
          return arista.tipo !== 'control';
        });
        if (!abierto && tieneReales) return;
        n.salidas.forEach(function (arista) {
          if (arista.tipo === 'control') extra.push(arista.hasta);
        });
      });
      extra.forEach(function (cid) { visibles.add(cid); });
    }
    /* En exploración libre, un nodo del panel puede quedar fuera del BFS si algún
       ancestro no estaba marcado como expandido. Se aseguran el nodo y su cadena
       de padres, y se repite el recorrido para abrir sus hijos. */
    if ((modo === 'exploracion' || modo === 'edicion') && nodosPanel && nodosPanel.size) {
      var semilla = [];
      nodosPanel.forEach(function (nid) {
        var actual = grafo.nodos.get(nid);
        while (actual) {
          if (!visibles.has(actual.id)) {
            visibles.add(actual.id);
            semilla.push(actual.id);
          }
          if (!actual.entradas || !actual.entradas.length) break;
          actual = grafo.nodos.get(actual.entradas[0].desde);
        }
      });
      var cola = semilla.slice();
      while (cola.length) {
        var sid = cola.pop();
        var sn = grafo.nodos.get(sid);
        if (!sn) continue;
        var abiertoPanel = !!(expandidos && expandidos.has(sid))
          || nodosPanel.has(sid);
        if (!abiertoPanel) continue;
        sn.salidas.forEach(function (arista) {
          if (arista.tipo === 'control') return;
          if (!visibles.has(arista.hasta)) {
            visibles.add(arista.hasta);
            cola.push(arista.hasta);
          }
        });
      }
    }
    return visibles;
  }

  function aristasVisibles(grafo, visibles, respuestas, divulgacion, apertura) {
    var modo = normalizarDivulgacion(divulgacion);
    var abiertasPanel = (apertura && apertura.respuestas) || {};
    var resultado = new Set();
    grafo.aristas.forEach(function (arista, id) {
      if (!visibles.has(arista.desde) || !visibles.has(arista.hasta)) return;
      if (arista.tipo === 'control') {
        if (modo === 'edicion') resultado.add(id);
        return;
      }
      if (arista.tipo === 'eje' || modo === 'completo' || modo === 'exploracion'
        || modo === 'edicion') {
        resultado.add(id);
        return;
      }
      if (respuestas[arista.preguntaId] == null
        && abiertasPanel[arista.preguntaId] == null) return;
      if ((modo === 'limpio' || modo === 'cuestionario')
        && respuestas[arista.preguntaId] !== arista.clave
        && abiertasPanel[arista.preguntaId] !== arista.clave) return;
      resultado.add(id);
    });
    return resultado;
  }

  /* Nodos del recorrido que el usuario eligió (sin las ramas gemelas). */
  function nodosEnCaminoElegido(grafo, respuestas, ramasSinRespuesta) {
    return nodosVisibles(grafo, respuestas, 'limpio', null, null, ramasSinRespuesta);
  }

  /* Subárbol de cada respuesta no elegida: visible pero no interactivo. */
  function marcarSubarbol(grafo, id, conjunto, visibles, camino) {
    if (!id || conjunto.has(id)) return;
    if (camino && camino.has(id)) return;
    if (visibles && !visibles.has(id)) return;
    conjunto.add(id);
    var nodo = grafo.nodos.get(id);
    if (!nodo) return;
    nodo.salidas.forEach(function (arista) {
      marcarSubarbol(grafo, arista.hasta, conjunto, visibles, camino);
    });
  }

  /* Una pregunta que el panel deja abierta atenúa sus destinos no elegidos
     igual que si el usuario la hubiera respondido: es lo que distingue al
     indagatorio, y el panel no tiene por qué romperlo. Los nodos de la propia
     ruta nunca se atenúan. */
  function nodosDeshabilitados(grafo, respuestas, visibles, apertura) {
    var deshab = new Set();
    if (!grafo || !respuestas) return deshab;
    var abiertasPanel = (apertura && apertura.respuestas) || {};
    var camino = nodosEnCaminoElegido(grafo, respuestas);
    if (apertura && apertura.nodos) {
      apertura.nodos.forEach(function (id) { camino.add(id); });
    }
    grafo.nodos.forEach(function (nodo) {
      if (!nodo.preguntaId) return;
      var clave = respuestas[nodo.preguntaId];
      if (clave == null) clave = abiertasPanel[nodo.preguntaId];
      if (clave == null) return;
      nodo.salidas.forEach(function (arista) {
        if (arista.tipo !== 'respuesta') return;
        if (arista.clave === clave) return;
        marcarSubarbol(grafo, arista.hasta, deshab, visibles, camino);
      });
    });
    return deshab;
  }

  /* Borra, sobre el objeto recibido, toda respuesta cuya pregunta ya no es
     alcanzable desde la raíz. Itera hasta el punto fijo porque cada respuesta
     que se cae puede dejar huérfanas a otras más profundas.
     Devuelve la lista de preguntas podadas. */
  function podarInalcanzables(grafo, respuestas, ramasSinRespuesta, respuestasVisibilidad) {
    var podadas = [];
    var seguir = true;
    var paraVisibilidad = respuestasVisibilidad || respuestas;
    while (seguir) {
      seguir = false;
      var visibles = nodosVisibles(grafo, paraVisibilidad, false, null, null, ramasSinRespuesta);
      Object.keys(respuestas).forEach(function (preguntaId) {
        var anfitrion = grafo.anfitrionDePregunta(preguntaId);
        if (visibles.has(anfitrion)) return;
        delete respuestas[preguntaId];
        podadas.push(preguntaId);
        seguir = true;
      });
      if (ramasSinRespuesta) {
        Object.keys(ramasSinRespuesta).forEach(function (preguntaId) {
          var anfitrion = grafo.anfitrionDePregunta(preguntaId);
          if (visibles.has(anfitrion)) return;
          delete ramasSinRespuesta[preguntaId];
          seguir = true;
        });
      }
    }
    return podadas;
  }

  /* Controles del modo edición: ocupan sitio en el layout como hijos, pero
     no existen en el JSON. El + cuelga del anfitrión de cada pregunta; el
     nuevo eje cuelga de cada postura. Al partir en varios ejes, el + deja
     el padre y queda bajo cada pregunta. */
  function grafoConControles(grafo) {
    var nodos = new Map();
    grafo.nodos.forEach(function (nodo) {
      nodos.set(nodo.id, {
        id: nodo.id,
        tipo: nodo.tipo,
        posturaId: nodo.posturaId,
        preguntaId: nodo.preguntaId,
        postura: nodo.postura,
        pregunta: nodo.pregunta,
        salidas: nodo.salidas.slice(),
        entradas: nodo.entradas.slice(),
        esControl: false
      });
    });
    var aristas = new Map();
    grafo.aristas.forEach(function (arista, id) { aristas.set(id, arista); });

    function crearControl(id, tipo, extra) {
      var nodo = {
        id: id,
        tipo: tipo,
        posturaId: extra.posturaId || null,
        preguntaId: extra.preguntaId || null,
        postura: extra.postura || null,
        pregunta: extra.pregunta || null,
        salidas: [],
        entradas: [],
        esControl: true,
        padreId: extra.padreId
      };
      nodos.set(id, nodo);
      return nodo;
    }

    function conectar(desde, hasta, tipo) {
      if (!nodos.has(desde) || !nodos.has(hasta)) return;
      var id = desde + '>' + hasta + '#' + tipo;
      if (aristas.has(id)) return;
      var arista = {
        id: id, desde: desde, hasta: hasta, tipo: tipo,
        clave: null, etiqueta: '', glosa: null, preguntaId: null
      };
      aristas.set(id, arista);
      nodos.get(desde).salidas.push(arista);
      nodos.get(hasta).entradas.push(arista);
    }

    var originales = [];
    nodos.forEach(function (nodo) { originales.push(nodo); });
    originales.forEach(function (nodo) {
      var split = nodo.tipo === 'postura';
      if (nodo.preguntaId && !split) {
        var idMas = '+:' + nodo.preguntaId;
        if (!nodos.has(idMas)) {
          crearControl(idMas, 'control-mas', {
            preguntaId: nodo.preguntaId,
            pregunta: nodo.pregunta,
            padreId: nodo.id
          });
        }
        conectar(nodo.id, idMas, 'control');
      }
      if (nodo.posturaId) {
        var idEje = 'E+:' + nodo.posturaId;
        if (!nodos.has(idEje)) {
          crearControl(idEje, 'control-eje', {
            posturaId: nodo.posturaId,
            postura: nodo.postura,
            padreId: nodo.id
          });
        }
        conectar(nodo.id, idEje, 'control');
      }
    });

    return {
      datos: grafo.datos,
      nodos: nodos,
      aristas: aristas,
      raices: grafo.raices.slice(),
      idDePostura: grafo.idDePostura,
      idDePregunta: grafo.idDePregunta,
      anfitrionDePregunta: grafo.anfitrionDePregunta,
      preguntaEsSuelta: grafo.preguntaEsSuelta,
      forzarNodos: grafo.forzarNodos || null
    };
  }

  /* Camino desde la raíz hasta un nodo visible, solo con nodos visibles.
     Donde el nodo tiene varios padres, se prefiere el que esté en el primer
     conjunto de `preferidos` que lo contenga (por ejemplo, el camino dorado
     de Creencias y luego el camino del usuario). Devuelve { nodos, aristas }
     o null si el nodo no está a la vista. Lo usa el visor para dibujar el
     camino hasta el nodo seleccionado (caminoHastaSeleccion en js/app.js). */
  function caminoHastaNodo(grafo, id, visibles, preferidos) {
    if (!grafo || !id || !visibles.has(id)) return null;
    var criterios = (preferidos || []).filter(Boolean).map(function (conjunto) {
      return function (arista) { return conjunto.has(arista.desde); };
    });
    criterios.push(function () { return true; });
    var nodos = new Set();
    var aristas = new Set();
    var actual = grafo.nodos.get(id);
    while (actual && !nodos.has(actual.id)) {
      nodos.add(actual.id);
      var entradas = (actual.entradas || []).filter(function (arista) {
        return visibles.has(arista.desde);
      });
      var elegida = null;
      criterios.some(function (criterio) {
        elegida = entradas.filter(criterio)[0] || null;
        return !!elegida;
      });
      if (!elegida) break;
      aristas.add(elegida.id);
      actual = grafo.nodos.get(elegida.desde);
    }
    return { nodos: nodos, aristas: aristas };
  }

  /* ------------------------------------------------------------ estado --- */

  var Estado = {
    datos: null,
    grafo: null,

    respuestas: {},          // respuestas del usuario: { Q1: 'A' }
    certezas: {},            // cuestionario: certeza 1–6 de respuestas no seguras del todo { Q1: 4 }
    NIVELES_CERTEZA: 7,      // la barra es continua; por dentro se cuantiza a estos niveles
    ramasSinRespuesta: {},   // cuestionario: rama cerrada sin elegir respuesta { Q1: true }
    superpuestas: {},        // vista previa del cuestionario (solo ese recorrido)
    rutasExploradas: {},   // respuestas fijadas al pulsar «Explorar» dentro del Cuestionario
    /* Camino de «Explorar» fuera del Cuestionario: solo abre el árbol. No es
       respuesta (el Cuestionario, el reporte y Creencias no lo ven), no se
       guarda al recargar y se quita con otro «Explorar» o con el aviso
       «Explorando: … ✕». Ver D-7 en specs/pruebas-creencias-opcionales.md. */
    rutasSoloArbol: {},
    exploradoSoloArbol: null, // nombre de lo explorado, para el aviso
    filtroPosturas: null,     // tradición de «Filtrar posturas»; no se guarda al recargar
    posturasExploradasCuestionario: [], // tras Explorar en cuestionario: solo su pregunta definitoria
    /* Lo que el panel abre mientras está desplegado: { respuestas, nodos }.
       Es de dibujado y efímero. No se guarda ni viaja en el enlace, así que
       al cerrar el panel no hay expansión que devolver a su sitio. */
    aperturaCreencias: null,
    resaltados: new Set(),   // Ctrl + clic
    resaltadosCreencias: new Set(), // camino ámbar de religiones en el panel
    resaltadosCoincidentesCreencias: new Set(), // tarjetas exactas: blanco en panel
    fijados: {},             // { idNodo: {x, y} }
    seleccionado: null,
    seleccionPorClic: null,  // nodo seleccionado con clic o doble clic (ver nodoConCamino)

    camara: { x: 0, y: 0, k: 1 },
    camaraRestaurada: false,
    tema: 'oscuro',
    divulgacion: 'cuestionario', // cuestionario | indagatorio | limpio | exploracion | completo | edicion
    arbolCompleto: false,    // espejo de divulgacion === 'completo' (URL y tests)
    expandidos: new Set(),   // nodos abiertos en exploración libre
    expandidosPorRecorrido: {
      general: [],
      cuestionario: [],
      completo: [],
      edicion: []
    },
    ramasGuardadas: {},      // { nodoId: [idsDescendientesExpandidos] } al colapsar con el botón normal
    editTamanos: {},         // { nodoId: { w, h } } exclusivo del modo edición
    editCampos: {},          // { 'p:P1': ['traditions'], 'q:Q1': ['colloquial_hint'] }
    forzarNodos: null,       // Set de ids visibles aunque no se alcancen desde la raíz (huérfanos en edición)
    modo: 'libre',           // 'libre' | 'explorador'  (explorador de creencias)
    vista: 'grafo',          // 'grafo' | 'lista'
    panelAbierto: false,
    pestana: 'creencias',   // detalle | creencias | comparar | analisis
    panelAncho: 540,
    compactoCreencias: true,
    // Análisis profundo (specs/analisis-profundo/analisis-profundo.md)
    analisisForma: 'markdown',   // markdown | argdown | diagrama
    analisisDoc: null,           // ruta del documento elegido cuando hay varios
    analisisAmpliado: false,     // panel ampliado para leer
    analisisContraido: false,    // panel contraído a la pestaña «Análisis»
    preguntaCuestionario: null,  // pregunta que se analiza desde el modo Cuestionario

    tradiciones: [],         // nombres canónicos seleccionados
    posturasSueltas: [],     // ids de posturas elegidas una por una, no por su tradición
    soloDesacuerdos: false,
    profundidad: 0,
    musica: false,

    _oyentes: [],

    suscribir: function (fn) { this._oyentes.push(fn); },
    emitir: function (motivo) {
      var self = this;
      this._oyentes.forEach(function (fn) { fn(motivo, self); });
      this.guardar();
    },

    /* En el explorador, las respuestas derivadas de la tradición abren el
       camino, pero una respuesta que el usuario eligió a mano siempre manda:
       la visibilidad no sufre, porque responder revela todas las posturas
       destino, también la que la tradición no toma. */
    respuestasEfectivas: function () {
      var mezcla = {};
      var clave;
      for (clave in this.rutasExploradas) mezcla[clave] = this.rutasExploradas[clave];
      if (this.modo === 'explorador') {
        for (clave in this.superpuestas) mezcla[clave] = this.superpuestas[clave];
      }
      for (clave in this.respuestas) mezcla[clave] = this.respuestas[clave];
      return mezcla;
    },

    /* Lo que dibuja el árbol: las respuestas efectivas más el camino que
       «Explorar» abrió fuera del Cuestionario. Solo para visibilidad; lo que
       cuenta como contestado sigue saliendo de respuestasEfectivas().

       Historia (por qué hay dos): en el PR #18 el camino de «Explorar» fuera
       del Cuestionario se volvió temporal (D-7) para que el Cuestionario no
       diera por contestadas preguntas que el usuario solo exploró. Como el
       árbol se dibuja con las mismas respuestas, soltarlo al deseleccionar
       también cerraba el árbol hasta la raíz con cualquier clic, y «Explorar»
       dejaba de servir. Separar las dos cosas resuelve ambas: el árbol
       conserva lo explorado y el Cuestionario nunca lo ve. NO volver a meter
       rutasSoloArbol en respuestasEfectivas(). */
    respuestasDelArbol: function () {
      var mezcla = this.respuestasEfectivas();
      if (this.divulgacion === 'cuestionario') return mezcla;
      var clave;
      for (clave in this.rutasSoloArbol) {
        if (mezcla[clave] == null) mezcla[clave] = this.rutasSoloArbol[clave];
      }
      return mezcla;
    },

    visibles: function () {
      return nodosVisibles(this.grafo, this.respuestasDelArbol(),
        this.divulgacion, this.expandidos, this.aperturaCreencias, this.ramasSinRespuesta);
    },

    aristasDe: function (visibles) {
      return aristasVisibles(this.grafo, visibles, this.respuestasDelArbol(),
        this.divulgacion, this.aperturaCreencias);
    },

    /* Sin la apertura del panel a propósito: el camino elegido es el del
       usuario, y marcar creencias no lo reescribe. */
    caminoElegido: function () {
      return nodosEnCaminoElegido(this.grafo, this.respuestasDelArbol(), this.ramasSinRespuesta);
    },

    fijarDivulgacion: function (valor) {
      var anterior = this.divulgacion;
      var siguiente = normalizarDivulgacion(valor);
      var slotAnterior = slotExpandidos(anterior);
      var slotSiguiente = slotExpandidos(siguiente);
      this.expandidosPorRecorrido[slotAnterior] = Array.from(this.expandidos);
      var guardados = this.expandidosPorRecorrido[slotSiguiente];
      this.expandidos = guardados && guardados.length
        ? new Set(guardados) : new Set();
      var pideExpandir = siguiente === 'exploracion' || siguiente === 'edicion';
      var veniaExpandir = anterior === 'exploracion' || anterior === 'edicion';
      if (pideExpandir && !veniaExpandir && !this.expandidos.size) {
        /* Desde el árbol completo no sembramos todos los nodos: eso dejaba
           el diagrama entero abierto y, al ocultar una rama, sus nietos
           seguían marcados como expandidos. Si ya había un conjunto de
           exploración, se conserva; si no, se parte del recorrido
           indagatorio. */
        if (anterior === 'completo') {
          this.sembrarExpandidos('indagatorio');
        } else if (anterior === 'cuestionario') {
          this.sembrarExpandidos('limpio');
        } else {
          this.sembrarExpandidos(anterior);
        }
        this.expandidosPorRecorrido[slotSiguiente] = Array.from(this.expandidos);
      }
      this.divulgacion = siguiente;
      this.arbolCompleto = siguiente === 'completo';
      if (this.datos && Arbol.construirGrafo) {
        this.grafo = Arbol.construirGrafo(this.datos,
          siguiente === 'edicion' ? { separarSiempre: true } : null);
        this.sanear();
      }
      this.emitir('divulgacion');
    },

    sincronizarExpandidosGuardados: function () {
      this.expandidosPorRecorrido[slotExpandidos(this.divulgacion)] = Array.from(this.expandidos);
    },

    /* Al entrar en exploración libre, los nodos que ya tenían hijos a la vista
       quedan expandidos para no colapsar el árbol que el usuario construyó. */
    sembrarExpandidos: function (desdeModo) {
      var visibles = nodosVisibles(this.grafo, this.respuestasDelArbol(),
        desdeModo || 'indagatorio', this.expandidos);
      var sembrados = new Set();
      visibles.forEach(function (id) {
        var nodo = this.grafo.nodos.get(id);
        if (!nodo || !nodo.salidas.length) return;
        var tieneHijoVisible = nodo.salidas.some(function (arista) {
          return visibles.has(arista.hasta);
        });
        if (tieneHijoVisible) sembrados.add(id);
      }, this);
      this.expandidos = sembrados;
    },

    /* Ocultar ramas olvida también a los nietos: si no, volver a expandir
       reabría el subárbol tal como estaba (a menudo el árbol completo).
       Un nodo que sigue a la vista por otra rama conservada no se toca. */
    olvidarExpandidosOcultos: function () {
      if (!this.grafo) return;
      var modo = this.divulgacion === 'edicion' ? 'edicion' : 'exploracion';
      var visibles = nodosVisibles(this.grafo, this.respuestasDelArbol(),
        modo, this.expandidos);
      var self = this;
      Array.from(this.expandidos).forEach(function (id) {
        if (!visibles.has(id)) self.expandidos.delete(id);
      });
    },

    /* Colapsar guarda, antes de olvidar, qué descendientes seguían abiertos
       (para restaurar esa misma profundidad al volver a expandir con este
       botón); expandir restaura esa memoria si existe. «Expandir/colapsar
       todo» (alternarExpandidoTotal) es un camino aparte que no pasa por
       aquí. */
    alternarExpandido: function (nodoId) {
      var self = this;
      if (this.expandidos.has(nodoId)) {
        var descendientes = descendientesDeNodo(this.grafo, nodoId);
        var guardado = [];
        descendientes.forEach(function (id) {
          if (self.expandidos.has(id)) guardado.push(id);
        });
        this.ramasGuardadas[nodoId] = guardado;
        this.expandidos.delete(nodoId);
        this.olvidarExpandidosOcultos();
      } else {
        this.expandidos.add(nodoId);
        var restaurar = this.ramasGuardadas[nodoId];
        if (restaurar && restaurar.length) {
          restaurar.forEach(function (id) {
            if (self.grafo.nodos.has(id)) self.expandidos.add(id);
          });
        }
      }
      this.sincronizarExpandidosGuardados();
      this.emitir('expandir');
    },

    /* Expande o colapsa el subárbol completo de un nodo de una sola vez. Si
       el nodo ya está expandido (con lo que sea que tenga abierto debajo,
       venga de un «expandir todo» previo o de toques manuales nodo por
       nodo), el botón actúa como «colapsar todo»: así los botones de nivel
       y de todo siempre están de acuerdo en si el nodo está abierto o
       cerrado, en vez de que «todo» dependa de una bandera propia que podía
       quedar desincronizada (decisión revisada: ver spec). Colapsar todo
       borra la memoria de «alternarExpandido» de todo el subárbol: ningún
       descendiente conserva profundidad propia después. */
    alternarExpandidoTotal: function (nodoId) {
      var self = this;
      var descendientes = descendientesDeNodo(this.grafo, nodoId);
      if (this.expandidos.has(nodoId)) {
        this.expandidos.delete(nodoId);
        descendientes.forEach(function (id) { self.expandidos.delete(id); });
        delete this.ramasGuardadas[nodoId];
        descendientes.forEach(function (id) { delete self.ramasGuardadas[id]; });
      } else {
        this.expandidos.add(nodoId);
        descendientes.forEach(function (id) { self.expandidos.add(id); });
      }
      this.sincronizarExpandidosGuardados();
      this.emitir('expandir');
    },

    marcarSinRespuesta: function (preguntaId) {
      if (!preguntaId) return;
      delete this.respuestas[preguntaId];
      delete this.superpuestas[preguntaId];
      delete this.certezas[preguntaId];
      this.ramasSinRespuesta[preguntaId] = true;
      podarInalcanzables(this.grafo, this.respuestas, this.ramasSinRespuesta,
        this.respuestasDelArbol());
      this.limpiarHuérfanos();
      this.emitir('respuesta');
    },

    /* `certeza` (1–NIVELES_CERTEZA) solo la pasa el cuestionario, desde la
       barra de cada respuesta. Responder desde cualquier otro lugar, o con la
       barra al máximo, deja la respuesta con certeza completa. */
    responder: function (preguntaId, clave, certeza) {
      if (this.divulgacion === 'indagatorio' && this.grafo) {
        var anfitrion = this.grafo.anfitrionDePregunta(preguntaId);
        var camino = nodosEnCaminoElegido(this.grafo, this.respuestasDelArbol(),
          this.ramasSinRespuesta);
        if (anfitrion && !camino.has(anfitrion)) return;
      }
      var anterior = this.respuestas[preguntaId];
      if (anterior && anterior !== clave) {
        delete this.respuestas[preguntaId];
        delete this.superpuestas[preguntaId];
        podarInalcanzables(this.grafo, this.respuestas, this.ramasSinRespuesta,
          this.respuestasDelArbol());
      }
      this.respuestas[preguntaId] = clave;
      var nivel = Math.round(Number(certeza));
      if (nivel >= 1 && nivel < this.NIVELES_CERTEZA) this.certezas[preguntaId] = nivel;
      else delete this.certezas[preguntaId];
      delete this.ramasSinRespuesta[preguntaId];
      if (this.divulgacion === 'cuestionario' && this.posturasExploradasCuestionario.length
        && Arbol.Creencias) {
        this.posturasExploradasCuestionario = Arbol.Creencias.retirarPosturasContestadas(
          this.grafo, this.datos, this.posturasExploradasCuestionario, preguntaId);
      }
      this.limpiarHuérfanos();
      this.emitir('respuesta');
    },

    /* Cuántas respuestas se perderían al podar desde esta pregunta. Sirve para
       que el diálogo de confirmación diga exactamente qué se va a borrar. */
    alcanceDePoda: function (preguntaId) {
      var copia = {};
      var clave;
      for (clave in this.respuestas) copia[clave] = this.respuestas[clave];
      delete copia[preguntaId];
      var podadas = podarInalcanzables(this.grafo, copia, null);
      return { respuestas: podadas.length + 1, descendientes: podadas };
    },

    /* Papelera: deshace la respuesta del nodo y borra también las respuestas
       del subárbol que dependía de ella. Sin esa cascada, las respuestas
       descendientes seguían guardadas y la rama entera reaparecía intacta al
       volver a responder la misma pregunta. Los nodos que siguen alcanzados
       por otra rama conservan su respuesta. */
    /* Se cuentan las respuestas del árbol (propias + camino de «Explorar»),
       no solo las propias. NO regresar a `this.respuestas`: contando solo
       las propias, responder una pregunta del camino explorado hacía que el
       nodo explorado pareciera huérfano y se deseleccionaba; con la rama
       ligada a la selección (versión anterior de D-7) eso colapsaba el árbol
       entero hasta la raíz. Caso 13b.9 de specs/pruebas-creencias-opcionales.md;
       lo comprueba prueba-creencias.js («Camino de «Explorar» fuera del
       Cuestionario»). */
    limpiarHuérfanos: function () {
      var visibles = nodosVisibles(this.grafo, this.respuestasDelArbol(), false);
      var self = this;
      Object.keys(this.fijados).forEach(function (id) {
        if (!visibles.has(id)) delete self.fijados[id];
      });
      Array.from(this.resaltados).forEach(function (id) {
        if (!visibles.has(id)) self.resaltados.delete(id);
      });
      Array.from(this.resaltadosCreencias).forEach(function (id) {
        if (!visibles.has(id)) self.resaltadosCreencias.delete(id);
      });
      if (this.seleccionado && !visibles.has(this.seleccionado)) this.seleccionado = null;
    },

    /* Nivel de certeza de una respuesta (1–NIVELES_CERTEZA), o null si la
       pregunta no está respondida. Solo se guarda cuando no es completa;
       podar una rama borra la respuesta pero no pasa por aquí. */
    certezaDe: function (preguntaId) {
      if (this.respuestas[preguntaId] == null) return null;
      var nivel = this.certezas[preguntaId];
      return (typeof nivel === 'number' && nivel >= 1 && nivel < this.NIVELES_CERTEZA)
        ? nivel : this.NIVELES_CERTEZA;
    },

    /* Respondida, pero sin certeza completa. */
    conDudas: function (preguntaId) {
      var nivel = this.certezaDe(preguntaId);
      return nivel != null && nivel < this.NIVELES_CERTEZA;
    },

    borrarRespuesta: function (preguntaId) {
      delete this.respuestas[preguntaId];
      delete this.certezas[preguntaId];
      delete this.superpuestas[preguntaId];
      delete this.ramasSinRespuesta[preguntaId];
      podarInalcanzables(this.grafo, this.respuestas, this.ramasSinRespuesta,
        this.respuestasDelArbol());
      this.limpiarHuérfanos();
      this.emitir('respuesta');
    },

    desanclar: function (nodoId) {
      delete this.fijados[nodoId];
      this.emitir('fijado');
    },

    limpiarResaltados: function () {
      this.resaltados = new Set();
      this.resaltadosCreencias = new Set();
      this.resaltadosCoincidentesCreencias = new Set();
      this.emitir('resaltado');
    },

    limpiarResaltadosCreencias: function () {
      this.resaltadosCreencias = new Set();
      this.resaltadosCoincidentesCreencias = new Set();
      this.emitir('resaltado');
    },

    alternarResaltado: function (nodoId) {
      if (this.resaltados.has(nodoId)) this.resaltados.delete(nodoId);
      else this.resaltados.add(nodoId);
      this.emitir('resaltado');
    },

    /* Clic, doble clic o deselección en el árbol. */
    seleccionar: function (nodoId) {
      this.marcarPorClic(nodoId);
      this.emitir('seleccion');
    },

    marcarPorClic: function (nodoId) {
      this.seleccionado = nodoId;
      this.seleccionPorClic = nodoId;
    },

    marcarPorExplorar: function (nodoId) {
      this.seleccionado = nodoId;
      this.seleccionPorClic = null;
    },

    /* Nodo hasta el que se dibuja el camino de selección, o null.

       Historia (leer antes de usar `seleccionado` aquí): «Explorar» deja su
       nodo seleccionado, y responder no lo deselecciona (caso 13b.9 de
       specs/pruebas-creencias-opcionales.md). Con solo `seleccionado`, tras
       explorar Arrianismo, responder otra rama y abrir Creencias salían dos
       caminos dorados: el de Creencias y el de Arrianismo. Por eso el camino
       solo se dibuja si el nodo se seleccionó con clic o doble clic (PR #20). */
    nodoConCamino: function () {
      return this.seleccionado && this.seleccionado === this.seleccionPorClic
        ? this.seleccionado : null;
    },

    fijar: function (nodoId, punto) {
      this.fijados[nodoId] = { x: punto.x, y: punto.y };
      this.emitir('fijado');
    },

    liberarTodos: function () {
      this.fijados = {};
      this.emitir('fijado');
    },

    reiniciar: function () {
      this.respuestas = {};
      this.certezas = {};
      this.ramasSinRespuesta = {};
      this.superpuestas = {};
      this.aperturaCreencias = null;
      this.rutasExploradas = {};
      this.rutasSoloArbol = {};
      this.exploradoSoloArbol = null;
      this.posturasExploradasCuestionario = [];
      this.resaltados = new Set();
      this.resaltadosCreencias = new Set();
      this.resaltadosCoincidentesCreencias = new Set();
      this.fijados = {};
      this.seleccionado = null;
      this.tradiciones = [];
      this.posturasSueltas = [];
      this.modo = 'libre';
      this.divulgacion = 'cuestionario';
      this.arbolCompleto = false;
      this.expandidos = new Set();
      this.expandidosPorRecorrido = {
        general: [],
        cuestionario: [],
        completo: [],
        edicion: []
      };
      this.ramasGuardadas = {};
      this.editTamanos = {};
      this.editCampos = {};
      this.panelAbierto = false;
      this.emitir('reinicio');
    },

    /* ------------------------------------------------------ persistencia - */

    guardar: function () {
      try {
        global.localStorage.setItem(CLAVE_ALMACEN, JSON.stringify({
          respuestas: this.respuestas,
          certezas: this.certezas,
          ramasSinRespuesta: this.ramasSinRespuesta,
          // rutasSoloArbol (el «Explorar» fuera del Cuestionario) no se guarda a propósito.
          rutasExploradas: this.rutasExploradas,
          posturasExploradasCuestionario: this.posturasExploradasCuestionario,
          resaltados: Array.from(this.resaltados),
          fijados: this.fijados,
          camara: this.camara,
          tema: this.tema,
          divulgacion: this.divulgacion,
          arbolCompleto: this.arbolCompleto,
          expandidos: Array.from(this.expandidos),
          expandidosPorRecorrido: this.expandidosPorRecorrido,
          ramasGuardadas: this.ramasGuardadas,
          editTamanos: this.editTamanos,
          editCampos: this.editCampos,
          modo: this.modo,
          vista: this.vista,
          panelAbierto: this.panelAbierto,
          pestana: this.pestana,
          panelAncho: this.panelAncho,
          compactoCreencias: this.compactoCreencias,
          analisisForma: this.analisisForma,
          analisisDoc: this.analisisDoc,
          analisisAmpliado: this.analisisAmpliado,
          analisisContraido: this.analisisContraido,
          tradiciones: this.tradiciones,
          posturasSueltas: this.posturasSueltas,
          soloDesacuerdos: this.soloDesacuerdos,
          profundidad: this.profundidad
        }));
      } catch (error) { /* modo privado o cuota llena: seguimos sin persistir */ }
    },

    /* Borra lo persistido. Lo usan «Reiniciar» y el arranque con ?limpio=1. */
    olvidar: function () {
      try { global.localStorage.removeItem(CLAVE_ALMACEN); } catch (error) { /* nada que hacer */ }
    },

    cargar: function () {
      var crudo = null;
      try { crudo = global.localStorage.getItem(CLAVE_ALMACEN); } catch (error) { return; }
      if (!crudo) return;
      var guardado;
      try { guardado = JSON.parse(crudo); } catch (error) { return; }
      if (!guardado || typeof guardado !== 'object') return;

      if (guardado.respuestas) this.respuestas = guardado.respuestas;
      if (guardado.certezas && typeof guardado.certezas === 'object') {
        this.certezas = guardado.certezas;
      }
      if (guardado.ramasSinRespuesta) this.ramasSinRespuesta = guardado.ramasSinRespuesta;
      if (guardado.rutasExploradas) this.rutasExploradas = guardado.rutasExploradas;
      if (Array.isArray(guardado.posturasExploradasCuestionario)) {
        this.posturasExploradasCuestionario = guardado.posturasExploradasCuestionario;
      }
      if (Array.isArray(guardado.resaltados)) this.resaltados = new Set(guardado.resaltados);
      if (!this.resaltadosCreencias) this.resaltadosCreencias = new Set();
      if (!this.resaltadosCoincidentesCreencias) {
        this.resaltadosCoincidentesCreencias = new Set();
      }
      if (guardado.fijados) this.fijados = guardado.fijados;
      if (guardado.camara) { this.camara = guardado.camara; this.camaraRestaurada = true; }
      if (guardado.tema) this.tema = guardado.tema;
      if (guardado.divulgacion) {
        this.divulgacion = normalizarDivulgacion(guardado.divulgacion);
        this.arbolCompleto = this.divulgacion === 'completo';
      } else if (typeof guardado.arbolCompleto === 'boolean') {
        this.arbolCompleto = guardado.arbolCompleto;
        this.divulgacion = guardado.arbolCompleto ? 'completo' : 'indagatorio';
      }
      if (Array.isArray(guardado.expandidos)) this.expandidos = new Set(guardado.expandidos);
      if (guardado.expandidosPorRecorrido && typeof guardado.expandidosPorRecorrido === 'object') {
        this.expandidosPorRecorrido = guardado.expandidosPorRecorrido;
        var slot = slotExpandidos(this.divulgacion);
        if (Array.isArray(this.expandidosPorRecorrido[slot])
          && this.expandidosPorRecorrido[slot].length) {
          this.expandidos = new Set(this.expandidosPorRecorrido[slot]);
        }
      }
      if (guardado.ramasGuardadas && typeof guardado.ramasGuardadas === 'object') {
        this.ramasGuardadas = guardado.ramasGuardadas;
      }
      if (guardado.editTamanos && typeof guardado.editTamanos === 'object') {
        this.editTamanos = guardado.editTamanos;
      }
      if (guardado.editCampos && typeof guardado.editCampos === 'object') {
        this.editCampos = guardado.editCampos;
      }
      if (typeof guardado.panelAncho === 'number') {
        this.panelAncho = guardado.panelAncho === 396 ? 540 : guardado.panelAncho;
      }
      if (typeof guardado.compactoCreencias === 'boolean') {
        this.compactoCreencias = guardado.compactoCreencias;
      }
      if (typeof guardado.analisisForma === 'string') this.analisisForma = guardado.analisisForma;
      if (typeof guardado.analisisDoc === 'string') this.analisisDoc = guardado.analisisDoc;
      if (typeof guardado.analisisAmpliado === 'boolean') this.analisisAmpliado = guardado.analisisAmpliado;
      if (typeof guardado.analisisContraido === 'boolean') this.analisisContraido = guardado.analisisContraido;
      if (guardado.modo) this.modo = guardado.modo;
      if (guardado.vista) this.vista = guardado.vista;
      if (typeof guardado.panelAbierto === 'boolean') this.panelAbierto = guardado.panelAbierto;
      if (guardado.pestana) this.pestana = guardado.pestana;
      if (Array.isArray(guardado.tradiciones)) this.tradiciones = guardado.tradiciones;
      if (Array.isArray(guardado.posturasSueltas)) this.posturasSueltas = guardado.posturasSueltas;
      if (typeof guardado.soloDesacuerdos === 'boolean') this.soloDesacuerdos = guardado.soloDesacuerdos;
      if (typeof guardado.profundidad === 'number') this.profundidad = guardado.profundidad;
    },

    /* Descarta referencias a nodos o preguntas que ya no existen tras
       regenerar el JSON desde el Markdown. */
    sanear: function () {
      var self = this;
      Object.keys(this.respuestas).forEach(function (qid) {
        if (!self.datos.questions[qid]) delete self.respuestas[qid];
      });
      Object.keys(this.rutasExploradas).forEach(function (qid) {
        if (!self.datos.questions[qid]) delete self.rutasExploradas[qid];
      });
      Object.keys(this.rutasSoloArbol).forEach(function (qid) {
        if (!self.datos.questions[qid]) delete self.rutasSoloArbol[qid];
      });
      if (!this.certezas) this.certezas = {};
      Object.keys(this.certezas).forEach(function (qid) {
        if (!self.datos.questions[qid]) delete self.certezas[qid];
      });
      Object.keys(this.superpuestas).forEach(function (qid) {
        if (!self.datos.questions[qid]) delete self.superpuestas[qid];
      });
      if (!this.ramasSinRespuesta) this.ramasSinRespuesta = {};
      Object.keys(this.ramasSinRespuesta).forEach(function (qid) {
        if (!self.datos.questions[qid]) delete self.ramasSinRespuesta[qid];
      });
      Array.from(this.resaltados).forEach(function (id) {
        if (!self.grafo.nodos.has(id)) self.resaltados.delete(id);
      });
      Array.from(this.resaltadosCreencias).forEach(function (id) {
        if (!self.grafo.nodos.has(id)) self.resaltadosCreencias.delete(id);
      });
      if (this.resaltadosCoincidentesCreencias) {
        Array.from(this.resaltadosCoincidentesCreencias).forEach(function (id) {
          if (!self.grafo.nodos.has(id)) self.resaltadosCoincidentesCreencias.delete(id);
        });
      }
      Object.keys(this.fijados).forEach(function (id) {
        if (!self.grafo.nodos.has(id)) delete self.fijados[id];
      });
      this.tradiciones = this.tradiciones.filter(function (nombre) {
        return !!self.datos.traditions_index[nombre];
      });
      this.posturasSueltas = this.posturasSueltas.filter(function (pid) {
        return !!self.datos.postures[pid];
      });
      if (Array.isArray(this.posturasExploradasCuestionario)) {
        this.posturasExploradasCuestionario = this.posturasExploradasCuestionario.filter(
          function (pid) { return !!self.datos.postures[pid]; });
      }
      if (this.seleccionado && !this.grafo.nodos.has(this.seleccionado)) this.seleccionado = null;
    }
  };

  Arbol.CLAVE_ALMACEN = CLAVE_ALMACEN;
  Arbol.podarInalcanzables = podarInalcanzables;
  Arbol.construirGrafo = construirGrafo;
  Arbol.grafoConControles = grafoConControles;
  Arbol.descendientesPorNodo = descendientesPorNodo;
  Arbol.descendientesDeNodo = descendientesDeNodo;
  Arbol.grupoConvergenciaDeSeleccion = grupoConvergenciaDeSeleccion;
  Arbol.pesoDeRespuestas = pesoDeRespuestas;
  Arbol.tradicionesDeRespuestas = tradicionesDeRespuestas;
  Arbol.nodosVisibles = nodosVisibles;
  Arbol.caminoHastaNodo = caminoHastaNodo;
  Arbol.aristasVisibles = aristasVisibles;
  Arbol.nodosEnCaminoElegido = nodosEnCaminoElegido;
  Arbol.nodosDeshabilitados = nodosDeshabilitados;
  Arbol.Estado = Estado;

})(window);
