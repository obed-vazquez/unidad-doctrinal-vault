/* Dibuja la gráfica de árbol en SVG a partir de LIBROS_BIBLIA: calcula posiciones,
   colores, sombreados y llaves, comprueba los totales y maneja tema, idioma,
   detalle al pasar el cursor y exportación. */

(function () {
  "use strict";

  var T = window.I18N;
  var D = window.LIBROS_BIBLIA;
  var SVG_NS = "http://www.w3.org/2000/svg";

  var LS_TEMA = "librosBiblia.tema.v1";
  var LS_IDIOMA = "librosBiblia.idioma.v1";

  // ---------- geometría ----------

  var G = {
    margen: 10,
    alturaEncabezado: 54,
    alturaLibro: 22,
    // Espacio entre dos libros consecutivos según el nivel del ancestro común
    // más cercano: 1 = mismo grupo hebreo, 2 = mismo libro de Josefo,
    // 3 = misma categoría, 4 = categorías distintas.
    espacio: { 1: 2, 2: 6, 3: 10, 4: 24 },
    anchos: [138, 168, 158, 156, 116],
    separacion: 42,
    relleno: 8,
    radio: 5,
    // Margen del sombreado alrededor del área de los predecesores, por capa.
    margenSombra: { 1: 1, 2: 2, 3: 5 },
    tamLetra: 12.5,
    tamLetraChica: 11,
    interlinea: 14
  };

  var estado = { tema: "oscuro", idioma: "es" };
  var modelo = null;
  var nodoPorId = {};
  var fijado = null;

  function $(id) { return document.getElementById(id); }

  function el(nombre, attrs, padre) {
    var e = document.createElementNS(SVG_NS, nombre);
    if (attrs) for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    if (padre) padre.appendChild(e);
    return e;
  }

  function colX(capa) {
    var x = G.margen;
    for (var i = 0; i < capa; i++) x += G.anchos[i] + G.separacion;
    return x;
  }

  // ---------- modelo ----------

  // Construye las 5 capas de nodos. Cada nodo: capa, hijos, libros (hojas),
  // y0/y1, union (si junta 2 o más hijos), color (propio si hay unión,
  // heredado si solo pasa, null si es neutro), sombra (si sombrea).
  function construirModelo() {
    var capas = [[], [], [], [], []];
    var hojas = [];
    var siguienteId = 0;

    function nodo(capa, datos, hijos) {
      var n = {
        id: "n" + (siguienteId++),
        capa: capa,
        datos: datos,
        hijos: hijos,
        padre: null
      };
      hijos.forEach(function (h) { h.padre = n; });
      n.hojas = capa === 0 ? [n] : [].concat.apply([], hijos.map(function (h) { return h.hojas; }));
      n.union = hijos.length > 1;
      if (capa === 0) n.color = null;
      else if (n.union) n.color = datos.color || null;
      else n.color = hijos[0].color;
      n.sombra = n.union && capa >= 1 && capa <= 3;
      capas[capa].push(n);
      nodoPorId[n.id] = n;
      return n;
    }

    var cats = D.categorias.map(function (cat) {
      var josefos = cat.josefo.map(function (jos) {
        var hebreos = jos.hebreos.map(function (heb) {
          var libros = heb.libros.map(function (lib) {
            var h = nodo(0, lib, []);
            hojas.push(h);
            return h;
          });
          return nodo(1, heb, libros);
        });
        return nodo(2, jos, hebreos);
      });
      return nodo(3, cat, josefos);
    });
    nodo(4, D.total, cats);

    // Posiciones verticales de las hojas.
    var y = G.alturaEncabezado;
    hojas.forEach(function (h, i) {
      if (i > 0) y += G.espacio[nivelComun(hojas[i - 1], h)];
      h.y0 = y;
      h.y1 = y + G.alturaLibro;
      y = h.y1;
    });
    for (var c = 1; c < 5; c++) {
      capas[c].forEach(function (n) {
        n.y0 = n.hojas[0].y0;
        n.y1 = n.hojas[n.hojas.length - 1].y1;
      });
    }

    return { capas: capas, hojas: hojas, alto: y };
  }

  function nivelComun(a, b) {
    var pa = a, pb = b;
    for (var nivel = 1; nivel <= 4; nivel++) {
      pa = pa.padre; pb = pb.padre;
      if (pa === pb) return nivel;
    }
    return 4;
  }

  // ---------- comprobación de totales ----------

  function comprobar(m) {
    var errores = [];
    m.capas.forEach(function (capa, i) {
      if (capa.length !== D.esperadoPorCapa[i]) {
        errores.push("capa " + (i + 1) + ": " + capa.length + " ≠ " + D.esperadoPorCapa[i]);
      }
    });
    m.capas[3].forEach(function (n) {
      var e = n.datos.esperado;
      if (n.hijos.length !== e.josefo || n.hojas.length !== e.libros) {
        errores.push(n.datos.es + ": " + n.hijos.length + "/" + n.hojas.length +
          " ≠ " + e.josefo + "/" + e.libros);
      }
    });
    // Cada caja hebrea debe tener su posición en el Tanaj, sin repetirse.
    var vistas = {};
    m.capas[1].forEach(function (n) {
      var tj = tanajDe(n);
      if (!tj) { errores.push("sin posición en el Tanaj: " + nombrePlanoEs(n)); return; }
      var clave = tj[0] + tj[1];
      if (vistas[clave]) errores.push("posición repetida en el Tanaj: " + clave);
      vistas[clave] = true;
    });
    // Cada caja debe sumar exactamente los libros de sus hijos.
    for (var c = 1; c < 5; c++) {
      m.capas[c].forEach(function (n) {
        var suma = n.hijos.reduce(function (s, h) { return s + h.hojas.length; }, 0);
        if (suma !== n.hojas.length) errores.push(n.id + ": " + suma + " ≠ " + n.hojas.length);
      });
    }
    return errores;
  }

  // ---------- textos de cada caja ----------

  function lineasDe(n) {
    var t = T[estado.idioma];
    var idioma = estado.idioma;
    if (n.capa === 4) return [t.total, t.libros(n.hojas.length)];
    if (n.capa === 3) return [n.datos[idioma], t.deJosefo(n.hijos.length), t.libros(n.hojas.length)];
    // Un grupo que solo pasa toma el nombre de su único hijo.
    var actual = n;
    while (actual.capa > 0 && !actual.union && !actual.datos[idioma]) actual = actual.hijos[0];
    var nombre = actual.datos[idioma];
    return Array.isArray(nombre) ? nombre : [nombre];
  }

  function nombrePlano(n) { return lineasDe(n).join(" "); }

  function nombrePlanoEs(n) {
    var actual = n;
    while (!actual.datos.es && actual.capa > 0) actual = actual.hijos[0];
    return actual.datos.es;
  }

  // ---------- dibujo ----------

  function dibujar() {
    var svg = $("grafica");
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var ancho = colX(4) + G.anchos[4] + G.margen;
    var alto = modelo.alto + G.margen;
    contenido.ancho = ancho;
    contenido.alto = alto;
    svg.setAttribute("aria-label", T[estado.idioma].ariaGrafica);
    if (!vista.tocada) vistaInicial();
    aplicarVista();

    // Base opaca del color del fondo: los puntos del fondo no se ven a través
    // de las cajas ni de los sombreados.
    el("rect", { "class": "base", x: 0, y: 0, width: ancho, height: alto, rx: 10 }, svg);
    var capaSombras = el("g", { "class": "sombras" }, svg);
    var capaConectores = el("g", { "class": "conectores" }, svg);
    var capaEncabezados = el("g", { "class": "encabezados" }, svg);
    var capaCajas = el("g", { "class": "cajas" }, svg);

    dibujarEncabezados(capaEncabezados);

    // Sombreados: de la capa más alta a la más baja para que el orden de
    // superposición sea estable; se mezclan por transparencia.
    for (var c = 3; c >= 1; c--) {
      modelo.capas[c].forEach(function (n) {
        if (!n.sombra) return;
        var m = G.margenSombra[c];
        el("rect", {
          "class": "sombra",
          "data-de": n.id,
          x: G.margen - m - 2,
          y: n.y0 - m,
          width: colX(c) - 7 - (G.margen - m - 2),
          height: n.y1 - n.y0 + 2 * m,
          rx: G.radio + m,
          fill: n.color
        }, capaSombras);
      });
    }

    for (var capa = 0; capa < 5; capa++) {
      modelo.capas[capa].forEach(function (n) {
        dibujarCaja(capaCajas, n);
        if (capa > 0) dibujarConector(capaConectores, n);
      });
    }

    ajustarTextos(svg);
  }

  function dibujarEncabezados(padre) {
    var capas = T[estado.idioma].capas;
    capas.forEach(function (cap, i) {
      var x = colX(i);
      var g = el("g", { "class": "encabezado" }, padre);
      var t1 = el("text", { x: x + 2, y: 20, "class": "encabezado-titulo" }, g);
      t1.textContent = cap.titulo;
      var t2 = el("text", { x: x + 2, y: 36, "class": "encabezado-sub" }, g);
      t2.textContent = cap.sub;
      el("line", {
        x1: x, x2: x + G.anchos[i], y1: 44, y2: 44, "class": "encabezado-linea"
      }, g);
    });
  }

  function claseTono(n) {
    if (n.capa === 4) return "tono-total";
    return n.color ? "tono-color" : "tono-neutro";
  }

  function dibujarCaja(padre, n) {
    var x = colX(n.capa);
    var w = G.anchos[n.capa];
    var h = n.y1 - n.y0;
    var g = el("g", {
      "class": "caja " + claseTono(n) + (n.union ? " union" : ""),
      "data-id": n.id,
      tabindex: "0",
      role: "img",
      "aria-label": nombrePlano(n) + ": " + T[estado.idioma].libros(n.hojas.length)
    }, padre);
    var titulo = el("title", null, g);
    titulo.textContent = nombrePlano(n) + " — " + T[estado.idioma].libros(n.hojas.length);

    var attrs = { x: x, y: n.y0, width: w, height: h, rx: G.radio, "class": "caja-fondo" };
    if (n.color) { attrs.fill = n.color; attrs.stroke = n.color; }
    el("rect", attrs, g);

    var lineas = lineasDe(n);
    var cy = n.y0 + h / 2;
    var primerY = cy - (lineas.length - 1) * G.interlinea / 2;
    var texto = el("text", {
      x: x + G.relleno,
      y: primerY,
      "class": "caja-nombre" + (n.capa >= 3 ? " varias" : ""),
      "dominant-baseline": "central"
    }, g);
    lineas.forEach(function (linea, i) {
      var ts = el("tspan", {
        x: x + G.relleno,
        dy: i === 0 ? 0 : G.interlinea,
        "class": i === 0 ? "linea-principal" : "linea-secundaria"
      }, texto);
      ts.textContent = linea;
    });

    var cuenta = el("text", {
      x: x + w - G.relleno,
      y: cy,
      "class": "caja-cuenta",
      "text-anchor": "end",
      "dominant-baseline": "central"
    }, g);
    cuenta.textContent = String(n.hojas.length);

    var tj = tanajDe(n);
    if (tj) {
      var etiqueta = el("text", {
        x: x + w - G.relleno - 22,
        y: cy,
        "class": "etiqueta-tanaj",
        "text-anchor": "end",
        "dominant-baseline": "central"
      }, g);
      etiqueta.textContent = T[estado.idioma].tanajSecciones[tj[0]][0] + tj[1];
    }
  }

  // Sección y posición en el Tanaj; solo para las cajas de la capa hebrea.
  function tanajDe(n) {
    if (n.capa !== 1) return null;
    var actual = n;
    while (!actual.datos.es && actual.capa > 0) actual = actual.hijos[0];
    return D.tanaj[actual.datos.es] || null;
  }

  function dibujarConector(padre, n) {
    var xr = colX(n.capa - 1) + G.anchos[n.capa - 1];
    var xp = colX(n.capa);
    var g = el("g", { "class": "conector", "data-de": n.id }, padre);

    if (!n.union) {
      var yc = (n.y0 + n.y1) / 2;
      el("line", { x1: xr + 4, x2: xp - 4, y1: yc, y2: yc, "class": "linea-paso" }, g);
      return;
    }

    var primero = n.hijos[0];
    var ultimo = n.hijos[n.hijos.length - 1];
    var y0 = primero.y0 + 1;
    var y1 = ultimo.y1 - 1;
    var ym = (n.y0 + n.y1) / 2;
    var x0 = xr + 5;
    var x1 = xp - 5;
    var xm = x0 + (x1 - x0) * 0.42;
    var r = Math.min(xm - x0, (ym - y0) / 2, (y1 - ym) / 2, 9);
    var rp = Math.min(x1 - xm, (ym - y0) / 2, (y1 - ym) / 2, 9);

    var d = [
      "M", x0, y0,
      "Q", xm, y0, xm, y0 + r,
      "L", xm, ym - rp,
      "Q", xm, ym, x1, ym,
      "Q", xm, ym, xm, ym + rp,
      "L", xm, y1 - r,
      "Q", xm, y1, x0, y1
    ].join(" ");
    el("path", { d: d, "class": "llave", stroke: n.color || "currentColor" }, g);
  }

  // Si algún nombre no cabe en su caja, reduce su tamaño hasta que quepa.
  function ajustarTextos(svg) {
    var cajas = svg.querySelectorAll(".caja");
    Array.prototype.forEach.call(cajas, function (g) {
      var n = nodoPorId[g.getAttribute("data-id")];
      var nombre = g.querySelector(".caja-nombre");
      var cuenta = g.querySelector(".caja-cuenta");
      if (!nombre.getBBox) return;
      var etiqueta = g.querySelector(".etiqueta-tanaj");
      var disponible = etiqueta
        ? etiqueta.getBBox().x - (colX(n.capa) + G.relleno) - 6
        : G.anchos[n.capa] - 2 * G.relleno - cuenta.getBBox().width - 6;
      var actual = nombre.getBBox().width;
      if (actual > disponible && actual > 0) {
        var escala = disponible / actual;
        var tam = parseFloat(getComputedStyle(nombre).fontSize) || G.tamLetra;
        nombre.style.fontSize = (tam * escala).toFixed(2) + "px";
      }
    });
  }

  // ---------- vista: zoom con la rueda y arrastre ----------

  // La vista se guarda como escala (píxeles por unidad) y esquina superior
  // izquierda en unidades de la gráfica; el viewBox se calcula de ahí.
  var vista = { x: 0, y: 0, s: 1, tocada: false };
  var contenido = { ancho: 1, alto: 1 };
  var ESCALA_LEGIBLE = 0.75;
  var ZOOM_MAXIMO = 4;
  var PASO_BOTON = 1.3;

  function medidas() {
    var r = $("grafica").getBoundingClientRect();
    return { w: Math.max(r.width, 1), h: Math.max(r.height, 1), izq: r.left, arr: r.top };
  }

  function limitesEscala(m) {
    var ajusteAncho = m.w / contenido.ancho;
    var completo = Math.min(ajusteAncho, m.h / contenido.alto);
    return { min: completo * 0.9, max: Math.max(completo, 1) * ZOOM_MAXIMO };
  }

  // Al abrir: ajustada al ancho y arriba; en pantallas angostas, sin bajar
  // de una escala en la que el texto se siga leyendo.
  // Al abrir: la gráfica completa si así se lee; si no, ajustada al ancho
  // (sin pasar de tamaño natural ni bajar de la escala legible), desde arriba.
  function vistaInicial() {
    var m = medidas();
    var completo = Math.min(m.w / contenido.ancho, m.h / contenido.alto);
    if (completo >= ESCALA_LEGIBLE) {
      vista.s = completo;
    } else {
      vista.s = Math.max(Math.min(m.w / contenido.ancho, 1.25), ESCALA_LEGIBLE);
    }
    vista.x = 0;
    vista.y = 0;
  }

  function acotarEje(pos, visible, total) {
    if (visible >= total) return (total - visible) / 2;
    return Math.min(Math.max(pos, 0), total - visible);
  }

  function aplicarVista() {
    var m = medidas();
    var lim = limitesEscala(m);
    vista.s = Math.min(Math.max(vista.s, lim.min), lim.max);
    var vw = m.w / vista.s;
    var vh = m.h / vista.s;
    vista.x = acotarEje(vista.x, vw, contenido.ancho);
    vista.y = acotarEje(vista.y, vh, contenido.alto);
    $("grafica").setAttribute("viewBox", [vista.x, vista.y, vw, vh].map(function (v) { return v.toFixed(2); }).join(" "));
  }

  // Cambia la escala manteniendo fijo el punto (px, py) de la pantalla.
  function zoomEn(px, py, factor) {
    var ux = vista.x + px / vista.s;
    var uy = vista.y + py / vista.s;
    var lim = limitesEscala(medidas());
    vista.s = Math.min(Math.max(vista.s * factor, lim.min), lim.max);
    vista.x = ux - px / vista.s;
    vista.y = uy - py / vista.s;
    vista.tocada = true;
    aplicarVista();
  }

  function zoomAlCentro(factor) {
    var m = medidas();
    zoomEn(m.w / 2, m.h / 2, factor);
  }

  function conectarVista() {
    var svg = $("grafica");
    var punteros = {};
    var arrastre = null;
    var pellizco = null;

    function cuantos() { return Object.keys(punteros).length; }
    function lista() { return Object.keys(punteros).map(function (k) { return punteros[k]; }); }

    function iniciarArrastre(p) {
      arrastre = { x0: p.x, y0: p.y, vx: vista.x, vy: vista.y, movido: false, id: p.id };
    }

    function iniciarPellizco() {
      var ps = lista();
      var m = medidas();
      var mx = (ps[0].x + ps[1].x) / 2 - m.izq;
      var my = (ps[0].y + ps[1].y) / 2 - m.arr;
      pellizco = {
        d0: Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) || 1,
        s0: vista.s,
        ux: vista.x + mx / vista.s,
        uy: vista.y + my / vista.s
      };
    }

    svg.addEventListener("wheel", function (e) {
      e.preventDefault();
      var unidad = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      var m = medidas();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey) {
        vista.x += e.deltaX * unidad / vista.s;
        vista.tocada = true;
        aplicarVista();
      } else {
        zoomEn(e.clientX - m.izq, e.clientY - m.arr, Math.exp(-e.deltaY * unidad * 0.0015));
      }
      if (!fijado) { quitarResaltado(); ocultarDetalle(); }
    }, { passive: false });

    svg.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      svg.ignorarClic = false;
      punteros[e.pointerId] = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (cuantos() === 1) iniciarArrastre(punteros[e.pointerId]);
      else if (cuantos() === 2) { arrastre = null; iniciarPellizco(); }
    });

    svg.addEventListener("pointermove", function (e) {
      var p = punteros[e.pointerId];
      if (!p) return;
      p.x = e.clientX;
      p.y = e.clientY;

      if (pellizco && cuantos() >= 2) {
        var ps = lista();
        var m = medidas();
        var d = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) || 1;
        var mx = (ps[0].x + ps[1].x) / 2 - m.izq;
        var my = (ps[0].y + ps[1].y) / 2 - m.arr;
        var lim = limitesEscala(m);
        vista.s = Math.min(Math.max(pellizco.s0 * d / pellizco.d0, lim.min), lim.max);
        vista.x = pellizco.ux - mx / vista.s;
        vista.y = pellizco.uy - my / vista.s;
        vista.tocada = true;
        svg.ignorarClic = true;
        aplicarVista();
        return;
      }

      if (!arrastre) return;
      var dx = e.clientX - arrastre.x0;
      var dy = e.clientY - arrastre.y0;
      if (!arrastre.movido && Math.hypot(dx, dy) > 4) {
        arrastre.movido = true;
        svg.ignorarClic = true;
        try { svg.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
        svg.classList.add("arrastrando");
        if (!fijado) quitarResaltado();
        ocultarDetalle();
      }
      if (arrastre.movido) {
        vista.x = arrastre.vx - dx / vista.s;
        vista.y = arrastre.vy - dy / vista.s;
        vista.tocada = true;
        aplicarVista();
      }
    });

    function soltar(e) {
      if (!punteros[e.pointerId]) return;
      delete punteros[e.pointerId];
      if (cuantos() < 2) pellizco = null;
      if (cuantos() === 1) iniciarArrastre(lista()[0]);
      if (cuantos() === 0) {
        arrastre = null;
        svg.classList.remove("arrastrando");
      }
    }
    svg.addEventListener("pointerup", soltar);
    svg.addEventListener("pointercancel", soltar);

    $("btn-acercar").addEventListener("click", function () { zoomAlCentro(PASO_BOTON); });
    $("btn-alejar").addEventListener("click", function () { zoomAlCentro(1 / PASO_BOTON); });
    $("btn-ajustar").addEventListener("click", function () {
      vista.tocada = false;
      vistaInicial();
      aplicarVista();
    });

    window.addEventListener("resize", function () {
      if (!vista.tocada) vistaInicial();
      aplicarVista();
    });
  }

  // ---------- resaltado y detalle ----------

  function descendientes(n, lista) {
    lista.push(n.id);
    n.hijos.forEach(function (h) { descendientes(h, lista); });
    return lista;
  }

  function resaltar(n) {
    var svg = $("grafica");
    var marcados = {};
    descendientes(n, []).forEach(function (id) { marcados[id] = true; });
    svg.classList.add("enfocando");
    Array.prototype.forEach.call(svg.querySelectorAll("[data-id],[data-de]"), function (e) {
      var id = e.getAttribute("data-id") || e.getAttribute("data-de");
      e.classList.toggle("activo", !!marcados[id]);
    });
  }

  function quitarResaltado() {
    var svg = $("grafica");
    svg.classList.remove("enfocando");
    Array.prototype.forEach.call(svg.querySelectorAll(".activo"), function (e) {
      e.classList.remove("activo");
    });
  }

  function mostrarDetalle(n, evento) {
    var t = T[estado.idioma];
    var det = $("detalle");
    det.innerHTML = "";
    var cab = document.createElement("strong");
    cab.textContent = nombrePlano(n);
    det.appendChild(cab);
    var capa = document.createElement("span");
    capa.className = "detalle-capa";
    capa.textContent = t.detalleCapa + ": " + t.capas[n.capa].titulo;
    det.appendChild(capa);
    var contiene = document.createElement("span");
    contiene.textContent = t.detalleContiene(n.hojas.length);
    det.appendChild(contiene);
    if (n.hojas.length > 1) {
      var lista = document.createElement("span");
      lista.className = "detalle-lista";
      lista.textContent = n.hojas.map(function (h) { return h.datos[estado.idioma]; }).join(", ");
      det.appendChild(lista);
    }
    var tj = tanajDe(n);
    if (tj) {
      var lt = document.createElement("span");
      lt.className = "detalle-capa";
      lt.textContent = t.tanajDetalle(t.tanajSecciones[tj[0]][1], tj[1]);
      det.appendChild(lt);
    }
    var nota = notaDe(n);
    if (nota) {
      var pn = document.createElement("span");
      pn.className = "detalle-nota";
      pn.textContent = nota[estado.idioma];
      det.appendChild(pn);
    }
    det.hidden = false;
    posicionarDetalle(n, evento);
  }

  // Nota de la caja; un grupo que solo pasa muestra la de su único hijo.
  function notaDe(n) {
    var actual = n;
    while (!actual.datos.nota && actual.capa > 0 && !actual.union) actual = actual.hijos[0];
    return actual.datos.nota || null;
  }

  function posicionarDetalle(n, evento) {
    var det = $("detalle");
    var x, y;
    if (evento && evento.clientX !== undefined && evento.type.indexOf("mouse") === 0) {
      x = evento.clientX + 16;
      y = evento.clientY + 14;
    } else {
      var caja = $("grafica").querySelector('[data-id="' + n.id + '"]').getBoundingClientRect();
      x = caja.right + 8;
      y = caja.top;
    }
    var w = det.offsetWidth, h = det.offsetHeight;
    if (x + w > window.innerWidth - 8) x = Math.max(8, x - w - 32);
    if (y + h > window.innerHeight - 8) y = Math.max(8, window.innerHeight - h - 8);
    det.style.left = x + "px";
    det.style.top = y + "px";
  }

  function ocultarDetalle() { $("detalle").hidden = true; }

  function nodoDeEvento(e) {
    var g = e.target.closest ? e.target.closest(".caja") : null;
    return g ? nodoPorId[g.getAttribute("data-id")] : null;
  }

  function conectarInteraccion() {
    var svg = $("grafica");
    svg.addEventListener("mousemove", function (e) {
      if (fijado || svg.classList.contains("arrastrando")) return;
      var n = nodoDeEvento(e);
      if (n) { resaltar(n); mostrarDetalle(n, e); }
      else { quitarResaltado(); ocultarDetalle(); }
    });
    svg.addEventListener("mouseleave", function () {
      if (fijado) return;
      quitarResaltado(); ocultarDetalle();
    });
    // Toque o clic: fija el detalle hasta tocar fuera o la misma caja.
    svg.addEventListener("click", function (e) {
      // Un clic que terminó un arrastre no abre ni cierra el detalle.
      if (svg.ignorarClic) { svg.ignorarClic = false; return; }
      var n = nodoDeEvento(e);
      if (!n || fijado === n) { fijado = null; quitarResaltado(); ocultarDetalle(); return; }
      fijado = n;
      resaltar(n);
      mostrarDetalle(n, null);
    });
    svg.addEventListener("focusin", function (e) {
      var n = nodoDeEvento(e);
      if (n) { resaltar(n); mostrarDetalle(n, null); }
    });
    svg.addEventListener("focusout", function () {
      if (fijado) return;
      quitarResaltado(); ocultarDetalle();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { fijado = null; quitarResaltado(); ocultarDetalle(); }
    });
    document.addEventListener("click", function (e) {
      if (fijado && !svg.contains(e.target)) { fijado = null; quitarResaltado(); ocultarDetalle(); }
    });
    window.addEventListener("scroll", function () { if (!fijado) ocultarDetalle(); }, true);
  }

  // ---------- textos de la página ----------

  function pintarTextos() {
    var t = T[estado.idioma];
    document.documentElement.lang = estado.idioma;
    document.title = t.tituloPagina;
    $("titulo-pagina").textContent = t.tituloPagina;
    $("subtitulo-pagina").textContent = t.subtitulo;
    $("lbl-volver").textContent = t.volver;
    $("btn-volver").title = t.volverTitulo;
    $("btn-svg").title = t.descargarSvgTitulo;
    $("btn-png").title = t.descargarPngTitulo;
    $("lbl-svg").textContent = t.descargarSvg;
    $("lbl-png").textContent = t.descargarPng;
    $("btn-idioma").textContent = t.idiomaBoton;
    $("btn-idioma").title = t.idiomaTitulo;
    $("btn-tema").title = t.temaTitulo;
    $("btn-tema").setAttribute("aria-label", t.temaTitulo);
    $("btn-acercar").title = t.acercar;
    $("btn-acercar").setAttribute("aria-label", t.acercar);
    $("btn-alejar").title = t.alejar;
    $("btn-alejar").setAttribute("aria-label", t.alejar);
    $("btn-ajustar").title = t.ajustar;
    $("btn-ajustar").setAttribute("aria-label", t.ajustar);
    $("pista-vista").textContent = t.pistaVista;

    $("leyenda-titulo").textContent = t.leyendaTitulo;
    $("pie-resumen").textContent = t.pieResumen;
    $("ley-hebrea").textContent = t.leyenda.hebrea;
    $("ley-josefo").textContent = t.leyenda.josefo;
    $("ley-grupos").textContent = t.leyenda.grupos;
    $("ley-total").textContent = t.leyenda.total;
    $("ley-neutro").textContent = t.leyenda.neutro;
    $("ley-tanaj").textContent = t.leyenda.tanaj;
    $("comprobacion-titulo").textContent = t.comprobacionTitulo;
    $("comprobacion").textContent = t.comprobacion;
    $("nota-titulo").textContent = t.notaTitulo;
    var nota = $("nota");
    nota.innerHTML = "";
    t.nota.forEach(function (p) {
      var e = document.createElement("p");
      e.textContent = p;
      nota.appendChild(e);
    });
  }

  // Muestras de la leyenda tomadas de los mismos datos que la gráfica.
  function pintarMuestras() {
    function muestras(id, colores) {
      var cont = $(id);
      cont.innerHTML = "";
      colores.forEach(function (c) {
        var i = document.createElement("i");
        i.className = "muestra";
        if (c) { i.style.background = c; i.style.borderColor = c; }
        else i.classList.add("muestra-neutra");
        cont.appendChild(i);
      });
    }
    function uniones(capa) {
      return modelo.capas[capa].filter(function (n) { return n.union; }).map(function (n) { return n.color; });
    }
    muestras("mue-hebrea", uniones(1));
    muestras("mue-josefo", uniones(2));
    muestras("mue-grupos", uniones(3));
    muestras("mue-total", [D.total.color]);
    muestras("mue-neutro", [null]);
  }

  // ---------- tema e idioma ----------

  function aplicarTema(tema, guardar) {
    estado.tema = tema;
    document.documentElement.setAttribute("data-tema", tema);
    if (guardar) {
      try { localStorage.setItem(LS_TEMA, tema); } catch (e) { /* sin almacenamiento */ }
      actualizarUrl();
    }
  }

  function aplicarIdioma(idioma, guardar) {
    estado.idioma = idioma;
    if (guardar) {
      try { localStorage.setItem(LS_IDIOMA, idioma); } catch (e) { /* sin almacenamiento */ }
      actualizarUrl();
    }
    pintarTextos();
    dibujar();
  }

  function leerPreferencias() {
    var sp = new URLSearchParams(location.search);
    var tema = sp.get("tema");
    var idioma = sp.get("l");
    try {
      if (tema !== "claro" && tema !== "oscuro") tema = localStorage.getItem(LS_TEMA);
      if (idioma !== "es" && idioma !== "en") idioma = localStorage.getItem(LS_IDIOMA);
    } catch (e) { /* sin almacenamiento */ }
    estado.tema = tema === "claro" ? "claro" : "oscuro";
    estado.idioma = idioma === "en" ? "en" : "es";
  }

  function actualizarUrl() {
    var sp = new URLSearchParams(location.search);
    if (estado.tema === "claro") sp.set("tema", "claro"); else sp.delete("tema");
    if (estado.idioma === "en") sp.set("l", "en"); else sp.delete("l");
    var q = sp.toString();
    try { history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash); }
    catch (e) { /* file:// en algunos navegadores */ }
  }

  // ---------- exportación ----------

  var VARIABLES_SVG = [
    "--texto", "--texto-medio", "--texto-tenue", "--fondo", "--linea",
    "--neutro-relleno", "--neutro-borde", "--op-caja", "--op-borde", "--op-sombra",
    "--fuente"
  ];

  function svgIndependiente() {
    var original = $("grafica");
    var copia = original.cloneNode(true);
    copia.classList.remove("enfocando");
    Array.prototype.forEach.call(copia.querySelectorAll(".activo"), function (e) { e.classList.remove("activo"); });
    var vb = { x: 0, y: 0, width: contenido.ancho, height: contenido.alto };
    copia.setAttribute("viewBox", "0 0 " + vb.width + " " + vb.height);
    copia.setAttribute("xmlns", SVG_NS);
    copia.setAttribute("width", vb.width);
    copia.setAttribute("height", vb.height);
    copia.removeAttribute("style");

    var calc = getComputedStyle(document.documentElement);
    var vars = VARIABLES_SVG.map(function (v) { return v + ":" + calc.getPropertyValue(v).trim(); }).join(";");
    copia.setAttribute("style", vars);

    var estilo = document.createElementNS(SVG_NS, "style");
    estilo.textContent = $("estilos-svg").textContent;
    copia.insertBefore(estilo, copia.firstChild);

    var fondo = document.createElementNS(SVG_NS, "rect");
    fondo.setAttribute("x", vb.x); fondo.setAttribute("y", vb.y);
    fondo.setAttribute("width", vb.width); fondo.setAttribute("height", vb.height);
    fondo.setAttribute("fill", calc.getPropertyValue("--fondo").trim());
    copia.insertBefore(fondo, estilo.nextSibling);

    return { texto: new XMLSerializer().serializeToString(copia), ancho: vb.width, alto: vb.height };
  }

  function descargar(blob, nombre) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function nombreArchivo(ext) {
    return T[estado.idioma].nombreArchivo + "-" + estado.tema + "." + ext;
  }

  function exportarSvg() {
    var s = svgIndependiente();
    descargar(new Blob([s.texto], { type: "image/svg+xml;charset=utf-8" }), nombreArchivo("svg"));
  }

  function exportarPng() {
    var s = svgIndependiente();
    var escala = 2;
    var img = new Image();
    img.onload = function () {
      var lienzo = document.createElement("canvas");
      lienzo.width = Math.round(s.ancho * escala);
      lienzo.height = Math.round(s.alto * escala);
      var ctx = lienzo.getContext("2d");
      ctx.scale(escala, escala);
      ctx.drawImage(img, 0, 0, s.ancho, s.alto);
      lienzo.toBlob(function (b) { if (b) descargar(b, nombreArchivo("png")); }, "image/png");
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s.texto);
  }

  // ---------- arranque ----------

  function iniciar() {
    leerPreferencias();
    aplicarTema(estado.tema, false);

    modelo = construirModelo();
    var errores = comprobar(modelo);
    if (errores.length) {
      var aviso = $("aviso-error");
      aviso.textContent = T[estado.idioma].errorTotales + errores.join("; ");
      aviso.hidden = false;
      console.error("[libros-biblia] " + errores.join("; "));
    }
    window.LIBROS_BIBLIA_COMPROBACION = {
      porCapa: modelo.capas.map(function (c) { return c.length; }),
      errores: errores
    };

    pintarTextos();
    pintarMuestras();
    dibujar();
    // La leyenda empieza abierta solo si cabe al lado de la gráfica sin taparla;
    // se recalcula al cambiar el tamaño mientras nadie la haya abierto o cerrado.
    var pieTocado = false;
    function ajustarPie() {
      if (pieTocado) return;
      var libre = (medidas().w - contenido.ancho * vista.s) / 2;
      $("pie").open = libre >= 390;
    }
    ajustarPie();
    $("pie-resumen").addEventListener("click", function () { pieTocado = true; });
    window.addEventListener("resize", function () { requestAnimationFrame(ajustarPie); });
    conectarInteraccion();

    $("btn-tema").addEventListener("click", function () {
      aplicarTema(estado.tema === "oscuro" ? "claro" : "oscuro", true);
    });
    $("btn-idioma").addEventListener("click", function () {
      aplicarIdioma(estado.idioma === "es" ? "en" : "es", true);
    });
    $("btn-svg").addEventListener("click", exportarSvg);
    $("btn-png").addEventListener("click", exportarPng);
    conectarVista();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
