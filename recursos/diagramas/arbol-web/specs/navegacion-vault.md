# Navegación entre las vistas del Vault

## Objetivo

Quien abre una vista desde el menú principal del Vault debe poder regresar a ese menú o saltar a otra vista sin volver primero al inicio.

## Alcance

Incluye la Documentación Doctrinal, el árbol de posturas y creencias, la tabla del origen del texto bíblico, los libros de la Biblia y el Scripture Timeline. No incluye el menú principal del Vault. Es solo navegación: no comparte respuestas, filtros, resaltados ni ningún otro estado entre vistas.

## Requisitos

**RF-1.** Cada vista debe mostrar en su barra superior, a la izquierda, un mismo control de navegación con dos partes: «Inicio» y una flecha. En el Scripture Timeline va junto a su título, con el fondo translúcido de su barra. En la Documentación Doctrinal, que no tiene barra, va arriba a la izquierda de cada página, en su tema oscuro, y se desplaza con ella.

**RF-2.** «Inicio» debe abrir el menú principal del Vault.

**RF-11.** En la Documentación Doctrinal, en todo documento que no sea su índice principal, la primera parte del control debe decir «Subir» (en inglés, «Up») y llevar al documento superior: el índice de su carpeta (el documento cuyo nombre empieza con «Indice»); si el documento es ese índice o su carpeta no tiene, el índice de la carpeta de arriba, y así hasta el índice principal. Su texto de ayuda debe nombrar el documento superior. En el índice principal sigue diciendo «Inicio» (RF-2).

**RF-3.** La flecha debe abrir un menú con estas opciones, en el mismo orden que el menú principal del Vault: menú principal del Vault, Documentación Doctrinal, línea del tiempo bíblica, árbol de posturas y creencias, origen del texto bíblico y libros de la Biblia.

**RF-4.** La opción de la vista actual debe verse marcada y no debe navegar.

**RF-5.** El menú debe cerrarse con Esc, al hacer clic fuera de él o al volver a pulsar la flecha. Las flechas ↑ y ↓ deben recorrer sus opciones.

**RF-6.** Los textos del control deben seguir el idioma elegido en la vista (español o inglés) y cambiar en cuanto se cambie el idioma.

**RF-7.** El control debe seguir el tema claro u oscuro de la vista y cambiar en cuanto se cambie el tema.

**RF-8.** Las teclas pulsadas dentro del control no deben activar los atajos de teclado de la vista.

**RF-9.** En el árbol, el control no debe sustituir ni afectar al botón que regresa a la vista anterior dentro del árbol.

**RF-10.** En el árbol, la capa que pide el nombre al empezar el cuestionario debe empezar debajo de la barra superior y no cubrir ninguna de sus herramientas. Los menús que se despliegan desde la barra deben verse por encima de esa capa.

**RNF-1.** Las rutas a las vistas del Vault deben funcionar igual al abrir el Vault en local que publicado.

**RNF-2.** En pantallas de 640 px de ancho o menos, «Inicio» debe mostrarse solo con su icono.

## Criterios de aceptación

**Criterio de aceptación (RF-1).** En las cinco vistas aparece el control en la posición indicada.

**Criterio de aceptación (RF-2).** Desde cada vista, pulsar «Inicio» abre el menú principal del Vault.

**Criterio de aceptación (RF-11).** En «Doctrinas/La Doctrina del Cielo», «Subir» lleva a «Indice de Doctrinas Biblicas»; desde ahí, «Subir» lleva al índice principal; ahí el control dice «Inicio» y lleva al menú principal del Vault. En un documento de una subcarpeta sin índice («Apologética/Análisis de Doctrinas/God Related»), «Subir» lleva a «Indice Apologética».

**Criterio de aceptación (RF-3).** La flecha abre el menú con las seis opciones en el orden indicado, y cada una abre su vista.

**Criterio de aceptación (RF-4).** En cada vista su propia opción aparece marcada y pulsarla solo cierra el menú.

**Criterio de aceptación (RF-5).** Con el menú abierto, Esc, un clic fuera o la flecha lo cierran; ↑ y ↓ mueven el foco entre las opciones.

**Criterio de aceptación (RF-6).** Al cambiar el idioma de la vista, los textos del control y de su menú cambian sin recargar.

**Criterio de aceptación (RF-7).** Al cambiar el tema de la vista, los colores del control y de su menú cambian sin recargar.

**Criterio de aceptación (RF-8).** En el árbol, con el foco en el control, pulsar T no cambia el tema.

**Criterio de aceptación (RF-9).** En el árbol, el botón de vista anterior sigue apareciendo y funcionando como antes.

**Criterio de aceptación (RF-10).** Al abrir el árbol en Cuestionario con la pregunta del nombre, la barra superior completa, incluido el control de navegación, queda visible y usable, y su menú se ve completo por encima de la capa.

**Criterio de aceptación (RNF-1).** Abriendo `index.html` del Vault con un servidor local, todas las opciones del menú llevan a su vista.

**Criterio de aceptación (RNF-2).** Con 640 px de ancho, «Inicio» muestra solo la flecha hacia la izquierda.
