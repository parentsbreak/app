---
name: cerrar-tarea
description: Terminar una tarea de Parents Break, desde el último cambio hasta el reporte. Usar antes de decir que algo está listo.
---
# Cerrar una tarea

1. Leé tu diff entero como si fuera de otra persona. Sin restos de pruebas ni datos reales.
2. Si tocaste un `.js` o un `.css`, `npm run versionar`. Corré los tests de lo tocado y `npm run test:static`.
3. Pedí las revisiones que correspondan: `revisor-codigo` si cambia comportamiento, `revisor-permisos` si toca la base o datos personales, `revisor-pantallas` si se ve, `probador` si hay un flujo nuevo. Arreglá lo que sea cierto y volvé a pedir solo esa.
4. Actualizá "Pendientes" y las reglas en el mismo PR.
5. Merge con "merge commit" y el CI en verde. Si lleva migración, Edge Function, permisos o escribe en producción, espera el OK de Diego.
6. Reporte de 10 líneas como mucho: qué cambió, qué falta, qué tiene que decidir. Si se ve en la app, 1 a 3 líneas para mandarles a Paulina y Delfina, sin palabras técnicas.
