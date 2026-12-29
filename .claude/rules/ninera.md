---
paths:
  - "ninera/**"
  - "js/comun.js"
  - "js/ninieras.js"
  - "js/app-shell.js"
  - "js/pedidos.js"
  - "js/agenda.js"
  - "js/auth.js"
  - "supabase/**"
---
# App de niñeras, sus cuentas y sus avisos

- App de niñeras, etapa 6 (01/11/2026): tarjeta "¡Quedaste seleccionada!" con `seleccionada_en` sin `visto_en` ("Ver los datos" llama a
  `ninera_marcar_pedido_visto`); "Ya se cubrió" / "Se canceló" llegan una vez y quedan en memoria hasta cerrar sesión o recargar
  (`avisosCierreNinera`). El detalle del sitting muestra "Indicaciones" (solo `notas_para_ninera`), "Precio por hora" y "Cómo llegar"
  con Google Maps, Waze y Mapas (`linksMapaNinera`).
- Perfil y foto propuesta de la niñera (27/10/2026): la foto que sube la niñera NO reemplaza `foto` (la ven
  las madres): queda en el bucket PRIVADO `ninieras-privado` (5 MB, JPG / PNG / WEBP; la niñera solo lee y
  escribe `fotos/<su id>/propuesta.jpg`, y las etapas 4 y 10 amplían la política para sus rutas; la admin ve
  y borra todo) como `foto_propuesta_ruta` y la admin la aprueba o descarta desde la ficha; las dos
  acciones se escriben con la condición de `foto_propuesta_en` (si la niñera mandó otra mientras se miraba,
  no se pisa). La niñera sube con `achicarFoto(file, 1600, 0.8)` (ahora en `js/comun.js`; el panel sigue con
  800). `ninera_mis_sittings()` nunca devuelve plata ni notas y la dirección solo si el sitting está
  `confirmado`. La ficha muestra cuándo completó y editó el perfil (`perfil_app_en`, `perfil_actualizado_en`)
  porque ahí carga su cuenta bancaria: una cuenta por renglón, como la ficha y Por pagar, hasta 10
  (`demasiadas_cuentas`).
  "Completa esto una sola vez" sale a todas la primera vez que entran (`perfil_app_en` vacío, Diego
  29/10/2026), aunque ya tengan zona. Al aprobar, la foto anterior del CV se borra de `ninieras-fotos`
  si es de ese bucket y ninguna otra ficha la usa (`borrarFotoAnteriorCv`).
- Lo que ella cambia desde la app no se pisa (27/12/2026): todo guardado del panel sobre tipo, zona, cuenta o temporada pasa por
  `guardarNineraSinPisar` (ninieras.js): manda solo lo que tocó la admin, con la condición de `perfil_actualizado_en` y
  `temporada_actualizada_en` como estaban al abrir; si las dos tocaron lo mismo, pregunta. Recuperar un borrador
  de esa ficha sigue la misma regla (`borradorSinPisar`, core.js).
- Guía obligatoria y firma anual (02/11/2026, etapa 4, decisiones 8): el contenido es `ninera/guia/contenido.json`, armado desde
  `docs/fase1/guia-original.html` con `node scripts/guia-desde-html.mjs` (si cambia la fuente o la versión, también
  `app_config 'guia'` por migración: la base tiene la lista de las 20 lecciones obligatorias). El texto de la guía queda en voseo,
  como el publicado; la app alrededor, en tú. La regla vive en `guia_estado()` (interna): puede recibir pedidos con la firma
  vigente (menos de 365 días), en la gracia (7 días después), o en el plazo de 7 días desde que activó la app si tenía sittings antes
  (por id o por nombre); "completa" es lo leído y aprobado después de la última firma (lo que hace falta para firmar). La niñera
  escribe solo por RPC; la firma va a `ninieras-privado/firmas/<id>/<hoy>.png` (la ruta la arma la base y verifica que la imagen
  esté) y el certificado a `rcp/<id>/certificado.jpg`. `enviar_pedido_app` rechaza con `ninera_sin_guia` (hint = nombre, detail =
  motivo), también a la de práctica; "Elegir niñeras" la deja en su bloque con la marca y sin casilla (`datos.guia` de
  `ordenarSugeridas`); "Asignar" a mano no se frena pero avisa (`htmlAvisoGuiaAsignar`). Avisos: `programar_avisos_guia()` en el cron
  (claves `guia:<id>:falta`, `:falta:mitad`, `:anual:<fecha de la firma>`). "Tienes hasta el" / "tiene hasta el" (app y ficha) dice el día anterior a `hasta`: vence ese día a la hora en que activó la app o
  firmó (orquestador, 02/11/2026); la base devuelve el día del vencimiento. Un aviso de error de la app de niñeras no se borra al
  empezar a guardar: la pantalla subía y un segundo toque caía en "Volver" (lo encontró el test del doble toque).
- El día y el cierre (02/11/2026, etapa 7, decisiones 6.4): la niñera marca el día y cierra solo por RPC (`ninera_marcar_evento`,
  `ninera_cerrar_sitting`) y lee `ninera_mi_dia`; desde la etapa 11b, también traslados (ver abajo). El cierre va una vez; el gasto queda en `sitting_cierres` y pasa a
  `gastos_extra` recién cuando la admin elige quién lo paga (`revisarCierreNinera`, app-shell.js: primero toma el cierre con
  `.is('revisado_en', null)`, después el registro con la condición de cobrado / pagado, al final el gasto). El comprobante va a
  `comprobantes/ninieras/<id>/<sitting>.jpg` (la ruta la arma la base). Los avisos de las admins abren `?ir=hoy` (Hoy es `moduloActivo`
  null: nunca `moduloActivo = 'hoy'`). Avisos de tiempo en `programar_avisos_el_dia()`, con `solo_practica` como los de pedidos.
- La guía según el sitting y los juegos (03/11/2026, etapa 12, decisiones 6.11, `docs/fase1/etapa12-guia-sitting.md`): "Para este
  sitting" (`ninera/js/para-sitting.js`, `#sitting/<id>/guia`) arma lo de cada chico con `ninera_mis_sittings`: `edades_meses` (por MES
  calendario, mes del sitting menos mes de nacimiento: así no se deduce el día del cumpleaños mirando días seguidos; nunca devolver la
  fecha ni una edad por día), `edades_anios` (la edad cargada a mano) y `necesidades` (solo 'autismo', 'tdah', 'discapacidad', por palabras
  clave en "salud" de la ficha que la niñera ya ve). `chicos_texto` también cuenta los años por mes calendario (con el mes de
  `edades_meses` y los años por día, en un mes se sabía el día del cumpleaños). Cortes y rangos de los juegos en `modulosDeChico` /
  `juegosPorEdad` (puras); justo en un corte van los dos módulos (los meses pueden pasarse casi un mes de la edad real). Los
  juegos (`ninera/js/juegos.js`, `JUEGOS_GUIA`) son los del original, no guardan nada, y van en las lecciones con `juegos` en
  `contenido.json` (lo arma `scripts/guia-desde-html.mjs`). Un `hidden` dentro del kit necesita `.kit [hidden]{display:none}`: el
  `display:flex` de la hoja le gana (pasó, 03/11/2026).
- Carsitting desde la app (02/11/2026, etapa 10, decisiones 6.7): los campos y las 7 fotos viven en `js/comun.js` (`GRUPOS_CARSITTING`,
  `FOTOS_CARSITTING`) con las claves de `carsitting_campos()` / `carsitting_fotos()`. La niñera lee y manda solo por RPC
  (`ninera/js/carsitting.js`); las fotos van a `ninieras-privado/carsitting/<su id>/<foto>_<8 hex>.jpg` con un nombre nuevo cada vez
  (lo aprobado no se pisa) y se suben antes de llamar a la base. Las filas de la app tienen `enviado_en`; las del formulario de Google
  no (`filaCarsittingDe`, ninieras.js, prefiere la de la app por id). Revisar es un update de la admin con la condición de `revision`
  = 'pendiente'; el trigger de la base aprueba y avisa, o manda el comentario por el chat. Aprobada una vez, queda aprobada
  (`aprobado_en`) aunque mande una actualización. Asignar un traslado a una con app sin aprobar avisa y no frena
  (`pintarAvisoCarsitting`); el freno de la etapa 11 es solo para mandar por la app. El aviso y la marca "Carsitting pendiente" de la
  ficha, solo con app.
- El día y el cierre de los traslados (03/11/2026, etapa 11b, decisiones 6.10): la misma tarjeta del día y las mismas tablas
  (`sitting_eventos`, `sitting_cierres`) que un sitting; la clase manda: `busque`, `deje` y `no_estan` solo en traslados, `entre`,
  `no_abren` y `no_encuentro` solo en sittings. El cierre de un traslado va por `ninera_cerrar_traslado` (sin hora: `hora_fin` vacía) y
  `ninera_cerrar_sitting` no lo acepta. "Ya los dejé" abre el cierre. En el panel, una fila de cierre sin hora es la de un traslado:
  "Revisado" marca el registro sin tocar la hora ni el precio (`htmlFilaCierreTraslado`, app-shell.js). "Cómo llegar" de la tarjeta
  (Diego, 03/11/2026) usa las direcciones del registro que ya trae `ninera_mis_sittings` (`sittingsNineraCargados`), nunca
  `ninera_mi_dia`: antes de "Ya los busqué" al origen, después al destino (`htmlComoLlegarDia`, dia.js).
- Temporada desde la app (31/10/2026, spec `docs/fase1/etapa9-temporada.md`): la niñera con app marca dónde está
  cada quincena (Punta / Montevideo / La Paloma / Fuera del país / Otro con texto) y se guarda en
  `ninieras.temporada_lugares` + `temporada_lugares_en`; por la RPC `ninera_guardar_temporada` escribe además
  `temporada` en el formato viejo (así filtro y panel siguen andando) con `temporada_fuente = 'app'`. Las
  quincenas no tienen año: la temporada empieza el 1/9 a las 0:00 de Montevideo (`inicio_temporada_mvd()`,
  `inicioTemporadaActual()` en el panel). Lugares vigentes = no nulos, `temporada_lugares_en` desde ese inicio y
  fuente 'app' o 'sistema'; si después carga la página, manda la página (`lugaresTemporadaVigentes`). Una
  corrección de una admin (`guardarTemporadaEnBase`) mezcla (lo que queda en Punta pasa a `punta`, lo que
  estaba y ya no a `montevideo`, el resto queda) o, si los lugares no están vigentes, los borra. A las niñeras
  con app (`user_id`) el panel no les pide nada: sin paso previo al editar, "Se la pide la app" en lugar de
  "Pedirle por WhatsApp", sin badge, fuera de la lista por defecto del panel de temporadas y del conteo del aviso
  anual; las sin app, igual que siempre. Los pide la regla `programar_avisos_temporada()` (1/10 al 31/12, de 9 a
  21 h, claves `temporada:<año>:<id>` y `:q<n>`, recordatorio cada 15 días desde su primer aviso). `textoQuincenas`,
  `TEMP_MESES_LARGO`, `LUGARES_TEMPORADA` y `resumenLugaresTemporada` viven en `comun.js` (las usan las dos puertas).
- Perfil de la app por dentro (27/12/2026, rediseño PR 4): la niñera elige banco, moneda y número, pero en `cuenta_bancaria` sigue yendo un texto
  por cuenta: "BROU 001234567 pesos" (la moneda después del número: así `parsearCuentaBancaria` del panel reconoce el banco). Lo que
  `interpretarCuentaNinera` no puede separar queda como texto, y lo que no se toca vuelve a la base igual. Toda foto de la app se elige con
  `htmlElegirFoto` (base.js), nunca con un `input type=file` suelto. Cada parte del Perfil relee la ficha justo antes de guardar.
- La guía (27/12/2026, rediseño PR 3): los repasos son tarjetas para dar vuelta (`pantallaRepasoGuia`), nunca opción múltiple ni puntaje, y el texto no opina sobre las familias (Paulina, 28/12/2026); Protocolos se elige con botones
  (`htmlCategoriasGuia`: los módulos con `dibujo` en todas las lecciones). El contenido se cambia en `docs/fase1/guia-original.html` y se rearma con
  `scripts/guia-desde-html.mjs`; los dibujos, `ninera/guia/dibujos/*.svg`, son quietos y con `alt`. Con la firma vigente, Protocolos y RCP figuran leídos con su fecha (`cubiertoPorFirmaGuia`); los otros módulos no los cubre la firma. "Ver la guía como
  niñera" (Niñeras, en el panel) abre `ninera/?vista=guia`, sin cuenta y sin guardar nada de la guía: todo lo que la guía guarda pasa por
  `guardarEnGuia()` / `guardarImagenFirma()`, que ahí no llaman a la base (`vistaPreviaGuia`); un guardado nuevo de la guía va por ahí.
- Inicio nuevo (27/12/2026, maqueta `docs/maquetas/apps/`): lo de hoy va en `.bloque-hoy` (saludo, avisos, cambios y `#inicio-dia`). El botón
  grande se desliza (`.desliza`, base.js, con listeners en `document` porque la tarjeta se repinta): un toque no avisa, dos preguntan y Enter
  sí. Dice "Desliza al..." y su `aria-label` es la acción de `ACCIONES_DIA`. En los tests, `deslizar(boton)` (support/app.js).
- Colores de `ninera/estilos.css` (27/12/2026): fondo blanco; `--accent-fuerte` para texto y botones (`--accent` sobre blanco no llega a 4,5:1:
  solo bordes y foco) y `--suave` para el gris de apoyo.
- Tarjeta de hoy en la app de niñeras (27/12/2026, rediseño PR 2): qué se ofrece lo decide `pasosDiaNinera(s, ahora)` (dia.js, pura): el
  recorrido, UN botón grande (`principal`) y lo de "Algo pasó" (`problemas`, más `olvidos`: un paso de más adelante que ya se puede
  marcar, así nadie queda trabada por saltearse uno). Un botón nuevo del día va ahí, nunca suelto en la tarjeta. La tarjeta se rearma
  sola con la hora (`refrescarTarjetasDia`, sin ir a la base). Lo que cambia un botón por otro en el mismo lugar llama a
  `avisarCambioBajoElDedo()` (base.js): un segundo toque en el mismo punto marcaba también "Ya llegué", que no se deshace. Las hojas desde abajo son `abrirModalNinera(html, { hoja: true })`. La
  familia se escribe siempre con `textoFamiliaNinera(madre)` ("Familia de Carolina A.", "Familia P."), nunca "Familia: ".
- Datos de la familia solo con el sitting (Paulina, 28/12/2026): una función de la base que devuelva dirección, chicos, teléfonos o ficha a
  la niñera filtra con `sitting_a_la_vista(s)` (hasta que lo cierra o 3 horas después del fin, o de la hora hasta la que se extendió: `ninera_extender_sitting`).
- La ficha de la familia (ficha.js, 28/12/2026): los chicos se editan uno por uno pero se guardan como texto en `chicos` ("Sofía, 3 años") y
  `alergias` ("Sofía: maní"), un renglón cada uno; lo que no se entiende queda en el cuadro de texto, nunca se adivina. Las casillas que
  arman otra llevan `data-dato`: el borrador no las guarda.
- Esqueleto de la app de niñeras (23/11/2026, rediseño PR 1, maqueta `docs/maquetas/app-ninera.html`): una sola barra
  abajo (`#barra-ninera`, base.js) fuera de `#app`, que `marcarRuta` muestra solo después de las puertas del arranque y en
  las rutas de `RUTAS_CON_BARRA` (#inicio, #mis-avisos, #chat, #guia, #perfil); una pantalla nueva que vive en la ruta de una
  pestaña pero va sola (la firma) llama a `ocultarBarraNinera()`. Los avisos son la campanita del inicio. El número de
  Mensajes y el puntito salen de `cargarContadoresNinera` (chat.js) y se actualizan con el canal `contadores-ninera`,
  abierto desde que pasa las puertas hasta cerrar sesión. Borde del iPhone: `viewport-fit=cover` y el CSS usa
  `--sa-top` / `--sa-bottom`, nunca `env()` directo (así los tests simulan el notch). El Perfil (`#perfil`, perfil.js)
  reemplaza "Mi perfil" y "Mi cuenta": cada parte (`#perfil/<parte>`) guarda solo lo suyo con `ninera_guardar_perfil` y
  manda lo demás como estaba; las zonas, solo las que son un grupo (`zonasParaGuardarNinera`). Cambiar la contraseña no
  pide la actual (`auth.updateUser`); si Auth pide reautenticarse, se le dice que pida un link nuevo. Una pantalla que lee
  antes de pintar toma su turno (`tomarTurnoNinera`, base.js): si mientras carga se toca otra pestaña, gana la última.
  Un formulario también lo toma al guardar y termina con `terminarGuardadoNinera`: si ya salió de ahí, solo avisa y no le saca la
  pantalla (borraba lo escrito en el chat). `pintar()` siempre deja la pantalla arriba de todo.
- Avisos obligatorios en la app de niñeras (31/10/2026): "Activa los avisos" sin "Ahora no", y sale cada vez que
  entra con los avisos apagados. Con el permiso bloqueado, pantalla con los pasos de Ajustes y "Ya los activé".
  "Seguir sin avisos" solo en esa pantalla o tras una activación fallida (red, base): pasa al inicio con el aviso
  rojo fijo. Vale hasta cerrar sesión o recargar (`avisosSalteadosEstaVez`, en memoria, se reinicia al cerrar sesión).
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
- Cuentas sueltas y links (27/12/2026, migración `20261228_cuentas_sueltas`): `ninera-cuenta` marca el link antes de tocar la cuenta y lo
  suelta si algo falla (`soltar_invitacion_ninera`, que no revive uno viejo). Antes de crear o cambiar la cuenta libera el celular
  (`liberar_mail_ninera` borra la cuenta sin ficha; si es de otra niñera, 409 `celular_en_uso`). Al cambiar la contraseña, Auth cierra las
  sesiones y la función borra los dispositivos: al entrar, la app borra su marca `pb-ninera-push-guardado` y los vuelve a guardar. Eliminar la ficha
  borra la cuenta (trigger `ninieras_borrar_cuenta`).
- Push y niñeras (26/10/2026): `push_subscriptions.user_id` identifica los dispositivos de niñeras
  (política `push_propias`); `enviar-push-urgentes` V11 manda solo a las filas con `user_id` nulo
  (admins). Los avisos a niñeras van por la cola de la etapa 3.
- Lo escrito sin enviar (27/12/2026): un formulario largo llama a `cuidarLoEscritoNinera(que)` (base.js) después de `pintar`, y a
  `borrarBorradorNinera(que)` cuando la base lo guardó. Un valor que pone el código avisa con un evento `input`. Las fotos no se guardan.
- El inicio al día (28/12/2026): al volver a la app, o con un push y la app abierta (`sw.js` manda 'aviso-nuevo'), `refrescarInicioNinera`
  (inicio.js) relee sin tocar lo que está a la vista si falla; si cambió el día, pinta todo. Una lectura nueva del inicio acepta `{ silencioso }`.
- Lo de anoche que sigue (`sigueDeAyerNinera`, dia.js) se trata como de hoy hasta 3 horas después del fin previsto o extendido (sin hora de fin, hasta las 6).
- Lo que se repite arriba (28/12/2026, base.js): una pantalla que se abre desde otra empieza con `htmlArribaNinera(titulo, volver, nombre)`
  (la flecha queda fija; nada de "Volver" al final) y una que va sola, con `htmlPuertaNinera()`. Una contraseña, `htmlClaveNinera`. Lo que
  falta en un formulario largo, `marcarFaltaNinera(campo, texto)` además del aviso. Una sección del inicio que falla se envuelve en
  `.falla-inicio`: con dos o más, el inicio muestra un solo aviso (`juntarFallasInicio`).
- Decidido por Paulina (28/12/2026), no volver atrás sin preguntarle: el inicio va en este orden: próximos sittings (tres a la vista), pedidos,
  y después guía, carsitting y temporada; el chat queda fijo (se desliza solo la lista; `fijarPantallaChat` lo ajusta al teclado) y no
  tiene mensajes predeterminados; en la guía, "Es una emergencia" son solo los dos teléfonos y "Antes de ir" va arriba de "Por edad".
