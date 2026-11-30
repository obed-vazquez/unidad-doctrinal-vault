# CLAUDE.md — `recursos/diagramas/arbol-web/`

Este archivo define **cómo se escriben las especificaciones** del visor interactivo del árbol de posturas y creencias. No especifica ninguna funcionalidad: las especificaciones están en `specs/`.

## Regla general

Toda funcionalidad nueva y todo cambio de comportamiento requieren una especificación en `specs/`, nueva o ya existente.

Corregir un error para que el sistema cumpla lo que ya dice su especificación no requiere cambiarla. Si el error muestra que falta un requisito o que es ambiguo, se agrega o se corrige.

## Qué es una especificación

Es un documento formal que define **qué debe hacer el sistema** y **cómo se comprueba**. Quien la lea debe entender el comportamiento esperado sin conocer el código ni la conversación de donde salió.

### Estructura

1. **Objetivo:** qué problema resuelve y para quién.
2. **Alcance:** qué incluye y qué no.
3. **Requisitos:** numerados (`RF-1`, `RF-2`…; `RNF-1`… para los no funcionales, como rendimiento o compatibilidad). Cada uno describe un solo comportamiento, con «debe», y se puede comprobar.
4. **Reglas y casos límite:** qué debe pasar en los casos especiales, los vacíos y los errores. Se omite si no hay.
5. **Criterios de aceptación:** cómo se comprueba cada requisito. Cada criterio indica a cuál corresponde.

Ejemplo:

> **RF-1.** Toda respuesta con aclaración debe mostrar un punto en la esquina superior derecha, excepto en el modo Edición.
>
> **Criterio de aceptación (RF-1).** En Exploración libre, una respuesta con aclaración muestra el punto y una sin aclaración no. En Edición, ninguna lo muestra.

### Qué no lleva

- **Conversación:** citas o paráfrasis de quien hizo la petición, preguntas y respuestas, ni cómo se llegó a una decisión. De cada decisión solo se escribe el requisito que resulta.
- **Detalles de implementación:** nombres de funciones, variables o clases, causas de errores, alternativas descartadas ni mediciones hechas al programar. Un límite que el sistema debe cumplir sí es un requisito (p. ej. «debe tardar menos de 3 s»).
- **Historial:** fechas, secciones de «cambios posteriores» ni descripciones de cómo funcionaba antes. El historial queda en git y en los PR.

`ESPECIFICACION.md` es la única excepción a la regla sobre detalles de implementación, porque define la arquitectura: puede describir el modelo de datos, los componentes y las restricciones técnicas.

## Cuando algo cambia

La especificación siempre describe el comportamiento **vigente**. Si algo cambia, se edita, se agrega o se elimina el requisito correspondiente, junto con sus criterios de aceptación. No se agrega una sección al final. Los números de los requisitos eliminados no se reutilizan.

## Dónde va cada especificación

- **Funcionalidad o modo nuevo:** archivo propio en `specs/`, con nombre en español, en minúsculas y con guiones (p. ej. `expandir-colapsar-todo.md`).
- **Cambio en una funcionalidad que ya tiene especificación:** se edita su archivo.
- **Requisitos del convertidor, de los datos generados o de las pruebas:** también van en una especificación propia, no en la bitácora `pipeline-de-datos-y-pruebas.md`.
- **Arquitectura, modelo de datos o principios técnicos generales:** `ESPECIFICACION.md`, solo si hay un cambio estructural.

## Archivos anteriores a este formato

Varios archivos de `specs/` son anteriores a este formato y mezclan peticiones, conversación y detalles técnicos. **Sirven como consulta, no como ejemplo de formato.**

- **Registros históricos:** `requirement.md`, `{N}a-iteracion.md` (o `{N}a-iteración.md`), `6a-8a-iteraciones.md`, `bugs-creencias.md` y `pipeline-de-datos-y-pruebas.md`. Ya no se les agrega contenido.
- **Los demás, excepto `ESPECIFICACION.md`:** no se reescriben solo por el formato. Si cambia la funcionalidad que describen, se escriben con este formato los requisitos afectados y se elimina el texto que reemplazan. El resto no se toca, salvo que se pida.
