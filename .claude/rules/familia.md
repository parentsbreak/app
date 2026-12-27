---
paths:
  - "familia/**"
  - "supabase/**"
  - "beta/**"
---
# App de madres (`familia/`, en construcción)

Reglas del negocio: `docs/fase1/reglas-del-negocio.md`, sección 8.

- Cuentas (27/12/2026, migración `20261229_cuentas_familias`): `familia_cuentas` son los adultos que entran, varios por familia y un celular en una
  sola. La admin carga nombre y celular ya normalizado (`normalizarCelular`); `user_id` lo vincula solo el servidor.
- Toda función de la madre arranca de `familia_actual()` (o `familia_cuenta_actual()` si importa qué adulto es) y nunca recibe el id de la familia. Da
  null si la cuenta también es de una niñera o de una admin, aunque estén de baja.
- Nada de políticas para la madre sobre las tablas: no lee ninguna directo. `beta/permisos.spec.js` lo controla tabla por tabla.
- El mail sintético es `<celular>@familias.parentsbreak.invalid`: la misma persona puede ser niñera y madre, con dos cuentas.
- `familia-cuenta` (27/12/2026, migración `20261230_familia_cuenta`): abre el link, pública como `ninera-cuenta`. `POST {token}` da nombre de pila,
  final del celular y `es_reset`; `POST {token, password}` crea la cuenta o cambia la contraseña y devuelve el celular. Errores, siempre en
  código (el texto lo pone la pantalla): 400 `token`, `password_corta` o `password_larga` (72 bytes), 403 `inactiva`, 404 `no_existe`, 409 `celular_en_uso`, 410 `vencido`,
  500 `interno`. Marca el link antes de tocar la cuenta y lo suelta si falla; si una admin corrigió el celular en el medio, no vincula y no
  lo suelta.
- Corregir el celular o dar de baja anula el link que ya salió. Corregir el celular, además, borra la cuenta que ya existiera (pudo crearla otra
  persona): se manda un link nuevo y el panel lo tiene que avisar. Borrar el adulto o la familia también la borra.
- La puerta (27/12/2026): `familia/index.html` carga `../js/comun.js`, `js/base.js`, `cuenta`, `inicio` y `arranque` (último). Cliente `sbf` con su
  sesión en `sb-familia-auth`; `familia_activar_app` da null si la cuenta no puede entrar. Textos de "vos". Estilos de la maqueta aprobada: `.b primary`
  y `.b bor` para los botones, `.campo` para lo que se escribe. Los formularios son `<form>` con su botón por `conGuardado`. Sin service worker: llega con los avisos.
- Lo que la madre nunca ve: lo que cobra la niñera, márgenes, notas internas, teléfono, apellido, cuenta bancaria y salud de la niñera, lo que
  las niñeras escriben de su casa, quién dijo que no, y nada de otra familia.
