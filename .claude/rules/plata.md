---
paths:
  - "js/finanzas.js"
  - "js/sittings.js"
  - "js/pedidos.js"
  - "js/agenda.js"
  - "js/core.js"
  - "js/familias.js"
  - "js/intermediaciones.js"
  - "js/app-shell.js"
  - "supabase/**"
---
# Plata: precios, cobros, pagos y fijos

- "Termina al día siguiente" (21/10/2026): con la casilla, el fin va antes que el inicio (o igual:
  24 h). Si no, `cruceMedianocheMalMarcado()` (core.js) avisa y no deja guardar, y `horasSitting()`
  devuelve null; antes se sumaban 24 h y se cobraban 26 horas.
- Fijos que pasan la medianoche (26/12/2026): el fijo no guarda la casilla; un fin igual o antes del inicio es del día siguiente
  (`fijoCruzaMedianoche`, core.js; en la base, `generar_previstos_fijos`). La doble reserva (`rangosSolapan`) usa la misma regla y mira
  también el día anterior y el siguiente.
- Precio a mano con motivo (21/10/2026): si el precio de un sitting no es el de la tarifa, el
  registro pide por qué (`precio_motivo`: descuento, extra, sin_servicio, otro); "Editar
  movimiento" lo pide si se cambia el monto. Sin la columna se guarda igual y se avisa
  (`esFaltaColumnaMotivo`). "Revisar meses" no marca como sospechoso lo que tiene motivo.
- Precio de un sitting (21/10/2026): lo tipeado a mano no se pisa al cambiar la hora o la familia;
  se muestra el calculado con "Usar estos montos" (`precioSegunHorario`, sittings.js). Al editar,
  un precio igual a horas × tarifa se sigue recalculando. Un pedido sin hora de fin no tiene total
  (`cobro_familia` vacío) y su registro va en $0 hasta que se carga la hora de fin. Al cambiar el
  horario o la familia con un precio a mano, primero se elige (25/10/2026): "Usar el nuevo monto ($X)"
  (aplica cobro y pago y saca la marca) o "Mantener el precio a mano" (recién ahí pide el motivo);
  sin elegir no se guarda (`pintarSugerenciaPrecioSit`, sittings.js).
- Fijos que empezaron antes de la app (10/10/2026): la fecha real va en `inicio_real` (solo se
  muestra, "empezó el"); `vigente_desde` es desde cuándo se registra en la app. Nunca llevar
  `vigente_desde` hacia atrás a meses que están en los Docs.
- Fijos automáticos (06/10/2026): la base carga sola los próximos 14 días de cada fijo como
  sittings `estado='previsto'` (`generar_previstos_fijos`, pg_cron 03:00) y el día que llegan
  pasan a `confirmado`. Rige solo con `app_config` 'fijos_automaticos' activo (lo prende
  `..._ACTIVAR.sql`); apagado, todo funciona como antes. Previstos solo en la Agenda: toda
  consulta de sittings que muestra "lo que pasó" va con `sinPrevistos()` (core.js). Un
  cambio de un solo día corrige la fila prevista (y la marca `generado_automatico=false`);
  un cambio del fijo (niñera, horario, vigencia, pausa, tarifa) llama a
  `sincronizarPrevistosFijos()`. Los cambios de horario también van "desde [fecha]".
  Si el cambio (niñera, horario, precio o tarifa) rige desde hoy, el sitting de hoy ya
  confirmado sigue al fijo, y pausarlo o terminarlo desde hoy lo cancela en $0
  (`alinearRegistroDeHoy`, agenda.js); solo si es automático y nadie lo tocó (sin editar,
  cobrar ni pagar): si no, se avisa.
- Extractos (05/10/2026): leer y conciliar están separados. Cada banco o billetera es un lector
  en `LECTORES_EXTRACTO` (finanzas.js) que devuelve movimientos `{fecha, concepto, cuenta,
  credito, debito}`; hoy está Itaú. Para Mercado Pago se agrega un lector, sin tocar el matching.
- Saldo a favor (07/10/2026): `ajustes_saldo` (positivo suma, negativo descuenta) se aplica
  al grupo más viejo de esa persona en Por pagar / Por cobrar (`aplicarAjustesAGrupos`,
  finanzas.js) y al marcar pagado/cobrado queda anotado en `aplicado`. No toca facturado ni
  resultado del mes.
- Gastos extra (08/10/2026): `gastos_extra`, ticket obligatorio en el bucket PRIVADO
  `comprobantes` (se abre con `createSignedUrl`, nunca URL pública). Si lo pagó la niñera va
  aparte en Por cobrar / Por pagar (`cobrado` / `reintegrado`); si lo pagó la familia genera
  un ajuste de saldo a favor. Nunca suma al facturado ni al margen. Con `absorbe_pb`
  (14/10/2026) lo absorbe Parents Break: no se cobra a la familia ni va a su PDF, se reintegra
  a la niñera y resta del resultado del mes. Los gastos van SIEMPRE aparte del precio: la app
  muestra "Traslado $X + gastos $Y = $Z" (`textoTotalConGastos`, core.js) y el PDF un único
  "Total a pagar" con la cuenta para transferir (app_config 'cuenta_cobro').
- Fijos (26/12/2026): necesitan la familia cargada (`asignaciones.familia_id` es obligatorio). Desde la Agenda se crea ahí
  mismo (`abrirFamiliaNuevaFijo`); si las familias no se pudieron leer, no se ofrece crear (sería una repetida).
- Lecturas de Finanzas (26/12/2026): toda lectura que entra en un total o en el período de una tarjeta devuelve su `error` y la
  pantalla muestra Reintentar. Nunca `|| []` ni `0` en silencio.
- Fijos (13/10/2026): no se crean sin hora de inicio (no se generan solos) ni, si son de
  traslado, sin `cobro_traslado` y `pago_traslado` (`problemaFijoNuevo`, core.js); al crear uno
  se avisa si ya hay uno vigente igual (`avisarSiFijoDuplicado`).
- Revisar meses (15/10/2026): Finanzas tiene la vista "Revisar meses" para corregir cualquier mes
  (incluido `fuente='historico'`) con los modales de siempre. Las sospechas salen de
  `sospechasDelMes()` (finanzas.js); en el histórico solo cuentan pago >= cobro (con los dos montos)
  y la misma línea repetida. "Revisado" es `sittings_traslados.revisado_at`. Los cambios de gastos
  generales, gastos extra y saldos quedan en `finanzas_historial` (trigger), como los de sittings
  en `sittings_historial`.
- Colocaciones de Enrique (19/10/2026): `intermediaciones_enrique.ninera_id` puede venir vacío
  (persona externa, empleada de Enrique): se guarda solo `ninera_nombre`, no se crea niñera ni
  entra a `intermediaciones_enrique_pool`. Lo que lea esa tabla no puede suponer `ninera_id`.
- Intermediaciones (23/10/2026): una sola pantalla, sin pestañas. La lista de colocaciones y eventos con
  chips Todas / Colocaciones / Eventos; "+ Nueva" pregunta qué y abre el formulario en un modal
  (`abrirFormInterEnrique` / `abrirFormInterEvento`); "Niñeras de Enrique" plegable debajo.
- Intermediaciones en Finanzas (20/10/2026): suman al facturado y al resultado del mes (colocación:
  `monto`; evento: `cobro_total`, y los pagos de sus niñeras van a pagos a niñeras), con la línea
  aparte "Intermediaciones" (`resumenIntermediaciones`, finanzas.js). Se cobran y pagan desde Por
  cobrar / Por pagar con sus columnas `cobrado` / `pagado` (`intermediacionesPendientes`), sin saldo
  a favor ni conciliación; el pago pasa por `confirmarPagoSittings(..., otros)`. No van al margen.
- Términos y condiciones (20/10/2026; regla nueva de Paulina y Delfina, 04/11/2026): `familias.terminos_aceptados_el`
  (lo marca la admin en la ficha o en el alta; desde el 01/12/2026 el alta viene tildada, `terminosTildadosAlAlta`).
  Desde ese día, y nunca antes del 01/12/2026 (`INICIO_REDONDEO_COBRO`; en la base `inicio_redondeo_cobro()`), el
  TOTAL de horas de cada sitting se COBRA así: de cada media hora, hasta 15 minutos exactos y desde el 16 la media
  hora entera (3 h 15 → 3 h 15, 3 h 16 → 3 h 30, 3 h 46 → 4 h). El inicio no se mueve y el pago a la niñera va
  siempre con la hora real. Todo cobro por hora pasa por `horasSitting()` (core.js); en la base,
  por `horas_cobro_sitting()` y `minutos_cobro()` (generar_previstos_fijos y `precio_sitting()`): si cambia la regla,
  cambian todas (las prueba `supabase/pruebas/paridad_plata.sql`). Las
  familias que se usan para cobrar se leen con `leerFamiliasConTerminos()` (anda sin la columna).
- Por cobrar / Por pagar en tarjetas (23/10/2026): una sola tarjeta por familia o niñera con todos sus
  pendientes (`armarTarjetasPendientes`, finanzas.js; lo que trae solo el nombre va a la de esa
  persona), aunque cobre "diario". El saldo a favor se aplica sobre la tarjeta entera y el total se
  redondea una vez. Cerrada: el total y "Marcar todo cobrado / pagado". Abierta: el detalle en un
  recuadro, agrupado por fecha, con nada tildado; abajo "Marcar cobrado lo tildado ($X)" (gris hasta que
  haya algo tildado) y "Marcar todo cobrado ($Y)". El saldo a favor se tilda solo con el primer sitting y
  "¿Cuánto pagó?" prueba primero con el saldo y después sin él.
  La semana en curso de las fijas y las intermediaciones siguen aparte. `calcularPendientesAgrupados`
  sigue por período (la usa la conciliación).
- Cobro parcial (23/10/2026): en Por cobrar / Por pagar, tocar la tarjeta abre el detalle (un renglón
  por registro, gasto extra y saldo, con casilla) y el botón marca solo lo tildado.
  El gasto va con su sitting; el saldo a favor se aplica a lo que se marca (`totalParcial`, finanzas.js)
  y lo que sobra queda para lo pendiente. "¿Cuánto pagó?" (solo Por cobrar) tilda la combinación exacta
  que usa los más viejos (`combinacionExacta`) o avisa y no deja nada tildado. El detalle se lee al
  abrirlo. Después de marcar, `toast(msg, tipo, {deshacer})` (comun.js) muestra "Deshacer" 8 s:
  desmarca solo lo que marcó ese toque y devuelve el saldo usado (`deshacerMarca`).
- Variantes de precio (23/10/2026): los casos especiales de una familia ya no van en las notas. Al
  registrar (y en el Cierre de los fijos) hay botones con las variantes de esa familia y un ajuste
  libre con motivo (`precio_motivo`), que con "Guardar como botón" pasa a ser variante. Se ven,
  editan y borran en la ficha (`variantes_precio`); pueden ser solo de un fijo y programarse desde una
  fecha y en ciertos días (las aplica `generar_previstos_fijos`; siguen al fijo cuando cambia desde
  una fecha). Efectos: sumar, total fijo o porcentaje; de cada lado primero el total, después los
  porcentajes y al final las sumas, sin centavos (`aplicarVariantes`, core.js; en la base,
  `precio_con_variantes`). Los campos de cobro y pago del registro son la base; se guarda con las
  variantes y en `precio_variantes` la base y cuáles se aplicaron, copiadas tal cual. Si un día
  con variantes cambia de horario, se vuelven a aplicar sobre el precio nuevo (`precioDiaConVariantes`, core.js, 28/12/2026).
- Precio por niñera (31/10/2026, respuestas de Diego): `precios_ninera_familia`, un pago por hora por par
  familia + niñera (la familia paga siempre su tarifa). El pago por hora sale de `precioHoraNinera` (core.js;
  en la base `pago_hora_ninera` y `generar_previstos_fijos`): el del fijo (`asignaciones.pago_hora` > 0, solo
  para su propia niñera: `pagoFijoDeNinera`), si no el de la niñera con esa familia, si no la tarifa. Un
  reemplazo de un día cobra su propio precio. Las variantes van después, sobre esa base. Los precios se leen
  por familia o por par (`leerPreciosNinera`: null si falló); si la tabla existe y la lectura falló, nada crea
  ni pisa un pago con la tarifa en silencio (`preciosNoLeidos`): el día de un fijo, el reemplazo, alinear el de
  hoy, "Otra hora" y "Fue otra" avisan y no guardan; Sittings, "+ Nueva solicitud" y "Asignar niñera" van con
  la tarifa y el aviso a la vista (`avisoPreciosNoLeidosTarifa`), que se va cuando una lectura sale bien
  (elegir la niñera la vuelve a probar) o cambia la niñera o la familia; tocar Guardar con la lectura en camino la espera
  (27/12/2026, también "Cambiar de niñera") y, si falla, no guarda esa vez; sin la tabla, todo como antes. Al tipear otro
  pago, "Guardar como precio de [niñera] con esta familia" viene tildada solo si no tenía precio
  (`casillaPrecioNinera`), y se guarda sin centavos (`redondearPago`). Un fijo que cambia de niñera no copia
  `pago_hora`. Guardar o borrar un precio recalcula los previstos si el par tiene un fijo vigente, y el de hoy
  sigue al precio nuevo si es automático y nadie lo tocó (`recalcularPrevistosDelPar` → `alinearRegistroDeHoy`).
  Se cargan y editan en la ficha de la familia (con la condición de `actualizado_en`).
- Detalle del PDF de la familia (03/11/2026, Paulina y Delfina): sin las notas que escribe el sistema (`NOTAS_DEL_SISTEMA`,
  sittings.js: si el sistema empieza a escribir otra nota en `notas`, va ahí); los motivos de un cancelado sí van. En la vista
  previa se edita por fila (`exphistDetalles`): sale en el PDF y nunca se guarda en el registro.
- Pagos a niñeras: "Por pagar" no muestra sittings con fecha futura (E7) y marcar pagado
  siempre pasa por `confirmarPagoSittings()` con el detalle y el total (E3). La semana de una
  fija va de lunes a sábado y se paga el sábado; lo que se trabaja un domingo, fijo o puntual, se
  paga ese mismo domingo (23/10/2026, regla de Paulina y Delfina; `inicioSemanaPago` /
  `finSemanaPago`). Se paga cuando terminó el último fijo de ese día (de sus fijos vigentes o de
  lo registrado ese día, lo que termine más tarde; `cierreSemanaFijo`, 21/10/2026). Antes se ve aparte como "Semana en curso,
  cierra hoy a las HH:MM" con lo que lleva hasta hoy, sin botón y sin saldo a favor
  (`porPagarEnCursoHtml`, 20/10/2026). El margen del mes usa la misma regla (`esEnCurso`). El
  cobro semanal de una familia sigue de lunes a domingo. El "Por pagar a niñeras" del resumen tampoco la cuenta: va
  aparte ("Más $X de semanas que todavía no cierran"), y en el mes actual se aclara cuánto de la
  lista es de meses anteriores (21/10/2026). Pagan de a una desde el celular: cada fila tiene
  "Copiar" (la cuenta) y "Copiar monto" (`copiarAlPortapapeles`, comun.js).
