---
name: puerta-segura
description: Crear o cambiar una función de la base, una política o una ruta de archivos que use la app de niñeras (o la de madres). Usar antes de escribir el SQL.
---
# Una función que usa alguien que no es admin

La pantalla no protege nada: lo que una cuenta puede ver lo decide la base.

1. Escribí primero qué ve y qué escribe cada clase de cuenta. Compará con "Lo que la niñera nunca ve" en `CLAUDE.md`.
2. Función `security definer` con `set search_path to 'public'`. Quién es sale de `ninera_actual()`, nunca de un parámetro. Devuelve columnas nombradas, no la fila entera.
3. `revoke execute ... from public, anon` y `grant` solo a quien la usa.
4. Nada de políticas nuevas sobre tablas compartidas para que lea otra puerta.
5. Sumala a `supabase/pruebas/catalogo_seguridad.sql` con su guardia.
6. Su prueba SQL entra como cada clase de cuenta y con dos de la misma clase: una no llega a lo de la otra ni pasando su id.
7. Sumá el caso en `beta/permisos.spec.js`.
8. Repetila en el simulador (`tests/support/rpc-*.js`) con la misma regla.
