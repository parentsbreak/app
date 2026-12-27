# Rediseño de la app de niñeras, PR 2: la tarjeta de hoy (27/12/2026)

Pedido en `docs/estado-diciembre-2026.md`, sección 6; maqueta `docs/maquetas/app-ninera.html`. Solo código, tests y docs: sin
migración ni Edge Functions. Los flujos y lo que se guarda no cambian.

1. **Un solo botón.** `pasosDiaNinera(s, ahora)` (dia.js) decide el recorrido, el botón grande y lo de "Algo pasó", para sittings,
   traslados y fijos.
2. **"Algo pasó"**: hoja desde abajo en el celular (cuadro centrado en tablet y compu) con llegar tarde, no me abren, no encuentro la
   casa y no están los chicos. Suma "Si te olvidaste de marcar un paso": con un solo botón, quien no tocó "Estoy saliendo" o "Ya entré"
   quedaría sin poder seguir, y antes podía.
3. **La hora manda**: la tarjeta se rearma sola cada 30 segundos y al volver a la app, con lo ya leído. Sin eso, la que entró antes de
   la hora no vería "Llegaron los padres".
4. **Accesos** a la ficha y a "Para este sitting", lado a lado debajo de la tarjeta.
5. **Familia**: "Familia de Carolina A."; si está cargada como "Familia Pérez", "Familia P." No se muestra el apellido completo
   (`reglas-del-negocio.md` 3), aunque el documento lo daba como opción.
6. **Pedidos** con el mismo molde: día grande, renglones cortos, "No puedo" y "Puedo" lado a lado.

Diferencia con la maqueta: dice "2 chicos (3 y 10 años)" y no los nombres, porque la base no se los manda a la niñera.

Capturas: `docs/capturas/ninera-tarjeta-hoy/` (375, 390, 768 y 1280 px, datos inventados).
