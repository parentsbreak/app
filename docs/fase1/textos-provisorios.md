# Textos provisorios de la fase 1 (para que los vean Paulina y Delfina)

Textos que la app necesitó y no están en `textos.md`. Los escribió Claude siguiendo las reglas de
ese archivo (en "tú", sin plata, sin suponer que quien lee es admin). Si las dueñas cambian
alguno, se corrige en el código en un PR y se mueve a `textos.md`. Se van sumando por etapa.

## Etapa 1: cuenta, invitación, instalar, avisos

Pantalla de invitación y contraseña:
- "Repite la contraseña" (segundo campo).
- "Entrarás con tu celular ••• 001 y esta contraseña." (debajo de los campos; los 3 números son los
  últimos del celular de la niñera).
- "Guardar contraseña" (botón).
- Cuando el link es para cambiar la contraseña (ya tenía cuenta): título "Crea una contraseña nueva"
  y texto "[nombre], con esta contraseña vas a entrar a la app de Parents' Break."
- Link inválido (no vencido): "Este link no es válido. Pídele uno nuevo al equipo por WhatsApp."
- Cuenta dada de baja: "Tu cuenta no está activa. Escríbenos por WhatsApp."
- Celular mal cargado en la ficha: "Tu número de celular no es válido. Avísale al equipo para
  corregirlo."
- Falla al crear la cuenta, error del servidor: "No pudimos crear tu cuenta. Avisa al equipo de
  Parents' Break."
- Falla al crear la cuenta, sin internet: "No pudimos crear tu cuenta. Revisa tu conexión a internet
  y vuelve a intentar."
- Desde un link vencido o inválido, botón "Entrar con mi celular".

Entrar:
- "Entra a tu cuenta", "Celular", "Contraseña", "Escribe tu contraseña", botón "Entrar".
- Celular mal escrito: "Revisa el número de celular".
- Contraseña incorrecta: "El celular o la contraseña no son correctos".
- Muchos intentos seguidos: "Demasiados intentos. Espera un minuto y vuelve a intentar."
- Sin internet: "No pudimos entrar. Revisa tu conexión a internet y vuelve a intentar."
- "¿Olvidaste tu contraseña?" → "Pídele un link nuevo al equipo por WhatsApp."

Instalar:
- Después de los 4 pasos: "Después de instalarla, entra con tu celular y la contraseña que creaste."
  (en el iPhone, la app instalada no comparte la sesión con Safari).
- Botón "Ya la instalé".
- En el inicio, si abrió la app en el navegador sin instalarla: "Instala la app para recibir los
  pedidos." con el botón "Ver cómo".

Avisos:
- Botón "Activar avisos" y link "Ahora no".
- "Avisos activados."
- "Los avisos siguen apagados. Actívalos en Ajustes."
- "Este celular no puede recibir avisos desde el navegador. Instala la app y ábrela desde el ícono."
- "No pudimos activar los avisos. Revisa tu conexión a internet y vuelve a intentar."

Inicio y cuenta:
- Saludo "¡Hola, [nombre]!" (solo "¡Hola!" si no tenemos el nombre).
- "Mi cuenta" (link al pie) → "Cerrar sesión".
- "No pudimos cerrar la sesión. Revisa tu conexión a internet y vuelve a intentar."
- "No pudimos abrir la app." (error de arranque, con "Reintentar").
- Copiar un texto cuando el celular no deja usar el portapapeles: "Cópialo de aquí", "Copiar el
  link", "Link copiado."

Mensaje de WhatsApp para cambiar la contraseña (lo manda la admin desde la ficha):
- "¡Hola [niñera]! Con este link puedes crear una contraseña nueva: [link]. Vale por [N] días."

## Etapa 2: perfil

Los títulos y campos fijos ("Completa esto una sola vez", "¿Qué servicios realizas?", "Sittings /
Traslados / Ambos", "Zonas donde puedes tomar servicios", "Datos bancarios para pagarte") son los
de `textos.md`. Lo que se sumó:
- Debajo de los datos bancarios: "Una cuenta por renglón: banco, tipo y número (por ejemplo: BROU caja
  de ahorro 001234567)." (cada renglón es una cuenta aparte en Por pagar, con su "Copiar").
- Con más de 10 cuentas: "Puedes cargar hasta 10 cuentas."
- "Tu foto (opcional)" y debajo "La ve el equipo y, si la aprueban, pasa a tu perfil."
- Si ya mandó una foto: "Foto enviada el [dd/mm], el equipo la va a revisar."
- Al marcar Traslados o Ambos: "Los datos del auto se cargan en Carsitting, en tu Perfil."
- Botón "Guardar". En "Mi perfil" (la misma pantalla para cambiar algo después), además "Volver".
- Sin zona marcada: "Elige al menos una zona." Sin servicio marcado: "Elige qué servicios realizas."
- Al guardar: "¡Listo! Tu perfil quedó guardado."
- Si la foto no es una imagen que se pueda subir (por ejemplo HEIC o un PDF): "La foto tiene que ser
  JPG o PNG."
- Si falla la foto: "No pudimos subir tu foto. Revisa tu conexión a internet y vuelve a intentar."
- Si falla el perfil: "No pudimos guardar tu perfil. Revisa tu conexión a internet y vuelve a
  intentar."
- Si no se puede abrir "Mi perfil": "No pudimos abrir tu perfil. Revisa tu conexión a internet y
  vuelve a intentar."
- En el inicio, al pie: "Mi perfil" (al lado de "Mi cuenta").

## Etapa 2: próximos sittings

En el inicio, debajo de "No tienes pedidos por ahora.":
- Título "Próximos sittings" y, mientras carga, "Cargando…".
- Los días: "Hoy", "Mañana" o el día abreviado y la fecha ("jue 30/10").
- Cada sitting: el horario ("18:00 a 22:00"; sin hora de fin, "desde las 18:00"; si termina después
  de medianoche, "22:00 a 02:00, termina al día siguiente"; sin hora, "horario a confirmar"), "Sitting"
  o "Traslado" con la zona, "Familia: [nombre + inicial]" y "Chicos: [cantidad y edades]".
- Sin sittings: "No tienes sittings próximos."
- Si no carga: "No pudimos cargar tus sittings. Revisa tu conexión a internet y vuelve a intentar." con
  el botón "Reintentar".

Al tocar un sitting (detalle):
- Arriba "Sitting" o "Traslado" y "[día], [horario]"; después "Zona:", "Familia:", "Chicos:" y
  "Dirección:" (en un traslado, "Desde:" y "Hasta:").
- Si todavía no está confirmado: "La dirección aparece el día del sitting."
- Botones "Cómo llegar" (abre el mapa con la dirección; en un traslado, con el destino) y "Agregar al
  calendario".
- En el calendario el evento se llama "Sitting Parents' Break" (o "Traslado Parents' Break"), con la
  dirección y en la descripción la madre y los chicos.

## Etapa 3: chat y avisos

En el inicio, debajo de "Próximos sittings": dos botones grandes, "Mensajes" y "Avisos", cada uno con
un número si hay algo sin leer. Los avisos de mensajes del chat no se cuentan en "Avisos" (ya están en
"Mensajes").

El chat ("Mensajes"):
- Arriba "Volver", el título "Equipo de Parents' Break" y debajo "Contáctate con una operadora de
  Parents' Break." (de `textos.md`).
- Los mensajes del equipo a la izquierda con el nombre de quien escribió; los suyos a la derecha. Cada
  uno con la hora ("10:00") o, si no es de hoy, la fecha y la hora ("03/10 10:00").
- Mientras carga, "Cargando…". Sin mensajes: "Todavía no hay mensajes."
- Si no carga: "No pudimos cargar los mensajes. Revisa tu conexión a internet y vuelve a intentar." con
  el botón "Reintentar".
- Abajo, el campo con "Escribe tu mensaje" y el botón "Enviar".
- Si falla al mandar: "No pudimos enviar tu mensaje. Revisa tu conexión a internet y vuelve a
  intentar." (lo escrito queda).
- Si el mensaje pasa de 2.000 caracteres: "Tu mensaje es muy largo. Escríbelo en partes más cortas."

Los avisos ("Avisos"):
- Arriba "Volver" y el título "Avisos". Cada aviso con su título, el texto y la hora o la fecha (como
  en el chat); los que no había leído, marcados con una raya de color al costado.
- Sin avisos: "No tienes avisos."
- Si no carga: "No pudimos cargar tus avisos. Revisa tu conexión a internet y vuelve a intentar." con
  el botón "Reintentar".

## Etapa 9: temporada y avisos

Avisos obligatorios al entrar a la app (31/10/2026):
- La pantalla "Activa los avisos" sale cada vez que entra con los avisos apagados. Ya no tiene "Ahora no":
  queda solo "Activar avisos". El link chico "Seguir sin avisos" aparece recién si activarlos falló por la
  conexión o la base (así nunca queda atrapada); vale hasta cerrar sesión o recargar la app.
- Si el permiso quedó bloqueado: título "Los avisos están bloqueados" y "Para recibir tus pedidos, actívalos
  desde los Ajustes de tu celular."
- "iPhone: Ajustes > Notificaciones > Parents' Break > Permitir notificaciones."
- "Android: mantén apretado el ícono de la app > Información de la app > Notificaciones > actívalas."
- Botón "Ya los activé" (vuelve a probar; si siguen apagados, "Los avisos siguen apagados. Actívalos en
  Ajustes.") y el mismo link "Seguir sin avisos".

La temporada en la app (31/10/2026, textos nuevos, a confirmar con las dueñas):
- Tarjeta del inicio sin cargar: "¿Dónde vas a estar esta temporada?" / "Marca dónde vas a estar cada
  quincena. Te lleva un minuto." y botón "Marcar". Al día: "Tu temporada", un renglón por lugar
  ("Punta del Este: enero y febrero completos") o "Toda la temporada en Montevideo.", y botón "Cambiar".
- Pantalla: "Ver el resto del año" / "Ocultar el resto del año", "Todo el verano en Punta", "¿Dónde?".
- Errores: "Te falta marcar 1 quincena." / "Te falta marcar N quincenas.", "Escribe dónde vas a estar.",
  "No pudimos guardar tu temporada. Revisa tu conexión a internet y vuelve a intentar.", "No pudimos abrir tu
  temporada. Revisa tu conexión a internet y vuelve a intentar." Si la base dice que falta el grupo de Punta
  (reintentar no sirve): "No pudimos guardar tu temporada. Avisa al equipo de Parents' Break." Al guardar: "¡Listo! Guardamos tu temporada."
- Toast al activar los avisos desde la pantalla obligatoria o desde "Ya los activé": "Avisos activados."
- Pantalla de temporada: encabezado "Marca dónde vas a estar cada quincena." y filas "1ra quincena de diciembre" /
  "2da quincena de diciembre" ... (de diciembre a marzo, y de abril a noviembre en "Ver el resto del año"); botones
  "Punta del Este", "Montevideo", "La Paloma", "Fuera del país", "Otro"; "Guardar" y "Volver".

Panel de las admins (voseo, 31/10/2026):
- Fila de una niñera con app en el panel de temporadas: "Se la pide la app" (en lugar de "Pedirle por WhatsApp").
- Fuente de la temporada: "la cargó ella en la app".
- Ficha de la niñera, sección "Temporada": "Sin temporada cargada" (también si es de la temporada anterior); si
  está al día, "Toda la temporada en Montevideo." o un renglón por lugar ("Fuera del país: 1ra de marzo", "Otro
  (Rocha): 2da de marzo", "La Paloma: enero") y la fuente.

## Etapa 5: pedidos (02/11/2026, esperan a las dueñas)

App de niñeras ("tú"):
- Tarjeta del pedido: "Responde lo antes posible" (cuando ya pasó la hora límite y el pedido sigue abierto).
- Pedido que ya se asignó o se canceló: "Este pedido ya no está abierto." (aviso arriba de las secciones).
- Pedido en "Esperando confirmación": "Dijiste que puedes".
- Fallas: "No pudimos cargar tus pedidos. Revisa tu conexión a internet y vuelve a intentar.", "No pudimos enviar tu
  respuesta. Revisa tu conexión a internet y vuelve a intentar.", "No pudimos guardar tus días. Revisa tu conexión a
  internet y vuelve a intentar." y "No pudimos cargar tus días. Revisa tu conexión a internet y vuelve a intentar."
- Campo "Otro motivo" (accesibilidad, no se ve): aria-label "Escribe el motivo". Si lo deja vacío, la respuesta se manda igual.

Panel de las admins (voseo):
- "Pegar WhatsApp" (Agenda): "Pegá el mensaje de la madre. Podés pegar varios mensajes seguidos.", botón "Armar pedido", error
  "Pegá el mensaje de la madre." y, sin conexión, "No se pudo conectar con el asistente: revisá internet y probá de nuevo.".
- Ticket: "Confirmá la familia ("Es esta") o elegí otra.", "Confirmá la familia para ver sus chicos.", "Elegí de la lista a la
  niñera que pidió la madre, o dejá el campo vacío.", "Esto parece [un cambio / una cancelación / otra cosa], no un pedido
  nuevo.", "No se creó nada: otra admin ya pasó este pedido a la Agenda (o lo descartó). Cerrá para ver cómo quedó.", "Falta
  actualizar la base: la solicitud se guardó sin [...] (quedan en el mensaje). Avisale a Diego."
- "Elegir niñeras": "Tildá al menos una niñera.", "Antes de mandar, resolvé las dudas del pedido.", "Falta el precio por hora de
  [niñera].", "Faltan los chicos de la familia: cargalos en su ficha.", "Este pedido no tiene una familia de la lista: para
  mandarlo por la app, la familia tiene que estar cargada.", "Por ahora, por la app solo se mandan pedidos de práctica. Para
  este, usá "Asignar" o WhatsApp.", "No se pudo leer todo el historial de las niñeras: el orden puede no ser el de siempre.".
- Errores de "Enviar a N": "No se mandó: mientras elegías, alguien asignó o canceló este pedido. Cerrá para ver cómo quedó.",
  "[Niñera] ya no puede recibir pedidos por la app: destildala.", "Hay niñeras reales tildadas junto con una de práctica.",
  "Este pedido es de un día que ya pasó.", "El precio por hora de [niñera] no es válido.", "Falta actualizar la base para mandar
  por la app: avisale a Diego.", "[Niñera] ya no está en la lista: destildala.", "Hasta 40 por vez." (también al querer tildar
  la número 41).
- Familia: casilla "No acepta niñeras nuevas"; "Se guardó lo demás. Falta actualizar la base y "No acepta niñeras nuevas" no se
  guardó. Avisale a Diego.".
- Preferencia de avisos "Pedidos de la app": "Cuando una niñera dice que puede o entra un pedido de WhatsApp".

## Etapa 6: elección, avisos y mensajes a la madre (01/11/2026, esperan a las dueñas)

Ningún texto nuevo lleva "·" (Diego, 01/11/2026). Los corchetes se completan solos con los datos del pedido.

App de niñeras ("tú"):
- Tarjeta arriba del inicio: "¡Quedaste seleccionada!", con "[Día] [dd/mm], [horario]. Ya tienes todos los datos." y el botón
  "Ver los datos". El detalle que abre lleva ese mismo título.
- "(aproximada, se puede extender)" después del horario, solo si el horario del pedido es aproximado (tarjeta del pedido,
  "¡Quedaste seleccionada!" y detalle).
- Aviso a la que dijo "Puedo" y no fue elegida: "Este pedido ya se cubrió: [día]. Gracias por responder. ¡Te tendremos en cuenta
  para el próximo!" (una sola vez).
- Aviso si se cancela: "Se canceló el pedido del [día]. Gracias por responder." (una sola vez).
- Detalle del sitting: "Indicaciones:" (solo lo que la admin escribió para la niñera), "Precio por hora:" (solo si lo hay),
  "Cómo llegar" con las opciones "Google Maps", "Waze" y "Mapas".
- Sin el registro del sitting cargado: "Los datos todavía no están completos: escríbenos." (PROVISORIO).

Panel (voseo):
- Hoy: "Pedidos en curso". Falla: "No se pudieron cargar los pedidos en curso. Revisá la conexión." con "Reintentar".
- Tarjeta: "[Familia], [día dd/mm], de [hh:mm] a [hh:mm]", "Pueden 2, no puede 1, falta responder 1. Mandado a 4 a las 14:05."
  (singular y plural; lo que está en cero no se dice), por niñera "$250 por hora. Ya fue 5 veces." / "Ya fue 1 vez." / "Nueva para
  esta familia.", "La pidió la madre y puede".
- Botones: "Asignar y confirmar a la madre", "Asignar", "Perfiles para la madre", "Preguntar a más niñeras", "Todavía buscando",
  "No conseguimos", "Cancelar el pedido" (en el modal de la Agenda el botón sigue diciendo "Cancelar solicitud").
- Cancelar: "¿Cancelar el pedido? A las niñeras que dijeron que pueden por la app les llega un aviso de que se canceló." y, si
  otra admin se adelantó, "No se canceló: mientras tanto alguien más asignó o canceló este pedido. Fijate cómo quedó.".
- "No se encontró ese pedido en la Agenda." (al tocar "Preguntar a más niñeras" desde Hoy).
- "Asignar": "Pago a la niñera" con "[N] horas a $[monto] por hora, lo que se le ofreció." (o "Sin hora de fin: el pago se calcula
  cuando la cargues en Sittings & traslados."), "[niñera] dijo que no puede. Si lo arreglaron por otro lado, la podés asignar
  igual.", "[niñera] todavía no respondió.", "Dirección de la familia" con "Falta en su ficha y hace falta para asignar: la niñera
  la ve recién cuando queda confirmada. Se guarda en la ficha.", "Falta la dirección de la familia. Escribila para asignar: la
  niñera la ve cuando queda confirmada.", "No se pudo guardar la dirección. No se asignó.".
- "Quién recibe qué": "A [niñera] le llega "¡Quedaste seleccionada!" con los datos del sitting.", "A [niñera] no le llega aviso por
  la app: avisale por WhatsApp.", "[niñera] no tiene la app: avisale por WhatsApp.", "A [niñeras] le llega / les llega que ya se
  cubrió.", "[niñera] dijo "Puedo" y no le llega aviso por la app: avisale por WhatsApp." (y la versión en plural), "A las que no
  respondieron no les llega nada: el pedido se les va solo.", "Después sale el mensaje para la madre, para copiar o mandar por
  WhatsApp.".
- Errores al asignar: "No se cargó nada: mientras elegías, alguien más ya asignó este pedido (o lo canceló). Cerrá para ver cómo
  quedó.", "Además, el pedido quedó como confirmado sin niñera: avisale a Diego.", "Este pedido ya no está abierto: alguien más lo
  asignó o lo canceló. Cerrá para ver cómo quedó.".
- Confirmación: "Confirmación para la madre", "[niñera] quedó seleccionada. Ya le llegó el aviso." (solo si la base mandó el aviso;
  si no, "[niñera] quedó asignada.").
- Mensaje para la madre (todas las plantillas): "Armando el mensaje…", "Copiar", "Abrir WhatsApp", "Mensaje copiado.", "Falta el
  teléfono de la familia.", "No se pudo leer el teléfono de la familia: copiá el mensaje.", "Falta [dato] para completar el mensaje."
  (con "Faltan las niñeras para completar el mensaje."), "Completá lo que falta antes de mandarlo.", "El mensaje está vacío.".
- "Guardar como plantilla": "Escribí el mensaje antes de guardarlo como plantilla.", "La próxima vez va a salir así. Lo que está
  entre corchetes se completa solo.", "Cambia el mensaje de las tres admins.", "Volver", "Guardar plantilla", "Plantilla guardada.
  La próxima vez el mensaje sale así.", "No se pudo guardar la plantilla: [motivo]".
- Perfiles para la madre: "Cargando las respuestas…", "Ya fue a esa casa: va solo el nombre.", "Nueva para esta familia.", "Ver
  ficha", "Revisé su perfil", "Adjuntá en WhatsApp el CV de [niñeras].", "[niñera] todavía no tiene CV: generalo desde su ficha.",
  "Todavía ninguna niñera dijo que puede. Cuando alguna responda, armás el mensaje desde acá.".
- Horario aproximado: casilla "Horario aproximado (se puede extender)" (el pedido pegado y "+ Nueva solicitud"), "aproximado" en
  la tarjeta de la Agenda y en el modal, y "Falta actualizar la base: la solicitud se guardó sin la marca de horario aproximado.
  Avisale a Diego.".

Avisos (push):
- A la elegida: "¡Quedaste seleccionada!" con "[día] a las [hh:mm]. Ya tienes todos los datos en la app."
- A las que dijeron "Puedo" y no fueron elegidas: "Gracias por responder" con "Este sitting ya quedó cubierto. ¡Te tendremos en
  cuenta para el próximo!"
- Si se cancela: "Se canceló el pedido del [día]" con "Gracias por responder."
- Recordatorio a la que no respondió (10 min antes del límite): "Sitting [dd/mm]" con "¡Hola! Avísame por favor si estarías
  disponible."
- A las admins: "Puede 1 niñera para el pedido de [familia]" / "Pueden [N] niñeras para el pedido de [familia]" con "Mandale los
  perfiles a la madre."; "Nadie respondió el pedido de [familia]" con "Preguntale a más niñeras."; "[familia] hoy a las [hh:mm]
  sigue sin niñera" con "Mirá las respuestas." (si ya hay pedido mandado) o "Elegí a quién mandárselo.".

Plantillas para la madre (editables, `[madre]` es la primera palabra del nombre de la familia):
- Perfiles: "¡Hola [madre]! Te paso las niñeras disponibles para el [día] a las [hora inicio]:" y debajo, una por renglón, "- [niñera]"
  o "- [niñera] (te paso su CV)", y "Avísame cuál preferís y te la confirmo."
- Confirmación: "¡Hola [madre]! Confirmamos a la niñera [niñera] el [día] a las [hora inicio]."
- Todavía buscando: "¡Hola [madre]! Estamos viendo quién puede [cuándo]. Te avisamos a la brevedad." ([cuándo] es "hoy" o "el sábado
  07/11").
- No conseguimos: "¡Hola [madre]! Lamentablemente para el [día] no conseguimos a nadie. ¿Te sirve otro horario?"

Revisión final (01/11/2026, PROVISORIOS):
- Niñera, push viejo de un pedido en el que la eligieron y ya vio sus datos (o que ya no se lee): "Si te eligieron, lo ves en
  Próximos sittings." (antes decía "Este pedido ya no está abierto.", que asusta a la elegida; ese texto queda para cuando responde
  y el pedido se cerró).
- Panel, cancelar un pedido ya asignado (nadie recibe aviso): "¿Cancelar el pedido? A [niñera] no le llega ningún aviso: avisale por
  WhatsApp y cancelá el registro en Sittings & traslados." (sin nombre: "A la niñera").
- Panel, línea de respuestas de "Pedidos en curso": se vuelve a decir el plazo, "Pueden 2, no puede 1, falta responder 1. Mandado a 4
  a las 14:05. Responder antes de las 14:35."
- Nota para las dueñas: la plantilla "perfiles" mezcla "Avísame" (tú) y "preferís" (vos). Decidir con cuál queda, porque la madre lo lee igual.

## Etapa 4: guía obligatoria y firma anual (02/11/2026, esperan a las dueñas)

Pregunta para las dueñas: la guía está en voseo (igual a la publicada: "Tocá", "Llegá") y el resto de la app en tú.
¿La pasamos a tú? Hoy queda tal cual (Diego y el orquestador, 02/11/2026).

App de niñeras (tú, PROVISORIOS salvo los de textos.md 6):
- Tarjeta del inicio, nueva o sin plazo: "Guía obligatoria" / "Antes de tu primer sitting. Lee Protocolos y RCP y primeros auxilios, y
  firma al final. Hasta que lo termines no te llegarán pedidos." Botón "Empezar" (o "Seguir" si ya leyó algo). (textos.md 6)
- Con plazo (ya trabajaba): "... Tienes hasta el [dd/mm] para completarla." (textos.md 6; la fecha es el último día completo, el anterior al vencimiento)
- Todo leído, sin firmar: "Ya leíste todo" / "Solo te falta firmar." Botón "Firmar".
- Pasó el año de la firma, en los 7 días de gracia: "Repasa la guía" / "Hace un año que hiciste Protocolos y RCP. Repásalos y firma de
  nuevo antes del [dd/mm] para seguir recibiendo pedidos." Botón "Repasar".
- Vencida la gracia: "Repasa la guía" / "Hace un año que hiciste Protocolos y RCP. Hasta que los repases y firmes de nuevo no te
  llegarán pedidos."
- Pie del inicio: "La guía". Índice: "Guía", "Tu guía está al día.", "Obligatorio", "[n] de [m] leídas", "[m] lecciones" (sin empezar), "✓ Terminado",
  "✓ Leída, la firmaste el [03/10/2026]", "Hay una versión nueva de la guía. Vuelve a leer Protocolos y RCP.", "Firmar la
  guía", "Volver".
- Módulo: "Volver a la guía"; en Protocolos, un botón por categoría con "✓ Leída". Lección: "Ya lo leí", "Volver a [módulo]". Sin repasos
  desde el 28/12/2026 (Paulina): al leer la última obligatoria se pasa a la firma.
- Desde el panel (27/12/2026), en Niñeras: "Ver la guía como niñera". Arriba de cada pantalla: "Así la ve una niñera. Es una prueba: no se
  guarda nada.", "Volver al panel"; en el índice, "Probar la firma sin leer todo"; al final, "Así termina la firma".
- Firma: "Firma de la guía", "Una vez por año confirmas que leíste Protocolos y RCP.", la declaración "Leí y entendí la guía de
  Protocolos y RCP y primeros auxilios de Parents' Break." (decisiones 4.7), "Tu nombre completo", "Firma con el dedo", "Borrar la
  firma", "Firmar". Faltas: "Marca la casilla para confirmar que leíste la guía.", "Escribe tu nombre completo.", "Firma con el dedo en
  el recuadro.", "Te falta terminar Protocolos y RCP antes de firmar."
- Al firmar: "¡Listo! Ya puedes recibir pedidos." / "Esta guía no reemplaza un curso presencial de RCP: si hiciste uno, cárgalo en tu
  perfil." Botones "Ir a Mi perfil" y "Volver al inicio". (textos.md 6)
- Fallas: "No pudimos abrir la guía. Revisa tu conexión a internet y vuelve a intentar.", "No pudimos guardarlo. Revisa tu conexión a
  internet y vuelve a intentar.", "No pudimos subir tu firma. Revisa tu conexión a internet y vuelve a intentar."
- Mi perfil: "¿Hiciste un curso presencial de RCP?" Sí / No, "Foto del certificado (opcional)", "Lo ve solo el equipo de Parents'
  Break." o "Ya cargaste tu certificado. Si eliges otra foto, reemplaza la anterior." Fallas: "Guardamos tu perfil. Lo del curso de RCP no
  se guardó: revisa tu conexión a internet y vuelve a intentar." y "Guardamos tu perfil. La foto del certificado no se subió: revisa tu
  conexión a internet y vuelve a intentar."
- Push (textos.md 1): "Te falta la guía para empezar" / "Lee Protocolos y RCP antes de tu primer sitting." (también a mitad del plazo de
  las que ya trabajaban) y "Repasa la guía" / "Hace un año que hiciste Protocolos y RCP. Repásalos para seguir recibiendo pedidos."

Panel (voseo, PROVISORIOS):
- "Elegir niñeras": marca "Le falta la guía" / "Firma vencida", sin casilla. Al mandar: "[niñera] no puede recibir pedidos por la app
  (le falta la guía): destildala."
- "Asignar": "[niñera] no recibe pedidos por la app: le falta la guía. La podés asignar igual."
- Lista de Niñeras: marca "Sin guía".
- Ficha, fila "Guía": "Completa, firmada el [dd/mm/aaaa] (v2026.12)." / "Le falta la guía: tiene hasta el [dd/mm] (leyó [n] de 21
  lecciones)." / "Le falta la guía: no recibe pedidos hasta terminarla (...)." / "Pasó el año de la firma:
  tiene hasta el [dd/mm] para repasarla y firmar de nuevo (...)." / "Firma vencida: no recibe pedidos hasta que la repase y firme de
  nuevo (...)." Con "leyó todo, le falta firmar" si ya terminó. Botón "Ver firma". Fila "RCP presencial": Sí (con "Ver certificado") /
  No / Sin cargar.

## Etapa 7: el día y el cierre (02/11/2026, esperan a las dueñas)
App de niñeras (tú, PROVISORIOS salvo los de textos.md 5, que van tal cual):
- Rediseño (27/12/2026), reemplaza la tarjeta de abajo y la del traslado (etapa 11b): "[18:00] a [22:00]" (traslado: "A las [18:00]");
  "Sitting en [zona], con [chicos]. Familia de [nombre e inicial]." ("Ayer, [18:00] a [22:00]", "Termina al día siguiente.", "Traslado de
  [zona] a [zona]..."). Recorrido: Salir / Salí, Llegar / Llegué, Irme; traslado: Buscarlos / Los busqué, Dejarlos / Los dejé, con la
  hora de lo hecho. "Algo pasó": "Le avisamos al equipo al instante." y "Si te olvidaste de marcar un paso:". Entró antes de la hora:
  "Cuando te vayas, lo marcas desde aquí." Accesos: "Ficha de la familia" (Alergias, sueño, comidas) y "Para este sitting"
  (Según la edad, 911). Pedidos: "Pedidos para responder", "[20:00] a [23:00] en [zona]". "Familia: X" pasa a "Familia de X" en toda
  la app de niñeras.
- Tarjeta del inicio (desde 3 horas antes): "Sitting de hoy" / "Sitting de ayer", "[18:00] a [22:00], en [zona]", "Familia: [nombre e
  inicial]". Lo marcado: "Saliste a las [hh:mm].", "Avisaste que llegas [20 min] tarde. Le avisamos al equipo.", "Avisaste que no te
  abren. Le avisamos al equipo.", "Avisaste que no encuentras la casa. Le avisamos al equipo.", "Entraste a las [hh:mm]." Botones de
  textos.md 5 y "Ya me voy". Falla al leer: "No pudimos cargar tu sitting de hoy. Revisa tu conexión a internet y vuelve a
  intentar." con "Reintentar".
- Errores: "Este sitting ya está cerrado.", "El equipo ya revisó este sitting. Si algo no está bien, escríbenos por el chat.", "Este
  sitting ya no está en tu día. Si algo no está bien, escríbenos por el chat."
- Cierre: "Sitting de hoy, desde las [hh:mm], en [zona].", "¿Hasta qué hora estuviste?", la diferencia ("Igual a lo previsto ([22:00]).",
  "[30 min] más de lo previsto ([22:00]).", "[15 min] menos de lo previsto ([22:00]).", "Terminó al día siguiente."), "Se extendió el
  sitting" (pone la hora de ahora). Gasto: "Monto", "¿En qué?" (nuevo: va a Por cobrar), "Foto del comprobante". Ayudas: "Llegan al
  instante al equipo." (comentarios). "Enviar" y "Volver".
- Faltas del cierre: "Pon la hora en que te fuiste.", "Responde si hubo algún gasto extra.", "Pon el monto del gasto.", "Escribe en qué
  fue el gasto.", "Saca una foto del comprobante.", "Revisa la hora: tiene que ser después de las [hh:mm].", "Esa hora todavía no llegó.
  Pon la hora en que te fuiste.", "No pudimos subir la foto del comprobante. Revisa tu conexión a internet y vuelve a intentar."
- Push (textos.md 1, tal cual): 24 h ("[Jueves 10/01] a las [16:00], en [zona]."), 1 h, fin y fin + 30 min.

Panel (voseo, PROVISORIOS):
- Avisos (textos.md 7, en voseo): "[niñera] va a llegar [20 min / 30 min o más] tarde" / "A lo de [familia].", "[niñera] está afuera y
  no le abren" / "[familia].", "[niñera] no encuentra la casa", "[niñera] no marcó que llegó" / "El sitting con [familia] empezaba a
  las [hh:mm].", "[niñera] terminó en [familia] a las [hh:mm]" / "Revisá el registro.", "[niñera] cargó un gasto de $[monto]" / "Con
  comprobante. Elegí quién lo paga.", "[niñera] dejó un comentario del sitting con [familia]" / "Leelo ahora."
- Cierre de los fijos: "[niñera] mandó el cierre: terminó a las [hh:mm] ([30 min] más que lo previsto).", "Gasto: [en qué], $[monto]."
  con "Ver comprobante" y "¿Quién lo paga? La familia / Parents Break", "Comentarios:", "Con la familia: ★★★★ de 5. Volvería. /
  Prefiere otros perfiles.", "Jugaron:", "Para el equipo:". Botón "Sí, terminó [hh:mm]". "Elegí quién paga el gasto antes de
  confirmar.", "Otra admin ya revisó este cierre.", "Listo: quedó revisado y el gasto pasó a Por cobrar / Por pagar.", "Este día tiene un
  precio a mano o variantes: revisá el monto antes de guardar."
- "Sitting en curso" en Hoy: "[niñera] en [familia], [18:00] a [22:00]", "Va a llegar [20 min] tarde (avisó a las [hh:mm]).", "Está
  afuera y no le abren ([hh:mm]).", "No encuentra la casa ([hh:mm]).", "No marcó que llegó.", "Contactarla" o "Sin celular cargado."
- Ficha de la familia: "Lo que dijeron las niñeras" ("[niñera], [dd/mm]: ★★★★ de 5. Volvería.", "Jugaron:", "Comentarios:", "Para el
  equipo:").
- Preferencias: "El día del sitting" y "Cierres de niñeras".

## Etapa 8: ficha de la familia, cambios y cancelaciones (02/11/2026, esperan a las dueñas)
Avisos a la niñera (tú; los de textos.md 1 tal cual, los demás PROVISORIOS):
- Cancelación (textos.md 1): "Se canceló tu sitting del [día]" / "Con [madre: nombre e inicial]. Si tienes dudas, escríbenos."
- Cambio de horario de un día (textos.md 1): "Cambió el horario de tu sitting del [día]" / "Ahora es de [hi] a [hf]. Mira los
  detalles." Si cambió el día: "Ahora es el [día nuevo], de [hi] a [hf]. Mira los detalles."
- Deja de ir (Diego, 02/11/2026): "Ya no vas al sitting del [día]" / "El equipo hizo un cambio. Si tienes dudas, escríbenos."
- Nueva fuera de un pedido (Diego, 02/11/2026): "Tienes un sitting el [día]" / "[hora], en [zona]. Mira los datos en la app."
- Fijos, un aviso por fijo (PROVISORIOS): "Cambió el horario de tu fijo con [madre]" / "Desde el [día], de [hi] a [hf]. Mira los
  detalles."; "Ya no vas al fijo con [madre] desde el [día]" / "El equipo hizo un cambio. Si tienes dudas, escríbenos."; "Tienes un
  fijo nuevo con [madre]" / "Desde el [día], a las [hi], en [zona]. Mira los datos en la app."; "Tu fijo con [madre] se pausa" /
  "Del [día] al [día]. Si tienes dudas, escríbenos."; "Tu fijo con [madre] termina el [día]" / "Si tienes dudas, escríbenos.";
  "Cambiaron los días de tu fijo con [madre]" / "Mira tus próximos sittings en la app."

Avisos a las admins (voseo, PROVISORIOS):
- "A esa hora no puedo" de un día: "[niñera] no puede el [día] de [hi] a [hf]" / "Buscá a otra."
- De un fijo: "[niñera] no puede el nuevo horario de su fijo con [familia]" / "Desde el [día], de [hi] a [hf]. Buscá a otra."

App de niñeras (tú, PROVISORIOS salvo "Repásala con los padres antes de que se vayan.", que es de textos.md 5):
- Tarjeta del día: botón "Ficha de la familia" y debajo "Repásala con los padres antes de que se vayan."
- Pantalla "Ficha de la familia" (28/12/2026): partes que se abren ("Los chicos", "Teléfonos", "Salud", "Rutina y reglas", "La casa"),
  con lo cargado o "Sin completar". Sin ficha: "¡Llegaste! Armemos la ficha" / "Armemos la ficha", "Pregúntales a los padres antes de
  que se vayan. Empieza por los chicos: el resto, si hay tiempo. La próxima niñera ya la tiene hecha.", "¿Cuántos chicos hay?",
  "Nombre", "Edad", "Años o meses", "Alergias, y qué hacer si hay una reacción", "Más tarde". Las casillas, en "Antes de que se vayan los padres". Ayuda de Alergias: "Si no tiene: no tiene".
  Precargada con la de otra niñera: "La ficha ya está armada. Revisa con los padres que siga igual y toca solo lo que cambió." y el botón "Está todo bien, guardar". Ya guardada
  por ella: "Ya la guardaste a las [hora]. Puedes corregirla hasta que cierres el sitting." Botón "Guardar la ficha". Al guardar: "¡Gracias! La
  ficha quedó guardada." Errores: "Algún dato es demasiado largo: hasta 1.000 caracteres.", "Este sitting ya no está en tu día. Si
  algo no está bien, escríbenos por el chat.", "No pudimos guardar la ficha. Revisa tu conexión a internet y vuelve a intentar.",
  "No pudimos cargar la ficha de la familia. Revisa tu conexión a internet y vuelve a intentar."
- Detalle del sitting y "¡Quedaste seleccionada!": sección "Ficha de la familia" con los datos cargados (sin las casillas).
- Tarjeta del cambio: "Cambió el horario de tu sitting" / "[Martes 06/10], de [hi] a [hf]." (fijo: "Cambió el horario de tu fijo"
  / "Desde el [Martes 06/10], de [hi] a [hf]."), "Familia: [madre], en [zona]", botones "Ok" y "A esa hora no puedo". Después: "Listo,
  gracias por confirmar." / "Le avisamos al equipo. Te escribimos si hace falta." Link de un cambio ya respondido: "Este cambio ya
  no está pendiente." Si falla: "No pudimos enviar tu respuesta. Revisa tu conexión a internet y vuelve a intentar." / "No pudimos
  cargar los cambios de tus sittings. Revisa tu conexión a internet y vuelve a intentar."

Panel (voseo, PROVISORIOS):
- Modal del registro de un pedido (Agenda): "Cambiar de niñera" y "Cancelar el pedido".
- "Cambiar de niñera": "[familia], [día], de [hi] a [hf]. Ahora va [niñera].", "Niñera nueva", "Pago a la niñera" (traslado: "Pago a
  la niñera por el viaje"), "$[x] por hora", "A [niñera] le llega que ya no va y a la nueva, que quedó seleccionada (si tienen la
  app). Después sale el mensaje para la madre." Al terminar: "Listo, ahora va [niñera]." Errores: "Elegí una niñera de la lista.",
  "No se cambió nada: este pedido ya tiene otra niñera confirmada (lo cambió alguien más). Cerrá para ver cómo quedó.", "No se
  cambió nada: mientras elegías, alguien más cambió este pedido. Cerrá para ver cómo quedó.", "El registro sigue con [niñera]. Si
  [nueva] tiene la app, ya le llegó que quedó seleccionada: avisale por WhatsApp que no va.", "Este registro ya está cancelado o
  pagado: no se puede cambiar la niñera."
- "Cancelar el pedido" ya asignado (reemplaza "avisale por WhatsApp y cancelá el registro"): "¿Cancelar el pedido? El registro de
  [niñera] en Sittings & traslados queda cancelado en $0 (si no está cobrado ni pagado) y, si tiene la app, le llega un aviso."
- Respuesta al cambio, en el modal del registro: "[niñera] no puede con el nuevo horario ([horario]). Cambiá de niñera o volvé al
  horario de antes." / "[niñera] confirmó el nuevo horario ([horario])." / "[niñera] todavía no respondió el cambio de horario
  ([horario])."
- "+ Nueva solicitud" con niñera y la familia sin dirección: el campo "Dirección de la familia" de "Asignar" y "Falta la dirección
  de la familia. Escribila para asignar: la niñera la ve cuando queda confirmada." Si la asignación no sale: "El pedido quedó
  guardado sin niñera: cerrá y asignala desde la tarjeta." y el botón "Cerrar".
- Ficha de la familia: "Fichas de la familia", "La completó [niñera] el [dd/mm/aaaa].", "Copiar para la próxima niñera" ("Ficha
  copiada. Pegala en WhatsApp."), "Anterior, del [dd/mm/aaaa]", "No se pudieron leer las fichas de la familia." El texto copiado
  empieza con "*Ficha de la familia, Parents' Break*", como el de la guía original.

## Etapa 10: carsitting en la app (02/11/2026, esperan a las dueñas)
Avisos a la niñera (tú, PROVISORIOS salvo el primero, que es de textos.md 6):
- El primero (de 9 a 21): "Completa tus datos de carsitting" / "Marcaste que realizas traslados. Necesitamos estos datos una sola vez."
- Los lunes a las 10: "Te faltan tus datos de carsitting" / "Los necesitamos para tus traslados. Complétalos en la app."
- Al aprobar (orquestador, 02/11/2026: neutro): "Tu carsitting quedó aprobado" / "Gracias por completar los datos."
- "Pedir de nuevo", por el chat con el nombre de la admin: "Hay que corregir algo de tus datos de carsitting: [comentario]"

Avisos a las admins (voseo, PROVISORIOS): "[niñera] completó el carsitting" / "Revisalo."; si ya estaba aprobada y lo
actualiza: "[niñera] actualizó los datos del auto" / "Revisalo."

App de niñeras (tú, PROVISORIOS salvo los de textos.md 6):
- Tarjeta del inicio: "Completa tus datos de carsitting" / "Marcaste que realizas traslados. Necesitamos estos datos una sola vez." (textos.md 6)
  con "Completar"; "Hay que corregir tus datos de carsitting" con el comentario y "Corregir"; en revisión: "Tus datos de carsitting
  los está revisando el equipo."
- Pantalla: "Datos de carsitting" (la primera vez) o "Datos del auto". Grupos "Tus datos", "Licencia de conducir", "El auto",
  "Seguro", "Fotos". Campos: "Nombre completo", "Cédula de identidad", "Número de licencia", "Año en que se obtuvo", "Modelo", "Año de
  fabricación", "Color", "Matrícula", "Padrón", "Número de la libreta de propiedad (opcional)", "Cantidad de asientos", "Cantidad de
  cinturones", "Compañía de seguro", "Tipo de seguro (frente a terceros, total…)". Fotos: "Licencia de conducir, frente" / "dorso",
  "Libreta de propiedad, frente" / "dorso", "Asientos de atrás", "El auto por dentro", "El auto por fuera". Ya cargada: "Ya la
  cargaste. Elige otra solo si quieres cambiarla." Arriba: "Hay que corregir algo: [comentario]" / "El equipo está revisando tus
  datos. Si algo cambió, puedes corregirlo." / "Si cambiaste de auto o se te venció la licencia, actualízalos: el equipo los vuelve a
  revisar." Botón "Enviar"; al enviar: "¡Listo! Gracias." (textos.md 6) y "El equipo lo va a revisar."
- Errores: "Completa: [campo].", "Falta la foto: [foto].", "Vuelve a elegir la foto: [foto].", "[campo] es demasiado largo: hasta 120
  caracteres.", "No pudimos subir las fotos. Revisa tu conexión a internet y vuelve a intentar.", "No pudimos enviar tus datos. Revisa
  tu conexión a internet y vuelve a intentar.", "No pudimos cargar tus datos de carsitting. Revisa tu conexión a internet y vuelve a
  intentar.", "Esto es para las que realizan traslados. Si los haces, márcalo en Mi perfil."
- "Mi perfil" (si hace traslados): "Actualizar los datos del auto".

Panel (voseo, PROVISORIOS):
- Hoy: "Carsitting para revisar", "Lo mandó el [dd/mm]" / "Actualizó los datos del auto el [dd/mm] (sigue aprobada con los de antes)",
  "Revisar". Modal "Carsitting de [niñera]", los datos con "(antes: [valor])" si cambió, un botón por foto, "Aprobar", "Qué tiene que
  corregir" ("Le llega por el chat") y "Pedir de nuevo". Avisos: "Escribí qué tiene que corregir: le llega por el chat.", "No se cambió
  nada: alguien más ya lo revisó (o la niñera lo volvió a mandar). Cerrá para ver cómo quedó.", "Carsitting aprobado. Si tiene la app,
  le llega el aviso.", "Listo: le llega por el chat lo que tiene que corregir."
- Niñeras: panel "Car sitting" ("Faltan N" / "Todas completaron"), grupos "Completaron", "Faltan" y "Sin app" (con "Invitar a la app"),
  y por niñera "Aprobado", "Para revisar", "Le pedimos que corrija algo", "Por el formulario de Google", "No lo completó".
- Ficha de la niñera: "Carsitting pendiente" / "Carsitting aprobado"; "Aprobado el [dd/mm]." (y si actualizó: "Actualizó los datos del
  auto: están para revisar en Hoy."), "Le pedimos que corrija algo: [comentario]", "Lo mandó el [dd/mm]: está para revisar en Hoy.",
  "Todavía no completó los datos en la app: se los pide la app."
- Al asignar un traslado: "[niñera] no tiene el carsitting aprobado. La podés asignar igual." Solo si tiene la app; la marca de la ficha, también.
- Preferencias: "Carsitting" / "Cuando una niñera completa o actualiza sus datos de carsitting".

## Etapa 11: pedidos de traslado por la app (03/11/2026, esperan a las dueñas)
Avisos a la niñera (tú, PROVISORIOS):
- Pedido nuevo: "Traslado [dd/mm]" / "A las [hora]", "De [zona de origen] a [zona de destino]", los chicos y "Precio: $X por viaje"
  (un renglón cada uno). El recordatorio: "Traslado [dd/mm]" / "¡Hola! Avísame por favor si estarías disponible."
- A las que dijeron "Puedo" y no quedaron: "Gracias por responder" / "Este traslado ya quedó cubierto. ¡Te tendremos en cuenta para el
  próximo!"
- Por día: "Se canceló tu traslado del [día]" / "Con [madre]. Si tienes dudas, escríbenos."; "Ya no vas al traslado del [día]" / "El
  equipo hizo un cambio. Si tienes dudas, escríbenos."; "Tienes un traslado el [día]" / "A las [hora]. Mira los datos en la app.";
  "Cambió el horario de tu traslado del [día]" / "Ahora es a las [hora]. Mira los detalles." (o "Ahora es el [día], a las [hora].").
- Fijos de traslado: "Tienes un fijo nuevo de traslados con [madre]" / "Desde el [día], a las [hora]. Mira los datos en la app.";
  "Cambió el horario de tu fijo de traslados con [madre]" / "Desde el [día], a las [hora]. Mira los detalles."; "Tu fijo de traslados
  con [madre] se pausa" / "termina el [día]"; "Ya no vas al fijo de traslados con [madre] desde el [día]"; "Cambiaron los días de tu
  fijo de traslados con [madre]".
- Recordatorios: "¡Hola! Mañana tienes un traslado" / "[Día] [dd/mm] a las [hora]."; "Tu traslado empieza en 1 hora" / "[hora]."

App de niñeras (tú, PROVISORIOS):
- Tarjeta del pedido: "Traslado [Día dd/mm]", "A las [hora]", "De [zona] a [zona]", los chicos y "Precio: $X por viaje".
- "¡Quedaste seleccionada!": "Traslado del [Día dd/mm], a las [hora]. Ya tienes todos los datos."; en los datos: "Desde", "Hasta",
  "Zonas: de [zona] a [zona]", "Precio: $X por viaje", "Cómo llegar al origen" y "Cómo llegar al destino". Un traslado de un fijo antes
  de su día: "Las direcciones aparecen el día del traslado."
- Cambio de horario: "Cambió el horario de tu traslado" / "Cambió el horario de tu fijo de traslados".

Panel (voseo, PROVISORIOS):
- "+ Nueva solicitud" y "Pegar WhatsApp": "Zona de origen", "Origen", "Invertir (ida / vuelta)", "Destino", "Zona de destino", "Km
  recorridos", "Dirección o lugar", "Calcular km con el mapa" ("Calculando…", "[N] km con el mapa.", "No se pudo calcular: cargá los km a
  mano.", "Cargá origen y destino primero."). Notas: "Con el último traslado de la familia ([dd/mm]). Para la vuelta, tocá "Invertir"." /
  "Origen: la casa de la familia. Falta el destino." / "No se pudieron leer los traslados anteriores de la familia: cargá origen y destino a
  mano."
- El ticket: "Precio esperado para la madre: $X. A la niñera: $Y por viaje." / "El precio del traslado se calcula con los km."; "Falta el
  origen o el destino del traslado." / "Marcá la zona de origen y la de destino: la niñera las ve antes de responder."
- "Elegir niñeras": el recorrido plegable ("De [origen] a [destino]" / "Recorrido: falta el origen o el destino"), la marca "Sin carsitting
  aprobado", "Precio por viaje para cada una", "Cargá los km del recorrido para el precio sugerido, o escribilo.", "Falta el precio por viaje
  de [niñera].", "Falta actualizar la base para mandar traslados por la app: usá "Asignar" o WhatsApp.", "No se pudo leer el carsitting de
  las niñeras: cerrá y volvé a abrir para mandarlo por la app.", "No se guardó el recorrido: no se mandó." / "no se asignó.".
- Errores al mandar: "[niñera] no tiene el carsitting aprobado: destildala.", "Falta el origen o el destino del recorrido.", "Marcá la zona
  de origen y la de destino del recorrido: la niñera las ve antes de responder.", "El precio por viaje de [niñera] no es válido."
- Base sin migrar: "Falta actualizar la base: la solicitud se guardó sin el origen, el destino ni los km. Avisale a Diego."
- "Pedidos en curso" y el modal de la solicitud: "$X por viaje"; "Asignar": "Lo que se le ofreció por el viaje.", "A [niñera] le llega
  "¡Quedaste seleccionada!" con los datos del traslado."

