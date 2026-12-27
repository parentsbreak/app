---
name: pantalla-app
description: Hacer o cambiar una pantalla del panel o de la app de niñeras. Usar antes de escribir la interfaz.
---
# Una pantalla

Antes: mirá la maqueta en `docs/maquetas/` (las dos apps, aprobadas por Diego el 27/12/2026: `docs/maquetas/apps/`, que reemplaza a `app-ninera.html`) y una pantalla parecida que ya exista. Reusá sus clases y las funciones de `js/comun.js`. Si falta una decisión de diseño, preguntala.

1. Escribí sus estados: cargando, vacía, con datos, con error, sin conexión, base sin migrar. Cada uno dice qué pasa y qué se puede hacer.
2. Primero a 375 px. Después 390, 768 y 1280. Nada obliga a deslizar al costado y lo que se toca mide 44 px o más (las casillas, 24).
3. Texto que viene de datos: `escaparHtml()`, `argJs()`, `urlSegura()`. Todo botón que guarda: `conGuardado()`.
4. Si es larga de completar, no se pierde lo escrito (`protegerModal` o un borrador).
5. Panel en voseo, app de niñeras en "tú". Sin emojis nuevos ni "·". Siempre fondo claro.
6. Un archivo nuevo va en el orden de carga y en `tests/support/fuentes.js`. Después, `npm run versionar`.

Terminada: un test por acción y por estado, y capturas en las cuatro medidas en el PR.
