# Barra superior con el estilo del Scripture Timeline

## Objetivo

Que los controles superiores del árbol se vean de la misma familia que los del Scripture Timeline, para que quien pasa de una vista a otra reconozca el mismo diseño.

## Alcance

Incluye solo el color y la forma de la barra superior y de lo que se despliega desde ella (botones, selector de recorrido, menús y control de volumen). No incluye el lienzo, los nodos, los paneles ni el cuestionario, ni cambia qué hace cada control.

## Requisitos

**RF-1.** La barra superior debe tener forma de píldora, con fondo translúcido desenfocado y borde tenue, con los colores del timeline: tinta cálida y acento dorado en el tema oscuro, y pergamino con acento ocre en el tema claro.

**RF-2.** Los botones de la barra deben tener forma de píldora, sin borde ni fondo propio; al pasar el puntero deben mostrar un fondo tenue, y el estado activo debe marcarse con el acento dorado.

**RF-3.** Los menús que se despliegan desde la barra deben usar el mismo fondo sólido y borde tenue.

**RF-4.** El botón de resaltados y el de borrar deben conservar sus colores propios (resalte y peligro).

**RF-5.** En pantallas de 860 px de ancho o menos, donde la barra ocupa dos renglones, sus esquinas deben ser redondeadas en lugar de píldora.

## Criterios de aceptación

**Criterio de aceptación (RF-1).** En tema oscuro y en tema claro, la barra se ve como las píldoras de vidrio del timeline en el mismo tema.

**Criterio de aceptación (RF-2).** Al pasar el puntero por un botón aparece un fondo tenue; el recorrido activo y los menús abiertos se ven en dorado (ocre en tema claro).

**Criterio de aceptación (RF-3).** Recorrido, Exportar y la navegación del Vault abren menús con el mismo fondo y borde.

**Criterio de aceptación (RF-4).** Con resaltados activos, su botón se ve con el color de resalte; al pasar por el botón de borrar, se ve en rojo.

**Criterio de aceptación (RF-5).** Con 860 px de ancho, la barra tiene esquinas redondeadas y no forma de píldora.
