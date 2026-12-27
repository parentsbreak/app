---
paths:
  - "supabase/**"
  - "scripts/**"
  - "beta/**"
---
# Base de datos, avisos, cuentas y Edge Functions

- `supabase/pruebas/pedidos_whatsapp.sql`: la tabla del pedido desde WhatsApp (estados, límites,
  política), `precio_sitting()` con casos a mano y el tope diario (`reservar_llamada_pedido`: la
  101 no pasa, lo de ayer no cuenta). `supabase/functions/pedido-whatsapp/ticket_test.ts`: la Edge
  Function con el modelo simulado, tope y techo de tokens incluidos (Deno, desde una copia fuera
  del repo: `npx deno@2 test --allow-env <copia>/pedido-whatsapp/`).
- `supabase/pruebas/fase1_el_dia.sql` (02/11/2026, etapa 7): `ninera_mi_dia` (hoy y lo de ayer sin cerrar, sin plata), `ninera_marcar_evento`
  (tipos, minutos, ajenos, el mismo toque, avisos de tarde y de los problemas), la foto del comprobante (una ruta por sitting abierto),
  `ninera_cerrar_sitting` (la hora y "al día siguiente", hora futura, gasto con foto, una sola vez, ya revisado; no toca el registro ni
  `gastos_extra`), lo que la admin cambia del cierre, `prefiere_otros` en `sugeridas_datos` y `programar_avisos_el_dia` (24 h, 1 h, no
  llegó, fin y fin + 30 en fechas fijas, fijos, medianoche, `solo_practica`). El DESHACER con datos, en `supabase/pruebas/deshacer/`
  (`20261106_el_dia*.sql`, a mano). Las funciones de la niñera usan la hora real: lo que depende de la hora del día se saltea cerca de la
  medianoche.
- `supabase/pruebas/fase1_ficha_cambios.sql` (02/11/2026, etapa 8): los avisos por día del trigger de `sittings_traslados` (nuevo,
  horario, día, niñera, cancelado, reactivado, borrado; nada de un sitting que empezó, de un traslado, a una niñera sin app ni con
  `solo_practica`), el pedido asignado que se cancela (la elegida y su registro en $0), el resumen de los fijos en
  `generar_previstos_fijos` (fijo nuevo, horario desde una fecha, la ventana que crece cada noche, pausa, cambio de niñera, termina,
  días), `ninera_responder_cambio` y la ficha (`ninera_guardar_ficha_familia`, `ninera_ficha_familia`: quién la ve y hasta cuándo).
  El DESHACER con datos, en `supabase/pruebas/deshacer/20261107_ficha_cambios*.sql`. Los avisos por día usan fechas de 2030.
- `supabase/pruebas/fase1_carsitting.sql` (02/11/2026, etapa 10): `ninera_mi_carsitting` y `ninera_guardar_carsitting` (campos
  obligatorios, largo, las 7 fotos de su carpeta, solo si hace traslados, el aviso a las admins), las fotos del bucket, la revisión de
  la admin (pedir de nuevo con el comentario por el chat, aprobar con el aviso y lo aprobado guardado, la condición de `revision`),
  actualizar estando aprobada (sigue aprobada con lo anterior), la fila del formulario intacta y `programar_avisos_carsitting` (el
  primero, los lunes a las 10, la que tiene que corregir, `solo_practica`). El DESHACER con datos, en
  `supabase/pruebas/deshacer/20261108_carsitting_app*.sql`.
- `supabase/pruebas/fase1_dia_traslados.sql` (03/11/2026, etapa 11b): `ninera_mi_dia` con los traslados (tipo, zona de origen y de
  destino del pedido, la de la casa en un fijo), `ninera_marcar_evento` con "busque", "deje" y "no_estan" (los de la otra clase,
  `evento_invalido`; el aviso de "no están los chicos" y el de tarde con "Al traslado de"), `ninera_cerrar_traslado` (sin hora, gasto con la
  foto, una vez, ya revisado; no toca el registro ni `gastos_extra`), `ninera_cerrar_sitting` que no cierra un traslado y
  `programar_avisos_el_dia` ("no marcó que salió" a la hora de salida sin ningún toque, no en un fijo; los 30 min de "Ya los dejé" a la
  niñera y a las admins, también fijos; `solo_practica`). El DESHACER con datos, en `supabase/pruebas/deshacer/20261110_dia_traslados*.sql`.
- `supabase/pruebas/fase1_traslados.sql` (03/11/2026, etapa 11): `enviar_pedido_app` con un traslado (origen, destino y zonas; solo a las
  que hacen traslados, con el carsitting aprobado y la guía; todo o nada; "Precio: $X por viaje"), lo que lee la niñera (zonas antes,
  direcciones solo confirmado, precio por viaje), "Puedo", el recordatorio, la elección, los avisos por día de un traslado (la hora de
  salida, "Ya no vas", cancelado), 24 h y 1 h sin lo demás, los fijos de traslado aparte de los de sitting y `solo_practica`.
- `supabase/pruebas/fase1_perfil.sql`: las 4 funciones de la etapa 2 como niñera (sin columnas prohibidas,
  dirección solo confirmada, tope de 10 cuentas), `madre_nombre_inicial`, `chicos_texto`, el bucket
  `ninieras-privado` (solo `fotos/<su id>/propuesta.jpg`; otro nombre, otra carpeta o ruta ajena
  rechazados) e ida y vuelta de la migración.
- `supabase/pruebas/fase1_cuentas_ninieras.sql`: celular normalizado y mail sintético, invitaciones
  (solo la última sirve, una vez), `ninera_actual()` (una admin nunca es niñera), RLS y push como
  niñera, `generar_previstos_fijos` solo para admins y el cron, e ida y vuelta de la migración
  (aplicar, deshacer, aplicar). `supabase/pruebas/catalogo_seguridad.sql`: la lista permitida de
  funciones `security definer` que pueden ejecutar `authenticated` y `anon`.
- `supabase/pruebas/fase1_temporada.sql` (31/10/2026): `ninera_guardar_temporada` (válido e inválido, formato viejo
  de `temporada`, zona con Punta), `ninera_mi_temporada`, quién puede llamarlas, `programar_avisos_temporada` (fechas,
  horas, claves, recordatorios a los 15 días del primero, sin duplicar) e ida y vuelta de la migración. La prueba del
  DESHACER con temporadas cargadas está en `supabase/pruebas/deshacer/` (`20261101_temporada_app*.sql`), fuera del
  glob y a mano, como la de la etapa 3 (comando en su encabezado).
- `supabase/pruebas/fase1_pedidos.sql` (02/11/2026): `enviar_pedido_app` (todo o nada, práctica, `sin_chicos`, `cerrado`),
  `ninera_mis_pedidos` (nunca familia, dirección ni cobro), `responder_pedido`, `ninera_marcar_no_disponible`, `sugeridas_datos`,
  el trigger del aviso y la ida y vuelta de la migración. La prueba del DESHACER con datos (respaldos de lo mandado, los días,
  "No acepta nuevas" y la niñera pedida) está en `supabase/pruebas/deshacer/` (`20261102_pedidos_app*.sql`), a mano (comando en su encabezado).
- `supabase/pruebas/fase1_eleccion.sql` (01/11/2026): los dos triggers (a la elegida, a las que dijeron "Puedo", a las que no
  respondieron nada), `solo_practica` con una niñera real asignada a mano, `ninera_mis_pedidos` / `ninera_mis_sittings` como niñera
  (`seleccionada_en`, `visto_en`, `notas_para_ninera` y dirección solo `confirmado`, `precio_hora`, sin plata ni notas internas),
  `ninera_marcar_pedido_visto`, `programar_avisos_pedidos` (recordatorio, perfiles, nadie, 3 horas, sin duplicar) e ida y vuelta de la
  migración `20261103_eleccion_pedidos` (la fecha del nombre queda: ordena después de la 20261102).
- `supabase/pruebas/fase1_avisos_chat.sql` (30/10/2026): `encolar_aviso` idempotente, `reclamar_avisos`
  (dos reclamos seguidos, una sola entrega), trigger por sentencia, `correr_cron_avisos`, las funciones de
  la niñera (vacío, largo, ajeno), columnas permitidas a las admins, solo a niñeras con app y ida y vuelta
  de la migración. La prueba del DESHACER con mensajes está en `supabase/pruebas/deshacer/`, fuera del
  glob, y se corre a mano (comando en su encabezado: migración, `..._datos.sql`, DESHACER y la prueba,
  en ese orden, con `--migracion` repetido).
- `supabase/functions/enviar-avisos/envio_test.ts`: la lógica de envío sin red (Deno, desde una copia fuera
  del repo, como `pedido-whatsapp`).
- `scripts/probar-sql.mjs` (26/10/2026): `--migracion` se puede repetir (aplicar → deshacer →
  aplicar) y una prueba "es" una cuenta con `set local role authenticated` y
  `set local request.jwt.claims` (de ahí salen `auth.uid()`, `auth.jwt()` y `auth.email()`).
- Cola de avisos y chat (29-30/10/2026): todo aviso nuevo pasa por `encolar_aviso()` con una `clave`
  idempotente (mismo hecho, misma clave: no se duplica); las reglas de tiempo viven en
  `programar_avisos_<regla>()` y las llama `programar_avisos()` (cron). `encolar_aviso`, `reclamar_avisos`,
  `programar_avisos` y `admins_activas_mails` no las ejecuta `authenticated`. La niñera escribe el chat solo
  por RPC (`ninera_enviar_mensaje`, `ninera_marcar_chat_leido`, `ninera_marcar_avisos_leidos`): no elige
  `de`, `autor` ni `ninera_id`. Las admins insertan solo `ninera_id, de, autor, texto` y actualizan solo
  `leido_admin_en`, y solo le escriben a una niñera con app (Diego, 29/10: cualquiera con app; solo texto;
  el push del chat llega también de noche). El push nunca lleva plata, salvo el del pedido nuevo, que
  lleva solo el precio por hora ofrecido, o en un traslado "Precio: $X por viaje" (`docs/fase1/textos.md` 1, etapa 11; nunca un total,
  un acumulado ni el cobro a la familia), y el del chat va recortado a 120 caracteres. Realtime por pantalla (canal propio por apertura de la ficha), con dedupe por id y sin
  repintar el textarea. `alCerrarModal(fn)` (core.js) suelta el canal al cerrar la ficha. La campanita tiene
  su canal aparte, que se abre solo si la tabla `avisos` existe (con la base sin migrar no se une y no
  tumba nada); `avisos` y el tipo `chat` están en `TIPOS_NOTIF`. Una niñera inactiva fuera de la lista se
  busca con `nineraPorId`.
- Cuentas de niñeras (26/10/2026): usuario = celular + contraseña; por dentro, Auth usa el mail
  sintético `<celular normalizado>@ninieras.parentsbreak.invalid` (`MAIL_DOMINIO_NINERA` en
  `js/comun.js`, `mail_sintetico_ninera()` en SQL y la constante de `ninera-cuenta`: los tres
  iguales). La normalización es una sola regla en SQL (`normalizar_celular`), Deno y JS
  (`normalizarCelular`), con los mismos 11 casos en las tres pruebas. La cuenta la crea la Edge
  Function `ninera-cuenta` desde el link de invitación (`crear_invitacion_ninera`, 7 días salvo
  `app_config` 'ninieras_app'.vigencia_dias, un link nuevo invalida el anterior); reset de
  contraseña = otro link desde la ficha, sin mails. El rol es
  `ninieras.user_id` + `ninera_actual()`; `usuarias_autorizadas` no se toca.
  `user_metadata` de la cuenta (nombre, ninera_id) lo puede editar la propia niñera desde su
  sesión (`auth.updateUser`): sirve solo para saludar, nunca para autorizar ni para buscar su
  ficha; la identidad es `ninieras.user_id` + `ninera_actual()` (26/10/2026).
- Push y niñeras (26/10/2026): `push_subscriptions.user_id` identifica los dispositivos de niñeras
  (política `push_propias`); `enviar-push-urgentes` V11 manda solo a las filas con `user_id` nulo
  (admins). Los avisos a niñeras van por la cola de la etapa 3.

## Edge Functions
- El código está en `supabase/functions/<nombre>/` desde el 06/10/2026. Todas con
  verify_jwt = false. Se publican con el OK de Diego y el repo tiene que quedar igual a lo
  publicado.
- Los webhooks de formularios piden `x-webhook-secret` (WEBHOOK_SECRET), enviar-push-urgentes
  pide `x-cron-secret` (app_secrets 'cron_push_secret', lo manda el cron) y whatsapp-webhook
  verifica la firma de Meta (WHATSAPP_APP_SECRET).
- Para revisarlas: `npx deno@2 check` desde una carpeta fuera del repo (el package.json de la
  raíz confunde a Deno).
- pedido-whatsapp (21/10/2026) es la primera que llama la app: valida adentro la sesión de la
  admin y `es_usuaria_autorizada()` (sin eso, 401/403), responde CORS solo a la app publicada
  (`ORIGENES_PERMITIDOS` si cambia el dominio) y usa `ANTHROPIC_API_KEY` (Secrets) con
  `claude-haiku-5-5`. La lógica va en `ticket.ts`, sin red, para poder probarla con el modelo
  simulado; `index.ts` solo conecta la base y la API. Frenos de gasto: 100 llamadas por día entre
  todas las cuentas, pruebas incluidas (`pedidos_whatsapp_uso` + `reservar_llamada_pedido()`;
  al llegar, "Llegaste al máximo de pedidos de hoy, avisale a Diego") y `max_tokens` 4.000 (lo
  que piensa el modelo cuenta; el peor caso medido fue 2.109). Para probar la publicada sin la
  cuenta de nadie: `net.http_post` desde el SQL Editor con `x-cron-secret` (app_secrets
  'cron_push_secret') y `probar: true` (no guarda nada; con esa clave no se puede sin probar);
  la respuesta queda en `net._http_response`. Solo mensajes inventados.
- `ninera-cuenta` (26/10/2026): pública por diseño (verify_jwt = false, el token del link es la
  credencial), CORS solo al origen publicado. `POST {token}` → bienvenida (nombre, celular
  enmascarado, `es_reset`); `POST {token, password}` → crea o resetea la cuenta con la clave de
  servicio y la vincula. Errores: 400 `token`, 404 `no_existe`, 410 `vencido`, 403 `inactiva`, 400
  `password_corta` (también si Auth no acepta la contraseña, `weak_password`), 409
  `celular_invalido`. Si vincular la cuenta nueva falla, la borra de Auth (sin huérfanas) y da 500.
  Nunca devuelve el celular entero ni loguea la contraseña. La lógica en `cuenta.ts`, con tests de
  Deno (`cuenta_test.ts`).
- `enviar-push-urgentes` V11 (26/10/2026) manda solo a `push_subscriptions` con `user_id` nulo
  (admins). Se publica después de la migración `cuentas_ninieras` y antes de `ninera-cuenta`.

- `enviar-avisos` (30/10/2026): manda los push de la cola `avisos` (chat, y las reglas de las etapas
  siguientes). Pide `x-cron-secret` (app_secrets 'cron_push_secret'); lo llaman el trigger del chat y el
  cron de cada minuto (`llamar_enviar_avisos`, que solo llama si hay algo pendiente). VAPID de
  `app_secrets`, como `enviar-push-urgentes`. Reclama con `reclamar_avisos` (una entrega por aviso), 10 s
  de tope por push, TTL de 1 día el chat y 1 semana el resto, hasta 3 reintentos cada 2 min y después
  queda con `error` (un envío bueno lo limpia). Plazo total de 60 s por tanda (`PLAZO_TOTAL_MS`): lo que
  falta vuelve a la cola sin gastar intento; pg_net espera lo mismo (`timeout_milliseconds` 60000).
  Suscripción vencida (404/410): se borra. Al cerrar sesión, la app de niñeras borra la fila de ese
  celular (por `endpoint`) y lo desuscribe (`quitarAvisosDeEsteCelular`). La lógica en
  `envio.ts`, sin red, con tests de Deno. Se publica con el OK de Diego después de la mudanza, junto con la
  migración `avisos_chat` o enseguida después (sin la tabla falla; sin la función los avisos quedan
  pendientes).
- `respaldo-archivos` (27/12/2026): le da al respaldo diario (repo privado de backups) links de 10 minutos para
  bajar los archivos de los buckets privados, así ese repo no guarda ninguna clave que pueda borrar Storage. Pide
  `x-respaldo-secret` (app_secrets 'respaldo_secret'). Un bucket nuevo entra solo en el respaldo. La lógica en
  `firmar.ts`, con tests de Deno.
