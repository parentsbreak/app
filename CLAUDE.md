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
- App de madres (27/12/2026, en construcción): tercera puerta en `familia/`, mismo patrón. Ver `.claude/rules/familia.md`.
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
- Versión de los archivos (27/12/2026): después de tocar `js/`, `ninera/` o `familia/`, `npm run versionar`
  (actualiza el `?v=` en las tres páginas; `estatico.spec.js` avisa si falta). Un conflicto solo de versiones se resuelve corriéndolo.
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
  Para diseñar, `frontend-design` (oficial de Anthropic, Apache 2.0, sin cambios: Diego la pidió el 27/12/2026); si choca con
  nuestras reglas o la maqueta aprobada, mandan las nuestras.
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
  en el mismo PR y en pocas líneas: acá, o en la de su tema en `.claude/rules/` ("Reglas por tema").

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
- Supabase está simulado en `tests/support/app.js` con datos ficticios (`tests/support/datos.js`).
  Ningún test llega a la base real: un pedido sin simular hace fallar el test.
  `abrirAppNinera(page, { datos, ninera, sesion, instalada, consulta, funciones })` abre `ninera/`
  con una niñera ficticia (su sesión bajo `sb-ninera-auth`); `estado.funciones[nombre]` simula una
  Edge Function por nombre; las RPC de la niñera se simulan en `tests/support/rpc-ninera.js`
  (`errorRpc(msg)` responde como Supabase, 400 P0001). `abrirAppNinera(..., { baseSinMigrar })`
  simula la base sin la migración de la etapa 2 (las RPC dan 404 `PGRST202`); `e.fallar` y
  `demoraEscrituras` también valen para RPC y storage.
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
- Qué cubre cada archivo de prueba: `.claude/rules/tests.md` (pantallas) y `.claude/rules/base.md` (SQL). Un test nuevo se anota ahí.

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
- Errores en palabras simples (Diego, 27/12/2026): nunca se muestra un mensaje de la base, del navegador ni en inglés. En el panel,
  `'No se pudo guardar: '+motivoError(error)` (comun.js) o `errBox(error)`; un error con texto propio, `throw errorClaro('...')`. En la
  app de niñeras, los textos propios de cada pantalla. Un código nuevo de la base suma su frase en `MOTIVOS_ERROR`.
- Lo que dos admins pueden cambiar a la vez (21/10/2026): el estado de un pedido y las marcas de
  cobrado / pagado se escriben con la condición del valor que tenían al abrir (`.eq(campo, antes)`
  y `.select('id')`); si no se actualizó ninguna fila, se avisa que lo cambió alguien más y no se
  guarda nada. Modelo: `marcarGrupoResuelto`, `guardarMovimientoSitting`, `guardarAsignacionDirecta`.
- Celular (25/10/2026, regla de Paulina y Delfina): toda casilla mide 24 px (regla global en
  `index.html`, `@media (max-width:760px)`); nada de `width:auto` inline en un checkbox. El botón
  de `confirmarAccion` dice lo que hace: el 'Eliminar' por defecto solo si de verdad borra.
- Fijos: nunca se borran. "Terminar desde [fecha]" completa `vigente_hasta` con el día
  anterior (`abrirModalTerminarFijo`, agenda.js).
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
- Realtime tampoco repinta lo que se está escribiendo: RR.HH. en Entrevista y Finanzas usan
  recarga liviana (`RT_RECARGA_LIVIANA`, agenda.js); con un modal abierto el cambio se aplica al
  cerrarlo.
- Registro de errores (27/12/2026): cada puerta crea su cliente con `global.fetch = fetchConRegistro` y llama a `iniciarRegistroErrores`
  (comun.js); una puerta nueva hace lo mismo y suma su nombre al check de `errores_app.puerta`. Los datos personales los tacha la base
  (`limpiar_error`). Avisa por push solo a las cuentas con rol 'desarrollo', no sale en la campanita. Para ver qué falló:
  `select * from errores_app order by ultima_vez desc`.
- Una función global nueva no puede repetir el nombre de otra en ningún archivo, de ninguna de las
  dos puertas. Una función de `js/comun.js` no se redefine en ningún otro archivo; `comun.js` no
  lleva nada de plata.
- Duraciones (05/11/2026): una cantidad de horas se muestra con `textoDuracion` (core.js): "3 h", "3 h 15", "45 min". Nunca
  con un decimal ("3.3 h" era 3 h 15 o 3 h 20). También el historial de Sittings y el PDF de la familia.
- Textos nuevos sin "·" (Diego, 01/11/2026): en los textos nuevos o cambiados se usan comas, "a las" o renglones aparte; las líneas
  viejas que no se tocaron quedan.
- Dos puertas, una sesión cada una (26/10/2026): el cliente de `ninera/` usa
  `storageKey: 'sb-ninera-auth'` (`ninera/js/base.js`); el panel sigue con la clave por defecto.
  Comparten origen y `localStorage`: sin eso, una socia con las dos cuentas vería la sesión
  equivocada. Una cuenta nunca tiene los dos roles.
- Lo que la niñera nunca ve (26/10/2026): plata acumulada, pagos, márgenes, el apellido completo de
  la madre, notas internas ni datos de otras niñeras (lista completa en `docs/fase1/decisiones.md`
  5.3). Lo garantiza la base: nada de políticas nuevas sobre tablas compartidas; la niñera lee por
  funciones `security definer` que filtran por `ninera_actual()` y devuelven solo columnas
  permitidas; sus tablas propias llevan RLS por `ninera_actual()`. Cada función nueva trae su
  prueba SQL como niñera. Toda función `security definer` ejecutable por `authenticated` está en la
  lista permitida de `supabase/pruebas/catalogo_seguridad.sql` con su guardia de admin o de niñera:
  `authenticated` ya no significa admin.
- Escape (05/10/2026): helpers únicos en comun.js. `escaparHtml()` para texto y atributos,
  `argJs()` para pasar un dato a un handler inline (`f(${argJs(x)})`, nunca `'${x}'`) y
  `urlSegura()` para href/src. `tests/escape.spec.js` recorre todo con datos tramposos y
  `estatico.spec.js` controla los handlers.
- Fijos (asignaciones): tienen vigencia (`vigente_desde`/`vigente_hasta`, inclusive) y tipo.
  Nunca pisar la niñera de una asignación con historia: cerrarla y abrir otra desde una
  fecha. Lo que se registra desde un fijo lleva `asignacion_id`. Para saber si un fijo
  corre un día, usar `asignacionVigenteEn(a, fecha)` (core.js).
- Finanzas: el resultado del mes se calcula sobre lo facturado; cobrado/pagado solo dicen si
  la plata ya entró o salió (error E1, 05/10/2026).
- Montos sin centavos (21/10/2026): todo pago a una niñera que sale de una cuenta (horas por
  tarifa, total de Por pagar, "Copiar monto", confirmación) pasa por `redondearPago()`: ,5 o menos
  baja (600,5 → 600; 600,6 → 601). Todo cobro a una familia (registro, Agenda, Por cobrar, PDF),
  por `redondearCobro()`: ,5 o más sube (600,5 → 601; 600,4 → 600). Las dos en core.js; en la
  base, `redondear_pago()` y `redondear_cobro()` (generar_previstos_fijos): si cambia una regla,
  cambian las dos. Nunca `Math.round` para calcular lo que se cobra o se paga. El saldo a favor
  se aplica completo; solo se redondea el total que queda. Lo tipeado a mano también se guarda
  sin centavos (registro, Agenda, editar en Finanzas).

## Reglas por tema
Se cargan solas al abrir los archivos de cada tema. Si vas a planear algo sin abrirlos, leé antes la que corresponda. Una
regla nueva va en la de su tema; acá, solo lo que vale para cualquier tarea.
- `.claude/rules/plata.md`: precios, cobros, pagos, fijos, gastos, intermediaciones, términos.
- `.claude/rules/pedidos.md`: solicitudes, elegir y asignar niñera, mensajes a la madre, cambios y cancelaciones.
- `.claude/rules/ninera.md`: la app de niñeras, sus cuentas, la cola de avisos y el push, y lo que el panel muestra de ella.
- `.claude/rules/familia.md`: la app de madres: cuentas, permisos y lo que la madre nunca ve.
- `.claude/rules/panel.md`: Niñeras, Postulantes, CV, login del panel.
- `.claude/rules/base.md`: Edge Functions y pruebas SQL.
- `.claude/rules/tests.md`: qué cubre cada archivo de `tests/`.

## Pendientes
La lista está en `docs/pendientes.md` y es la fuente de verdad de lo que falta, para todas las sesiones. Antes de arrancar
una tarea, mirá si toca algo de ahí (`grep`). Lo que queda pendiente se suma en el mismo PR; lo que se hace, se borra.
