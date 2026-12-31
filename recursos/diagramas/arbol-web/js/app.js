/* Orquestador: carga de datos, ciclo de refresco (visibilidad → medida →
   layout → dibujo), panel lateral, explorador de creencias, Modo de
   Razonamiento y Comparación, atajos de teclado y tema. */

(function (global) {
  'use strict';

  var Arbol = global.Arbol;
  var Estado = Arbol.Estado;
  var Vista = Arbol.Vista;
  var Layout = Arbol.Layout;
  var Busqueda = Arbol.Busqueda;
  var Creencias = Arbol.Creencias;
  var Router = Arbol.Router;
  var Edits = Arbol.Edits;
  var I18n = Arbol.I18n;
  var Definiciones = Arbol.Definiciones;

  var RUTA_JSON = 'datos/posturas-creencias.json';
  /* La query tiene que coincidir con ?v= de index.html: si no, file:// y
     GitHub Pages siguen sirviendo el JS de datos viejo. */
  var RUTA_RESPALDO = 'datos/posturas-creencias.js?v=20260912d';

  var dom = {};
  var datosCanon = null;
  var editsEstado = Edits.vacio();
  var resolucionesActuales = [];
  var entradasComparacion = [];
  var sujetosActuales = [];
  var plegados = {};
  var listaTradiciones = [];
  var listaPosturasSueltas = [];
  var historialRecorridos = [];
  var historialEdicion = { pila: [], redo: [], marca: null, aplicando: false };
  var TOPE_HISTORIAL = 100;

  /* ------------------------------------------------------------- carga --- */

  function cargarDatos() {
    return fetch(RUTA_JSON, { cache: 'no-store' })
      .then(function (respuesta) {
        if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
        return respuesta.json();
      })
      .catch(function () {
        // file:// bloquea fetch por CORS: caemos al gemelo .js que el
        // generador escribe junto al JSON.
        return cargarRespaldo();
      });
  }

  function cargarRespaldo() {
    return new Promise(function (resolver, rechazar) {
      var script = document.createElement('script');
      script.src = RUTA_RESPALDO;
      script.onload = function () {
        if (global.__ARBOL_POSTURAS__) resolver(global.__ARBOL_POSTURAS__);
        else rechazar(new Error('El respaldo no definió __ARBOL_POSTURAS__.'));
      };
      script.onerror = function () {
        rechazar(new Error('No se pudo leer ' + RUTA_RESPALDO));
      };
      document.head.appendChild(script);
    });
  }

  /* ---------------------------------------------------------- utilidades - */

  function escapar(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* Texto que viene del documento fuente (preguntas, respuestas, glosas): las
     marcas `**`/`*` del autor se pintan como negrita y cursiva. Para atributos
     (`title`, `aria-label`) y para el lienzo SVG va `plano`, no esto. */
  function formatear(texto) {
    return Arbol.Formato ? Arbol.Formato.aHtml(texto) : escapar(texto);
  }

  function plano(texto) {
    return Arbol.Formato ? Arbol.Formato.plano(texto) : String(texto == null ? '' : texto);
  }

  function t(clave, vars) {
    return I18n && I18n.t ? I18n.t(clave, vars) : clave;
  }

  function dato(clave, original) {
    return I18n && I18n.dato ? I18n.dato(clave, original) : original;
  }

  function urlNotaPublicada(enlace) {
    if (!enlace || !enlace.vault_path) return enlace && enlace.href;
    if (global.location && /^https?:$/.test(global.location.protocol)) {
      return new URL(enlace.vault_path, document.baseURI).href;
    }
    return 'https://raw.githubusercontent.com/obed-vazquez/unidad-doctrinal-vault/'
      + 'refs/heads/main/' + enlace.vault_path;
  }

  function urlMDRender(enlace) {
    var url = urlNotaPublicada(enlace);
    if (!url) return null;
    var fragmento = String(enlace.target || '').split('#')[1];
    return 'https://mdrenderer.github.io/?' + url
      + (fragmento ? '#' + fragmento : '');
  }

  function recolectarAgregado(nodo) {
    var tradiciones = [];
    var porNombre = {};
    var posturas = [];
    var vistosNodo = new Set();
    var vistosPostura = {};
    function rec(id) {
      if (!id || vistosNodo.has(id)) return;
      vistosNodo.add(id);
      var n = Estado.grafo.nodos.get(id);
      if (!n) return;
      var p = n.postura;
      if (p && !p.is_root) {
        (p.traditions || []).forEach(function (tradicion) {
          if (!tradicion.name || tradicion.is_note) return;
          if (!porNombre[tradicion.name]) {
            porNombre[tradicion.name] = {
              name: tradicion.name,
              is_tentative: !!tradicion.is_tentative
            };
            tradiciones.push(porNombre[tradicion.name]);
          } else if (tradicion.is_tentative) {
            porNombre[tradicion.name].is_tentative = true;
          }
        });
        var etiquetaNom = String(p.label || '').trim();
        var nombrada = !p.is_unnamed && etiquetaNom && etiquetaNom !== '?'
          && !/^sin[-\s]?nombre$/i.test(etiquetaNom);
        if (nombrada && !vistosPostura[p.id]) {
          vistosPostura[p.id] = true;
          posturas.push(p);
        }
      }
      n.salidas.forEach(function (arista) { rec(arista.hasta); });
    }
    rec(nodo.id);
    posturas.sort(function (a, b) {
      return Layout.rotuloPostura(a).localeCompare(Layout.rotuloPostura(b), I18n.idioma || 'es');
    });
    tradiciones.sort(function (a, b) {
      return a.name.localeCompare(b.name, I18n.idioma || 'es');
    });
    return { tradiciones: tradiciones, posturas: posturas };
  }

  function avisar(mensaje, duracion) {
    dom.aviso.textContent = mensaje;
    dom.aviso.classList.add('visible');
    global.clearTimeout(avisar._temporizador);
    avisar._temporizador = global.setTimeout(function () {
      dom.aviso.classList.remove('visible');
    }, duracion == null ? 2600 : duracion);
  }

  /* Confirmación modal propia: `window.confirm` bloquea el hilo y desentona
     con el resto de la interfaz. Devuelve una promesa con la decisión.
     `opciones.tercero` añade un tercer botón; la promesa resuelve
     'aceptar' | 'cancelar' | 'tercero'. Sin tercero, true/false como antes. */
  function confirmar(opciones) {
    return new Promise(function (resolver) {
      var conTercero = !!(opciones && opciones.tercero);
      dom.dialogoTitulo.textContent = opciones.titulo;
      dom.dialogoTexto.innerHTML = opciones.texto;
      dom.dialogoAceptar.textContent = opciones.aceptar || 'Eliminar';
      if (dom.dialogoTercero) {
        if (conTercero) {
          dom.dialogoTercero.hidden = false;
          dom.dialogoTercero.textContent = opciones.tercero;
        } else {
          dom.dialogoTercero.hidden = true;
        }
      }
      dom.dialogo.classList.remove('oculto');
      (conTercero && dom.dialogoTercero ? dom.dialogoTercero : dom.dialogoAceptar).focus();

      function cerrar(decision) {
        dom.dialogo.classList.add('oculto');
        if (dom.dialogoTercero) dom.dialogoTercero.hidden = true;
        dom.dialogoAceptar.removeEventListener('click', aceptar);
        dom.dialogoCancelar.removeEventListener('click', cancelar);
        if (dom.dialogoTercero) dom.dialogoTercero.removeEventListener('click', tercero);
        dom.dialogo.removeEventListener('click', fuera);
        document.removeEventListener('keydown', tecla);
        resolver(decision);
      }
      function aceptar() { cerrar(conTercero ? 'aceptar' : true); }
      function cancelar() { cerrar(conTercero ? 'cancelar' : false); }
      function tercero() { cerrar('tercero'); }
      function fuera(evento) { if (evento.target === dom.dialogo) cancelar(); }
      function tecla(evento) {
        if (evento.key === 'Escape') { evento.stopPropagation(); cancelar(); }
        if (evento.key === 'Enter' && !conTercero) { evento.preventDefault(); aceptar(); }
      }

      dom.dialogoAceptar.addEventListener('click', aceptar);
      dom.dialogoCancelar.addEventListener('click', cancelar);
      if (conTercero && dom.dialogoTercero) {
        dom.dialogoTercero.addEventListener('click', tercero);
      }
      dom.dialogo.addEventListener('click', fuera);
      document.addEventListener('keydown', tecla);
    });
  }

  function descargar(nombre, contenido, tipo) {
    var blob = new Blob([contenido], { type: tipo + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    global.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function copiar(texto) {
    if (global.navigator.clipboard && global.isSecureContext) {
      global.navigator.clipboard.writeText(texto).then(function () {
        avisar('Copiado al portapapeles.');
      }, function () { copiarPorSeleccion(texto); });
      return;
    }
    copiarPorSeleccion(texto);
  }

  function copiarPorSeleccion(texto) {
    // file:// no es contexto seguro: el portapapeles moderno no está
    // disponible y hay que recurrir a la selección de un textarea oculto.
    var area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', 'readonly');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var listo = false;
    try { listo = document.execCommand('copy'); } catch (error) { listo = false; }
    area.remove();
    avisar(listo ? 'Copiado al portapapeles.' : 'No se pudo copiar automáticamente.');
  }

  /* --------------------------------------------------------- explorador -- */

  function sujetosDePosturas(posturaIds) {
    return (posturaIds || []).map(function (pid) {
      return listaPosturasSueltas.filter(function (p) {
        return p.posturaIds[0] === pid;
      })[0];
    }).filter(Boolean);
  }

  function sujetosDeTradiciones(nombres) {
    return (nombres || []).map(function (nombre) {
      return listaTradiciones.filter(function (t) { return t.nombre === nombre; })[0];
    }).filter(Boolean);
  }

  function sujetosPosturasSeleccionados() {
    return sujetosDePosturas(Estado.posturasSueltas);
  }

  function sujetosTradicionesSeleccionados() {
    return sujetosDeTradiciones(Estado.tradiciones);
  }

  function sujetosSeleccionados() {
    return sujetosTradicionesSeleccionados().concat(sujetosPosturasSeleccionados());
  }

  /* Las religiones no operan en el cuestionario. Si alguna quedara marcada por
     un enlace o por la sesión guardada, aquí deja de contar. */
  function tradicionesActivas() {
    return Creencias.religionesDisponibles(Estado.divulgacion)
      ? sujetosTradicionesSeleccionados() : [];
  }

  function creenciasAfectanArbol() {
    return Creencias.afectaArbol(Estado.panelAbierto,
      tradicionesActivas(), Estado.posturasSueltas);
  }

  function calcularResaltadoTradiciones() {
    Estado.resaltadosCreencias = Estado.panelAbierto
      ? Creencias.resaltadoDeTradiciones(Estado.grafo, Estado.datos,
        tradicionesActivas(), Estado.divulgacion)
      : new Set();
    return Estado.resaltadosCreencias;
  }

  function calcularResaltadoCoincidentes() {
    if (!creenciasAfectanArbol()) {
      Estado.resaltadosCoincidentesCreencias = new Set();
      return Estado.resaltadosCoincidentesCreencias;
    }
    Estado.resaltadosCoincidentesCreencias = Creencias.nodosCoincidentes(
      Estado.grafo, tradicionesActivas().concat(sujetosPosturasSeleccionados()));
    return Estado.resaltadosCoincidentesCreencias;
  }

  /* Lo que el panel deja abierto mientras está desplegado, religiones y
     posturas juntas. Se recalcula en cada repintado y no se guarda en ninguna
     parte: por eso cerrar el panel no necesita devolver nada a su sitio, que
     era de donde salía que la expansión se restaurara sobre el recorrido
     equivocado al cambiar de vista con el panel abierto. */
  function calcularAperturaCreencias() {
    if (!creenciasAfectanArbol()) {
      Estado.aperturaCreencias = null;
      return null;
    }
    Estado.aperturaCreencias = Creencias.apertura(Estado.grafo, Estado.datos,
      tradicionesActivas().concat(sujetosPosturasSeleccionados()));
    return Estado.aperturaCreencias;
  }

  function limpiarEfectosCreencias() {
    Estado.resaltadosCreencias = new Set();
    Estado.resaltadosCoincidentesCreencias = new Set();
    Estado.superpuestas = {};
    Estado.aperturaCreencias = null;
    if (Estado.modo === 'explorador') Estado.modo = 'libre';
  }

  function limpiarSeleccionCreencias() {
    Estado.tradiciones = [];
    Estado.posturasSueltas = [];
    Estado.filtroPosturas = null;
    limpiarEfectosCreencias();
  }

  function sujetoUsuario() {
    return {
      tipo: 'usuario',
      id: 'usuario',
      nombre: 'Tu recorrido',
      posturaIds: [],
      tentativa: false,
      respuestas: Estado.respuestas
    };
  }

  function calcularExploracion() {
    var sujetos = sujetosPosturasSeleccionados();
    if (!creenciasAfectanArbol() || !sujetos.length) {
      Estado.superpuestas = {};
      if (!creenciasAfectanArbol() && Estado.modo === 'explorador') Estado.modo = 'libre';
      return null;
    }
    Estado.modo = 'explorador';
    var resoluciones = sujetos.map(function (sujeto) {
      return Busqueda.resolver(Estado.grafo, Estado.datos, sujeto);
    });
    var combinado = Busqueda.combinar(resoluciones);
    /* El cuestionario no tiene lienzo: la vista previa es solo la pregunta
       definitoria de cada postura (véase Creencias.preguntasDefinitorias), no
       el camino completo superpuesto. */
    Estado.superpuestas = {};

    var destinosTentativos = new Set();
    combinado.aristasTentativas.forEach(function (aristaId) {
      var arista = Estado.grafo.aristas.get(aristaId);
      if (arista) destinosTentativos.add(arista.hasta);
    });

    return {
      nodos: combinado.nodos,
      aristas: combinado.aristas,
      aristasTentativas: combinado.aristasTentativas,
      destinosTentativos: destinosTentativos,
      destinos: combinado.destinos,
      resoluciones: resoluciones,
      sujetos: sujetos
    };
  }

  /* Camino desde la raíz hasta el nodo seleccionado, solo para dibujarlo:
     sus nodos y aristas se pintan como camino dorado y no se atenúan. Solo
     existe mientras se dibuja el camino dorado de Creencias (exploracion): sin
     él, seleccionar un nodo no cambia ni colores ni opacidad. No toca
     Creencias, las respuestas ni `exploracion`, que otras funciones usan para
     encuadrar y comparar.

     Historia (leer antes de quitarlo): al hacer clic o doble clic en una
     postura sin nombre, Creencias marca la postura con nombre más cercana
     hacia arriba, porque las posturas sin nombre no se pueden marcar. Tras
     llegar a Psilantropismo y seguir respondiendo, cualquier postura sin
     nombre de debajo volvía a marcar Psilantropismo: el camino dorado se
     quedaba ahí y el nodo seleccionado seguía atenuado, como si el clic se
     ignorara. Se reportó el 2026-12-22 (PR #20).

     No se dibuja para el nodo que seleccionó «Explorar»: ver la historia en
     Estado.nodoConCamino (js/state.js). */
  function caminoHastaSeleccion(visibles, exploracion, caminoUsuario) {
    var id = Estado.nodoConCamino();
    if (!id || !exploracion) return null;
    if (Estado.divulgacion === 'edicion' || Estado.divulgacion === 'cuestionario') return null;
    return Arbol.caminoHastaNodo(Estado.grafo, id, visibles,
      [exploracion.nodos, caminoUsuario]);
  }

  /* ------------------------------------------------------------ refresco - */

  var caminoActual = null;

  function encuadrarCaminoActual() {
    if (caminoActual && caminoActual.nodos && caminoActual.nodos.size) {
      Vista.encuadrar(Array.from(caminoActual.nodos), true);
      return;
    }
    if (Estado.resaltadosCreencias && Estado.resaltadosCreencias.size) {
      Vista.encuadrar(Array.from(Estado.resaltadosCreencias), true);
      return;
    }
    Vista.encuadrar(null, true);
  }

  function reunirRamaInmediata(id, ids) {
    if (!id || ids.indexOf(id) !== -1) return;
    ids.push(id);
    var nodo = Estado.grafo.nodos.get(id);
    if (!nodo) return;
    nodo.salidas.forEach(function (arista) {
      if (arista.tipo === 'eje') reunirRamaInmediata(arista.hasta, ids);
    });
  }

  function idsAbiertosPorRespuesta(preguntaId, clave) {
    var anfitrionId = Estado.grafo.anfitrionDePregunta(preguntaId);
    var anfitrion = Estado.grafo.nodos.get(anfitrionId);
    var ids = [];
    if (!anfitrion) return ids;
    anfitrion.salidas.forEach(function (arista) {
      if (arista.preguntaId !== preguntaId || arista.clave !== clave) return;
      reunirRamaInmediata(arista.hasta, ids);
    });
    return ids;
  }

  function seguirNodosTrasAbrir(ids) {
    if (!ids || !ids.length) return;
    global.setTimeout(function () {
      if (Vista.debeCentrarEnIds(ids)) Vista.centrarEnIds(ids, true);
    }, 340);
  }

  var refrescoRaf = null;
  function pedirRefresco() {
    if (refrescoRaf != null) return;
    refrescoRaf = global.requestAnimationFrame(function () {
      refrescoRaf = null;
      refrescar();
    });
  }

  function refrescar() {
    var _t0 = performance.now(); // TEMP-PERF
    if (Estado.divulgacion === 'edicion' && Estado.grafo) {
      var fusionado = false;
      Estado.grafo.nodos.forEach(function (nodo) {
        if (nodo.tipo === 'tarjeta' && nodo.pregunta) fusionado = true;
      });
      if (fusionado) Estado.grafo = grafoDeEstado();
    }
    calcularResaltadoTradiciones();
    calcularResaltadoCoincidentes();
    var apertura = calcularAperturaCreencias();
    var exploracion = calcularExploracion();
    caminoActual = exploracion;
    // El lienzo dibuja también el camino de «Explorar» que no cuenta como
    // respuesta (ver Estado.respuestasDelArbol).
    var respuestas = Estado.respuestasDelArbol();
    var enEdicion = Estado.divulgacion === 'edicion';
    var grafoVista = (enEdicion && Arbol.grafoConControles)
      ? Arbol.grafoConControles(Estado.grafo) : Estado.grafo;
    if (Estado.forzarNodos) grafoVista.forzarNodos = Estado.forzarNodos;
    var visibles = Arbol.nodosVisibles(grafoVista, respuestas, Estado.divulgacion,
      Estado.expandidos, apertura, Estado.ramasSinRespuesta);
    var aristasIds = Arbol.aristasVisibles(grafoVista, visibles, respuestas,
      Estado.divulgacion, apertura);

    var descendientes = Arbol.descendientesPorNodo(Estado.grafo);
    var pesosRespuesta = Arbol.pesoDeRespuestas(Estado.grafo);
    var contextoMedida = {
      datos: Estado.datos,
      fijados: Estado.fijados,
      divulgacion: Estado.divulgacion,
      expandidos: Estado.expandidos,
      descendientes: descendientes,
      pesosRespuesta: pesosRespuesta,
      caminoUsuario: Estado.caminoElegido(),
      editTamanos: Estado.editTamanos,
      editCampos: Estado.editCampos,
      estado: Estado
    };
    var _t1 = performance.now(); // TEMP-PERF
    if (Arbol.EditMode && Arbol.EditMode._perfReset) Arbol.EditMode._perfReset(); // TEMP-PERF
    var tamanos = new Map();
    visibles.forEach(function (id) {
      var nodo = grafoVista.nodos.get(id);
      if (!nodo) return;
      var respuesta = nodo.preguntaId ? respuestas[nodo.preguntaId] : undefined;
      var compuesto = Layout.componer(nodo, respuesta == null ? null : respuesta, contextoMedida);
      tamanos.set(id, { ancho: compuesto.ancho, alto: compuesto.alto });
    });
    var _t2 = performance.now(); // TEMP-PERF

    var disposicion = Layout.calcular(grafoVista, visibles, aristasIds, tamanos, Estado.fijados);
    var _t3 = performance.now(); // TEMP-PERF

    var destacadas = new Set(Estado.tradiciones);
    var caminoUsuario = Estado.caminoElegido();
    var caminoSeleccion = caminoHastaSeleccion(visibles, exploracion, caminoUsuario);

    Vista.render({
      grafo: grafoVista,
      datos: Estado.datos,
      fijados: Estado.fijados,
      estado: Estado,
      visibles: visibles,
      aristasIds: aristasIds,
      disposicion: disposicion,
      respuestas: respuestas,
      respuestasUsuario: Estado.respuestas,
      camino: exploracion,
      caminoUsuario: caminoUsuario,
      caminoSeleccion: caminoSeleccion,
      grupoConvergencia: Estado.divulgacion === 'edicion'
        ? Arbol.grupoConvergenciaDeSeleccion(Estado.grafo, Estado.datos, Estado.seleccionado)
        : null,
      deshabilitados: Estado.divulgacion === 'indagatorio'
        ? Arbol.nodosDeshabilitados(Estado.grafo, respuestas, visibles, apertura)
        : new Set(),
      tradicionesDestacadas: destacadas,
      divulgacion: Estado.divulgacion,
      expandidos: Estado.expandidos,
      descendientes: descendientes,
      pesosRespuesta: pesosRespuesta,
      editTamanos: Estado.editTamanos,
      editCampos: Estado.editCampos
    });
    var _t4 = performance.now(); // TEMP-PERF
    if (visibles.size > 40) { // TEMP-PERF
      var _perfEM = (Arbol.EditMode && Arbol.EditMode._perfGet) ? Arbol.EditMode._perfGet() : null; // TEMP-PERF
      console.log('[perf] refrescar total=' + (_t4 - _t0).toFixed(0) // TEMP-PERF
        + 'ms setup=' + (_t1 - _t0).toFixed(0) // TEMP-PERF
        + ' medida(' + visibles.size + ' nodos)=' + (_t2 - _t1).toFixed(0) // TEMP-PERF
        + ' layout=' + (_t3 - _t2).toFixed(0) // TEMP-PERF
        + ' render=' + (_t4 - _t3).toFixed(0) // TEMP-PERF
        + (_perfEM ? (' | altoDeTexto=' + _perfEM.altoMs.toFixed(0) + 'ms/' + _perfEM.altoMiss + 'miss' // TEMP-PERF
          + ' etiquetaArista=' + _perfEM.etiqMs.toFixed(0) + 'ms/' + _perfEM.etiqMiss + 'llamadas') : '')); // TEMP-PERF
    } // TEMP-PERF

    if (Arbol.EditMode) {
      Arbol.EditMode.marcarModo(enEdicion);
      if (enEdicion) {
        Arbol.EditMode.aplicarLod(Vista.camara ? Vista.camara.k : 1);
        Arbol.EditMode.restaurarFoco();
      }
    }

    actualizarBarra(visibles);
    actualizarPanel();
    pintarDefinicionesEn(dom.cuerpoDetalle);
    if (Arbol.Cuestionario) Arbol.Cuestionario.sincronizar(Estado);
    Router.escribir(Estado);
  }

  /* Pestañas que piden más ancho: las dos que despliegan tablas y listas. */
  var PESTANAS_ANCHAS = { comparar: true, analisis: true };

  function sincronizarMenuRecorrido() {
    if (dom.valorRecorrido) dom.valorRecorrido.textContent = t(Estado.divulgacion);
    if (!dom.menuRecorrido) return;
    Array.prototype.forEach.call(dom.menuRecorrido.querySelectorAll('[data-recorrido]'),
      function (opcion) {
        var activa = opcion.getAttribute('data-recorrido') === Estado.divulgacion;
        opcion.classList.toggle('activo', activa);
        if (opcion.getAttribute('role') === 'radio') {
          opcion.setAttribute('aria-checked', activa ? 'true' : 'false');
          opcion.tabIndex = activa ? 0 : -1;
        } else {
          opcion.setAttribute('aria-checked', activa ? 'true' : 'false');
        }
      });
    actualizarBotonVolver();
  }

  function actualizarBotonVolver() {
    if (!dom.btnVolver) return;
    var visible = Estado.divulgacion !== 'cuestionario' && historialRecorridos.length > 0;
    dom.btnVolver.hidden = !visible;
    sincronizarAltoBarra();
  }

  function actualizarBarra(visibles) {
    var totalNodos = Estado.grafo.nodos.size;
    var visiblesReales = 0;
    visibles.forEach(function (id) {
      if (Estado.grafo.nodos.has(id)) visiblesReales++;
    });
    var respondidas = Object.keys(Estado.respuestasEfectivas()).length;
    dom.contador.textContent = visiblesReales + ' de ' + totalNodos + ' nodos · '
      + respondidas + ' de ' + Object.keys(Estado.datos.questions).length + ' preguntas';
    var pista = document.getElementById('pista');
    if (pista) {
      pista.innerHTML = t(Estado.divulgacion === 'edicion' ? 'pistaEdicion' : 'pista');
    }
    // «Creencias» es el único interruptor del panel: se enciende con él abierto
    // en cualquiera de sus pestañas y se apaga al cerrarlo, también con la ✕.
    dom.btnCreencias.classList.toggle('activo', Estado.panelAbierto);
    dom.btnCreencias.setAttribute('aria-pressed', Estado.panelAbierto ? 'true' : 'false');

    var cuantosResaltados = Estado.resaltados.size;
    dom.conteoResaltados.textContent = String(cuantosResaltados);
    dom.btnResaltados.hidden = cuantosResaltados === 0;
    dom.btnLimpiarResaltados.hidden = cuantosResaltados === 0;
    dom.sepResaltados.hidden = cuantosResaltados === 0;
    var explorando = Estado.divulgacion !== 'cuestionario' && !!Estado.exploradoSoloArbol;
    dom.avisoExplorando.hidden = !explorando;
    dom.sepExplorando.hidden = !explorando;
    dom.textoExplorando.textContent = explorando
      ? t('explorando', { nombre: Estado.exploradoSoloArbol }) : '';
    dom.panel.classList.toggle('cerrado', !Estado.panelAbierto);
    dom.panel.classList.toggle('ancho',
      !!(Estado.panelAbierto && PESTANAS_ANCHAS[Estado.pestana]));
    dom.panel.classList.toggle('ampliado',
      !!(Estado.panelAbierto && Estado.pestana === 'analisis' && Estado.analisisAmpliado));
    if (dom.pestanaAnalisis) {
      dom.pestanaAnalisis.hidden = !(!Estado.panelAbierto && Estado.analisisContraido
        && Estado.pestana === 'analisis' && Estado.divulgacion !== 'cuestionario');
    }
    sincronizarAltoBarra();
    document.documentElement.style.setProperty('--panel-ancho', Estado.panelAncho + 'px');
    sincronizarMenuRecorrido();
    if (dom.btnCompacto) {
      dom.btnCompacto.classList.toggle('activo', !!Estado.compactoCreencias);
      dom.btnCompacto.setAttribute('aria-pressed', Estado.compactoCreencias ? 'true' : 'false');
    }
    Array.prototype.forEach.call(dom.pestanas, function (boton) {
      boton.classList.toggle('activa', boton.getAttribute('data-pestana') === Estado.pestana);
    });
    Array.prototype.forEach.call(dom.cuerpos, function (cuerpo) {
      cuerpo.classList.toggle('activa', cuerpo.getAttribute('data-cuerpo') === Estado.pestana);
    });
  }

  /* -------------------------------------------------------- panel: ficha - */

  function insigniasDePostura(postura) {
    var insignias = [];
    if (!postura) return insignias;
    if (postura.is_suggested) insignias.push('término sugerido');
    if (postura.is_unnamed) insignias.push('sin nombre documentado');
    if (postura.is_uncertain) insignias.push('denominación en duda');
    return insignias;
  }

  function posturaIdExplorableDeNodo(nodo) {
    if (!nodo) return null;
    var datos = Estado.datos;
    var pid = nodo.posturaId;
    if (pid) {
      var postura = datos.postures[pid];
      if (postura && !postura.is_root) return pid;
    }
    if (nodo.pregunta) {
      var origenes = nodo.pregunta.origin_posture_ids || [];
      if (origenes.length === 1) {
        var origen = datos.postures[origenes[0]];
        if (origen && !origen.is_root) return origenes[0];
      }
    }
    return null;
  }

  function fichaDeNodo(nodo) {
    if (!nodo) {
      return '<p class="panel-vacio">' + escapar(t('panelVacio')) + '</p>';
    }
    var datos = Estado.datos;
    var respuestas = Estado.respuestasEfectivas();
    var partes = [];

    var tipoRotulo = nodo.tipo === 'pregunta'
      ? (nodo.pregunta.is_convergence ? 'Pregunta convergente' : 'Pregunta de un eje')
      : (nodo.tipo === 'postura' ? 'Postura con varios ejes' : 'Postura y su pregunta');
    partes.push('<span class="ficha-tipo' + (nodo.tipo !== 'tarjeta' ? ' eje' : '') + '">'
      + escapar(tipoRotulo) + '</span>');

    var postura = nodo.postura;
    if (postura) {
      partes.push('<h2 class="ficha-titulo' + (postura.is_unnamed ? ' sin-nombre' : '') + '">'
        + escapar(Layout.rotuloPostura(postura)) + '</h2>');
      var insignias = insigniasDePostura(postura);
      if (insignias.length) {
        partes.push('<p class="panel-nota">' + escapar(insignias.join(' · ')) + '</p>');
      }
    } else if (nodo.pregunta) {
      var origenes = (nodo.pregunta.origin_posture_ids || []).map(function (pid) {
        return Layout.rotuloPostura(datos.postures[pid]);
      });
      partes.push('<h2 class="ficha-titulo">' + escapar(origenes.join(' & ')) + '</h2>');
      if (nodo.pregunta.is_convergence) {
        partes.push('<p class="panel-nota">Punto de convergencia: ' + origenes.length
          + ' posturas distintas desembocan en esta misma pregunta, que se dibuja'
          + ' como un nodo único con varias aristas entrantes.</p>');
      }
    }

    var pidExplorar = posturaIdExplorableDeNodo(nodo);
    if (pidExplorar) {
      partes.push('<div class="ficha-acciones">'
        + '<button type="button" class="enlace-explorar" data-explorar-postura="'
        + escapar(pidExplorar) + '">' + escapar(t('explorarPostura')) + '</button>'
        + '</div>');
    }

    if (nodo.pregunta) {
      var textos = {
        formal: dato('q.' + nodo.pregunta.id + '.formal', nodo.pregunta.formal_text),
        coloquial: nodo.pregunta.colloquial_hint
          ? dato('q.' + nodo.pregunta.id + '.coloquial', nodo.pregunta.colloquial_hint)
          : ''
      };
      if (textos.coloquial) {
        partes.push('<p class="ficha-coloquial">' + formatear(textos.coloquial) + '</p>');
      }
      partes.push('<p class="ficha-formal">' + formatear(textos.formal) + '</p>');
      var elegida = respuestas[nodo.pregunta.id];
      partes.push('<ul class="ficha-opciones">'
        + (nodo.pregunta.answers || []).map(function (respuesta) {
          var destino = datos.postures[respuesta.target_posture_id];
          var etiqueta = dato('q.' + nodo.pregunta.id + '.' + respuesta.key + '.label', respuesta.label);
          var glosa = respuesta.gloss
            ? dato('q.' + nodo.pregunta.id + '.' + respuesta.key + '.gloss', respuesta.gloss)
            : '';
          var peso = pesoDeRama(nodo.pregunta.id, respuesta.key);
          return '<li class="' + (elegida === respuesta.key ? 'elegida' : '') + '">'
            + '<b>' + formatear(etiqueta) + '</b> → '
            + escapar(Layout.rotuloPostura(destino))
            + (peso ? ' <span class="peso-rama' + (peso.densa ? ' densa' : '') + '">↓ '
              + peso.nodos + ' (' + escapar(t(peso.nodos === 1
                ? 'ramaAbreUno' : 'ramaAbre', { n: peso.nodos })) + ')</span>' : '')
            + (glosa ? '<span class="glosa">' + formatear(glosa) + '</span>' : '')
            + '</li>';
        }).join('') + '</ul>');
    }

    if (postura && !postura.is_unnamed) {
      partes.push('<h3 class="panel-subtitulo">' + escapar(t('definicion')) + '</h3>');
      partes.push('<div class="ficha-definicion" data-def="' + escapar(postura.id) + '"></div>');
    }

    var agregado = recolectarAgregado(nodo);
    partes.push('<h3 class="panel-subtitulo">' + escapar(t('religionesRama')) + '</h3>');
    if (agregado.tradiciones.length) {
      partes.push('<div class="etiquetas">' + agregado.tradiciones.map(function (tradicion) {
        var activa = Estado.tradiciones.indexOf(tradicion.name) !== -1;
        var nombre = dato('t.' + tradicion.name, tradicion.name);
        return '<span class="etiqueta' + (tradicion.is_tentative ? ' tentativa' : '')
          + (activa ? ' activa' : '') + '" data-tradicion="' + escapar(tradicion.name) + '">'
          + escapar(nombre) + (tradicion.is_tentative ? ' (?)' : '') + '</span>';
      }).join('') + '</div>');
    } else {
      partes.push('<p class="panel-nota">' + escapar(t('ningunaRegistrada')) + '</p>');
    }

    partes.push('<h3 class="panel-subtitulo">' + escapar(t('posturasRama')) + '</h3>');
    if (agregado.posturas.length) {
      partes.push('<div class="etiquetas">' + agregado.posturas.map(function (p) {
        var nombres = tradicionesDePostura(p);
        // Marcada si se eligió ella misma o si entró por su tradición.
        var activa = Estado.posturasSueltas.indexOf(p.id) !== -1
          || (nombres.length > 0 && nombres.every(function (n) {
            return Estado.tradiciones.indexOf(n) !== -1;
          }));
        return '<span class="etiqueta' + (activa ? ' activa' : '') + '" data-postura="'
          + escapar(p.id) + '">' + escapar(Layout.rotuloPostura(p)) + '</span>';
      }).join('') + '</div>');
    } else {
      partes.push('<p class="panel-nota">' + escapar(t('ningunaRegistrada')) + '</p>');
    }

    var entradas = nodo.entradas.filter(function (arista) {
      return arista.tipo === 'respuesta';
    });
    if (entradas.length) {
      partes.push('<h3 class="panel-subtitulo">Cómo se llega aquí</h3>');
      partes.push('<ul class="ficha-opciones">' + entradas.map(function (arista) {
        var origen = Estado.grafo.nodos.get(arista.desde);
        var preguntaOrigen = Estado.datos.questions[arista.preguntaId];
        var elegidaAqui = respuestas[arista.preguntaId] === arista.clave;
        return '<li class="' + (elegidaAqui ? 'elegida' : '') + '">'
          + '<b>' + formatear(arista.etiqueta) + '</b> a «'
          + formatear(preguntaOrigen ? (preguntaOrigen.colloquial_hint
            || preguntaOrigen.formal_text) : arista.preguntaId) + '»'
          + '<span class="glosa">desde '
          + escapar(origen && origen.postura ? Layout.rotuloPostura(origen.postura)
            : arista.desde)
          + (arista.glosa ? ' · ' + formatear(arista.glosa) : '') + '</span></li>';
      }).join('') + '</ul>');
    }

    var ejes = (postura && postura.question_axes) || [];
    if (ejes.length) {
      partes.push('<h3 class="panel-subtitulo">Ejes que abre esta postura</h3>');
      partes.push('<ul class="ficha-opciones">' + ejes.map(function (qid) {
        var eje = datos.questions[qid];
        return '<li>'
          + formatear(eje ? (eje.colloquial_hint || eje.formal_text) : 'Pregunta')
          + (eje && eje.is_convergence
            ? '<span class="glosa">Compartida con otra postura (convergencia).</span>' : '')
          + '</li>';
      }).join('') + '</ul>');
    }

    var notas = (postura && postura.notes) || [];
    if (notas.length) {
      partes.push('<h3 class="panel-subtitulo">Notas del documento</h3>');
      partes.push('<p class="panel-nota">' + escapar(notas.join(' · ')) + '</p>');
    }

    if (nodo.pregunta && nodo.pregunta.full_text !== nodo.pregunta.formal_text) {
      partes.push('<h3 class="panel-subtitulo">Texto original en el documento</h3>');
      partes.push('<p class="panel-nota">' + formatear(nodo.pregunta.full_text) + '</p>');
    }

    var enlaces = (postura && postura.wikilinks) || [];
    if (enlaces.length) {
      partes.push('<h3 class="panel-subtitulo">' + escapar(t('mdDocumentos')) + '</h3>');
      partes.push('<div class="panel-notas-md">');
      enlaces.forEach(function (enlace) {
        if (Arbol.Markdown && Arbol.Markdown.tarjeta) {
          var pie = '';
          var destino = urlMDRender(enlace);
          if (destino) {
            pie = '<a class="enlace-md-externo" href="' + escapar(destino)
              + '" target="_blank" rel="noopener noreferrer">'
              + '<span class="enlace-md-icono" aria-hidden="true">↗</span>'
              + '<span>' + escapar(t('quizAclaracionAbrir')) + '</span></a>';
          }
          partes.push(Arbol.Markdown.tarjeta(enlace, { pie: pie }));
        } else {
          var fallback = urlMDRender(enlace);
          if (fallback) {
            partes.push('<a class="enlace-md-externo" href="' + escapar(fallback)
              + '" target="_blank" rel="noopener noreferrer">'
              + '<span class="enlace-md-icono" aria-hidden="true">↗</span>'
              + '<span>' + escapar(enlace.label) + '</span></a>');
          } else {
            partes.push('<p class="panel-nota">Enlace a nota: [['
              + escapar(enlace.target) + ']]</p>');
          }
        }
      });
      partes.push('</div>');
    }

    partes.push('<dl class="ficha-datos">');
    partes.push('<dt>En el árbol</dt><dd>' + escapar(resumenSituacion(nodo, respuestas)) + '</dd>');
    partes.push('<dt>Profundidad</dt><dd>' + escapar(textoProfundidad(nodo)) + '</dd>');
    var debajo = Arbol.descendientesPorNodo(Estado.grafo).get(nodo.id) || 0;
    partes.push('<dt>Nodos debajo</dt><dd>'
      + (debajo
        ? debajo + (debajo === 1 ? ' nodo cuelga de aquí' : ' nodos cuelgan de aquí')
        : 'ninguno: es una hoja del árbol')
      + '</dd>');
    if (nodo.pregunta) {
      var clave = respuestas[nodo.pregunta.id];
      var elegidaFicha = clave && (nodo.pregunta.answers || []).filter(function (r) {
        return r.key === clave;
      })[0];
      partes.push('<dt>Tu respuesta</dt><dd>'
        + (elegidaFicha
          ? formatear(elegidaFicha.label) + (elegidaFicha.gloss ? ' — ' + formatear(elegidaFicha.gloss) : '')
          : 'todavía sin responder')
        + '</dd>');
    }
    if (postura) {
      var trads = vinculosTradicionDePostura(postura);
      partes.push('<dt>Tradiciones</dt><dd>'
        + (trads.length ? escapar(trads.join(' · ')) : 'ninguna registrada')
        + '</dd>');
      var cuantosEjes = (postura.question_axes || []).length;
      if (cuantosEjes) {
        partes.push('<dt>Preguntas que abre</dt><dd>'
          + cuantosEjes + (cuantosEjes === 1 ? ' eje' : ' ejes') + '</dd>');
      }
    }
    var ramas = nodo.salidas.filter(function (arista) { return arista.tipo === 'respuesta'; }).length;
    if (ramas) {
      partes.push('<dt>Ramas hijas</dt><dd>' + ramas + (ramas === 1 ? ' postura' : ' posturas') + '</dd>');
    }
    if (postura && postura.is_local) {
      partes.push('<dt>Origen</dt><dd>borrador local (aún no está en el documento)</dd>');
    }
    partes.push('<dt>Anclado</dt><dd>'
      + (Object.prototype.hasOwnProperty.call(Estado.fijados, nodo.id)
        ? 'sí (pulsa la chincheta para soltarlo)' : 'no') + '</dd>');
    partes.push('<dt>Resaltado</dt><dd>'
      + (Estado.resaltados.has(nodo.id) ? 'sí (Ctrl + clic para quitarlo)' : 'no') + '</dd>');
    partes.push('</dl>');
    if (Estado.divulgacion !== 'edicion') {
      partes.push(fichaDeEdicion(nodo, postura));
    }
    return partes.join('');
  }

  function pasosDesdeRaiz(nodoId) {
    var grafo = Estado.grafo;
    var cola = grafo.raices.map(function (id) { return { id: id, pasos: 0 }; });
    var vistos = new Set();
    while (cola.length) {
      var actual = cola.shift();
      if (vistos.has(actual.id)) continue;
      vistos.add(actual.id);
      if (actual.id === nodoId) return actual.pasos;
      var nodo = grafo.nodos.get(actual.id);
      if (!nodo) continue;
      nodo.salidas.forEach(function (arista) {
        cola.push({ id: arista.hasta, pasos: actual.pasos + 1 });
      });
    }
    return null;
  }

  function textoProfundidad(nodo) {
    var pasos = pasosDesdeRaiz(nodo.id);
    if (pasos == null) return 'fuera del recorrido desde el origen';
    if (pasos === 0) return 'origen del árbol';
    return pasos + (pasos === 1 ? ' paso desde el origen' : ' pasos desde el origen');
  }

  function resumenSituacion(nodo, respuestas) {
    var camino = Estado.caminoElegido();
    var enCamino = camino.has(nodo.id);
    if (nodo.pregunta && respuestas[nodo.pregunta.id] != null) {
      return enCamino ? 'en tu recorrido (ya respondida)' : 'rama que no elegiste';
    }
    if (nodo.pregunta) return 'espera tu respuesta';
    return enCamino ? 'en tu recorrido' : 'visible, fuera de tu recorrido';
  }

  function tooltipDeNodo(nodo) {
    if (Estado.divulgacion === 'edicion' && Arbol.EditMode) {
      return Arbol.EditMode.tooltipDeNodo(nodo, Estado.datos);
    }
    if (!nodo) return null;
    var respuestas = Estado.respuestasEfectivas();
    var partes = [];
    var etiquetaPostura = nodo.postura
      ? Layout.rotuloPostura(nodo.postura)
      : (nodo.pregunta.origin_posture_ids || []).map(function (pid) {
        return Layout.rotuloPostura(Estado.datos.postures[pid]);
      }).join(' & ');

    partes.push('<h4>' + escapar(etiquetaPostura || 'Nodo') + '</h4>');

    if (nodo.pregunta) {
      var coloquial = nodo.pregunta.colloquial_hint
        ? dato('q.' + nodo.pregunta.id + '.coloquial', nodo.pregunta.colloquial_hint)
        : '';
      var formal = dato('q.' + nodo.pregunta.id + '.formal', nodo.pregunta.formal_text);
      if (coloquial) {
        partes.push('<p class="tooltip-coloquial">' + formatear(coloquial) + '</p>');
      }
      partes.push('<p class="tooltip-formal">' + formatear(formal) + '</p>');
      var clave = respuestas[nodo.pregunta.id];
      if (clave) {
        var elegida = (nodo.pregunta.answers || []).filter(function (r) {
          return r.key === clave;
        })[0];
        if (elegida) {
          var et = dato('q.' + nodo.pregunta.id + '.' + clave + '.label', elegida.label);
          var gl = elegida.gloss
            ? dato('q.' + nodo.pregunta.id + '.' + clave + '.gloss', elegida.gloss)
            : '';
          partes.push('<p>Respuesta: <strong>' + formatear(et) + '</strong>'
            + (gl ? ' — ' + formatear(gl) : '') + '</p>');
        }
      }
    }

    // En las tarjetas la banda solo lleva puntos dorados; aquí se leen los
    // nombres, que es lo que hace falta cuando la sostienen varias tradiciones.
    var afiliaciones = nodo.postura ? vinculosTradicionDePostura(nodo.postura) : [];
    if (afiliaciones.length) {
      partes.push('<p class="tooltip-tradiciones">' + escapar(t('sostenidaPor')) + ': '
        + escapar(afiliaciones.join(' · ')) + '</p>');
    }

    var debajo = Arbol.descendientesPorNodo(Estado.grafo).get(nodo.id) || 0;
    if (debajo === 0) {
      partes.push('<p class="tooltip-conteo">' + escapar(t('nodosDebajoCero')) + '</p>');
    } else if (debajo === 1) {
      partes.push('<p class="tooltip-conteo">' + escapar(t('nodosDebajoUno')) + '</p>');
    } else {
      partes.push('<p class="tooltip-conteo">'
        + escapar(t('nodosDebajo', { n: String(debajo) })) + '</p>');
    }

    if (nodo.postura && !nodo.postura.is_unnamed) {
      partes.push('<h4>' + escapar(t('definicion')) + '</h4>');
      partes.push('<div class="tooltip-definicion" data-def="' + escapar(nodo.postura.id) + '"></div>');
    }
    return partes.join('');
  }

  /* Cuántos nodos abre una respuesta y si es la rama más poblada de su
     pregunta, que es lo que el botón señala con un tono algo más claro. */
  function pesoDeRama(preguntaId, clave) {
    var pregunta = preguntaId && Estado.datos.questions[preguntaId];
    if (!pregunta || !clave) return null;
    var pesos = Arbol.pesoDeRespuestas(Estado.grafo);
    var propio = pesos[preguntaId + ':' + clave] || 0;
    if (!propio) return null;
    var hermanas = (pregunta.answers || []).map(function (respuesta) {
      return pesos[preguntaId + ':' + respuesta.key] || 0;
    });
    var mayor = Math.max.apply(null, hermanas);
    var empatan = hermanas.filter(function (peso) { return peso === mayor; }).length;
    return {
      nodos: propio,
      densa: hermanas.length > 1 && empatan === 1 && propio === mayor
    };
  }

  /* Título y aclaración de una respuesta: lo comparten el botón y la etiqueta
     de la flecha para que las dos digan exactamente lo mismo. */
  function bloquesTooltipRespuesta(rotulo, glosa) {
    var bloques = ['<h4>' + escapar(rotulo || '…') + '</h4>'];
    if (glosa) {
      var yaEmpieza = glosa.toLowerCase().indexOf(rotulo.toLowerCase()) === 0;
      bloques.push('<p>' + escapar(yaEmpieza ? glosa : rotulo + ', ' + glosa) + '</p>');
    }
    return bloques;
  }

  /* Sin aclaración no hay tooltip: solo repetiría la etiqueta. Se lee de los
     datos al pasar el mouse para respetar el idioma y las ediciones. */
  function tooltipDeRespuestaArista(preguntaId, clave) {
    var pregunta = Estado.datos.questions[preguntaId];
    var respuesta = pregunta && (pregunta.answers || []).filter(function (r) {
      return r.key === clave;
    })[0];
    if (!respuesta || !respuesta.gloss) return null;
    var base = 'q.' + preguntaId + '.' + clave;
    return bloquesTooltipRespuesta(
      plano(dato(base + '.label', respuesta.label)),
      plano(dato(base + '.gloss', respuesta.gloss)).trim()
    ).join('');
  }

  function tooltipDeControl(control) {
    if (!control) return null;
    if (Estado.divulgacion === 'edicion' && Arbol.EditMode) {
      var ayuda = Arbol.EditMode.tooltipDeControl(control);
      if (ayuda) return ayuda;
    }
    var tipo = control.getAttribute('data-control');
    if (tipo === 'opcion') {
      var rotulo = control.getAttribute('data-rotulo') || '';
      var glosa = (control.getAttribute('data-glosa') || '').trim();
      var bloques = bloquesTooltipRespuesta(rotulo, glosa);
      // Explica el «↓ N» del botón y, si toca, por qué está más claro.
      var peso = pesoDeRama(control.getAttribute('data-pregunta'),
        control.getAttribute('data-clave'));
      if (peso) {
        bloques.push('<p class="tooltip-peso">'
          + escapar(t(peso.nodos === 1 ? 'ramaAbreUno' : 'ramaAbre', { n: peso.nodos })
            + (peso.densa ? ' ' + t('ramaMasPoblada') : '')) + '</p>');
      }
      return bloques.join('');
    }
    if (tipo === 'respuesta-arista') {
      return tooltipDeRespuestaArista(control.getAttribute('data-pregunta'),
        control.getAttribute('data-clave'));
    }
    if (tipo === 'asa-nodo' || tipo === 'chincheta') {
      if (tipo === 'asa-nodo' && !control.classList.contains('anclada')) {
        return '<h4>' + escapar(t('asaNodo')) + '</h4><p>' + escapar(t('asaNodoDesc')) + '</p>';
      }
      return '<h4>' + escapar(t('chincheta')) + '</h4><p>' + escapar(t('chinchetaDesc')) + '</p>';
    }
    if (tipo === 'papelera') {
      return '<h4>' + escapar(t('deshacer')) + '</h4><p>' + escapar(t('deshacerDesc')) + '</p>';
    }
    return null;
  }

  function pintarDefinicionesEn(raiz) {
    if (!raiz || !Definiciones) return;
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-def]'), function (caja) {
      var postura = Estado.datos.postures[caja.getAttribute('data-def')];
      Definiciones.pintarEn(caja, postura, I18n.idioma);
    });
  }

  function fichaDeEdicion(nodo, postura) {
    var bloques = ['<div class="ficha-edicion">'];
    bloques.push('<h3 class="panel-subtitulo">Contribuir (borrador local)</h3>');
    bloques.push('<p class="panel-nota">Los cambios se guardan en este navegador. '
      + 'Exporta el Markdown para proponerlos al equipo de mantenimiento.</p>');
    if (postura) {
    bloques.push('<h3 class="panel-subtitulo">Nombre de la postura</h3>');
    bloques.push('<p class="panel-nota">Una postura puede quedarse como hoja, sin pregunta. '
      + 'La pregunta es opcional y se añade aparte si hace falta seguir ramificando.</p>');
    bloques.push('<input class="campo" data-campo="nombre" placeholder="Nombre de la postura" value="'
      + escapar(postura.is_unnamed ? '' : postura.label) + '">');
    bloques.push('<button type="button" class="mini-boton destacado" data-accion="nombrar" data-postura="'
      + escapar(postura.id) + '">'
      + (postura.is_unnamed ? 'Poner nombre' : 'Guardar nombre') + '</button>');
    bloques.push('<h3 class="panel-subtitulo">Añadir una pregunta (opcional)</h3>');
      bloques.push('<input class="campo" data-campo="formal" placeholder="¿Pregunta formal?">');
      bloques.push('<input class="campo" data-campo="coloquial" placeholder="¿Versión coloquial? (opcional)">');
      bloques.push('<button type="button" class="mini-boton" data-accion="agregar-pregunta" data-postura="'
        + escapar(postura.id) + '">Añadir pregunta</button>');
    }
    if (nodo.pregunta) {
      bloques.push('<h3 class="panel-subtitulo">Nueva respuesta / postura</h3>');
      bloques.push('<input class="campo" data-campo="respuesta" placeholder="Etiqueta (Sí, No, …)">');
      bloques.push('<input class="campo" data-campo="destino" placeholder="Nombre de la postura destino (? si no tiene)">');
      bloques.push('<button type="button" class="mini-boton" data-accion="agregar-respuesta" data-pregunta="'
        + escapar(nodo.pregunta.id) + '">Añadir respuesta</button>');
    }
    if (editsEstado.ops.length) {
      bloques.push('<p class="panel-nota">' + editsEstado.ops.length
        + ' aporte' + (editsEstado.ops.length === 1 ? '' : 's') + ' locales sin integrar.</p>');
      bloques.push('<button type="button" class="mini-boton peligro" data-accion="olvidar-edits">'
        + 'Descartar aportes locales</button>');
    }
    bloques.push('</div>');
    return bloques.join('');
  }

  /* ------------------------------------------------- panel: creencias ---- */

  /* §7.5: ficha completa del sujeto explorado — sus posturas, la naturaleza de
     cada adhesión y las notas históricas que el documento dejó anotadas. */
  /* Pregunta y respuesta salen de la misma entrada, así que siempre casan.
     Cuando se calculaban por separado la tarjeta llegaba a enseñar la pregunta
     que la postura plantea junto a la respuesta de la pregunta anterior. */
  function respuestaQueDefinePostura(pid) {
    var entrada = Creencias.entradaDePostura(Estado.grafo, Estado.datos, pid);
    if (!entrada || !entrada.respuesta) return '';
    return dato('q.' + entrada.pregunta.id + '.' + entrada.clave + '.label',
      entrada.respuesta.label);
  }

  function fichaDeSujetos() {
    var sujetos = sujetosSeleccionados();
    if (!sujetos.length) {
      return '<p class="panel-nota">' + escapar(t('seleccionVacia')) + '</p>';
    }

    return '<h3 class="panel-subtitulo">' + escapar(t('seleccionActiva')) + '</h3>' + sujetos.map(function (sujeto) {
      var bloques = [];
      var nombreSujeto = sujeto.tipo === 'tradicion'
        ? dato('t.' + sujeto.nombre, sujeto.nombre)
        : (sujeto.posturaIds[0]
          ? Layout.rotuloPostura(Estado.datos.postures[sujeto.posturaIds[0]])
          : sujeto.nombre);
      bloques.push('<div class="ficha-sujeto">');
      bloques.push('<div class="ficha-opcion-cabecera">'
        + '<div class="tradicion-nombre' + (sujeto.tentativa ? ' tentativa' : '') + '">'
        + escapar(nombreSujeto) + '</div>'
        + (sujeto.tipo === 'tradicion'
          ? '<button type="button" class="enlace-explorar" data-filtrar-posturas="'
            + escapar(sujeto.nombre) + '">' + escapar(t('filtrarPosturas')) + '</button>'
          : '')
        + '</div>');
      if (sujeto.alias.length) {
        bloques.push('<p class="panel-nota">'
          + escapar(t('tambienAparece', { lista: sujeto.alias.join(' · ') })) + '</p>');
      }
      if (sujeto.tipo === 'postura') {
        var afiliacion = vinculosTradicionDePostura(
          Estado.datos.postures[sujeto.posturaIds[0]] || {});
        bloques.push('<p class="panel-nota">' + escapar(afiliacion.length
          ? t('posturaDeTradicion', { lista: afiliacion.join(' · ') })
          : t('posturaSinTradicion')) + '</p>');
      }

      var notas = [];
      bloques.push('<ul class="ficha-opciones">' + sujeto.posturaIds.map(function (pid) {
        var postura = Estado.datos.postures[pid];
        var adhesion = (postura.traditions || []).filter(function (tr) {
          return tr.name === sujeto.nombre;
        })[0];
        (postura.notes || []).forEach(function (nota) { notas.push(nota); });
        var resolucion = Busqueda.resolver(Estado.grafo, Estado.datos, sujeto);
        var pregunta = textoPreguntaDePostura(pid);
        var glosa = [];
        if (pregunta) glosa.push(pregunta);
        if (adhesion && adhesion.is_tentative) glosa.push(t('adhesionTentativa'));
        glosa.push(t('respuestasHeredadas', { n: Object.keys(resolucion.respuestas).length }));
        return '<li class="elegida" data-nodo="' + escapar(Estado.grafo.idDePostura(pid)) + '">'
          + '<div class="ficha-opcion-cabecera"><b>' + escapar(Layout.rotuloPostura(postura)) + '</b>'
          + (sujeto.tipo === 'postura'
            ? '<button type="button" class="enlace-explorar" data-explorar-postura="'
              + escapar(pid) + '">' + escapar(t('explorarPostura')) + '</button>'
            : '')
          + '</div>'
          + '<span class="glosa">' + formatear(glosa.join(' · ')) + '</span></li>';
      }).join('') + '</ul>');

      if (notas.length) {
        bloques.push('<h3 class="panel-subtitulo">' + escapar(t('notasHistoricas')) + '</h3>');
        bloques.push('<p class="panel-nota">' + escapar(notas.join(' · ')) + '</p>');
      }
      bloques.push('</div>');
      return bloques.join('');
    }).join('');
  }

  function recortarFrase(texto, maximo) {
    texto = String(texto || '').replace(/\s+/g, ' ').trim();
    if (!texto || texto.length <= maximo) return texto;
    var corte = texto.lastIndexOf(' ', maximo);
    if (corte < maximo * 0.55) corte = maximo;
    return texto.slice(0, corte).replace(/[,;:\s¿¡]+$/, '') + '…';
  }

  /* La que lleva a la postura, no la que la postura plantea. */
  function preguntaQueDefinePostura(pid) {
    var entrada = Creencias.entradaDePostura(Estado.grafo, Estado.datos, pid);
    return entrada ? entrada.pregunta : null;
  }

  function textoPreguntaDePostura(pid) {
    var pregunta = preguntaQueDefinePostura(pid);
    if (!pregunta) return '';
    if (pregunta.colloquial_hint) {
      return dato('q.' + pregunta.id + '.coloquial', pregunta.colloquial_hint);
    }
    return recortarFrase(dato('q.' + pregunta.id + '.formal', pregunta.formal_text), 88);
  }

  function vinculosTradicionDePostura(postura) {
    return (postura.traditions || []).filter(function (tradicion) {
      return tradicion.name && !tradicion.is_note;
    }).map(function (tradicion) {
      var nombre = dato('t.' + tradicion.name, tradicion.name);
      return tradicion.is_tentative ? nombre + ' (?)' : nombre;
    });
  }

  function pintarListaCreencias() {
    dom.fichaCreencias.innerHTML = fichaDeSujetos();
    if (dom.btnExplorarTodas) {
      var hayPosturas = Estado.posturasSueltas.length > 0;
      dom.btnExplorarTodas.hidden = !hayPosturas;
      dom.btnExplorarTodas.disabled = !hayPosturas
        || Estado.divulgacion === 'cuestionario';
    }
    var consulta = dom.buscador.value;
    var tradiciones = Busqueda.filtrar(listaTradiciones, consulta);
    Estado.filtroPosturas = Creencias.filtroVigente(Estado.filtroPosturas,
      Estado.panelAbierto, Estado.tradiciones);
    var filtro = sujetosDeTradiciones([Estado.filtroPosturas])[0] || null;
    // Con filtro se enseñan también las posturas sin nombre de la tradición.
    var posturas = filtro
      ? Busqueda.filtrar(Creencias.posturasDeTradicion(listaPosturasSueltas, filtro), consulta)
      : Busqueda.visiblesEnPanel(
        Busqueda.filtrar(listaPosturasSueltas, consulta), consulta, Estado.posturasSueltas);
    dom.avisoFiltroPosturas.hidden = !filtro;
    dom.textoFiltroPosturas.textContent = filtro
      ? t('posturasDe', { nombre: dato('t.' + filtro.nombre, filtro.nombre) }) : '';
    var religionesInertes = !Creencias.religionesDisponibles(Estado.divulgacion);
    if (dom.notaReligionesInertes) {
      dom.notaReligionesInertes.hidden = !religionesInertes;
      dom.notaReligionesInertes.textContent = religionesInertes
        ? t('religionesInertes') : '';
    }

    var claseLista = 'lista-tarjetas' + (Estado.compactoCreencias ? ' compacto' : '');
    dom.listaTradiciones.className = claseLista + (religionesInertes ? ' inerte' : '');
    dom.listaPosturasSueltas.className = claseLista;

    dom.listaTradiciones.innerHTML = tradiciones.length
      ? tradiciones.map(function (tradicion) {
        var activa = Estado.tradiciones.indexOf(tradicion.nombre) !== -1;
        var meta = [];
        if (tradicion.alias.length) {
          meta.push(t('tambien', { lista: tradicion.alias.join(' · ') }));
        }
        var cuantas = tradicion.posturaIds.length;
        meta.push(t(cuantas === 1 ? 'posturasSostenidas' : 'posturasSostenidasPlural', { n: cuantas }));
        return '<label class="tradicion' + (activa ? ' activa' : '')
          + (religionesInertes ? ' inerte' : '') + '">'
          + '<input type="checkbox" data-tradicion="' + escapar(tradicion.nombre) + '"'
          + (activa ? ' checked' : '') + (religionesInertes ? ' disabled' : '') + '>'
          + '<span><span class="tradicion-nombre' + (tradicion.tentativa ? ' tentativa' : '') + '">'
          + escapar(dato('t.' + tradicion.nombre, tradicion.nombre)) + '</span>'
          + '<span class="tradicion-meta">' + escapar(meta.join(' · ')) + '</span></span>'
          + '</label>';
      }).join('')
      : '<p class="panel-nota">' + escapar(t('ningunaTradicion')) + '</p>';

    dom.notaSinAfiliacion.textContent = t('notaSinAfiliacion');

    dom.listaPosturasSueltas.innerHTML = posturas.length
      ? posturas.map(function (postura) {
        var pid = postura.posturaIds[0];
        var activa = Estado.posturasSueltas.indexOf(pid) !== -1;
        var meta = [];
        /* Una postura sin nombre solo se distingue por la pregunta que lleva a
           ella, así que ese par se enseña también en compacto: si no, serían
           decenas de tarjetas idénticas. */
        if (!Estado.compactoCreencias || postura.sinNombre) {
          var pregunta = textoPreguntaDePostura(pid);
          if (pregunta) meta.push(pregunta);
          var respuesta = respuestaQueDefinePostura(pid);
          if (respuesta) meta.push(respuesta);
        }
        if (!Estado.compactoCreencias) {
          var vinculos = vinculosTradicionDePostura(Estado.datos.postures[pid] || {});
          if (vinculos.length) meta.push(vinculos.join(' · '));
          if (postura.sugerida) meta.push('término sugerido');
        }
        return '<label class="tradicion' + (activa ? ' activa' : '')
          + (postura.sinNombre ? ' sin-nombre' : '') + '">'
          + '<input type="checkbox" data-postura="' + escapar(pid) + '"'
          + (activa ? ' checked' : '') + '>'
          + '<span><span class="tradicion-nombre">'
          + escapar(Layout.rotuloPostura(Estado.datos.postures[pid])) + '</span>'
          + (meta.length ? '<span class="tradicion-meta">' + escapar(meta.join(' · ')) + '</span>' : '')
          + '</span></label>';
      }).join('')
      : '<p class="panel-nota">' + escapar(t('ningunaPosturaSuelta')) + '</p>';
  }

  /* -------------------------------------------- panel: razonar y comparar */

  /* Lo que el nodo seleccionado aportaría a Creencias con un clic sencillo,
     sin marcarlo ahí. */
  function sujetosDeNodoSeleccionado() {
    var nodo = Estado.seleccionado ? Estado.grafo.nodos.get(Estado.seleccionado) : null;
    var aporte = nodo ? aporteCreenciasCercano(nodo) : null;
    if (!aporte) return [];
    return sujetosDeTradiciones(aporte.tradiciones).concat(sujetosDePosturas(aporte.posturasSueltas));
  }

  function pintarComparacion() {
    var sujetos = sujetosSeleccionados();
    /* Respaldo: sin nada marcado en Creencias, Comparar usa el nodo
       seleccionado.

       Historia (por qué está así; leer antes de quitarlo o cambiarlo):
       1. Comparar se arma con lo marcado en Creencias. Antes, tanto el clic
          sencillo como el doble clic marcaban en Creencias la postura del
          nodo, así que Comparar siempre tenía qué comparar.
       2. En el PR #18 (análisis profundo) el doble clic dejó de marcar
          Creencias (caso 13b.8 de specs/pruebas-creencias-opcionales.md),
          porque marcarla iluminaba sus caminos y cambiaba la pregunta del
          Cuestionario.
       3. Efecto secundario: tras un doble clic, Comparar salía vacío (solo
          «Tu recorrido») hasta hacer un clic sencillo en otro nodo y
          regresar. Se reportó en producción el 2026-12-21 con «Arrianismo de
          los JW (Testigos de Jehová)».
       4. Corrección: en vez de volver a marcar Creencias en el doble clic,
          Comparar toma aquí lo que el nodo aportaría con un clic sencillo, sin
          escribirlo en Creencias (caso 13b.10).
       Si se quita este respaldo, vuelve la tabla vacía. Si se resuelve
       volviendo a marcar Creencias en el doble clic, vuelve el problema del
       punto 2. */
    if (!sujetos.length) sujetos = sujetosDeNodoSeleccionado();
    var resoluciones;

    if (sujetos.length) {
      resoluciones = sujetos.map(function (sujeto) {
        return Busqueda.resolver(Estado.grafo, Estado.datos, sujeto);
      });
    } else {
      var usuario = sujetoUsuario();
      sujetos = [usuario];
      resoluciones = [Busqueda.resolver(Estado.grafo, Estado.datos, usuario)];
    }

    resolucionesActuales = resoluciones;
    sujetosActuales = sujetos;
    entradasComparacion = Busqueda.construirLista(
      Estado.grafo, Estado.datos, resoluciones, Estado.profundidad || 0
    );

    var planas = Busqueda.preguntasUnicas(entradasComparacion);
    var conRespuesta = planas.filter(function (entrada) {
      return entrada.acuerdo !== 'ninguno';
    });
    var divergentes = planas.filter(function (entrada) {
      return entrada.acuerdo === 'divergencia';
    });

    var html = [];
    html.push('<div class="resumen-comparacion">'
      + '<span><b>' + sujetos.length + '</b> sujeto' + (sujetos.length === 1 ? '' : 's') + '</span>'
      + '<span><b>' + conRespuesta.length + '</b> pregunta'
      + (conRespuesta.length === 1 ? '' : 's') + ' con respuesta</span>'
      + '<span><b>' + divergentes.length + '</b> desacuerdo'
      + (divergentes.length === 1 ? '' : 's') + '</span>'
      + '</div>');

    if (sujetos.length > 1) {
      html.push(tablaComparativa(planas, sujetos));
    }

    html.push('<h3 class="panel-subtitulo">Recorrido en forma de lista</h3>');
    var lista = listaAnidada(entradasComparacion);
    html.push(lista || '<p class="panel-nota">Todavía no hay recorrido: responde alguna '
      + 'pregunta del árbol o selecciona una tradición en la pestaña «Creencias».</p>');

    dom.salidaComparar.innerHTML = html.join('');
  }

  function marcaRespuesta(entrada, respuesta, mostrarSujeto) {
    if (respuesta.ausente || !respuesta.clave) {
      return '<span class="respuesta-marca ausente">'
        + (mostrarSujeto ? '<span class="sujeto">' + escapar(respuesta.sujeto.nombre) + '</span>' : '')
        + '—</span>';
    }
    var clase = 'respuesta-marca';
    if (entrada.acuerdo === 'consenso') clase += ' consenso';
    if (entrada.acuerdo === 'divergencia') clase += ' divergencia';
    var titulo = respuesta.glosa || '';
    if (respuesta.ambigua) {
      clase += ' ambigua';
      titulo = 'Ambas ramas desembocan en la misma postura (punto de convergencia), '
        + 'así que el árbol no distingue entre ellas.' + (titulo ? ' — ' + titulo : '');
    }
    // El `title` es un atributo: ahí las marcas no se pintan, se quitan.
    return '<span class="' + clase + '" title="' + escapar(plano(titulo)) + '">'
      + (mostrarSujeto ? '<span class="sujeto">' + escapar(respuesta.sujeto.nombre) + '</span>' : '')
      + formatear(respuesta.etiqueta) + '</span>';
  }

  function listaAnidada(entradas) {
    var visibles = entradas.filter(function (entrada) {
      return !Estado.soloDesacuerdos || contieneDesacuerdo(entrada);
    });
    if (!visibles.length) return '';
    return '<ul class="lista-razonamiento">' + visibles.map(function (entrada) {
      var plegado = plegados[entrada.nodoId];
      var cuerpo = [];
      cuerpo.push('<div class="paso-cabecera">');
      cuerpo.push('<button type="button" class="paso-plegar" data-plegar="'
        + escapar(entrada.nodoId) + '">' + (plegado ? '▸' : '▾') + '</button>');
      cuerpo.push('<span class="paso-postura">' + escapar(entrada.posturaEtiqueta || '—') + '</span>');
      if (entrada.preguntaId) {
        cuerpo.push('<span class="paso-id">' + escapar(entrada.preguntaId) + '</span>');
      }
      if (entrada.repetido) cuerpo.push('<span class="paso-id">· convergencia ya listada</span>');
      cuerpo.push('</div>');

      if (entrada.coloquial) {
        cuerpo.push('<p class="paso-coloquial">' + formatear(entrada.coloquial) + '</p>');
      }
      if (entrada.formal) {
        cuerpo.push('<p class="paso-formal">' + formatear(entrada.formal) + '</p>');
        cuerpo.push('<div class="paso-respuestas">' + entrada.respuestas.map(function (respuesta) {
          return marcaRespuesta(entrada, respuesta, entrada.respuestas.length > 1);
        }).join('') + '</div>');
      }

      var hijos = listaAnidada(entrada.hijos);
      if (hijos) cuerpo.push(hijos);

      return '<li class="paso' + (plegado ? ' plegado' : '') + '" data-nodo="'
        + escapar(entrada.nodoId) + '">' + cuerpo.join('') + '</li>';
    }).join('') + '</ul>';
  }

  function contieneDesacuerdo(entrada) {
    if (entrada.acuerdo === 'divergencia') return true;
    return entrada.hijos.some(contieneDesacuerdo);
  }

  function tablaComparativa(planas, sujetos) {
    var filas = planas.filter(function (entrada) {
      if (Estado.soloDesacuerdos) return entrada.acuerdo === 'divergencia';
      return entrada.acuerdo !== 'ninguno';
    });
    if (!filas.length) {
      return '<p class="panel-nota">No hay preguntas que comparar con este filtro.</p>';
    }
    return '<h3 class="panel-subtitulo">Comparación por pregunta</h3>'
      + '<table class="tabla-comparativa"><thead><tr><th>Pregunta</th>'
      + sujetos.map(function (sujeto) { return '<th>' + escapar(sujeto.nombre) + '</th>'; }).join('')
      + '</tr></thead><tbody>'
      + filas.map(function (entrada) {
        return '<tr class="' + escapar(entrada.acuerdo) + '">'
          + '<td class="pregunta">' + formatear(entrada.coloquial || entrada.formal)
          + '<small>' + escapar(entrada.posturaEtiqueta) + ' · ' + escapar(entrada.preguntaId)
          + '</small></td>'
          + entrada.respuestas.map(function (respuesta) {
            return '<td>' + marcaRespuesta(entrada, respuesta, false) + '</td>';
          }).join('')
          + '</tr>';
      }).join('')
      + '</tbody></table>';
  }

  function actualizarPanel() {
    var nodo = Estado.seleccionado ? Estado.grafo.nodos.get(Estado.seleccionado) : null;
    dom.fichaDetalle.innerHTML = fichaDeNodo(nodo);
    if (Arbol.Markdown && Arbol.Markdown.pintarCola) {
      Arbol.Markdown.pintarCola(dom.fichaDetalle);
    }
    pintarListaCreencias();
    pintarComparacion();
    pintarAnalisisProfundo();
  }

  /* ------------------------------------------------ análisis profundo --- */

  /* En el árbol se analiza el nodo seleccionado; en el modo Cuestionario, la
     pregunta cuya tarjeta «Análisis de la pregunta» se abrió (o la actual). */
  function sujetoAnalisis() {
    if (!Arbol.Analisis) return null;
    if (Estado.divulgacion === 'cuestionario') {
      var pregunta = Estado.preguntaCuestionario && Estado.datos.questions[Estado.preguntaCuestionario];
      return Arbol.Analisis.sujetoDePregunta(pregunta || null);
    }
    var nodo = Estado.seleccionado ? Estado.grafo.nodos.get(Estado.seleccionado) : null;
    return Arbol.Analisis.sujetoDeNodo(nodo);
  }

  function pintarAnalisisProfundo() {
    if (!Arbol.Analisis || !dom.cuerpoAnalisis) return;
    Arbol.Analisis.pintar(dom.cuerpoAnalisis, sujetoAnalisis(), {
      estado: Estado,
      enCuestionario: Estado.divulgacion === 'cuestionario',
      alAccion: accionAnalisis
    });
  }

  function accionAnalisis(accion) {
    if (accion === 'contraer') {
      if (Estado.divulgacion === 'cuestionario') {
        cerrarPanel();
        return;
      }
      // «◀ Árbol»: el panel se guarda en la pestaña «Análisis» del borde; su
      // contenido se conserva para volver a la misma forma y lectura.
      Estado.analisisContraido = true;
      Estado.panelAbierto = false;
      Estado.emitir('panel');
      return;
    }
    if (accion === 'ampliar') {
      Estado.analisisAmpliado = !Estado.analisisAmpliado;
      Estado.emitir('panel');
    }
  }

  /* Modo Cuestionario: la tarjeta «Análisis de la pregunta» abre el panel. */
  function abrirAnalisisDePregunta(preguntaId) {
    Estado.preguntaCuestionario = preguntaId;
    abrirPestana('analisis');
  }

  /* Al avanzar de pregunta con el panel abierto, el análisis la sigue. */
  function alMostrarPreguntaCuestionario(preguntaId) {
    if (Estado.preguntaCuestionario === preguntaId) return;
    Estado.preguntaCuestionario = preguntaId;
    if (Estado.panelAbierto && Estado.pestana === 'analisis') pintarAnalisisProfundo();
  }

  /* ----------------------------------------------------------- acciones -- */

  function pedirPoda(preguntaId) {
    var pregunta = Estado.datos.questions[preguntaId];
    if (!pregunta) return;
    var alcance = Estado.alcanceDePoda(preguntaId);
    var descendientes = alcance.descendientes.length;
    var detalle = descendientes
      ? ' Con ella se borran <b>' + descendientes + ' respuesta'
        + (descendientes === 1 ? '' : 's') + '</b> más del subárbol que colgaba de ahí.'
      : ' No hay respuestas más abajo que dependan de ella.';

    confirmar({
      titulo: 'Deshacer esta respuesta',
      texto: '«' + formatear(pregunta.colloquial_hint || pregunta.formal_text) + '»'
        + ' volverá a quedar sin responder.' + detalle
        + ' La rama no reaparecerá al volver a responder.',
      aceptar: 'Podar la rama'
    }).then(function (aceptado) {
      if (!aceptado) return;
      Estado.borrarRespuesta(preguntaId);
      avisar(descendientes
        ? 'Rama podada: ' + (descendientes + 1) + ' respuestas olvidadas.'
        : 'Respuesta deshecha.');
    });
  }

  function sujetoDePostura(pid) {
    var postura = Estado.datos.postures[pid];
    if (!postura) return null;
    return {
      tipo: 'postura',
      id: 'postura:' + pid,
      nombre: postura.label,
      alias: [],
      posturaIds: [pid],
      tentativa: false,
      sugerida: !!postura.is_suggested,
      sinNombre: !!postura.is_unnamed,
      busqueda: ''
    };
  }

  function resolverRutaPostura(pid) {
    var sujeto = sujetoDePostura(pid);
    if (!sujeto) return null;
    var nodoId = Estado.grafo.idDePostura(pid);
    if (!nodoId) return null;
    return {
      pid: pid,
      nodoId: nodoId,
      resolucion: Busqueda.resolver(Estado.grafo, Estado.datos, sujeto)
    };
  }

  function persistirRutaExplorada(resolucion, reemplazar, omitir) {
    if (reemplazar) Estado.rutasExploradas = {};
    Object.keys(resolucion.respuestas).forEach(function (qid) {
      if (omitir && omitir[qid]) return;
      Estado.rutasExploradas[qid] = resolucion.respuestas[qid];
    });
  }

  /* «Explorar» sí deja huella, al contrario que el panel: en los recorridos
     que se dibujan por expansión hay que fijar los nodos, porque ahí las
     respuestas no bastan para hacer visible la rama. */
  function expandirNodosExplorados(resolucion) {
    if (Estado.divulgacion === 'cuestionario' || Estado.divulgacion === 'completo') return;
    resolucion.nodos.forEach(function (id) { Estado.expandidos.add(id); });
    Estado.sincronizarExpandidosGuardados();
  }

  function expandirCaminoPostura(pid) {
    var ruta = resolverRutaPostura(pid);
    if (!ruta) return null;
    return ruta.nodoId;
  }

  function expandirTodasPosturasSeleccionadas() {
    var ids = [];
    Estado.posturasSueltas.forEach(function (pid) {
      var nodoId = expandirCaminoPostura(pid);
      if (nodoId) ids.push(nodoId);
    });
    return ids;
  }

  /* Dentro del Cuestionario, «Explorar» fija el camino como parte de
     contestar (rutasExploradas, se guarda). Fuera de él solo abre el árbol
     (rutasSoloArbol): el Cuestionario, el reporte y Creencias no lo ven, no
     se guarda al recargar y se quita con otro «Explorar» o con el aviso
     «Explorando: … ✕». Ver la historia en Estado.respuestasDelArbol (js/state.js)
     y D-7 en specs/pruebas-creencias-opcionales.md. */
  function fijarCaminoExplorado(respuestas, omitir, nombre) {
    if (Estado.divulgacion === 'cuestionario') {
      persistirRutaExplorada({ respuestas: respuestas }, true, omitir);
      return;
    }
    Estado.rutasSoloArbol = {};
    Object.keys(respuestas).forEach(function (qid) {
      Estado.rutasSoloArbol[qid] = respuestas[qid];
    });
    Estado.exploradoSoloArbol = nombre || null;
  }

  function cerrarCaminoExplorado() {
    Estado.rutasSoloArbol = {};
    Estado.exploradoSoloArbol = null;
    Estado.emitir('respuesta');
  }

  function explorarPostura(pid) {
    var ruta = resolverRutaPostura(pid);
    if (!ruta || !ruta.nodoId) return;
    var omitir = null;
    /* En cuestionario «Explorar» abre el camino hasta la postura pero deja
       pendiente su pregunta definitoria para que el usuario la conteste. */
    if (Estado.divulgacion === 'cuestionario') {
      var entrada = Creencias.entradaDePostura(Estado.grafo, Estado.datos, pid);
      if (entrada && entrada.pregunta) {
        omitir = {};
        omitir[entrada.pregunta.id] = true;
      }
    }
    var postura = Estado.datos.postures[pid];
    fijarCaminoExplorado(ruta.resolucion.respuestas, omitir, postura && postura.label);
    if (Estado.divulgacion === 'cuestionario') {
      Estado.posturasExploradasCuestionario = [pid];
    } else {
      Estado.posturasExploradasCuestionario = [];
    }
    expandirNodosExplorados(ruta.resolucion);
    limpiarSeleccionCreencias();
    Estado.marcarPorExplorar(ruta.nodoId);
    Estado.panelAbierto = false;
    Estado.vista = 'grafo';
    Estado.emitir('panel');
    global.setTimeout(function () {
      Vista.encuadrarNodoYDescendientes(ruta.nodoId, true);
    }, 120);
  }

  function explorarTodasPosturas() {
    var sujetos = sujetosPosturasSeleccionados();
    if (!sujetos.length) return;
    var resoluciones = sujetos.map(function (sujeto) {
      return Busqueda.resolver(Estado.grafo, Estado.datos, sujeto);
    });
    var combinado = Busqueda.combinar(resoluciones);
    var ids = sujetos.map(function (sujeto) {
      return Estado.grafo.idDePostura(sujeto.posturaIds[0]);
    }).filter(Boolean);
    if (!ids.length) return;
    fijarCaminoExplorado(combinado.respuestas, null,
      sujetos.map(function (sujeto) { return sujeto.nombre; }).join(', '));
    expandirNodosExplorados(combinado);
    Estado.posturasExploradasCuestionario = [];
    limpiarSeleccionCreencias();
    Estado.marcarPorExplorar(ids[0]);
    Estado.panelAbierto = false;
    Estado.vista = 'grafo';
    Estado.emitir('panel');
    global.setTimeout(function () {
      Vista.encuadrar(ids, true);
    }, 120);
  }

  function trasCambiarSujetos() {
    if (creenciasAfectanArbol()) {
      if (Estado.posturasSueltas.length) Estado.modo = 'explorador';
      else Estado.modo = 'libre';
    } else {
      Estado.modo = Estado.tradiciones.length || Estado.posturasSueltas.length
        ? 'explorador' : 'libre';
    }
    Estado.emitir('creencias');
    global.setTimeout(encuadrarCaminoActual, 330);
  }

  function alternarTradicion(nombre) {
    if (!Creencias.religionesDisponibles(Estado.divulgacion)) return;
    var indice = Estado.tradiciones.indexOf(nombre);
    if (indice === -1) Estado.tradiciones.push(nombre);
    else Estado.tradiciones.splice(indice, 1);
    trasCambiarSujetos();
  }

  function alternarPosturaSuelta(pid) {
    var indice = Estado.posturasSueltas.indexOf(pid);
    if (indice === -1) Estado.posturasSueltas.push(pid);
    else Estado.posturasSueltas.splice(indice, 1);
    trasCambiarSujetos();
  }

  /* «Filtrar posturas» de una tradición marcada. Se vacía el buscador porque
     suele tener escrito el nombre de la tradición, y eso dejaría la lista
     filtrada sin resultados. */
  function filtrarPosturasDeTradicion(nombre) {
    var tradicion = sujetosDeTradiciones([nombre])[0];
    if (!tradicion) return;
    Estado.filtroPosturas = nombre;
    dom.buscador.value = '';
    var antes = Estado.posturasSueltas.length;
    Estado.posturasSueltas = Creencias.marcadasTrasFiltrar(tradicion, Estado.posturasSueltas);
    if (Estado.posturasSueltas.length !== antes) trasCambiarSujetos();
    // Se pinta ya, sin esperar al refresco, para poder desplazar el panel.
    pintarListaCreencias();
    var unica = tradicion.posturaIds.length === 1
      ? dom.fichaCreencias.querySelector(
        '[data-explorar-postura="' + tradicion.posturaIds[0] + '"]') : null;
    if (unica) unica.scrollIntoView({ block: 'nearest' });
    else dom.avisoFiltroPosturas.scrollIntoView({ block: 'start' });
  }

  function tradicionesDePostura(postura) {
    var nombres = [];
    var indice = Estado.datos && Estado.datos.traditions_index;
    (postura.traditions || []).forEach(function (tradicion) {
      if (!tradicion.name || !indice || !indice[tradicion.name]) return;
      if (nombres.indexOf(tradicion.name) === -1) nombres.push(tradicion.name);
    });
    return nombres;
  }

  function aporteCreenciasDeNodo(nodo) {
    var postura = nodo && nodo.postura;
    if (!postura) return null;
    var nombres = tradicionesDePostura(postura);
    if (nombres.length) return { tradiciones: nombres, posturasSueltas: [] };
    if (!postura.is_unnamed && !postura.is_root) {
      return { tradiciones: [], posturasSueltas: [postura.id] };
    }
    return null;
  }

  function aporteCreenciasCercano(nodo) {
    var visto = new Set();
    var actual = nodo;
    var camino = Estado.caminoElegido();
    while (actual && !visto.has(actual.id)) {
      visto.add(actual.id);
      var aporte = aporteCreenciasDeNodo(actual);
      if (aporte) return aporte;
      var siguiente = null;
      var i;
      for (i = 0; i < (actual.entradas || []).length; i++) {
        var padreId = actual.entradas[i].desde;
        if (camino.has(padreId)) {
          siguiente = Estado.grafo.nodos.get(padreId);
          break;
        }
      }
      if (!siguiente && actual.entradas && actual.entradas.length) {
        siguiente = Estado.grafo.nodos.get(actual.entradas[0].desde);
      }
      actual = siguiente;
    }
    return null;
  }

  function aplicarAporteCreencias(aporte) {
    if (!aporte) {
      Estado.tradiciones = [];
      Estado.posturasSueltas = [];
      return;
    }
    Estado.tradiciones = aporte.tradiciones.slice();
    Estado.posturasSueltas = aporte.posturasSueltas.slice();
    if (Estado.panelAbierto
      && (Estado.tradiciones.length || Estado.posturasSueltas.length)
      && Estado.posturasSueltas.length) {
      Estado.modo = 'explorador';
    }
  }

  /* Selección de Creencias que puso un nodo al seleccionarlo (no el usuario a
     mano en el panel). Al deseleccionar el nodo se quita, pero solo si sigue
     igual: si el usuario la cambió en el panel, ya es suya y se conserva. */
  var creenciasDeNodo = null;
  function firmaCreencias() {
    return (Estado.tradiciones || []).slice().sort().join('|') + '#'
      + (Estado.posturasSueltas || []).slice().sort().join('|');
  }
  function preseleccionarPosturaEnCreencias(nodo) {
    if (!nodo) return;
    var antes = firmaCreencias();
    aplicarAporteCreencias(aporteCreenciasCercano(nodo));
    var despues = firmaCreencias();
    if (despues !== antes) creenciasDeNodo = despues;
  }
  /* Se compara por las posturas: las tradiciones las puede vaciar el propio
     recorrido (el Cuestionario no las usa) sin que el usuario las toque. */
  function posturasDeFirma(firma) {
    return firma === null ? null : firma.slice(firma.indexOf('#') + 1);
  }
  function soltarCreenciasDeNodo() {
    var mias = posturasDeFirma(creenciasDeNodo);
    if (mias !== null && mias === posturasDeFirma(firmaCreencias())) limpiarSeleccionCreencias();
    creenciasDeNodo = null;
  }

  function hojasDelRecorrido() {
    var camino = Estado.caminoElegido();
    if (!camino || !camino.size) return [];
    var hojas = [];
    camino.forEach(function (id) {
      var nodo = Estado.grafo.nodos.get(id);
      if (!nodo) return;
      var tieneHijoEnCamino = nodo.salidas.some(function (arista) {
        return camino.has(arista.hasta);
      });
      if (!tieneHijoEnCamino) hojas.push(nodo);
    });
    return hojas;
  }

  function sincronizarHojasRecorrido() {
    if (Estado.divulgacion !== 'indagatorio' && Estado.divulgacion !== 'limpio'
      && Estado.divulgacion !== 'cuestionario') return;
    var hojas = hojasDelRecorrido();
    if (!hojas.length) return;
    var tradiciones = [];
    var posturasSueltas = [];
    hojas.forEach(function (hoja) {
      var aporte = aporteCreenciasCercano(hoja);
      if (!aporte) return;
      aporte.tradiciones.forEach(function (nombre) {
        if (tradiciones.indexOf(nombre) === -1) tradiciones.push(nombre);
      });
      aporte.posturasSueltas.forEach(function (pid) {
        if (posturasSueltas.indexOf(pid) === -1) posturasSueltas.push(pid);
      });
    });
    aplicarAporteCreencias({ tradiciones: tradiciones, posturasSueltas: posturasSueltas });
  }

  function sincronizarCreenciasAlAbrir() {
    if (Estado.divulgacion === 'cuestionario'
      && Estado.posturasExploradasCuestionario
      && Estado.posturasExploradasCuestionario.length) {
      aplicarAporteCreencias({
        tradiciones: [],
        posturasSueltas: Estado.posturasExploradasCuestionario.slice()
      });
      return;
    }
    sincronizarHojasRecorrido();
  }

  /* Pulsar la etiqueta de una postura la elige a ella, no a su tradición:
     quien nombra «Diotelitismo» quiere esa postura y no las demás que sostiene
     la Ortodoxia calcedonense. La tradición se elige desde su propia lista. */
  function pulsarPosturaFicha(pid) {
    var postura = Estado.datos.postures[pid];
    if (!postura || postura.is_unnamed || postura.is_root) return;
    var indice = Estado.posturasSueltas.indexOf(pid);
    if (indice === -1) Estado.posturasSueltas.push(pid);
    else Estado.posturasSueltas.splice(indice, 1);
    Estado.modo = Estado.tradiciones.length || Estado.posturasSueltas.length
      ? 'explorador' : 'libre';
    var nodoId = Estado.grafo.idDePostura(pid);
    Estado.seleccionado = nodoId;
    abrirPestana('creencias');
    if (nodoId) Vista.encuadrarNodoYDescendientes(nodoId);
  }

  function abrirPestana(nombre) {
    var abriendo = !Estado.panelAbierto;
    Estado.pestana = nombre;
    Estado.panelAbierto = true;
    Estado.analisisContraido = false;
    // `vista` sigue siendo lo que viaja en el enlace; la pestaña la gobierna.
    Estado.vista = nombre === 'comparar' ? 'lista' : 'grafo';
    if (nombre === 'creencias'
      && (Estado.tradiciones.length || Estado.posturasSueltas.length)) {
      if (Estado.posturasSueltas.length) Estado.modo = 'explorador';
    }
    Estado.emitir('panel');
    if (abriendo && nombre === 'creencias') enfocarBuscadorCreencias();
  }

  function enfocarBuscadorCreencias(seleccionar) {
    var campo = dom.buscador;
    if (!campo) return;
    global.requestAnimationFrame(function () {
      try { campo.focus({ preventScroll: true }); }
      catch (error) { campo.focus(); }
      if (seleccionar) campo.select();
    });
  }

  /* Ctrl+F no alterna como `C`: siempre deja abiertas las creencias con el
     buscador enfocado, que es lo que se espera de «buscar». */
  function buscarEnCreencias() {
    if (!Estado.panelAbierto) sincronizarCreenciasAlAbrir();
    if (!Estado.panelAbierto || Estado.pestana !== 'creencias') abrirPestana('creencias');
    enfocarBuscadorCreencias(true);
  }

  /* Sin instantáneas que deshacer: el panel nunca escribió en la expansión
     guardada, así que basta con dejar de calcular su apertura. */
  function cerrarPanel() {
    limpiarSeleccionCreencias();
    Estado.panelAbierto = false;
    Estado.vista = 'grafo';
    Estado.emitir('panel');
  }

  function aplicarTema() {
    document.documentElement.setAttribute('data-tema', Estado.tema);
  }

  function actualizarRotuloIdioma() {
    if (dom.rotuloIdioma) {
      dom.rotuloIdioma.textContent = I18n.idioma === 'en' ? 'ES' : 'EN';
    }
  }

  function sincronizarAltoBarra() {
    var barra = document.getElementById('barra');
    if (barra) {
      document.documentElement.style.setProperty('--barra-alto', barra.offsetHeight + 'px');
    }
  }

  /* Cierto entre que el navegador rechaza la reproducción automática con
     sonido y el primer gesto del usuario: la música está pedida pero suena
     en silencio, así que el botón y el enlace no deben darla por apagada. */
  var esperandoGesto = false;

  /* En fase de captura y sobre varios tipos de evento: el lienzo detiene
     algunos pointerdown, y Safari no concede activación con `pointerdown`. */
  var GESTOS = ['pointerdown', 'mousedown', 'touchend', 'keydown', 'click'];

  function actualizarBotonMusica() {
    if (!dom.btnMusica || !dom.audio) return;
    dom.btnMusica.hidden = false;
    var silenciada = !!dom.audio.muted || !!dom.audio.paused || dom.audio.volume === 0;
    dom.btnMusica.classList.toggle('muteado', silenciada && !esperandoGesto);
    dom.btnMusica.setAttribute('aria-pressed', silenciada ? 'true' : 'false');
    // El enlace compartido lleva la música si quedó activa.
    Estado.musica = esperandoGesto || (!dom.audio.muted && dom.audio.volume > 0);
    Router.escribir(Estado);
  }

  function alGesto(evento) {
    var enControles = evento.target && evento.target.closest
      && evento.target.closest('#musica-wrap');
    // Si el gesto es sobre el propio control, su manejador ya decide.
    if (enControles) { olvidarGesto(); return; }
    olvidarGesto();
    if (!dom.audio) return;
    dom.audio.muted = false;
    var p = dom.audio.play();
    if (p && p.catch) p.catch(function () { /* sin activación */ });
    actualizarBotonMusica();
  }

  function esperarGesto() {
    if (esperandoGesto) return;
    esperandoGesto = true;
    GESTOS.forEach(function (tipo) {
      document.addEventListener(tipo, alGesto, true);
    });
  }

  function olvidarGesto() {
    if (!esperandoGesto) return;
    esperandoGesto = false;
    GESTOS.forEach(function (tipo) {
      document.removeEventListener(tipo, alGesto, true);
    });
  }

  function arrancarMusica() {
    if (!dom.audio) return;
    dom.audio.loop = true;
    var pct = dom.volMusica ? Number(dom.volMusica.value) : 10;
    if (!(pct >= 0)) pct = 10;
    dom.audio.volume = Math.max(0, Math.min(1, pct / 100));
    dom.audio.muted = !Estado.musica;
    dom.audio.addEventListener('play', actualizarBotonMusica);
    dom.audio.addEventListener('pause', actualizarBotonMusica);
    actualizarBotonMusica();
    var p = dom.audio.play();
    if (p && p.catch) {
      p.catch(function () {
        if (!Estado.musica) return;
        // Reproducción automática bloqueada: se arranca en silencio, que
        // siempre está permitido, y se desmutea al primer gesto. Así la
        // música entra al instante en vez de esperar a cargar el archivo.
        esperarGesto();
        dom.audio.muted = true;
        var q = dom.audio.play();
        if (q && q.catch) q.catch(function () { /* ni en silencio */ });
        actualizarBotonMusica();
      });
    }
  }

  function lanzarBienvenida() {
    var caja = document.getElementById('bienvenida');
    var texto = document.getElementById('bienvenida-texto');
    var fuente = document.getElementById('bienvenida-fuente');
    if (!caja || !texto) return;
    var frase = I18n.elegirBienvenida ? I18n.elegirBienvenida() : {
      texto: t('bienvenida'),
      fuente: t('bienvenidaFuente')
    };
    texto.textContent = frase.texto;
    if (fuente) fuente.textContent = frase.fuente;
    function terminar() { caja.classList.add('hecha'); }
    function aparcarEnEsquina() {
      var figura = caja.querySelector('figure');
      if (!figura) { caja.classList.add('en-esquina'); return; }
      var barra = document.getElementById('barra');
      var box = figura.getBoundingClientRect();
      var escala = global.innerWidth <= 860 ? 0.5 : 0.42;
      var margen = 16;
      var topDest = (barra ? barra.getBoundingClientRect().bottom : 64) + margen;
      var leftDest = margen + 4;
      var ancho = box.width * escala;
      var alto = box.height * escala;
      if (leftDest + ancho > global.innerWidth - margen) {
        leftDest = Math.max(margen, global.innerWidth - ancho - margen);
      }
      if (topDest + alto > global.innerHeight - margen) {
        topDest = Math.max(margen, global.innerHeight - alto - margen);
      }
      var destCx = leftDest + ancho / 2;
      var destCy = topDest + alto / 2;
      figura.style.setProperty('--bienvenida-dx', (destCx - (box.left + box.width / 2)) + 'px');
      figura.style.setProperty('--bienvenida-dy', (destCy - (box.top + box.height / 2)) + 'px');
      figura.style.setProperty('--bienvenida-k', String(escala));
      caja.classList.add('en-esquina');
    }
    // Un rAF para que el estado inicial (opaco, abajo) pinte antes de entrar;
    // si no, el navegador salta la transición y la cita aparece ya puesta.
    global.requestAnimationFrame(function () {
      caja.classList.add('entra');
    });
    global.setTimeout(aparcarEnEsquina, 2900);
    global.setTimeout(function () { caja.classList.add('sale'); }, 6700);
    global.setTimeout(terminar, 7600);
  }

  var ORDEN_DIVULGACION = ['cuestionario', 'indagatorio', 'limpio', 'exploracion', 'completo', 'edicion'];

  function ciclarDivulgacion() {
    var indice = ORDEN_DIVULGACION.indexOf(Estado.divulgacion);
    fijarRecorrido(ORDEN_DIVULGACION[(indice + 1) % ORDEN_DIVULGACION.length]);
  }

  function explorarSujetoEnArbol(opciones) {
    var opts = opciones || {};
    var tradiciones = [];
    var posturas = [];
    var nodoId = null;
    if (opts.tradicion) {
      tradiciones = [opts.tradicion];
      var indice = Estado.datos.traditions_index
        && Estado.datos.traditions_index[opts.tradicion];
      var pids = (indice && indice.posture_ids) || [];
      var camino = Estado.caminoElegido();
      var i;
      for (i = 0; i < pids.length; i++) {
        var candidato = Estado.grafo.idDePostura(pids[i]);
        if (candidato && camino.has(candidato)) {
          nodoId = candidato;
          break;
        }
      }
      if (!nodoId && pids.length) nodoId = Estado.grafo.idDePostura(pids[0]);
    } else if (opts.posturaId) {
      posturas = [opts.posturaId];
      nodoId = Estado.grafo.idDePostura(opts.posturaId);
    }

    if (Estado.divulgacion !== 'indagatorio') {
      Estado.fijarDivulgacion('indagatorio');
      avisar(t('recorridoAviso', { nombre: t('indagatorio') }));
    }

    Estado.tradiciones = tradiciones;
    Estado.posturasSueltas = posturas;
    if (posturas.length) {
      explorarPostura(posturas[0]);
      return;
    }
    Estado.modo = tradiciones.length ? 'libre' : 'libre';
    Estado.panelAbierto = true;
    Estado.pestana = 'creencias';
    Estado.seleccionado = nodoId;
    Estado.emitir('creencias');
    global.setTimeout(function () {
      if (nodoId) Vista.encuadrarNodoYDescendientes(nodoId, true);
      else Vista.encuadrar(null, true);
    }, 120);
  }

  /* «Ver en el árbol» desde una pregunta del Cuestionario: pasa a Indagatorio
     con esa pregunta seleccionada y encuadrada. No responde nada: la pregunta
     ya está en el camino de las respuestas del usuario. */
  function verPreguntaEnArbol(preguntaId) {
    fijarRecorrido('indagatorio');
    // La pregunta se dibuja dentro de la tarjeta de su postura (anfitrión).
    var nodoId = Estado.grafo.anfitrionDePregunta(preguntaId);
    if (!nodoId || !Estado.visibles().has(nodoId)) {
      global.setTimeout(function () { Vista.encuadrar(null, true); }, 120);
      return;
    }
    Estado.seleccionado = nodoId;
    Estado.emitir('seleccion');
    global.setTimeout(function () {
      Vista.encuadrarNodoYDescendientes(nodoId, true);
    }, 120);
  }

  /* «Problema con esta pregunta» en el cuestionario: abre el Modo de Edición
     con la pregunta seleccionada y encuadrada, para proponer el cambio ahí. */
  /* En edición un nodo solo se ve si toda su cadena de ancestros está
     expandida, y el recorrido de edición conserva lo que tenía abierto de
     antes: hay que abrir la cadena completa desde la raíz, prefiriendo los
     padres del camino que el usuario respondió (la pregunta puede colgar de
     una convergencia con varios padres). El grafo de edición se reconstruye
     al entrar, así que el anfitrión se busca después de cambiar de recorrido. */
  function abrirPreguntaEnEdicion(preguntaId) {
    fijarRecorrido('edicion');
    var grafo = Estado.grafo;
    var nodoId = grafo && grafo.anfitrionDePregunta(preguntaId);
    if (!nodoId || !grafo.nodos.has(nodoId)) return;
    var camino = Estado.caminoElegido();
    var actual = grafo.nodos.get(nodoId);
    var vistos = new Set();
    while (actual && !vistos.has(actual.id)) {
      vistos.add(actual.id);
      Estado.expandidos.add(actual.id);
      var entradas = (actual.entradas || []).filter(function (arista) {
        return arista.tipo !== 'control';
      });
      if (!entradas.length) break;
      var padre = null;
      entradas.some(function (arista) {
        if (camino.has(arista.desde)) { padre = arista.desde; return true; }
        return false;
      });
      actual = grafo.nodos.get(padre || entradas[0].desde);
    }
    Estado.sincronizarExpandidosGuardados();
    Estado.seleccionado = nodoId;
    Estado.emitir('expandir');
    global.setTimeout(function () { Vista.encuadrarNodoYDescendientes(nodoId, true); }, 160);
  }

  function fijarRecorrido(valor, opciones) {
    if (!valor || valor === Estado.divulgacion) return;
    var opts = opciones || {};
    if (!opts.desdeHistorial) historialRecorridos.push(Estado.divulgacion);
    Estado.fijarDivulgacion(valor);
    /* En el cuestionario las religiones no operan, así que no se quedan
       marcadas fingiendo que hacen algo: se sueltan al entrar. */
    if (Estado.divulgacion === 'cuestionario' && Estado.tradiciones.length) {
      Estado.tradiciones = [];
    }
    if (Estado.divulgacion === 'cuestionario' && Arbol.Cuestionario) {
      Arbol.Cuestionario.reiniciarHistorial();
    }
    avisar(t('recorridoAviso', { nombre: t(Estado.divulgacion) }));
    if (Estado.divulgacion === 'completo' || Estado.divulgacion === 'indagatorio'
      || Estado.divulgacion === 'limpio') {
      global.setTimeout(function () { Vista.encuadrar(null, true); }, 80);
    }
    actualizarBotonVolver();
  }

  function volverRecorrido() {
    if (!historialRecorridos.length) return;
    var anterior = historialRecorridos.pop();
    fijarRecorrido(anterior, { desdeHistorial: true });
  }

  function grafoDeEstado() {
    return Arbol.construirGrafo(Estado.datos,
      Estado.divulgacion === 'edicion' ? { separarSiempre: true } : null);
  }

  function snapshotEdicion() {
    return {
      edits: JSON.parse(JSON.stringify(editsEstado)),
      tamanos: JSON.parse(JSON.stringify(Estado.editTamanos || {})),
      fijados: JSON.parse(JSON.stringify(Estado.fijados || {}))
    };
  }

  function marcarUndo() {
    if (historialEdicion.aplicando) return;
    if (!historialEdicion.marca) historialEdicion.marca = snapshotEdicion();
  }

  function commitUndo() {
    if (historialEdicion.aplicando || !historialEdicion.marca) return;
    var ahora = {
      edits: editsEstado,
      tamanos: Estado.editTamanos || {},
      fijados: Estado.fijados || {}
    };
    if (firmaHistorial(historialEdicion.marca) === firmaHistorial(ahora)) {
      historialEdicion.marca = null;
      return;
    }
    historialEdicion.pila.push(historialEdicion.marca);
    if (historialEdicion.pila.length > TOPE_HISTORIAL) historialEdicion.pila.shift();
    historialEdicion.redo = [];
    historialEdicion.marca = null;
  }

  function firmaHistorial(s) {
    return JSON.stringify(s.edits && s.edits.ops)
      + '\0' + JSON.stringify(s.tamanos || {})
      + '\0' + JSON.stringify(s.fijados || {});
  }

  function abortarUndo(snap) {
    historialEdicion.marca = null;
    if (snap) restaurarEdicion(snap);
  }

  function restaurarEdicion(snap) {
    historialEdicion.aplicando = true;
    editsEstado = JSON.parse(JSON.stringify(snap.edits));
    Edits.guardar(editsEstado);
    Estado.editTamanos = JSON.parse(JSON.stringify(snap.tamanos || {}));
    Estado.fijados = JSON.parse(JSON.stringify(snap.fijados || {}));
    reconstruirModelo();
    historialEdicion.aplicando = false;
  }

  function deshacerEdicion() {
    if (Arbol.EditMode && Arbol.EditMode.hayEnlacePadre && Arbol.EditMode.hayEnlacePadre()) return;
    if (historialEdicion.marca) commitUndo();
    if (!historialEdicion.pila.length) return;
    var actual = snapshotEdicion();
    var prev = historialEdicion.pila.pop();
    historialEdicion.redo.push(actual);
    restaurarEdicion(prev);
  }

  function rehacerEdicion() {
    if (Arbol.EditMode && Arbol.EditMode.hayEnlacePadre && Arbol.EditMode.hayEnlacePadre()) return;
    if (!historialEdicion.redo.length) return;
    var actual = snapshotEdicion();
    var sig = historialEdicion.redo.pop();
    historialEdicion.pila.push(actual);
    restaurarEdicion(sig);
  }

  function conHistorial(fn) {
    if (historialEdicion.aplicando) {
      fn();
      return;
    }
    volcarCampoActivo();
    marcarUndo();
    fn();
    commitUndo();
  }

  function reconstruirModelo(despues) {
    cancelarRefrescoTexto();
    Estado.datos = Edits.aplicar(datosCanon, editsEstado);
    Estado.grafo = grafoDeEstado();
    if (Layout.limpiarCacheComposicion) Layout.limpiarCacheComposicion();
    else Layout.limpiarCache();
    listaTradiciones = Busqueda.listaTradiciones(Estado.datos);
    listaPosturasSueltas = Busqueda.listaPosturasSueltas(Estado.datos, Estado.grafo);
    Estado.sanear();
    if (despues) despues();
    Estado.emitir('edicion');
  }

  /* Quita el borrador del árbol de memoria, localStorage y el undo.
     Solo lo llama el basurero y «Descartar aportes». F5 no debe pasar por aquí. */
  function vaciarAportesLocales() {
    cancelarRefrescoTexto();
    Edits.olvidar();
    editsEstado = Edits.vacio();
    historialEdicion.pila = [];
    historialEdicion.redo = [];
    historialEdicion.marca = null;
  }

  function parcharDatosVivos() {
    var op = editsEstado.ops[editsEstado.ops.length - 1];
    if (!op || !Estado.datos || !Edits.aplicarOp) return;
    Edits.aplicarOp(Estado.datos, op, editsEstado);
    if (op.op === 'setAnswer' && Estado.grafo) {
      var pregunta = Estado.datos.questions[op.questionId];
      var respuesta = pregunta && (pregunta.answers || []).filter(function (r) {
        return r.key === op.key;
      })[0];
      // El grafo ya construido guarda una copia de etiqueta/glosa (no una
      // referencia viva a la respuesta), así que hay que parcharla a mano
      // o el cambio no se ve hasta la próxima reconstrucción completa.
      if (respuesta) {
        Estado.grafo.aristas.forEach(function (arista) {
          if (arista.tipo !== 'respuesta' || arista.preguntaId !== op.questionId
            || arista.clave !== op.key) return;
          arista.etiqueta = respuesta.label;
          arista.glosa = respuesta.gloss;
        });
      }
    }
  }

  var recargaTextoTimer = null;
  function cancelarRefrescoTexto() {
    if (!recargaTextoTimer) return;
    global.clearTimeout(recargaTextoTimer);
    recargaTextoTimer = null;
  }

  function pedirRefrescoTexto() {
    cancelarRefrescoTexto();
    recargaTextoTimer = global.setTimeout(function () {
      recargaTextoTimer = null;
      Estado.emitir('edicion');
    }, 160);
  }

  function cerrarEdicionCampo() {
    parcharDatosVivos();
    commitUndo();
    if (Edits.flushGuardar) Edits.flushGuardar();
    pedirRefrescoTexto();
  }

  function leerCampo(contenedor, nombre) {
    var campo = contenedor.querySelector('[data-campo="' + nombre + '"]');
    return campo ? String(campo.value || '').trim() : '';
  }

  function aplicarEdicion(boton, contenedor) {
    var accion = boton.getAttribute('data-accion');
    if (accion === 'nombrar') {
      var nombre = leerCampo(contenedor, 'nombre');
      if (!nombre) { avisar('Escribe un nombre para la postura.'); return; }
      conHistorial(function () {
        Edits.nombrarPostura(editsEstado, boton.getAttribute('data-postura'), nombre);
        reconstruirModelo();
      });
      avisar('Nombre guardado en el borrador local.');
      return;
    }
    if (accion === 'agregar-pregunta') {
      var formal = leerCampo(contenedor, 'formal');
      if (!formal) { avisar('Escribe la pregunta formal.'); return; }
      conHistorial(function () {
        Edits.agregarPregunta(editsEstado, boton.getAttribute('data-postura'),
          formal, leerCampo(contenedor, 'coloquial'));
        reconstruirModelo();
      });
      avisar('Pregunta añadida al borrador local.');
      return;
    }
    if (accion === 'agregar-respuesta') {
      var etiqueta = leerCampo(contenedor, 'respuesta') || 'Sí';
      var destino = leerCampo(contenedor, 'destino') || '?';
      conHistorial(function () {
        Edits.agregarRespuesta(editsEstado, Estado.datos, boton.getAttribute('data-pregunta'),
          etiqueta, destino);
        reconstruirModelo();
      });
      avisar('Respuesta añadida al borrador local.');
      return;
    }
    if (accion === 'olvidar-edits') {
      confirmar({
        titulo: 'Descartar aportes locales',
        texto: 'Se olvidan las preguntas, nombres y posturas que añadiste en este navegador. '
          + 'El documento canónico no se toca.',
        aceptar: 'Descartar'
      }).then(function (aceptado) {
        if (!aceptado) return;
        vaciarAportesLocales();
        reconstruirModelo();
        avisar('Aportes locales descartados.');
      });
    }
  }

  function esInputEdicion(el) {
    if (!el || !el.getAttribute) return false;
    return !!(el.getAttribute('data-edit-titulo')
      || el.getAttribute('data-edit-campo')
      || el.getAttribute('data-edit-arista'));
  }

  function valorDeCampo(el) {
    if (Arbol.EditMode && Arbol.EditMode.valorWidget) {
      return Arbol.EditMode.valorWidget(el);
    }
    return el.value;
  }

  function persistirCampoEdicion(el, opciones) {
    if (!esInputEdicion(el)) return;
    var reconstruir = !(opciones && opciones.sinReconstruir);
    if (reconstruir) {
      if (Arbol.EditMode && Arbol.EditMode.soltarFoco) Arbol.EditMode.soltarFoco();
      marcarUndo();
    } else if (Arbol.EditMode) {
      Arbol.EditMode.guardarFoco(el);
    }
    var valor = valorDeCampo(el);
    var titulo = el.getAttribute('data-edit-titulo');
    if (titulo) {
      var posturaNom = Estado.datos.postures[titulo];
      if (posturaNom && I18n.idioma === 'en') {
        var mostrado = Layout.rotuloPostura(posturaNom);
        if (valor === mostrado) valor = posturaNom.label || valor;
      }
      Edits.nombrarPostura(editsEstado, titulo, valor);
      if (reconstruir) cerrarEdicionCampo();
      else parcharDatosVivos();
      return;
    }
    var aristaId = el.getAttribute('data-edit-arista');
    if (aristaId) {
      var wrap = el.closest ? el.closest('.edit-arista-wrap') : null;
      var labelEl = wrap ? wrap.querySelector('.edit-arista-input') : el;
      var glossEl = wrap ? wrap.querySelector('.edit-arista-glosa') : null;
      Edits.fijarRespuesta(editsEstado, el.getAttribute('data-edit-pregunta'),
        el.getAttribute('data-edit-clave'),
        labelEl ? labelEl.value : valor,
        glossEl ? glossEl.value : undefined);
      if (reconstruir) cerrarEdicionCampo();
      else parcharDatosVivos();
      return;
    }
    var campo = el.getAttribute('data-edit-campo');
    var preguntaId = el.getAttribute('data-edit-pregunta');
    var posturaId = el.getAttribute('data-edit-postura');
    if (campo === 'formal_text' && preguntaId) {
      Edits.fijarPregunta(editsEstado, preguntaId, valor, undefined);
      if (reconstruir) cerrarEdicionCampo();
      else parcharDatosVivos();
      return;
    }
    if (campo === 'colloquial_hint' && preguntaId) {
      Edits.fijarPregunta(editsEstado, preguntaId, undefined, valor);
      if (reconstruir) cerrarEdicionCampo();
      else parcharDatosVivos();
      return;
    }
    if (campo && posturaId) {
      Edits.fijarMetaPostura(editsEstado, posturaId, campo, valor);
      if (reconstruir) cerrarEdicionCampo();
      else parcharDatosVivos();
    }
  }

  function volcarCampoActivo() {
    var el = document.activeElement;
    if (esInputEdicion(el)) persistirCampoEdicion(el);
  }

  function crecerCampoLocal(el) {
    if (!el || el.tagName !== 'TEXTAREA') return;
    if (el.getAttribute('data-edit-arista')) return;
    var start = el.selectionStart;
    var end = el.selectionEnd;
    el.style.height = 'auto';
    var h = Math.max(42, el.scrollHeight + 6);
    el.style.height = h + 'px';
    var fo = el.closest ? el.closest('foreignObject') : null;
    if (fo) {
      var prev = parseFloat(fo.getAttribute('height')) || 0;
      if (h > prev) fo.setAttribute('height', h);
    }
    if (document.activeElement !== el && el.focus) {
      try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
      try {
        if (typeof start === 'number' && el.setSelectionRange) {
          el.setSelectionRange(start, end == null ? start : end);
        }
      } catch (err) { /* nada */ }
    }
  }

  function crearDesdeControl(id) {
    if (!id) return;
    conHistorial(function () {
    volcarCampoActivo();
    if (id.indexOf('+:') === 0) {
      var qid = id.slice(2);
      var creado = Edits.agregarPosturaVacia(editsEstado, Estado.datos, qid);
      if (!creado) return;
      reconstruirModelo(function () {
        var anfitrion = Estado.grafo.anfitrionDePregunta(qid);
        if (anfitrion) Estado.expandidos.add(anfitrion);
        Estado.grafo.aristas.forEach(function (arista) {
          if (arista.tipo === 'respuesta' && arista.preguntaId === qid
              && arista.clave === creado.key && Arbol.EditMode) {
            Arbol.EditMode.pedirFocoArista(arista.id);
          }
        });
      });
      avisar('Postura añadida al borrador local.');
      return;
    }
    if (id.indexOf('E+:') === 0) {
      var pid = id.slice(3);
      var qidNuevo = Edits.extraerYCrearEje(editsEstado, pid);
      reconstruirModelo(function () {
        var idPostura = Estado.grafo.idDePostura(pid);
        if (idPostura) Estado.expandidos.add(idPostura);
        if (qidNuevo) {
          var idPreg = Estado.grafo.idDePregunta(qidNuevo);
          if (idPreg) Estado.expandidos.add(idPreg);
        }
      });
      avisar('Eje añadido al borrador local.');
    }
    });
  }

  function nombreDeNodo(nodo) {
    if (!nodo) return 'Nodo';
    if (nodo.postura) return Layout.rotuloPostura(nodo.postura);
    if (nodo.pregunta) {
      return nodo.pregunta.colloquial_hint || nodo.pregunta.formal_text || nodo.id;
    }
    return nodo.id;
  }

  function detalleAlcance(alcance) {
    var partes = [];
    var n = alcance.nodos.length;
    var q = alcance.questionIds.length;
    var p = alcance.postureIds.length;
    partes.push(n + (n === 1 ? ' nodo' : ' nodos'));
    if (q) partes.push(q + (q === 1 ? ' pregunta' : ' preguntas'));
    if (p) partes.push(p + (p === 1 ? ' postura' : ' posturas'));
    return partes.join(', ');
  }

  function borrarNodoEdicion(nodoId) {
    if (!nodoId) return;
    volcarCampoActivo();
    var alcance = Edits.alcanceBorrado(Estado.grafo, nodoId);
    if (!alcance.nodos.length) return;
    var raicesRestantes = (Estado.grafo.raices || []).filter(function (id) {
      return alcance.nodos.indexOf(id) === -1;
    });
    if (!raicesRestantes.length) {
      avisar(t('noBorrarUltimaRaiz'));
      return;
    }
    var nodo = Estado.grafo.nodos.get(nodoId);
    confirmar({
      titulo: t('borrarNodoTitulo'),
      texto: t('borrarNodoTexto', {
        nombre: escapar(nombreDeNodo(nodo)),
        detalle: detalleAlcance(alcance)
      }),
      aceptar: t('eliminarNodo')
    }).then(function (aceptado) {
      if (!aceptado) return;
      conHistorial(function () {
        Edits.borrarSubarbol(editsEstado, alcance);
        reconstruirModelo();
      });
      avisar('Nodo eliminado del borrador local.');
    });
  }

  function agregarCampoEdicion(el, evento) {
    if (!el || !Arbol.EditMode) return;
    var campos = (el.getAttribute('data-edit-campos') || '').split(',').filter(Boolean);
    var clave = el.getAttribute('data-edit-clave');
    if (!campos.length || !clave) return;
    Arbol.EditMode.abrirPopupCampos(campos, evento.clientX, evento.clientY, function (campo) {
      if (!Estado.editCampos[clave]) Estado.editCampos[clave] = [];
      if (Estado.editCampos[clave].indexOf(campo) === -1) {
        Estado.editCampos[clave].push(campo);
      }
      Estado.emitir('edicion');
    });
  }

  function redimensionarNodoEdicion(id, w, h) {
    if (!id) return;
    conHistorial(function () {
      Estado.editTamanos[id] = { w: Math.round(w), h: Math.round(h) };
      Estado.emitir('edicion');
    });
  }

  function etiquetaDeArista(arista) {
    if (!arista || arista.tipo !== 'respuesta') return { label: '', gloss: null };
    var q = Estado.datos.questions[arista.preguntaId];
    var hallada = null;
    if (q) {
      (q.answers || []).forEach(function (respuesta) {
        if (respuesta.key === arista.clave) hallada = respuesta;
      });
    }
    return {
      label: hallada ? String(hallada.label || '') : String(arista.etiqueta || ''),
      gloss: hallada ? hallada.gloss : (arista.glosa || null)
    };
  }

  function idHuerfano(posturaId, preguntaId) {
    if (preguntaId && !posturaId) return Estado.grafo.idDePregunta(preguntaId);
    if (posturaId) return Estado.grafo.idDePostura(posturaId);
    return null;
  }

  function esVacioHuerfano(posturaId, preguntaId) {
    if (preguntaId && !posturaId) {
      return Edits.preguntaCompletamenteVacia(Estado.datos.questions[preguntaId]);
    }
    return Edits.posturaCompletamenteVacia(Estado.datos.postures[posturaId]);
  }

  function calcularHuerfano(arista, extremo, modo) {
    if (!arista) return null;
    var roots = Estado.datos.root_postures || [];
    if (arista.tipo === 'respuesta') {
      if (modo === 'desconectar' || extremo === 'hasta') {
        var viejoPid = null;
        var pregunta = Estado.datos.questions[arista.preguntaId];
        if (pregunta) {
          (pregunta.answers || []).forEach(function (respuesta) {
            if (respuesta.key === arista.clave) viejoPid = respuesta.target_posture_id;
          });
        }
        if (!viejoPid || roots.indexOf(viejoPid) !== -1) return null;
        if (!Edits.quedariaHuerfanaPostura(Estado.datos, viejoPid, {
          questionId: arista.preguntaId, key: arista.clave
        })) return null;
        return { tipo: 'postura', posturaId: viejoPid, preguntaId: null };
      }
      return null;
    }
    if (arista.tipo === 'eje') {
      var fromNodo = Estado.grafo.nodos.get(arista.desde);
      var fromPid = fromNodo && fromNodo.posturaId;
      if (modo === 'desconectar' || extremo === 'hasta') {
        var qid = arista.preguntaId;
        if (!qid || !fromPid) return null;
        if (!Edits.quedariaHuerfanaPregunta(Estado.datos, qid, fromPid)) return null;
        return { tipo: 'pregunta', posturaId: null, preguntaId: qid };
      }
      return null;
    }
    return null;
  }

  function aplicarDesconexion(arista) {
    if (arista.tipo === 'respuesta') {
      Edits.desconectarRespuesta(editsEstado, arista.preguntaId, arista.clave);
      return;
    }
    if (arista.tipo === 'eje') {
      var fromNodo = Estado.grafo.nodos.get(arista.desde);
      var fromPid = fromNodo && fromNodo.posturaId;
      if (fromPid) Edits.desconectarEje(editsEstado, arista.preguntaId, fromPid);
    }
  }

  function aplicarReenganche(arista, extremo, nodo) {
    if (arista.tipo === 'respuesta') {
      if (extremo === 'hasta') {
        Edits.reengancharRespuesta(editsEstado, arista.preguntaId, arista.clave, {
          newPostureId: nodo.posturaId
        });
      } else {
        Edits.reengancharRespuesta(editsEstado, arista.preguntaId, arista.clave, {
          newQuestionId: nodo.preguntaId
        });
      }
      return;
    }
    if (arista.tipo === 'eje') {
      var fromNodo = Estado.grafo.nodos.get(arista.desde);
      var fromPid = fromNodo && fromNodo.posturaId;
      if (!fromPid || !arista.preguntaId) return;
      if (extremo === 'desde') {
        Edits.reengancharEje(editsEstado, arista.preguntaId, fromPid, {
          toPostureId: nodo.posturaId
        });
      } else {
        Edits.reengancharEje(editsEstado, arista.preguntaId, fromPid, {
          toQuestionId: nodo.preguntaId
        });
      }
    }
  }

  function borrarEntidadHuerfana(huerfano) {
    if (huerfano.tipo === 'postura' && huerfano.posturaId) {
      Edits.borrarSubarbol(editsEstado, {
        nodos: [], postureIds: [huerfano.posturaId], questionIds: []
      });
    } else if (huerfano.tipo === 'pregunta' && huerfano.preguntaId) {
      Edits.borrarSubarbol(editsEstado, {
        nodos: [], postureIds: [], questionIds: [huerfano.preguntaId]
      });
    }
  }

  function mostrarHuerfano(huerfano) {
    var nodoId = idHuerfano(huerfano.posturaId, huerfano.preguntaId);
    Estado.forzarNodos = nodoId ? new Set([nodoId]) : null;
    huerfano.nodoId = nodoId;
    huerfano.teniaPin = !!(nodoId && Estado.fijados[nodoId]);
    if (nodoId && Vista.posiciones && Vista.posiciones.get(nodoId) && !huerfano.teniaPin) {
      var pt = Vista.posiciones.get(nodoId);
      Estado.fijados[nodoId] = { x: pt.x, y: pt.y };
      huerfano.pinTemporal = true;
    }
  }

  function limpiarHuerfanoVisual(huerfano) {
    Estado.forzarNodos = null;
    if (huerfano && huerfano.pinTemporal && huerfano.nodoId) {
      delete Estado.fijados[huerfano.nodoId];
    }
  }

  function pedirPadreHuerfano(huerfano, snap, etiqueta) {
    mostrarHuerfano(huerfano);
    reconstruirModelo(function () {
      huerfano.nodoId = idHuerfano(huerfano.posturaId, huerfano.preguntaId);
      if (huerfano.nodoId) Estado.forzarNodos = new Set([huerfano.nodoId]);
    });
    Arbol.EditMode.iniciarEnlacePadre(Vista, {
      nodoId: huerfano.nodoId || idHuerfano(huerfano.posturaId, huerfano.preguntaId),
      tipo: huerfano.tipo,
      posturaId: huerfano.posturaId,
      preguntaId: huerfano.preguntaId,
      label: etiqueta && etiqueta.label,
      gloss: etiqueta && etiqueta.gloss,
      onInvalido: function () {
        avisar(t('padreInvalido'), 2000);
      },
      onCancelar: function () {
        limpiarHuerfanoVisual(huerfano);
        abortarUndo(snap);
      },
      onExito: function (spec) {
        limpiarHuerfanoVisual(huerfano);
        var claveNueva = null;
        var qidFoco = null;
        if (spec.tipo === 'postura') {
          qidFoco = spec.nodo.preguntaId;
          claveNueva = Edits.ligarRespuesta(editsEstado, Estado.datos, spec.nodo.preguntaId,
            spec.posturaId, spec.label, spec.gloss);
          if (qidFoco) {
            var anfitrion = Estado.grafo.anfitrionDePregunta(qidFoco);
            if (anfitrion) Estado.expandidos.add(anfitrion);
            Estado.expandidos.add(Estado.grafo.idDePregunta(qidFoco));
          }
        } else {
          Edits.ligarEje(editsEstado, spec.preguntaId, spec.nodo.posturaId);
          var idP = Estado.grafo.idDePostura(spec.nodo.posturaId);
          if (idP) Estado.expandidos.add(idP);
        }
        reconstruirModelo(function () {
          if (claveNueva && qidFoco && Arbol.EditMode) {
            Estado.grafo.aristas.forEach(function (arista) {
              if (arista.tipo === 'respuesta' && arista.preguntaId === qidFoco
                  && arista.clave === claveNueva) {
                Arbol.EditMode.pedirFocoArista(arista.id, true);
              }
            });
          }
        });
        commitUndo();
      }
    });
  }

  function resolverHuerfano(huerfano, snap, etiqueta) {
    if (esVacioHuerfano(huerfano.posturaId, huerfano.preguntaId)) {
      borrarEntidadHuerfana(huerfano);
      reconstruirModelo();
      commitUndo();
      return;
    }
    var nodo = Estado.grafo.nodos.get(idHuerfano(huerfano.posturaId, huerfano.preguntaId));
    confirmar({
      titulo: t('huerfanoTitulo'),
      texto: t('huerfanoTexto', { nombre: escapar(nombreDeNodo(nodo)) }),
      aceptar: t('huerfanoEliminar'),
      tercero: t('huerfanoAsignar')
    }).then(function (decision) {
      if (decision === 'cancelar' || decision === false) {
        limpiarHuerfanoVisual(huerfano);
        abortarUndo(snap);
        return;
      }
      if (decision === 'aceptar' || decision === true) {
        limpiarHuerfanoVisual(huerfano);
        var nodoId = idHuerfano(huerfano.posturaId, huerfano.preguntaId);
        var alcance = Edits.alcanceBorrado(Estado.grafo, nodoId);
        Edits.borrarSubarbol(editsEstado, alcance);
        reconstruirModelo();
        commitUndo();
        return;
      }
      pedirPadreHuerfano(huerfano, snap, etiqueta);
    });
  }

  function trasAccionArista(arista, extremo, modo, destino) {
    volcarCampoActivo();
    var etiqueta = etiquetaDeArista(arista);
    var huerfano = calcularHuerfano(arista, extremo, modo);
    marcarUndo();
    var snap = historialEdicion.marca;
    if (modo === 'desconectar') aplicarDesconexion(arista);
    else aplicarReenganche(arista, extremo, destino);
    if (Arbol.EditMode && Arbol.EditMode.olvidarAncla) {
      Arbol.EditMode.olvidarAncla(arista.id);
    }
    if (!huerfano) {
      reconstruirModelo();
      commitUndo();
      return;
    }
    if (esVacioHuerfano(huerfano.posturaId, huerfano.preguntaId)) {
      borrarEntidadHuerfana(huerfano);
      reconstruirModelo();
      commitUndo();
      return;
    }
    reconstruirModelo(function () {
      mostrarHuerfano(huerfano);
    });
    resolverHuerfano(huerfano, snap, etiqueta);
  }

  function desconectarDesdeVista(arista, extremo) {
    if (!arista) return;
    trasAccionArista(arista, extremo, 'desconectar', null);
  }

  function reengancharDesdeVista(arista, extremo, nodo) {
    if (!arista || !nodo) return;
    trasAccionArista(arista, extremo, 'reenganchar', nodo);
  }

  /* R1/R2 de specs/convergencias.md: "sumar postura de origen" (desde la
     pregunta) y "converger con pregunta existente" (desde la postura) son
     la misma operación de datos (Edits.ligarEje) vista desde cada extremo,
     así que comparten el gesto de clic-clic que ya usa el flujo de nodo
     huérfano (Arbol.EditMode.iniciarEnlacePadre) — ver esPadreValidoEnlace
     en edit-mode.js para la validez (tipo correcto, sin ciclo, sin
     duplicado) de los tipos 'pregunta' y 'ejePostura'. A diferencia del
     huérfano, aquí no hay nada que deshacer si el usuario cancela: no se
     muta nada hasta onExito. */
  function iniciarSumarOrigen(preguntaId) {
    var idPregunta = Estado.grafo.idDePregunta(preguntaId);
    if (!idPregunta) return;
    Arbol.EditMode.iniciarEnlacePadre(Vista, {
      nodoId: idPregunta,
      tipo: 'pregunta',
      preguntaId: preguntaId,
      cancelarEnVacio: true,
      onInvalido: function () { avisar(t('convergenciaInvalida'), 2000); },
      onExito: function (spec) {
        conHistorial(function () {
          Edits.ligarEje(editsEstado, preguntaId, spec.nodo.posturaId);
          reconstruirModelo(function () {
            var idP = Estado.grafo.idDePostura(spec.nodo.posturaId);
            if (idP) Estado.expandidos.add(idP);
          });
        });
      }
    });
  }

  function iniciarConvergerConPregunta(posturaId) {
    var idPostura = Estado.grafo.idDePostura(posturaId);
    if (!idPostura) return;
    Arbol.EditMode.iniciarEnlacePadre(Vista, {
      nodoId: idPostura,
      tipo: 'ejePostura',
      posturaId: posturaId,
      cancelarEnVacio: true,
      onInvalido: function () { avisar(t('convergenciaInvalida'), 2000); },
      onExito: function (spec) {
        conHistorial(function () {
          Edits.ligarEje(editsEstado, spec.nodo.preguntaId, posturaId);
          reconstruirModelo(function () {
            var idQ = Estado.grafo.idDePregunta(spec.nodo.preguntaId);
            if (idQ) Estado.expandidos.add(idQ);
          });
        });
      }
    });
  }

  function iniciarConvergencia(nodoId) {
    var nodo = nodoId && Estado.grafo.nodos.get(nodoId);
    if (!nodo) return;
    volcarCampoActivo();
    if (nodo.tipo === 'pregunta' && nodo.preguntaId) {
      iniciarSumarOrigen(nodo.preguntaId);
    } else if (nodo.posturaId) {
      iniciarConvergerConPregunta(nodo.posturaId);
    }
  }

  /* R3: copiar un eje arrastrando su asa de origen con Ctrl/⌥ Alt sostenido
     (ver edit-mode.js, moverReenganche/soltarReenganche). El destino ya
     puede ser origen de la pregunta (duplicado, R5): Edits.ligarEje es
     idempotente, así que no hace falta caso especial para "no ocurre
     nada". */
  function copiarEjeDesdeVista(arista, nodo) {
    if (!arista || !nodo || arista.tipo !== 'eje') return;
    conHistorial(function () {
      Edits.ligarEje(editsEstado, arista.preguntaId, nodo.posturaId);
      reconstruirModelo();
    });
  }

  /* R4: control de cierre en el lienzo, junto al punto de unión con la
     postura. Reusa el mismo camino que soltar esa asa en el vacío, así que
     hereda el diálogo de huérfano (R6) sin lógica adicional. */
  function quitarEjeDesdeVista(aristaId) {
    var arista = aristaId && Estado.grafo.aristas.get(aristaId);
    if (!arista) return;
    desconectarDesdeVista(arista, 'desde');
  }

  function registrarEventosEdicion() {
    var lienzo = document.getElementById('lienzo');
    if (!lienzo) return;
    lienzo.addEventListener('focusin', function (evento) {
      if (esInputEdicion(evento.target) && Arbol.EditMode) {
        cancelarRefrescoTexto();
        Arbol.EditMode.guardarFoco(evento.target);
        marcarUndo();
      }
    });
    lienzo.addEventListener('input', function (evento) {
      if (Estado.divulgacion !== 'edicion' || !esInputEdicion(evento.target)) return;
      crecerCampoLocal(evento.target);
      persistirCampoEdicion(evento.target, { sinReconstruir: true });
    });
    lienzo.addEventListener('focusout', function (evento) {
      if (Estado.divulgacion !== 'edicion' || !esInputEdicion(evento.target)) return;
      var origen = evento.target;
      global.setTimeout(function () {
      var activo = document.activeElement;
      if (esInputEdicion(activo)) {
        persistirCampoEdicion(origen, { sinReconstruir: true });
        return;
      }
      persistirCampoEdicion(origen);
      }, 0);
    });
    document.addEventListener('keydown', function (evento) {
      if (!Arbol.EditMode || Estado.divulgacion !== 'edicion') return;
      var esc = evento.key === 'Escape' || evento.key === 'Esc' || evento.code === 'Escape';
      if (!esc) return;
      var cerroPopup = Arbol.EditMode.popupCamposAbierto && Arbol.EditMode.popupCamposAbierto();
      if (cerroPopup) Arbol.EditMode.cerrarPopupCampos();
      var quito = Arbol.EditMode.quitarFocoCampos && Arbol.EditMode.quitarFocoCampos();
      if (cerroPopup || quito) {
        evento.preventDefault();
        evento.stopPropagation();
      }
    }, true);
  }

  /* Los mismos límites que aplica el CSS: en las pestañas anchas (Comparar,
     Análisis) el panel no baja de min(760px, 62vw). Si el arrastre guardara un
     ancho menor, el panel no se movería pero el ancho guardado sí, y al volver
     a ensanchar habría que recorrer esa distancia «fantasma» antes de que
     creciera. */
  function limitesPanel() {
    var maximo = Math.max(360, Math.round(global.innerWidth * 0.72));
    var minimo = dom.panel.classList.contains('ancho')
      ? Math.max(300, Math.round(Math.min(760, global.innerWidth * 0.62)))
      : 300;
    return { minimo: Math.min(minimo, maximo), maximo: maximo };
  }

  function registrarRedimensionPanel() {
    var arrastre = null;
    dom.panelAsa.addEventListener('pointerdown', function (evento) {
      evento.preventDefault();
      // Ampliado, el ancho lo fija el CSS: arrastrar solo movería el guardado.
      if (dom.panel.classList.contains('ampliado')) return;
      // Se parte del ancho que se ve, no del guardado (pueden diferir en las
      // pestañas anchas).
      var visible = Math.round(dom.panel.getBoundingClientRect().width) || Estado.panelAncho;
      arrastre = { inicioX: evento.clientX, inicioAncho: visible };
      try { dom.panelAsa.setPointerCapture(evento.pointerId); } catch (error) { /* nada */ }
    });
    dom.panelAsa.addEventListener('pointermove', function (evento) {
      if (!arrastre) return;
      var limites = limitesPanel();
      var deseado = arrastre.inicioAncho + (arrastre.inicioX - evento.clientX);
      var ancho = Math.max(limites.minimo, Math.min(limites.maximo, deseado));
      // Al topar con un límite, el origen se mueve con el puntero: regresar
      // responde de inmediato, sin distancia acumulada.
      if (ancho !== deseado) {
        arrastre.inicioX = evento.clientX;
        arrastre.inicioAncho = ancho;
      }
      Estado.panelAncho = ancho;
      document.documentElement.style.setProperty('--panel-ancho', Estado.panelAncho + 'px');
    });
    function soltar() {
      if (!arrastre) return;
      arrastre = null;
      Estado.emitir('panel');
    }
    dom.panelAsa.addEventListener('pointerup', soltar);
    dom.panelAsa.addEventListener('pointercancel', soltar);
  }

  /* ------------------------------------------------------------ eventos -- */

  /* Menús desplegables de la barra (recorrido, exportar): uno abierto a la
     vez, y cualquier clic fuera o Escape los cierra. */
  var menus = [];

  function cerrarMenus() {
    menus.forEach(function (menu) {
      menu.classList.remove('abierto');
      var boton = menu.querySelector('.boton');
      if (boton) boton.setAttribute('aria-expanded', 'false');
    });
  }

  function hayMenuAbierto() {
    return menus.some(function (menu) { return menu.classList.contains('abierto'); });
  }

  function registrarMenu(contenedor, boton, atributo, alElegir) {
    if (!contenedor || !boton) return;
    menus.push(contenedor);
    boton.addEventListener('click', function (evento) {
      evento.stopPropagation();
      var abrir = !contenedor.classList.contains('abierto');
      cerrarMenus();
      contenedor.classList.toggle('abierto', abrir);
      boton.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    });
    contenedor.addEventListener('click', function (evento) {
      var opcion = evento.target.closest ? evento.target.closest('[' + atributo + ']') : null;
      if (!opcion) return;
      cerrarMenus();
      alElegir(opcion.getAttribute(atributo));
    });
  }

  function registrarEventos() {
    dom.btnAjustar.addEventListener('click', function () { Vista.encuadrar(null, true); });
    if (dom.btnVolver) {
      dom.btnVolver.addEventListener('click', volverRecorrido);
    }

    dom.btnReorganizar.addEventListener('click', function () {
      if (Estado.divulgacion === 'edicion') {
        conHistorial(function () { Estado.liberarTodos(); });
      } else {
        Estado.liberarTodos();
      }
      avisar('Posiciones automáticas restauradas.');
    });

    registrarMenu(dom.menuRecorrido, dom.btnRecorrido, 'data-recorrido', fijarRecorrido);
    if (dom.recorridoSegmentos) {
      dom.recorridoSegmentos.addEventListener('click', function (evento) {
        var chip = evento.target.closest ? evento.target.closest('.recorrido-chip') : null;
        if (!chip) return;
        var valor = chip.getAttribute('data-recorrido');
        if (valor) fijarRecorrido(valor);
      });
      dom.recorridoSegmentos.addEventListener('keydown', function (evento) {
        var chip = evento.target.closest ? evento.target.closest('.recorrido-chip') : null;
        if (!chip) return;
        var chips = Array.prototype.slice.call(
          dom.recorridoSegmentos.querySelectorAll('.recorrido-chip'));
        var indice = chips.indexOf(chip);
        if (indice < 0) return;
        if (evento.key === 'ArrowRight' || evento.key === 'ArrowLeft') {
          evento.preventDefault();
          var delta = evento.key === 'ArrowRight' ? 1 : -1;
          var siguiente = chips[(indice + delta + chips.length) % chips.length];
          fijarRecorrido(siguiente.getAttribute('data-recorrido'));
          siguiente.focus();
        }
      });
    }

    dom.fichaDetalle.addEventListener('click', function (evento) {
      var explorar = evento.target.closest
        ? evento.target.closest('[data-explorar-postura]') : null;
      if (!explorar) return;
      evento.stopPropagation();
      explorarPostura(explorar.getAttribute('data-explorar-postura'));
    });

    // Un solo interruptor para el panel: abre en «Creencias» y cierra desde
    // cualquier pestaña.
    dom.btnCreencias.addEventListener('click', function () {
      if (Estado.panelAbierto) { cerrarPanel(); return; }
      sincronizarCreenciasAlAbrir();
      abrirPestana('creencias');
    });

    dom.btnResaltados.addEventListener('click', function () {
      if (!Estado.resaltados.size) return;
      Vista.encuadrar(Array.from(Estado.resaltados), true);
    });

    dom.btnLimpiarResaltados.addEventListener('click', function () {
      Estado.limpiarResaltados();
    });

    dom.btnCerrarExplorando.addEventListener('click', cerrarCaminoExplorado);

    function exportar(tipo) {
      if (tipo === 'url') {
        copiar(Router.enlace(Estado));
        return;
      }
      if (tipo === 'md') {
        descargar('propuesta-posturas-creencias.md', Edits.aMarkdown(Estado.datos), 'text/markdown');
        avisar('Markdown del árbol. Sustituye desde «## Árbol de Decisión:» en posturas-creencias.md.');
        return;
      }
      if (tipo === 'svg') {
        descargar('analisis-posturas-creencias.svg', Vista.exportarSVG(), 'image/svg+xml');
        avisar(t('svgListo'));
        return;
      }
      if (tipo === 'png') {
        Vista.exportarPNG().then(function (blob) {
          var url = URL.createObjectURL(blob);
          var enlace = document.createElement('a');
          enlace.href = url;
          enlace.download = 'analisis-posturas-creencias.png';
          document.body.appendChild(enlace);
          enlace.click();
          enlace.remove();
          global.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
          avisar(t('pngListo'));
        }, function () { avisar(t('exportaFallo')); });
      }
    }

    registrarMenu(dom.menuExportar, dom.btnExportar, 'data-export', exportar);
    // En captura y sobre pointerdown: el lienzo detiene la propagación de
    // algunos clics, y con `click` los menús se quedaban abiertos tras tocar
    // un control de las tarjetas.
    document.addEventListener('pointerdown', function (evento) {
      var dentro = evento.target && evento.target.closest
        && evento.target.closest('.menu-desplegable');
      if (!dentro) cerrarMenus();
    }, true);

    dom.btnIdioma.addEventListener('click', function () {
      I18n.alternar();
    });

    if (dom.btnMusica) {
      var wrapMusica = document.getElementById('musica-wrap');
      var ocultarVol = null;
      if (wrapMusica) {
        wrapMusica.addEventListener('mouseenter', function () {
          global.clearTimeout(ocultarVol);
          wrapMusica.classList.add('vol-abierto');
        });
        wrapMusica.addEventListener('mouseleave', function () {
          global.clearTimeout(ocultarVol);
          ocultarVol = global.setTimeout(function () {
            wrapMusica.classList.remove('vol-abierto');
          }, 380);
        });
      }
      dom.btnMusica.addEventListener('click', function () {
        if (!dom.audio) return;
        if (dom.audio.paused || dom.audio.muted) {
          dom.audio.muted = false;
          var p = dom.audio.play();
          if (p && p.catch) p.catch(function () { /* autoplay */ });
        } else {
          dom.audio.muted = true;
        }
        actualizarBotonMusica();
        dom.btnMusica.blur();
      });
    }
    if (dom.volMusica) {
      dom.volMusica.addEventListener('input', function () {
        if (!dom.audio) return;
        var pct = Number(dom.volMusica.value);
        dom.audio.volume = Math.max(0, Math.min(1, pct / 100));
        if (pct > 0 && dom.audio.muted) {
          dom.audio.muted = false;
          var p = dom.audio.play();
          if (p && p.catch) p.catch(function () { /* autoplay */ });
        }
        actualizarBotonMusica();
      });
    }

    dom.btnTema.addEventListener('click', function () {
      Estado.tema = Estado.tema === 'oscuro' ? 'claro' : 'oscuro';
      aplicarTema();
      Estado.emitir('tema');
    });

    dom.btnReiniciar.addEventListener('click', function () {
      var cuantas = Object.keys(Estado.respuestas).length;
      var cuantosAnclajes = Object.keys(Estado.fijados).length;
      var cuantosResaltados = Estado.resaltados.size;
      confirmar({
        titulo: t('reiniciarTitulo'),
        texto: t('reiniciarTexto', {
          respuestas: t(cuantas === 1 ? 'nRespuesta' : 'nRespuestas', { n: cuantas }),
          resaltados: t(cuantosResaltados === 1 ? 'nResaltado' : 'nResaltados', { n: cuantosResaltados }),
          anclajes: t(cuantosAnclajes === 1 ? 'nAnclaje' : 'nAnclajes', { n: cuantosAnclajes })
        }),
        aceptar: t('reiniciarAceptar')
      }).then(function (aceptado) {
        if (!aceptado) return;
        vaciarAportesLocales();
        Estado.olvidar();
        Estado.reiniciar();
        reconstruirModelo();
        historialRecorridos = [];
        if (Arbol.Cuestionario) Arbol.Cuestionario.reiniciarHistorial();
        if (Vista.nodosDOM) {
          Vista.nodosDOM.forEach(function (grupo) {
            grupo.classList.remove('resaltado');
            grupo.removeAttribute('data-firma');
          });
        }
        avisar('Árbol reiniciado.');
        global.setTimeout(function () { Vista.encuadrar(null, true); }, 340);
      });
    });

    dom.panelCerrar.addEventListener('click', cerrarPanel);

    Array.prototype.forEach.call(dom.pestanas, function (boton) {
      boton.addEventListener('click', function () {
        abrirPestana(boton.getAttribute('data-pestana'));
      });
    });

    registrarRedimensionPanel();

    if (dom.btnCompacto) {
      dom.btnCompacto.addEventListener('click', function () {
        Estado.compactoCreencias = !Estado.compactoCreencias;
        Estado.emitir('panel');
      });
    }

    dom.buscador.addEventListener('input', pintarListaCreencias);

    dom.fichaCreencias.addEventListener('click', function (evento) {
      var explorar = evento.target.closest
        ? evento.target.closest('[data-explorar-postura]') : null;
      if (explorar) {
        evento.stopPropagation();
        explorarPostura(explorar.getAttribute('data-explorar-postura'));
        return;
      }
      var filtrar = evento.target.closest
        ? evento.target.closest('[data-filtrar-posturas]') : null;
      if (filtrar) {
        evento.stopPropagation();
        filtrarPosturasDeTradicion(filtrar.getAttribute('data-filtrar-posturas'));
        return;
      }
      var fila = evento.target.closest ? evento.target.closest('[data-nodo]') : null;
      if (!fila) return;
      var nodoId = fila.getAttribute('data-nodo');
      Estado.pestana = 'creencias';
      Estado.seleccionado = nodoId;
      Estado.emitir('seleccion');
      Vista.encuadrarNodoYDescendientes(nodoId);
    });

    if (dom.btnExplorarTodas) {
      dom.btnExplorarTodas.addEventListener('click', explorarTodasPosturas);
    }

    dom.listaTradiciones.addEventListener('change', function (evento) {
      var nombre = evento.target.getAttribute('data-tradicion');
      if (nombre) alternarTradicion(nombre);
    });

    dom.listaPosturasSueltas.addEventListener('change', function (evento) {
      var pid = evento.target.getAttribute('data-postura');
      if (pid) alternarPosturaSuelta(pid);
    });

    dom.btnQuitarFiltroPosturas.addEventListener('click', function () {
      Estado.filtroPosturas = null;
      pintarListaCreencias();
    });

    dom.btnLimpiarCreencias.addEventListener('click', function () {
      limpiarSeleccionCreencias();
      Estado.emitir('creencias');
    });

    dom.btnIrComparar.addEventListener('click', function () {
      abrirPestana('comparar');
    });

    [dom.btnAnalizarDetalle, dom.btnAnalizarComparar, dom.pestanaAnalisis].forEach(function (boton) {
      if (boton) boton.addEventListener('click', function () { abrirPestana('analisis'); });
    });

    dom.cuerpoDetalle.addEventListener('click', function (evento) {
      var posturaChip = evento.target.closest ? evento.target.closest('[data-postura]') : null;
      if (posturaChip && !posturaChip.getAttribute('data-accion')) {
        pulsarPosturaFicha(posturaChip.getAttribute('data-postura'));
        return;
      }
      var etiqueta = evento.target.closest ? evento.target.closest('[data-tradicion]') : null;
      if (etiqueta && !etiqueta.getAttribute('data-accion')) {
        alternarTradicion(etiqueta.getAttribute('data-tradicion'));
        abrirPestana('creencias');
        return;
      }
      var accion = evento.target.closest ? evento.target.closest('[data-accion]') : null;
      if (!accion) return;
      aplicarEdicion(accion, dom.cuerpoDetalle);
    });

    dom.salidaComparar.addEventListener('click', function (evento) {
      var boton = evento.target.closest ? evento.target.closest('[data-plegar]') : null;
      if (!boton) return;
      var id = boton.getAttribute('data-plegar');
      plegados[id] = !plegados[id];
      pintarComparacion();
    });

    dom.chkDesacuerdos.addEventListener('change', function () {
      Estado.soloDesacuerdos = dom.chkDesacuerdos.checked;
      Estado.emitir('comparar');
    });

    dom.selProfundidad.addEventListener('change', function () {
      Estado.profundidad = Number(dom.selProfundidad.value) || 0;
      Estado.emitir('comparar');
    });

    dom.btnCopiar.addEventListener('click', function () {
      copiar(Busqueda.aTextoPlano(entradasComparacion, sujetosActuales));
    });

    dom.btnCSV.addEventListener('click', function () {
      descargar('razonamiento-posturas.csv',
        Busqueda.aCSV(entradasComparacion, sujetosActuales), 'text/csv');
      avisar('CSV generado.');
    });

    dom.btnJSON.addEventListener('click', function () {
      descargar('razonamiento-posturas.json',
        Busqueda.aJSON(entradasComparacion, sujetosActuales, Estado.datos), 'application/json');
      avisar('JSON generado.');
    });

    global.addEventListener('keydown', function (evento) {
      var enCampo = evento.target && /^(INPUT|TEXTAREA|SELECT)$/.test(evento.target.tagName);
      var esc = evento.key === 'Escape' || evento.key === 'Esc' || evento.code === 'Escape';
      var ctrlF = (evento.ctrlKey || evento.metaKey) && !evento.altKey && !evento.shiftKey
        && (evento.key === 'f' || evento.key === 'F');
      if (enCampo) {
        if (ctrlF && evento.target === dom.buscador) {
          evento.preventDefault();
          dom.buscador.select();
          return;
        }
        if (esc && Estado.panelAbierto && evento.target === dom.buscador) {
          evento.preventDefault();
          if (hayMenuAbierto()) cerrarMenus();
          else cerrarPanel();
        }
        return;
      }
      if (Arbol.EditMode && Arbol.EditMode.hayEnlacePadre && Arbol.EditMode.hayEnlacePadre()) {
        if (!esc) evento.preventDefault();
        return;
      }
      if (ctrlF) { evento.preventDefault(); buscarEnCreencias(); return; }
      if (Estado.divulgacion === 'edicion' && (evento.ctrlKey || evento.metaKey) && !evento.altKey) {
        var z = evento.key === 'z' || evento.key === 'Z';
        var y = evento.key === 'y' || evento.key === 'Y';
        if (z && evento.shiftKey) { evento.preventDefault(); rehacerEdicion(); return; }
        if (z) { evento.preventDefault(); deshacerEdicion(); return; }
        if (y && !evento.shiftKey) { evento.preventDefault(); rehacerEdicion(); return; }
      }
      if ((evento.ctrlKey || evento.metaKey) && !evento.altKey && !evento.shiftKey
        && (evento.key === 'ArrowLeft' || evento.key === 'ArrowRight')) {
        evento.preventDefault();
        var orden = ORDEN_DIVULGACION;
        var indice = orden.indexOf(Estado.divulgacion);
        if (indice < 0) indice = 0;
        if (evento.key === 'ArrowRight') {
          fijarRecorrido(orden[(indice + 1) % orden.length]);
        } else {
          fijarRecorrido(orden[(indice - 1 + orden.length) % orden.length]);
        }
        return;
      }
      if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
      var tecla = evento.key.toLowerCase();
      if (tecla === 'f') { Vista.encuadrar(null, true); }
      else if (tecla === 'r') { dom.btnReorganizar.click(); }
      else if (tecla === 'a') { ciclarDivulgacion(); }
      else if (tecla === 'c') { dom.btnCreencias.click(); }
      else if (tecla === 't') { dom.btnTema.click(); }
      else if (tecla === 'h' && Estado.resaltados.size) { dom.btnResaltados.click(); }
      else if (esc) {
        if (hayMenuAbierto()) cerrarMenus();
        else if (Estado.panelAbierto) cerrarPanel();
        else if (Estado.seleccionado) Estado.seleccionar(null);
      }
    });
  }

  /* --------------------------------------------------------- arranque ---- */

  function recogerDOM() {
    dom = {
      contador: document.getElementById('contador'),
      aviso: document.getElementById('aviso'),
      cargando: document.getElementById('cargando'),
      dialogo: document.getElementById('dialogo'),
      dialogoTitulo: document.getElementById('dialogo-titulo'),
      dialogoTexto: document.getElementById('dialogo-texto'),
      dialogoAceptar: document.getElementById('dialogo-aceptar'),
      dialogoCancelar: document.getElementById('dialogo-cancelar'),
      dialogoTercero: document.getElementById('dialogo-tercero'),
      panel: document.getElementById('panel'),
      panelCerrar: document.getElementById('panel-cerrar'),
      pestanas: document.querySelectorAll('.pestana'),
      cuerpos: document.querySelectorAll('.panel-cuerpo'),
      cuerpoDetalle: document.getElementById('cuerpo-detalle'),
      fichaDetalle: document.getElementById('ficha-detalle'),
      buscador: document.getElementById('buscador-tradiciones'),
      fichaCreencias: document.getElementById('ficha-creencias'),
      listaTradiciones: document.getElementById('lista-tradiciones'),
      listaPosturasSueltas: document.getElementById('lista-posturas-sueltas'),
      avisoFiltroPosturas: document.getElementById('aviso-filtro-posturas'),
      textoFiltroPosturas: document.getElementById('texto-filtro-posturas'),
      btnQuitarFiltroPosturas: document.getElementById('btn-quitar-filtro-posturas'),
      notaSinAfiliacion: document.getElementById('nota-sin-afiliacion'),
      notaReligionesInertes: document.getElementById('nota-religiones-inertes'),
      salidaComparar: document.getElementById('salida-comparar'),
      chkDesacuerdos: document.getElementById('chk-desacuerdos'),
      selProfundidad: document.getElementById('sel-profundidad'),
      btnAjustar: document.getElementById('btn-ajustar'),
      btnReorganizar: document.getElementById('btn-reorganizar'),
      menuRecorrido: document.getElementById('menu-recorrido'),
      btnRecorrido: document.getElementById('btn-recorrido'),
      recorridoSegmentos: document.querySelector('.recorrido-segmentos'),
      valorRecorrido: document.getElementById('valor-recorrido'),
      btnVolver: document.getElementById('btn-volver'),
      btnCreencias: document.getElementById('btn-creencias'),
      btnExportar: document.getElementById('btn-exportar'),
      menuExportar: document.getElementById('menu-exportar'),
      btnIdioma: document.getElementById('btn-idioma'),
      rotuloIdioma: document.getElementById('rotulo-idioma'),
      btnMusica: document.getElementById('btn-musica'),
      volMusica: document.getElementById('vol-musica'),
      audio: document.getElementById('audio-fondo'),
      btnTema: document.getElementById('btn-tema'),
      btnReiniciar: document.getElementById('btn-reiniciar'),
      btnResaltados: document.getElementById('btn-resaltados'),
      btnLimpiarResaltados: document.getElementById('btn-limpiar-resaltados'),
      conteoResaltados: document.getElementById('conteo-resaltados'),
      sepResaltados: document.getElementById('sep-resaltados'),
      sepExplorando: document.getElementById('sep-explorando'),
      avisoExplorando: document.getElementById('aviso-explorando'),
      textoExplorando: document.getElementById('texto-explorando'),
      btnCerrarExplorando: document.getElementById('btn-cerrar-explorando'),
      btnLimpiarCreencias: document.getElementById('btn-limpiar-creencias'),
      btnExplorarTodas: document.getElementById('btn-explorar-todas'),
      btnIrComparar: document.getElementById('btn-ir-comparar'),
      btnAnalizarDetalle: document.getElementById('btn-analizar-detalle'),
      btnAnalizarComparar: document.getElementById('btn-analizar-comparar'),
      cuerpoAnalisis: document.getElementById('cuerpo-analisis'),
      pestanaAnalisis: document.getElementById('pestana-analisis'),
      btnCompacto: document.getElementById('btn-compacto'),
      panelAsa: document.getElementById('panel-asa'),
      btnCopiar: document.getElementById('btn-copiar'),
      btnCSV: document.getElementById('btn-csv'),
      btnJSON: document.getElementById('btn-json')
    };
  }

  function mostrarError(error) {
    dom.cargando.classList.add('error');
    dom.cargando.querySelector('p').innerHTML =
      'No se pudieron cargar los datos del árbol.<br>'
      + escapar(error && error.message ? error.message : String(error)) + '<br><br>'
      + 'Genera el modelo desde la raíz del repositorio: en cmd <code>run</code>, '
      + 'en PowerShell <code>.\\run.ps1</code> (o doble clic en <code>run.cmd</code>).';
  }

  function iniciar(datos) {
    datosCanon = datos;
    /* Los cambios de edición viven en otra clave de localStorage y sobreviven
       a F5 / Ctrl+F5. Solo los borra el basurero (y «Descartar aportes»). */
    editsEstado = Edits.cargar();
    Estado.datos = Edits.aplicar(datosCanon, editsEstado);

    var lectura = Router.leer();
    // El recorrido (respuestas, resaltados, anclajes) también vive en
    // localStorage. `?limpio=1` lo salta para esta carga; no toca el árbol.
    var sinParametros = !global.location.search || global.location.search === '?';
    if (lectura.limpio || sinParametros) Estado.olvidar();
    else Estado.cargar();

    var aplicado = Router.aplicar(lectura, Estado);
    /* El grafo depende del recorrido: en edición los ejes van siempre sueltos.
       Hay que construirlo DESPUÉS de restaurar divulgacion, no antes. */
    Estado.grafo = grafoDeEstado();
    Estado.sanear();
    // «Comparar» no es una pestaña de entrada: se llega a ella desde el panel.
    // Una sesión guardada ahí (o un enlace con vista=lista) abre en «Creencias».
    if (Estado.pestana === 'comparar' || !Estado.pestana) Estado.pestana = 'creencias';
    Estado.vista = 'grafo';
    aplicarTema();

    listaTradiciones = Busqueda.listaTradiciones(datos);
    listaPosturasSueltas = Busqueda.listaPosturasSueltas(datos, Estado.grafo);

    if (Arbol.Cuestionario) {
      Arbol.Cuestionario.montar({
        estado: Estado,
        fijarRecorrido: fijarRecorrido,
        verPreguntaEnArbol: verPreguntaEnArbol,
        explorarEnArbol: explorarSujetoEnArbol,
        abrirPreguntaEnEdicion: abrirPreguntaEnEdicion,
        urlMDRender: urlMDRender,
        pintarDefiniciones: pintarDefinicionesEn,
        abrirAnalisis: abrirAnalisisDePregunta,
        alMostrarPregunta: alMostrarPreguntaCuestionario
      });
    }

    // Un enlace compartido que nombra creencias debe abrir su ficha.
    if ((lectura.tradiciones || lectura.posturas) && Estado.modo === 'explorador') {
      Estado.panelAbierto = true;
      Estado.pestana = 'creencias';
    }

    dom.chkDesacuerdos.checked = Estado.soloDesacuerdos;
    dom.selProfundidad.value = String(Estado.profundidad || 0);

    Vista.iniciar({
      alResponder: function (preguntaId, clave) {
        Estado.responder(preguntaId, clave);
        seguirNodosTrasAbrir(idsAbiertosPorRespuesta(preguntaId, clave));
      },
      alBorrar: pedirPoda,
      alExpandir: function (nodoId) {
        volcarCampoActivo();
        Estado.alternarExpandido(nodoId);
        if (Estado.expandidos.has(nodoId)) {
          global.setTimeout(function () {
            Vista.encuadrarNodoYDescendientes(nodoId, true);
          }, 340);
        }
      },
      alExpandirTodo: function (nodoId) {
        volcarCampoActivo();
        Estado.alternarExpandidoTotal(nodoId);
        if (Estado.expandidos.has(nodoId)) {
          global.setTimeout(function () {
            Vista.encuadrarNodoYDescendientes(nodoId, true);
          }, 340);
        }
      },
      alSeleccionar: function (nodoId) {
        if (nodoId && !Estado.grafo.nodos.has(nodoId)) return;
        var nodo = nodoId ? Estado.grafo.nodos.get(nodoId) : null;
        if (nodo) preseleccionarPosturaEnCreencias(nodo);
        else soltarCreenciasDeNodo();
        Estado.seleccionar(nodoId);
      },
      /* El doble clic solo abre el detalle: no marca tradiciones ni posturas en
         Creencias (eso iluminaba sus caminos y cambiaba la pregunta del
         Cuestionario). */
      alDobleClic: function (nodoId) {
        if (nodoId && !Estado.grafo.nodos.has(nodoId)) return;
        Estado.marcarPorClic(nodoId);
        Estado.panelAbierto = true;
        Estado.pestana = 'detalle';
        Estado.vista = 'grafo';
        Estado.emitir('seleccion');
        Vista.centrarEnNodo(nodoId);
      },
      alResaltar: function (nodoId) { Estado.alternarResaltado(nodoId); },
      alFijar: function (nodoId, punto) {
        if (Estado.divulgacion === 'edicion') {
          conHistorial(function () { Estado.fijar(nodoId, punto); });
        } else {
          Estado.fijar(nodoId, punto);
        }
      },
      alDesanclar: function (nodoId) {
        if (Estado.divulgacion === 'edicion') {
          conHistorial(function () { Estado.desanclar(nodoId); });
        } else {
          Estado.desanclar(nodoId);
        }
        avisar('Nodo devuelto a su posición automática.');
      },
      alCambiarCamara: function (camara) { Estado.camara = camara; },
      alCrearControl: crearDesdeControl,
      alReenganchar: reengancharDesdeVista,
      alDesconectar: desconectarDesdeVista,
      alIniciarConvergencia: iniciarConvergencia,
      alCopiarEje: copiarEjeDesdeVista,
      alQuitarEje: quitarEjeDesdeVista,
      alRedimensionar: redimensionarNodoEdicion,
      alBorrarNodoEdicion: borrarNodoEdicion,
      alAgregarCampo: agregarCampoEdicion,
      tooltipHTML: tooltipDeNodo,
      tooltipControl: tooltipDeControl,
      alPintarTooltip: pintarDefinicionesEn,
      margenDerecho: function () {
        return Estado.panelAbierto ? dom.panel.getBoundingClientRect().width + 34 : 40;
      }
    });

    Estado.suscribir(function (motivo) {
      if (motivo === 'respuesta' || motivo === 'divulgacion') {
        sincronizarHojasRecorrido();
      }
      pedirRefresco();
    });
    var recargaIdioma = null;
    I18n.suscribir(function () {
      I18n.aplicarDOM();
      actualizarRotuloIdioma();
      Layout.limpiarCache();
      global.clearTimeout(recargaIdioma);
      recargaIdioma = global.setTimeout(function () {
        refrescar();
      }, 40);
    });
    sincronizarAltoBarra();
    global.addEventListener('resize', sincronizarAltoBarra);
    registrarEventos();
    registrarEventosEdicion();

    sincronizarHojasRecorrido();
    refrescar();
    arrancarMusica();

    // La URL manda sobre localStorage, y localStorage sobre el encuadre inicial.
    if (lectura.camara || (Estado.camaraRestaurada && !aplicado.huboCambio)) {
      Vista.fijarCamara(Estado.camara);
    } else {
      Vista.encuadrar(null, false);
    }

    dom.cargando.classList.add('oculto');
  }

  document.addEventListener('DOMContentLoaded', function () {
    recogerDOM();
    I18n.iniciar();
    Definiciones.iniciar();
    actualizarRotuloIdioma();
    lanzarBienvenida();
    cargarDatos().then(iniciar, mostrarError);
  });

})(window);
