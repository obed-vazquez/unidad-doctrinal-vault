# Disposición sin cruces de líneas

## Objetivo

Que quien recorre el árbol pueda seguir cada línea de su origen a su destino sin confundirla con otra. Un cruce de líneas es un defecto de la disposición, incluso cuando el árbol tiene convergencias: posturas o preguntas a las que se llega desde ramas distintas.

## Alcance

Incluye la disposición automática de los nodos en Exploración libre, al expandir rama por rama y con el árbol completo.

No incluye las posiciones que la persona fija a mano en el modo Edición: una caja anclada puede quedar donde provoque un cruce.

## Requisitos

**RF-1.** Al expandir el árbol rama por rama desde la raíz, ninguna disposición intermedia debe mostrar dos líneas que se crucen.

**RF-2.** Una línea que baja varios niveles, como la que llega a una convergencia, debe dibujarse recta, y las cajas de los niveles intermedios deben quedar a un lado de ella, sin que la línea las atraviese ni cruce las líneas que salen de ellas.

**RF-3.** Apartar las cajas para dejar libre una línea larga no debe cambiar el orden de las cajas dentro de su nivel ni hacer que se solapen.

## Criterios de aceptación

**Criterio de aceptación (RF-1).** La prueba automática del visor que expande el árbol rama por rama no cuenta ningún cruce por encima de la deuda que tiene registrada.

**Criterio de aceptación (RF-2).** En el árbol actual, al expandir la rama que lleva por dos caminos a *Postura de la Intuición Natural*, la línea que viene de *Rechazo veterotestamentario* baja recta hasta esa postura sin cruzar ninguna otra línea.

**Criterio de aceptación (RF-3).** Las pruebas automáticas de solapes de cajas siguen pasando en todos los recorridos.
