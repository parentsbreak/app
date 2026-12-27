# App de niñeras, PR 1: el esqueleto. Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** barra fija abajo (Inicio, Mensajes, Guía, Perfil), campanita de avisos en el inicio, contadores en vivo y un Perfil
nuevo que junta "Mi perfil" y "Mi cuenta".

**Architecture:** una sola `<nav id="barra-ninera">` fuera de `#app`, creada por `base.js` y mostrada según la ruta
(`marcarRuta` llama a `actualizarBarraNinera`). Los contadores viven en `chat.js` con un canal de Realtime propio
mientras haya sesión. El Perfil (`perfil.js`) es una lista de filas; cada fila abre una pantalla chica que guarda solo
lo suyo con la misma RPC de siempre.

**Tech Stack:** JS clásico sin build, Supabase (RPC, Realtime, Auth), Playwright contra el simulador.

**Spec:** `docs/superpowers/specs/2026-11-23-ninera-esqueleto-design.md` (maqueta: `docs/maquetas/app-ninera.html`).

## Global Constraints
- Sin migración, sin datos, sin Edge Functions. Sin archivos JS nuevos ni cambios de orden de carga.
- Textos en "tú"; sin "·"; sin emojis nuevos (✓ y ✕ permitidos); sin MAYÚSCULAS en etiquetas; nunca montos.
- Tokens: coral `#DF8386` (--clay), periwinkle `#757CBB` (--accent), Baloo 2 títulos, Inter texto, fondo claro siempre.
- Íconos: SVG de línea propios (`stroke="currentColor"`, sin relleno), los de la maqueta.
- Todo dato que va a innerHTML pasa por `escaparHtml`, a un handler por `argJs`, a un src por `urlSegura`.
- Botón que escribe en la base: `conGuardado(this, ()=>...)`.
- Safe-area por variables: `--sa-top: env(safe-area-inset-top, 0px)` y `--sa-bottom: env(safe-area-inset-bottom, 0px)`
  en `:root`; el CSS usa solo las variables (así un test simula el notch pisándolas).
- Funciones globales nuevas: nombre único en las dos puertas (`tests/estatico.spec.js`).

## Review Focus
1. Nombre largo (40 letras) o celular raro en la tarjeta del Perfil y en "Hola, ...": sin desborde a 375 px.
   → test en la Tarea 4.
2. Zona cargada en el panel que no es un grupo de `zona_grupos` ("Pocitos/Centro viejo"): guardar Servicios o Cobro
   no puede fallar por eso. → test de `zonasParaGuardarNinera` y del guardado en la Tarea 4.
3. Cerrar sesión con el canal de contadores abierto y entrar con otra cuenta: el canal se cierra y el nuevo filtra
   por la niñera nueva. → test en la Tarea 3.
4. Modal abierto (detalle de un sitting) y toasts con la barra a la vista: el modal la tapa y el toast queda encima de
   ella. → test en la Tarea 2.
5. Lo último de una pantalla larga (inicio con 3 pedidos y sittings) se puede ver entero arriba de la barra con el
   notch simulado. → test en la Tarea 2.

---

### Task 1: safe-area y notch simulado

**Files:**
- Modify: `ninera/index.html` (viewport con `viewport-fit=cover`), `ninera/estilos.css` (`:root` y paddings)
- Modify: `tests/support/app.js` (opción `notch` de `abrirAppNinera`)
- Test: `tests/ninera-esqueleto.spec.js` (nuevo)
- Add: `docs/maquetas/app-ninera.html` (ya está, sin commitear)

**Interfaces:**
- Produces: `abrirAppNinera(page, { notch: true })` → antes de pintar pisa `--sa-top: 47px` y `--sa-bottom: 34px` en
  `document.documentElement` (addInitScript + estilo inyectado).
- Produces: variables CSS `--sa-top`, `--sa-bottom` usadas por las Tareas 2 y 4.

- [ ] **Step 1: test** `arriba nada queda debajo de la hora: con notch, el primer elemento de cada pantalla empieza en 47 px o más`
  recorre login, `#instalar`, `#avisos`, inicio, `#chat`, `#mis-avisos`, `#guia`, `#perfil` y la pantalla de carga; para
  cada una `expect(primerHijoVisible.getBoundingClientRect().top).toBeGreaterThanOrEqual(47)`; sin notch, el inicio
  sigue arrancando arriba (< 47).
- [ ] **Step 2:** correr `PUERTO_TESTS=4191 npx playwright test tests/ninera-esqueleto.spec.js`: falla.
- [ ] **Step 3:** viewport-fit, variables y `padding-top: calc(<lo de hoy> + var(--sa-top))` en `.pantalla`,
  `.pantalla-mensaje`, `.pantalla-chat`, `.pantallacarga`, `.confirmoverlay`; `.toaststack` en el celular con
  `bottom: calc(14px + var(--sa-bottom))`.
- [ ] **Step 4:** el test pasa; `npm run test:static` pasa.
- [ ] **Step 5:** commit (con la maqueta).

### Task 2: la barra de abajo y la cabecera del inicio

**Files:**
- Modify: `ninera/js/base.js` (barra), `ninera/js/inicio.js` (cabecera con campanita, sin pie ni accesos),
  `ninera/js/chat.js` (sin `htmlAccesosInicio`; chat sin "Volver"; foco del cuadro), `ninera/js/guia.js` (índice sin
  "Volver"; firma esconde la barra), `ninera/js/perfil.js` (la primera vez esconde la barra), `ninera/js/arranque.js`
  (al cerrar sesión, barra escondida), `ninera/estilos.css`
- Test: `tests/ninera-esqueleto.spec.js`

**Interfaces:**
- Produces (base.js):
  - `RUTAS_CON_BARRA = { '#inicio': 'inicio', '#mis-avisos': 'inicio', '#chat': 'mensajes', '#guia': 'guia', '#perfil': 'perfil' }`
  - `actualizarBarraNinera()`: crea la nav la primera vez (`document.body.appendChild`), la muestra si
    `puertasPasadasNinera` y la ruta está en el mapa, marca `aria-current="page"` en su pestaña, esconde Mensajes si
    `chatNineraSinMigrar === true` y Guía si `guiaNineraSinMigrar`, y pone/quita `body.con-barra`. La llama `marcarRuta`.
  - `ocultarBarraNinera()`: la esconde para la pantalla actual (la firma, la primera vez del perfil).
  - Cada pestaña: `<button type="button" class="tab" data-tab="inicio|mensajes|guia|perfil" onclick="irA('#...')">`
    con su SVG y el texto; Mensajes con `<span class="tab-numero" hidden>` (lo llena la Tarea 3).
- Produces (inicio.js): cabecera `<header class="cabecera-inicio">` con `h1` "Hola, X", `p.fecha-hoy`
  ("Lunes 23 de noviembre", de `todayISO()`, `fechaLargaNinera(iso)`) y
  `<button id="inicio-campanita" class="campanita" aria-label="Avisos" onclick="irA('#mis-avisos')">` con
  `<span class="campanita-punto" hidden>`. Sin campanita si `chatNineraSinMigrar === true`.
- CSS: `.barra-ninera` fija abajo, `padding-bottom: var(--sa-bottom)`, z-index 40 (debajo de la carga 50, los toasts
  200 y los modales 300); `body.con-barra #app{padding-bottom: calc(64px + var(--sa-bottom))}`; el toast con barra
  sube por encima; `.pantalla-chat` con barra mide `100dvh - 64px - var(--sa-bottom)`; `body.escribiendo` esconde la barra.

- [ ] **Step 1: tests**
  - `barra en Inicio, Mensajes, Guía, Perfil y Avisos, con la pestaña marcada` (por ruta: `aria-current`).
  - `sin barra en login, instalar, avisos, perfil de la primera vez, firma, cierre, carsitting, temporada, ficha y cuenta inactiva`.
  - `las pestañas llevan a su pantalla` (hash y título), y en el chat no hay "Volver".
  - `en el chat, escribir esconde la barra y salir del cuadro la vuelve a mostrar`.
  - `sin la migración del chat: sin Mensajes ni campanita; sin la de la guía: sin Guía; Perfil siempre`.
  - `inicio: "Hola, Ana", la fecha larga de hoy y la campanita arriba a la derecha; sin "Mi perfil", "La guía",
    "Mi cuenta" ni los botones Mensajes / Avisos`.
  - Review Focus 4: `el detalle de un sitting tapa la barra y el toast queda arriba de ella` (elementFromPoint en el
    centro de la barra es del modal; el borde de abajo del toast <= el de arriba de la barra).
  - Review Focus 5: `con notch, 3 pedidos y sittings, el último elemento del inicio se ve entero arriba de la barra`
    (scroll al final; bottom del último <= top de la barra).
- [ ] **Step 2:** correr: fallan.
- [ ] **Step 3:** implementar según las interfaces.
- [ ] **Step 4:** pasan; `npm run test:static`.
- [ ] **Step 5:** commit.

### Task 3: contadores en vivo

**Files:**
- Modify: `ninera/js/chat.js`, `ninera/js/arranque.js` (abrir el canal al pasar las puertas), `ninera/js/cuenta.js`
  (cerrarlo al cerrar sesión), `ninera/js/inicio.js` (llamar al conteo)
- Test: `tests/ninera-esqueleto.spec.js`

**Interfaces:**
- Produces (chat.js), reemplazan a `cargarContadoresInicio` / `htmlAccesosInicio` / `pintarContadorNinera`:
  - `cargarContadoresNinera(): Promise<void>`: las mismas dos consultas de hoy (chat del equipo sin leer; avisos sin
    leer sin `tipo='chat'`); pinta el número en la pestaña (`99+` arriba de 99, " sin leer" para lector) y el
    puntito de la campanita si está en pantalla. 'sin_migrar' → `chatNineraSinMigrar = true` y `actualizarBarraNinera()`.
  - `abrirCanalContadoresNinera()`: canal `contadores-ninera` con `postgres_changes` `*` en `chat_mensajes`
    (`ninera_id=eq.<id>`) y en `avisos` (`para_ninera_id=eq.<id>`); cada evento recuenta con 300 ms de espera. Si ya hay
    uno para el mismo id, no abre otro.
  - `cerrarCanalContadoresNinera()`: lo quita.
  - Recuenta también al volver a la app (`visibilitychange`) y después de `marcarChatLeidoNinera` /
    `marcarAvisosLeidosNinera` bien guardados.

- [ ] **Step 1: tests**
  - `la pestaña Mensajes con el número y la campanita con puntito; sin avisos de chat en el puntito`.
  - `llega un mensaje del equipo por Realtime: el número sube solo, en cualquier pantalla con barra` (esperar el canal
    `realtime:contadores-ninera` joined; `estado.emitirRealtime('chat_mensajes', 'INSERT', ...)` + agregar la fila a la base).
  - `llega un aviso: aparece el puntito sin recargar`; `leer el chat y los avisos los apaga`.
  - `sin conexión al contar: la barra igual, sin número ni puntito`.
  - Review Focus 3: `cerrar sesión quita el canal; otra niñera que entra recibe solo lo suyo`.
- [ ] **Step 2:** fallan. **Step 3:** implementar. **Step 4:** pasan. **Step 5:** commit.

### Task 4: Perfil

**Files:**
- Modify: `ninera/js/perfil.js`, `ninera/js/base.js` (rutas `#perfil` y `#perfil/<parte>` en `irA` y en el hashchange
  de `chat.js`), `ninera/estilos.css`
- Test: `tests/ninera-esqueleto.spec.js` (tarjeta, filas, papeles) y `tests/ninera-perfil.spec.js` (ediciones)

**Interfaces:**
- Produces (perfil.js):
  - `pantallaPerfilNinera()` (ruta `#perfil`): lee `cargarPerfilNinera()` y, en paralelo con `Promise.allSettled`,
    `cargarEstadoGuia()` y, si el tipo es 'Traslados' o 'Ambas', `leerCarsittingNinera()`. Pinta:
    - tarjeta `.perfil-yo`: avatar (img de `foto` con `urlSegura`, que si no carga cae en las iniciales) o
      `inicialesNinera(nombre)` (dos letras, en mayúscula), nombre y celular; se toca para `#perfil/foto`.
    - grupo "Mi trabajo": Servicios (texto de `SERVICIOS_NINERA`), Zonas (`zona` con comas), Cobro (primera cuenta y
      "y N más"; vacío: "Sin cargar") → `#perfil/servicios`, `#perfil/zonas`, `#perfil/cobro`.
    - grupo "Papeles": Guía (`textoGuiaPerfil(e)`: con la firma vigente "Firmada hasta el dd/mm/aaaa" y "Al día";
      sin firma, el título de `avisoGuiaNinera`) → `#guia`; RCP (si el perfil trae `rcp_presencial`) → `#perfil/rcp`;
      Carsitting (solo con traslados y sin migrar = no) → `#carsitting`, con "Falta completar", "Hay que corregir",
      "En revisión" o "Aprobado".
    - grupo "Cuenta": lo arma la Tarea 5 (`htmlGrupoCuentaNinera(estadoAvisos)`).
    - Sin la migración de la etapa 2: tarjeta con el nombre de la cuenta y el grupo Cuenta.
    - Si falla la lectura del perfil: aviso con "Reintentar" en la pantalla (no toast y vuelta al inicio).
  - `pantallaEditarPerfilNinera(parte)` con `parte` en 'servicios' | 'zonas' | 'cobro' | 'foto' | 'rcp' (ruta
    `#perfil/<parte>`, sin barra, "Volver" arriba que va a `#perfil`). Reusa los campos de hoy de `pantallaPerfil`.
  - `zonasParaGuardarNinera(zonaTexto, zonas): string[]`: los segmentos de `zona` (separados por '/') que son un grupo
    de `zonas`, con el nombre del grupo, sin repetir, en orden. Pura.
  - `guardarParteNinera(parte)`: arma `{ p_tipo, p_zonas, p_cuenta, p_foto_ruta }` con lo editado y el resto del
    perfil cargado (zonas por `zonasParaGuardarNinera`); si faltan tipo o zonas para mandar, avisa "Antes elige tus
    servicios." / "Antes elige al menos una zona en Zonas."; 'rcp' llama solo a `guardarRcpPerfil`. Éxito: toast y
    vuelve a `#perfil`.
  - `abrirMiPerfil` desaparece; "Ir a Mi perfil" de la guía pasa a "Ir a Perfil" (`irA('#perfil')`).
  - `pantallaPerfil('primera', perfil)` queda igual y esconde la barra.

- [ ] **Step 1: tests**
  - `Perfil: tarjeta con la foto aprobada o las iniciales, nombre y celular; los tres grupos con su estado`.
  - `la foto que no carga muestra las iniciales`.
  - Review Focus 1: `nombre de 40 letras y celular largo a 375 px: nada sale del ancho`.
  - `Papeles: guía firmada con la fecha y "Al día", guía pendiente, RCP, carsitting según el estado, sin carsitting
    si solo hace sittings`.
  - `cada fila abre su pantalla, sin barra, y "Volver" vuelve al Perfil`.
  - `editar Servicios manda las zonas y la cuenta como estaban` (cuerpo exacto de `ninera_guardar_perfil`).
  - Review Focus 2: `zona con un segmento que no es un grupo: guardar Servicios manda solo los grupos y no falla`;
    unidad de `zonasParaGuardarNinera` (tildes, mayúsculas, repetidos, vacío).
  - `Zonas, Cobro, Foto y RCP guardan lo suyo; fallas de la base dejan lo escrito y el aviso; doble toque, una sola llamada`.
  - `falla al leer el perfil: aviso y Reintentar`; `base sin migrar etapa 2: tarjeta y Cuenta`; `sin montos`.
- [ ] **Step 2:** fallan. **Step 3:** implementar. **Step 4:** pasan. **Step 5:** commit.

### Task 5: Cuenta (avisos, contraseña, cerrar sesión)

**Files:**
- Modify: `ninera/js/perfil.js` (grupo y pantalla de contraseña), `ninera/js/cuenta.js` (`abrirMiCuentaNinera` se va)
- Modify: `tests/support/app.js` (`PUT /auth/v1/user` pasa por `estado.fallar` y se anota en `estado.escrituras`)
- Test: `tests/ninera-esqueleto.spec.js`

**Interfaces:**
- Produces:
  - `estadoAvisosNinera(): Promise<'activados'|'apagados'|'bloqueados'|'sin_instalar'|'no_soporta'>`.
  - `htmlGrupoCuentaNinera(estado)`: Avisos ("Activados" en verde; "Apagados" + "Activarlos" →
    `conGuardado(this, ()=>activarAvisosNinera('#perfil'))`; "Bloqueados" + "Ver los pasos" → `pantallaAvisosBloqueados()`;
    "Instala la app para recibirlos" + "Ver cómo" → `irA('#instalar')`), "Cambiar contraseña" → `#perfil/contrasena`,
    "Cerrar sesión" → `conGuardado(this, ()=>cerrarSesionNinera())`.
  - `pantallaContrasenaNinera()` y `guardarContrasenaNinera()`: dos campos `type=password` con
    `autocomplete="new-password"`; mínimo 8 sin contar blancos ("Mínimo 8 letras o números."), "Las contraseñas no
    coinciden."; `sbn.auth.updateUser({ password })`. Errores: código `reauthentication_needed` o
    `reauthentication_not_valid` → "Por seguridad no podemos cambiarla desde aquí. Pídele al equipo un link nuevo para
    cambiar tu contraseña."; `same_password` → "Es la misma contraseña que ya tienes."; `weak_password` → "Esa
    contraseña no sirve. Prueba con otra de 8 letras o números o más."; otro / red → "No pudimos cambiar tu
    contraseña. Revisa tu conexión a internet y vuelve a intentar." Éxito: toast "Listo, cambiaste tu contraseña." y
    vuelve a `#perfil`.
  - Los botones "Ya los activé" / "Seguir sin avisos" de los pasos, abiertos desde el Perfil, vuelven al Perfil.

- [ ] **Step 1: tests**: los cuatro estados de avisos (PushManager borrado, permiso 'denied', 'granted' sin
  suscripción, instalada y suscripta), contraseña (cuerpo exacto del PUT, cortas, distintas, reautenticación,
  misma, red, doble toque), cerrar sesión desde el Perfil (logout `scope=local`, login a la vista, barra escondida).
- [ ] **Step 2:** fallan. **Step 3:** implementar. **Step 4:** pasan. **Step 5:** commit.

### Task 6: tests que se mueven, docs y capturas

**Files:**
- Modify: `tests/ninera-{chat,cuenta,perfil,guia,carsitting,sittings,seleccionada,pedido,temporada,juegos}.spec.js`
  (cambian solo los caminos: "Mi perfil" → pestaña Perfil + fila; "Mi cuenta" → Perfil > Cerrar sesión;
  `#inicio-boton-guia` → pestaña Guía; `#inicio-accesos` → pestaña Mensajes / campanita; ninguna aserción se borra).
- Modify: `CLAUDE.md` (tests nuevos, convención de la barra y de `--sa-top`), `docs/fase1/prueba-iphone.md` (barra,
  notch y teclado del chat en un iPhone real).
- Create: `docs/capturas/ninera-esqueleto/` (inicio, chat, avisos, guía, perfil, cada edición, contraseña, login con
  notch, a 375 y 390 px; datos raros: nombre largo, sin pedidos, 3 pedidos, sitting que cruza la medianoche).

- [ ] **Step 1:** adaptar y correr todos los `tests/ninera-*.spec.js` y `npm run test:static`.
- [ ] **Step 2:** script de capturas (en el scratchpad, con `abrirAppNinera`), mirar cada una y corregir.
- [ ] **Step 3:** releer el diff entero; commit; PR con la lista de capturas. No se mergea: lo revisa el orquestador.
