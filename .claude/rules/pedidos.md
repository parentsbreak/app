---
paths:
  - "js/pedidos.js"
  - "js/agenda.js"
  - "js/app-shell.js"
  - "js/familias.js"
  - "js/comun.js"
  - "ninera/js/pedido.js"
  - "ninera/js/ficha.js"
  - "supabase/**"
---
# Pedidos: elegir, asignar, avisar, cancelar

- Solicitud en un paso (25/10/2026): "+ Nueva solicitud" lleva la niñera (opcional, solo las que hacen
  ese tipo: `nineraHaceTipo`), "Precio por hora a la familia" y "Precio por hora a la niñera"
  precargados con la tarifa. Con niñera (etapa 8, 02/11/2026), la solicitud nace `sin_asignar` y la toma
  `asignarNineraAlPedido` (con `warnId` y `yaChequeado`): la dirección obligatoria en un sitting (se pide antes
  de crear nada), la doble reserva en la base y la confirmación para la madre, como "Asignar". Si la
  asignación no sale, el pedido queda sin niñera y "Guardar solicitud" pasa a "Cerrar" (no crea otro). Sin niñera, el precio por hora a la niñera no se guarda (no hay
  columna): al asignar se vuelve a sugerir con la tarifa. En las tarjetas de la Agenda el pago de un
  sitting se ve por hora (`textoPagoAgenda`); los traslados, por viaje.
- Varios días de una vez (28/12/2026, Diego): en "Puntual", los 7 días desde la fecha elegida (`pintarDiasAgenda`); el botón dice cuántos
  crea. Los pedidos se insertan juntos (todos o ninguno) y cada uno pasa por `asignarNineraAlPedido` con `varios` (`asignarVariosDias`):
  si uno falla, los demás quedan y el aviso dice cuáles faltan. No crea un fijo ni abre el mensaje para la madre, que es de un solo día.
- Pedido por la app (02/11/2026, etapa 5, plan en `docs/fase1/plan-implementacion.md`): "Elegir niñeras" (`abrirElegirNineras`,
  pedidos.js) reemplaza el cuerpo de "Asignar niñera" para toda solicitud; "Asignar" (la asignación directa) queda en cada fila, con
  app o sin app, y si la niñera tiene fila de la app la actualiza a `confirmada` con su `precio_hora` × horas (`redondearPago`) en
  vez de crear otra. `ordenarSugeridas(pedido, datos)` es pura (sin base ni DOM; el contrato está en la cabecera de js/pedidos.js y en
  el plan) y los datos salen de una lectura, `sugeridas_datos` (invoker); `mapasSugeridas` cruza por id o por `normaliza(nombre.trim())`
  (hay historia sin ids) y, para un traslado, cuenta traslados (`veces_familia_traslado`, `total_traslado`). `enviar_pedido_app` crea las filas (`origen 'app'`, estado `invitada`) y los avisos en una transacción,
  deja la solicitud en `pendiente_confirmar` y no guarda precios (el panel guarda las casillas tildadas después). Mientras
  `app_config 'pedidos_app'` tenga `solo_practica`, solo se mandan pedidos de práctica; se apaga por SQL con OK de Diego, cuando
  exista la guía (etapa 4) y después de la prueba real. Práctica: la misma regla en la pantalla y en la base ("(práctica)" con o sin
  tilde): una niñera es enviable solo si es de práctica igual que la familia (`practica_mezclada`). Para mandar, los chicos tienen que
  estar cargados uno por uno (`hijos_familia`; `familias.ninos` no se usa: puede traer apellidos). La niñera ve solo día, horario,
  zona, chicos y su precio por hora (`ninera_mis_pedidos`); `origen` es 'panel' o 'app' y los estados nuevos `acepto` / `no_puedo`
  (en pantalla: "Puedo" / "No puedo"); los "No puedo" seguidos cuentan desde su último "Puedo" en la app. Las dudas del ticket se
  guardan en `pedidos_whatsapp.dudas` y "Elegir niñeras" las lee por `solicitud_id` ("Ya lo confirmé" las saca, "Mandar igual" las
  vacía). Pasar el ticket a la Agenda toma primero el pedido (`.eq('estado','borrador')`), después crea la solicitud y al final le
  pone `solicitud_id`. Antes de todo eso (06/11/2026, Paulina y Delfina), si la Agenda ya tiene una solicitud no cancelada de la
  misma familia, el mismo día y la misma hora de inicio, avisa "Este pedido ya lo cargó otra admin / lo cargaste vos / ya está en la
  Agenda" con "Ver el que ya está" (descarta el pegado con la condición del borrador; si falla, abre igual y avisa) y "Crear igual" (`buscarPedidoRepetido`, pedidos.js; no bloquea, y si la lectura falla crea como
  antes). Quién sale del mail de `pedidos_whatsapp.creado_por` comparado con la sesión: la base no tiene el nombre de las otras admins. Sin la migración, "Asignar" sigue andando con el orden viejo.
- Respuestas del pedido en el panel (02/11/2026): el modal de la solicitud (`abrirModalSolicitud`, agenda.js) abre su propio canal de
  Realtime sobre `solicitud_ninieras` (filtro `solicitud_id`) y lo suelta con `alCerrarModal`; las filas `origen 'app'` dicen Puede / No
  puede: [motivo] / Sin responder y no llevan "Confirmar". `?ir=agenda&solicitud=<id>` (push y campanita) llega a `abrirSolicitudDeLink`.
  "No acepta niñeras nuevas" (`familias.solo_conocidas`) solo se manda si cambió; sin la columna se guarda lo demás y se avisa.
- Elegir y cancelar un pedido (01/11/2026, etapa 6, sin RPC `elegir_ninera`): avisan triggers sobre las escrituras de siempre, así
  cualquier camino que asigne o cancele avisa en la misma transacción. `solicitud_ninieras_al_confirmar` (la fila pasa a `confirmada`):
  a la elegida con app, "¡Quedaste seleccionada!" y `seleccionada_en`; las demás filas de la app abiertas pasan a `cubierto` y a
  las que dijeron "Puedo" les llega "Gracias por responder". `solicitudes_al_cancelar`: las abiertas pasan a `cancelado` y a las que
  dijeron "Puedo", "Se canceló el pedido del [día]". Solo sittings; a las que no respondieron no les llega nada. `pedido_puede_avisar`:
  con `solo_practica` prendido, ningún aviso de pedidos a una niñera real, aunque la asignen a mano. Los avisos de tiempo salen de
  `programar_avisos_pedidos(p_ahora)` dentro del cron de cada minuto; el de 3 horas antes va a admins, para todo pedido de hoy sin
  niñera, y con `solo_practica` solo para familias de práctica. La app nunca confirma sola a una niñera (las dueñas, 01/11/2026).
- "Asignar" (01/11/2026): una sola función, `asignarNineraAlPedido` (agenda.js), para "Asignar" de "Pedidos en curso" y "Guardar
  asignación" de "Elegir niñeras". Toma la solicitud con la condición del estado, exige la dirección de la familia en un sitting (la
  guarda en `familias` antes; si falla, no asigna), mira la doble reserva en la base (`chequearDobleReservaDB`, no el caché de la
  Agenda), escribe la fila de la niñera y el registro con `sittings_traslados.solicitud_id` (de ahí la niñera ve "Indicaciones" y su
  precio). Si falla la fila, la solicitud vuelve atrás sin avisos; si falla el registro, queda asignada y el aviso dice qué faltó.
  La fila de una niñera asignada desde el panel lleva `precio_hora` = `redondearPago(pago / horas)` (vacío sin hora de fin); la de la
  app conserva lo que se le ofreció. `cancelarSolicitud(id, estadoAntes)` escribe con `.eq('estado', estadoAntes)`: si otra admin se
  adelantó, avisa y no pisa. Sin las columnas nuevas (base sin migrar) los registros se guardan sin `solicitud_id` y la solicitud sin
  `horario_aproximado`, con aviso. `solicitudes.horario_aproximado` (viene del ticket y se tilda a mano) agrega "(aproximada, se puede
  extender)" al pedido, a la tarjeta y a "¡Quedaste seleccionada!".
- Mensajes a la madre (01/11/2026): "Perfiles para la madre", la confirmación, "Todavía buscando" y "No conseguimos" salen de
  `abrirMensajeMadre` (pedidos.js): cuadro editable, "Copiar" y "Abrir WhatsApp" (`waLink`), nada sale solo. Las plantillas viven en
  `app_config 'plantilla_perfiles' | 'plantilla_confirmacion' | 'plantilla_buscando' | 'plantilla_no_conseguimos'` (`valor: {texto}`);
  el texto por defecto está en el código (`PLANTILLAS_PEDIDO`) y "Guardar como plantilla" muestra cómo queda y hace upsert para las tres
  admins. Corchetes que se completan solos: `[madre]` (primera palabra de `familias.nombre`), `[día]`, `[hora inicio]`, `[niñeras]`,
  `[niñera]`, `[cuándo]` y, en la confirmación (05/11/2026, Paulina), `[hora fin]`, `[horas]` y `[monto]`; con un corchete sin completar no
  se puede copiar ni abrir WhatsApp. La confirmación sale del registro del pedido (manda sobre la solicitud): el monto es su cobro a la
  familia y las horas, las que se cobran (`horasSitting`); sin hora de fin va sin horas ni total, un traslado con "El viaje es $X", y una
  plantilla guardada que usa un dato que ese pedido no tiene cede a la de siempre con una nota (`confirmacionPorDefecto`, pedidos.js).
  La de siempre (06/11/2026, Paulina y Delfina) dice "el [día] a las [hora inicio], por [horas]", sin la hora de fin; `[hora fin]`
  sigue andando en una plantilla guardada.
  "Mensaje para la madre" la vuelve a abrir desde el registro del pedido en la Agenda (`botonMensajeMadre`, agenda.js). Regla del CV en "Perfiles": a las que ya
  fueron a esa casa va solo el nombre; una nueva entra recién con "Revisé su perfil" ("(te paso su CV)") y abajo "Adjuntá en WhatsApp el
  CV de [niñera]." si su CV es el viejo de Canva; si tiene el de la app (`cv_url`), "Compartir el CV de [niñeras]" los manda de un toque. "Pedidos en curso" lee todo en una lectura (`cargarPedidosEnCurso`) y el
  historial de "Ya fue N veces" en otra para todos (`historialPedidosEnCurso`).
- Ficha de la familia, cambios y cancelaciones (02/11/2026, etapa 8, decisiones 6.5): los campos de la ficha viven en `js/comun.js`
  (`GRUPOS_FICHA_FAMILIA`, `CASILLAS_FICHA_FAMILIA`, `textoFichaFamilia`) con las mismas claves que `ficha_familia_campos()` en la base.
  La niñera la lee y la guarda solo por RPC (`ninera_ficha_familia`, `ninera_guardar_ficha_familia`; `ninera/js/ficha.js`), una por
  sitting: nunca pisa la ficha de la familia del panel, y las casillas no pasan a la siguiente. Los avisos de un sitting que cambia los
  manda un trigger por sentencia de `sittings_traslados` (cancelado, "Ya no vas", "Tienes un sitting", cambio de horario con su fila en
  `cambios_horario`): cualquier camino del panel avisa solo, y un aviso nunca frena un guardado. Un pedido ya asignado se ve en la
  Agenda como su registro (`_solicitudId`): su modal tiene "Cambiar de niñera" (`abrirCambiarNinera`, agenda.js: la fila de la anterior a
  `rechazada`, la de la nueva `confirmada` y después el registro con la condición de la niñera, así la nueva recibe "¡Quedaste
  seleccionada!" y no "Tienes un sitting"; si falla un paso, lo anterior vuelve atrás) y "Cancelar el pedido" (la base cancela el
  registro en $0). `abrirSolicitudDeLink` abre el registro de un pedido ya registrado.
- Traslados por la app (03/11/2026, etapa 11, decisiones 6.9): un pedido es un viaje. La solicitud lleva `origen`, `destino`, `destino_zona`
  y `km` (`zona` es la de origen); la niñera ve las dos zonas antes de que la elijan y las direcciones en el registro confirmado, y lo
  ofrecido va en `solicitud_ninieras.precio_viaje` (nunca el cobro). La ruta de las dos pantallas que crean un traslado ("+ Nueva
  solicitud", prefijo 'agenda', y el ticket, 'pedido') y la de "Elegir niñeras" ('elegir') son las mismas funciones (`htmlRutaTraslado`,
  `prepararRutaTraslado`, `leerRutaTraslado`, pedidos.js): precargan el último viaje de la familia y no pisan lo escrito a mano
  (`data-tocado`). El precio por km sale siempre de `precioTrasladoPorKm` (sittings.js). `enviar_pedido_app` frena con `sin_carsitting`
  (`carsitting_aprobado()`), `sin_origen_destino`, `sin_zonas` y `ninera_no_hace_traslados`. Los avisos de los triggers valen para los
  traslados con "traslado" en el texto; en un traslado solo avisa el cambio del día o de la hora de salida.
