/*
 * Navegación del Vault: <nav-vault actual="arbol"></nav-vault>
 *
 * Botón dividido que aparece igual en todas las páginas que se abren desde el
 * menú principal del Vault:
 *   - la parte izquierda («Inicio») regresa al menú principal;
 *   - la flecha abre un menú para saltar directo a las demás vistas.
 * Es solo navegación: no comparte estado entre páginas.
 *
 * El idioma y el tema se toman de <html lang> y <html data-tema="claro|oscuro">,
 * que cada página ya actualiza; el componente los sigue al cambiar. Una página
 * sin tema propio puede fijarlo con el atributo tema-fijo="claro".
 * La Documentación Doctrinal (otro repositorio) carga este mismo archivo desde
 * https://doctrinal.whiteweb.mx/recursos/compartido/nav-vault.js.
 * Las rutas del Vault se calculan a partir de la ubicación de este archivo
 * (recursos/compartido/), así que funcionan en local y publicadas.
 *
 * El Scripture Timeline (otro repositorio) tiene una copia de este componente en
 * Angular con los mismos textos y estilos: si se cambia aquí, se cambia allá.
 */
(function () {
  "use strict";

  var guion = document.currentScript;
  var raiz = new URL("../../", guion ? guion.src : location.href).href;

  // Mismo orden que el menú principal del Vault.
  var VISTAS = [
    { id: "docs", href: "https://unidad.whiteweb.mx/",
      icono: "M4 4.5h6a2 2 0 0 1 2 2V20a1.5 1.5 0 0 0-1.5-1.5H4z M20 4.5h-6a2 2 0 0 0-2 2V20a1.5 1.5 0 0 1 1.5-1.5H20z" },
    { id: "timeline", href: "https://timeline.whiteweb.mx/",
      icono: "M3 12h18 M7 9v6 M12 7v10 M17 9v6" },
    { id: "arbol", href: raiz + "recursos/diagramas/arbol-web/index.html",
      icono: "M12 21v-7 M12 14l-5-4 M12 14l5-4 M7 10V6 M17 10V6 M5 6h4 M15 6h4 M10 3h4" },
    { id: "tabla", href: raiz + "recursos/diagramas/tabla-inspiracion/index.html",
      icono: "M4 5h16v14H4z M4 10h16 M4 15h16 M10 5v14" },
    { id: "libros", href: raiz + "recursos/diagramas/libros-biblia/index.html",
      icono: "M3 5h5l4 7h9 M3 12h9 M3 19h5l4-7" }
  ];

  var TEXTOS = {
    es: {
      inicio: "Inicio",
      inicioTitulo: "Volver al menú principal del Vault",
      subir: "Subir",
      subirTitulo: "Subir a «{doc}»",
      superior: "el documento superior",
      cambiar: "Cambiar de vista",
      irA: "Ir a",
      menu: "Menú principal del Vault",
      actual: "(vista actual)",
      docs: "Documentación Doctrinal",
      arbol: "Árbol de posturas y creencias",
      timeline: "Línea del tiempo bíblica",
      tabla: "Origen del texto bíblico",
      libros: "Libros de la Biblia"
    },
    en: {
      inicio: "Home",
      inicioTitulo: "Back to the Vault main menu",
      subir: "Up",
      subirTitulo: "Up to “{doc}”",
      superior: "the parent document",
      cambiar: "Switch view",
      irA: "Go to",
      menu: "Vault main menu",
      actual: "(current view)",
      docs: "Doctrinal Documentation",
      arbol: "Tree of positions and beliefs",
      timeline: "Scripture Timeline",
      tabla: "Origin of the biblical text",
      libros: "Books of the Bible"
    }
  };

  var ICONO_INICIO = "M19 12H5 M12 19l-7-7 7-7";
  var ICONO_SUBIR = "M9 14 4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11";
  var ICONO_MENU = "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z";
  var ICONO_FLECHA = "M6 9l6 6 6-6";

  var ESTILOS = [
    ":host { display: inline-flex; position: relative; flex: 0 0 auto; vertical-align: middle;",
    "  --nv-fondo: #131a25; --nv-fondo-hover: #1a2331; --nv-borde: #2c3a4c; --nv-texto: #e7eef8;",
    "  --nv-tenue: #8d9db2; --nv-acento: #58a6ff; --nv-acento-suave: rgba(88,166,255,.16);",
    "  --nv-sombra: 0 14px 34px rgba(0,0,0,.45); --nv-alto: 34px; --nv-radio: 10px; --nv-desenfoque: none;",
    "  font: 500 13px/1.2 \"Segoe UI\", system-ui, -apple-system, \"Helvetica Neue\", Arial, sans-serif; }",
    ":host([tema=\"claro\"]) { --nv-fondo: #ffffff; --nv-fondo-hover: #f1f4f9; --nv-borde: #cfd8e3;",
    "  --nv-texto: #1b2533; --nv-tenue: #5a6a80; --nv-acento: #1f6feb; --nv-acento-suave: rgba(31,111,235,.12);",
    "  --nv-sombra: 0 14px 34px rgba(20,32,50,.18); }",
    "* { box-sizing: border-box; }",
    "svg { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.9;",
    "  stroke-linecap: round; stroke-linejoin: round; }",
    ".grupo { display: inline-flex; align-items: stretch; height: var(--nv-alto); border: 1px solid var(--nv-borde);",
    "  border-radius: var(--nv-radio); background: var(--nv-fondo); color: var(--nv-texto);",
    "  -webkit-backdrop-filter: var(--nv-desenfoque); backdrop-filter: var(--nv-desenfoque); }",
    ".inicio, .abrir { display: inline-flex; align-items: center; gap: 7px; margin: 0; border: 0; background: none;",
    "  color: inherit; font: inherit; cursor: pointer; text-decoration: none; }",
    ".inicio { padding: 0 11px 0 10px; border-radius: var(--nv-radio) 0 0 var(--nv-radio); white-space: nowrap; }",
    ".abrir { padding: 0 8px; border-left: 1px solid var(--nv-borde); border-radius: 0 var(--nv-radio) var(--nv-radio) 0; }",
    ".abrir svg { width: 14px; height: 14px; transition: transform .15s ease; }",
    ".abrir[aria-expanded=\"true\"] svg { transform: rotate(180deg); }",
    ".inicio:hover, .abrir:hover, .abrir[aria-expanded=\"true\"] { background: var(--nv-acento-suave); color: var(--nv-acento); }",
    ".inicio:focus-visible, .abrir:focus-visible, .menu a:focus-visible { outline: 2px solid var(--nv-acento); outline-offset: 2px; }",
    ".menu { position: absolute; top: calc(100% + 6px); left: 0; z-index: 1000; min-width: 250px; padding: 6px;",
    "  border: 1px solid var(--nv-borde); border-radius: 12px; background: var(--nv-fondo-menu, var(--nv-fondo)); color: var(--nv-texto);",
    "  box-shadow: var(--nv-sombra); }",
    ".menu[hidden] { display: none; }",
    ".titulo { padding: 6px 10px 4px; font-size: 11px; font-weight: 600; letter-spacing: .08em;",
    "  text-transform: uppercase; color: var(--nv-tenue); }",
    ".menu a { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px;",
    "  color: inherit; text-decoration: none; white-space: nowrap; }",
    ".menu a:hover { background: var(--nv-fondo-hover); color: var(--nv-acento); }",
    ".menu a.activa { background: var(--nv-acento-suave); color: var(--nv-acento); font-weight: 600; cursor: default; }",
    ".separador { height: 1px; margin: 5px 4px; background: var(--nv-borde); }",
    ".oculto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }",
    "@media (max-width: 640px) { .inicio .rotulo { display: none; } .inicio { padding: 0 9px; } }"
  ].join("\n");

  function icono(d) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  class NavVault extends HTMLElement {}

  NavVault.prototype.connectedCallback = function () {
    if (this._listo) { this._sincronizar(); return; }
    this._listo = true;
    var yo = this;
    var sombra = this.attachShadow({ mode: "open" });
    var actual = this.getAttribute("actual") || "";

    var items = VISTAS.map(function (v) {
      var activa = v.id === actual;
      return '<a role="menuitem" data-vista="' + v.id + '" href="' + v.href + '"' +
        (activa ? ' class="activa" aria-current="page"' : "") + ">" + icono(v.icono) +
        '<span class="rotulo"></span>' + (activa ? '<span class="oculto marca-actual"></span>' : "") + "</a>";
    }).join("");

    // subir="url": en vez de ir al inicio del Vault, la parte izquierda sube al
    // documento superior (subir-titulo da su nombre para el texto de ayuda).
    var subir = this.getAttribute("subir");
    var destino = subir ? subir.replace(/"/g, "&quot;") : raiz + "index.html";

    sombra.innerHTML =
      "<style>" + ESTILOS + "</style>" +
      '<div class="grupo">' +
        '<a class="inicio" href="' + destino + '">' + icono(subir ? ICONO_SUBIR : ICONO_INICIO) + '<span class="rotulo"></span></a>' +
        '<button type="button" class="abrir" aria-haspopup="menu" aria-expanded="false">' + icono(ICONO_FLECHA) + "</button>" +
      "</div>" +
      '<div class="menu" role="menu" hidden>' +
        '<div class="titulo"></div>' +
        '<a role="menuitem" data-vista="inicio" href="' + raiz + 'index.html">' + icono(ICONO_MENU) + '<span class="rotulo"></span></a>' +
        '<div class="separador" role="separator"></div>' + items +
      "</div>";

    this._inicio = sombra.querySelector(".inicio");
    this._abrir = sombra.querySelector(".abrir");
    this._menu = sombra.querySelector(".menu");

    this._abrir.addEventListener("click", function (e) {
      e.stopPropagation();
      yo._alternar(yo._menu.hidden);
    });
    this._menu.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest("a.activa") : null;
      if (a) { e.preventDefault(); yo._alternar(false); }
    });
    // Las teclas dentro del componente no deben llegar a los atajos de la página.
    sombra.addEventListener("keydown", function (e) {
      e.stopPropagation();
      if (e.key === "Escape" && !yo._menu.hidden) { yo._alternar(false); yo._abrir.focus(); }
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !yo._menu.hidden) {
        e.preventDefault();
        var ligas = Array.prototype.slice.call(yo._menu.querySelectorAll("a"));
        var i = ligas.indexOf(sombra.activeElement);
        i = e.key === "ArrowDown" ? (i + 1) % ligas.length : (i <= 0 ? ligas.length - 1 : i - 1);
        ligas[i].focus();
      }
    });
    this._fuera = function (e) {
      if (!yo._menu.hidden && e.composedPath().indexOf(yo) === -1) yo._alternar(false);
    };
    document.addEventListener("pointerdown", this._fuera, true);

    this._observador = new MutationObserver(function () { yo._sincronizar(); });
    this._observador.observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "data-tema"] });
    this._sincronizar();
  };

  NavVault.prototype.disconnectedCallback = function () {
    if (this._observador) this._observador.disconnect();
    if (this._fuera) document.removeEventListener("pointerdown", this._fuera, true);
    this._listo = false;
  };

  NavVault.prototype._alternar = function (abrir) {
    this._menu.hidden = !abrir;
    this._abrir.setAttribute("aria-expanded", abrir ? "true" : "false");
    if (abrir) {
      var primero = this._menu.querySelector("a");
      if (primero) primero.focus({ preventScroll: true });
    }
  };

  NavVault.prototype._sincronizar = function () {
    var html = document.documentElement;
    var idioma = (html.getAttribute("lang") || "es").slice(0, 2) === "en" ? "en" : "es";
    var t = TEXTOS[idioma];
    // tema-fijo: para páginas sin tema claro/oscuro propio (la documentación).
    var tema = this.getAttribute("tema-fijo") || html.getAttribute("data-tema");
    this.setAttribute("tema", tema === "claro" ? "claro" : "oscuro");
    var s = this.shadowRoot;
    if (!s) return;
    var subir = this.getAttribute("subir");
    var ayuda = subir ? t.subirTitulo.replace("{doc}", this.getAttribute("subir-titulo") || t.superior) : t.inicioTitulo;
    this._inicio.querySelector(".rotulo").textContent = subir ? t.subir : t.inicio;
    this._inicio.title = ayuda;
    this._inicio.setAttribute("aria-label", ayuda);
    this._abrir.title = t.cambiar;
    this._abrir.setAttribute("aria-label", t.cambiar);
    this._menu.setAttribute("aria-label", t.cambiar);
    s.querySelector(".titulo").textContent = t.irA;
    Array.prototype.forEach.call(this._menu.querySelectorAll("a[data-vista]"), function (a) {
      var id = a.getAttribute("data-vista");
      a.querySelector(".rotulo").textContent = id === "inicio" ? t.menu : t[id];
      var marca = a.querySelector(".marca-actual");
      if (marca) marca.textContent = " " + t.actual;
    });
  };

  if (!customElements.get("nav-vault")) customElements.define("nav-vault", NavVault);
})();
