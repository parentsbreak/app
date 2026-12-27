---
name: migracion
description: Cambiar la estructura de la base o corregir datos. Usar antes de escribir una migración y antes de correr cualquier cosa en producción.
---
# Una migración

1. `supabase/migraciones/AAAAMMDD_descripcion.sql`, en una transacción, con el porqué arriba, y su `_DESHACER.sql`. Si toca filas, primero una tabla de respaldo con RLS.
2. Tiene que andar con la app que está publicada. Agregar en vez de cambiar; sacar una columna es otra entrega.
3. Reflejala en `supabase/schema.sql` y corré, en local, aplicar, deshacer y aplicar sobre el schema de main:
   `node scripts/probar-sql.mjs --schema <schema de main> --migracion X.sql --migracion X_DESHACER.sql --migracion X.sql <pruebas>`
4. La app anda también sin la migración: un test con `baseSinMigrar`.
5. `npm run test:beta`, que arma la base entera desde `schema.sql`. Después mostrale a Diego qué cambia y esperá su OK explícito. Un OK vale para esa migración.
6. En producción: aplicá, verificá con una lectura y mirá los avisos de seguridad y rendimiento de Supabase. Recién ahí se mergea la pantalla.

Nunca datos de prueba en producción. Nunca nombres, mails ni montos reales en el archivo: las filas se nombran por id.
