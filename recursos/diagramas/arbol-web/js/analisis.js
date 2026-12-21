/* Análisis profundo: panel de estudio con el documento de análisis de la
   pregunta o postura (Markdown), su Argdown (vista HTML, con el código a un
   clic) y su diagrama.

   Especificación: specs/analisis-profundo/analisis-profundo.md
   Diseño: specs/analisis-profundo/diseno.md (§5)

   Datos (generados por scripts/argdown_analisis.py):
   - window.__ARBOL_ARGDOWN__ = { ruta: { es: {fuente, resaltado, html, svg}, en: {…} } }
   - window.__ARBOL_NOTAS_EN__ = { ruta: markdown en inglés } (lo lee markdown.js)

   El mismo componente se pinta en el panel del árbol y en el modo
   Cuestionario. Solo se reconstruye cuando cambia lo que muestra (sujeto,
   documento, forma o idioma), para conservar la lectura y el zoom del
   diagrama entre refrescos del árbol. */

(function (global) {
  'use strict';

  var Arbol = global.Arbol || (global.Arbol = {});

  var CARPETAS_ANALISIS = ['apologética/', 'dialéctica/'];
  var URL_APORTAR = 'https://docs.google.com/document/d/1LxyofZ2BeOeSJShwQvTTopcj7No_c8sHXRQzJ4nqI7g/edit';
  var FORMAS = ['markdown', 'argdown', 'diagrama'];
  /* Umbrales del zoom que revela, en px de letra en pantalla. Altos a propósito:
     el texto completo aparece solo cuando ya se lee cómodo (pide más zoom). */
  var LETRA_REVELA_MIN = 13;   // desde aquí empieza a aparecer el texto completo
  var LETRA_REVELA_MAX = 16;   // desde aquí ya solo se ve el texto completo
  var LETRA_LEGIBLE = 18;      // tamaño al que lleva el clic en un nodo
  var LETRA_ZOOM_MAXIMO = 24;  // el zoom máximo deja la letra más chica al menos así

  function t(clave, vars) {
    return Arbol.I18n ? Arbol.I18n.t(clave, vars) : clave;
  }

  function idioma() {
    return Arbol.I18n && Arbol.I18n.idioma === 'en' ? 'en' : 'es';
  }

  function escapar(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizarRuta(ruta) {
    var r = String(ruta || '').replace(/\\/g, '/');
    return r.normalize ? r.normalize('NFC') : r;
  }

  function sinAcentos(texto) {
    var s = String(texto || '');
    return s.normalize ? s.normalize('NFD').replace(/[̀-ͯ]/g, '') : s;
  }

  /* ------------------------------------------------------ clasificación -- */

  /* Un documento de análisis vive en apologética/ o dialéctica/ y no es una
     plantilla; el resto (p. ej. recursos/definiciones) es recurso alterno. */
  /* Las plantillas del proceso de análisis no son ni análisis ni recurso. */
  function esPlantilla(enlace) {
    var normal = sinAcentos(normalizarRuta(enlace && enlace.vault_path)).toLowerCase();
    var nombre = normal.split('/').pop();
    return normal.indexOf('procesos analisis de doctrinas') >= 0
      || nombre.indexOf('copy of plantilla') === 0;
  }

  function esAnalisis(enlace) {
    var ruta = normalizarRuta(enlace && enlace.vault_path);
    if (!ruta || esPlantilla(enlace)) return false;
    return CARPETAS_ANALISIS.some(function (carpeta) {
      return ruta.indexOf(carpeta.normalize ? carpeta.normalize('NFC') : carpeta) === 0;
    });
  }

  function claveEnlace(enlace) {
    return (enlace && (enlace.vault_path || enlace.href || enlace.target || enlace.label)) || '';
  }

  function clasificar(enlaces) {
    var vistos = {};
    var salida = { analisis: [], recursos: [] };
    (enlaces || []).forEach(function (enlace) {
      var clave = claveEnlace(enlace);
      if (!clave || vistos[clave] || esPlantilla(enlace)) return;
      vistos[clave] = true;
      (esAnalisis(enlace) ? salida.analisis : salida.recursos).push(enlace);
    });
    return salida;
  }

  /* ------------------------------------------------------------ sujetos -- */

  function textoPregunta(pregunta) {
    if (!pregunta) return '';
    var dato = Arbol.I18n && Arbol.I18n.dato ? Arbol.I18n.dato.bind(Arbol.I18n) : function (_, o) { return o; };
    return dato('q.' + pregunta.id + '.formal', pregunta.formal_text || pregunta.colloquial_hint || '');
  }

  function rotuloPostura(postura) {
    if (Arbol.Layout && Arbol.Layout.rotuloPostura) return Arbol.Layout.rotuloPostura(postura);
    return (postura && postura.label) || '';
  }

  /* Sujeto de estudio: lo que se analiza y sus documentos vinculados. */
  function sujetoDeNodo(nodo) {
    if (!nodo) return null;
    var enlaces = [];
    var titulo = '';
    var id = nodo.id;
    if (nodo.postura && !nodo.postura.is_root) {
      titulo = rotuloPostura(nodo.postura);
      enlaces = enlaces.concat(nodo.postura.wikilinks || []);
    }
    if (nodo.pregunta) {
      if (!titulo) titulo = textoPregunta(nodo.pregunta);
      enlaces = enlaces.concat(nodo.pregunta.wikilinks || []);
    }
    var posturaId = nodo.postura && !nodo.postura.is_root ? nodo.posturaId : null;
    var eventos = [];
    [nodo.postura && !nodo.postura.is_root ? nodo.postura : null, nodo.pregunta].forEach(function (item) {
      ((item && item.timeline_events) || []).forEach(function (e) {
        if (eventos.indexOf(e) < 0) eventos.push(e);
      });
    });
    return { id: 'nodo:' + id, titulo: titulo, enlaces: enlaces, posturaId: posturaId, eventos: eventos };
  }

  /* Disyuntiva de la que sale una postura (RF-25): la pregunta que la tiene como
     respuesta; si esa no tiene documento de análisis, la pregunta ancestro más
     cercana que sí tenga. Búsqueda a lo ancho hacia arriba en los datos. */
  function preguntaPadreConAnalisis(datos, posturaId) {
    if (!datos || !posturaId) return null;
    var preguntas = datos.questions || {};
    var porDestino = {};
    Object.keys(preguntas).forEach(function (qid) {
      (preguntas[qid].answers || []).forEach(function (r) {
        (porDestino[r.target_posture_id] = porDestino[r.target_posture_id] || []).push(qid);
      });
    });
    var vistas = {};
    var nivel = [posturaId];
    for (var paso = 0; paso < 40 && nivel.length; paso++) {
      var qids = [];
      nivel.forEach(function (pid) {
        (porDestino[pid] || []).forEach(function (qid) {
          if (!vistas[qid]) { vistas[qid] = true; qids.push(qid); }
        });
      });
      qids.sort(function (a, b) { return Number(a.slice(1)) - Number(b.slice(1)); });
      for (var i = 0; i < qids.length; i++) {
        if (clasificar(preguntas[qids[i]].wikilinks || []).analisis.length) return preguntas[qids[i]];
      }
      nivel = [];
      qids.forEach(function (qid) { nivel = nivel.concat(preguntas[qid].origin_posture_ids || []); });
    }
    return null;
  }

  function sujetoDePregunta(pregunta) {
    if (!pregunta) return null;
    return {
      id: 'pregunta:' + pregunta.id,
      titulo: textoPregunta(pregunta),
      enlaces: pregunta.wikilinks || [],
      eventos: pregunta.timeline_events || []
    };
  }

  /* ------------------------------------------------------------- datos ---- */

  function argdownDe(enlace) {
    var bolsa = global.__ARBOL_ARGDOWN__;
    var ruta = enlace && enlace.vault_path;
    if (!bolsa || !ruta) return null;
    var entrada = bolsa[ruta] || bolsa[normalizarRuta(ruta)];
    if (!entrada) return null;
    return entrada[idioma()] || entrada.es || null;
  }

  function tieneIngles(enlace) {
    var bolsa = global.__ARBOL_NOTAS_EN__;
    return !!(bolsa && enlace && typeof bolsa[enlace.vault_path] === 'string');
  }

  function urlBase(markdown) {
    var m = /\[Base\]\((https?:\/\/[^)\s]+)\)/.exec(String(markdown || ''));
    return m ? m[1] : null;
  }

  function nombreDocumento(enlace) {
    if (enlace.label) return enlace.label;
    var ruta = String(enlace.vault_path || enlace.href || enlace.target || '');
    return ruta.split('/').pop().replace(/\.md$/i, '') || t('mdDocumento');
  }

  /* -------------------------------------------------------- diagrama ------ */

  /* Mover y hacer zoom en el SVG del mapa sin tocar el árbol: se cambia el
     viewBox del propio SVG. */
  /* Texto que nunca se sale de su caja (RF-27). Graphviz midió el texto con la
     fuente de la PC que generó el diagrama; otro dispositivo puede no tenerla y
     usar una más ancha (en Android, Georgia se cambia por Noto Serif). Aquí se
     mide con la fuente real del navegador: cada renglón del título se centra
     en la caja y, si no cabe, todo el texto del nodo se reduce en la misma
     proporción. Igual con el texto completo del zoom que revela. */
  var MARGEN_TEXTO = 7;   // margen interior, en unidades del SVG
  function ajustarTextos(svg) {
    Array.prototype.forEach.call(svg.querySelectorAll('g.node'), function (nodo) {
      var forma = nodo.querySelector('path, polygon, ellipse, rect');
      if (!forma || !forma.getBBox) return;
      var marco;
      try { marco = forma.getBBox(); } catch (error) { return; }
      if (!marco.width) return;
      var util = marco.width - 2 * MARGEN_TEXTO;
      var centro = marco.x + marco.width / 2;
      var bloque = nodo.querySelector('.ap-n-texto');
      var titulos = Array.prototype.filter.call(nodo.querySelectorAll('text'), function (t) {
        return !bloque || !bloque.contains(t);
      });
      ajustarGrupo(titulos, util, centro, true);
      if (bloque) {
        // Los renglones están en coordenadas del grupo, reducido por data-escala.
        var escala = parseFloat(bloque.getAttribute('data-escala')) || 1;
        var lineas = Array.prototype.slice.call(bloque.querySelectorAll('text'));
        var f = ajustarGrupo(lineas, util / escala, centro, false);
        if (f < 1) {
          var tam = parseFloat(bloque.getAttribute('data-tam')) || 0;
          bloque.setAttribute('data-tam', (tam * f).toFixed(2));
        }
      }
    });
  }
  function ajustarGrupo(textos, util, centro, centrar) {
    if (!textos.length || util <= 0) return 1;
    var maximo = 0;
    textos.forEach(function (t) {
      try { maximo = Math.max(maximo, t.getComputedTextLength()); } catch (error) { /* nada */ }
    });
    var factor = maximo > util ? util / maximo : 1;
    textos.forEach(function (t) {
      if (centrar) {
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('x', centro.toFixed(2));
      }
      if (factor < 1) {
        var tam = parseFloat(t.getAttribute('font-size')) || 12;
        t.setAttribute('font-size', (tam * factor).toFixed(2));
      }
    });
    return factor;
  }

  function montarMapa(caja, svgTexto) {
    caja.innerHTML = '<div class="ap-mapa-lienzo">' + svgTexto + '</div>'
      + '<div class="ap-mapa-controles">'
      + '<button type="button" data-zoom="mas" title="' + escapar(t('apZoomMas')) + '">+</button>'
      + '<button type="button" data-zoom="menos" title="' + escapar(t('apZoomMenos')) + '">−</button>'
      + '<button type="button" data-zoom="ajustar" title="' + escapar(t('apZoomAjustar')) + '">⤾</button>'
      + '</div>';
    var lienzo = caja.querySelector('.ap-mapa-lienzo');
    var svg = lienzo.querySelector('svg');
    if (!svg) return;
    var base = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    if (base.length !== 4 || base.some(isNaN)) {
      var bb = svg.getBBox ? svg.getBBox() : { x: 0, y: 0, width: 800, height: 600 };
      base = [bb.x, bb.y, bb.width, bb.height];
    }
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    var vista = base.slice();
    var grafo = svg.querySelector('g.graph') || svg;
    // Se mide con zoom de lectura: de lejos el navegador redondea el texto de
    // menos de 1 px en pantalla y lo mide más ancho de lo que es.
    svg.setAttribute('viewBox', [base[0], base[1], base[2] / 40, base[3] / 40].join(' '));
    ajustarTextos(svg);
    svg.setAttribute('viewBox', base.join(' '));
    var revelables = [];
    Array.prototype.forEach.call(svg.querySelectorAll('g.node.ap-revela'), function (nodo) {
      var texto = nodo.querySelector('.ap-n-texto');
      var titulo = nodo.querySelector('.ap-n-titulo');
      var tam = texto ? parseFloat(texto.getAttribute('data-tam')) || 0 : 0;
      if (tam && titulo) revelables.push({ tam: tam, titulo: titulo, texto: texto });
    });
    var revelarPendiente = false;
    var tamMinimo = revelables.reduce(function (m, r) { return Math.min(m, r.tam); }, Infinity);

    /* Ancho mínimo del viewBox (zoom máximo): base/80, o más cerca si hace
       falta para que la letra más chica llegue a LETRA_ZOOM_MAXIMO px.
       k·ancho es constante para un tamaño de lienzo dado. */
    function anchoMinimo() {
      var limite = base[2] / 80;
      if (!isFinite(tamMinimo)) return limite;
      var necesario = pixelesPorUnidad() * vista[2] * tamMinimo / LETRA_ZOOM_MAXIMO;
      return necesario > 0 ? Math.min(limite, necesario) : limite;
    }

    /* Zoom que revela (RF-20): cada nodo muestra su texto completo cuando, al
       zoom actual, su letra se vería de al menos LETRA_REVELA_MIN px en
       pantalla, y del todo desde LETRA_REVELA_MAX; entre ambos, mezcla. */
    function pixelesPorUnidad() {
      var m = grafo.getScreenCTM ? grafo.getScreenCTM() : null;
      return m ? Math.abs(m.a) : 1;
    }
    function revelar() {
      revelarPendiente = false;
      var k = pixelesPorUnidad();
      revelables.forEach(function (r) {
        var px = r.tam * k;
        var t = Math.max(0, Math.min(1, (px - LETRA_REVELA_MIN) / (LETRA_REVELA_MAX - LETRA_REVELA_MIN)));
        r.texto.style.opacity = String(t);
        r.titulo.style.opacity = String(1 - t);
      });
    }
    function pedirRevelar() {
      if (revelarPendiente) return;
      revelarPendiente = true;
      global.requestAnimationFrame(revelar);
    }

    function aplicar() {
      svg.setAttribute('viewBox', vista.join(' '));
      pedirRevelar();
    }

    /* Clic en un nodo (RF-21): lo centra y acerca hasta que su texto completo
       se lea (LETRA_LEGIBLE px); un nodo sin texto aparte solo se centra. */
    var animacion = null;
    function enfocarNodo(nodo) {
      var rect = svg.getBoundingClientRect();
      var cajaNodo = nodo.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var s = Math.min(rect.width / vista[2], rect.height / vista[3]);
      var offX = (rect.width - vista[2] * s) / 2;
      var offY = (rect.height - vista[3] * s) / 2;
      var cx = vista[0] + (cajaNodo.left + cajaNodo.width / 2 - rect.left - offX) / s;
      var cy = vista[1] + (cajaNodo.top + cajaNodo.height / 2 - rect.top - offY) / s;
      var k = pixelesPorUnidad();
      var bloque = nodo.querySelector('.ap-n-texto');
      var tam = bloque ? parseFloat(bloque.getAttribute('data-tam')) || 0 : 0;
      var kObjetivo = tam ? LETRA_LEGIBLE / tam : Math.max(k, 1);
      var razon = k / kObjetivo;
      var ancho = Math.max(anchoMinimo(), Math.min(base[2] * 4, vista[2] * razon));
      razon = ancho / vista[2];
      var destino = [cx - ancho / 2, cy - vista[3] * razon / 2, ancho, vista[3] * razon];
      animarHacia(destino);
    }
    function animarHacia(destino) {
      if (animacion) global.cancelAnimationFrame(animacion);
      var reducir = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reducir) {
        vista = destino;
        aplicar();
        return;
      }
      var origen = vista.slice();
      var inicio = null;
      var duracion = 380;
      function paso(ahora) {
        if (inicio === null) inicio = ahora;
        var p = Math.min(1, (ahora - inicio) / duracion);
        var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        vista = origen.map(function (v, i) { return v + (destino[i] - v) * e; });
        svg.setAttribute('viewBox', vista.join(' '));
        revelar();
        animacion = p < 1 ? global.requestAnimationFrame(paso) : null;
      }
      animacion = global.requestAnimationFrame(paso);
    }
    function zoom(factor, cx, cy) {
      var rect = svg.getBoundingClientRect();
      var px = rect.width ? (cx - rect.left) / rect.width : 0.5;
      var py = rect.height ? (cy - rect.top) / rect.height : 0.5;
      if (animacion) { global.cancelAnimationFrame(animacion); animacion = null; }
      var ancho = Math.max(anchoMinimo(), Math.min(base[2] * 4, vista[2] * factor));
      var real = ancho / vista[2];
      var alto = vista[3] * real;
      vista[0] += (vista[2] - ancho) * px;
      vista[1] += (vista[3] - alto) * py;
      vista[2] = ancho;
      vista[3] = alto;
      aplicar();
    }
    function centro() {
      var rect = svg.getBoundingClientRect();
      return [rect.left + rect.width / 2, rect.top + rect.height / 2];
    }

    lienzo.addEventListener('wheel', function (evento) {
      evento.preventDefault();
      zoom(evento.deltaY > 0 ? 1.15 : 1 / 1.15, evento.clientX, evento.clientY);
    }, { passive: false });

    /* Punteros: un dedo o el ratón arrastran; dos dedos hacen zoom centrado en
       su punto medio (y arrastran a la vez); doble toque fuera de un nodo
       ajusta. `touch-action: none` en el lienzo evita que el navegador tome
       el gesto. */
    var punteros = new Map();
    var arrastre = null;
    var pellizco = null;
    var movido = false;
    var ultimoToque = null;
    function iniciarArrastre(x, y, nodo) {
      arrastre = { x: x, y: y, vista: vista.slice(), nodo: nodo || null };
    }
    function iniciarPellizco() {
      var p = Array.from(punteros.values());
      pellizco = {
        distancia: Math.max(1, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)),
        cx: (p[0].x + p[1].x) / 2,
        cy: (p[0].y + p[1].y) / 2,
        vista: vista.slice()
      };
    }
    lienzo.addEventListener('pointerdown', function (evento) {
      if (evento.pointerType === 'mouse' && evento.button !== 0) return;
      // Arrastrar no debe empezar una selección de texto en el SVG.
      evento.preventDefault();
      var seleccion = global.getSelection ? global.getSelection() : null;
      if (seleccion && seleccion.rangeCount) seleccion.removeAllRanges();
      if (animacion) { global.cancelAnimationFrame(animacion); animacion = null; }
      punteros.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
      try { lienzo.setPointerCapture(evento.pointerId); } catch (error) { /* nada */ }
      if (punteros.size === 1) {
        movido = false;
        iniciarArrastre(evento.clientX, evento.clientY,
          evento.target.closest ? evento.target.closest('g.node') : null);
        lienzo.classList.add('arrastrando');
      } else if (punteros.size === 2) {
        movido = true;   // un pellizco nunca cuenta como toque en un nodo
        arrastre = null;
        iniciarPellizco();
      }
    });
    lienzo.addEventListener('pointermove', function (evento) {
      if (!punteros.has(evento.pointerId)) return;
      punteros.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
      var rect = svg.getBoundingClientRect();
      if (pellizco && punteros.size >= 2) {
        var p = Array.from(punteros.values());
        var distancia = Math.max(1, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y));
        var cx = (p[0].x + p[1].x) / 2;
        var cy = (p[0].y + p[1].y) / 2;
        var v = pellizco.vista;
        var s0 = Math.min((rect.width || 1) / v[2], (rect.height || 1) / v[3]);
        var offX = (rect.width - v[2] * s0) / 2;
        var offY = (rect.height - v[3] * s0) / 2;
        // Punto del dibujo bajo el punto medio inicial de los dos dedos.
        var gx = v[0] + (pellizco.cx - rect.left - offX) / s0;
        var gy = v[1] + (pellizco.cy - rect.top - offY) / s0;
        var ancho = Math.max(anchoMinimo(), Math.min(base[2] * 4, v[2] * pellizco.distancia / distancia));
        var razon = ancho / v[2];
        var alto = v[3] * razon;
        // Al escalar ancho y alto por igual, los márgenes de «meet» no cambian.
        var s1 = s0 / razon;
        // Ese punto queda bajo el punto medio actual.
        vista = [gx - (cx - rect.left - offX) / s1, gy - (cy - rect.top - offY) / s1, ancho, alto];
        aplicar();
        return;
      }
      if (!arrastre) return;
      if (Math.abs(evento.clientX - arrastre.x) + Math.abs(evento.clientY - arrastre.y) > 6) movido = true;
      if (!movido) return;
      var escala = Math.max(arrastre.vista[2] / (rect.width || 1), arrastre.vista[3] / (rect.height || 1));
      vista[0] = arrastre.vista[0] - (evento.clientX - arrastre.x) * escala;
      vista[1] = arrastre.vista[1] - (evento.clientY - arrastre.y) * escala;
      aplicar();
    });
    function soltarPuntero(evento) {
      punteros.delete(evento.pointerId);
      if (punteros.size === 1) {
        // De dos dedos a uno: sigue arrastrando desde donde quedó, sin saltos.
        pellizco = null;
        var resto = Array.from(punteros.values())[0];
        iniciarArrastre(resto.x, resto.y, null);
        return false;
      }
      if (punteros.size === 0) {
        pellizco = null;
        lienzo.classList.remove('arrastrando');
        return true;
      }
      return false;
    }
    lienzo.addEventListener('pointerup', function (evento) {
      var nodo = arrastre && !movido ? arrastre.nodo : null;
      var tocoSinMover = arrastre && !movido;
      var terminado = soltarPuntero(evento);
      if (!terminado) return;
      arrastre = null;
      if (!tocoSinMover) return;
      if (nodo) { ultimoToque = null; enfocarNodo(nodo); return; }
      // Doble toque (táctil) fuera de un nodo: ajustar a la vista.
      if (evento.pointerType !== 'mouse') {
        var ahora = Date.now();
        if (ultimoToque && ahora - ultimoToque.t < 320
            && Math.abs(evento.clientX - ultimoToque.x) + Math.abs(evento.clientY - ultimoToque.y) < 30) {
          ultimoToque = null;
          animarHacia(base.slice());
          return;
        }
        ultimoToque = { t: ahora, x: evento.clientX, y: evento.clientY };
      }
    });
    lienzo.addEventListener('pointercancel', function (evento) {
      if (soltarPuntero(evento)) arrastre = null;
    });
    lienzo.addEventListener('dblclick', function (evento) {
      if (evento.target.closest && evento.target.closest('g.node')) return;
      animarHacia(base.slice());
    });

    caja.querySelector('.ap-mapa-controles').addEventListener('click', function (evento) {
      var boton = evento.target.closest ? evento.target.closest('[data-zoom]') : null;
      if (!boton) return;
      var c = centro();
      var accion = boton.getAttribute('data-zoom');
      if (accion === 'mas') zoom(1 / 1.3, c[0], c[1]);
      else if (accion === 'menos') zoom(1.3, c[0], c[1]);
      else animarHacia(base.slice());
    });
    // Ensanchar o contraer el panel cambia el zoom efectivo de cada nodo.
    if (global.ResizeObserver) new global.ResizeObserver(pedirRevelar).observe(lienzo);
    aplicar();
  }

  /* ------------------------------------------------------------- pintar --- */

  function estadoVista(estado) {
    var forma = FORMAS.indexOf(estado.analisisForma) >= 0 ? estado.analisisForma : 'markdown';
    return { forma: forma, doc: estado.analisisDoc || null };
  }

  function cabecera(ctx) {
    var ampliado = !!ctx.estado.analisisAmpliado;
    return '<header class="ap-cabecera">'
      + '<button type="button" class="mini-boton ap-volver" data-ap="contraer" title="'
      + escapar(t(ctx.enCuestionario ? 'apCerrarTitle' : 'apVolverArbolTitle')) + '">'
      + escapar(t(ctx.enCuestionario ? 'apCerrar' : 'apVolverArbol')) + '</button>'
      + '<span class="ap-rotulo">' + escapar(t('analisis')) + '</span>'
      + '<button type="button" class="mini-boton icono-solo ap-ampliar" data-ap="ampliar" aria-pressed="'
      + (ampliado ? 'true' : 'false') + '" title="' + escapar(t(ampliado ? 'apReducir' : 'apAmpliar')) + '">'
      + (ampliado ? '⤡' : '⤢') + '</button>'
      + '</header>';
  }

  function avisoAportar(texto, url, rotulo) {
    return '<div class="ap-aviso"><p>' + escapar(texto) + '</p>'
      + '<a class="ap-aportar" href="' + escapar(url) + '" target="_blank" rel="noopener noreferrer">'
      + escapar(rotulo) + ' ↗</a></div>';
  }

  function recursosHtml(recursos, sujeto) {
    var html = eventosHtml(sujeto);
    if (!recursos.length || !Arbol.Markdown || !Arbol.Markdown.tarjeta) return html;
    return html + '<details class="ap-recursos">'
      + '<summary>' + escapar(t('apRecursos')) + ' (' + recursos.length + ')</summary>'
      + recursos.map(function (enlace) { return Arbol.Markdown.tarjeta(enlace); }).join('')
      + '</details>';
  }

  /* «En la línea del tiempo»: eventos ligados con `{ [[evento:<id>]] }`. Sus
     datos vienen de datos/eventos-timeline.cache.js (scripts/eventos_timeline.py);
     un id que no está en el caché no se muestra (el script ya avisó). */
  function eventosHtml(sujeto) {
    var cache = window.__ARBOL_EVENTOS_TIMELINE__ || {};
    var lang = idioma() === 'en' ? 'en' : 'es';
    var eventos = ((sujeto && sujeto.eventos) || []).map(function (id) { return cache[id]; }).filter(Boolean);
    if (!eventos.length) return '';
    return '<section class="ap-eventos">'
      + '<h3 class="ap-eventos-titulo">' + escapar(t('apLineaTiempo')) + '</h3>'
      + eventos.map(function (e) {
        var txt = e[lang] || e.es || {};
        var url = e.url + (lang === 'en' ? '&lang=en' : '');
        return '<article class="ap-evento">'
          + '<div class="ap-evento-anio">' + escapar(e.year || '') + '</div>'
          + '<div class="ap-evento-cuerpo"><h4>' + escapar(txt.title || '') + '</h4>'
          + (txt.short ? '<p>' + escapar(txt.short) + '</p>' : '')
          + '<a class="mini-boton ap-evento-ir" href="' + escapar(url) + '" target="_blank" rel="noopener noreferrer">'
          + escapar(t('apVerEnLinea')) + ' ↗</a></div></article>';
      }).join('')
      + '</section>';
  }

  /* Pinta el panel de estudio en `contenedor` para `sujeto`.
     ctx: { estado, enCuestionario, alAccion(accion) } */
  function pintar(contenedor, sujeto, ctx) {
    if (!contenedor) return;
    var estado = ctx.estado;
    var vista = estadoVista(estado);
    contenedor._apCtx = ctx;
    contenedor._apSujeto = sujeto;
    // Desvío a la disyuntiva padre (RF-26): vale mientras siga la misma postura.
    var desvio = contenedor._apDesvio;
    if (desvio && (!sujeto || desvio.origen !== sujeto.id)) desvio = contenedor._apDesvio = null;
    var origen = null;
    var padre = null;
    if (desvio) {
      origen = sujeto;
      sujeto = sujetoDePregunta(estado.datos.questions[desvio.qid]);
    } else if (sujeto && sujeto.posturaId) {
      padre = preguntaPadreConAnalisis(estado.datos, sujeto.posturaId);
    }
    var docs = sujeto ? clasificar(sujeto.enlaces) : { analisis: [], recursos: [] };
    var doc = docs.analisis.filter(function (e) { return claveEnlace(e) === vista.doc; })[0]
      || docs.analisis[0] || null;
    var firma = [sujeto ? sujeto.id : '', sujeto ? sujeto.titulo : '', doc ? claveEnlace(doc) : '',
      vista.forma, idioma(), !!estado.analisisAmpliado, !!ctx.enCuestionario,
      docs.analisis.length, docs.recursos.length, origen ? origen.id : '', padre ? padre.id : '',
      !!estado.analisisVerCodigo, sujeto ? (sujeto.eventos || []).join(',') : ''].join('|');
    if (contenedor.getAttribute('data-ap-firma') === firma) return;
    contenedor.setAttribute('data-ap-firma', firma);

    var html = '<div class="ap">' + cabecera(ctx);
    if (origen) {
      html += '<div class="ap-origen"><button type="button" class="mini-boton ap-volver-postura" data-ap="volver-postura">'
        + escapar(t('apVolverPostura', { p: origen.titulo })) + '</button></div>';
    }
    var invitacion = padre
      ? '<div class="ap-invitacion"><p>' + escapar(t('apInvitaPadre', { p: textoPregunta(padre) })) + '</p>'
        + '<button type="button" class="mini-boton ap-abrir-padre" data-ap="abrir-padre" data-ap-qid="'
        + escapar(padre.id) + '">' + escapar(t('apAbrirPadre')) + '</button></div>'
      : '';
    if (!sujeto) {
      html += '<div class="ap-vacio"><span class="ap-vacio-icono" aria-hidden="true">❦</span>'
        + '<p>' + escapar(t('apSinSeleccion')) + '</p></div></div>';
      contenedor.innerHTML = html;
      return;
    }
    html += '<h2 class="ap-titulo">' + escapar(sujeto.titulo) + '</h2>';
    if (!doc) {
      html += avisoAportar(t('apSinDocumento'), URL_APORTAR, t('apAportarAnalisis'));
      html += invitacion;
      html += recursosHtml(docs.recursos, sujeto) + '</div>';
      contenedor.innerHTML = html;
      if (Arbol.Markdown) Arbol.Markdown.pintarCola(contenedor);
      return;
    }

    var argdown = argdownDe(doc);
    var forma = argdown ? vista.forma : 'markdown';
    html += invitacion;
    html += '<div class="ap-formas" role="tablist">'
      + FORMAS.map(function (f) {
        var deshabilitada = !argdown && f !== 'markdown';
        return '<button type="button" role="tab" class="ap-forma' + (f === forma ? ' activa' : '') + '"'
          + ' data-ap-forma="' + f + '" aria-selected="' + (f === forma ? 'true' : 'false') + '"'
          + (deshabilitada ? ' disabled' : '') + '>'
          + escapar(t('apForma' + f.charAt(0).toUpperCase() + f.slice(1))) + '</button>';
      }).join('')
      + '</div>';
    if (docs.analisis.length > 1) {
      html += '<div class="ap-docs">' + docs.analisis.map(function (e) {
        var activo = e === doc;
        return '<button type="button" class="ap-doc' + (activo ? ' activo' : '') + '" data-ap-doc="'
          + escapar(claveEnlace(e)) + '" aria-pressed="' + (activo ? 'true' : 'false') + '">'
          + escapar(nombreDocumento(e)) + '</button>';
      }).join('') + '</div>';
    }
    html += '<div class="ap-avisos"></div>';
    html += '<div class="ap-contenido ap-forma-' + forma + '"></div>';
    html += recursosHtml(docs.recursos, sujeto) + '</div>';
    contenedor.innerHTML = html;

    var avisos = contenedor.querySelector('.ap-avisos');
    var contenido = contenedor.querySelector('.ap-contenido');
    if (idioma() === 'en' && !tieneIngles(doc)) {
      avisos.insertAdjacentHTML('beforeend', '<p class="ap-nota">' + escapar(t('apSinIngles')) + '</p>');
    }
    if (forma === 'markdown') {
      contenido.classList.add('md-cuerpo');
      Arbol.Markdown.cargar(doc).then(function (resultado) {
        if (contenedor.getAttribute('data-ap-firma') !== firma) return;
        if (!argdown) {
          var url = urlBase(resultado && resultado.markdown) || URL_APORTAR;
          avisos.insertAdjacentHTML('beforeend', avisoAportar(t('apSinArgdown'), url, t('apAportarDocumento')));
        }
        if (resultado && resultado.estado === 'ok') {
          contenido.innerHTML = resultado.html;
          Arbol.Markdown.externalizarEnlaces(contenido);
        } else {
          contenido.innerHTML = '<p class="md-estado">' + escapar(t('mdError')) + '</p>';
        }
      });
    } else if (forma === 'argdown') {
      /* Vista HTML de Argdown (RF-31), con el código fuente a un clic. Sin HTML
         (caché viejo) se muestra el código. */
      var verCodigo = !!ctx.estado.analisisVerCodigo || !argdown.html;
      contenido.innerHTML = '<div class="ap-ad-barra">'
        + (argdown.html
          ? '<button type="button" class="ap-ad-codigo-boton" data-ap="ver-codigo" aria-pressed="'
            + (verCodigo ? 'true' : 'false') + '">' + escapar(t(verCodigo ? 'apVerDocumento' : 'apVerCodigo')) + '</button>'
          : '')
        + '</div>'
        + (verCodigo
          ? '<div class="ap-ad-fuente">' + Arbol.Markdown.externalizarEnlacesHtml(argdown.resaltado || '') + '</div>'
          : '<div class="ap-ad md-cuerpo">' + Arbol.Markdown.externalizarEnlacesHtml(argdown.html) + '</div>');
    } else {
      montarMapa(contenido, argdown.svg || '');
    }
    if (Arbol.Markdown) Arbol.Markdown.pintarCola(contenedor.querySelector('.ap-recursos') || document.createElement('div'));
  }

  /* Clics del panel: forma, documento, contraer y ampliar. */
  function alClic(evento) {
    var contenedor = evento.currentTarget;
    var ctx = contenedor._apCtx;
    if (!ctx) return;
    var objetivo = evento.target.closest ? evento.target : null;
    if (!objetivo) return;
    var botonForma = objetivo.closest('[data-ap-forma]');
    if (botonForma && !botonForma.disabled) {
      ctx.estado.analisisForma = botonForma.getAttribute('data-ap-forma');
      ctx.estado.guardar();
      pintar(contenedor, contenedor._apSujeto, ctx);
      return;
    }
    var botonDoc = objetivo.closest('[data-ap-doc]');
    if (botonDoc) {
      ctx.estado.analisisDoc = botonDoc.getAttribute('data-ap-doc');
      ctx.estado.guardar();
      pintar(contenedor, contenedor._apSujeto, ctx);
      return;
    }
    var accion = objetivo.closest('[data-ap]');
    var nombre = accion ? accion.getAttribute('data-ap') : '';
    if (nombre === 'ver-codigo') {
      ctx.estado.analisisVerCodigo = !ctx.estado.analisisVerCodigo;
      pintar(contenedor, contenedor._apSujeto, ctx);
      return;
    }
    if (nombre === 'abrir-padre' || nombre === 'volver-postura') {
      var sujeto = contenedor._apSujeto;
      contenedor._apDesvio = nombre === 'abrir-padre' && sujeto
        ? { origen: sujeto.id, qid: accion.getAttribute('data-ap-qid') }
        : null;
      pintar(contenedor, sujeto, ctx);
      contenedor.scrollTop = 0;
      return;
    }
    if (accion && ctx.alAccion) ctx.alAccion(nombre);
  }

  function enlazar(contenedor) {
    if (!contenedor || contenedor._apEnlazado) return;
    contenedor._apEnlazado = true;
    contenedor.addEventListener('click', alClic);
  }

  Arbol.Analisis = {
    esAnalisis: esAnalisis,
    clasificar: clasificar,
    sujetoDeNodo: sujetoDeNodo,
    sujetoDePregunta: sujetoDePregunta,
    argdownDe: argdownDe,
    pintar: function (contenedor, sujeto, ctx) {
      enlazar(contenedor);
      pintar(contenedor, sujeto, ctx);
    },
    /* Fuerza la reconstrucción en el próximo pintado (p. ej. al cambiar de idioma). */
    invalidar: function (contenedor) {
      if (contenedor) contenedor.removeAttribute('data-ap-firma');
    },
    URL_APORTAR: URL_APORTAR
  };

})(window);
