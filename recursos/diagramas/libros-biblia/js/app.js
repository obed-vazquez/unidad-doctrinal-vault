/* Libros de la Biblia: gráfica de árbol en SVG.
   La primera columna lista cada libro suelto (renglón). Cada columna de orden
   junta esos renglones como los cuenta ese orden; las columnas de dato los
   juntan por autor, idioma, fecha, etc. El orden elegido acomoda los renglones;
   las cajas que ese orden separa se parten en pedazos. */
(function () {
  "use strict";

  var T = window.I18N;
  var RENG = window.LIBROS_BIBLIA_RENGLONES;
  var ORD = window.LIBROS_BIBLIA_ORDENES;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var LS_TEMA = "librosBiblia.tema.v1";
  var LS_IDIOMA = "librosBiblia.idioma.v1";
  var LS_VISTA = "librosBiblia.columnas.v6";

  var G = {
    margenX: 24, margenY: 34,
    encabezado: 74,
    fila: 22,
    espacio: { caja: 2, grupo: 6, mayor: 12, fuera: 26 },
    sep: 34,
    ancho: { base: 210, orden: 206, agrup: 150, dato: 170, fecha: 178, barra: 270 },
    paso: 4
  };

  var DATOS = ["tipo", "test", "sec", "sub", "autor", "idioma", "fecha"];
  var PALETA = [215, 330, 145, 268, 18, 188, 45, 300, 100, 240, 160, 0, 205, 280, 60, 350, 125, 228, 30, 315, 175, 255, 85, 195, 5, 290];
  var COLOR_TIPO = { can: null, deu: "hsl(35,85%,55%)", ort: "hsl(200,80%,55%)", eti: "hsl(140,55%,45%)", ex: "hsl(280,60%,62%)", pse: "hsl(15,75%,58%)", apn: "hsl(330,70%,60%)", pad: "hsl(175,60%,42%)", per: "hsl(220,10%,55%)" };
  var ORDEN_TIPO = ["can", "deu", "ort", "eti", "ex", "pse", "apn", "pad", "per"];
  var ORDEN_IDIOMA = ["heb", "heb+arc", "arc", "grc", "lat", "sir", "cop", "gez", "arm", "esl", "ara", "ita", ""];

  var R = {}; RENG.forEach(function (r, i) { r.i = i; R[r.id] = r; });
  var O = {}; ORD.forEach(function (o, i) { o.i = i; O[o.id] = o; o.hue = PALETA[i % PALETA.length]; prepararOrden(o); });

  // De inicio solo se ven los órdenes más usados; los demás se activan en "Columnas".
  var DEFECTO = { orden: [{ c: "o66", dir: 1 }], agruparPor: null, ocultarPor: null, ausentes: {}, visibles: ["o66", "catolico", "hebImp", "d:autor", "d:idioma", "d:fecha"], agrup: { o66: true } };
  var estado = { tema: "oscuro", idioma: "es", orden: [], agruparPor: null, ocultarPor: "o66", visibles: [], agrup: {} };
  var fijado = null;
  var piezasPorId = {};
  var contenido = { ancho: 1, alto: 1 };
  var ultimasCols = [];
  var moverCancelable = null;
  var recienMovida = null;

  function $(id) { return document.getElementById(id); }
  function t() { return T[estado.idioma]; }
  function L(par) { return par ? par[estado.idioma === "es" ? 0 : 1] : ""; }
  function el(nombre, attrs, padre) {
    var e = document.createElementNS(SVG_NS, nombre);
    for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (padre) padre.appendChild(e);
    return e;
  }
  function html(tag, cls, texto, padre) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto !== undefined && texto !== null) e.textContent = texto;
    if (padre) padre.appendChild(e);
    return e;
  }

  // ---------- órdenes ----------

  function prepararOrden(o) {
    o.cajasN = o.cajas.map(function (c, k) {
      var caja = typeof c === "string" ? { r: [c] } : { r: c.r, n: c.n };
      caja.k = k;
      return caja;
    });
    o.de = {}; o.pos = {};
    var n = 0;
    o.cajasN.forEach(function (c) { c.r.forEach(function (id) { o.de[id] = c; o.pos[id] = n++; }); });
    o.niveles = (o.agrup || []).map(function (nv) {
      var k = 0;
      var grupos = nv.grupos.map(function (gr, j) {
        var rs = [];
        for (var q = 0; q < gr[1]; q++) { if (o.cajasN[k]) rs = rs.concat(o.cajasN[k].r); k++; }
        return { n: gr[0], r: rs, k: j };
      });
      var de = {};
      grupos.forEach(function (gr) { gr.r.forEach(function (id) { de[id] = gr; }); });
      return { nivel: nv.nivel, grupos: grupos, de: de };
    });
  }

  function nombreCaja(o, caja) {
    if (caja.n) return L(caja.n);
    var r = R[caja.r[0]];
    return estado.idioma === "es" ? r.es : r.en;
  }
  function nombreR(r) { return estado.idioma === "es" ? r.es : r.en; }

  // ---------- fechas ----------

  function tok(s) {
    s = s.trim();
    if (s === "?" || s === "") return null;
    var est = s.charAt(0) === "~"; if (est) s = s.slice(1);
    var dec = s.charAt(0) === "d"; if (dec) s = s.slice(1);
    var y = parseInt(s, 10);
    return { y: y, est: est, dec: dec };
  }
  function parseFecha(f) {
    if (!f || f === "?") return null;
    var alts = f.split("|").map(function (a) {
      var p = a.split("/");
      return { de: tok(p[0]), a: p.length > 1 ? tok(p[1]) : tok(p[0]), rango: p.length > 1 };
    });
    var ys = [];
    alts.forEach(function (a) {
      if (a.de) ys.push(a.de.y);
      if (a.a) ys.push(a.a.y + (a.a.dec ? 9 : 0));
    });
    var min = Math.min.apply(null, ys), max = Math.max.apply(null, ys);
    return { alts: alts, min: min, max: max, medio: (min + max) / 2 };
  }
  RENG.forEach(function (r) { r.fp = parseFecha(r.f); });

  function textoAnio(x, conEra) {
    var tt = t();
    if (!x) return "?";
    var s = (x.est ? "~" : "") + (x.dec ? tt.anios : "") + Math.abs(x.y) + (x.dec && estado.idioma === "en" ? "s" : "");
    if (conEra) s += " " + (x.y < 0 ? tt.aC : tt.dC);
    return s;
  }
  function textoFecha(fp) {
    var tt = t();
    if (!fp) return tt.desconocido;
    return fp.alts.map(function (a) {
      if (!a.rango) return textoAnio(a.de, true);
      var mismaEra = a.de && a.a && (a.de.y < 0) === (a.a.y < 0);
      if (!a.de) return "? – " + textoAnio(a.a, true);
      if (mismaEra) {
        var de = textoAnio(a.de, false);
        var aa = textoAnio(a.a, true);
        if (a.de.dec && a.a.dec && estado.idioma === "es") aa = aa.replace(tt.anios, "");
        return de + "–" + aa;
      }
      return textoAnio(a.de, true) + " – " + textoAnio(a.a, true);
    }).join(tt.o);
  }
  var LIMITES_PERIODO = [-1380, -1050, -930, -586, -538, -332, -63, 1, 101, 201, 301, 501];
  function periodo(r) {
    if (!r.fp) return null;
    var m = r.fp.medio;
    for (var i = 0; i < LIMITES_PERIODO.length; i++) if (m < LIMITES_PERIODO[i]) return i;
    return LIMITES_PERIODO.length;
  }

  // ---------- columnas de dato ----------

  function valorDato(d, r) {
    switch (d) {
      case "tipo": return r.tipo;
      case "test": return r.test || "ninguno";
      case "sec": return r.sec || "";
      case "sub": return r.sub || "";
      case "autor": return r.autorGrupo || "";
      case "idioma": return r.idioma.join("+");
      case "fecha": var p = periodo(r); return p === null ? "" : String(p);
    }
    return "";
  }
  var SECCIONES = [], SUBSECCIONES = [];
  RENG.forEach(function (r) {
    if (r.sec && SECCIONES.indexOf(r.sec) < 0) SECCIONES.push(r.sec);
    if (r.sub && SUBSECCIONES.indexOf(r.sub) < 0) SUBSECCIONES.push(r.sub);
  });
  function rangoValor(d, v) {
    if (v === "") return 1e6;
    switch (d) {
      case "tipo": return ORDEN_TIPO.indexOf(v);
      case "test": return ["AT", "NT", "ninguno"].indexOf(v);
      case "sec": return SECCIONES.indexOf(v);
      case "sub": return SUBSECCIONES.indexOf(v);
      case "idioma": var i = ORDEN_IDIOMA.indexOf(v); return i < 0 ? 500 : i;
      case "fecha": return parseInt(v, 10);
    }
    return 0;
  }
  var AUTORES = [];
  RENG.forEach(function (r) { if (r.autorGrupo && AUTORES.indexOf(r.autorGrupo) < 0) AUTORES.push(r.autorGrupo); });
  AUTORES.sort(function (a, b) { return a.localeCompare(b, "es"); });
  function nombreValor(d, v) {
    var tt = t();
    if (v === "") return d === "sec" || d === "sub" ? tt.noAplica : (d === "fecha" ? tt.desconocida : tt.desconocido);
    switch (d) {
      case "tipo": return tt.tipos[v];
      case "test": return tt.testamentos[v];
      case "sec": case "sub": return v;
      case "autor":
        var r = RENG.filter(function (x) { return x.autorGrupo === v; })[0];
        return estado.idioma === "es" ? v : (r.autor[1] && r.autor[0] === v ? r.autor[1] : v);
      case "idioma": return v.split("+").map(function (c) { return tt.idiomas[c] || c; }).join(tt.y);
      case "fecha": return tt.periodos[parseInt(v, 10)];
    }
    return v;
  }
  // Valores de una columna de dato: su número es su lugar en el orden del dato.
  function valoresDato(d) {
    var vals = [];
    RENG.forEach(function (r) { var v = valorDato(d, r); if (vals.indexOf(v) < 0) vals.push(v); });
    vals.sort(function (a, b) {
      if (d === "autor") { if (a === "") return 1; if (b === "") return -1; return a.localeCompare(b, "es"); }
      return rangoValor(d, a) - rangoValor(d, b);
    });
    return vals;
  }

  function textoDatoLibro(d, r) {
    var tt = t();
    if (d === "autor") return textoAutor(r);
    if (d === "idioma") return r.idioma.length ? r.idioma.map(function (c) { return tt.idiomas[c]; }).join(tt.y) + (r.idiomaInc ? "*" : "") : tt.desconocido;
    if (d === "fecha") return textoFecha(r.fp);
    return nombreValor(d, valorDato(d, r));
  }

  // ---------- modelo de la vista ----------

  function esDato(col) { return col.indexOf("d:") === 0; }

  // Claves de orden: las que el usuario eligió con ⇅, en el orden de sus clics.
  // Si hay una columna agrupada, va primero para que sus grupos queden juntos.
  function clavesOrden() {
    var claves = estado.orden.slice();
    // Sin ningún orden elegido, la primera tradición (de izquierda a derecha) que muestra
    // sus agrupaciones mayores ordena en silencio, para que sus grupos queden enteros.
    if (!claves.length && !estado.agruparPor) {
      var conAgrup = estado.visibles.filter(function (id) { return O[id] && estado.agrup[id] && O[id].niveles.length; })[0];
      if (conAgrup) claves.push({ c: conAgrup, dir: 1 });
    }
    if (estado.agruparPor) {
      var c = "d:" + estado.agruparPor;
      if (!claves.some(function (k) { return k.c === c; })) claves.unshift({ c: c, dir: 1 });
    }
    return claves;
  }
  function clave(c, r) {
    if (c === "base") return r.i;
    if (esDato(c)) {
      var d = c.slice(2);
      if (d === "fecha") return r.fp ? r.fp.medio : null;
      if (d === "autor") return r.autorGrupo ? AUTORES.indexOf(r.autorGrupo) : null;
      var v = valorDato(d, r);
      return v === "" ? null : rangoValor(d, v);
    }
    var p = O[c] ? O[c].pos[r.id] : undefined;
    return p === undefined ? null : p;
  }
  function filasVisibles() {
    var claves = clavesOrden();
    var lista = RENG.slice().sort(function (a, b) {
      for (var k = 0; k < claves.length; k++) {
        var ka = clave(claves[k].c, a), kb = clave(claves[k].c, b);
        if (ka === kb) continue;
        if (ka === null) return 1;          // sin dato: siempre al final
        if (kb === null) return -1;
        return (ka - kb) * claves[k].dir;
      }
      return a.i - b.i;
    });
    lista = juntarCajas(lista, claves[0] ? claves[0].c : null);
    // Sin la opción "mostrar los escritos que faltan", un escrito que se acomodó dentro
    // de la caja de otro (Susana dentro de Daniel) no ocupa renglón propio: la caja
    // muestra cuántos escritos junta, pero mide un renglón. Si en alguna tradición
    // visible ese escrito va solo, sí conserva su renglón.
    // Sin la columna Escritos, solo se ven los escritos que tiene al menos una tradición visible.
    if (estado.visibles.indexOf("base") < 0 && ordenesVisibles().length) {
      lista = lista.filter(function (r) { return ordenesVisibles().some(function (id) { return O[id].de[r.id]; }); });
    }
    if (estado.visibles.indexOf("base") < 0) {
      var presentes = {};
      lista.forEach(function (r) { presentes[r.id] = true; });
      var ovs = ordenesVisibles();
      lista = lista.filter(function (r) {
        if (!colgados[r.id] || marcadoPor(r, null)) return true;
        var dentro = ovs.filter(function (oid) { return O[oid].de[r.id]; });
        if (!dentro.length) return true;
        return !dentro.every(function (oid) {
          return O[oid].de[r.id].r.some(function (id) { return id !== r.id && presentes[id] && !colgados[id]; });
        });
      });
    }
    if (estado.ocultarPor && O[estado.ocultarPor]) {
      var h = O[estado.ocultarPor];
      lista = lista.filter(function (r) { return !!h.de[r.id]; });
    }
    return lista;
  }
  // Junta los escritos de una misma caja para que no se parta. Un escrito es "fijo"
  // si la primera columna de orden le da un lugar (por ejemplo, Daniel en las Biblias
  // de 66 libros); los demás son "libres". Recorriendo las tradiciones visibles de
  // izquierda a derecha, cada caja de varios escritos acerca sus escritos libres al
  // último de sus escritos ya acomodados (Susana, Bel y Azarías tras Daniel; la
  // Oración de Manasés junto a las Odas). Los libres que nada acerca quedan donde estaban.
  var colgados = {};
  function juntarCajas(lista, primera) {
    colgados = {};
    var puesto = {};
    lista.forEach(function (r) { if (primera && clave(primera, r) !== null) puesto[r.id] = true; });
    var res = lista.slice();
    function lugar(id) { for (var q = 0; q < res.length; q++) if (res[q].id === id) return q; return -1; }
    ordenesVisibles().forEach(function (oid) {
      O[oid].cajasN.forEach(function (c) {
        if (c.r.length < 2) return;
        var miembros = c.r.filter(function (id) { return lugar(id) >= 0; });
        if (miembros.length < 2) return;
        var fijos = miembros.filter(function (id) { return puesto[id]; });
        var ancla = fijos.length ? Math.max.apply(null, fijos.map(lugar)) : Math.min.apply(null, miembros.map(lugar));
        puesto[res[ancla].id] = true;
        miembros.forEach(function (id) {
          if (puesto[id]) return;
          var r = res.splice(lugar(id), 1)[0];
          ancla = Math.max.apply(null, miembros.filter(function (m) { return puesto[m]; }).map(lugar));
          res.splice(ancla + 1, 0, r);
          puesto[id] = true; colgados[id] = true;
        });
      });
    });
    return res;
  }
  // ¿Alguna tradición visible (distinta de "excepto") tiene activada la opción de
  // marcar sus escritos en las demás, y tiene este escrito?
  function marcadoPor(r, excepto) {
    return ordenesVisibles().some(function (id) { return id !== excepto && estado.ausentes[id] && O[id].de[r.id]; });
  }
  function ordenesVisibles() { return estado.visibles.filter(function (id) { return O[id]; }); }
  function primeraClave() { var c = clavesOrden()[0]; return c ? c.c : null; }

  // Espacio antes de cada fila según la estructura de la primera columna de orden.
  function espacios(filas) {
    var res = [0];
    var pc = primeraClave();
    var o = pc && O[pc] ? O[pc] : null;
    var d = pc && esDato(pc) ? pc.slice(2) : null;
    // Solo hay espacio donde cambia el grupo mayor de la primera columna de orden
    // (por ejemplo, AT y NT), donde empiezan los libros que ese orden no tiene,
    // y entre los grupos de la columna agrupada. Lo demás va pegado.
    var agrupada = d && estado.agruparPor === d;
    for (var i = 1; i < filas.length; i++) {
      var a = filas[i - 1], b = filas[i], e = G.espacio.caja;
      if (o) {
        var ca = o.de[a.id], cb = o.de[b.id];
        if (!!ca !== !!cb) e = (colgados[a.id] || colgados[b.id]) && !(!cb && !colgados[b.id]) ? G.espacio.caja : G.espacio.fuera;
        else if (ca && cb && o.niveles.length && o.niveles[0].de[a.id] !== o.niveles[0].de[b.id]) e = 24;
      } else if (agrupada && valorDato(d, a) !== valorDato(d, b)) e = G.espacio.mayor;
      res.push(e);
    }
    return res;
  }

  function columnas() {
    var cols = estado.visibles.indexOf("base") >= 0 ? [{ id: "base", tipo: "base", ancho: G.ancho.base }] : [];
    // Primero los órdenes; las columnas de dato van hasta la derecha.
    var ids = estado.visibles.filter(function (id) { return O[id]; })
      .concat(DATOS.map(function (d) { return "d:" + d; }).filter(function (id) { return estado.visibles.indexOf(id) >= 0; }));
    ids.forEach(function (id) {
      if (esDato(id)) {
        var d = id.slice(2);
        cols.push({ id: id, tipo: "dato", dato: d, ancho: d === "fecha" ? G.ancho.fecha : G.ancho.dato });
        if (d === "fecha") cols.push({ id: "barra", tipo: "barra", ancho: G.ancho.barra });
      } else if (O[id]) {
        var esPrimera = id === ids[0];
        if (esPrimera && estado.agrup[id]) {
          // La primera tradición lleva sus agrupaciones mayores a su izquierda: de la más gruesa a la más fina.
          for (var m = 0; m < O[id].niveles.length; m++) cols.push({ id: id + "#" + m, tipo: "agrup", orden: O[id], nivel: m, ancho: G.ancho.agrup, izq: true });
        }
        cols.push({ id: id, tipo: "orden", orden: O[id], ancho: G.ancho.orden });
        if (!esPrimera && estado.agrup[id]) {
          for (var n = O[id].niveles.length - 1; n >= 0; n--) {
            cols.push({ id: id + "#" + n, tipo: "agrup", orden: O[id], nivel: n, ancho: G.ancho.agrup });
          }
        }
      }
    });
    // Sin columnas de dato queda un marco chico con su botón + para agregarlas.
    if (!cols.some(function (c) { return c.tipo === "dato"; })) cols.push({ id: "stub", tipo: "stub", ancho: 10 });
    return cols;
  }

  // Cajas de una columna, partidas en tramos contiguos (pedazos).
  function cajasDe(col, filaDe) {
    var grupos = [];
    if (col.tipo === "orden") {
      grupos = col.orden.cajasN.map(function (c) {
        return { num: c.k + 1, nombre: nombreCaja(col.orden, c), r: c.r, total: c.r.length, caja: c };
      });
    } else if (col.tipo === "agrup") {
      grupos = col.orden.niveles[col.nivel].grupos.map(function (gr) {
        return { num: gr.k + 1, nombre: L(gr.n), r: gr.r, total: gr.r.length };
      });
    } else if (col.tipo === "dato" && estado.agruparPor !== col.dato) {
      grupos = RENG.map(function (r) { return { num: null, nombre: textoDatoLibro(col.dato, r), r: [r.id], total: 1, reng: r, suelto: true }; });
    } else if (col.tipo === "dato") {
      var vals = valoresDato(col.dato);
      var por = {};
      RENG.forEach(function (r) { var v = valorDato(col.dato, r); (por[v] = por[v] || []).push(r.id); });
      grupos = vals.map(function (v, k) { return { num: k + 1, nombre: nombreValor(col.dato, v), r: por[v], total: por[v].length, valor: v }; });
    } else if (col.tipo === "base") {
      grupos = RENG.map(function (r) { return { num: null, nombre: nombreR(r), r: [r.id], total: 1, reng: r }; });
    }
    var piezas = [];
    grupos.forEach(function (gr, gi) {
      var idx = gr.r.map(function (id) { return filaDe[id]; }).filter(function (x) { return x !== undefined; }).sort(function (a, b) { return a - b; });
      if (!idx.length) return;
      var tramos = [[idx[0], idx[0]]];
      for (var q = 1; q < idx.length; q++) {
        if (idx[q] === tramos[tramos.length - 1][1] + 1 || (col.tipo === "agrup" && soloAjenos(col.orden, tramos[tramos.length - 1][1] + 1, idx[q]))) tramos[tramos.length - 1][1] = idx[q];
        else tramos.push([idx[q], idx[q]]);
      }
      tramos.forEach(function (tr, ti) {
        piezas.push({ col: col, g: gr, gi: gi, f0: tr[0], f1: tr[1], parte: ti + 1, partes: tramos.length });
      });
    });
    return piezas;
  }

  // ¿Las filas entre a y b (sin incluir b) son todas escritos que esta tradición no tiene?
  // Entonces una agrupación no se parte por ellas (por ejemplo, las adiciones a Daniel).
  var filasActuales = [];
  function soloAjenos(o, a, b) {
    for (var i = a; i < b; i++) if (!filasActuales[i] || o.de[filasActuales[i].id]) return false;
    return true;
  }

  // ---------- color ----------

  function colorDe(col, pieza) {
    var hue;
    if (col.tipo === "orden") hue = col.orden.hue;
    else if (col.tipo === "agrup") hue = (col.orden.hue + 35 + col.nivel * 25) % 360;
    else if (col.tipo === "dato") hue = (DATOS.indexOf(col.dato) * 47 + 20) % 360;
    else return null;
    var var_ = [0, 16, -14, 28, -26, 8, -6, 22][pieza.gi % 8];
    var luz = [58, 50, 64, 46, 60, 54][pieza.gi % 6];
    return "hsl(" + ((hue + var_ + 360) % 360) + ",72%," + luz + "%)";
  }

  // ---------- medir texto ----------

  var lienzoMedida = document.createElement("canvas").getContext("2d");
  function medir(texto, px, peso) {
    lienzoMedida.font = (peso || 500) + " " + px + "px " + getComputedStyle(document.documentElement).getPropertyValue("--fuente");
    return lienzoMedida.measureText(texto).width;
  }
  function recortar(texto, px, peso, max) {
    if (medir(texto, px, peso) <= max) return texto;
    var s = texto;
    while (s.length > 1 && medir(s + "…", px, peso) > max) s = s.slice(0, -1);
    return s.replace(/\s+$/, "") + "…";
  }
  function partirEnDos(texto, px, peso, max) {
    if (medir(texto, px, peso) <= max) return [texto];
    var palabras = texto.split(" ");
    var a = "";
    for (var i = 0; i < palabras.length; i++) {
      var prueba = a ? a + " " + palabras[i] : palabras[i];
      if (medir(prueba, px, peso) > max && a) return [a, recortar(palabras.slice(i).join(" "), px, peso, max)];
      a = prueba;
    }
    return [recortar(texto, px, peso, max)];
  }

  // ---------- dibujo ----------

  function dibujar() {
    var svg = $("grafica");
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute("aria-label", t().ariaGrafica);
    piezasPorId = {};

    var filas = filasVisibles();
    filasActuales = filas;
    var filaDe = {};
    filas.forEach(function (r, i) { filaDe[r.id] = i; });
    var esp = espacios(filas);
    var ys = [], y = G.margenY + G.encabezado;
    filas.forEach(function (r, i) { y += esp[i]; ys.push(y); y += G.fila; });
    var alto = y + G.margenY + 6;

    var cols = columnas();
    var x = G.margenX + 44;   // a la izquierda queda el botón + de las tradiciones
    cols.forEach(function (c, i) {
      c.x = x;
      x += c.ancho + (cols[i + 1] && cols[i + 1].tipo === "barra" ? 10 : G.sep);
    });
    var ancho = x - G.sep + G.margenX;
    // La fecha y su línea del tiempo son una sola columna: comparten encabezado y marco.
    cols.forEach(function (c, i) { if (c.tipo === "dato" && c.dato === "fecha" && cols[i + 1] && cols[i + 1].tipo === "barra") c.anchoEnc = cols[i + 1].x + cols[i + 1].ancho - c.x; });
    contenido.ancho = ancho; contenido.alto = alto;

    el("rect", { "class": "base", x: 0, y: 0, width: ancho, height: alto }, svg);
    // Las columnas de dato (y la línea del tiempo) van en un marco aparte:
    // son datos de cada escrito, no tradiciones.
    ultimasCols = cols;
    var datosCols = cols.filter(function (c) { return c.tipo === "dato" || c.tipo === "barra" || c.tipo === "stub"; });
    var soloStub = datosCols.length === 1 && datosCols[0].tipo === "stub";
    // Al exportar no entran ni el marco vacío ni el espacio que ocupa.
    contenido.anchoExportar = soloStub ? datosCols[0].x - G.sep + G.margenX : contenido.ancho;
    if (soloStub) {
      // Sin columnas de dato: solo una línea punteada con su botón + para agregarlas.
      var gv = el("g", { "class": "marco-datos vacio" }, svg);
      var xv = datosCols[0].x;
      el("line", { "class": "marco-datos-linea", x1: xv, x2: xv, y1: G.margenY + 28, y2: alto - G.margenY }, gv);
      botonMas(gv, xv, G.margenY + 12.5, "datos");
    } else if (datosCols.length) {
      var dx0 = datosCols[0].x - 14, dx1 = datosCols[datosCols.length - 1].x + datosCols[datosCols.length - 1].ancho + 14;
      var gm = el("g", { "class": "marco-datos" }, svg);
      el("rect", { "class": "marco-datos-fondo", x: dx0, y: G.margenY - 26, width: dx1 - dx0, height: alto - G.margenY + 20, rx: 14 }, gm);
      var etq = el("text", { "class": "marco-datos-etiqueta", x: dx0 + 14, y: G.margenY - 10 }, gm);
      etq.textContent = t().marcoDatos;
      botonMas(gm, dx0 + 14 + medir(t().marcoDatos, 10, 700) + t().marcoDatos.length * 1.25 + 20, G.margenY - 13.5, "datos");
    }
    botonMas(svg, G.margenX + 13, G.margenY + 12.5, "ordenes");
    cols.forEach(function (c) {
      if (c.anchoEnc) el("rect", { "data-c": "d:fecha", "class": "marco-columna", x: c.x - 6, y: G.margenY - 2, width: c.anchoEnc + 12, height: alto - G.margenY - 4, rx: 10 }, svg);
    });
    var capaSombras = el("g", { "class": "capa-sombras" }, svg);
    var capaConectores = el("g", { "class": "capa-conectores" }, svg);
    var capaCajas = el("g", { "class": "capa-cajas" }, svg);
    var capaEnc = el("g", { "class": "capa-encabezados" }, svg);

    function yDe(f) { return ys[f]; }
    function altoDe(p) { return ys[p.f1] + G.fila - ys[p.f0]; }

    var idPieza = 0;
    var cubre = cols.map(function () { return {}; });
    cols.forEach(function (col, ci) {
      if (col.tipo === "stub") return;
      dibujarEncabezado(capaEnc, col, filas.length);
      if (col.tipo === "barra") { dibujarBarras(capaCajas, col, filas, ys); return; }
      var piezas = cajasDe(col, filaDe);
      if (col.tipo === "orden") {
        // Hueco: escrito que esta tradición no tiene y que otra tradición pidió marcar.
        filas.forEach(function (r, i) {
          if (col.orden.de[r.id] || !marcadoPor(r, col.id)) return;
          cubre[ci][i] = true;   // el hueco cuenta como presencia: no hace falta línea que lo cruce
          var gh = el("g", { "class": "hueco", "data-r": r.id, "data-c": col.id }, capaCajas);
          el("rect", { x: col.x, y: ys[i] + 1, width: col.ancho, height: G.fila - 2, rx: 6 }, gh);
          // El nombre a la izquierda; "no está aquí" como etiqueta aparte a la derecha.
          var etq = t().noEsta;
          var anchoEtq = medir(etq, 9, 600) + 12;
          var th = el("text", { "class": "hueco-nombre", x: col.x + 10, y: ys[i] + G.fila / 2 + 4 }, gh);
          th.textContent = recortar(nombreR(r), 11, 400, col.ancho - anchoEtq - 20);
          el("rect", { "class": "hueco-etiqueta-fondo", x: col.x + col.ancho - anchoEtq - 5, y: ys[i] + 5, width: anchoEtq, height: G.fila - 10, rx: 6 }, gh);
          var te = el("text", { "class": "hueco-etiqueta", x: col.x + col.ancho - anchoEtq / 2 - 5, y: ys[i] + G.fila / 2 + 3.2, "text-anchor": "middle" }, gh);
          te.textContent = etq;
        });
      }
      var elegida = col.id === primeraClave() && col.tipo !== "agrup";
      piezas.forEach(function (p) {
        for (var q = p.f0; q <= p.f1; q++) cubre[ci][q] = true;
        p.id = "p" + (idPieza++);
        piezasPorId[p.id] = p;
        var y0 = yDe(p.f0), h = altoDe(p);
        var varias = p.g.total > 1 && col.tipo !== "base";
        var color = varias ? colorDe(col, p) : null;
        var rs = p.g.r.filter(function (id) { return filaDe[id] !== undefined; }).join(" ");
        // Sombra: solo para las uniones del orden elegido y sus agrupaciones.
        if (varias && elegida && p.f1 > p.f0) {
          el("rect", { "class": "sombra", "data-r": rs, x: cols[0].x, y: y0, width: col.x - cols[0].x, height: h, rx: 4, fill: color }, capaSombras);
        }
        // Conector: busca hacia la izquierda la columna más cercana que tenga este renglón.
        // Si es la de al lado, un renglón suelto no lleva línea (ya se ve la liga) y
        // una caja de varios lleva su llave. Si está lejos, una línea punteada la une.
        if (col.izq && p.f1 > p.f0 && cols[ci + 1]) {
          // Agrupación a la izquierda: la llave abre hacia la derecha, hacia lo que agrupa.
          var gI = el("g", { "class": "conector", "data-r": rs }, capaConectores);
          dibujarLlaveIzq(gI, col.x + col.ancho + 4, cols[ci + 1].x - 4, y0 + 2, y0 + h - 2, color || "var(--linea)");
        }
        if (ci > 0 && col.tipo !== "barra" && !cols[ci - 1].izq) {
          var j = ci - 1;
          while (j > 0 && (cols[j].tipo === "barra" || cols[j].tipo === "stub" || !cubre[j][p.f0])) j--;
          var src = cols[j], junto = j === ci - 1 || (j === ci - 2 && cols[ci - 1].tipo === "barra");
          var hayOrigen = !!cubre[j][p.f0] && src.tipo !== "barra" && src.tipo !== "stub";
          var xb = col.x - 4, xs = src.x + src.ancho + 4;
          var gC = el("g", { "class": "conector", "data-r": rs }, capaConectores);
          if (!hayOrigen) { /* nada a la izquierda tiene este renglón */ }
          else if (p.f1 > p.f0) {
            // Lejos: la llave queda pegada a la columna de origen y una línea punteada llega a la caja.
            var xll = junto ? xb : xs + G.sep - 8;
            dibujarLlave(gC, xs, xll, y0 + 2, y0 + h - 2, color || "var(--linea)");
            if (!junto) el("line", { "class": "linea-lejos", x1: xll, x2: xb, y1: y0 + h / 2, y2: y0 + h / 2 }, gC);
          } else if (!junto) {
            el("line", { "class": "linea-lejos", x1: xs, x2: xb, y1: y0 + h / 2, y2: y0 + h / 2 }, gC);
          }
        }
        dibujarCaja(capaCajas, col, p, y0, h, color, rs);
      });
    });
    aplicarVista();
    if (recienMovida) {
      Array.prototype.forEach.call(svg.querySelectorAll('[data-c="' + recienMovida + '"]'), function (n) { n.classList.add("recien-movida"); });
    }
  }

  function botonMas(padre, cx, cy, que) {
    var tt = t();
    var g = el("g", { "class": "accion accion-mas", "data-accion": "agregar", "data-col": que, tabindex: 0, role: "button" }, padre);
    var ti = el("title", {}, g); ti.textContent = que === "datos" ? tt.mas.datos : tt.mas.ordenes;
    el("circle", { cx: cx, cy: cy, r: 11 }, g);
    el("path", { "class": "icono-trazo", d: "M" + (cx - 5) + "," + cy + " H" + (cx + 5) + " M" + cx + "," + (cy - 5) + " V" + (cy + 5) }, g);
  }

  function dibujarLlave(g, xa, xb, y0, y1, color) {
    var xm = (xa + xb) / 2 - 2, r = Math.min(6, (y1 - y0) / 4), ym = (y0 + y1) / 2;
    var d = "M" + xa + "," + y0 + " Q" + xm + "," + y0 + " " + xm + "," + (y0 + r) +
      " L" + xm + "," + (ym - r) + " Q" + xm + "," + ym + " " + (xm + 6) + "," + ym +
      " Q" + xm + "," + ym + " " + xm + "," + (ym + r) +
      " L" + xm + "," + (y1 - r) + " Q" + xm + "," + y1 + " " + xa + "," + y1;
    el("path", { "class": "llave", d: d, stroke: color }, g);
    el("line", { "class": "linea-paso", x1: xm + 6, x2: xb, y1: ym, y2: ym }, g);
  }

  function dibujarLlaveIzq(g, xa, xb, y0, y1, color) {
    var xm = (xa + xb) / 2 + 2, r = Math.min(6, (y1 - y0) / 4), ym = (y0 + y1) / 2;
    var d = "M" + xb + "," + y0 + " Q" + xm + "," + y0 + " " + xm + "," + (y0 + r) +
      " L" + xm + "," + (ym - r) + " Q" + xm + "," + ym + " " + (xm - 6) + "," + ym +
      " Q" + xm + "," + ym + " " + xm + "," + (ym + r) +
      " L" + xm + "," + (y1 - r) + " Q" + xm + "," + y1 + " " + xb + "," + y1;
    el("path", { "class": "llave", d: d, stroke: color }, g);
    el("line", { "class": "linea-paso", x1: xa, x2: xm - 6, y1: ym, y2: ym }, g);
  }

  function dibujarCaja(capa, col, p, y0, h, color, rs) {
    var g = el("g", { "class": "caja " + (color ? "tono-color" : "tono-neutro") + (col.tipo === "base" ? " es-base" : ""), "data-p": p.id, "data-r": rs, "data-c": grupoCol(col), tabindex: 0 }, capa);
    var w = col.ancho;
    el("rect", { "class": "caja-fondo", x: col.x, y: y0 + 1, width: w, height: h - 2, rx: 6, fill: color || undefined, stroke: color || undefined }, g);

    if (col.tipo === "base") {
      var r = p.g.reng;
      var franja = COLOR_TIPO[r.tipo];
      if (franja) el("rect", { "class": "franja-tipo", x: col.x + 1, y: y0 + 3, width: 3.5, height: h - 6, rx: 1.5, fill: franja }, g);
      var nom = recortar(nombreR(r), 12, 500, w - 22);
      var tx = el("text", { "class": "caja-nombre" + (r.tipo === "per" ? " perdido" : ""), x: col.x + 11, y: y0 + h / 2 + 4.2 }, g);
      tx.textContent = nom;
      return;
    }

    var o = col.orden;
    var reconstruido = o && o.reconstruido && col.tipo === "orden";
    var xNum = col.x + 8, anchoNum = 2;
    if (p.g.num !== null) {
      var numTxt = String(p.g.num) + (reconstruido ? "*" : "");
      var tn = el("text", { "class": "caja-numero", x: xNum, y: y0 + h / 2 + 4 }, g);
      tn.textContent = numTxt;
      anchoNum = Math.max(18, medir(numTxt, 10.5, 650) + 6);
    }
    var cuenta = p.g.total > 1 ? String(p.g.total) : "";
    var anchoCuenta = cuenta ? medir(cuenta, 11.5, 650) + 10 : 2;
    var parteTxt = p.partes > 1 ? p.parte + "/" + p.partes : "";
    var anchoParte = parteTxt ? medir(parteTxt, 10, 600) + 8 : 0;
    var disponible = w - anchoNum - anchoCuenta - anchoParte - 12;
    var varias = p.g.total > 1;
    var px = p.g.suelto ? 11.5 : 12.5;
    var lineas = h >= 40 ? partirEnDos(p.g.nombre, px, varias ? 650 : 500, disponible) : [recortar(p.g.nombre, px, varias ? 650 : 500, disponible)];
    var tx2 = el("text", { "class": "caja-nombre" + (varias ? " varias" : "") + (p.g.suelto ? " suelto" : ""), x: xNum + anchoNum, y: y0 + h / 2 + 4.3 - (lineas.length - 1) * 7.5 }, g);
    lineas.forEach(function (ln, i) {
      var s = el("tspan", { x: xNum + anchoNum, dy: i ? 15 : 0 }, tx2);
      s.textContent = ln;
    });
    if (parteTxt) {
      var tp = el("text", { "class": "caja-parte", x: col.x + w - anchoCuenta - 4, y: y0 + h / 2 + 4, "text-anchor": "end" }, g);
      tp.textContent = parteTxt;
    }
    if (cuenta) {
      var tc = el("text", { "class": "caja-cuenta", x: col.x + w - 8, y: y0 + h / 2 + 4.2, "text-anchor": "end" }, g);
      tc.textContent = cuenta;
    }
  }

  // Columna movible a la que pertenece un elemento: las agrupaciones van con su
  // tradición y la línea del tiempo con la fecha.
  function grupoCol(col) { return col.tipo === "agrup" ? col.orden.id : col.tipo === "barra" ? "d:fecha" : col.id; }

  function dibujarEncabezado(capa, col, nFilas) {
    var tt = t();
    var g = el("g", { "class": "encabezado", "data-col": col.id, "data-c": grupoCol(col) }, capa);
    var movible = col.tipo === "orden" || col.tipo === "dato";
    var W0 = col.anchoEnc || col.ancho;
    if (movible) {
      // Zona de agarre: todo el encabezado menos los botones. El ícono ⠿ aparece al pasar el mouse.
      el("rect", { "class": "zona-agarre", x: col.x - 16, y: G.margenY - 2, width: W0 - 34, height: G.encabezado - 10, "data-mover": col.id, fill: "transparent" }, g);
      var ga = el("g", { "class": "agarre", "data-mover": col.id }, g);
      [0, 1, 2].forEach(function (f) { [0, 1].forEach(function (c2) { el("circle", { cx: col.x - 10 + c2 * 4.5, cy: G.margenY + 7 + f * 5, r: 1.3 }, ga); }); });
    }
    var titulo, sub, acciones = col.tipo !== "agrup" && col.tipo !== "barra";
    if (!movible && acciones) el("rect", { "class": "zona-encabezado", x: col.x - 4, y: G.margenY - 2, width: W0 + 8, height: G.encabezado - 10, fill: "transparent" }, g);
    if (col.tipo === "base") { titulo = tt.libros; sub = tt.librosSub(nFilas); }
    else if (col.tipo === "orden") {
      titulo = L(col.orden.nombre);
      sub = tt.cajasSub(col.orden.cajasN.length) + (estado.ocultarPor === col.orden.id ? " · " + tt.soloEste : "");
    } else if (col.tipo === "agrup") { titulo = L(col.orden.niveles[col.nivel].nivel); sub = L(col.orden.nombre); }
    else if (col.tipo === "dato") { titulo = tt.datos[col.dato]; sub = ""; }
    else if (col.tipo === "barra") { titulo = ""; sub = ""; }

    var W = col.anchoEnc || col.ancho;
    var anchoTexto = W - (acciones ? 50 : 4);
    var lineas = partirEnDos(titulo, 13.5, 650, anchoTexto);
    var y0 = G.margenY + 16;
    var tx = el("text", { "class": "encabezado-titulo" + (col.tipo === "orden" ? " con-ayuda" : "") + (col.tipo === "orden" || col.tipo === "dato" ? " movible" : ""), x: col.x + 2, y: y0, "data-col": col.id, "data-mover": col.tipo === "orden" || col.tipo === "dato" ? col.id : null }, g);
    lineas.forEach(function (ln, i) { var s = el("tspan", { x: col.x + 2, dy: i ? 16 : 0 }, tx); s.textContent = ln; });
    if (sub) {
      var ts = el("text", { "class": "encabezado-sub", x: col.x + 2, y: y0 + 16 * lineas.length + 1 }, g);
      ts.textContent = recortar(sub, 10.5, 400, col.ancho - 4);
    }
    if (col.tipo === "barra") { dibujarEje(g, col); return; }
    el("line", { "class": "encabezado-linea", x1: col.x, x2: col.x + W, y1: G.margenY + G.encabezado - 10, y2: G.margenY + G.encabezado - 10 }, g);

    if (acciones) {
      var k = indiceOrden(col.id), dir = k >= 0 ? estado.orden[k].dir : 0;
      var bo = el("g", { "class": "accion accion-ordenar" + (dir ? " activa" : ""), "data-accion": "ordenar", "data-col": col.id, tabindex: 0, role: "button" }, g);
      var tit = el("title", {}, bo); tit.textContent = dir === 1 ? tt.ordenAsc : dir === -1 ? tt.ordenDesc : tt.ordenNo;
      el("rect", { x: col.x + W - 46, y: G.margenY + 2, width: 21, height: 21, rx: 6 }, bo);
      dibujarIconoOrdenar(bo, col.x + W - 35.5, G.margenY + 12.5, dir);
      if (dir && estado.orden.length > 1) {
        var tp = el("text", { "class": "orden-prioridad", x: col.x + W - 50, y: G.margenY + 17, "text-anchor": "end" }, g);
        tp.textContent = String(k + 1);
      }
      var bm = el("g", { "class": "accion accion-menu", "data-accion": "menu", "data-col": col.id, tabindex: 0, role: "button" }, g);
      var tit2 = el("title", {}, bm); tit2.textContent = tt.menu;
      el("rect", { x: col.x + W - 22, y: G.margenY + 2, width: 21, height: 21, rx: 6 }, bm);
      [-5, 0, 5].forEach(function (dx) { el("circle", { cx: col.x + W - 11.5 + dx, cy: G.margenY + 12.5, r: 1.5 }, bm); });
      // Quitar la columna: ✕ en un círculo rojo, en la esquina del encabezado; aparece al pasar el mouse.
      var bq = el("g", { "class": "accion accion-quitar", "data-accion": "quitar", "data-col": col.id, tabindex: 0, role: "button" }, g);
      var tit3 = el("title", {}, bq); tit3.textContent = tt.menuOcultarColumna;
      var qx = col.x + W + 3, qy = G.margenY - 8;
      el("circle", { cx: qx, cy: qy, r: 8 }, bq);
      el("path", { "class": "icono-trazo", d: "M" + (qx - 3) + "," + (qy - 3) + " L" + (qx + 3) + "," + (qy + 3) + " M" + (qx + 3) + "," + (qy - 3) + " L" + (qx - 3) + "," + (qy + 3) }, bq);
    }
  }

  function dibujarIconoOrdenar(g, cx, cy, dir) {
    if (dir === 1 || dir === -1) {
      // Flecha hacia abajo: de arriba hacia abajo; hacia arriba: al revés.
      var s = dir;
      el("path", { "class": "icono-trazo", d: "M" + cx + "," + (cy - 6 * s) + " V" + (cy + 6 * s) + " M" + (cx - 4) + "," + (cy + 2 * s) + " L" + cx + "," + (cy + 6 * s) + " L" + (cx + 4) + "," + (cy + 2 * s) }, g);
      return;
    }
    el("path", { "class": "icono-trazo", d: "M" + (cx - 3) + "," + (cy + 5) + " V" + (cy - 5) + " M" + (cx - 6) + "," + (cy - 2) + " L" + (cx - 3) + "," + (cy - 5) + " L" + cx + "," + (cy - 2) +
      " M" + (cx + 3) + "," + (cy - 5) + " V" + (cy + 5) + " M" + cx + "," + (cy + 2) + " L" + (cx + 3) + "," + (cy + 5) + " L" + (cx + 6) + "," + (cy + 2) }, g);
  }

  // ---------- barras de fecha ----------

  // Eje por tramos: de −1500 a 0 ocupa la mitad; de 0 a 100 (el NT), un tercio;
  // de 100 a 1600, lo que sobra. Así los libros del NT no caen en el mismo punto.
  var TRAMOS = [[-1500, 0, 0, 0.5], [0, 100, 0.5, 0.84], [100, 1600, 0.84, 1]];
  function xAnio(col, y) {
    y = Math.min(Math.max(y, -1500), 1600);
    var f = 1;
    for (var i = 0; i < TRAMOS.length; i++) {
      var t0 = TRAMOS[i];
      if (y <= t0[1]) { f = t0[2] + (y - t0[0]) / (t0[1] - t0[0]) * (t0[3] - t0[2]); break; }
    }
    return col.x + 6 + f * (col.ancho - 12);
  }
  function dibujarEje(g, col) {
    var yEje = G.margenY + G.encabezado - 16;
    [[-1500, "−1500"], [-1000, "−1000"], [-500, "−500"], [0, "0"], [25, ""], [50, "50"], [75, ""], [100, "100"], [1600, "1600"]].forEach(function (m) {
      var x = xAnio(col, m[0]);
      el("line", { "class": "eje-marca", x1: x, x2: x, y1: yEje - (m[1] ? 3 : 2), y2: yEje + (m[1] ? 3 : 2) }, g);
      if (m[1]) {
        var tx = el("text", { "class": "eje-texto", x: x, y: yEje - 6, "text-anchor": m[0] === 1600 ? "end" : m[0] === -1500 ? "start" : "middle" }, g);
        tx.textContent = m[1];
      }
    });
    el("line", { "class": "eje-marca", x1: xAnio(col, -1500), x2: xAnio(col, 1600), y1: yEje, y2: yEje }, g);
    var xc = xAnio(col, 100);
    el("path", { "class": "eje-corte", d: "M" + (xc - 2) + "," + (yEje + 5) + " l4,-10" }, g);
  }
  var idGrad = 0;
  function dibujarBarras(capa, col, filas, ys) {
    var defs = el("defs", {}, capa);
    var x0 = xAnio(col, 0), x100 = xAnio(col, 100);
    filas.forEach(function (r, i) {
      var y = ys[i] + G.fila / 2;
      var g = el("g", { "class": "barra", "data-r": r.id, "data-c": "d:fecha" }, capa);
      el("line", { "class": "barra-guia", x1: col.x, x2: col.x + col.ancho, y1: y, y2: y }, g);
      el("line", { "class": "barra-cero", x1: x0, x2: x0, y1: ys[i] + 3, y2: ys[i] + G.fila - 3 }, g);
      el("line", { "class": "barra-cero tenue", x1: x100, x2: x100, y1: ys[i] + 3, y2: ys[i] + G.fila - 3 }, g);
      if (!r.fp) {
        var q = el("text", { "class": "barra-desconocida", x: col.x + col.ancho - 4, y: y + 4, "text-anchor": "end" }, g);
        q.textContent = "?";
        return;
      }
      r.fp.alts.forEach(function (a) {
        var de = a.de ? a.de.y : a.a.y - 150, al = a.a ? a.a.y + (a.a.dec ? 9 : 0) : de;
        var xa = xAnio(col, de), xb = Math.max(xAnio(col, al), xa + 3);
        var estA = !a.de || a.de.est, estB = a.a && a.a.est;
        var id = "gb" + (idGrad++);
        var lg = el("linearGradient", { id: id, x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
        var color = COLOR_TIPO[r.tipo] || "var(--acento)";
        el("stop", { offset: "0", "stop-color": color, "stop-opacity": estA ? 0.1 : 0.95 }, lg);
        el("stop", { offset: estA ? "0.45" : "0", "stop-color": color, "stop-opacity": 0.95 }, lg);
        el("stop", { offset: estB ? "0.55" : "1", "stop-color": color, "stop-opacity": 0.95 }, lg);
        el("stop", { offset: "1", "stop-color": color, "stop-opacity": estB ? 0.1 : 0.95 }, lg);
        var ext = (estA ? 4 : 0);
        el("rect", { "class": "barra-rango", x: xa - ext, y: y - 4, width: xb - xa + ext + (estB ? 4 : 0), height: 8, rx: 3, fill: "url(#" + id + ")" }, g);
      });
    });
  }

  // ---------- vista: zoom y arrastre ----------

  var vista = { x: 0, y: 0, s: 1, tocada: false };
  var ESCALA_LEGIBLE = 0.75, ZOOM_MAXIMO = 4, PASO_BOTON = 1.3;

  function medidas() {
    var r = $("grafica").getBoundingClientRect();
    return { w: Math.max(r.width, 1), h: Math.max(r.height, 1), izq: r.left, arr: r.top };
  }
  function limitesEscala(m) {
    var completo = Math.min(m.w / contenido.ancho, m.h / contenido.alto);
    return { min: Math.min(completo * 0.9, 0.5), max: Math.max(completo, 1) * ZOOM_MAXIMO };
  }
  // Al abrir: la gráfica completa si así se lee; si no, ajustada al ancho
  // sin bajar de la escala legible, desde arriba.
  function vistaInicial() {
    var m = medidas();
    var completo = Math.min(m.w / contenido.ancho, m.h / contenido.alto);
    vista.s = completo >= ESCALA_LEGIBLE ? Math.min(completo, 1.25) : Math.max(Math.min(m.w / contenido.ancho, 1.1), ESCALA_LEGIBLE);
    var vw = m.w / vista.s, vh = m.h / vista.s;
    // Centrada si cabe; si no, desde el borde izquierdo y desde arriba.
    vista.x = contenido.ancho < vw ? (contenido.ancho - vw) / 2 : 0;
    vista.y = contenido.alto < vh ? (contenido.alto - vh) / 2 : 0;
  }
  function acotarEje(pos, visible, total) {
    if (visible >= total) return (total - visible) / 2;
    return Math.min(Math.max(pos, 0), total - visible);
  }
  function aplicarVista() {
    var m = medidas();
    var lim = limitesEscala(m);
    vista.s = Math.min(Math.max(vista.s, lim.min), lim.max);
    var vw = m.w / vista.s, vh = m.h / vista.s;
    // Se puede arrastrar más allá del contenido en cualquier dirección; solo se
    // evita perderlo del todo: siempre queda a la vista un borde de un décimo de pantalla.
    vista.x = Math.min(Math.max(vista.x, -vw * 0.9), contenido.ancho - vw * 0.1);
    vista.y = Math.min(Math.max(vista.y, -vh * 0.9), contenido.alto - vh * 0.1);
    $("grafica").setAttribute("viewBox", [vista.x, vista.y, vw, vh].map(function (v) { return v.toFixed(2); }).join(" "));
  }
  function zoomEn(px, py, factor) {
    var ux = vista.x + px / vista.s, uy = vista.y + py / vista.s;
    var lim = limitesEscala(medidas());
    vista.s = Math.min(Math.max(vista.s * factor, lim.min), lim.max);
    vista.x = ux - px / vista.s; vista.y = uy - py / vista.s;
    vista.tocada = true;
    aplicarVista();
  }
  function zoomAlCentro(factor) { var m = medidas(); zoomEn(m.w / 2, m.h / 2, factor); }

  function conectarVista() {
    var svg = $("grafica");
    var punteros = {}, arrastre = null, pellizco = null;
    function cuantos() { return Object.keys(punteros).length; }
    function lista() { return Object.keys(punteros).map(function (k) { return punteros[k]; }); }
    function iniciarArrastre(p) { arrastre = { x0: p.x, y0: p.y, vx: vista.x, vy: vista.y, movido: false }; }
    function iniciarPellizco() {
      var ps = lista(), m = medidas();
      var mx = (ps[0].x + ps[1].x) / 2 - m.izq, my = (ps[0].y + ps[1].y) / 2 - m.arr;
      pellizco = { d0: Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) || 1, s0: vista.s, ux: vista.x + mx / vista.s, uy: vista.y + my / vista.s };
    }
    svg.addEventListener("wheel", function (e) {
      e.preventDefault();
      var unidad = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      var m = medidas();
      if (e.shiftKey || (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey)) {
        vista.x += (e.deltaX || e.deltaY) * unidad / vista.s; vista.tocada = true; aplicarVista();
      } else zoomEn(e.clientX - m.izq, e.clientY - m.arr, Math.exp(-e.deltaY * unidad * 0.0015));
      if (!fijado) { quitarResaltado(); ocultarDetalle(); }
    }, { passive: false });
    var mover = null;
    function xSvg(clientX) { return vista.x + (clientX - medidas().izq) / vista.s; }
    function empezarMover(m) {
      m.movido = true;
      try { svg.setPointerCapture(m.pid); } catch (err) { /* sin captura */ }
      svg.classList.add("moviendo-columna");
      if (!esDato(m.id)) svg.classList.add("moviendo-tradicion");
      ocultarDetalle(); quitarResaltado(); cerrarMenus();
      // Fantasma: copia de toda la columna (encabezado y cajas) que sigue al puntero.
      m.fantasma = el("g", { "class": "fantasma-columna" }, svg);
      Array.prototype.forEach.call(svg.querySelectorAll('[data-c="' + m.id + '"]'), function (n) {
        m.fantasma.appendChild(n.cloneNode(true));
        n.classList.add("origen-movido");
      });
      try {
        var bb = m.fantasma.getBBox();
        var fondo = el("rect", { "class": "fantasma-fondo", x: bb.x - 8, y: bb.y - 6, width: bb.width + 16, height: bb.height + 12, rx: 12 });
        m.fantasma.insertBefore(fondo, m.fantasma.firstChild);
      } catch (err) { /* sin medidas */ }
      m.linea = el("g", { "class": "linea-insercion" }, svg);
    }
    function cancelarMover() {
      if (!mover) return;
      if (mover.fantasma) mover.fantasma.remove();
      if (mover.linea) mover.linea.remove();
      Array.prototype.forEach.call(svg.querySelectorAll(".origen-movido"), function (n) { n.classList.remove("origen-movido"); });
      svg.classList.remove("moviendo-columna", "moviendo-tradicion");
      clearTimeout(mover.reloj);
      mover = null;
    }
    moverCancelable = cancelarMover;
    function pintarInsercion(m, x) {
      var dest = destinoColumna(m.id, x);
      while (m.linea.firstChild) m.linea.removeChild(m.linea.firstChild);
      el("line", { x1: dest.x, x2: dest.x, y1: G.margenY - 4, y2: contenido.alto - G.margenY }, m.linea);
      el("path", { d: "M" + (dest.x - 6) + "," + (G.margenY - 10) + " l6,7 l6,-7 z" }, m.linea);
    }
    svg.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      svg.ignorarClic = false;
      var tit = e.target.closest && e.target.closest("[data-mover]");
      if (tit && !Object.keys(punteros).length) {
        var m = { id: tit.getAttribute("data-mover"), x0: e.clientX, y0: e.clientY, movido: false, pid: e.pointerId };
        if (e.pointerType === "mouse" || e.pointerType === "pen") { mover = m; return; }
        // En pantalla táctil, arrastrar mueve la gráfica; una pulsación larga agarra la columna.
        m.espera = true;
        m.reloj = setTimeout(function () {
          if (mover !== m || (arrastre && arrastre.movido)) return;
          m.espera = false; arrastre = null; delete punteros[m.pid];
          empezarMover(m); pintarInsercion(m, xSvg(m.x0));
          if (navigator.vibrate) navigator.vibrate(15);
        }, 380);
        mover = m;
      }
      punteros[e.pointerId] = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (cuantos() === 1) iniciarArrastre(punteros[e.pointerId]);
      else if (cuantos() === 2) { arrastre = null; iniciarPellizco(); }
    });
    svg.addEventListener("pointermove", function (e) {
      if (mover && e.pointerId === mover.pid) {
        if (mover.espera) {
          if (Math.hypot(e.clientX - mover.x0, e.clientY - mover.y0) > 8) { clearTimeout(mover.reloj); mover = null; }
        } else {
          var dx = (e.clientX - mover.x0) / vista.s;
          if (!mover.movido && Math.abs(e.clientX - mover.x0) > 5) empezarMover(mover);
          if (mover.movido) {
            mover.fantasma.setAttribute("transform", "translate(" + dx + ",0)");
            pintarInsercion(mover, xSvg(e.clientX));
          }
          return;
        }
      }
      var p = punteros[e.pointerId];
      if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      if (pellizco && cuantos() >= 2) {
        var ps = lista(), m = medidas();
        var d = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) || 1;
        var mx = (ps[0].x + ps[1].x) / 2 - m.izq, my = (ps[0].y + ps[1].y) / 2 - m.arr;
        var lim = limitesEscala(m);
        vista.s = Math.min(Math.max(pellizco.s0 * d / pellizco.d0, lim.min), lim.max);
        vista.x = pellizco.ux - mx / vista.s; vista.y = pellizco.uy - my / vista.s;
        vista.tocada = true; svg.ignorarClic = true; aplicarVista();
        return;
      }
      if (!arrastre) return;
      var dx = e.clientX - arrastre.x0, dy = e.clientY - arrastre.y0;
      if (!arrastre.movido && Math.hypot(dx, dy) > 4) {
        arrastre.movido = true; svg.ignorarClic = true;
        try { svg.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
        svg.classList.add("arrastrando");
        if (!fijado) quitarResaltado();
        ocultarDetalle(); cerrarMenus();
      }
      if (arrastre.movido) {
        vista.x = arrastre.vx - dx / vista.s; vista.y = arrastre.vy - dy / vista.s;
        vista.tocada = true; aplicarVista();
      }
    });
    function soltar(e) {
      if (mover && e.pointerId === mover.pid && !mover.espera) {
        var m = mover, x = xSvg(e.clientX);
        cancelarMover();
        if (m.movido) { svg.ignorarClic = true; moverColumna(m.id, x); }
        return;
      }
      if (mover && e.pointerId === mover.pid) { clearTimeout(mover.reloj); mover = null; }
      if (!punteros[e.pointerId]) return;
      delete punteros[e.pointerId];
      if (cuantos() < 2) pellizco = null;
      if (cuantos() === 1) iniciarArrastre(lista()[0]);
      if (cuantos() === 0) { arrastre = null; svg.classList.remove("arrastrando"); }
    }
    svg.addEventListener("pointerup", soltar);
    svg.addEventListener("pointercancel", soltar);
    $("btn-acercar").addEventListener("click", function () { zoomAlCentro(PASO_BOTON); });
    $("btn-alejar").addEventListener("click", function () { zoomAlCentro(1 / PASO_BOTON); });
    $("btn-ajustar").addEventListener("click", function () { vista.tocada = false; vistaInicial(); aplicarVista(); });
    window.addEventListener("resize", function () { if (!vista.tocada) vistaInicial(); aplicarVista(); });
  }

  // ---------- resaltado ----------

  function resaltar(rs) {
    var svg = $("grafica");
    var set = {}; rs.forEach(function (id) { set[id] = true; });
    svg.classList.add("enfocando");
    Array.prototype.forEach.call(svg.querySelectorAll("[data-r]"), function (e) {
      var lista = e.getAttribute("data-r").split(" ");
      var toca = lista.some(function (id) { return set[id]; });
      e.classList.toggle("activo", toca);
    });
  }
  function quitarResaltado() {
    var svg = $("grafica");
    svg.classList.remove("enfocando");
    Array.prototype.forEach.call(svg.querySelectorAll(".activo"), function (e) { e.classList.remove("activo"); });
  }

  // ---------- detalle ----------

  function fila(cont, etiqueta, valor, clase) {
    var d = html("div", "detalle-fila" + (clase ? " " + clase : ""), null, cont);
    html("span", "detalle-etq", etiqueta, d);
    var v = html("span", "detalle-val", null, d);
    if (typeof valor === "string") v.textContent = valor; else if (valor) v.appendChild(valor);
    return d;
  }

  function textoAutor(r) {
    var tt = t();
    if (!r.autor[0]) return tt.desconocido;
    return (estado.idioma === "es" ? r.autor[0] : r.autor[1]) + (r.autorInc ? "*" : "");
  }
  function textoIdioma(r) {
    var tt = t();
    var s = r.idioma.length ? r.idioma.map(function (c) { return tt.idiomas[c]; }).join(tt.y) + (r.idiomaInc ? "*" : "") : tt.desconocido;
    if (r.conservado) s += " (" + tt.conservado + tt.idiomas[r.conservado].toLowerCase() + ")";
    return s;
  }
  function textoHebreo(r) {
    var tt = t();
    if (r.heb) return r.heb + (r.tr ? " · " + r.tr : "");
    var orig = r.idioma.indexOf("heb") >= 0 || r.idioma.indexOf("arc") >= 0;
    return orig ? tt.desconocido : tt.noAplica;
  }

  function detalleRenglon(det, r) {
    var tt = t(), d = tt.d;
    html("strong", "detalle-titulo", nombreR(r), det);
    var tipo = html("div", "detalle-capa", tt.tipos[r.tipo] + " · " + tt.testamentos[r.test || "ninguno"], det);
    if (COLOR_TIPO[r.tipo]) tipo.style.borderLeft = "3px solid " + COLOR_TIPO[r.tipo];
    fila(det, d.tema, L(r.tema));
    fila(det, d.heb, textoHebreo(r));
    fila(det, d.autor, textoAutor(r));
    fila(det, d.idioma, textoIdioma(r));
    fila(det, d.fecha, textoFecha(r.fp));
    fila(det, d.sec, r.sec ? r.sec + (r.sub ? " · " + r.sub : "") : tt.noAplica);
    var en = html("div", "detalle-ordenes", null);
    var faltan = 0;
    estado.visibles.forEach(function (id) {
      if (!O[id]) return;
      var o = O[id], c = o.de[r.id];
      if (!c) { faltan++; return; }
      var li = html("div", "detalle-orden", null, en);
      html("b", null, (c.k + 1) + (o.reconstruido ? "*" : ""), li);
      li.appendChild(document.createTextNode(" " + L(o.nombre) + (c.r.length > 1 || c.n ? " — " + nombreCaja(o, c) : "")));
    });
    if (en.childNodes.length) fila(det, d.enOrdenes, en, "bloque-fila");
    if (faltan) html("div", "detalle-capa", d.noAparece(faltan), det);
    if (r.nota) html("div", "detalle-nota", L(r.nota), det);
    var wk = html("div", "detalle-enlaces", null, det);
    html("span", "detalle-etq", d.wiki, wk);
    [["ES", r.wiki[0]], ["EN", r.wiki[1]]].forEach(function (p) {
      var a = html("a", null, p[0], wk); a.href = p[1]; a.target = "_blank"; a.rel = "noopener";
    });
  }

  function detallePieza(det, p) {
    var tt = t(), d = tt.d, col = p.col;
    if (col.tipo === "base") { detalleRenglon(det, p.g.reng); return; }
    if (p.g.total === 1 && col.tipo === "orden") {
      detalleRenglon(det, R[p.g.r[0]]);
      return;
    }
    html("strong", "detalle-titulo", p.g.nombre, det);
    var de = col.tipo === "orden" ? L(col.orden.nombre) : col.tipo === "agrup" ? L(col.orden.niveles[col.nivel].nivel) + " · " + L(col.orden.nombre) : tt.datos[col.dato];
    html("div", "detalle-capa", de + " · " + d.caja(p.g.num + (col.orden && col.orden.reconstruido ? "*" : ""), p.g.total), det);
    if (p.partes > 1) html("div", "detalle-capa", d.pedazo(p.parte, p.partes), det);
    var lista = html("div", "detalle-lista", null);
    p.g.r.forEach(function (id, i) {
      var b = html("button", "detalle-libro", nombreR(R[id]), lista);
      b.type = "button";
      b.addEventListener("click", function (e) { e.stopPropagation(); mostrarDetalle({ reng: R[id] }, null, true); });
    });
    fila(det, d.contiene, lista, "bloque-fila");
    if (col.tipo === "orden" && col.orden.reconstruido) html("div", "detalle-nota", d.reconstruido, det);
    if (col.tipo === "orden" && p.g.r.indexOf("esd") >= 0 && R.esd.nota) html("div", "detalle-nota", L(R.esd.nota), det);
    html("div", "detalle-capa detalle-pista", fijado ? d.verLibro : d.fijar, det);
  }

  function detalleOrden(det, o) {
    var tt = t(), d = tt.d;
    html("strong", "detalle-titulo", L(o.nombre), det);
    html("div", "detalle-capa", tt.cajasSub(o.cajasN.length), det);
    html("div", "detalle-texto", L(o.desc), det);
    var ul = html("ul", "detalle-grupos", null);
    o.grupos.forEach(function (gr) { html("li", null, L(gr), ul); });
    fila(det, d.adoptan, ul, "bloque-fila");
    if (o.reconstruido) html("div", "detalle-nota", d.reconstruido, det);
    if (o.nota) html("div", "detalle-nota", L(o.nota), det);
  }

  function mostrarDetalle(obj, evento, fijar) {
    var det = $("detalle");
    det.innerHTML = "";
    if (obj.reng) detalleRenglon(det, obj.reng);
    else if (obj.pieza) detallePieza(det, obj.pieza);
    else if (obj.orden) detalleOrden(det, obj.orden);
    det.hidden = false;
    det.classList.toggle("fijo", !!fijar || !!fijado);
    if (evento && evento.clientX !== undefined && evento.type.indexOf("mouse") === 0) {
      posicionar(det, evento.clientX + 16, evento.clientY + 14);
    } else if (obj.ancla) {
      var b = obj.ancla.getBoundingClientRect();
      posicionar(det, b.right + 8, b.top);
    } else if (!fijar || !det.style.left) {
      posicionar(det, 40, 120);
    }
  }
  function posicionar(det, x, y) {
    var w = det.offsetWidth, h = det.offsetHeight;
    if (x + w > window.innerWidth - 8) x = Math.max(8, x - w - 32);
    if (y + h > window.innerHeight - 8) y = Math.max(8, window.innerHeight - h - 8);
    det.style.left = x + "px"; det.style.top = y + "px";
  }
  function ocultarDetalle() { $("detalle").hidden = true; }

  function objetoDe(e) {
    var tgt = e.target;
    if (!tgt.closest) return null;
    var c = tgt.closest(".caja");
    if (c) { var p = piezasPorId[c.getAttribute("data-p")]; return { pieza: p, ancla: c, r: c.getAttribute("data-r").split(" ") }; }
    var h = tgt.closest(".encabezado-titulo.con-ayuda");
    if (h) { var o = O[h.getAttribute("data-col")]; return { orden: o, ancla: h, r: o.cajasN.reduce(function (a, k) { return a.concat(k.r); }, []) }; }
    return null;
  }
  function mismo(a, b) { return a && b && (a.pieza ? a.pieza === b.pieza : a.orden === b.orden); }

  function conectarInteraccion() {
    var svg = $("grafica");
    svg.addEventListener("mousemove", function (e) {
      if (fijado || svg.classList.contains("arrastrando")) return;
      var o = objetoDe(e);
      if (o) { if (o.pieza) resaltar(o.r); else quitarResaltado(); mostrarDetalle(o, e); }
      else { quitarResaltado(); ocultarDetalle(); }
    });
    svg.addEventListener("mouseleave", function () { if (!fijado) { quitarResaltado(); ocultarDetalle(); } });
    svg.addEventListener("click", function (e) {
      if (svg.ignorarClic) { svg.ignorarClic = false; return; }
      var acc = e.target.closest && e.target.closest(".accion");
      if (acc) { accion(acc.getAttribute("data-accion"), acc.getAttribute("data-col"), acc); return; }
      cerrarMenus();
      var o = objetoDe(e);
      if (!o || mismo(fijado, o)) { fijado = null; quitarResaltado(); ocultarDetalle(); return; }
      fijado = o;
      if (o.pieza) resaltar(o.r); else quitarResaltado();
      mostrarDetalle(o, null, true);
    });
    svg.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var acc = e.target.closest && e.target.closest(".accion");
      if (acc) { e.preventDefault(); accion(acc.getAttribute("data-accion"), acc.getAttribute("data-col"), acc); }
    });
    svg.addEventListener("focusin", function (e) {
      var o = objetoDe(e);
      if (o && o.pieza) { resaltar(o.r); mostrarDetalle(o, null); }
    });
    svg.addEventListener("focusout", function () { if (!fijado) { quitarResaltado(); ocultarDetalle(); } });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && moverCancelable) moverCancelable();
      if (e.key === "Escape") { fijado = null; quitarResaltado(); ocultarDetalle(); cerrarMenus(); }
    });
    document.addEventListener("click", function (e) {
      if (fijado && !svg.contains(e.target) && !$("detalle").contains(e.target)) { fijado = null; quitarResaltado(); ocultarDetalle(); }
      if (!e.target.closest(".menu-flotante") && !svg.contains(e.target)) cerrarMenus();
    });
  }

  // ---------- acciones de columna y menús ----------

  function accion(tipo, colId, ancla) {
    if (tipo === "ordenar") { cicloOrden(colId); return; }
    if (tipo === "menu") abrirMenuColumna(colId, ancla);
    if (tipo === "agregar") abrirSelector(colId, ancla);
    if (tipo === "quitar") { cerrarMenus(); quitarColumna(colId); redibujar(); }
  }

  function indiceOrden(colId) {
    for (var i = 0; i < estado.orden.length; i++) if (estado.orden[i].c === colId) return i;
    return -1;
  }

  function pintarSelectores() {
    var tt = t(), sel = $("sel-orden");
    sel.innerHTML = "";
    sel.title = tt.ordenarPor;
    function op(padre, valor, texto) { var o = html("option", null, texto, padre); o.value = valor; }
    op(sel, "", tt.sinOrden);
    var og = html("optgroup", null, null, sel); og.label = tt.selector.titulo;
    op(og, "base", tt.libros);
    ORD.forEach(function (o) { op(og, o.id, L(o.nombre)); });
    var od = html("optgroup", null, null, sel); od.label = tt.selector.datos;
    DATOS.forEach(function (d) { op(od, "d:" + d, tt.datos[d]); });
    sel.value = estado.orden.length ? estado.orden[0].c : "";
    $("lbl-orden").textContent = tt.ordenarPor;

    var sa = $("sel-agrupar");
    sa.innerHTML = "";
    sa.title = tt.agruparPor;
    op(sa, "", tt.sinAgrupar);
    DATOS.forEach(function (d) { op(sa, d, tt.datos[d]); });
    sa.value = estado.agruparPor || "";
    $("lbl-agrupar").textContent = tt.agruparPor;
  }

  function todasLasColumnas() { return ORD.map(function (o) { return o.id; }).concat(DATOS.map(function (d) { return "d:" + d; })); }
  function nombreColumna(id) { return esDato(id) ? t().datos[id.slice(2)] : L(O[id].nombre); }
  function pintarTira() { /* el + de la gráfica muestra lo oculto */ }


  // Suelta una columna en la posición x: queda entre las de su mismo tipo (tradición o dato).
  // Bloques movibles (tradición con sus agrupaciones, o dato con su línea del tiempo)
  // del mismo tipo que id, con su borde izquierdo y derecho.
  function bloques(id) {
    var dato = esDato(id), res = [], porId = {};
    ultimasCols.forEach(function (c) {
      var gid = grupoCol(c);
      if (c.tipo === "base" || c.tipo === "stub" || esDato(gid) !== dato) return;
      if (!porId[gid]) { porId[gid] = { id: gid, x0: c.x, x1: c.x + c.ancho }; res.push(porId[gid]); }
      else porId[gid].x1 = c.x + c.ancho;
    });
    return res;
  }
  // Dónde cae una columna soltada en x: antes de qué bloque y en qué x se dibuja la línea.
  function destinoColumna(id, x) {
    var bs = bloques(id).filter(function (b) { return b.id !== id; });
    for (var i = 0; i < bs.length; i++) {
      if (x < (bs[i].x0 + bs[i].x1) / 2) return { antes: bs[i].id, x: bs[i].x0 - G.sep / 2 };
    }
    var ult = bs[bs.length - 1];
    return { antes: null, x: ult ? ult.x1 + G.sep / 2 : x };
  }
  function moverColumna(id, x) { colocarColumna(id, destinoColumna(id, x).antes); }
  function colocarColumna(id, antes) {
    var mismas = estado.visibles.filter(function (v) { return v !== id && esDato(v) === esDato(id) && v !== "base"; });
    estado.visibles = estado.visibles.filter(function (v) { return v !== id; });
    var k = antes ? estado.visibles.indexOf(antes) : -1;
    if (k >= 0) estado.visibles.splice(k, 0, id);
    else {
      var ult = mismas.length ? estado.visibles.indexOf(mismas[mismas.length - 1]) : -1;
      estado.visibles.splice(ult + 1, 0, id);
    }
    recienMovida = id;
    redibujar();
    recienMovida = null;
  }
  // Mover con el menú: un lugar a la izquierda o a la derecha entre las de su tipo.
  function moverUnLugar(id, paso) {
    var bs = bloques(id).map(function (b) { return b.id; });
    var i = bs.indexOf(id), j = i + paso;
    if (i < 0 || j < 0 || j >= bs.length) return;
    colocarColumna(id, paso < 0 ? bs[j] : (bs[j + 1] || null));
  }

  function redibujar() {
    guardarVista();
    fijado = null; ocultarDetalle(); cerrarMenus();
    dibujar();
    pintarSelectores();
    pintarTira();
  }
  function mostrarColumna(colId) {
    if (colId !== "base" && estado.visibles.indexOf(colId) < 0) estado.visibles.push(colId);
  }
  // ⇅: de arriba hacia abajo → de abajo hacia arriba → sin orden por esta columna.
  // Cada columna nueva se suma al final: ordena primero por la primera que se eligió.
  function cicloOrden(colId) {
    var k = indiceOrden(colId);
    if (k < 0) estado.orden.push({ c: colId, dir: 1 });
    else if (estado.orden[k].dir === 1) estado.orden[k].dir = -1;
    else estado.orden.splice(k, 1);
    redibujar();
  }
  // Desde la barra o el menú: esta columna como único orden.
  function ordenarSolo(colId) {
    estado.orden = colId ? [{ c: colId, dir: 1 }] : [];
    if (colId) mostrarColumna(colId);
    redibujar();
  }
  function agruparPor(d) {
    estado.agruparPor = d || null;
    if (d) mostrarColumna("d:" + d);
    redibujar();
  }
  function quitarColumna(colId) {
    estado.visibles = estado.visibles.filter(function (v) { return v !== colId; });
    estado.orden = estado.orden.filter(function (k) { return k.c !== colId; });
    if (estado.ocultarPor === colId) estado.ocultarPor = null;
    if (esDato(colId) && estado.agruparPor === colId.slice(2)) estado.agruparPor = null;
  }

  function cerrarMenus() {
    Array.prototype.forEach.call(document.querySelectorAll(".menu-flotante"), function (m) { m.hidden = true; });
  }

  function opcion(menu, texto, marcado, alHacer, deshabilitado) {
    var b = html("button", "menu-opcion", null, menu);
    b.type = "button";
    if (marcado !== null) {
      b.setAttribute("role", "menuitemcheckbox");
      b.setAttribute("aria-checked", marcado ? "true" : "false");
      html("span", "menu-marca", marcado ? "✓" : "", b);
    } else html("span", "menu-marca", "", b);
    html("span", null, texto, b);
    if (deshabilitado) b.disabled = true;
    b.addEventListener("click", function (e) { e.stopPropagation(); alHacer(); });
    return b;
  }

  function abrirMenuColumna(colId, ancla) {
    var tt = t();
    var menu = $("menu-columna");
    menu.innerHTML = "";
    opcion(menu, tt.menuOrdenar, estado.orden.length === 1 && estado.orden[0].c === colId, function () { ordenarSolo(colId); });
    if (esDato(colId)) {
      opcion(menu, tt.menuAgruparPor, estado.agruparPor === colId.slice(2), function () {
        agruparPor(estado.agruparPor === colId.slice(2) ? null : colId.slice(2));
      });
    }
    if (O[colId]) {
      opcion(menu, tt.menuOcultarLibros, estado.ocultarPor === colId, function () {
        estado.ocultarPor = estado.ocultarPor === colId ? null : colId;
        guardarVista(); cerrarMenus(); dibujar();
      });
      opcion(menu, tt.menuAusentes, !!estado.ausentes[colId], function () {
        estado.ausentes[colId] = !estado.ausentes[colId];
        redibujar();
      });
      opcion(menu, tt.menuAgrupaciones, !!estado.agrup[colId], function () {
        estado.agrup[colId] = !estado.agrup[colId];
        guardarVista(); cerrarMenus(); dibujar();
      }, !O[colId].niveles.length);
    }
    if (O[colId] || esDato(colId)) {
      var bs = bloques(colId).map(function (b) { return b.id; }), pos = bs.indexOf(colId);
      opcion(menu, tt.menuMoverIzq, null, function () { cerrarMenus(); moverUnLugar(colId, -1); }, pos <= 0);
      opcion(menu, tt.menuMoverDer, null, function () { cerrarMenus(); moverUnLugar(colId, 1); }, pos < 0 || pos >= bs.length - 1);
    }
    menu.hidden = false;
    var b = ancla.getBoundingClientRect();
    var x = Math.min(b.left, window.innerWidth - menu.offsetWidth - 8);
    menu.style.left = Math.max(8, x) + "px";
    menu.style.top = (b.bottom + 6) + "px";
  }

  // Menú del botón +: lista en vertical lo que está oculto. Lo que se agrega
  // aparece a la derecha de las tradiciones (o al final de los datos).
  function abrirSelector(que, ancla) {
    var tt = t(), menu = $("menu-selector");
    cerrarMenus();
    menu.innerHTML = "";
    var ids = que === "datos" ? DATOS.map(function (d) { return "d:" + d; }) : ["base"].concat(ORD.map(function (o) { return o.id; }));
    var ocultas = ids.filter(function (id) { return estado.visibles.indexOf(id) < 0; });
    html("div", "menu-titulo", que === "datos" ? tt.mas.datos : tt.mas.ordenes, menu);
    html("div", "menu-seccion", tt.mas.ocultas(ocultas.length), menu);
    if (!ocultas.length) html("div", "menu-vacio", tt.mas.ninguna, menu);
    ocultas.forEach(function (id) {
      var b = opcion(menu, id === "base" ? tt.mas.todos : nombreColumna(id), null, function () {
        estado.visibles.push(id);
        redibujar();
      });
      b.firstChild.textContent = "+";
      if (O[id]) b.appendChild(html("span", "menu-cuenta", String(O[id].cajasN.length)));
      if (id === "base") b.appendChild(html("span", "menu-cuenta", String(RENG.length)));
    });
    var pie = html("div", "menu-pie", null, menu);
    html("div", "menu-nota", tt.mas.nota, pie);
    var rb = html("button", "boton compacto", tt.selector.restablecer, pie);
    rb.type = "button";
    rb.addEventListener("click", function (e) {
      e.stopPropagation();
      restablecer(); redibujar();
      vista.tocada = false; vistaInicial(); aplicarVista();
    });
    menu.hidden = false;
    var b = ancla.getBoundingClientRect();
    menu.style.top = Math.min(b.bottom + 6, window.innerHeight - menu.offsetHeight - 8) + "px";
    menu.style.left = Math.max(8, Math.min(b.left, window.innerWidth - menu.offsetWidth - 8)) + "px";
  }

  // ---------- estado guardado ----------

  function restablecer() {
    estado.orden = JSON.parse(JSON.stringify(DEFECTO.orden)); estado.agruparPor = DEFECTO.agruparPor; estado.ocultarPor = DEFECTO.ocultarPor; estado.ausentes = {};
    estado.visibles = DEFECTO.visibles.slice();
    estado.agrup = JSON.parse(JSON.stringify(DEFECTO.agrup));
  }
  function guardarVista() {
    try { localStorage.setItem(LS_VISTA, JSON.stringify({ orden: estado.orden, agruparPor: estado.agruparPor, ausentes: estado.ausentes, ocultarPor: estado.ocultarPor, visibles: estado.visibles, agrup: estado.agrup })); } catch (e) { /* sin almacenamiento */ }
    actualizarUrl();
  }

  // ---------- estado en el enlace ----------
  // v: columnas visibles en su orden · o: columnas que ordenan (~ = de abajo hacia arriba)
  // g: dato agrupado · h: tradición que oculta lo que no tiene · a: tradiciones que marcan
  // sus escritos donde faltan · m: tradiciones con agrupaciones mayores. "_x" es el dato x.
  function idCorto(id) { return esDato(id) ? "_" + id.slice(2) : id; }
  function idLargo(c) { return c.charAt(0) === "_" ? "d:" + c.slice(1) : c; }
  function claves_(obj) { return Object.keys(obj || {}).filter(function (k) { return obj[k]; }); }
  function estadoEnParametros(sp) {
    sp.set("v", estado.visibles.map(idCorto).join("."));
    sp.set("o", estado.orden.map(function (k) { return idCorto(k.c) + (k.dir < 0 ? "~" : ""); }).join("."));
    ["g", "h", "a", "m"].forEach(function (k) { sp.delete(k); });
    if (estado.agruparPor) sp.set("g", estado.agruparPor);
    if (estado.ocultarPor) sp.set("h", estado.ocultarPor);
    if (claves_(estado.ausentes).length) sp.set("a", claves_(estado.ausentes).join("."));
    if (claves_(estado.agrup).length) sp.set("m", claves_(estado.agrup).join("."));
  }
  function leerEstadoUrl() {
    var sp = new URLSearchParams(location.search);
    if (!sp.has("v")) return false;
    function lista(k) { var x = sp.get(k); return x ? x.split(".").filter(Boolean) : []; }
    var obj = {};
    lista("a").forEach(function (k) { obj[k] = true; });
    var m = {};
    lista("m").forEach(function (k) { m[k] = true; });
    aplicarGuardada({
      visibles: lista("v").map(idLargo),
      orden: lista("o").map(function (c) { var desc = /~$/.test(c); return { c: idLargo(c.replace(/~$/, "")), dir: desc ? -1 : 1 }; }),
      agruparPor: sp.get("g"), ocultarPor: sp.get("h"), ausentes: obj, agrup: m
    });
    return true;
  }
  function parametrosVista() {
    var sp = new URLSearchParams();
    estadoEnParametros(sp);
    if (estado.tema === "claro") sp.set("tema", "claro");
    if (estado.idioma === "en") sp.set("l", "en");
    return sp.toString();
  }
  // Enlace público de la vista: si la página se sirve desde el sitio, su propia dirección;
  // si se abrió desde el disco, el sitio publicado.
  var SITIO = "https://doctrinal.whiteweb.mx/recursos/diagramas/libros-biblia/";
  function enlaceVista() {
    var base = /^https?:$/.test(location.protocol) && !/^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname)
      ? location.origin + location.pathname.replace(/index\.html$/, "") : SITIO;
    return base + "?" + parametrosVista();
  }

  function leerVista() {
    restablecer();
    try { aplicarGuardada(JSON.parse(localStorage.getItem(LS_VISTA) || "null")); } catch (e) { /* datos viejos */ }
  }
  function aplicarGuardada(v) {
    {
      if (v && Array.isArray(v.visibles)) {
        var validos = v.visibles.filter(function (id) { return id === "base" || O[id] || (esDato(id) && DATOS.indexOf(id.slice(2)) >= 0); });
        estado.visibles = validos;
        estado.orden = Array.isArray(v.orden) ? v.orden.filter(function (k) { return k && (k.c === "base" || validos.indexOf(k.c) >= 0) && (k.dir === 1 || k.dir === -1); }) : [];
        estado.ausentes = v.ausentes && typeof v.ausentes === "object" ? v.ausentes : {};
        estado.agruparPor = v.agruparPor && validos.indexOf("d:" + v.agruparPor) >= 0 ? v.agruparPor : null;
        estado.ocultarPor = v.ocultarPor && O[v.ocultarPor] ? v.ocultarPor : null;
        estado.agrup = v.agrup || {};
      }
    }
  }

  // ---------- comprobación ----------

  function comprobar() {
    var err = [];
    ORD.forEach(function (o) {
      var vistos = {};
      o.cajasN.forEach(function (c) {
        c.r.forEach(function (id) {
          if (!R[id]) err.push(o.id + ": no existe " + id);
          if (vistos[id]) err.push(o.id + ": " + id + " repetido");
          vistos[id] = true;
        });
      });
      (o.agrup || []).forEach(function (nv) {
        var s = nv.grupos.reduce(function (a, g) { return a + g[1]; }, 0);
        if (s !== o.cajasN.length) err.push(o.id + ": " + nv.nivel[0] + " suma " + s + " de " + o.cajasN.length);
      });
      if (o.esperado && o.esperado !== o.cajasN.length) err.push(o.id + ": " + o.cajasN.length + " en vez de " + o.esperado);
      if (o.esperadoGrupos) {
        var reales = o.niveles[0].grupos.map(function (g) { return o.agrup[0].grupos[g.k][1]; });
        if (reales.join("/") !== o.esperadoGrupos.join("/")) err.push(o.id + ": grupos " + reales.join("/"));
      }
    });
    var at = O.o66.cajasN.filter(function (c) { return R[c.r[0]].test === "AT"; }).length;
    if (at !== 39) err.push("o66: " + at + " libros del AT");
    RENG.forEach(function (r) { if (r.f && r.f !== "?" && !r.fp) err.push(r.id + ": fecha " + r.f); });
    return err;
  }

  // ---------- textos y leyenda ----------

  function pintarTextos(errores) {
    var tt = t();
    document.documentElement.lang = estado.idioma;
    document.title = tt.tituloPagina;
    $("titulo-pagina").textContent = tt.tituloPagina;
    $("subtitulo-pagina").textContent = tt.subtitulo;
    $("lbl-volver").textContent = tt.volver;
    $("btn-volver").title = tt.volverTitulo;
    $("btn-svg").title = tt.descargarSvgTitulo;
    $("btn-png").title = tt.descargarPngTitulo;
    $("lbl-svg").textContent = tt.descargarSvg;
    $("lbl-png").textContent = tt.descargarPng;
    $("btn-idioma").textContent = tt.idiomaBoton;
    $("btn-idioma").title = tt.idiomaTitulo;
    $("btn-tema").title = tt.temaTitulo;
    $("btn-tema").setAttribute("aria-label", tt.temaTitulo);
    [["btn-acercar", tt.acercar], ["btn-alejar", tt.alejar], ["btn-ajustar", tt.ajustar]].forEach(function (p) {
      $(p[0]).title = p[1]; $(p[0]).setAttribute("aria-label", p[1]);
    });
    $("pista-vista").textContent = tt.pistaVista;
    $("pie-resumen").textContent = tt.pieResumen;
    $("leyenda-titulo").textContent = tt.leyendaTitulo;
    $("comprobacion-titulo").textContent = tt.comprobacionTitulo;
    $("comprobacion").textContent = errores.length ? tt.errorDatos + errores.join("; ") : tt.comprobacionOk(ORD.length, RENG.length);
    $("nota-titulo").textContent = tt.notaTitulo;
    var nota = $("nota"); nota.innerHTML = "";
    tt.nota.forEach(function (p) { html("p", null, p, nota); });
    pintarLeyenda();
    pintarSelectores();
    pintarTira();
  }

  function pintarLeyenda() {
    var tt = t(), ul = $("leyenda");
    ul.innerHTML = "";
    function item(muestra, texto) {
      var li = html("li", null, null, ul);
      var m = html("span", "muestras", null, li);
      if (typeof muestra === "string") html("b", "muestra-texto", muestra, m); else muestra(m);
      html("span", null, texto, li);
    }
    item("12", tt.leyenda.numero);
    item("3", tt.leyenda.cuenta);
    item("}", tt.leyenda.llave);
    item(function (m) { [215, 230, 200].forEach(function (h) { var i = html("i", "muestra", null, m); i.style.background = "hsl(" + h + ",72%,56%)"; i.style.borderColor = "hsl(" + h + ",72%,56%)"; }); }, tt.leyenda.color);
    item(function (m) { html("i", "muestra muestra-neutra", null, m); }, tt.leyenda.neutro);
    item("1/2", tt.leyenda.pedazo);
    var li = html("li", "leyenda-tipos", null, ul);
    html("span", "muestras", null, li);
    var lista = html("span", null, tt.leyenda.tipo + " ", li);
    ORDEN_TIPO.forEach(function (tp) {
      if (!COLOR_TIPO[tp]) return;
      var s = html("span", "tipo-chip", tt.tipos[tp], lista);
      s.style.borderLeftColor = COLOR_TIPO[tp];
    });
    item("~ *", tt.leyenda.marcas);
    item(function (m) { var i = html("i", "muestra-barra", null, m); }, tt.leyenda.barra);
  }

  // ---------- tema e idioma ----------

  function aplicarTema(tema, guardar) {
    estado.tema = tema;
    document.documentElement.setAttribute("data-tema", tema);
    if (guardar) { try { localStorage.setItem(LS_TEMA, tema); } catch (e) { /* nada */ } actualizarUrl(); }
  }
  function aplicarIdioma(idioma, guardar) {
    estado.idioma = idioma;
    if (guardar) { try { localStorage.setItem(LS_IDIOMA, idioma); } catch (e) { /* nada */ } actualizarUrl(); }
    pintarTextos(ERRORES);
    cerrarMenus(); ocultarDetalle(); fijado = null;
    dibujar();
  }
  function leerPreferencias() {
    var sp = new URLSearchParams(location.search);
    var tema = sp.get("tema"), idioma = sp.get("l");
    try {
      if (tema !== "claro" && tema !== "oscuro") tema = localStorage.getItem(LS_TEMA);
      if (idioma !== "es" && idioma !== "en") idioma = localStorage.getItem(LS_IDIOMA);
    } catch (e) { /* nada */ }
    estado.tema = tema === "claro" ? "claro" : "oscuro";
    estado.idioma = idioma === "en" ? "en" : "es";
  }
  function actualizarUrl() {
    var sp = new URLSearchParams(location.search);
    estadoEnParametros(sp);
    if (estado.tema === "claro") sp.set("tema", "claro"); else sp.delete("tema");
    if (estado.idioma === "en") sp.set("l", "en"); else sp.delete("l");
    var q = sp.toString();
    try { history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash); } catch (e) { /* file:// */ }
  }

  // ---------- exportación ----------

  var VARIABLES_SVG = ["--texto", "--texto-medio", "--texto-tenue", "--fondo", "--linea", "--neutro-relleno", "--neutro-borde", "--op-caja", "--op-borde", "--op-sombra", "--fuente", "--acento", "--superficie-2", "--borde"];
  function svgIndependiente() {
    var copia = $("grafica").cloneNode(true);
    copia.classList.remove("enfocando");
    Array.prototype.forEach.call(copia.querySelectorAll(".activo"), function (e) { e.classList.remove("activo"); });
    Array.prototype.forEach.call(copia.querySelectorAll(".accion, .agarre, .zona-agarre, .fantasma-columna, .linea-insercion"), function (e) { e.parentNode.removeChild(e); });
    Array.prototype.forEach.call(copia.querySelectorAll(".marco-datos.vacio"), function (e) { e.parentNode.removeChild(e); });
    var w = contenido.anchoExportar || contenido.ancho, h = contenido.alto;
    copia.setAttribute("viewBox", "0 0 " + w + " " + h);
    copia.setAttribute("xmlns", SVG_NS);
    copia.setAttribute("width", w); copia.setAttribute("height", h);
    var calc = getComputedStyle(document.documentElement);
    copia.setAttribute("style", VARIABLES_SVG.map(function (v) { return v + ":" + calc.getPropertyValue(v).trim(); }).join(";"));
    var estilo = document.createElementNS(SVG_NS, "style");
    estilo.textContent = $("estilos-svg").textContent;
    copia.insertBefore(estilo, copia.firstChild);
    // Franja inferior con el QR que abre esta misma vista en la página interactiva.
    var franja = 150, hTotal = h + franja;
    copia.setAttribute("viewBox", "0 0 " + w + " " + hTotal);
    copia.setAttribute("height", hTotal);
    var fondo = document.createElementNS(SVG_NS, "rect");
    fondo.setAttribute("width", w); fondo.setAttribute("height", hTotal);
    fondo.setAttribute("fill", calc.getPropertyValue("--fondo").trim());
    copia.insertBefore(fondo, estilo.nextSibling);
    agregarQr(copia, w, h, franja);
    return { texto: new XMLSerializer().serializeToString(copia), ancho: w, alto: hTotal };
  }
  function agregarQr(svg, w, y0, franja) {
    var tt = t(), url = enlaceVista();
    var g = el("g", { "class": "pie-qr" }, svg);
    el("line", { x1: G.margenX, x2: w - G.margenX, y1: y0 + 10, y2: y0 + 10, stroke: "var(--borde)", "stroke-width": 1 }, g);
    var lado = franja - 34, x0 = w - G.margenX - lado, yq = y0 + 22;
    el("rect", { x: x0, y: yq, width: lado, height: lado, rx: 8, fill: "#ffffff" }, g);
    if (window.qrcode) {
      var qr = window.qrcode(0, "M");
      qr.addData(url);
      qr.make();
      var n = qr.getModuleCount(), margen = 6, paso = (lado - margen * 2) / n, d = "";
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += "M" + (x0 + margen + c * paso).toFixed(2) + "," + (yq + margen + r * paso).toFixed(2) + "h" + paso.toFixed(2) + "v" + paso.toFixed(2) + "h-" + paso.toFixed(2) + "z";
      }
      el("path", { d: d, fill: "#000000", "shape-rendering": "crispEdges" }, g);
    }
    var tx = x0 - 18;
    var t1 = el("text", { x: tx, y: yq + lado / 2 - 8, "text-anchor": "end", "font-size": 15, "font-weight": 650, fill: "var(--texto)" }, g);
    t1.textContent = tt.qr.titulo;
    var t2 = el("text", { x: tx, y: yq + lado / 2 + 14, "text-anchor": "end", "font-size": 11.5, fill: "var(--texto-medio)" }, g);
    t2.textContent = url.replace(/^https?:\/\//, "").replace(/\?.*$/, "");
    // El título solo cabe a la izquierda si la imagen es ancha.
    if (x0 - 18 - medir(tt.qr.titulo, 15, 650) - medir(tt.tituloPagina, 13, 600) - 40 > G.margenX) {
      var t3 = el("text", { x: G.margenX, y: yq + lado / 2 + 3, "font-size": 13, "font-weight": 600, fill: "var(--texto-medio)" }, g);
      t3.textContent = tt.tituloPagina;
    }
  }

  function descargar(blob, nombre) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function nombreArchivo(ext) { return t().nombreArchivo + "-" + estado.tema + "." + ext; }
  function exportarSvg() { var s = svgIndependiente(); descargar(new Blob([s.texto], { type: "image/svg+xml;charset=utf-8" }), nombreArchivo("svg")); }
  function exportarPng() {
    var s = svgIndependiente(), escala = 2, img = new Image();
    img.onload = function () {
      var c = document.createElement("canvas");
      c.width = Math.round(s.ancho * escala); c.height = Math.round(s.alto * escala);
      var ctx = c.getContext("2d"); ctx.scale(escala, escala); ctx.drawImage(img, 0, 0, s.ancho, s.alto);
      c.toBlob(function (b) { if (b) descargar(b, nombreArchivo("png")); }, "image/png");
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s.texto);
  }

  // ---------- arranque ----------

  var ERRORES = [];
  function iniciar() {
    leerPreferencias();
    aplicarTema(estado.tema, false);
    leerVista();
    if (leerEstadoUrl()) guardarVista(); else actualizarUrl();
    window.LIBROS_BIBLIA_SVG = function () { return svgIndependiente().texto; };
    ERRORES = comprobar();
    if (ERRORES.length) {
      var aviso = $("aviso-error");
      aviso.textContent = T[estado.idioma].errorDatos + ERRORES.join("; ");
      aviso.hidden = false;
      console.error("[libros-biblia] " + ERRORES.join("; "));
    }
    window.LIBROS_BIBLIA_COMPROBACION = {
      ordenes: ORD.map(function (o) { return [o.id, o.cajasN.length]; }),
      renglones: RENG.length,
      errores: ERRORES
    };
    pintarTextos(ERRORES);
    dibujar();
    vistaInicial(); aplicarVista();

    var pieTocado = false;
    function ajustarPie() { if (!pieTocado) $("pie").open = medidas().w >= 2200; }
    ajustarPie();
    $("pie-resumen").addEventListener("click", function () { pieTocado = true; });
    window.addEventListener("resize", function () { requestAnimationFrame(ajustarPie); });

    conectarInteraccion();
    conectarVista();
    $("btn-tema").addEventListener("click", function () { aplicarTema(estado.tema === "oscuro" ? "claro" : "oscuro", true); });
    $("btn-idioma").addEventListener("click", function () { aplicarIdioma(estado.idioma === "es" ? "en" : "es", true); });
    $("btn-svg").addEventListener("click", exportarSvg);
    $("btn-png").addEventListener("click", exportarPng);
    $("sel-orden").addEventListener("change", function () { ordenarSolo(this.value); });
    $("sel-agrupar").addEventListener("change", function () { agruparPor(this.value); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
