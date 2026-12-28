---
paths:
  - "familia/**"
  - "supabase/**"
  - "beta/**"
---
# App de madres (`familia/`, en construcción)

Reglas del negocio: `docs/fase1/reglas-del-negocio.md`, sección 8.

- Cuentas (27/12/2026, migración `20261229_cuentas_familias`): `familia_cuentas` son los adultos que entran, varios por familia y un celular en una
  sola. La admin carga nombre y celular ya normalizado (`normalizarCelular`); `user_id` lo vincula solo el servidor.
- Toda función de la madre arranca de `familia_actual()` (o `familia_cuenta_actual()` si importa qué adulto es) y nunca recibe el id de la familia. Da
  null si la cuenta también es de una niñera o de una admin, aunque estén de baja.
- Nada de políticas para la madre sobre las tablas: no lee ninguna directo. `beta/permisos.spec.js` lo controla tabla por tabla.
- El mail sintético es `<celular>@familias.parentsbreak.invalid`: la misma persona puede ser niñera y madre, con dos cuentas.
- `familia-cuenta` (27/12/2026, migración `20261230_familia_cuenta`): abre el link, pública como `ninera-cuenta`. `POST {token}` da nombre de pila,
  final del celular y `es_reset`; `POST {token, password}` crea la cuenta o cambia la contraseña y devuelve el celular. Errores, siempre en
  código (el texto lo pone la pantalla): 400 `token`, `password_corta` o `password_larga` (72 bytes), 403 `inactiva`, 404 `no_existe`, 409 `celular_en_uso`, 410 `vencido`,
  500 `interno`. Marca el link antes de tocar la cuenta y lo suelta si falla; si una admin corrigió el celular en el medio, no vincula y no
  lo suelta.
- Corregir el celular o dar de baja anula el link que ya salió. Corregir el celular, además, borra la cuenta que ya existiera (pudo crearla otra
  persona): se manda un link nuevo y el panel lo tiene que avisar. Borrar el adulto o la familia también la borra.
- La puerta (27/12/2026): `familia/index.html` carga `../js/comun.js`, `js/base.js`, `cuenta`, `inicio`, `pedir`, `mensajes`, `avisos`, `mifamilia` y `arranque` (último). Cliente `sbf` con su
  sesión en `sb-familia-auth`; `familia_activar_app` da null si la cuenta no puede entrar. Textos de "vos". Estilos de la maqueta aprobada: `.b primary`
  y `.b bor` para los botones, `.campo` para lo que se escribe. Los formularios son `<form>` con su botón por `conGuardado`.
- Pedir (27/12/2026, migración `20261231_pedidos_familia`): `familia_inicio()` trae todo el inicio en una lectura, con nombres de pila.
  `familia_pedir(id, pedido)` guarda lo pedido en `pedidos_familia`; un sitting o un traslado crea además una `solicitudes` sin asignar (lo que
  escribió la madre va en `notas`, interna, nunca en `notas_para_ninera`) y avisa a las admins. Un fijo solo avisa y queda en "Piden un fijo", arriba de la
  Agenda (`cargarFijosPedidos`, agenda.js), hasta que una admin lo arma o lo marca resuelto (`resuelto_en`). El id lo pone el celular, así reintentar no duplica (`ya_enviado` si cambió algo, `cancelado` si ya se canceló). `familia_cancelar_pedido` anda hasta que hay una niñera confirmada. Los
  errores van en código (`ERRORES_PEDIDO` en `familia/js/pedir.js` tiene el texto).
- Mensajes con el equipo (28/12/2026, migración `20270101_mensajes_familia`): una conversación por familia en `familia_mensajes`. La madre va por
  `familia_mensajes_leer(desde)`, `_sin_leer`, `_marcar_leidos(hasta)` y `familia_enviar_mensaje(id, texto)` (el id lo pone el celular: reintentar no
  duplica). No lee la tabla, así que no hay Realtime: `familia/js/mensajes.js` pregunta cada 10 segundos con la conversación a la vista. La
  admin escribe directo, con permiso por columna (`de` queda en 'admin'). En el panel, `abrirMensajesFamilia(id)` (familias.js): desde Hoy, la
  campanita (`tipo` 'chat_familia'), el push (`?ir=familias&mensajes=<id>`) y la ficha.
- Avisos al celular (28/12/2026, migración `20270102_avisos_familia`): `avisos.para_familia_id`, a todos los adultos activos que los tengan prendidos
  (`enviar-avisos`). Salen dos, por triggers: un mensaje del equipo y un pedido hecho por la app cuando ya tiene su registro con quién va (una vez; no por el estado, que "Asignar" puede volver atrás). Un sitting no manda "ya
  entré" ni nada más; una cancelación la cuenta el equipo. Son optativos: una fila en el inicio (`familia/js/avisos.js`), con los pasos para el iPhone.
  `familia/sw.js` tiene su alcance y su suscripción, que se borra al cerrar sesión. Un aviso nuevo usa `encolar_aviso_familia()`.
- Las que puede preferir salen de `familia_conocidas`: activas y que ya fueron (por id, nunca por nombre), sin incidentes ahí ni "no volvería".
- Navegación: cada pantalla es un paso del historial (`irFamilia`, `alInicioFamilia` en `base.js`), así anda el gesto de volver. El pedido a medias
  queda en `localStorage` (`pb-familia-pedido`), solo para esa cuenta, y se borra al enviar o al cerrar sesión.
- Lo que la madre nunca ve: lo que cobra la niñera, márgenes, notas internas, teléfono, apellido, cuenta bancaria y salud de la niñera, lo que
  las niñeras escriben de su casa, quién dijo que no, y nada de otra familia.
- Quién entra se maneja en la ficha de la familia del panel (`pintarAppFamilia`, `js/familias.js`). El link nunca sale solo: se copia o se abre WhatsApp. Un celular entra a una
  sola familia; corregirlo borra la cuenta que tenía (lo hace la base) y pide un link nuevo.
- "Mi familia" (28/12/2026, migración `20270103_mi_familia`): los contactos, la salud y la rutina los carga ella (`familia_fichas`, una por familia, `familia_ficha()` y
  `familia_guardar_ficha(cambios, antes)`, que da `cambio` si el otro adulto tocó lo mismo). La dirección, los chicos y quién entra los corrige el equipo. La niñera lo
  recibe sumado a la última ficha de las niñeras: `ficha_familia_vigente()`, en cada dato gana el más nuevo, y lo que la madre borra no tapa lo que anotó una niñera.
  Lo que no guardó queda en `sessionStorage`, no en `localStorage`: habla de la salud de los chicos.
