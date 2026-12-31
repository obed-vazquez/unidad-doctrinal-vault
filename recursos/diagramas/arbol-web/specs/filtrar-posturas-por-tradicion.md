# Filtrar posturas por tradición en el panel de creencias

## Objetivo

Quien marca una tradición en el panel de creencias debe poder ver cuáles posturas del árbol sostiene y elegir una de ellas para explorarla, sin buscarla en la lista completa.

## Alcance

Incluye el botón «Filtrar posturas» de las tradiciones marcadas, el filtro de la lista «Posturas» y las formas de quitarlo. No incluye un botón «Explorar» para las tradiciones: «Explorar» sigue siendo solo para posturas. No cambia qué ramas se abren o se repliegan al cerrar el panel.

## Requisitos

**RF-1.** En «Selección activa», cada tradición debe mostrar el botón «Filtrar posturas» junto a su nombre. Las posturas no deben mostrarlo.

**RF-2.** Al pulsar «Filtrar posturas», la lista «Posturas» debe mostrar únicamente las posturas que sostiene esa tradición, incluidas las que no tienen nombre.

**RF-3.** Mientras el filtro esté activo, sobre la lista «Posturas» debe verse un aviso con el nombre de la tradición y una ✕ para quitar el filtro.

**RF-4.** Al pulsar «Filtrar posturas», el buscador del panel debe vaciarse. Lo que se escriba después debe buscar, en la lista «Posturas», solo dentro de las posturas filtradas. La lista de tradiciones no debe verse afectada por el filtro.

**RF-5.** Si la tradición sostiene una sola postura, «Filtrar posturas» debe además marcarla y dejar a la vista su botón «Explorar».

**RF-6.** Si la tradición sostiene varias posturas, «Filtrar posturas» no debe marcar ninguna y debe llevar el panel hasta la lista «Posturas».

**RF-7.** El filtro debe quitarse con lo primero que ocurra: pulsar la ✕ del aviso, desmarcar la tradición, usar «Limpiar selección» o cerrar el panel. Marcar o desmarcar posturas no debe quitarlo.

**RF-8.** El filtro no debe guardarse al recargar la página.

**RF-9.** Los textos del botón y del aviso deben seguir el idioma elegido (español o inglés).

## Reglas y casos límite

- Solo puede haber un filtro activo. Pulsar «Filtrar posturas» en otra tradición reemplaza el anterior.
- Si la única postura de la tradición ya estaba marcada, debe seguir marcada.
- Quitar el filtro no desmarca ninguna postura, salvo cuando la acción que lo quita también limpia la selección.
- En el Cuestionario las tradiciones están deshabilitadas, así que el botón no aparece.

## Criterios de aceptación

**Criterio de aceptación (RF-1).** Con una tradición y una postura marcadas, el botón aparece junto al nombre de la tradición y no en la postura.

**Criterio de aceptación (RF-2).** Con una tradición que sostiene varias posturas, alguna sin nombre, la lista muestra exactamente esas posturas.

**Criterio de aceptación (RF-3).** El aviso muestra el nombre de la tradición; al pulsar su ✕ desaparece y la lista vuelve a mostrar todas las posturas con nombre.

**Criterio de aceptación (RF-4).** Tras buscar una tradición, marcarla y pulsar «Filtrar posturas», el buscador queda vacío. Al escribir el nombre de una postura que la tradición no sostiene, la lista «Posturas» no la muestra.

**Criterio de aceptación (RF-5).** Con una tradición de una sola postura, al pulsar el botón la postura queda marcada y su botón «Explorar» se ve sin desplazar el panel. Pulsar «Filtrar posturas» otra vez no la desmarca.

**Criterio de aceptación (RF-6).** Con una tradición de varias posturas, al pulsar el botón no cambia lo marcado y el panel queda en la lista «Posturas».

**Criterio de aceptación (RF-7).** Cada una de las cuatro acciones quita el filtro por separado. Al marcar dos posturas seguidas de la lista filtrada, el filtro sigue activo.

**Criterio de aceptación (RF-8).** Con el filtro activo, al recargar la página y abrir el panel, la lista no está filtrada.

**Criterio de aceptación (RF-9).** Al cambiar el idioma con el filtro activo, cambian los textos del botón y del aviso.
