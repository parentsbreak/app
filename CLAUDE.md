# Parents Break: sistema operativo

Sistema real de Parents Break (cuidado infantil y traslados, Montevideo). Lo usan todos los
días sus dueñas, Paulina y Delfina. Desarrollador: Diego. Cualquier bug llega a producción y
a las familias y niñeras. Son tres administradoras: Paulina, Delfina y Fede (socia, con cuenta
propia; además hace sittings como niñera).

Antes de empezar cualquier tarea leé "Para qué es esto", "Cómo trabajamos", "Worktrees",
"Datos sensibles" y "Calidad": valen para todas las sesiones y todos los worktrees.

## Para qué es esto
El objetivo es facilitarles la vida a Paulina y Delfina y automatizar todo lo posible. El
sistema empezó como una herramienta para registrar; lo que buscamos ahora es que diga qué
hacer, que haga solo lo repetitivo y que les saque trabajo manual antes de que pase el
sitting. La pregunta guía: si una de ellas se va tres semanas, ¿el negocio sigue con el
sistema o se para?
- En cada tarea, preferí la versión que les ahorra pasos: que se precargue, que se calcule
  sola, que avise a tiempo, que se haga en un toque desde el celular.
- Si ves algo que se podría automatizar o un paso manual que sobra, proponelo en una línea
  al final del reporte. No lo construyas sin el OK de Diego.
- Lo que sale hacia familias o niñeras (mensajes, cobros, recordatorios) pasa por una
  confirmación de ellas, salvo que decidan lo contrario para ese caso puntual.
- Lo usan sobre todo desde el iPhone: pensá cada pantalla primero para el celular.
- Siempre con fondo blanco, nunca modo oscuro (21/10/2026), aunque el celular o la compu estén
  en oscuro: `color-scheme: only light` en `index.html`. Nada de colores para `prefers-color-scheme: dark`.

## Stack
- HTML/CSS/JS vanilla, sin build ni framework. GitHub Pages publica desde `main` en
  `https://parentsbreak.github.io/app/` (niñeras en `/app/ninera/`), desde la mudanza del 27/10/2026
  (antes `diegomarin28.github.io/sistema-parents-break`; el plan está en `docs/mudanza-pages.md`).
- `index.html` = head + CSS + `<div id="app">` (con la pantalla de carga inicial) + scripts.
  Todo el HTML de la app lo genera JS. supabase-js se carga de `vendor/`, justo antes de comun.js.
- App de niñeras (fase 1, 26/10/2026): segunda puerta en `ninera/` (`index.html`, `estilos.css`,
  `manifest.json`, `sw.js` con alcance `ninera/`, `js/`). Comparte `js/comun.js` con el panel.
- Supabase (proyecto "Parents-break", ref `wvewzamdohrpfhpccvcz`): Postgres + Auth (contraseña
  y passkeys) + RLS + Realtime + Storage + Edge Functions.
- Acceso (11/10/2026): el registro público está apagado y las políticas RLS solo dejan entrar a
  las cuentas de `usuarias_autorizadas` (activas), con `(select public.es_usuaria_autorizada())`.
  Una política nueva usa eso, nunca "authenticated" a secas. Sumar o sacar a alguien es un
  insert/update en esa tabla (por id, con OK de Diego).
- PWA: `manifest.json` + `sw.js`. El service worker solo maneja push y notificationclick: NO
  hay modo offline (no tiene listener de fetch). Agregar offline es un pendiente aparte.
  En iPhone, la pantalla de inicio de la app instalada son las `splash/*.png` (una por tamaño
  de pantalla, `apple-touch-startup-image`); si cambia el logo, `node scripts/splash-ios.js`.
- Estructura de la base (sin datos): `supabase/schema.sql`. Si un PR cambia la estructura,
  actualizarlo en el mismo PR.

## Scripts y orden de carga (index.html y ninera/index.html)
16 archivos en `js/`: comun → core → auth → app-shell → finanzas → juguetes → agenda → contratos →
marketing → postulantes → ninieras → familias → sittings → intermediaciones → pedidos → bootstrap
(último).
- `ninera/index.html`: `../vendor/supabase-js` → `../js/comun.js` → `js/base.js` → `cuenta` →
  `perfil` → `inicio` → `chat` → `temporada` → `pedido` → `guia` → `dia` → `ficha` → `carsitting` → `juegos` → `para-sitting` → `arranque` (último). Cada etapa de la fase 1 suma su archivo antes de `arranque.js`.
  `tests/support/fuentes.js` tiene los dos órdenes (`ORDEN_SCRIPTS`, `ORDEN_SCRIPTS_NINERA`).
- `js/comun.js` (26/10/2026): lo que usan las dos puertas, sacado de core.js: `SUPABASE_URL` /
  `SUPABASE_KEY`, escape, fechas (`todayISO()`, `currentMonthStr()`, `sumarDiasISO()`...),
  `normaliza`, `calcularEdad`, `toast`, `conGuardado`, `sbGuardar`, `copiarAlPortapapeles`. El
  cliente `sb` lo crea cada puerta (core.js en el panel).
- Versión de los archivos (27/12/2026): después de tocar `js/`, `ninera/js/` o `ninera/estilos.css`, `npm run versionar`
  (actualiza el `?v=` en las dos páginas; `estatico.spec.js` avisa si falta). Un conflicto solo de versiones se resuelve corriéndolo.
- Son scripts clásicos, NO `type="module"`: hay ~335 handlers inline (onclick, onchange,
  oninput...) dentro del HTML que arma el JS, y llaman funciones globales por nombre.
- Utilidades que viven fuera de lugar y se usan desde otros archivos: `renderModulo()` y la
  capa Realtime están en `agenda.js`; `shiftMes()` y `monthLabel()` están en `sittings.js`.
  Solo se pueden llamar en tiempo de ejecución, nunca desde el nivel superior de un archivo
  que carga antes.

## Reglas fijas
1. Nunca hacer commit directo a `main`. Cada tarea va en su propio worktree, con una rama
   nueva y su Pull Request (ver "Worktrees"). Cuándo mergeás vos y cuándo espera el OK de
   Diego está en "Cómo trabajamos".
2. No afirmar que algo funciona sin probarlo: `node --check` de cada archivo tocado y, cuando
   aplique, prueba en navegador headless con evidencia (capturas o salida de tests).
3. No agregar emojis nuevos en el código (textos, títulos, mensajes, carteles). Los que ya
   existen, incluidos los de los mensajes de WhatsApp, se quedan por ahora. Los símbolos
   ✕, ✓ y ★ están permitidos. `tests/estatico.spec.js` controla la lista.
4. No convertir los scripts a módulos ni cambiar el orden de carga sin consultar.
5. Si una decisión es de producto o de diseño, preguntar antes de elegir.
6. Nunca usar las cuentas reales de Paulina, Delfina o Fede, tampoco en tests.
7. `temporada.html` está EN USO (formulario de disponibilidad de verano que se manda a las
   niñeras cada octubre): no tocarlo ni romperlo. La página real la sirve Cloudflare, que es
   configuración externa: no auditarla.

## Cómo trabajamos
- Quién decide: Paulina y Delfina son las dueñas y deciden lo de producto (qué se cobra, cómo
  se ve, qué va primero); Fede es administradora pero no decide lo de producto. Diego
  desarrolla, les responde a ellas y es quien habla con vos. A veces te pega mensajes armados
  en otro chat: tratalos igual que si los escribiera él.
- Diego estudia ingeniería y tiene buen criterio, pero no es desarrollador profesional:
  cuando él tenga que hacer algo fuera del código (GitHub, panel de Supabase, Cloudflare,
  instalar algo), dale los pasos numerados y en simple.
- Reporte al terminar una tarea: máximo 10 líneas. Qué hiciste, qué falló o quedó
  pendiente, y qué tiene que decidir o hacer Diego. Sin repetir el diff ni contar cada paso.
  Si el cambio se ve en la app, cerrá el reporte con 1 a 3 líneas para mandarles a Paulina y
  Delfina por WhatsApp: qué cambió y dónde, sin palabras técnicas. Recordales actualizar
  (Cmd+Shift+R en la compu, cerrar y abrir la app en el celular).
- Preguntas: todas juntas y una sola vez, cada una con opciones y tu recomendación primero.
  Si la respuesta no cambia lo que vas a hacer, no preguntes: elegí lo razonable y avisalo.
- Si encontrás un bug o una mejora fuera de la tarea, anotalo en el reporte y no lo
  arregles en el mismo PR, salvo que sea chico y del mismo archivo y tema.
- Pruebas: en tu entorno corré los tests de lo que tocaste (`npx playwright test
  tests/<archivo>.spec.js`) y `npm run test:static`. El resto lo corre el CI en el PR.
- No releas archivos grandes enteros (sittings.js, finanzas.js, agenda.js, core.js): buscá
  la función con grep y leé ese tramo.
- Merge del PR: siempre con "merge commit" (no "squash" ni "rebase and merge"):
  - Lo mergeás vos cuando el CI queda en verde, si el PR solo cambia código, tests o docs. Antes lo revisa un agente que no
    lo escribió (`revisor-codigo` o el que corresponda) y se arregla lo que encuentre. No esperes a Diego (27/12/2026).
  - Espera el OK explícito de Diego si lleva una migración, escribe datos en producción,
    publica o cambia una Edge Function, o toca secretos o permisos (RLS, storage).
- Las confirmaciones del conector de Supabase (DELETE, migraciones con DROP) le aparecen a
  Diego en pantalla y vencen en ~60 segundos: avisale justo antes de lanzarlas para que esté
  mirando. Si se cancela o vence, no reintentes en loop: pasale el SQL exacto para que lo
  corra él en el SQL Editor, y después verificá el resultado con una consulta de lectura.

## Agentes y skills del repo (27/12/2026)
- Skills en `.claude/skills/`: `pantalla-app`, `puerta-segura`, `migracion`, `arreglar-bug` y `cerrar-tarea`. Usá la que toque antes de empezar.
- Agentes en `.claude/agents/`, revisan y no editan: `revisor-codigo`, `revisor-permisos`, `probador`, `revisor-pantallas`
  (los que pida `cerrar-tarea`) y `control-final` (una vez por etapa, en beta). Diego aprobó que se usen (26/12/2026).
- `.claude/hooks/guardia.py` frena los push a main, los forzados, `git add .` y los archivos con claves. Si frena algo, seguí el
  camino que dice; no lo esquives. Lo prueba `tests/guardia.spec.js`.

## Worktrees
Forma de trabajo desde el 20/10/2026:
- Diego trabaja en el worktree principal (`main`), una tarea por vez, un chat por tarea. No
  crea worktrees aparte salvo que lo pida.
- Al empezar: actualizá main (`git pull`), creá la rama de la tarea y explicale a Diego en 3 a
  5 líneas simples qué vas a hacer, qué archivos tocás y si hay algo en producción. Arrancá sin esperar su OK, salvo en lo que lo necesita ("Cómo trabajamos").
- Al terminar: después del merge, volvé a main, actualizalo y cerrá con "Listo, mergeado" más
  el reporte de 10 líneas.

Si Diego pide trabajar con worktrees aparte (a veces con otra sesión tuya en paralelo en otro
worktree), la regla es: **un worktree = una tarea = una rama = un PR**.
- Al empezar: confirmá en qué rama estás (`git status`) y que salga del `main` actualizado
  (`git fetch origin` y, si está atrás, `git rebase origin/main` antes de tocar nada). Si el
  worktree está en `main`, creá la rama de la tarea antes del primer cambio.
- Nombre de la rama: `claude/<tarea-corta>` en minúsculas y con guiones (por ejemplo
  `claude/gastos-total`). Es la convención de todos los PRs anteriores.
- No uses una rama ya mergeada para una tarea nueva, aunque el worktree siga abierto: rama
  nueva desde `origin/main`.
- Trabajá solo dentro de tu worktree. No edites, borres ni hagas checkout en las carpetas de
  otros worktrees.
- Archivos compartidos: antes de cambiar `comun.js`, `core.js`, `sittings.js`, `finanzas.js`,
  `agenda.js`, `index.html`, `supabase/schema.sql` o este `CLAUDE.md`, mirá si hay otro PR
  abierto que los toque (`gh pr list` y `gh pr diff <n> --name-only`; si no tenés `gh`,
  `git fetch origin` y `git diff --name-only origin/main...origin/<rama>` para cada rama
  abierta). Si lo hay, avisale a Diego antes de seguir: dos tareas en paralelo sobre el
  mismo archivo terminan en conflicto.
- Tests con otro worktree trabajando (21/10/2026): Playwright reutiliza el servidor que ya esté
  en el puerto 4173, aunque sea el de otro worktree, y prueba el código de esa carpeta (o se corta
  a la mitad si el otro lo apaga). Corré con un puerto propio: `PUERTO_TESTS=4191 npx playwright test`.
- Migraciones en paralelo: el nombre lleva la fecha y una descripción única, así dos worktrees
  no generan el mismo archivo. Si al rebasar choca `schema.sql`, resolvelo vos dejando los dos
  cambios, y volvé a probar la migración.
- Antes de mergear, rebasá tu rama sobre `origin/main` si `main` avanzó, y esperá el CI de
  nuevo. Nunca `push --force` a `main`; en tu propia rama, solo `--force-with-lease`.
- Sesión larga: si la conversación se alarga o Diego abre un chat nuevo en el mismo worktree,
  el estado de la tarea tiene que estar en la descripción del PR (qué está hecho, qué falta,
  decisiones tomadas), no solo en la conversación. Actualizala cada vez que cerrás un tramo.
- Al terminar (PR mergeado): decile a Diego que ese worktree ya se puede borrar.
- Si aprendés algo que vale para todas las tareas (una regla, una trampa del código), sumalo
  a este archivo en el mismo PR, en la sección que corresponda y en pocas líneas.

## Datos sensibles
El repo es público: lo que entra al repo lo puede leer cualquiera.
- Nunca van al repo (código, tests, comentarios, commits, descripción del PR, este archivo):
  claves, tokens, secretos de webhook, cadenas de conexión, números de cuenta, mails,
  teléfonos, ni nombres o montos reales de familias, niñeras o candidatas.
- Dónde viven los secretos: Supabase (Edge Functions > Secrets, y la tabla `app_secrets`),
  los secrets de GitHub Actions del repo de backups, y datos de la empresa en `app_config`
  (por ejemplo la cuenta para transferir del PDF, 'cuenta_cobro'). El código los lee de ahí.
- Si para una tarea necesitás un dato sensible (un secreto, una cuenta, un dato personal
  real), frená y pedíselo a Diego diciendo cuál y para qué. Él decide cómo dártelo: lo carga
  él donde corresponde, o te lo pasa para que lo guardes directo en la base o en un secreto.
  Nunca lo escribas en un archivo del repo, ni de forma temporal.
- Archivos locales con datos reales (extractos, exportaciones, `.env`): solo en una carpeta
  fuera del repo o en una ignorada por `.gitignore`. Antes de cada commit revisá `git status`
  y `git diff --cached`.
- En tus reportes a Diego podés nombrar familias y niñeras (el chat no es público), pero si
  una herramienta te muestra un secreto, no lo copies al reporte.

## Base de producción
- **Esto es producción.** En la base real nunca se escriben datos de prueba: los tests corren
  solo contra el simulador.
- **El repo es público** (GitHub Pages publica desde `main`). En el repo, los tests, los
  comentarios, los commits y las descripciones de PR no van nombres, ids, cuentas,
  teléfonos ni montos reales de familias, niñeras o candidatas. Los datos de los tests son
  inventados ("Familia Prueba Uno", "Ana Ficticia", cuentas 0001234567...). Los extractos
  bancarios reales se usan solo en una carpeta temporal y nunca se commitean, ni recortados.
  Una migración que necesita tocar filas puntuales las nombra solo por id.
- Datos de práctica (26/10/2026): para probar la app de niñeras en producción una admin carga filas
  reales con "(práctica)" en el nombre (una niñera con el celular de Diego, una familia inventada).
  Un pedido de práctica se manda solo a la niñera de práctica (la pantalla avisa si hay una real
  tildada); sus sittings nunca se marcan cobrados ni pagados; al terminar la prueba Diego las borra
  con respaldo previo y su OK (`docs/fase1/decisiones.md` 4.17).
- Para diagnosticar se pueden LEER datos de producción (solo lectura).
- Escribir en producción solo para corregir datos rotos por un bug, y nunca desde tests:
  1. Primero mostrarle a Diego las filas afectadas, cómo quedan antes y después, y el SQL
     exacto.
  2. Antes de modificar, guardar una copia de esas filas (tabla de respaldo o archivo).
  3. Ejecutar recién cuando Diego diga OK explícitamente.
- Los cambios de estructura (migraciones) también se proponen primero y se aplican con OK.
  Van en `supabase/migraciones/AAAAMMDD_descripcion.sql` (en una transacción, con respaldo
  previo y compatibles con la app que está publicada), junto a un `..._DESHACER.sql`, y se
  reflejan en `supabase/schema.sql`. Se prueban antes en un Postgres local.

## Tests
```bash
npm ci
npx playwright install chromium   # una vez
npm test                          # todo
npm run test:static               # solo los chequeos estáticos (segundos)
```
- `tests/estatico.spec.js`: `node --check`, orden de scripts de las dos puertas, globales duplicadas, emojis,
  redirección de temporada.html.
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
- `supabase/pruebas/pedidos_whatsapp.sql`: la tabla del pedido desde WhatsApp (estados, límites,
  política), `precio_sitting()` con casos a mano y el tope diario (`reservar_llamada_pedido`: la
  101 no pasa, lo de ayer no cuenta). `supabase/functions/pedido-whatsapp/ticket_test.ts`: la Edge
  Function con el modelo simulado, tope y techo de tokens incluidos (Deno, desde una copia fuera
  del repo: `npx deno@2 test --allow-env <copia>/pedido-whatsapp/`).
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
- `tests/ninieras-lista.spec.js`: lista de Niñeras por fecha de entrevista (sin entrevista al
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
  sin la tabla, doble toque y escape. `tests/precio-ninera-ficha.spec.js`: "Precio por niñera" en la ficha de la
  familia (agregar con precarga, par repetido, editar y borrar con otra admin, previstos, Realtime) y "Precio
  por familia" en la de la niñera. En la base: `supabase/pruebas/precios_ninera_familia.sql`, y los fijos con
  precio de niñera en `fijos_automaticos.sql` y `paridad_plata.sql`.
- `tests/ninera-cuenta.spec.js`: puerta de niñeras (`ninera/`): el simulador, invitación (bienvenida,
  errores de la función, link para cambiar la contraseña), login con el celular escrito de cualquier
  forma, instalar, avisos obligatorios (sale cada vez que entra con los avisos apagados, permiso bloqueado
  con los pasos y "Ya los activé", "Seguir sin avisos"), inicio vacío, sesiones separadas de las dos
  puertas, cuenta inactiva, que no se vean montos, 390 y 1280 px.
- `tests/ninera-temporada.spec.js` (31/10/2026): tarjeta del inicio (sin cargar, al día, fuera de
  setiembre a marzo) y pantalla `#temporada` (precarga, atajo, "Otro" con y sin texto, resto del año, guardar con
  el cuerpo exacto de la RPC, falla, sin conexión, doble toque, `#temporada` desde un push, sin montos, 390 y
  1280 px). `abrirAppNinera(..., { baseSinMigrar: 'etapa9' })` simula la base sin la migración de la etapa 9
  (solo faltan sus dos RPC; lo de las etapas 2 y 3 anda).
- `tests/ninera-guia.spec.js` (02/11/2026, etapa 4): la guía en la app de niñeras: tarjeta del inicio (nueva, con plazo, "Seguir",
  "Ya leíste todo", gracia y vencida, al día), el índice por grupo, "Ya lo leí" (cuerpo exacto, la siguiente, falla, doble toque),
  las 48 lecciones pintadas sin nada que se ejecute, el repaso (mal, bien, falla), la firma con el dedo (faltas, subida y RPC exactas,
  falla al subir o al firmar, doble toque, "Borrar"), `#guia` desde un push, base sin migrar 'etapa4', RCP en el Perfil y 390 px.
  `tests/guia-panel.spec.js`: "Elegir niñeras" (marca sin casilla, `ninera_sin_guia` al mandar, aviso en "Asignar"), "Asignar" de
  "Pedidos en curso", la marca "Sin guía" de la lista y las filas "Guía" y "RCP presencial" de la ficha (links firmados, escape,
  base sin migrar, 390 px). El simulador (`tests/support/rpc-guia.js`) tiene la misma regla que `guia_estado`; sin `guia_firmas` en
  los datos, toda niñera con app tiene la guía firmada (así los tests de antes no cambian): un test de la guía pasa `guia_firmas: []`.
  `abrirApp` / `abrirAppNinera(..., { baseSinMigrar: 'etapa4' })`: sin la migración de la guía (la 6 sin migrar también la saca).
  En la base: `supabase/pruebas/fase1_guia.sql` y el DESHACER con datos en `supabase/pruebas/deshacer/20261105_guia*.sql`.
  `tests/estatico.spec.js` controla `ninera/guia/contenido.json` (11 módulos, 48 lecciones, `b2` en Bebés, nada que se ejecute) y
  que las lecciones obligatorias de la base sean las del JSON.
- `tests/ninera-dia.spec.js` (02/11/2026, etapa 7): la tarjeta del día en el inicio de la niñera (desde 3 horas antes, "Estoy saliendo",
  "Voy a llegar tarde" con la demora, los problemas al llegar, "Ya entré", fijos con solo "Ya entré", el de ayer sin cerrar, fallas, doble
  toque) y el cierre (`#sitting/<id>/cierre`: la hora precargada y la diferencia, "Se extendió el sitting", gasto con monto, "¿En qué?" y
  foto, cuerpos exactos, medianoche, errores de la base, link del aviso, base sin migrar 'etapa7', escape, sin montos, 390 px).
  `tests/cierre-ninera.spec.js`: el cierre de la niñera en "Cierre de los fijos" ("Sí, terminó [su hora]" con la tarifa, gasto con "¿Quién
  lo paga?", "Ver comprobante", dos admins, cobrado mientras tanto, gasto que falla, precio a mano, "Otra hora", fijo, escape, sin migrar,
  390 px), "Sitting en curso" en Hoy (tarde, no marcó que llegó, fijo, ya entró, `?ir=hoy&sitting=`), "Lo que dijeron las niñeras",
  `preferirOtros` y las preferencias. El simulador: `tests/support/rpc-dia.js` (la misma regla que la base) y
  `abrirApp` / `abrirAppNinera(..., { baseSinMigrar: 'etapa7' })` (sin las RPC ni las dos tablas; la 4 sin migrar también la saca).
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
- `tests/ninera-dia-traslado.spec.js` (03/11/2026, etapa 11b): la tarjeta del traslado en la app de niñeras (desde 3 horas antes, las zonas,
  "Estoy saliendo", "Voy a llegar tarde", "No están los chicos", "Ya los busqué", "Ya los dejé" que abre el cierre, el fijo, el de ayer) y el
  cierre sin hora (gasto con la foto, comentarios, cuerpos exactos, fallas, doble toque, link del aviso, base sin migrar 'etapa11b', escape,
  sin montos, 390 px) y "Cómo llegar" en la tarjeta (al origen y después al destino, sin dirección, "Próximos sittings" que falla, escape,
  390 px). `tests/cierre-traslado-panel.spec.js`: el cierre del traslado en "Cierre de los fijos" ("Revisado" sin tocar hora ni
  precio, "¿Quién lo paga?", dos admins, cobrado mientras tanto, doble toque, escape, 390 px) y "En curso" en Hoy (tarde, no están los
  chicos, no marcó que salió, fijo, sitting y traslado a la vez). `abrirApp` / `abrirAppNinera(..., { baseSinMigrar: 'etapa11b' })`: sin
  20261110_dia_traslados (la 11 sin migrar también la saca).
- `supabase/pruebas/fase1_traslados.sql` (03/11/2026, etapa 11): `enviar_pedido_app` con un traslado (origen, destino y zonas; solo a las
  que hacen traslados, con el carsitting aprobado y la guía; todo o nada; "Precio: $X por viaje"), lo que lee la niñera (zonas antes,
  direcciones solo confirmado, precio por viaje), "Puedo", el recordatorio, la elección, los avisos por día de un traslado (la hora de
  salida, "Ya no vas", cancelado), 24 h y 1 h sin lo demás, los fijos de traslado aparte de los de sitting y `solo_practica`.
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
  migrar 'etapa8', 390 px) y los cambios de horario (la tarjeta, "Ok" / "A esa hora no puedo" con el aviso al equipo, un fijo,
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
- `tests/ninera-sittings.spec.js`: "Próximos sittings" en el inicio de la niñera (sin montos, dirección solo
  confirmado, "Cómo llegar", `.ics`, sitting que cruza la medianoche, familia sin hijos cargados, base sin migrar).
- `tests/foto-propuesta.spec.js`: ficha de la niñera en el panel: "Perfil completado en la app", foto
  propuesta con "Usar como foto del CV" / "Descartar" (condicionados a `foto_propuesta_en`, fallas, 390 px).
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
- `supabase/pruebas/fase1_pedidos.sql` (02/11/2026): `enviar_pedido_app` (todo o nada, práctica, `sin_chicos`, `cerrado`),
  `ninera_mis_pedidos` (nunca familia, dirección ni cobro), `responder_pedido`, `ninera_marcar_no_disponible`, `sugeridas_datos`,
  el trigger del aviso y la ida y vuelta de la migración. La prueba del DESHACER con datos (respaldos de lo mandado, los días,
  "No acepta nuevas" y la niñera pedida) está en `supabase/pruebas/deshacer/` (`20261102_pedidos_app*.sql`), a mano (comando en su encabezado).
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
- `supabase/pruebas/fase1_eleccion.sql` (01/11/2026): los dos triggers (a la elegida, a las que dijeron "Puedo", a las que no
  respondieron nada), `solo_practica` con una niñera real asignada a mano, `ninera_mis_pedidos` / `ninera_mis_sittings` como niñera
  (`seleccionada_en`, `visto_en`, `notas_para_ninera` y dirección solo `confirmado`, `precio_hora`, sin plata ni notas internas),
  `ninera_marcar_pedido_visto`, `programar_avisos_pedidos` (recordatorio, perfiles, nadie, 3 horas, sin duplicar) e ida y vuelta de la
  migración `20261103_eleccion_pedidos` (la fecha del nombre queda: ordena después de la 20261102).
- `tests/cv-automatico.spec.js` (01/11/2026): el CV de la niñera: precarga, edad calculada, líneas vacías sin hueco, tamaño de la letra
  (7, 6 que llenan, 3), no entra, sin foto y foto que no carga, subida (PNG de 1080×1920) y guardado exactos, lo que nunca aparece,
  Compartir / Descargar, regenerar borra el anterior, fallas, doble toque, CV viejo, base sin migrar, escape, "Perfiles para la madre",
  390 y 1280 px. El simulador: `abrirApp(..., { baseSinMigrar: 'cv' })` (sin `cv_datos` ni `cv_generado_con`), storage responde con
  CORS y `estado.imagenStorage` cambia la imagen que baja, y cada subida anota `bytes`. En la base: `supabase/pruebas/cv_automatico.sql`
  y el DESHACER con datos en `supabase/pruebas/deshacer/20261104_cv_automatico*.sql`.
- `tests/pdf-detalle.spec.js` (03/11/2026): el Detalle del PDF de la familia sin las notas del sistema (cada una sola y con
  texto después), notas de las chicas, motivos de cancelado y variantes intactos, el Detalle editable en la vista previa
  (lo que va a autoTable, sin tocar el registro, se conserva al volver a "Ver vista previa"), escape y 390 px.
- `tests/registro-errores.spec.js` (27/12/2026): qué se anota y qué no (rechazo de la base, JavaScript, sin conexión, P0001, sesión
  vencida), tope por carga, base sin migrar y la campanita sin esos avisos. El simulador los deja en `estado.erroresRegistrados`, no en
  `escrituras`. En la base: `supabase/pruebas/registro_errores.sql`.
- `tests/regresiones.spec.js`: bugs conocidos. Los que tienen `test.fail()` todavía no están
  arreglados; cuando el arreglo se mergea, el test empieza a pasar y hay que sacarle la marca.
- Supabase está simulado en `tests/support/app.js` con datos ficticios (`tests/support/datos.js`).
  Ningún test llega a la base real: un pedido sin simular hace fallar el test.
  `abrirAppNinera(page, { datos, ninera, sesion, instalada, consulta, funciones })` abre `ninera/`
  con una niñera ficticia (su sesión bajo `sb-ninera-auth`); `estado.funciones[nombre]` simula una
  Edge Function por nombre; las RPC de la niñera se simulan en `tests/support/rpc-ninera.js`
  (`errorRpc(msg)` responde como Supabase, 400 P0001). `abrirAppNinera(..., { baseSinMigrar })`
  simula la base sin la migración de la etapa 2 (las RPC dan 404 `PGRST202`); `e.fallar` y
  `demoraEscrituras` también valen para RPC y storage.
- `tests/simulador-chat.spec.js`, `tests/ninera-chat.spec.js`, `tests/chat-admin.spec.js` (30/10/2026): el
  simulador del chat y los avisos (`emitirRealtime` aplica la RLS y el filtro del canal), "Mensajes" y
  "Avisos" de la app de niñeras (`#chat`, `#mis-avisos`, push con la app abierta, base sin migrar, 390 px) y
  el chat en la ficha, "Mensajes de niñeras" en Hoy y la campanita (`?ir=`, Realtime con texto escrito).
  `abrirAppNinera(..., { baseSinMigrar: 'etapa3' })` simula la base sin la migración de la etapa 3 (sin
  `chat_mensajes` ni `avisos`; lo demás anda). `estado.emitirRealtime` ahora respeta la RLS (una niñera
  solo recibe lo suyo) y el filtro del canal que abrió la pantalla.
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
- supabase-js 2.117.2 está en el repo (`vendor/`, desde el 05/10/2026): la app y los tests lo
  cargan de ahí, sin CDN. `tests/estatico.spec.js` controla la versión y el sha256.
- El CI corre todo en cada PR (`.github/workflows/tests.yml`), en tandas a la vez: las pruebas de la base (`supabase/pruebas/*.sql`, PGlite), Chromium, la app de niñeras y lo básico del
  panel en el motor de Safari (`--project=iphone`, `EN_SAFARI` en `playwright.config.js`) y la beta. En local, `npm test` corre
  los dos navegadores: para uno solo, `--project=escritorio`.
- Beta (`beta/`, 27/12/2026): `npm run test:beta` levanta en Docker un Supabase completo (cuentas, permisos, archivos y Realtime
  de verdad) desde `supabase/schema.sql`, con los datos inventados de los tests, y corre el recorrido de un pedido entre las
  dos apps y quién ve qué (sin cuenta, cuenta sin acceso, niñera). `npm run beta` la deja abierta en la compu. Nunca
  apunta a producción: el servidor cambia la dirección de Supabase y no entrega un archivo que todavía la nombre. No es otro
  proyecto (los dos gratis están en uso) ni se abre desde el celular: para eso está el modo práctica. Un cambio en permisos,
  RPC, cuentas o archivos suma su caso en `beta/permisos.spec.js`. Sin Edge Functions: esas van con sus tests de Deno.

## Calidad: cada cambio, bien hecho y probado
Antes de abrir el PR, cada tarea tiene que cumplir esto. Si algo no se pudo, decilo en el
reporte.
- Tests: todo cambio de comportamiento lleva su test en `tests/` (contra el simulador). No
  alcanza con el caso feliz: probá también los fallos (la base devuelve error, sin conexión,
  doble toque, datos vacíos o raros, base sin la migración nueva, celular de 390px) y que el
  usuario vea un aviso claro y no un éxito falso.
- Bug arreglado: primero un test que lo reproduce y falla, después el arreglo.
- Plata (21/10/2026): todo cambio que toque un cálculo de plata pasa `tests/red-plata.spec.js`. Si la
  regla cambia a propósito, en el mismo PR se vuelve a congelar el oráculo (`node
  scripts/congelar-oraculo-plata.js`) y la prueba SQL (`node scripts/paridad-plata-sql.js`), y la
  descripción del PR lo dice. Una función de plata nueva se suma a la lista del script del oráculo.
- Consultas a la base, lo más livianas posible:
  - pedí solo las columnas que usás (nada de `select('*')` en tablas grandes) y filtrá en
    la base (fecha, familia, estado), no en el navegador;
  - nunca una consulta por fila dentro de un loop: traé todo junto (`.in(...)`) o con un
    join, y las consultas independientes en paralelo (`Promise.all`);
  - si una consulta nueva filtra u ordena por una columna sin índice en una tabla que crece
    (sittings_traslados, sittings_historial, candidatas, gastos_extra), proponé el índice en
    una migración;
  - en políticas RLS y funciones, `(select ...)` para que no se evalúe fila por fila;
  - si cambiaste estructura o consultas pesadas, mirá los avisos de rendimiento y seguridad
    de Supabase (advisors) y contá en el reporte si apareció algo nuevo.
- Velocidad: que la pantalla muestre algo enseguida y no espere datos que no necesita. Si una
  vista tarda más de un segundo con datos reales, investigá por qué antes de dar la tarea por
  terminada.
- Antes del PR, releé tu propio diff completo como si fueras otra persona revisándolo: la
  solución más simple que resuelve el problema, sin código duplicado (si ya existe una
  función en core.js que lo hace, usala), sin restos de pruebas, con nombres claros y
  comentarios que expliquen el porqué.
- Si encontrás una forma claramente mejor de hacer lo que se pidió, proponela en una línea
  antes de construir la otra.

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

## Convenciones
- UI y comentarios en español rioplatense (voseo). Los comentarios explican el porqué y
  fechan los incidentes reales; mantener ese estilo.
- Todo texto que venga de datos (nombres, notas, URLs) y vaya a innerHTML o a un handler
  inline se tiene que escapar. Las candidatas llegan desde un formulario público.
- Fechas: Montevideo es UTC-3. "Hoy" sale siempre de `todayISO()` (comun.js, fijado a
  America/Montevideo aunque el celular tenga otra zona). Nunca `toISOString().slice(0,10)`
  para una fecha: es UTC y de 21:00 a 24:00 ya da mañana. Para sumar días a "AAAA-MM-DD",
  `sumarDiasISO()`; para el mes siguiente, `shiftMes()`.
- Guardados: usar `sbGuardar()` o chequear `error`; nunca mostrar éxito sin verificarlo (si
  un paso secundario falla, el aviso dice qué faltó). Todo botón que escribe en la base va
  con `conGuardado(this, ()=>guardarX())` (comun.js): deshabilitado y con ruedita mientras
  guarda, sin doble insert por doble toque. Lo controla `tests/estatico.spec.js`.
- Lo que dos admins pueden cambiar a la vez (21/10/2026): el estado de un pedido y las marcas de
  cobrado / pagado se escriben con la condición del valor que tenían al abrir (`.eq(campo, antes)`
  y `.select('id')`); si no se actualizó ninguna fila, se avisa que lo cambió alguien más y no se
  guarda nada. Modelo: `marcarGrupoResuelto`, `guardarMovimientoSitting`, `guardarAsignacionDirecta`.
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
- Celular (25/10/2026, regla de Paulina y Delfina): toda casilla mide 24 px (regla global en
  `index.html`, `@media (max-width:760px)`); nada de `width:auto` inline en un checkbox. El botón
  de `confirmarAccion` dice lo que hace: el 'Eliminar' por defecto solo si de verdad borra.
- Solicitud en un paso (25/10/2026): "+ Nueva solicitud" lleva la niñera (opcional, solo las que hacen
  ese tipo: `nineraHaceTipo`), "Precio por hora a la familia" y "Precio por hora a la niñera"
  precargados con la tarifa. Con niñera (etapa 8, 02/11/2026), la solicitud nace `sin_asignar` y la toma
  `asignarNineraAlPedido` (con `warnId` y `yaChequeado`): la dirección obligatoria en un sitting (se pide antes
  de crear nada), la doble reserva en la base y la confirmación para la madre, como "Asignar". Si la
  asignación no sale, el pedido queda sin niñera y "Guardar solicitud" pasa a "Cerrar" (no crea otro). Sin niñera, el precio por hora a la niñera no se guarda (no hay
  columna): al asignar se vuelve a sugerir con la tarifa. En las tarjetas de la Agenda el pago de un
  sitting se ve por hora (`textoPagoAgenda`); los traslados, por viaje.
- Fijos: nunca se borran. "Terminar desde [fecha]" completa `vigente_hasta` con el día
  anterior (`abrirModalTerminarFijo`, agenda.js).
- Registro cancelado (25/10/2026): "Reactivar" (modal del registro en la Agenda) lo deja como
  estaba antes de cancelarlo leyendo `sittings_historial` (`estadoAntesDeCancelar`, agenda.js):
  cancelar es siempre un UPDATE de la misma fila, nunca borrar y volver a crear. Sin historial
  queda en $0 y abre el registro para cargar los montos. Las filas de la lista de Sittings se
  tocan para editar, como las del historial: en el celular los botones quedan fuera de la vista.
- No repintar la app entera ante eventos de auth ni al volver de segundo plano: ya causó
  pérdida de entrevistas (ver comentarios en auth.js y bootstrap.js).
- Que no se pierda lo escrito (21/10/2026): la entrevista y los modales largos guardan un borrador
  en el dispositivo en cada cambio (core.js, `leerBorrador` / `programarBorrador`) y, al volver a
  abrirlos, preguntan antes de ponerlo. Un modal largo nuevo llama a `protegerModal(clave)` después
  de abrirse y precargarse; así también pregunta antes de cerrarse con cambios (fondo, ×,
  "Cancelar"). Toda recarga que dispare la app pregunta si `hayCambiosSinGuardar()`. `signOut`
  siempre con `{ scope: 'local' }`: sin eso cierra la cuenta en todos los dispositivos. La
  entrevista además copia el borrador en la base (tabla `borradores`, una fila por usuaria y por
  clave, `programarBorradorEnBase`): es una red de seguridad, sin avisos si falla o no está.
- Borrador de la entrevista (26/12/2026): solo se arma si el formulario en pantalla es del estado actual (`formularioEsDelEstado`); antes de
  cambiar `entrevistaState` por el de otra candidata va `dejarEntrevistaEnPantalla()`. Sin eso, lo de una quedaba con la clave de la otra. Guardar toma todo
  lo de la pantalla al empezar (`leerEntrevistaEnPantalla`) y
  va de a uno: abrir, seguir o vaciar una entrevista espera a que termine (`guardarDeAUna`, `esperarGuardadoEntrevista`).
- Realtime tampoco repinta lo que se está escribiendo: RR.HH. en Entrevista y Finanzas usan
  recarga liviana (`RT_RECARGA_LIVIANA`, agenda.js); con un modal abierto el cambio se aplica al
  cerrarlo.
- Registro de errores (27/12/2026): cada puerta crea su cliente con `global.fetch = fetchConRegistro` y llama a `iniciarRegistroErrores`
  (comun.js); una puerta nueva hace lo mismo y suma su nombre al check de `errores_app.puerta`. Los datos personales los tacha la base
  (`limpiar_error`). Avisa por push solo a las cuentas con rol 'desarrollo', no sale en la campanita. Para ver qué falló:
  `select * from errores_app order by ultima_vez desc`.
- Eco del propio guardado (27/10/2026): una recarga liviana avisa cuándo empieza y termina con
  `marcarRecargaLiviana(modulo, enCurso)` (agenda.js; hoy la llama `cargarNinieras`, que además
  nunca corre dos veces a la vez) y Realtime ignora el evento que llega con esa recarga en curso o
  hasta 1,5 s después (`esEcoDeRecargaPropia`); un cambio de otra admin después recarga igual. Un
  panel que se repinta en cada recarga va con `pintarSiCambio(wrap, html)` (core.js): con el mismo
  HTML no vuelve a crear la tarjeta ni su fundido.
- Una función global nueva no puede repetir el nombre de otra en ningún archivo, de ninguna de las
  dos puertas. Una función de `js/comun.js` no se redefine en ningún otro archivo; `comun.js` no
  lleva nada de plata.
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
- App de niñeras, etapa 6 (01/11/2026): tarjeta "¡Quedaste seleccionada!" con `seleccionada_en` sin `visto_en` ("Ver los datos" llama a
  `ninera_marcar_pedido_visto`); "Ya se cubrió" / "Se canceló" llegan una vez y quedan en memoria hasta cerrar sesión o recargar
  (`avisosCierreNinera`). El detalle del sitting muestra "Indicaciones" (solo `notas_para_ninera`), "Precio por hora" y "Cómo llegar"
  con Google Maps, Waze y Mapas (`linksMapaNinera`).
- Duraciones (05/11/2026): una cantidad de horas se muestra con `textoDuracion` (core.js): "3 h", "3 h 15", "45 min". Nunca
  con un decimal ("3.3 h" era 3 h 15 o 3 h 20). También el historial de Sittings y el PDF de la familia.
- Buscadores en los tests (05/11/2026): `attachAutocomplete` marca el campo con `data-autocompletar="listo"` cuando ya escucha. El
  registro de Sittings los conecta en un `setTimeout`: un test espera esa marca antes de escribir (lo escrito antes no elige la
  familia; era el intermitente de `precio-ninera-familia.spec.js`).
- Textos nuevos sin "·" (Diego, 01/11/2026): en los textos nuevos o cambiados se usan comas, "a las" o renglones aparte; las líneas
  viejas que no se tocaron quedan.
- CV automático (01/11/2026): "CV de [nombre]" (`abrirCvNinera`, ninieras.js; desde el botón "CV" de la lista y la fila "CV" de la
  ficha) dibuja en un canvas el CV igual al de Canva sobre `img/cv/fondo-cv.png`, con las fuentes de `vendor/fuentes/` (League Spartan
  800 el nombre, Arimo Bold los datos; OFL, sin CDN) y las medidas de `CV_MEDIDAS`, sacadas del CV de referencia. Al CV van solo el
  nombre, la foto y las 7 líneas de `CV_LINEAS`: nunca teléfono, mail, zona, patologías ni nada de salud. Las líneas se precargan
  desde la ficha (`precargaCv`) y se guardan en `ninieras.cv_datos`; con fecha de nacimiento la edad se calcula al dibujar y no se
  guarda. "Guardar y generar CV" sube el PNG a `ninieras-fotos/cv/<uuid>.png` (nombre al azar), guarda `cv_url`, `cv_generado_en` y
  `cv_generado_con` (nombre, foto y líneas dibujadas) y borra el anterior; si falla la base, borra lo subido. `motivoCvViejo` compara
  `cv_generado_con` con lo de hoy (para un CV de Canva, solo el cumpleaños). Una foto que no carga no deja generar. "Compartir" usa
  `navigator.share` con el archivo ya bajado antes del toque (el iPhone no deja esperar entre el toque y el menú); sin eso, "Descargar".
- Dos puertas, una sesión cada una (26/10/2026): el cliente de `ninera/` usa
  `storageKey: 'sb-ninera-auth'` (`ninera/js/base.js`); el panel sigue con la clave por defecto.
  Comparten origen y `localStorage`: sin eso, una socia con las dos cuentas vería la sesión
  equivocada. Una cuenta nunca tiene los dos roles.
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
- Constantes de texto arriba de todo (03/11/2026): `declaracionesTopLevel` (tests/support/fuentes.js) corta en las comas, también las de
  adentro de un texto; dos `const X = '..., escríbenos ...'` en archivos distintos dan una global duplicada falsa ("escr"). Un mensaje con
  coma que ya existe en otro archivo va adentro de la función.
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
- Traslados por la app (03/11/2026, etapa 11, decisiones 6.9): un pedido es un viaje. La solicitud lleva `origen`, `destino`, `destino_zona`
  y `km` (`zona` es la de origen); la niñera ve las dos zonas antes de que la elijan y las direcciones en el registro confirmado, y lo
  ofrecido va en `solicitud_ninieras.precio_viaje` (nunca el cobro). La ruta de las dos pantallas que crean un traslado ("+ Nueva
  solicitud", prefijo 'agenda', y el ticket, 'pedido') y la de "Elegir niñeras" ('elegir') son las mismas funciones (`htmlRutaTraslado`,
  `prepararRutaTraslado`, `leerRutaTraslado`, pedidos.js): precargan el último viaje de la familia y no pisan lo escrito a mano
  (`data-tocado`). El precio por km sale siempre de `precioTrasladoPorKm` (sittings.js). `enviar_pedido_app` frena con `sin_carsitting`
  (`carsitting_aprobado()`), `sin_origen_destino`, `sin_zonas` y `ninera_no_hace_traslados`. Los avisos de los triggers valen para los
  traslados con "traslado" en el texto; en un traslado solo avisa el cambio del día o de la hora de salida.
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
- La guía (27/12/2026, rediseño PR 3): el repaso va de a una pregunta (`pintarPreguntaGuia`, guia.js) y se sigue recién con la correcta. Con la
  firma vigente, Protocolos y RCP figuran leídos con su fecha (`cubiertoPorFirmaGuia`); los otros módulos no los cubre la firma. "Ver la guía como
  niñera" (Niñeras, en el panel) abre `ninera/?vista=guia`, sin cuenta y sin guardar nada de la guía: todo lo que la guía guarda pasa por
  `guardarEnGuia()` / `guardarImagenFirma()`, que ahí no llaman a la base (`vistaPreviaGuia`); un guardado nuevo de la guía va por ahí.
- Tarjeta de hoy en la app de niñeras (27/12/2026, rediseño PR 2): qué se ofrece lo decide `pasosDiaNinera(s, ahora)` (dia.js, pura): el
  recorrido, UN botón grande (`principal`) y lo de "Algo pasó" (`problemas`, más `olvidos`: un paso de más adelante que ya se puede
  marcar, así nadie queda trabada por saltearse uno). Un botón nuevo del día va ahí, nunca suelto en la tarjeta. La tarjeta se rearma
  sola con la hora (`refrescarTarjetasDia`, sin ir a la base). Lo que cambia un botón por otro en el mismo lugar llama a
  `avisarCambioBajoElDedo()` (base.js): un segundo toque en el mismo punto marcaba también "Ya entré", que no se deshace. Las hojas desde abajo son `abrirModalNinera(html, { hoja: true })`. La
  familia se escribe siempre con `textoFamiliaNinera(madre)` ("Familia de Carolina A.", "Familia P."), nunca "Familia: ".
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
- Lo que la niñera nunca ve (26/10/2026): plata acumulada, pagos, márgenes, el apellido completo de
  la madre, notas internas ni datos de otras niñeras (lista completa en `docs/fase1/decisiones.md`
  5.3). Lo garantiza la base: nada de políticas nuevas sobre tablas compartidas; la niñera lee por
  funciones `security definer` que filtran por `ninera_actual()` y devuelven solo columnas
  permitidas; sus tablas propias llevan RLS por `ninera_actual()`. Cada función nueva trae su
  prueba SQL como niñera. Toda función `security definer` ejecutable por `authenticated` está en la
  lista permitida de `supabase/pruebas/catalogo_seguridad.sql` con su guardia de admin o de niñera:
  `authenticated` ya no significa admin.
- Login del panel con cuenta de niñera (26/10/2026): `login()` consulta `es_usuaria_autorizada()`;
  solo si devuelve exactamente `false` mira `ninera_actual()` y cierra la sesión local: si es
  niñera, muestra el link a `ninera/`; si no, que la cuenta no tiene acceso
  (`frenarCuentaSinAccesoAlPanel`, auth.js). Un error de la RPC sigue como siempre: nunca dejar
  afuera a una admin por una consulta fallida.
- Push y niñeras (26/10/2026): `push_subscriptions.user_id` identifica los dispositivos de niñeras
  (política `push_propias`); `enviar-push-urgentes` V11 manda solo a las filas con `user_id` nulo
  (admins). Los avisos a niñeras van por la cola de la etapa 3.
- Buscadores (25/10/2026): nunca `<datalist>` nativo (en el iPhone no ignora tildes): siempre
  `attachAutocomplete` (sittings.js), que compara con `normaliza()`; con `{sinCoincidencias:''}` no
  avisa nada cuando el nombre es libre. "Entrevistó" viene con `registradoPorUsuario()` y sugiere los
  ya usados (`cargarEntrevistadores`, postulantes.js): nada de nombres reales en el código.
- Escape (05/10/2026): helpers únicos en comun.js. `escaparHtml()` para texto y atributos,
  `argJs()` para pasar un dato a un handler inline (`f(${argJs(x)})`, nunca `'${x}'`) y
  `urlSegura()` para href/src. `tests/escape.spec.js` recorre todo con datos tramposos y
  `estatico.spec.js` controla los handlers.
- Fijos (asignaciones): tienen vigencia (`vigente_desde`/`vigente_hasta`, inclusive) y tipo.
  Nunca pisar la niñera de una asignación con historia: cerrarla y abrir otra desde una
  fecha. Lo que se registra desde un fijo lleva `asignacion_id`. Para saber si un fijo
  corre un día, usar `asignacionVigenteEn(a, fecha)` (core.js).
- Celular de niñera (27/10/2026): obligatorio en el alta y al editar salvo tipo 'Traslados', validado
  con `problemaCelularNinera` (core.js) y la regla de `normalizarCelular`; se guarda como se escribió.
  Contratar desde Postulantes y el alta rápida del registro no lo exigen todavía.
- Lista de Niñeras (21/10/2026): ordenada por la fecha de la entrevista, de la más nueva a la más
  vieja, y las de antes de la app (sin entrevista) al final (`ordenarNinierasPorEntrevista`). Cada
  fila dice cuántos sittings y traslados hizo (sin cancelados ni previstos), de la misma lectura
  que el panel de utilización.
- Temporada en el filtro de Niñeras (21/10/2026, regla de Paulina y Delfina): quien tiene solo
  zonas de afuera (Punta del Este) y no cargó temporada está ahí todo el año; con temporada, solo
  en las quincenas marcadas. "Dijo que no va" (temporada sin quincenas): sin meses aparece con esa
  marca, con meses no. Con un mes elegido, las que no cargaron temporada van aparte ("sin
  temporada cargada"), nunca escondidas. Escribir una zona de afuera en el buscador es igual que
  marcarla (`zonasDelFiltroNin`, ninieras.js). Una temporada cargada en una temporada anterior cuenta como
  "sin temporada cargada" (Diego, 31/10/2026).
- Fijos que empezaron antes de la app (10/10/2026): la fecha real va en `inicio_real` (solo se
  muestra, "empezó el"); `vigente_desde` es desde cuándo se registra en la app. Nunca llevar
  `vigente_desde` hacia atrás a meses que están en los Docs.
- Finanzas: el resultado del mes se calcula sobre lo facturado; cobrado/pagado solo dicen si
  la plata ya entró o salió (error E1, 05/10/2026).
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
- Entrevista a medias (09/10/2026): `entrevistas.estado` 'en_curso' / 'completa'. A medias la
  candidata sigue en 'intake'; al completarla se actualiza la misma fila (`entrevistaState.entrevistaId`).
- Candidatas: lo corregido en la entrevista vive en `notas_ficha` y pisa la respuesta del
  formulario; para mostrar datos de una candidata/niñera usar `datosFichaCandidata()` (core.js).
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
- Montos sin centavos (21/10/2026): todo pago a una niñera que sale de una cuenta (horas por
  tarifa, total de Por pagar, "Copiar monto", confirmación) pasa por `redondearPago()`: ,5 o menos
  baja (600,5 → 600; 600,6 → 601). Todo cobro a una familia (registro, Agenda, Por cobrar, PDF),
  por `redondearCobro()`: ,5 o más sube (600,5 → 601; 600,4 → 600). Las dos en core.js; en la
  base, `redondear_pago()` y `redondear_cobro()` (generar_previstos_fijos): si cambia una regla,
  cambian las dos. Nunca `Math.round` para calcular lo que se cobra o se paga. El saldo a favor
  se aplica completo; solo se redondea el total que queda. Lo tipeado a mano también se guarda
  sin centavos (registro, Agenda, editar en Finanzas).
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
  variantes y en `precio_variantes` la base y cuáles se aplicaron, copiadas tal cual.
- Precio por niñera (31/10/2026, respuestas de Diego): `precios_ninera_familia`, un pago por hora por par
  familia + niñera (la familia paga siempre su tarifa). El pago por hora sale de `precioHoraNinera` (core.js;
  en la base `pago_hora_ninera` y `generar_previstos_fijos`): el del fijo (`asignaciones.pago_hora` > 0, solo
  para su propia niñera: `pagoFijoDeNinera`), si no el de la niñera con esa familia, si no la tarifa. Un
  reemplazo de un día cobra su propio precio. Las variantes van después, sobre esa base. Los precios se leen
  por familia o por par (`leerPreciosNinera`: null si falló); si la tabla existe y la lectura falló, nada crea
  ni pisa un pago con la tarifa en silencio (`preciosNoLeidos`): el día de un fijo, el reemplazo, alinear el de
  hoy, "Otra hora" y "Fue otra" avisan y no guardan; Sittings, "+ Nueva solicitud" y "Asignar niñera" van con
  la tarifa y el aviso a la vista (`avisoPreciosNoLeidosTarifa`), que se va cuando una lectura sale bien
  (elegir la niñera la vuelve a probar) o cambia la niñera o la familia; sin la tabla, todo como antes. Al tipear otro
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

## Pendientes
Esta lista es la fuente de verdad de lo que falta en el sistema, para todas las sesiones y
worktrees.
- Cuando aparece algo pendiente (lo pide Diego, queda a medias en una tarea, encontrás un bug
  que no arreglás ahora), sumalo acá en el mismo PR: una o dos líneas, con fecha y lo mínimo
  para retomarlo.
- Cuando se hace, borralo en el PR que lo resuelve. No se marca como "hecho" ni se acumula: si
  dejó una regla que vale a futuro, esa regla va a "Convenciones".
- Antes de arrancar una tarea, mirá si toca algo de esta lista.
- Acá van solo pendientes del sistema. Los operativos con datos reales (cobros de una familia,
  casos para revisar con nombres) no van al repo: los maneja Diego aparte.

### Proyecto grande: apps y flujo de pedidos (19/10/2026, visión, sin fecha)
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

### Fase 1: app de niñeras + asistente de pedidos (26/10/2026)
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

### Mudanza a parentsbreak.github.io/app (27/10/2026)
El repo pasó a la organización `parentsbreak` con el nombre `app` (plan y SQL en
`docs/mudanza-pages.md`). Queda para después de la noche de la mudanza:
- Cuando las 3 admins activaron los avisos en la dirección nueva: borrar las suscripciones push
  viejas (SQL con respaldo en `docs/mudanza-pages.md`, lo corre Diego).
- Remote local: `git remote set-url origin https://github.com/parentsbreak/app` en el checkout de
  Diego (GitHub redirige el viejo, pero conviene dejarlo bien).

### Próximas tareas (pedidas por Paulina y Delfina)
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

### Errores encontrados en la auditoría (21/10/2026)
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

### Encontrado en la revisión del 26/12/2026
- Tests que llegan a la base real: `page.route` (tests/support/app.js) no cubre la pestaña que abre `window.open` (firmas, tickets).
  Son lecturas rechazadas, pero hay que simular con `context.route`.
- Avisos de doble reserva de más (solo avisan): `chequearDobleReservaDB` (core.js) cuenta los registros cancelados, los días pausados y el
  día de un fijo que hizo una reemplazante; y un sitting nuevo con "es fijo" (sittings.js) choca con el registro recién guardado.
- `chequearFamiliaYaCubierta` (core.js) mira solo el mismo día: no ve a otra niñera en la madrugada siguiente.
- "Cargar más" del historial de Sittings ordena solo por fecha: sumar `.order('id')` (cargarSitHistorial y cargarSitHistorialMas).

### WhatsApp y automatización de mensajes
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

### Seguridad
- `carsitting-recordatorio`: pausada desde el 13/09/2026 (mails de carsitting apagados).
  Lo publicado no pide secreto, pero devuelve siempre la lista vacía y no lee la base, así
  que hoy no expone nada. El código original, comentado en el mismo archivo, ya pide
  `x-webhook-secret`: al reactivar los mails se vuelve a ese código y hay que confirmar que
  el Apps Script mande el secreto. Mientras tanto no tocarla sin que Diego lo pida.
- `temporada-ninera` (S3): no pide el link con token y acepta nombre + celular nuevo. Se
  endurece en noviembre, cuando termine la temporada (el formulario está en uso todo octubre).
  Tiene además un error de tipos (TS18046) que ya traía la versión publicada.

### Plata y bancos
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

### Funciones nuevas pedidas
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

### Cierre
- Auditoría final módulo por módulo en el celular, antes de dar el sistema por terminado.
