# Parents' Break: estado del sistema y próximos pasos (26/12/2026)

Este documento es para cualquier sesión nueva (Claude Code, Codex o un chat) que retome el trabajo. Complementa al `CLAUDE.md` de la raíz, no lo reemplaza:

- `CLAUDE.md` tiene las reglas fijas, la arquitectura, las convenciones y dónde está el resto (reglas por tema en `.claude/rules/`, pendientes en `docs/pendientes.md`). Es la fuente de verdad del sistema y se lee entero antes de tocar nada.
- `docs/fase1/` tiene todo lo de la app de niñeras: reglas del negocio (`reglas-del-negocio.md`, obligatorio), alcance (`plan-fase1.md`), textos (`textos.md`, `textos-provisorios.md`), decisiones de diseño (`decisiones.md`) y el plan por etapas (`plan-implementacion.md`).
- Este archivo cuenta **en qué estamos**, qué se decidió fuera del código desde el 08/11/2026 y **qué sigue**, con el plan detallado del rediseño de la app de niñeras.
- La maqueta que vale desde el 27/12/2026 está en `docs/maquetas/apps/`; la anterior, `docs/maquetas/app-ninera.html`, queda de referencia de estos cuatro PRs.

Si algo de este documento choca con el `CLAUDE.md`, manda el `CLAUDE.md` y se avisa a Diego.

---

## 1. El negocio y las personas

- **Parents' Break**: cuidado de chicos (sittings) y traslados en Montevideo, y en verano también en Punta del Este. Trabaja con unas 90 niñeras activas y más de 90 familias.
- **Paulina y Delfina**: las dueñas. Deciden todo lo de producto (qué se cobra, cómo se ve, qué va primero). Usan el panel todos los días, sobre todo desde el iPhone.
- **Fede**: socia y administradora (tiene cuenta propia en el panel). Además hace sittings como niñera. No decide lo de producto.
- **Diego**: desarrolla el sistema y les responde a ellas. Estudia ingeniería, tiene buen criterio, pero no es desarrollador profesional: para todo lo que sea fuera del código (GitHub, Supabase, instalar algo) necesita pasos numerados y simples. Escribe muchas veces por voz (puede haber errores de transcripción). Quiere respuestas cortas, en español rioplatense, sin jerga.

Pregunta guía del proyecto: **si una de las dueñas se va tres semanas, ¿el negocio sigue con el sistema o se para?** Todo apunta a que el sistema diga qué hacer, haga solo lo repetitivo y les saque trabajo manual.

---

## 2. Cómo trabajamos

### Roles
- **Claude Code** (en la compu de Diego, con el plugin superpowers y skills instaladas): escribe el código. Una tarea por chat, una rama `claude/<tarea>` y un PR por tarea. Diego hace `/clear` entre tareas.
- **Codex**: tareas que no chocan con las de Claude Code (diseños de investigación, Finanzas). Ramas `codex/<tarea>`.
- **El orquestador** (un chat de Claude conectado a esta sesión): revisa cada PR contra el repo y contra la base de producción, corre las pruebas SQL, aplica las migraciones, publica las Edge Functions, revisa las capturas de pantalla y arma los mensajes para Claude Code. Le pregunta a Diego solo lo que es de producto.
- **Diego**: hace de puente, da los OK de producto y acepta las confirmaciones del conector de Supabase cuando aparecen en pantalla (vencen en ~60 segundos).

### Reglas de merge (resumen; el detalle está en `CLAUDE.md`)
- Siempre con **merge commit** (nunca squash ni rebase and merge). Nunca commit directo a `main`.
- Claude Code mergea solo cuando el CI queda verde **y** el PR cambia solo código, tests o docs.
- Esperan al orquestador: migraciones, Edge Functions, escrituras en producción, secretos y permisos (RLS, storage).
- **Rediseño de la app de niñeras (ahora):** aunque el PR sea solo código, **no se mergea hasta que el orquestador revisa las capturas** (sección 7).

### Migraciones y Edge Functions
- Van en `supabase/migraciones/AAAAMMDD_descripcion.sql` con su `_DESHACER.sql`, compatibles con la app publicada, y se reflejan en `supabase/schema.sql`.
- Claude Code **no puede** aplicarlas en producción (se lo rechaza el permiso). Las aplica el orquestador con `apply_migration`, después de probarlas en PGlite (`scripts/probar-sql.mjs`) y de comparar el DESHACER contra producción.
- Las Edge Functions las publica el orquestador, con `verify_jwt` en false, y verifica que lo publicado quede igual al repo.

### Datos y repo
- **El repo es público.** Nunca van al repo nombres, teléfonos, mails, cuentas ni montos reales de familias, niñeras o candidatas, ni secretos. Los tests usan datos inventados.
- **Nunca se escriben datos de prueba en producción.** Se puede leer producción para diagnosticar. Escribir solo para arreglar datos rotos, mostrando antes y después, con respaldo y OK explícito de Diego.

### Mensajes
- Los mensajes para pegarle a Claude Code o a Codex van siempre en un bloque de código, listos para copiar.
- A las dueñas no se les avisa nada hasta el final, salvo que haga falta algo de ellas o cambie algo que usan todos los días.
- Nada sale hacia familias o niñeras sin la confirmación de una admin.

---

## 3. Arquitectura en dos minutos

El detalle completo está en `CLAUDE.md` ("Stack", "Scripts y orden de carga", "Convenciones").

- **Panel de las admins**: `https://parentsbreak.github.io/app/`. HTML/CSS/JS vanilla, sin build. 16 scripts clásicos en `js/` (no módulos: hay cientos de handlers inline que llaman funciones globales), cargados en orden fijo. Siempre fondo blanco.
- **App de niñeras**: `https://parentsbreak.github.io/app/ninera/`. Segunda puerta en `ninera/`, con su propio `index.html`, `estilos.css`, `manifest.json`, `sw.js` y `ninera/js/`. Comparte `js/comun.js` con el panel. Sesión separada (`storageKey: 'sb-ninera-auth'`).
- **Supabase** (proyecto "Parents-break", plan gratis; la decisión es intentar no pasar al plan pago): Postgres con RLS (solo `usuarias_autorizadas` en el panel; la niñera lee todo por funciones `security definer` filtradas por `ninera_actual()`), Auth (contraseña y passkeys para admins; celular + contraseña para niñeras), Realtime, Storage, Edge Functions en Deno, pg_cron y pg_net.
- **Avisos**: tabla `avisos` + `encolar_aviso()` (clave idempotente) + Edge Function `enviar-avisos` + `programar_avisos()` en el cron de cada minuto. Push con VAPID.
- **Pedido desde WhatsApp**: Edge Function `pedido-whatsapp` con Claude Haiku: se pega el mensaje de la madre y arma el ticket.
- **Tests**: Playwright contra un Supabase simulado (`tests/support/app.js`, datos inventados en `tests/support/datos.js`) y pruebas SQL en `supabase/pruebas/`. El CI corre todo en cada PR.
- **Respaldos**: copia diaria de la base en un repo privado aparte.

---

## 4. En qué estamos (26/12/2026)

### Hecho y en producción
- **Fase 1 completa** (app de niñeras y asistente de pedidos), todas las etapas mergeadas y en producción:
  - cuentas e invitación, perfil y foto, próximos sittings;
  - cola de avisos y chat;
  - temporada de verano desde la app;
  - pedido por la app ("Puedo" / "No puedo"), elección de la niñera, mensajes a la madre;
  - guía obligatoria con firma anual;
  - el día del sitting (salir, llegar tarde, entrar) y el cierre con gastos;
  - ficha de la familia, cambios de horario y cancelaciones;
  - carsitting desde la app con revisión de la admin;
  - pedidos de traslado por la app, y el día y el cierre de los traslados;
  - "Para este sitting": guía según la edad de los chicos, juegos y teléfonos de emergencia.
- **Panel, después de la fase 1**: PDF para la madre sin notas del sistema y con el Detalle editable; redondeo del cobro desde el 01/12/2026 para familias con términos aceptados; horas como "3 h 15"; confirmación para la madre con horas y total, sin hora de fin; aviso de pedido repetido al pegar un WhatsApp; "Familia:" en vez de "Madre:" en la app de niñeras.
- **Mudanza** a `parentsbreak.github.io/app` terminada: se sacó el origen viejo de las Edge Functions y el aviso "La app se mudó".
- Último PR mergeado: **#117** (08/11/2026). Desde entonces no hubo cambios de código ni migraciones. Las dueñas siguen usando el panel todos los días.

### Modo práctica
- `app_config 'pedidos_app'.solo_practica = true`: por la app solo salen pedidos y avisos entre **"Familia (práctica)"** y **"Niñera (práctica)"**. Ninguna niñera real recibe nada.
- "Niñera (práctica)": activa, tipo "Ambas", con la cuenta en el celular de Diego, perfil completo (zonas Carrasco, Malvín y Buceo, Pocitos y Punta Carretas), avisos activados, **guía firmada el 23/11/2026**. Carsitting sin hacer.
- "Familia (práctica)": zona Carrasco, dirección inventada, términos aceptados, dos chicos con fecha de nacimiento (3 y 10 años).
- En Supabase, **"Secure password change" está apagado** (lo revisó Diego el 23/11), así que una niñera puede cambiar su contraseña desde la app sin mail.

### Lo que pasó fuera del código desde el 08/11
- Se hicieron tres videos de demostración con datos inventados (novedades del panel; un pedido de punta a punta con el panel y el celular de la niñera lado a lado; el día del sitting). Los videos 2 y 3 se vuelven a hacer después del rediseño.
- Se armó una checklist de 78 pasos para probar en el iPhone. A Diego le resultó larga y tediosa: **no la va a hacer él**. La prueba en un celular real la va a hacer Paulina cuando la app de niñeras se vea bien (sección 8).
- Diego entró a la app de niñeras en su iPhone, hizo la guía y opinó: **"está bastante cutre, básica, tristísima; no se la voy a pasar a Pau así de fea"**. De ahí sale el rediseño (sección 6).

---

## 5. Lo que encontramos al revisar la app de niñeras

Revisión visual del orquestador (19 pantallas a 390 px con el simulador) más lo que vio Diego en su iPhone:

**Navegación**
- No hay barra de navegación. "Mi perfil", "La guía" y "Mi cuenta" son links chiquitos abajo de todo del inicio; "Mensajes" y "Avisos" son dos botones grandes también abajo.
- "Mi cuenta" es un modal con un solo botón: "Cerrar sesión".

**Inicio**
- La tarjeta "Sitting de hoy" tiene **7 botones apilados** (Estoy saliendo, Voy a llegar tarde, Ya entré, Estoy afuera y no me abren, No encuentro la casa, Ficha de la familia, Para este sitting).
- Con la familia "Familia Prueba Uno" dice "Familia: Familia U.": la abreviatura del nombre no tiene sentido cuando el nombre empieza con "Familia".
- Las tarjetas de pedidos ("Esperando confirmación", etc.) son puro texto en renglones, sin jerarquía.

**Guía**
- En el repaso, **el título de cada pregunta queda montado sobre el borde de la tarjeta** (bug visual).
- Hay preguntas trampa en negativo ("Un chico convulsiona con fiebre. ¿Qué no hacés?"). Diego: no son para hacer caer a nadie, son para que entiendan y les quede.
- **Después de firmar vuelve a decir "0 de 7 leídas"**: el contador cuenta solo lo leído después de la última firma (así está la regla de `guia_estado()`), entonces la niñera que terminó todo ve como si no hubiera leído nada.
- Paulina, que escribió la guía, no tiene forma de recorrerla como la ve una niñera.

**Mi perfil**
- La foto se sube con el control nativo del navegador ("Seleccionar archivo / Ningún archivo seleccionado").
- En servicios dice "Carsittings" para lo que en el resto de la app se llama "Traslados".
- Los datos bancarios son un cuadro de texto libre ("una cuenta por renglón").

**General**
- Se ve como un formulario web, no como una app de celular. Y las niñeras la van a usar **solo desde el celular**: el diseño en el iPhone es lo más importante.

---

## 6. El rediseño de la app de niñeras

### Objetivo
Que se sienta una app nativa de celular, prolija y clara, con la identidad de Parents' Break, antes de mostrársela a Paulina y antes de que la usen niñeras reales. Sin cambiar lo que hace: los flujos, las reglas y la base quedan como están (salvo lo que se pide explícitamente abajo).

### Maqueta aprobada
(Reemplazada el 27/12/2026 por `docs/maquetas/apps/`.) `docs/maquetas/app-ninera.html` (Diego la aprobó el 23/11/2026). Tres pantallas: inicio con la tarjeta de hoy, repaso de la guía y perfil. Abrila en el navegador a 390 px antes de empezar. Si algo de la maqueta no se puede hacer o choca con un test, se avisa antes de cambiarlo.

### Identidad visual (no reinventar)
- Coral `#DF8386` y periwinkle `#757CBB` como acentos (bordes, ícono activo, botón principal), no como fondos grandes. Fondo `#F6F5FB` y blanco. **Siempre modo claro** (`color-scheme: only light`).
- Tipografías: Baloo 2 para títulos y números, Inter para texto y formularios.
- Íconos de línea propios en SVG, de un solo color. **Sin emojis nuevos** (lo controla `tests/estatico.spec.js`; se permiten ✓, ✕ y ★).
- Textos nuevos sin "·", sin flechas al final de botones, sin etiquetas en mayúsculas. La app de niñeras les habla de **tú**; el texto de la guía queda en voseo como el original.
- La niñera **nunca ve montos totales** (solo su precio por hora o por viaje), ni apellidos completos, ni notas internas.

### Herramientas para hacerlo bien
- Skill **frontend-design** (criterio visual) y **webapp-testing** (Playwright y capturas).
- De superpowers: **brainstorming**, **writing-plans** y **verification-before-completion**.
- Antes de cada PR: recorrer todas las pantallas a 375 y 390 px con datos raros (nombres largos, sin pedidos, tres pedidos, sitting que cruza la medianoche, traslado) y mirar las capturas como si fueras otra persona.

### Cómo se entrega
Cuatro PRs, en orden. Cada uno:
- con sus tests (los que miran lo que se mueve se adaptan sin perder casos; nada se debilita ni se borra);
- con **capturas a 375 y 390 px de cada pantalla que cambia**, en la descripción del PR o en `docs/capturas/<pr>/`;
- **sin merge hasta que el orquestador revise las capturas**.

### PR 1: el esqueleto (navegación y perfil)
Rama `claude/ninera-esqueleto`. Plan ya aprobado por Diego el 23/11, con las notas del orquestador:

- **Barra fija abajo**, como cualquier app: Inicio, Mensajes (con el número de no leídos), Guía y Perfil. Una sola barra para toda la app; cada pantalla dice si la muestra.
  - Se ve en Inicio, Mensajes, Guía (con sus lecciones), Perfil y Avisos.
  - Se esconde en el login, en las pantallas de antes de entrar (invitación, instalar, activar avisos, "Completa esto una sola vez") y en los formularios con su propio "Guardar" (cierre, firma, carsitting, temporada, ficha, editar perfil).
  - En Mensajes se esconde mientras se escribe, para que el teclado no la deje encima del cuadro de texto.
  - Si la base no tiene el chat, no aparecen Mensajes ni la campanita; si no tiene la guía, no aparece la pestaña Guía. Perfil está siempre, porque ahí se cierra la sesión.
- **Avisos** pasan a una **campanita** arriba a la derecha del inicio, con un puntito si hay nuevos.
- El número de no leídos de la pestaña y el puntito de la campanita **se actualizan solos con Realtime**, como hoy los botones.
- **Perfil** reemplaza "Mi perfil" y "Mi cuenta":
  - arriba, tarjeta con la foto aprobada (o las iniciales en un círculo), el nombre y el celular; tocarla abre "Tu foto";
  - **Mi trabajo**: Servicios, Zonas y Cobro. Cada fila abre una pantalla chica que guarda solo eso y deja lo demás como estaba;
  - **Papeles**: Guía (estado y hasta cuándo, abre la guía), RCP (abre su edición) y Carsitting (solo si hace traslados);
  - **Cuenta**: Avisos, Cambiar contraseña y Cerrar sesión.
- **Avisos en Perfil**: no se pueden apagar desde la app (son obligatorios). Se muestra "Activados" en verde, o "Apagados" con el botón "Activarlos" (o los pasos de Ajustes si el celular los bloqueó). Sin interruptor.
- **Cambiar contraseña**: pide la nueva dos veces (mínimo 8 caracteres), con `auth.updateUser`. Si Supabase pide reautenticación, avisa que le pida un link nuevo al equipo.
- **Borde del iPhone**: se pasa a `viewport-fit=cover` para que la barra no choque con la rayita de abajo. Revisar también arriba: el título y la campanita no pueden quedar debajo de la hora y la batería (`safe-area-inset-top`), en todas las pantallas, incluidas las que esconden la barra.
- "Completa esto una sola vez" (la primera vez) queda igual.
- Los links chiquitos de abajo y los botones grandes "Mensajes" / "Avisos" se van.
- La maqueta `docs/maquetas/app-ninera.html` se commitea en este PR.
- Toca `ninera/` (index, estilos, base, inicio, perfil, chat, cuenta) y unos 10 archivos de tests que buscan "Mi perfil", "Mi cuenta", "La guía" o los botones Mensajes y Avisos. Suma `tests/ninera-esqueleto.spec.js`. Sin migración, sin datos y sin Edge Functions.

### PR 2: la tarjeta de hoy
- La tarjeta muestra **el recorrido** y **un solo botón grande** con lo que toca ahora:
  - sitting: Salí, Entrar, Cerrar ("Estoy saliendo", "Ya entré", "Llegaron los padres");
  - traslado: Salí, Los busqué, Los dejé ("Estoy saliendo", "Ya los busqué", "Ya los dejé");
  - fijo: solo lo que corresponde hoy (los fijos no tienen "Estoy saliendo" en sitting).
- Todo lo demás ("Voy a llegar tarde", "Estoy afuera y no me abren", "No encuentro la casa", "No están los chicos") va en **"Algo pasó"**, que abre una hoja desde abajo.
- "Ficha de la familia" y "Para este sitting" como **dos accesos chicos lado a lado** debajo de la tarjeta. "Cómo llegar" sigue en la tarjeta del traslado (al origen antes de "Ya los busqué", al destino después).
- Arreglar "Familia: Familia U.": mostrar algo legible (por ejemplo "Familia de Carolina A." cuando hay nombre de madre, o el apellido de la familia).
- Las tarjetas de pedidos ("Pedidos para responder", "Esperando confirmación", "¡Quedaste seleccionada!") con el mismo molde: día grande, datos en renglones cortos, "No puedo" y "Puedo" lado a lado.
- El aviso "Tu sitting empieza en 1 hora" sigue abriendo la tarjeta del día (lo de que lleve a "Para este sitting" es un pendiente aparte, para después de la prueba real).

### PR 3: la guía
- Bug: el título de cada pregunta del repaso va **adentro** de la tarjeta.
- Repaso de **a una pregunta por pantalla**, con barra de progreso y la explicación al contestar.
- **Preguntas sin trampa**: reescribir en positivo las que preguntan "¿qué NO hacés?" (por ejemplo "Un chico convulsiona con fiebre. ¿Qué hacés?"), con la misma respuesta correcta reformulada. Listar en el PR cada pregunta antes y después: **el contenido es de Paulina y lo aprueba ella** antes del merge. Si cambia el contenido o la versión, actualizar también `app_config 'guia'` (las lecciones obligatorias) por migración, como dice `.claude/rules/ninera.md`.
- **"0 de 7 leídas" después de firmar**: con la guía firmada y vigente, cada módulo muestra "Leída" con el check y la fecha de la firma; el contador aparece solo cuando falta algo (guía nueva, vencida o versión nueva).
- **"Ver la guía como niñera"** desde el panel (en la ficha de la niñera o donde tenga más sentido), para que Paulina recorra todo (lecciones, repasos, firma de prueba) **sin que se guarde nada** en la base.

### PR 4: el perfil por dentro
- **Cobro**: en vez del texto libre, el banco elegido de una lista (bancos y billeteras de Uruguay; la lista va en el PR para que Diego la confirme), la moneda (pesos o dólares) y el número de cuenta. Se pueden agregar varias cuentas.
  - Se guarda **en el mismo formato de texto que hoy** (una cuenta por renglón), para que Por pagar y "Copiar" del panel sigan andando sin cambios.
  - Al abrir, interpreta las cuentas ya cargadas; si no puede, las deja como texto editable.
- **Fotos**: botón propio con vista previa (redonda en la foto de perfil), nunca el "Seleccionar archivo" del navegador. Lo mismo en carsitting, certificado de RCP y comprobantes del cierre.
- "Carsittings" pasa a "Traslados" en servicios.

---

## 7. Cómo revisa el orquestador

Diego no quiere probar paso a paso: el orquestador revisa lo visual y lo técnico por él.
- Cuando Claude Code sube un PR, Diego le pasa el número al orquestador.
- El orquestador trae la rama, mira el diff, corre lo que haga falta y revisa las capturas (puede sacar las suyas con el simulador a 390 px).
- Devuelve un mensaje para Claude Code con lo que hay que cambiar, o el OK para mergear.
- Lo único que no se puede revisar sin un celular real (que lleguen los push, la cámara, el teclado del iPhone) queda para la prueba con Paulina.

---

## 8. Después del rediseño

1. **Auditoría de espaciado en los modales del panel**. Ejemplo: en la ficha de la niñera, "Link para cambiar la contraseña" tiene los botones Cerrar / Copiar mensaje / Abrir WhatsApp pegados al recuadro del mensaje. Diego dice que hay varios así. Revisar todos los modales a 390 y 1280 px.
2. **Volver a grabar los videos 2 y 3** (pedido de punta a punta y el día del sitting) con la app nueva, con música y con el recuadro que marca dónde se toca.
3. **Prueba con Paulina**, en una sola sesión de una hora:
   - Paulina hace de admin en la compu y de niñera en su celular, con la cuenta de "Niñera (práctica)" (Diego le pasa la contraseña). Puede hacerlo sola o con Diego.
   - Recorrido: se manda un WhatsApp inventado pidiendo un sitting para hoy (que empiece 40 minutos después y dure una hora) → "Pegar WhatsApp" → "Elegir niñeras" → "Puedo" en el celular → "Asignar" en Hoy → "¡Quedaste seleccionada!" → "Para este sitting" y la ficha → "Estoy saliendo", "Voy a llegar tarde", "Ya entré" → cierre con un gasto con foto → "Cierre de los fijos" en Hoy.
   - Va anotando (audios o mensajes a sí misma) todo lo que no le guste o le confunda. Después Diego le pasa las notas al orquestador, que revisa en la base que todo haya quedado bien y arma la lista de cambios.
   - Más adelante, una segunda sesión corta para el carsitting y un traslado.
4. **Antes de las niñeras reales**:
   - que las dueñas aprueben los textos provisorios (`docs/fase1/textos-provisorios.md`), mejor en un documento cómodo o durante la prueba;
   - apagar `solo_practica` por SQL, **con OK de Diego**;
   - borrar los datos de práctica con respaldo previo (`decisiones.md` 4.17).

---

## 9. Decisiones tomadas (no volver a proponer lo contrario)

- La app **nunca confirma sola** a una niñera: la niñera dice "Puedo" / "No puedo" y una admin elige.
- Un pedido en curso sale solo en "Pedidos en curso", no también en "Sin resolver".
- Regla del CV en "Perfiles para la madre": a las que ya fueron a esa casa va solo el nombre; una nueva entra recién cuando una admin revisa su perfil. CV como PNG, edad automática, sin generar en lote.
- Un traslado es un viaje (ida y vuelta son dos pedidos). En los fijos de traslado: solo "Ya los busqué" / "Ya los dejé" y el cierre.
- El gasto del cierre queda en el cierre hasta que una admin elige quién lo paga.
- Por cobrar se marca de un toque, sin modal (queda el "Deshacer").
- PDF para la madre: sin notas del sistema; lo editado en la vista previa no cambia el registro.
- Confirmación para la madre: "el [día] a las [hora inicio], por [horas]. El total es $[monto]", sin hora de fin (dueñas, 06/11).
- Mismo WhatsApp pegado dos veces: avisa, no bloquea ("Ver el que ya está" / "Crear igual").
- Juegos de la guía: quedan como están (Paulina).
- Pagos a niñeras: manuales, desde Mercado Pago. Sin links de pago ni QR. El pago automático quedó descartado.
- Pedido desde WhatsApp pegando los mensajes (sin la API de WhatsApp por ahora).
- Supabase: intentar no pasar al plan pago y no planteárselo a las dueñas. Si aparece un límite del plan gratis con niñeras reales, avisarle a Diego con el dato concreto.
- La app siempre en modo claro.
- Rediseño del panel: en pausa por decisión de las dueñas (prefieren la navegación actual); lo que sirva se mete de a una pieza. **El rediseño de ahora es solo de la app de niñeras.**

---

## 10. Pendientes sueltos (además de `docs/pendientes.md`)

- **Suscripciones push viejas**: cuando Paulina, Delfina y Fede activen los avisos en la dirección nueva, borrar las de la dirección vieja (SQL B de `docs/mudanza-pages.md`, con respaldo y OK de Diego).
- **Términos y condiciones**: falta el texto que se les manda a las madres nuevas. Lo arma el orquestador a fin de diciembre, partiendo de la página "Parents' Break: Información general y términos y condiciones" de setiembre. Más adelante, que la madre los acepte desde un link.
- **Selector de bancos** en el perfil de la niñera: va en el PR 4.
- **Aviso de 1 hora antes** que lleve a "Para este sitting": para después de la prueba real.
- **Mensaje guardado para las chicas** (sección 11): se manda recién cuando las niñeras reales empiecen a usar la app.
- Opcional para Diego: sacar el dominio viejo de los dominios permitidos de la clave de TomTom.

---

## 11. Mensaje guardado para las dueñas

Para mandar **recién** cuando las niñeras reales empiecen a usar la app (no antes):

> Novedades de la app de las niñeras:
> - Pedidos: pegan el WhatsApp de la madre, la app sugiere niñeras y se lo manda a las que elijan. Ellas responden "Puedo" o "No puedo" desde la app. En Hoy, "Pedidos en curso" muestra quién puede, arma el mensaje con los perfiles para la madre y asignan con un toque. La elegida recibe "¡Quedaste seleccionada!" con los datos.
> - Traslados: igual que los sittings, solo a niñeras con el carsitting aprobado.
> - Guía obligatoria: cada niñera la lee y la firma con el dedo una vez por año. Sin eso no le llegan pedidos.
> - Carsitting: lo completan desde la app con las fotos, y ustedes lo aprueban en Hoy.
> - El día del sitting: marcan "Estoy saliendo", "Ya entré" y "Voy a llegar tarde"; en traslados, "Ya los busqué" y "Ya los dejé". Al terminar cierran con la hora, los gastos con foto y comentarios. Ustedes lo revisan en Hoy, en "Cierre de los fijos".
> - Ficha de la familia: la llena una niñera y le queda cargada a la próxima que vaya a esa casa.
> - "Para este sitting": cada niñera ve la guía según la edad de los chicos, los juegos y los teléfonos de emergencia.
> - Chat con cada niñera desde su ficha.

---

## 12. Trampas conocidas

- **Caché**: si algo "no cambió" después de publicar, primero es caché (Cmd+Shift+R en la compu; cerrar y abrir la app instalada en el celular).
- **Tests en paralelo**: Playwright reutiliza el servidor del puerto 4173 aunque sea de otro worktree; con otra sesión trabajando, correr con `PUERTO_TESTS=4191`.
- **Reloj en los tests**: con `page.clock.setFixedTime` las animaciones no avanzan (los gráficos de Chart.js quedan vacíos en las capturas si no se apaga la animación).
- **Simulador de la niñera**: toma la hora al abrir (`abrirAppNinera(..., { ahora })`); para avanzar el reloj en un recorrido hay que volver a abrir la app.
- **`[hidden]` con `display:grid`**: un elemento con `display` propio ignora el atributo `hidden` si no hay una regla `[hidden]{display:none}` (pasó en el kit de juegos).
- **Constantes de texto con coma** en el nivel superior de dos archivos distintos dan una "global duplicada" falsa en `estatico.spec.js`.
- **Fechas**: "hoy" siempre con `todayISO()` (Montevideo), nunca `toISOString().slice(0,10)`.
- **Nunca repintar la app entera** ante eventos de auth o al volver de segundo plano: ya causó pérdida de entrevistas.

---

## 13. Primer paso para la sesión nueva

1. Leer `CLAUDE.md` entero, `docs/fase1/reglas-del-negocio.md` y este archivo.
2. Abrir `docs/maquetas/app-ninera.html` a 390 px.
3. `git pull` en `main` y crear (o retomar, si existe localmente) la rama `claude/ninera-esqueleto`.
4. Escribir el plan del PR 1 en `docs/` (ya aprobado, sección 6), hacerlo, y subir el PR con las capturas. No mergear: avisar a Diego para que se lo pase al orquestador.
