# App de niñeras, PR 1: el esqueleto (diseño aprobado, 23/11/2026)

Primer PR de cuatro del rediseño de `ninera/` (maqueta aprobada: `docs/maquetas/app-ninera.html`). Lo usan las
niñeras en el iPhone: la navegación tiene que sentirse como una app nativa.

## Por qué
La app quedó "básica y fea" (Diego): links chiquitos al pie ("Mi perfil", "La guía", "Mi cuenta"), botones grandes
"Mensajes" / "Avisos" al final del inicio y un modal "Mi cuenta" que solo tenía "Cerrar sesión".

## Qué cambia
- **Barra fija abajo** (una sola, fuera de `#app`, la maneja `base.js`): Inicio, Mensajes (con el número de no
  leídos), Guía, Perfil. Íconos de línea SVG propios. Respeta `env(safe-area-inset-bottom)` y el contenido tiene el
  espacio para que nada quede tapado.
  - Se ve en: `#inicio`, `#chat`, `#guia` (índice, módulo, lección, repaso), `#perfil` y `#mis-avisos`.
  - Se esconde en: login, invitación, instalar, avisos, cuenta inactiva, error, el perfil de la primera vez y los
    formularios con su propio "Guardar" (cierre, firma, carsitting, temporada, ficha, editar algo del perfil,
    "No puedo", cambio). En `#chat` se esconde mientras el cuadro de texto tiene el foco.
  - Sin la migración del chat: sin Mensajes ni campanita. Sin la de la guía: sin Guía. Perfil, siempre.
- **Campanita** arriba a la derecha del inicio (saludo + fecha a la izquierda), con puntito si hay avisos sin leer
  (sin contar los del chat, como hoy). Lleva a `#mis-avisos`.
- **Contadores en vivo**: un canal de Realtime propio mientras haya sesión (`chat_mensajes` por `ninera_id`, `avisos`
  por `para_ninera_id`) que vuelve a contar ante cualquier cambio; también al volver a la app y al marcar leído. Hoy
  los números solo se leían al abrir el inicio.
- **Perfil** (`#perfil`, reemplaza "Mi perfil" y "Mi cuenta"):
  - Tarjeta: avatar (la `foto` aprobada o las iniciales en círculo), nombre y celular. Tocarla abre "Tu foto".
  - Mi trabajo: Servicios, Zonas, Cobro. Cada fila abre su pantalla chica (`#perfil/servicios`, `/zonas`, `/cobro`,
    `/foto`, `/rcp`) que guarda solo eso con `ninera_guardar_perfil` y manda lo demás como estaba.
  - Papeles: Guía (estado y hasta cuándo, abre `#guia`), RCP (abre su edición), Carsitting solo si hace traslados
    (estado, abre `#carsitting`).
  - Cuenta: Avisos ("Activados" en verde, o "Apagados" con "Activarlos", o los pasos de Ajustes si están bloqueados;
    sin interruptor: son obligatorios), Cambiar contraseña (la nueva dos veces, mínimo 8, `auth.updateUser`; el error
    de reautenticación avisa que pida un link nuevo al equipo), Cerrar sesión.
  - Sin la migración de la etapa 2: solo la tarjeta con el nombre de la cuenta y el grupo Cuenta.
- **Safe-area**: `viewport-fit=cover` en `ninera/index.html`; todas las pantallas (también las que esconden la barra)
  dejan arriba `env(safe-area-inset-top)` para que título y campanita no queden bajo la hora y la batería.
- Se van: el pie con "Mi perfil" / "La guía" / "Mi cuenta", los botones "Mensajes" / "Avisos" y `abrirMiCuentaNinera`.
- "Completa esto una sola vez" queda igual (la pantalla de la primera vez).

## Fuera de este PR
Tarjeta de hoy y pedidos (PR 2), guía (PR 3), cobro con banco, botones de foto y "Traslados" (PR 4).

## Restricciones
Sin migración, datos ni Edge Functions. Textos en "tú", sin "·", sin emojis, sin mayúsculas en etiquetas. Siempre
claro. Tests que miran lo que se mueve se adaptan sin perder casos; capturas a 375 y 390 px con notch simulado en
`docs/capturas/ninera-esqueleto/`. No se mergea sin la revisión de capturas del orquestador.

## Enfoques considerados
- Una barra persistente fuera de `#app`, mostrada según la ruta (elegido): no se repinta en cada pantalla, los
  contadores viven en un solo lugar y `marcarRuta` ya pasa por todas las pantallas.
- Cada pantalla pinta su barra: repintado y lecturas de contadores en cada cambio, fácil de olvidar en una pantalla.
