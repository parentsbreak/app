---
paths:
  - "tests/**"
  - "beta/**"
---
# Qué cubre cada test

- `tests/humo.spec.js`: Chromium headless; login, todos los módulos, modales, formularios
  principales (verifica lo que se manda a la base).
- `tests/fijos.spec.js`: vigencia de los fijos, cambio de niñera desde una fecha, registros
  vinculados a la asignación, historial de sittings, app nueva con base sin migrar.
- `tests/horarios-medianoche.spec.js` (26/12/2026): fijos que pasan la medianoche (editar el horario, crearlo desde la ficha de la
  familia, registrar un día) y el aviso de doble reserva con esos horarios y con los días de al lado, contra la cuenta minuto a minuto.
- `tests/fechas.spec.js`: "hoy" a las 22:30, fin de mes y de año, semanas que cruzan de mes,
  celular con otra zona horaria.
- `tests/finanzas.spec.js`: resumen del mes (facturado, cobrado, por cobrar, por pagar,
  resultado).
- `tests/guardados.spec.js`: doble toque, base que falla o sin conexión, cerrar el modal a mitad
  del guardado, terminar un fijo desde una fecha.
- `tests/red-plata.spec.js`: red de plata del rediseño (21/10/2026): con una semilla fija compara la
  app con el oráculo (`tests/support/oraculo-plata.js`, copia congelada de las funciones de plata) y
  con la regla escrita: ~2.000 horarios (con barridos minuto a minuto), 1.600 montos y precios, 400
  meses de resumen y 400 bases chicas de Por cobrar / Por pagar en miércoles, sábado, domingo y lunes,
  60 pantallas de Finanzas, 400 cobros parciales (lo tildado con saldo y "¿Cuánto pagó?" contra probar
  todas las combinaciones) y 600 casos de variantes de precio. La base, contra el mismo oráculo: `supabase/pruebas/paridad_plata.sql`
  (2.880 duraciones, 800 montos, 450 días de fijos, 300 precios de `precio_sitting` y 400 de
  `precio_con_variantes`; Postgres local).
- `tests/errores-plata.spec.js`: errores de plata de la auditoría del 21/10/2026: "Termina al día
  siguiente" mal marcado (Sittings, Agenda, día de un fijo y reemplazo), editar un movimiento sin
  pisar cobrado / pagado de la otra, asignar un pedido que ya asignó otra o cuando falla guardar,
  pedido sin hora de fin (sin total, registro en $0, traslados con su cobro) y precio puesto a mano
  que no se pisa al tocar la hora.
- `tests/pagos.spec.js`: confirmación al marcar pagado y Por pagar sin sittings futuros.
- `tests/tarjetas-pendientes.spec.js`: una tarjeta por familia que cobra "diario", registro con solo el
  nombre, botones cerrada / abierta con el monto, "¿Cuánto pagó?" en todos los días, gasto debajo de su
  sitting y saldo al final, Por pagar con semanas y puntuales, y capturas a 390 y 1280 px.
- `tests/variantes-precio.spec.js`: variantes de precio (ajuste libre con motivo, "Guardar como botón", varias a
  la vez, editar con la base, variante borrada que el registro conserva, ficha: ver / editar / borrar / programar,
  fijo que cambia de niñera, Cierre de los fijos, Por cobrar / Por pagar y PDF, base sin migrar, escape, 390 y
  1280 px). En la base: `supabase/pruebas/variantes_precio.sql` (la regla, la tabla y las programadas en la carga).
- `tests/cobro-parcial.spec.js`: marcar solo una parte en Por cobrar / Por pagar (1 de 3, "¿Cuánto
  pagó?" exacto y sin combinación, gasto extra con su sitting, saldo a favor, "Deshacer", Realtime con
  el detalle abierto, fallas, escape y 390 px).
- `tests/por-pagar-en-curso.spec.js`: semana en curso de las fijas en Por pagar (cuándo cierra,
  sin botón, fija con finde, saldo a favor, 390px) y el pago el mismo día que cierra: sábado
  desde temprano, sábado después del último fijo, fijo que pasa la medianoche, día registrado
  más largo, día sin registrar, resumen del mes, aparato en otra zona horaria, lo del domingo (fijo
  o puntual) pagado ese domingo y el margen un sábado.
- `tests/arranque.spec.js`: pantalla de carga (símbolo latiendo), error si no carga supabase-js,
  "Entrando…", carga entre el login y Hoy, símbolo chico al cambiar de sección (> 300 ms).
- `tests/alta-ninera.spec.js`: alta de niñera con nombre y celular (solo el nombre si hace traslados).
- `tests/celular-ninera.spec.js`: celular obligatorio de la niñera en el alta y al editar (salvo tipo
  'Traslados'), celular mal escrito, se guarda como se escribió, niñera vieja sin celular, la regla
  caso por caso (`problemaCelularNinera`) y 390 px.
- `tests/familia-desde-registro.spec.js`: familia nueva desde el registro de un sitting (ficha ahí mismo sin
  perder lo cargado, precio con su tarifa, base que falla, doble toque, nombre parecido, sin términos, 390 px).
- `tests/escape.spec.js`: todos los campos de texto con datos tramposos (comillas, HTML, URLs
  `javascript:`) en cada módulo y ficha; nada se ejecuta y los handlers siguen válidos.
- `tests/gastos-total.spec.js`: "Traslado $X + gastos $Y = $Z" en el registro y en Sittings,
  editar un gasto cargado, gasto que absorbe Parents Break, fijos que no se crean incompletos
  ni repetidos, y precio de un día de traslado fijo.
- `tests/mejoras-hoy.spec.js`: en Hoy, aviso si la carga de fijos de las 03:00 no anduvo y
  "Datos que faltan"; fotos más livianas al subirlas.
- `tests/entrevista.spec.js`: bloques del formulario en la entrevista y datos corregidos en la
  ficha de la niñera.
- `tests/entrevista-sin-perdidas.spec.js`: lo escrito en la entrevista vuelve después de recargar,
  cerrar y abrir la pestaña, quedarse sin internet, sesión cerrada, "Actualizar", cambiar de pestaña
  o de sección y Realtime; el borrador (seguir, descartar, no pisarlo, se borra al guardar) y
  "Vaciar"; fichas y registro de sitting que preguntan antes de cerrar y se recuperan al recargar.
- `tests/borrador-en-base.spec.js`: la copia del borrador de la entrevista en la base (al salir de
  un campo, cada 5 s como mucho, desde otro dispositivo, el más nuevo gana, se borra al guardar,
  base sin la tabla y base que falla, y cambiar de candidata mientras se escribe o se guarda). En la base: `supabase/pruebas/borradores.sql`.
- `tests/entrevista-en-curso.spec.js`: guardar la entrevista a medias, retomarla desde
  Candidatas guardadas o desde la candidata, completarla en la misma fila, base sin migrar.
- `tests/sin-aviso-itau.spec.js`: sin aviso del extracto (Finanzas, campanita, puntito y preferencias)
  hasta el lector de Mercado Pago; la conciliación sigue a mano.
- `tests/conciliacion.spec.js`: conciliación con el extracto (tildadas, dudosas, confirmar) y
  lectores por formato. Los extractos de los tests son inventados: nunca uno real, ni recortado.
- `tests/exploratorio.spec.js`: punta a punta, celular 390px, datos raros, base vacía, navegar
  rápido, dos usuarias a la vez (Realtime simulado: `estado.emitirRealtime`), totales.
- `tests/fijos-automaticos.spec.js`: previstos solo en la Agenda, cambios de un día sobre el
  previsto, cambios del fijo que recalculan, pausas, revisión en Hoy, Finanzas sin previstos, y
  todo apagado sin la marca. La función de la base se prueba aparte en Postgres local:
  `supabase/pruebas/fijos_automaticos.sql` y, con el "hoy" fijado a mano (fin de mes y de
  año, pausas entre semanas, cambios desde una fecha), `fijos_automaticos_bordes.sql`
  (nunca en producción). Si no hay Postgres instalado: PGlite, con `scripts/probar-sql.mjs`
  (instrucciones adentro): `PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs
  supabase/pruebas/*.sql`. Arma lo mínimo de Supabase de mentira y una base nueva por archivo;
  con `--schema` y `--migracion` prueba una migración sobre el schema de main.
- `tests/saldo.spec.js`: saldo a favor (ajustes) en Por pagar / Por cobrar, al marcar pagado o
  cobrado, en la ficha, en el PDF y con la base sin la tabla.
- `tests/gastos-extra.spec.js`: gastos extra con ticket en el formulario, en Por cobrar / Por
  pagar (cobrar y reintegrar), saldo a favor si lo pagó la familia, PDF y base sin la tabla.
- `tests/revisar-meses.spec.js`: Finanzas → Revisar meses (sospechas de la app y del histórico,
  Revisado, editar sittings, gastos extra, gastos generales y saldos, historial, base sin migrar).
- `tests/intermediaciones.spec.js`: colocación de Enrique con una persona externa (sin
  `ninera_id`) o con una niñera de la lista, errores, doble toque, historial y ficha.
- `tests/fijo-familia-nueva.spec.js` (26/12/2026): fijo de la Agenda con una familia que no está cargada (ficha ahí mismo, nombre
  parecido o con un espacio, doble toque, otra admin que ya la creó, familias sin leer, base que falla, escape, 390 px) y el fijo desde un registro sin familia.
- `tests/finanzas-lecturas.spec.js` (26/12/2026): cada lectura de Finanzas que falla (gastos extra, sus sittings, familias, niñeras,
  fijos, saldo a favor, intermediaciones, lo que absorbe Parents Break): error y Reintentar, nunca un total incompleto.
- `tests/finanzas-arreglos.spec.js`: copiar cuenta y monto en Por pagar, "Falta la cuenta", resumen
  sin semanas en curso y con meses anteriores, puntito rojo por eventos, error y Reintentar.
- `tests/intermediaciones-lista.spec.js`: Intermediaciones en una pantalla (lista con tipo, fecha, monto y
  cobrada / pendiente, chips, "+ Nueva" en un modal, base que falla, "Niñeras de Enrique" plegable, 390 y 1280 px).
- `tests/intermediaciones-finanzas.spec.js`: intermediaciones en el resumen del mes, el balance,
  Movimientos y Por cobrar / Por pagar (confirmación, ya marcado, falla, doble toque, escape, 390px).
- `tests/terminos.spec.js`: términos y condiciones: casilla en la ficha y en el alta (tildada desde el 01/12/2026),
  bordes del redondeo (15 y 16, 45 y 46 minutos, inicio suelto, medianoche, el 01/12), registro, Agenda,
  historial y PDF, base sin migrar.
  En la base: `supabase/pruebas/terminos_redondeo.sql`.
- `tests/redondeo-montos.spec.js`: montos sin centavos (,4 ,5 ,6 y enteros para el pago y el cobro)
  en el registro, la Agenda, Por pagar / Por cobrar, "Copiar monto", saldo a favor, PDF y montos
  tipeados a mano. En la
  base: `supabase/pruebas/redondeo_montos.sql`.
- `tests/filtro-punta.spec.js`: filtro de Niñeras por Punta del Este y por meses (vive en Punta sin
  temporada, temporada por quincenas, "Dijo que no va", Montevideo sin temporada aparte, la zona
  escrita en el buscador, 390 px).
- `tests/login-alcanzable.spec.js`: el login y sus pantallas (Un paso más, Confirmá que sos vos, contraseña
  nueva) scrollean y el botón principal se alcanza a 375×560 y 390×664.
- `tests/redireccion-vieja.spec.js`: las páginas de `docs/mudanza-redireccion/` (publicadas en el repo aparte de la
  dirección vieja) pasan solas a la nueva con lo que traiga el link, y desde el ícono viejo muestran los pasos.
- `tests/panel-celular-tablet.spec.js` (26/12/2026): el panel a 375 y 768 px: la Agenda en lista hasta 1000 px (`agendaEnLista`), nombres en
  un renglón, campos de 16 px, sin sombra del menú cerrado, y nada que se salga del margen.
- `tests/modo-claro.spec.js`: con el aparato en modo oscuro, Hoy, Postulantes y Finanzas se ven claros.
- `tests/cierre-fijos.spec.js`: "Cierre de los fijos" en Hoy (Sí, terminó / Otra hora con entrada y fin que
  recalcula con la tarifa y los términos, medianoche, ya cobrado, otra admin, base que falla, traslado, 390 px).
- `tests/ninieras-lista.spec.js`: lista de Niñeras (con el cartel de eliminar, dar de baja y las inactivas) por fecha de entrevista (sin entrevista al
  final), sittings y traslados de cada una en su fila, una sola fecha de nacimiento al editar.
- `tests/parpadeo-ninieras.spec.js`: guardar en Niñeras repinta Utilización y Temporadas a lo sumo
  una vez aunque vuelva el eco por Realtime (y no vuelve a armar el gráfico si el panel no cambió),
  un cambio de otra admin después sí se refleja, y la base que falla al recargar (aviso, sin loop).
- `tests/precio-a-mano.spec.js`: precio puesto a mano con motivo en el registro (pide el motivo, lo
  conserva, "Usar estos montos" lo saca, editar lo muestra, base sin migrar) y en "Editar
  movimiento"; "Revisar meses" no marca los que tienen motivo. En la base: `supabase/pruebas/precio_a_mano.sql`.
- `tests/precio-a-mano-horario.spec.js`: cambio de horario con precio a mano ("Usar el nuevo monto ($X)" /
  "Mantener el precio a mano", sin elegir no guarda), casillas de 24 px en el celular y el texto de los
  botones de confirmar ("Sí, no fue", "Quitar la pausa").
- `tests/busquedas-entrevisto.spec.js`: "Entrevistó" con el nombre de la cuenta, editable y con los ya usados
  (entrevistas viejas intactas, borrador); los buscadores de "+ Asignar niñera" (ficha de la familia) y del
  nombre en Contratos con el autocompletar de la app (sin tildes, id de la niñera, 390 px).
- `tests/solicitud-un-paso.spec.js`: "+ Nueva solicitud" con niñera opcional y los dos precios por hora
  (precargados, cambiados a mano, sin hora de fin, traslado por viaje, lista según el tipo, fallas al
  cargar la niñera o el registro, doble reserva, doble toque, 390 px) y el pago por hora en las tarjetas.
- `tests/precio-ninera-familia.spec.js` (31/10/2026): el precio de cada niñera con cada familia al registrar
  (Sittings, "+ Nueva solicitud", "Asignar niñera", el día de un fijo, el reemplazo, alinear el de hoy, "Otra
  hora" y "Fue otra" del Cierre de los fijos), la casilla "Guardar como precio de...", lectura que falla, base
  sin la tabla, doble toque, escape y guardar con la lectura en camino. `tests/precio-ninera-ficha.spec.js`: "Precio por niñera" en la ficha de la
  familia (agregar con precarga, par repetido, editar y borrar con otra admin, previstos, Realtime) y "Precio
  por familia" en la de la niñera. En la base: `supabase/pruebas/precios_ninera_familia.sql`, y los fijos con
  precio de niñera en `fijos_automaticos.sql` y `paridad_plata.sql`.
- `tests/ninera-cuenta.spec.js`: puerta de niñeras (`ninera/`): el simulador, invitación (bienvenida,
  errores de la función, link para cambiar la contraseña), login con el celular escrito de cualquier
  forma, instalar, avisos obligatorios (sale cada vez que entra con los avisos apagados, permiso bloqueado
  con los pasos y "Ya los activé", "Seguir sin avisos"), inicio vacío, sesiones separadas de las dos
  puertas, cuenta inactiva, que no se vean montos, 390 y 1280 px.
- `tests/madre-cuenta.spec.js` (27/12/2026; los de la app de madres empiezan con `madre-`, así corren también en Safari): app de madres (`familia/`, con `abrirAppFamilia`): el link (crear, cambiar, cada error, falla y
  reintento, doble toque, sin conexión), entrar con el celular, cuenta de baja, cerrar sesión y cuatro medidas.
- `tests/fijos-pedidos.spec.js` (27/12/2026): "Piden un fijo" en la Agenda: ver, armar con lo que pidió la madre, marcar resuelto y sus fallas.
- `tests/madre-mensajes.spec.js` y `tests/mensajes-familias.spec.js` (28/12/2026): la conversación entre la familia y el equipo, del lado de la
  madre y del panel: leer, contestar, reintentar sin duplicar, fallas, base sin la tabla y cuatro tamaños.
- `tests/madre-avisos.spec.js` (28/12/2026): activar los avisos en el celular de la madre (permiso, suscripción, iPhone, cerrar sesión) y abrir la conversación desde uno.
- `tests/invitar-familias.spec.js` (28/12/2026): la app en la ficha de la familia: sumar un adulto, mandarle el link, corregirlo, cortarle el acceso y quitarlo.
- `tests/madre-pedir.spec.js` (27/12/2026): el inicio de la madre, pedir (una vez, todas las semanas, traslado, repetir, cambiar, borrador), enviar
  con mala conexión y cancelar, en cuatro tamaños. Las RPC, en `tests/support/rpc-familia.js`; sus datos, con `abrirAppFamilia(page, { familia })`.
- `tests/ninera-temporada.spec.js` (31/10/2026): tarjeta del inicio (sin cargar, al día, fuera de
  setiembre a marzo) y pantalla `#temporada` (precarga, atajo, "Otro" con y sin texto, resto del año, guardar con
  el cuerpo exacto de la RPC, falla, sin conexión, doble toque, `#temporada` desde un push, sin montos, 390 y
  1280 px). `abrirAppNinera(..., { baseSinMigrar: 'etapa9' })` simula la base sin la migración de la etapa 9
  (solo faltan sus dos RPC; lo de las etapas 2 y 3 anda).
- `tests/ninera-guia.spec.js` (02/11/2026, etapa 4): la guía en la app de niñeras: tarjeta del inicio (nueva, con plazo, "Seguir",
  "Ya leíste todo", gracia y vencida, al día), el índice por grupo, "Ya lo leí" (cuerpo exacto, la siguiente, falla, doble toque),
  las 49 lecciones pintadas sin nada que se ejecute, las categorías de Protocolos y los dibujos, el repaso en tarjetas (y que la guía no opine sobre las familias), la firma con el dedo (faltas, subida y RPC exactas,
  falla al subir o al firmar, doble toque, "Borrar"), `#guia` desde un push, base sin migrar 'etapa4', RCP en el Perfil y 390 px.
  `tests/guia-panel.spec.js`: "Elegir niñeras" (marca sin casilla, `ninera_sin_guia` al mandar, aviso en "Asignar"), "Asignar" de
  "Pedidos en curso", la marca "Sin guía" de la lista y las filas "Guía" y "RCP presencial" de la ficha (links firmados, escape,
  base sin migrar, 390 px). El simulador (`tests/support/rpc-guia.js`) tiene la misma regla que `guia_estado`; sin `guia_firmas` en
  los datos, toda niñera con app tiene la guía firmada (así los tests de antes no cambian): un test de la guía pasa `guia_firmas: []`.
  `abrirApp` / `abrirAppNinera(..., { baseSinMigrar: 'etapa4' })`: sin la migración de la guía (la 6 sin migrar también la saca).
  En la base: `supabase/pruebas/fase1_guia.sql` y el DESHACER con datos en `supabase/pruebas/deshacer/20261105_guia*.sql`.
  `tests/estatico.spec.js` controla `ninera/guia/contenido.json` (11 módulos, 49 lecciones, `b2` en Bebés, los dibujos, nada que se ejecute) y
  que las lecciones obligatorias de la base sean las del JSON.
- `tests/ninera-dia.spec.js` (02/11/2026, etapa 7; el botón que se desliza, 27/12/2026): la tarjeta del día en el inicio de la niñera (desde 3 horas antes, "Estoy saliendo",
  "Voy a llegar tarde" con la demora, los problemas al llegar, "Ya llegué", fijos con solo "Ya llegué", el de ayer sin cerrar, fallas, doble
  toque) y el cierre (`#sitting/<id>/cierre`: la hora precargada y la diferencia, "Se extiende" y `#sitting/<id>/fin`, "Se extendió el sitting", gasto con monto, "¿En qué?" y
  foto, cuerpos exactos, medianoche, errores de la base, link del aviso, base sin migrar 'etapa7', escape, sin montos, 390 px).
  `tests/cierre-ninera.spec.js`: el cierre de la niñera en "Cierre de los fijos" ("Sí, terminó [su hora]" con la tarifa, gasto con "¿Quién
  lo paga?", "Ver comprobante", dos admins, cobrado mientras tanto, gasto que falla, precio a mano, "Otra hora", fijo, escape, sin migrar,
  390 px), "Sitting en curso" en Hoy (tarde, no marcó que llegó, fijo, ya entró, `?ir=hoy&sitting=`), "Lo que dijeron las niñeras",
  `preferirOtros` y las preferencias. El simulador: `tests/support/rpc-dia.js` (la misma regla que la base) y
  `abrirApp` / `abrirAppNinera(..., { baseSinMigrar: 'etapa7' })` (sin las RPC ni las dos tablas; la 4 sin migrar también la saca).
- `tests/ninera-dia-traslado.spec.js` (03/11/2026, etapa 11b): la tarjeta del traslado en la app de niñeras (desde 3 horas antes, las zonas,
  "Estoy saliendo", "Voy a llegar tarde", "No están los chicos", "Ya los busqué", "Ya los dejé" que abre el cierre, el fijo, el de ayer) y el
  cierre sin hora (gasto con la foto, comentarios, cuerpos exactos, fallas, doble toque, link del aviso, base sin migrar 'etapa11b', escape,
  sin montos, 390 px) y "Cómo llegar" en la tarjeta (al origen y después al destino, sin dirección, "Próximos sittings" que falla, escape,
  390 px). `tests/cierre-traslado-panel.spec.js`: el cierre del traslado en "Cierre de los fijos" ("Revisado" sin tocar hora ni
  precio, "¿Quién lo paga?", dos admins, cobrado mientras tanto, doble toque, escape, 390 px) y "En curso" en Hoy (tarde, no están los
  chicos, no marcó que salió, fijo, sitting y traslado a la vez). `abrirApp` / `abrirAppNinera(..., { baseSinMigrar: 'etapa11b' })`: sin
  20261110_dia_traslados (la 11 sin migrar también la saca).
- `tests/traslados-panel.spec.js` (03/11/2026, etapa 11): "+ Nueva solicitud" de traslado (el último viaje de la familia, la casa
  como origen, "Invertir" con las zonas, los km y el precio por km, otra familia, base sin migrar 'etapa11', 390 px) y "Elegir niñeras"
  (solo con el carsitting, precio por viaje, `precio_viaje` en el envío, el recorrido de un pedido viejo guardado antes de mandar, errores de
  la base, sin migrar, "Asignar" con la ruta en el registro, escape). `tests/ninera-traslado.spec.js`: la tarjeta del traslado (sin
  direcciones ni cobro), "¡Quedaste seleccionada!" con "Cómo llegar" al origen y al destino, el fijo previsto, la tarjeta del cambio,
  sin migrar, escape y 390 px. `tests/simulador-traslados.spec.js`: el simulador contra la regla de la SQL. `abrirApp` /
  `abrirAppNinera(..., { baseSinMigrar: 'etapa11' })`: sin 20261109_traslados_app (la 10 sin migrar también la saca).
  `tests/pedido-pegar.spec.js` cambió con la etapa: un traslado pide la ruta, las zonas y los chicos para mandarlo.
- `tests/ninera-para-sitting.spec.js` (03/11/2026, etapa 12): "Para este sitting" (botón debajo de "Ficha de la familia" en la tarjeta del
  día, solo hoy y solo sittings, y en el detalle de "Próximos sittings"; 911 y 1722 con `tel:`; las lecciones por edad, los juegos por
  rango y autismo / TDAH / discapacidad; lección y juego que vuelven ahí, "Ya lo leí"; los cortes de edad y las reglas puras; sin edades;
  base sin migrar 'etapa12'; el link `#sitting/<id>/guia`; ajeno; fallas con los teléfonos a la vista; escape; nada guardado; 390 px).
  `tests/ninera-juegos.spec.js`: los 7 juegos del kit en las lecciones de actividades (pestañas, cada juego, que nada se guarde, 390 px).
  `abrirAppNinera(..., { baseSinMigrar: 'etapa12' })`: `ninera_mis_sittings` sin las tres columnas; el simulador las arma con
  `columnasParaSitting` (rpc-ninera.js, la regla de la SQL). En la base: `supabase/pruebas/fase1_guia_sitting.sql` (como niñera: dos
  chicos nacidos el 1 y el último día del mismo mes dan lo mismo en 61 días seguidos, solo las tres necesidades, textos tramposos).
- `tests/ninera-carsitting.spec.js` (02/11/2026, etapa 10): el carsitting en la app de niñeras (la tarjeta del inicio sin completar,
  para corregir con el comentario, en revisión y aprobada; `#carsitting` con los campos y las 7 fotos, lo que falta sin subir nada,
  las rutas de las fotos, el cuerpo exacto, corregir una sola foto, la fila Carsitting del Perfil, fallas al subir o
  de la base, reintento sin volver a subir, doble toque, base sin migrar 'etapa10', 390 px). `tests/carsitting-panel.spec.js`: el
  panel ("Carsitting para revisar" en Hoy con los datos, las fotos con link firmado, "Aprobar" y "Pedir de nuevo" con la condición de
  `revision`, dos admins, la actualización con lo de antes; el panel "Car sitting" de Niñeras; la ficha con "Carsitting pendiente" /
  "aprobado"; el aviso al asignar un traslado; RR.HH. sin el aviso de mails; base sin migrar). El simulador:
  `tests/support/rpc-carsitting.js` (las 2 RPC, la ruta de las fotos, el trigger de la revisión; los avisos de tiempo no se simulan) y
  `abrirApp` / `abrirAppNinera(..., { baseSinMigrar: 'etapa10' })` (la 8 sin migrar también la saca).
- `tests/ninera-ficha.spec.js` (02/11/2026, etapa 8): la ficha de la familia en la app de niñeras ("Ficha de la familia" debajo de los
  botones de la tarjeta del día, `#sitting/<id>/ficha`, precargada con la última de la familia sin decir de quién ni sus casillas, el
  cuerpo exacto, la propia con sus casillas, errores, doble toque, la ficha en el detalle del sitting y hasta cuándo, escape, base sin
  migrar 'etapa8', 390 px; desde el 28/12/2026, se abre sola al marcar "Ya llegué" si no hay, los chicos uno por uno, y los datos que se
  van al cerrar) y los cambios de horario (la tarjeta, "Ok" / "A esa hora no puedo" con el aviso al equipo, un fijo,
  `#cambio/<id>`, fallas). `tests/cambios-cancelaciones.spec.js`: el panel ("Cambiar de niñera" en el modal del registro de un
  pedido con el orden de las escrituras y los avisos, la fila de la app que ya tenía, dos admins, fallas que vuelven atrás, doble
  reserva; "Cancelar el pedido" ya asignado con el registro en $0; lo que respondió al cambio de horario; el link del aviso que abre
  el registro; "Fichas de la familia" con "Copiar para la próxima niñera"; base sin migrar). El simulador: `tests/support/rpc-ficha.js`
  (las 4 RPC, los avisos por día del trigger de `sittings_traslados` y el registro cancelado al cancelar un pedido asignado; el
  resumen de los fijos no se simula) y `abrirApp` / `abrirAppNinera(..., { baseSinMigrar: 'etapa8' })` (la 7 sin migrar también la saca).
  `tests/solicitud-un-paso.spec.js` cambió con la etapa: "+ Nueva solicitud" con niñera nace `sin_asignar` y la toma "Asignar".
- `tests/temporada-app-panel.spec.js` (31/10/2026): el panel con la temporada de la app: niñera con app sin paso
  previo ni "Pedirle por WhatsApp", aviso anual, fuente, filtro con Fuera del país / Otro / La Paloma, temporada
  de otra temporada como "sin temporada cargada", ficha, correcciones que conservan o borran lugares, escape de
  "Otro", base sin migrar y 390 px.
- `tests/invitar-app.spec.js`: ficha de la niñera: "Invitar a la app" (link y mensaje, link vigente,
  errores, doble toque), estado de la app, link para cambiar la contraseña, aviso de celular cambiado
  y login del panel con una cuenta de niñera o sin acceso.
- `tests/ninera-perfil.spec.js`: "Completa esto una sola vez" y cada parte del Perfil de la app de niñeras (servicios,
  zonas, cobro y foto, cada una guarda solo lo suyo y manda lo demás como estaba; zonas del panel que no son un grupo;
  cobro con banco, moneda y número o texto viejo; foto opcional solo JPG / PNG / WEBP, fallas al subir o guardar sin perder lo escrito, doble toque, base sin migrar,
  sin montos, 390 px).
- `tests/ninera-esqueleto.spec.js` (23/11/2026, rediseño PR 1): la barra de abajo (en qué pantallas va y en cuáles no, la
  pestaña marcada, sin la migración del chat o de la guía, el chat que la esconde al escribir, el modal y el toast con la
  barra), la cabecera del inicio con la campanita, los números en vivo (Realtime, al volver a la app, al leer, cerrar
  sesión) y el Perfil (tarjeta, grupos, filas, nombre largo a 375 px, falla al leer, base sin migrar); el borde del
  iPhone con `abrirAppNinera(page, { notch: true })` (pisa `--sa-top` 47 px y `--sa-bottom` 34 px). El grupo Cuenta
  (avisos sin interruptor, cambiar la contraseña con `PUT /auth/v1/user`, que el simulador anota y deja fallar) está en
  `tests/ninera-cuenta.spec.js`.
- `tests/ninera-sittings.spec.js`: la semana de un vistazo, "Próximos sittings" en el inicio de la niñera (sin montos, dirección solo
  confirmado, "Cómo llegar", `.ics`, sitting que cruza la medianoche, familia sin hijos cargados, base sin migrar).
- `tests/historial-cargar-mas.spec.js` (27/12/2026): "Cargar registros más antiguos" en Sittings no repite ni saltea los del mismo
  día, y avisa si la tanda falla.
- `tests/avisos-doble-reserva.spec.js` (27/12/2026): cuándo avisa y cuándo no la doble reserva y la familia ya cubierta (cancelados,
  pausas, reemplazantes, madrugada, la base que no contesta).
- `tests/panel-lo-escrito.spec.js` (27/12/2026): que el panel no pierda ni pise lo escrito (mensaje de perfiles, dirección de otra admin,
  copia a mano, chat de la ficha, filtros de Sittings, entrevista de cero que falla a la mitad).
- `tests/ninera-interfaz.spec.js` (28/12/2026): el orden del inicio y los tres sittings a la vista (Paulina), lo que se repite en las pantallas de la app de niñeras: la flecha fija, "Ver" en las contraseñas,
  un solo aviso sin internet, lo que falta marcado, el contador de temporada y nada al costado ni botones chicos a 375 px.
- `tests/ninera-al-dia.spec.js` (28/12/2026): la app abierta desde ayer, el sitting que pasa la medianoche o que cancelan mientras mira, el doble
  toque en "Puedo", internet colgada, cookies bloqueadas, y lo escrito en temporada, primer ingreso, cobro y mensajes.
- `tests/ninera-borradores.spec.js` (27/12/2026): lo escrito sin enviar en el cierre, la ficha de la familia y carsitting (salir, recargar,
  enviar, fallar, otra cuenta, 3 días, los chicos de la ficha, cerrar el sitting borra el de la ficha).
- `tests/fallas-chicas.spec.js` (27/12/2026): celular aceptado con app, "Ya fue N veces" con más de 1.000 registros, el puntito de la
  Agenda, el mes del margen, la candidata suelta.
- `tests/sitting-ninera-inactiva.spec.js` (27/12/2026): editar un registro de una niñera de baja conserva su `ninera_id`.
- `tests/borrador-fichas.spec.js` (27/12/2026): el borrador de las fichas de niñera y familia trae también cuentas, hijos, temporada,
  foto y categorías extra; lo que se cambia con un botón también pregunta al cerrar.
- `tests/ninera-sin-pisar.spec.js` (27/12/2026): la niñera cambia su perfil o su temporada mientras una admin tiene la ficha o el
  panel de temporadas abierto: se guarda solo lo que tocó la admin y, si las dos tocaron lo mismo, pregunta antes de pisar. También al recuperar un borrador viejo.
- `tests/foto-propuesta.spec.js`: ficha de la niñera en el panel: "Perfil completado en la app", foto
  propuesta con "Usar como foto del CV" / "Descartar" (condicionados a `foto_propuesta_en`, fallas, 390 px).
- `tests/simulador-pedidos.spec.js` (02/11/2026): el simulador del pedido por la app (`enviar_pedido_app`, `sugeridas_datos`, las RPC
  de la niñera, el aviso del trigger, `estado.funciones['pedido-whatsapp']` con un ticket ficticio). `datosPedidos()` (datos.js)
  suma "Niñera (práctica)", "Familia (práctica)" y 3 solicitudes, aparte de `datosBase`. `abrirApp` / `abrirAppNinera(...,
  { baseSinMigrar: 'etapa5' })` simula la base sin la migración de la etapa 5 (RPC 404, tablas 404, columnas nuevas 42703 / PGRST204).
  `app_config 'pedidos_app'` viene con `solo_practica` en true: un test lo apaga con
  `estado.db.app_config.find(c => c.id === 'pedidos_app').valor.solo_practica = false`.
- `tests/pedidos-sugeridas.spec.js`: `ordenarSugeridas` y `mapasSugeridas` (un test por regla de `reglas-del-negocio.md` 5: bloques,
  bajas, solo conocidas, enviadas, práctica, temporada, ids sin `ninera_id` por nombre).
- `tests/pedido-elegir.spec.js`: "Elegir niñeras" (reemplaza "Asignar niñera"): marcas, "Marcar las 10 primeras", precios y casilla
  de guardar, dudas, chicos, práctica y `solo_practica`, "Enviar a N" (cuerpo exacto, `cerrado`, doble toque, errores de la base),
  "Asignar" a una que dijo "Puedo", base sin migrar, escape, 390 y 1280 px.
- `tests/pedido-pegar.spec.js`: "Pegar WhatsApp" de la Agenda: texto → ticket → solicitud (familia, chicos, dirección, dudas,
  cambio / cancelación, otra admin que ya lo tomó, pedido repetido con dos admins y "Crear igual" (sus tests usan `datosPedidos()`;
  los demás, `datosPegar()`, sin el pedido igual en la Agenda), falla al crear, errores de la función, base sin migrar, escape, 390 y 1280 px).
- `tests/ninera-pedido.spec.js`: app de niñeras: "Pedidos por responder" y "Esperando confirmación", "Puedo", "No puedo" (motivo y
  días), `#pedido/<id>` desde un push, pedido cerrado, doble toque, base sin migrar, sin montos ni familia, 390 y 1280 px.
- `tests/pedido-respuestas.spec.js`: el modal de la solicitud con Puede / No puede / Sin responder, su Realtime, `?ir=agenda&solicitud=`,
  preferencia "Pedidos de la app" y la casilla "No acepta niñeras nuevas" de la familia.
- `tests/pedido-asignar.spec.js` (01/11/2026, etapa 6): "Asignar" (`abrirAsignarPedido`) y "Guardar asignación" de "Elegir niñeras"
  con la misma `asignarNineraAlPedido`: pago de lo ofrecido × horas, dirección obligatoria (se guarda antes; si falla, no se asigna),
  cuerpos exactos (toma con la condición del estado, fila de la app sin `precio_hora`, fila del panel con `precio_hora`, registro con
  `solicitud_id`), doble reserva en la base sin la Agenda cargada, dos admins, falla la fila (vuelve atrás, sin avisos) o el registro
  (queda asignada), `solo_practica` con una niñera real, "Quién recibe qué", la confirmación para la madre (Copiar, Abrir WhatsApp,
  sin teléfono, dato faltante), "Guardar como plantilla" (modelo con corchetes, upsert, se usa la próxima vez, falla), escape, base
  sin migrar 'etapa6', 390 y 1280 px.
- `tests/mensaje-madre.spec.js` (05/11/2026): la confirmación para la madre con la hora de fin, las horas y el total (del registro
  del pedido, con el redondeo de los términos; sin hora de fin, sin precio, traslado), "Mensaje para la madre" desde el registro en la
  Agenda y desde la solicitud confirmada sin registro, plantilla vieja, plantilla con un dato que el pedido no tiene, "Guardar como
  plantilla" con los corchetes nuevos, lecturas que fallan, escape, 390 px y las horas del historial ("3 h 20").
- `tests/pedidos-en-curso.spec.js` (01/11/2026): "Pedidos en curso" en Hoy y en el modal de la solicitud (textos sin "·", solo
  `pendiente_confirmar` de hoy en adelante con filas de la app, atajo de la pedida, "Asignar" por fila, "Preguntar a más niñeras",
  "Todavía buscando", "No conseguimos", "Cancelar el pedido" con la condición del estado y dos admins), "Perfiles para la madre" (regla
  del CV, "Revisé su perfil", aviso de adjuntar, "Ver ficha"), una sola lectura de historial, Realtime, lecturas que fallan, base
  sin migrar 'etapa5' / 'etapa6', escape, 390 y 1280 px. Un pedido en curso no se repite en "Sin resolver · hoy y mañana"
  (`esPedidoEnCurso`, pedidos.js; Diego, 01/11/2026).
- `tests/ninera-seleccionada.spec.js` (01/11/2026): app de niñeras: tarjeta "¡Quedaste seleccionada!" y "Ver los datos"
  (`ninera_marcar_pedido_visto`, cuerpo exacto), el mismo detalle desde "Próximos sittings" (título "Sitting"), "Ya se cubrió" /
  "Se canceló" una sola vez (en memoria hasta cerrar sesión), `#pedido/<sn>` de un pedido ya elegido, "Indicaciones" y precio por
  hora, "Cómo llegar" con Google Maps / Waze / Mapas, sin montos ni notas internas, marca que falla, base sin migrar, 390 y 1280 px.
- `tests/simulador-pedidos.spec.js` (casos de la etapa 6): los triggers del simulador (`solicitud_ninieras_al_confirmar`,
  `solicitudes_al_cancelar`, `pedido_puede_avisar`), `datosEleccion()` (= `datosPedidos()` más "Lola (práctica)" y "Mía (práctica)" y dos
  solicitudes en `pendiente_confirmar`) y `abrirApp` / `abrirAppNinera(..., { baseSinMigrar: 'etapa6' })`: sin los triggers, columnas
  nuevas 42703 / PGRST204 y `ninera_marcar_pedido_visto` 404.
- `tests/cv-automatico.spec.js` (01/11/2026): el CV de la niñera: precarga, edad calculada, líneas vacías sin hueco, tamaño de la letra
  (7, 6 que llenan, 3), varias páginas, respuestas sin contenido, "Ver su ficha", sin foto y foto que no carga, subida (PNG de 1080×1920) y guardado exactos, lo que nunca aparece,
  Compartir / Descargar, regenerar borra el anterior, fallas, doble toque, CV viejo, base sin migrar, escape, "Perfiles para la madre",
  "Acomodar la foto" (arrastrar, agrandar, centrar, encuadre de otra foto, sin conexión), 390 y 1280 px. El simulador: `abrirApp(..., { baseSinMigrar: 'cv' })` (sin `cv_datos` ni `cv_generado_con`), storage responde con
  CORS y `estado.imagenStorage` cambia la imagen que baja, y cada subida anota `bytes`. En la base: `supabase/pruebas/cv_automatico.sql`
  y el DESHACER con datos en `supabase/pruebas/deshacer/20261104_cv_automatico*.sql`.
- `tests/pdf-detalle.spec.js` (03/11/2026): el Detalle del PDF de la familia sin las notas del sistema (cada una sola y con
  texto después), notas de las chicas, motivos de cancelado y variantes intactos, el Detalle editable en la vista previa
  (lo que va a autoTable, sin tocar el registro, se conserva al volver a "Ver vista previa"), escape y 390 px.
- `tests/varios-dias.spec.js` (28/12/2026): "+ Nueva solicitud" con varios días y un horario; choques, fallas a la mitad y doble toque.
- `tests/panel-celular-fichas.spec.js` (28/12/2026): en el celular y la tablet, Sittings en fichas (`.asigtable.fichas`, index.html), botones chicos de
  40 px y Hoy con los números en un renglón y el gráfico al final.
- `tests/panel-lecturas.spec.js` (28/12/2026): el panel cuando falla una lectura (Agenda, Familias, Hoy, fichas: nunca vacío ni 0), y
  cambios de un día (variantes al cambiar la hora, "Fue otra" ya pagado, pago vacío al asignar, fijo con una inactiva, avisos sobre ventanas).
- `tests/errores-claros.spec.js` (27/12/2026): cada error posible (base, ingreso, archivos, navegador) sale en palabras simples, y una falla
  del código que se atajó queda anotada. Que nadie muestre `error.message` lo controla `estatico.spec.js`.
- `tests/registro-errores.spec.js` (27/12/2026): qué se anota y qué no (rechazo de la base, JavaScript, sin conexión, P0001, sesión
  vencida), tope por carga, base sin migrar y la campanita sin esos avisos. El simulador los deja en `estado.erroresRegistrados`, no en
  `escrituras`. En la base: `supabase/pruebas/registro_errores.sql`.
- `tests/regresiones.spec.js`: bugs conocidos. Los que tienen `test.fail()` todavía no están
  arreglados; cuando el arreglo se mergea, el test empieza a pasar y hay que sacarle la marca.
- `tests/simulador-chat.spec.js`, `tests/ninera-chat.spec.js`, `tests/chat-admin.spec.js` (30/10/2026): el
  simulador del chat y los avisos (`emitirRealtime` aplica la RLS y el filtro del canal), "Mensajes" y
  "Avisos" de la app de niñeras (`#chat`, `#mis-avisos`, push con la app abierta, base sin migrar, 390 px) y
  el chat en la ficha, "Mensajes de niñeras" en Hoy y la campanita (`?ir=`, Realtime con texto escrito).
  `abrirAppNinera(..., { baseSinMigrar: 'etapa3' })` simula la base sin la migración de la etapa 3 (sin
  `chat_mensajes` ni `avisos`; lo demás anda). `estado.emitirRealtime` ahora respeta la RLS (una niñera
  solo recibe lo suyo) y el filtro del canal que abrió la pantalla.
- Buscadores en los tests (05/11/2026): `attachAutocomplete` marca el campo con `data-autocompletar="listo"` cuando ya escucha. El
  registro de Sittings los conecta en un `setTimeout`: un test espera esa marca antes de escribir (lo escrito antes no elige la
  familia; era el intermitente de `precio-ninera-familia.spec.js`).
- Constantes de texto arriba de todo (03/11/2026): `declaracionesTopLevel` (tests/support/fuentes.js) corta en las comas, también las de
  adentro de un texto; dos `const X = '..., escríbenos ...'` en archivos distintos dan una global duplicada falsa ("escr"). Un mensaje con
  coma que ya existe en otro archivo va adentro de la función.
