# Pendientes
Esta lista es la fuente de verdad de lo que falta en el sistema, para todas las sesiones y
worktrees.
- Cuando aparece algo pendiente (lo pide Diego, queda a medias en una tarea, encontrás un bug
  que no arreglás ahora), sumalo acá en el mismo PR: una o dos líneas, con fecha y lo mínimo
  para retomarlo.
- Cuando se hace, borralo en el PR que lo resuelve. No se marca como "hecho" ni se acumula: si
  dejó una regla que vale a futuro, esa regla va a "Convenciones" de `CLAUDE.md` o a la de su tema en `.claude/rules/`.
- Antes de arrancar una tarea, mirá si toca algo de esta lista.
- Acá van solo pendientes del sistema. Los operativos con datos reales (cobros de una familia,
  casos para revisar con nombres) no van al repo: los maneja Diego aparte.

## Proyecto grande: apps y flujo de pedidos (19/10/2026, visión, sin fecha)
La visión completa está en la skill `proyecto-grande` (`.claude/skills/proyecto-grande/SKILL.md`):
leela antes de proponer o tocar algo de apps, niñeras con usuario, WhatsApp o el agente, cobros
o pagos automáticos. Va por etapas y Diego decide. El pago automático a niñeras quedó
descartado (19/10/2026): no proponerlo de nuevo.
- Niñeras que dicen que no (20/10/2026): va a la app de niñeras, como un contador.
- Guía interactiva dentro de la app (29/10/2026, sin fecha): para niñeras y admins, que explique el
  flujo (pedido, aceptar, el día, cierre). Va junto con la guía "Cómo se hace" de Funciones nuevas.
- Login nuevo (29/10/2026, sin fecha): rediseñar la pantalla de login ahora que también la ven las
  niñeras, y que a ellas la sesión les quede guardada sin Face ID ni passkey (hoy ya es así en
  `ninera/`; revisar qué ven si abren el panel).

## Fase 1: app de niñeras + asistente de pedidos (26/10/2026)
En curso. Todo está en `docs/fase1/`: las reglas del negocio en `reglas-del-negocio.md` (leerlas
antes de tocar algo de la fase, obligatorio), el alcance en `plan-fase1.md`, los textos en
`textos.md`, las decisiones de diseño en `decisiones.md` y el plan por etapas en
`plan-implementacion.md`. Etapas 1 (puerta `ninera/`, cuentas, invitación, instalar, avisos) y 2 (perfil, foto
propuesta, próximos sittings) hechas; etapa 3 (cola de avisos y chat) hecha, mergeada y en
producción (migración aplicada y `enviar-avisos` publicada el 31/10/2026); etapa 9 (temporada y avisos obligatorios) hecha y mergeada (PR #91); etapa 5 (pedido: pegar, sugerir, mandar, "Puedo" / "No puedo") hecha, mergeada y en producción (PR #93, migración aplicada y `pedido-whatsapp` publicada el 01/11/2026); etapa 6 (elegir la niñera, avisos y mensajes a la madre) hecha, mergeada y en producción (PR #96); etapa 4 (guía obligatoria y firma anual) hecha, mergeada y en producción (PR #100, 02/11/2026); etapa 7 (el día y el cierre) hecha, mergeada y en producción (PR #101); etapa 8 (ficha de la familia, cambios y cancelaciones) hecha, mergeada y en producción (PR #102); etapa 10 (carsitting en la app) hecha, mergeada y en producción (PR #103); etapa 11 (pedidos de traslado por la app) hecha, mergeada y en
producción (PR #104, 03/11/2026: migración `20261109_traslados_app` aplicada y `pedido-whatsapp` versión 6 publicada; `decisiones.md` 6.9); etapa 11b
(el día y el cierre de los traslados) hecha, mergeada y en producción (PR #106, 03/11/2026: migración `20261110_dia_traslados` aplicada; `decisiones.md` 6.10); etapa 12 (la guía según el sitting y los juegos, pedido de Paulina y Delfina) hecha, mergeada y en producción (PR #110, 03/11/2026: migración `20261111_guia_sitting` aplicada; `decisiones.md` 6.11). La prueba con niñeras reales arranca recién con todas las etapas y la sesión final del iPhone, con OK de Diego para apagar `solo_practica` (orquestador, 02/11/2026). La lista de esa sesión (todo lo de "probar en un iPhone real" de estos Pendientes y de `docs/fase1`, como un recorrido con la niñera y la familia de práctica): `docs/fase1/prueba-iphone.md` (03/11/2026); lo que se pruebe ahí se borra de acá. Orden (27/10/2026): 2, 3, 9
(temporada, adelantada; usa la cola de avisos de la 3), 4, 5, 6, 7, 8, 10, 11. Los textos
provisorios para las dueñas están en `textos-provisorios.md`.
- Tarjeta de hoy (27/12/2026, rediseño PR 2), para probar en el iPhone real: la hoja "Algo pasó" y que "Llegaron los padres" aparezca
  solo al volver a la app.
- Rediseño de la app de niñeras (26/12/2026): en qué estamos y el plan de los cuatro PRs, en `docs/estado-diciembre-2026.md` (leerlo
  antes de tocar `ninera/`; maqueta aprobada: `docs/maquetas/app-ninera.html`). Desde el 26/12 (Diego) se publican con los tests en verde y la revisión de otro agente (código y capturas).
- Perfil por dentro (27/12/2026, rediseño PR 4), para probar en el iPhone real: el botón "Elegir foto" (cámara y galería) en el Perfil,
  carsitting, RCP y cierre. La lista de bancos (`BANCOS_NINERA`, perfil.js) la confirma Diego. La ficha del panel tiene su propia lista,
  más corta (`BANCOS_CUENTA`, core.js): los demás salen ahí como "Otro".
- Etapa 3 (30/10/2026): `avisos` no se limpia nunca (crece sin tope; definir cuándo borrar los viejos).
  Pregunta para Diego: ¿tope de mensajes por niñera o por día? Hoy no hay. Sin borrador del cuadro del
  chat en la ficha del panel (si se cierra, se pierde lo escrito). Probar en un iPhone real: el textarea
  del chat con el teclado abierto (`100dvh`) y un push con la app ya abierta.
- Etapa 9 (31/10/2026): apagar `temporada.html`, `temporada-ninera`, `TEMPORADA_URL` y el mensaje de difusión
  cuando todas las activas tengan la app (PR aparte, con OK; `decisiones.md` 10).
- Etapa 9 (31/10/2026): la corrección de la temporada desde el panel no se condiciona a `temporada_actualizada_en`:
  puede pisar un guardado que la niñera acaba de hacer en la app (igual que "Editar").
- Etapa 9 (31/10/2026): probar en un iPhone real el teclado del campo "¿Dónde?" de la temporada y los pasos para
  activar los avisos en Ajustes.
- Etapa 5 (01/11/2026): `app_config 'pedidos_app'.solo_practica` está prendido (por la app solo salen pedidos de práctica, a
  "Niñera (práctica)"); se apaga por SQL con el OK de Diego después de la etapa 4 y de probar un pedido de práctica de punta a punta
  en el iPhone (lista en la etapa 5 del plan). Sin `app_config
  'temporada_reglas'`: la regla 4.5 vive en `nineraPresenteEnZona`. La regla del CV quedó en la etapa 6 ("Perfiles para la madre").
- CV automático (01/11/2026): probar en un iPhone real "Compartir" a WhatsApp (uno solo y varios desde "Perfiles para la madre")
  y cómo llega el PNG. Los CV de Canva siguen fuera del sistema hasta que se generen desde la app.
- Etapa 5 (02/11/2026): con la app de niñeras abierta, un pedido nuevo aparece solo al tocar el push o volver a la app (el
  `sw.js` no avisa a la ventana por `postMessage`); sumarlo si hace falta.
- Etapa 5 (02/11/2026): "Sin avisos" (niñera sin push) no se marca en "Elegir niñeras" todavía.
- Etapa 4 (02/11/2026): "Ver firma" / "Ver certificado" abren el link después de
  pedirlo (`window.open` tras un `await`, como los tickets): probar en el iPhone que Safari no lo bloquee. La fila "Guía" de la ficha no
  se actualiza sola si la niñera firma con la ficha abierta (sin Realtime).
- Etapa 7 (02/11/2026): "Sitting en curso" y los cierres de "Cierre de los fijos" se leen al abrir Hoy (sin Realtime: sitting_eventos y
  sitting_cierres no están en la publicación; los avisos abren Hoy de nuevo). El cierre de la niñera no guarda borrador (si sale de la
  pantalla, se pierde lo escrito). Si cargar el gasto falla al revisar, queda revisado y hay que cargarlo a mano (lo dice el aviso).
  "Lo que dijeron las niñeras" mira los últimos 60 sittings de la familia. Los advisors marcan sin índice `sitting_cierres.gasto_id` y
  `sitting_eventos.ninera_id` (tablas chicas, INFO). Probar en el iPhone real el campo de la hora y la foto del comprobante.
- Etapa 8 (02/11/2026): cambiar la niñera desde "Editar este registro" (Sittings) en vez de "Cambiar de niñera" avisa igual a las
  dos (trigger), pero la fila de la anterior sigue `confirmada`: si no había visto sus datos, le queda "¡Quedaste seleccionada!" en el
  inicio. OK del orquestador (02/11/2026): que "Editar este registro" use "Cambiar de niñera" cuando el registro sale de un pedido.
- Etapa 10 (02/11/2026): "Carsitting para revisar" se lee al abrir Hoy (sin Realtime). Las fotos que se reemplazan o que se
  subieron en un envío que falló quedan en el bucket sin usar (no se borran). Probar en el iPhone real los 7 campos de foto (cámara o
  galería) y el envío con datos móviles. Plan de apagado del carsitting viejo, cuando todas las activas que hacen traslados tengan la
  app (con OK de Diego, PR aparte): el formulario de Google "Carsitters datos", su Apps Script, `carsitting-webhook`,
  `carsitting-recordatorio` (pausada), los mails de la ficha de la niñera sin app y `carsitting_mail_enviado_at`.
- Etapa 12 (03/11/2026, Diego, para después de la prueba con niñeras reales): que el aviso "Tu sitting empieza en 1 hora" le diga a la
  niñera que tiene "Para este sitting" listo (y que el link abra `#sitting/<id>/guia`).
- Etapa 12 (03/11/2026): "Para este sitting" no muestra qué lecciones ya leyó (no lee `ninera_estado_guia`). Las palabras clave de
  "salud" no entienden negaciones ni usos sueltos ("no tiene autismo", "es muy hiperactivo" muestran la lección: sobra, no falta).
- Etapa 11 (03/11/2026): "Calcular km con el mapa" (TomTom) no está simulado en los tests: probarlo en el iPhone real. La ruta no guarda
  borrador.
- Etapa 10 (02/11/2026, orquestador, para después de la prueba con niñeras reales): "Invitar a todas las que faltan" en el panel
  "Car sitting" de Niñeras, que arme los links de una vez.
- Etapa 10 (02/11/2026, Diego): fechas de vencimiento de la licencia y del seguro del carsitting, con un aviso para renovarlas.
  Hoy no se piden; si cambia algo, la niñera lo actualiza desde la fila Carsitting del Perfil.
- Etapa 8 (02/11/2026, orquestador): si falla el paso 3 de "Cambiar de niñera" (el registro) y se vuelve atrás, la anterior vuelve a
  `confirmada` y el trigger `solicitud_ninieras_al_confirmar` le manda a la nueva "Gracias por responder, ya quedó cubierto" (es
  cierto, pero sobra). El "No puede" de un cambio de un fijo abre la Agenda sin el fijo a la vista (`?ir=agenda`); solo se ve en el modal del
  registro de un día. La ficha de la niñera no guarda borrador (si sale de la pantalla, se pierde lo escrito). Probar en el iPhone
  real el formulario de la ficha con el teclado y la tarjeta del cambio desde un push.
- Etapa 6 (01/11/2026): el historial de "Ya fue N veces" (`historialPedidosEnCurso`) no tiene tope de filas (PostgREST corta en 1.000) y
  se vuelve a leer con cada evento de Realtime de Hoy; conviene una RPC de conteo como `sugeridas_datos`. Además compara el nombre de la
  familia tal cual y `sugeridas_datos` lo normaliza: en historia vieja pueden dar números distintos.
- Etapa 6 (01/11/2026): quedan líneas viejas con "·" (la cabecera del modal de la solicitud, entre otras); un PR de limpieza de textos.
  El botón del modal de la Agenda sigue diciendo "Cancelar solicitud" (la tarjeta de Hoy dice "Cancelar el pedido").
- Etapa 6 (01/11/2026): `chequearDobleReservaDB` (core.js) ignora el error de sus lecturas (si fallan, no avisa) y lee toda `asignaciones`
  en cada asignación. `actualizarAgendaBadge` no se refresca al asignar desde fuera de la Agenda.
- Etapa 6 (01/11/2026): tildar "Revisé su perfil" en "Perfiles para la madre" rearma el mensaje y pisa lo tipeado a mano. Guardar la
  dirección pisa sin condición la que otra admin acaba de cargar; la pantalla "Asignar" puede precargar $0 si la hora de fin deja las horas
  en null; `plantillaACorchetes` confunde `[madre]` y `[niñera]` si valen lo mismo. "Cómo llegar" no cambia `aria-expanded`.
- Etapa 5 (02/11/2026): un ticket que se cierra sin pasar a la Agenda queda `borrador` y no se puede retomar. Propuesta: "Pedidos sin
  terminar" en "Pegar WhatsApp".
- Etapa 5 (02/11/2026): si el modelo marca cambio / cancelación y era un pedido nuevo, no hay salida. Propuesta: botón "Es un pedido
  nuevo igual" en esa pantalla.
- `confirmarNinera` (01/11/2026): confirma una fila sin tomar la solicitud; con filas viejas del panel en `invitada` sobre una solicitud
  `pendiente_confirmar`, el trigger cierra las de la app y la solicitud sigue `pendiente_confirmar` (solo datos viejos).
- Push de una elegida que ya vio sus datos (01/11/2026): no puede mostrarlos (`ninera_mis_pedidos` ya no devuelve su fila; hoy sale el
  texto neutro "Si te eligieron, lo ves en Próximos sittings."). Para mostrarlos, que la lectura la siga devolviendo hasta la fecha o
  llevar el id de la solicitud en la URL (migración).
- Test intermitente (01/11/2026): en local, `ninera-temporada.spec.js:122` con la suite completa; pasa solo. Revisar sus esperas
  fijas (`waitForTimeout`). (El del alta de niñera en el CI era el foco a los 30 ms del modal; arreglado el 03/11/2026.)
- Cron `enviar-avisos` (30/10/2026): corre cada minuto y deja 1.440 filas por día en
  `cron.job_run_details`, que nadie purga. Programar un borrado de las de más de unos días (o del job
  entero) antes de que pese.
- Push del chat a admins (30/10/2026): `admins_activas_mails()` incluye toda cuenta activa de
  `usuarias_autorizadas`, también la de desarrollo. Pregunta para Diego: filtrar por rol (solo
  duena / socia) o que él apague "Mensajes de niñeras" en sus preferencias.
- Perfil de la niñera (27/10/2026): un segmento de zona que no es un grupo de `zona_grupos` se pierde cuando
  ella guarda desde la app. Pregunta de producto para Diego: ¿se conserva o se descarta?
- `.ics` de "Próximos sittings" (27/10/2026): falta probar la descarga en la app instalada en un iPhone real.
- "Editar" en la ficha de la niñera (panel, 27/10/2026) puede pisar un cambio que ella acaba de hacer desde
  la app (cuenta bancaria, zonas, tipo): condicionar el guardado a `perfil_actualizado_en`, como la foto.
- `ninera-cuenta`: con `email_exists` (cuenta huérfana de un alta anterior, por ejemplo si falló
  borrarla) buscar el usuario por mail y vincularlo; hoy da 500 en cada reintento.
- `ninera-cuenta`: en un reset con dos pedidos en paralelo gana el último `updateUserById`; conviene
  marcar el link usado antes de actuar y liberarlo si falla.
- Un reset de contraseña no cierra las sesiones viejas de la niñera en otros dispositivos.
- `eliminarNinera` con cuenta deja el usuario de Auth y sus suscripciones push.
- Simulador: las llamadas de auth (`/auth/v1/token`, `/logout`) van a `estado.escrituras` y pasan
  por `estado.fallar`; separarlas en `estado.auth` cuando moleste.
- `resolverCambioTelefono` (celular aceptado desde la página de temporada) no avisa que una niñera
  con app necesita un link nuevo ni refresca la fila "App" de la ficha.
- `copiarAlPortapapeles` en el panel: si el portapapeles falla, el modal de copia a mano reemplaza
  la ficha abierta.
- Los textos provisorios de `textos-provisorios.md` esperan la confirmación de las dueñas.
- Celular obligatorio (27/10/2026): si Diego lo pide, exigirlo también con `problemaCelularNinera` en
  `contratar` (postulantes.js), `crearNineraRapida` (sittings.js) y `resolverCambioTelefono`
  (ninieras.js); hoy solo lo exigen el alta y la edición de Niñeras.

## Mudanza a parentsbreak.github.io/app (27/10/2026)
El repo pasó a la organización `parentsbreak` con el nombre `app` (plan y SQL en
`docs/mudanza-pages.md`). Queda para después de la noche de la mudanza:
- Cuando las 3 admins activaron los avisos en la dirección nueva: borrar las suscripciones push
  viejas (SQL con respaldo en `docs/mudanza-pages.md`, lo corre Diego).
- Remote local: `git remote set-url origin https://github.com/parentsbreak/app` en el checkout de
  Diego (GitHub redirige el viejo, pero conviene dejarlo bien).

## Próximas tareas (pedidas por Paulina y Delfina)
- Rediseño del panel: EN PAUSA (21/10/2026, Paulina y Delfina después de ver las maquetas). No se
  hace el PR 0 ni la barra de abajo: prefieren la navegación actual. Lo que sirve del rediseño se
  mete de a una pieza en las pantallas actuales, sin cambiar la navegación. Auditoría y plan
  original en `docs/rediseno-panel.md`; lo que sigue abajo vale para cuando se retome.
  Orden original: errores de plata → PR 0 base de componentes → Pedido desde WhatsApp → Hoy →
  Plata → Registros → Agenda → Familias y Niñeras → Más.
  No se migra sin red de tests (21/10/2026, `docs/rediseno-panel.md` 4.10): ningún test se borra ni
  se debilita (si mira algo que se mueve, se adapta y el PR lo dice); la red de plata
  (`tests/red-plata.spec.js`, 21/10/2026) compara las funciones nuevas con las actuales; cada PR de pantalla trae sus
  tests (cada acción, vacío / cargando / error, 390 y 1280 px); la versión nueva va detrás de
  `?nuevo=1` hasta que Paulina y Delfina la aprueben, y la vieja se apaga en un PR aparte.
  Fidelidad a las maquetas (21/10/2026): la app nueva replica las maquetas de `docs/maquetas/`
  lo más fiel posible, en celular y en compu: mismos textos,
  orden, componentes, espaciado y comportamiento. Si algo no se puede hacer o choca con un test, no
  se cambia por cuenta propia: se le avisa a Diego antes. Cada PR de pantalla trae capturas a 390 y
  a 1280 px al lado de la maqueta. Lo que las maquetas piden y la app no tiene está en
  `docs/rediseno-panel.md`, 4.9.
- Cobros atrasados en Hoy (19/10/2026), EN PAUSA (20/10/2026: la propuesta no convenció a las
  chicas, retomar con sus cambios): lista de familias que deben, con días de atraso y monto, y
  un botón que abra WhatsApp con el recordatorio ya escrito (link de WhatsApp, sin la API).
- Términos y condiciones (20/10/2026): falta el texto del documento que se les manda a las
  madres nuevas. Más adelante, que la madre los acepte desde un link (hoy los marca la admin).
- Pedido desde WhatsApp (20/10/2026): botón "Nuevo pedido desde WhatsApp": se pegan uno o varios
  mensajes de la madre y Claude Haiku arma la solicitud (familia, día, horario, chicos, zona,
  precio según tarifa). Distingue pedido nuevo / cambio / cancelación / otra cosa y marca los
  horarios aproximados ("sin hora de fin, no antes de las 2"). La admin revisa y confirma. Lo más
  importante: niñeras sugeridas en orden, con el porqué en una línea. Se filtran las no
  disponibles (fijo o sitting que se superpone), en Punta del Este (temporada) o inactivas. Orden
  por defecto: 1) ya fue a esa casa, 2) la madre la pidió antes, 3) cuidó chicos de esa edad,
  4) puede en esa zona, 5) favorita (estrella que marcan las admin), 6) cuidó varios chicos a la
  vez; el orden se cambia desde la app. Botón "Copiar mensaje para niñeras" (lista de difusión).
  Son 4 a 6 pedidos por semana: por ahora no hace falta la API de WhatsApp. Va después del PR 0
  del rediseño, como tarjeta de Hoy y en el "+" (`docs/rediseno-panel.md`, 4.3 y 5).
  Hecha la parte de atrás (21/10/2026): Edge Function `pedido-whatsapp` (texto pegado → ticket con
  Claude Haiku, precio con `precio_sitting()`) y tabla `pedidos_whatsapp` (borrador, confirmado,
  descartado). Falta: la pantalla, las niñeras sugeridas, el mensaje para niñeras y que confirmar
  cree la solicitud.
- Mensajes editables (20/10/2026): todo mensaje que se copia o abre WhatsApp tiene "Editar" antes
  de mandarlo y la opción de guardarlo como plantilla.
- Mercado Pago automático (20/10/2026): van a usar todo Mercado Pago (cobros y pagos). Objetivo:
  que nadie marque nada a mano. Con la API de reportes (settlement_report / release_report,
  programables por día o semana), bajar solos los movimientos de entrada y salida y marcar solos
  los cobros a familias y los pagos a niñeras. Lo que no cierre, con aviso claro: pagó de menos,
  de más, dos veces, o un monto que no coincide con ninguna deuda. Si no coincide, buscar si cubre
  varias deudas juntas de esa familia (debía $1.500 y pagó $3.500: ¿suma dos o más pendientes?) o
  si dejó saldo a favor, y proponerlo para confirmar. Sin links de pago ni QR. Primer paso, antes
  de construir: revisar un reporte real de una semana (en `local/`, nunca en el repo) para ver si
  trae las transferencias que entran desde otros bancos y el nombre de quien paga.
- Formulario de car sitting para niñeras (20/10/2026, va último): las que quieren hacer traslados
  tienen que completarlo. En la base hay 0 respuestas (`carsitting_datos` vacía) de 90 niñeras
  activas y ningún mail enviado: revisar el flujo completo (formulario de Google → Apps Script →
  carsitting-webhook → `carsitting_datos`) y ver si las respuestas no llegan o si nadie lo
  completó. Después: en la app, la lista de niñeras que no lo completaron, con un botón que abre
  WhatsApp con el mensaje y el link al formulario (editable); cuando llega la respuesta, sale sola
  de la lista. Jubilar el recordatorio por mail (Apps Script recordatorio_carsitting +
  carsitting-recordatorio). El PR #60 (pantalla de car sitting) se cerró el 25/10/2026 sin mergear:
  el formulario de Google y el webhook se reemplazan por el carsitting dentro de la app de niñeras
  (fase 1, etapa 10).

## Errores encontrados en la auditoría (21/10/2026)
- Finanzas: el balance termina siempre en el mes actual aunque se navegue a otro, y el subtítulo
  del margen no cambia de mes.
- `chequearFijoNuevoContraTodo` corre dentro de un loop por día (fijo con horario por día);
  `abrirModalAsignar` lee toda la historia de registros cada vez que se abre.
- Editar un registro de una niñera inactiva deja `ninera_id` nulo (`cargarSitBase` trae solo activas).
- Borrar una familia borra sus fijos en cascada (FK `ON DELETE CASCADE`): conviene baja lógica.
  "Descartar" una candidata es un DELETE físico: decidido (21/10/2026) que pase al estado
  `descartada`; va en el PR de Postulantes del rediseño.
- `asignaciones.cobro_hora` se guarda pero solo `sospechasDelMes` la usa (`pago_hora` ya manda en los días
  del fijo desde el 31/10/2026): decidir una sola fuente del cobro del fijo.
- Precio por niñera (31/10/2026): `familias.pago_hora` en 0 o negativo da pago 0 en la base y null (sin
  pago) en la app; unificar. "Fue otra" (Cierre de los fijos, `guardarReemplazoAuto`) actualiza sin la
  condición `.eq('pagado', false)`.
- `registrarSittingFijoDeHoy` con un previsto ya creado y "Otra hora" pisan cobro y pago sin variantes pero
  dejan `precio_variantes` como estaba (31/10/2026).
- Sittings no está en `RT_RECARGA_LIVIANA` (agenda.js): el propio guardado reconstruye el módulo y
  pierde los filtros del historial.
- `reescribirZonasConTexto` / `refrescarTrasCambioDeZonas` (core.js, 27/10/2026): al corregir una zona
  hace un UPDATE por ficha en un loop (cada evento vuelve por Realtime); conviene una sola escritura.
- Niñeras baja toda la historia de `sittings_traslados` en cada recarga (`cargarUtilizacionNinieras`,
  27/10/2026): conviene una vista o RPC con los conteos por niñera (30 días, total, última fecha).

## Encontrado en la revisión del 26/12/2026
- Tests que llegan a la base real: `page.route` (tests/support/app.js) no cubre la pestaña que abre `window.open` (firmas, tickets).
  Son lecturas rechazadas, pero hay que simular con `context.route`.
- Avisos de doble reserva de más (solo avisan): `chequearDobleReservaDB` (core.js) cuenta los registros cancelados, los días pausados y el
  día de un fijo que hizo una reemplazante; y un sitting nuevo con "es fijo" (sittings.js) choca con el registro recién guardado.
- `chequearFamiliaYaCubierta` (core.js) mira solo el mismo día: no ve a otra niñera en la madrugada siguiente.
- "Cargar más" del historial de Sittings ordena solo por fecha: sumar `.order('id')` (cargarSitHistorial y cargarSitHistorialMas).

## WhatsApp y automatización de mensajes
- Línea de WhatsApp Business + API de Meta (Coexistence): bloqueado. Es la base del flujo de
  pedidos del proyecto grande. Antes de construir, evaluar opciones (la API oficial, un agente
  que lea y redacte, o plantillas que ellas mandan con un toque), con costos y riesgos.
- Dependen de WhatsApp: cumpleaños de la niñera a las 9:00, mensaje a la familia poco
  activa (cada 4 semanas, 5% de descuento; falta el texto). El recordatorio de cobros
  atrasados ya no espera a la API: va con el link de WhatsApp (ver "Próximas tareas").
- Mensajes a la madre sin abrir WhatsApp (01/11/2026, para más adelante): los de la etapa 6 (perfiles, confirmación,
  "Todavía buscando", "No conseguimos") hoy se copian o abren WhatsApp; mandarlos directo depende de la API de Meta.
- whatsapp-webhook ya publicado exige la firma de Meta y hoy rechaza todo. Cuando arranquemos,
  cargar `WHATSAPP_APP_SECRET` (App Secret de la app de Meta) en Supabase > Edge Functions >
  Secrets.

## Seguridad
- `carsitting-recordatorio`: pausada desde el 13/09/2026 (mails de carsitting apagados).
  Lo publicado no pide secreto, pero devuelve siempre la lista vacía y no lee la base, así
  que hoy no expone nada. El código original, comentado en el mismo archivo, ya pide
  `x-webhook-secret`: al reactivar los mails se vuelve a ese código y hay que confirmar que
  el Apps Script mande el secreto. Mientras tanto no tocarla sin que Diego lo pida.
- `temporada-ninera` (S3): no pide el link con token y acepta nombre + celular nuevo. Se
  endurece en noviembre, cuando termine la temporada (el formulario está en uso todo octubre).
  Tiene además un error de tipos (TS18046) que ya traía la versión publicada.

## Plata y bancos
- Cambio de banco: está decidido pasar de Itaú a Mercado Pago, pero por ahora se sigue con
  Itaú (13/10/2026). El día del cambio: (1) lector de Mercado Pago en `LECTORES_EXTRACTO`
  (finanzas.js); (2) volver a prender el aviso de "Falta subir el extracto", con el texto de
  Mercado Pago: está apagado desde el 23/10/2026 porque ya no usan Itaú (`AVISO_EXTRACTO_ACTIVO` en
  app-shell.js para Finanzas, campanita, puntito y preferencias, y la misma marca en
  enviar-push-urgentes, que hay que publicar); (3) cambiar la cuenta para transferir del PDF (app_config
  'cuenta_cobro', se edita desde la vista previa del PDF; el dato no va al repo).
- Conciliación con el extracto + saldo a favor (B10, 06/10/2026), para cuando se retome la
  conciliación (está en pausa): hoy busca el total sin descontar el saldo a favor (un pago
  neto no aparece o queda como dudoso) y al marcar cobrado/pagado desde ahí no anota el saldo
  como usado (`registrarAplicacionAjustes`), así que se volvería a descontar. Mientras tanto,
  con saldo a favor se marca desde Por cobrar / Por pagar.
- Probar la conciliación de punta a punta con el extracto de un mes ya cerrado.

## Funciones nuevas pedidas
- Login (31/10/2026, Diego): sin ninguna passkey en el dispositivo, "Entrar con Face ID / Touch ID"
  muestra "Ocurrió un error inesperado". Tiene que decir algo claro, tipo "Todavía no activaste Face ID
  en este dispositivo: entrá con mail y contraseña" (`entrarConPasskey`, auth.js).
- "Deshacer" al marcar cobrada o pagada una intermediación (23/10/2026, más adelante): hoy solo lo
  tienen los sittings en Por cobrar / Por pagar (`toast` con `{deshacer}` y `deshacerMarca`, finanzas.js).
- Guía "Cómo se hace" dentro de la app (13/10/2026), BAJA PRIORIDAD (20/10/2026: saben hacer
  todo, el problema es el tiempo; priorizar que las tareas sean más rápidas): guía de uso que
  incluya cómo activar Face ID / Touch ID (una passkey por dispositivo, en Safari).
- Niñeras de Argentina: una sección igual a la de Uruguay que traiga las respuestas de su
  propio formulario (ya existe) con el mismo flujo de postulantes.
- Car sitting: queda como está por ahora. Los mails automáticos están apagados hasta
  reescribir el texto del mail.
- Web pública: sumar reseñas de padres e historias de influencers y sacar "Somos Paulina y
  Delfina". Confirmar con Diego dónde vive la web antes de tocar nada.
- Modo offline (hoy no hay): pendiente aparte, sin fecha.

## Cierre
- Auditoría final módulo por módulo en el celular, antes de dar el sistema por terminado.
