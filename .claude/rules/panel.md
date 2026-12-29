---
paths:
  - "js/**"
  - "index.html"
---
# Panel: Niñeras, Postulantes, CV y login

- Registro cancelado (25/10/2026): "Reactivar" (modal del registro en la Agenda) lo deja como
  estaba antes de cancelarlo leyendo `sittings_historial` (`estadoAntesDeCancelar`, agenda.js):
  cancelar es siempre un UPDATE de la misma fila, nunca borrar y volver a crear. Sin historial
  queda en $0 y abre el registro para cargar los montos. Las filas de la lista de Sittings se
  tocan para editar, como las del historial: en el celular los botones quedan fuera de la vista.
- Borrador de la entrevista (26/12/2026): solo se arma si el formulario en pantalla es del estado actual (`formularioEsDelEstado`); antes de
  cambiar `entrevistaState` por el de otra candidata va `dejarEntrevistaEnPantalla()`. Sin eso, lo de una quedaba con la clave de la otra. Guardar toma todo
  lo de la pantalla al empezar (`leerEntrevistaEnPantalla`) y
  va de a uno: abrir, seguir o vaciar una entrevista espera a que termine (`guardarDeAUna`, `esperarGuardadoEntrevista`).
- Eco del propio guardado (27/10/2026): una recarga liviana avisa cuándo empieza y termina con
  `marcarRecargaLiviana(modulo, enCurso)` (agenda.js; hoy la llama `cargarNinieras`, que además
  nunca corre dos veces a la vez) y Realtime ignora el evento que llega con esa recarga en curso o
  hasta 1,5 s después (`esEcoDeRecargaPropia`); un cambio de otra admin después recarga igual. Un
  panel que se repinta en cada recarga va con `pintarSiCambio(wrap, html)` (core.js): con el mismo
  HTML no vuelve a crear la tarjeta ni su fundido.
- CV automático (01/11/2026): "CV de [nombre]" (`abrirCvNinera`, ninieras.js; desde el botón "CV" de la lista y la fila "CV" de la
  ficha) dibuja en un canvas el CV igual al de Canva sobre `img/cv/fondo-cv.png`, con las fuentes de `vendor/fuentes/` (League Spartan
  800 el nombre, Arimo Bold los datos; OFL, sin CDN) y las medidas de `CV_MEDIDAS`, sacadas del CV de referencia. Al CV van solo el
  nombre, la foto y las 7 líneas de `CV_LINEAS`: nunca teléfono, mail, zona, patologías ni nada de salud. Las líneas se precargan
  desde la ficha (`precargaCv`) y se guardan en `ninieras.cv_datos`; con fecha de nacimiento la edad se calcula al dibujar y no se
  guarda. "Guardar y generar CV" sube el PNG a `ninieras-fotos/cv/<uuid>.png` (nombre al azar), guarda `cv_url`, `cv_generado_en` y
  `cv_generado_con` (nombre, foto y líneas dibujadas) y borra el anterior; si falla la base, borra lo subido. `motivoCvViejo` compara
  `cv_generado_con` con lo de hoy (para un CV de Canva, solo el cumpleaños). Una foto que no carga no deja generar. "Compartir" usa
  `navigator.share` con el archivo ya bajado antes del toque (el iPhone no deja esperar entre el toque y el menú); sin eso, "Descargar".
  "Acomodar la foto" (29/12/2026) mueve y agranda la foto dentro del círculo con Cropper.js (`vendor/`, se carga al tocar el botón) y
  guarda `cv_datos.encuadre` { foto, x, y, lado }, en partes de la foto; vale solo para esa foto. No cambia `ninieras.foto`.
  "Ver su ficha" (29/12/2026) la muestra en la misma pantalla (`alternarFichaCv`): al lado en la compu, en lugar de los campos en el celular.
  Una respuesta sin contenido ("Ningún otro / No", "nada", "n/a") no va en ninguna línea, tampoco de lo ya guardado: todo texto pasa por
  `contenidoCv` (Paulina, 29/12/2026).
  Nunca obliga a acortar (Paulina, 29/12/2026): lo que no entra a 60 px sigue en otra página, sin tope, con el nombre y la foto en cada
  una. Un PNG por página: la primera en `cv_url`, las demás en `cv_generado_con.paginas` (`urlsCv(n)` da todas). Compartir, descargar,
  borrar las anteriores y "Perfiles para la madre" usan `urlsCv`, no `cv_url` solo.
- Login del panel con cuenta de niñera (26/10/2026): `login()` consulta `es_usuaria_autorizada()`;
  solo si devuelve exactamente `false` mira `ninera_actual()` y cierra la sesión local: si es
  niñera, muestra el link a `ninera/`; si no, que la cuenta no tiene acceso
  (`frenarCuentaSinAccesoAlPanel`, auth.js). Un error de la RPC sigue como siempre: nunca dejar
  afuera a una admin por una consulta fallida.
- Buscadores (25/10/2026): nunca `<datalist>` nativo (en el iPhone no ignora tildes): siempre
  `attachAutocomplete` (sittings.js), que compara con `normaliza()`; con `{sinCoincidencias:''}` no
  avisa nada cuando el nombre es libre. "Entrevistó" viene con `registradoPorUsuario()` y sugiere los
  ya usados (`cargarEntrevistadores`, postulantes.js): nada de nombres reales en el código.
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
- Entrevista a medias (09/10/2026): `entrevistas.estado` 'en_curso' / 'completa'. A medias la
  candidata sigue en 'intake'; al completarla se actualiza la misma fila (`entrevistaState.entrevistaId`).
- Candidatas: lo corregido en la entrevista vive en `notas_ficha` y pisa la respuesta del
  formulario; para mostrar datos de una candidata/niñera usar `datosFichaCandidata()` (core.js).
- Dar de baja (27/12/2026): `darDeBajaNinera` pone `ninieras.activa` en false; no se borra nada y se vuelve a activar desde "Inactivas",
  plegada al final de la lista. Sus fijos y sittings siguen a su nombre (el cartel dice cuántos). Eliminar es solo para lo cargado por error.
