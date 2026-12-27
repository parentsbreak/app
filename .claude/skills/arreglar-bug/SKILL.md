---
name: arreglar-bug
description: Arreglar algo que anda mal en Parents Break. Usar cuando reportan un error, algo da mal o falla a veces.
---
# Un error

1. Mirá si ya quedó anotado: `errores_app` en la base (solo lectura) y los registros de Supabase.
2. Hacelo pasar: un test con el simulador que falla por el mismo motivo. Sin eso todavía no sabés qué es. Los datos del test, inventados.
3. Encontrá la causa, no el síntoma. Buscá el mismo error en los otros lugares donde se repite el patrón.
4. El arreglo más chico que lo resuelve. El test pasa.
5. Si es de plata, `tests/red-plata.spec.js`.
6. ¿Quedaron datos mal guardados? Contalos con una lectura y mostrale a Diego las filas, antes y después. No los corrijas sin su OK.
7. Si puede volver a pasar en otro lado, sumá un chequeo en `tests/estatico.spec.js`. Vale más que una regla escrita.
