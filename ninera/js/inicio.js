// App de niñeras (fase 1, 26/10/2026): el inicio. En la etapa 1 no hay pedidos todavía: el saludo,
// el aviso si los avisos están apagados y "No tienes pedidos por ahora.". Sin montos ni
// fechas de pago, nunca (textos.md, sección 3). Los pedidos llegan en las etapas 5 y 6. Desde la
// etapa 2 (27/10/2026) debajo de lo de hoy van los "Próximos sittings" (ninera_mis_sittings), salvo con
// la base sin migrar. Desde el rediseño (23/11/2026) Mensajes, Guía y Perfil están en la barra de abajo
// (base.js) y los avisos en la campanita de la cabecera; el pie con "Mi perfil" / "Mi cuenta" ya no está.

// El nombre viene en la cuenta (user_metadata, lo pone ninera-cuenta al crearla o al cambiar la
// contraseña): sirve en cualquier celular y en la app instalada. Se saluda con el primero.
function primerNombreNinera(){
  const nombre = sesionNinera && sesionNinera.user && sesionNinera.user.user_metadata && sesionNinera.user.user_metadata.nombre;
  return typeof nombre === 'string' ? (nombre.trim().split(/\s+/)[0] || '') : '';
}

// El día con que se pintó el inicio: si la app quedó abierta desde ayer, se arma de nuevo (refrescarInicioNinera).
let diaDelInicioNinera = '';
// El orden lo definió Paulina (28/12/2026): próximos sittings, pedidos y después lo que tiene para completar.
async function renderInicio(){
  marcarRuta('#inicio');
  todosLosSittingsALaVista = false;
  diaDelInicioNinera = todayISO();
  const nombre = primerNombreNinera();
  pintar(`<main class="pantalla pantalla-inicio">
    <section class="bloque-hoy">
    <header class="cabecera-inicio">
      <div class="cabecera-inicio-texto">
        <h1>¡Hola${nombre ? `, ${escaparHtml(nombre)}` : ''}!</h1>
        <p class="fecha-hoy">${escaparHtml(fechaLargaNinera(todayISO()))}</p>
      </div>
      ${htmlCampanitaNinera()}
    </header>
    <div id="inicio-sin-conexion" class="aviso-apagado" role="alert" hidden>
      <p>No pudimos cargar todo. Revisa tu conexión a internet y vuelve a intentar.</p>
      <button type="button" class="btn primary ancho" onclick="renderInicio()">Reintentar</button>
    </div>
    <div id="inicio-avisos"></div>
    <div id="inicio-cambios"></div>
    <div id="inicio-dia"></div>
    <p id="inicio-proximo" class="dia-donde"></p>
    </section>
    ${perfilNineraSinMigrar ? '' : `<section id="proximos-sittings" class="proximos" aria-live="polite">
      <h2>Próximos sittings</h2>
      <div id="semana-ninera"></div>
      <div id="proximos-sittings-lista"><p class="vacio">Cargando…</p></div>
    </section>`}
    ${htmlInicioPedidos()}
    <div id="inicio-guia"></div>
    <div id="inicio-carsitting"></div>
    <div id="inicio-temporada"></div>
  </main>`);
  juntarFallasInicio();
  // Los pedidos (pedido.js) llegan solos a su lugar, debajo de los sittings.
  cargarPedidosNinera();
  // Sin esperar: los sittings llegan solos a su sección y lo de arriba ya está en pantalla. Con la
  // base sin la migración de la etapa 2 ni se piden (ya se supo al leer el perfil).
  if(!perfilNineraSinMigrar) cargarProximosSittings();
  // Lo mismo con lo que falta leer del chat y de los avisos (chat.js): el número de Mensajes y el puntito de la campanita.
  cargarContadoresNinera();
  // Y la tarjeta de la temporada (temporada.js): de setiembre a marzo, sin frenar nada de lo de arriba.
  cargarTarjetaTemporada();
  // La guía (guia.js, etapa 4): la tarjeta solo si le falta algo.
  cargarTarjetaGuia();
  // El sitting de hoy (dia.js, etapa 7): arriba de todo, con lo que toca según la hora.
  cargarTarjetaDia();
  // Los cambios de horario sin responder (ficha.js, etapa 8): arriba del sitting de hoy.
  cargarTarjetaCambios();
  // El carsitting (carsitting.js, etapa 10): la tarjeta solo si le falta o tiene que corregir algo.
  cargarTarjetaCarsitting();
  const cont = document.getElementById('inicio-avisos');
  // Abierta en el navegador del iPhone (sin avisos ahí): lo que falta es instalarla.
  if(!esAppInstalada() && !avisosSoportados()){
    cont.innerHTML = `<div class="aviso-apagado" role="alert">
      <p>Instala la app para recibir los pedidos.</p>
      <button class="btn primary ancho" onclick="irA('#instalar')">Ver cómo</button>
    </div>`;
    return;
  }
  // Se pinta primero y el aviso se suma después: mirar la suscripción puede tardar un momento.
  if(avisosSoportados() && !(await avisosActivados())){
    if(cont.isConnected) cont.innerHTML = `<div class="aviso-apagado" role="alert">
      <p>Avisos apagados. No te van a llegar los pedidos.${Notification.permission === 'denied' ? ' Actívalos en Ajustes.' : ''}</p>
      <button class="btn primary ancho" onclick="conGuardado(this, ()=>activarAvisosNinera('#inicio'))">Activar avisos</button>
    </div>`;
  }
}

// Sin internet fallan todas las secciones a la vez (28/12/2026: eran cuatro carteles iguales con su "Reintentar"). Con dos o
// más, un solo aviso arriba; con una, la suya. Mira lo que hay en pantalla: una sección que después carga lo corrige sola.
function juntarFallasInicio(){
  const inicio = document.querySelector('main.pantalla-inicio');
  const mirar = () => {
    const varias = inicio.querySelectorAll('.falla-inicio').length > 1;
    inicio.classList.toggle('sin-conexion', varias);
    document.getElementById('inicio-sin-conexion').hidden = !varias;
  };
  new MutationObserver(() => { if(inicio.isConnected) mirar(); }).observe(inicio, { childList: true, subtree: true });
}

/* ---- Al día sin tocar nada (28/12/2026) ----
   El iPhone deja la app abierta de un día para el otro: seguía diciendo "Domingo" y "Mañana", sin la tarjeta del sitting
   de hoy, y uno cancelado seguía ahí. Al volver a la app (o si llega un push con el inicio a la vista, sw.js) se vuelve a
   leer; si cambió el día, se pinta todo. Con un guardado, un deslizamiento o una hoja abierta se espera a la próxima vuelta. */
function refrescarInicioNinera({ aunqueGuarde = false } = {}){
  const inicio = document.querySelector('main.pantalla-inicio');
  if(!inicio || document.visibilityState !== 'visible') return;
  if(!aunqueGuarde && (arrastreNinera || document.getElementById('modal-ninera') || inicio.querySelector('[data-guardando]'))) return;
  if(diaDelInicioNinera !== todayISO()) return pintarDiaNuevoNinera();
  return Promise.all([
    cargarTarjetaDia({ silencioso: !aunqueGuarde }),
    perfilNineraSinMigrar ? null : cargarProximosSittings({ silencioso: true }),
    cargarTarjetaCambios({ silencioso: true }),
    cargarPedidosNinera({ silencioso: true }),
  ]);
}
// Primero lee: sin señal a las 00:00 se iba la tarjeta del sitting en curso. Si no puede, prueba en la próxima vuelta.
async function pintarDiaNuevoNinera(){
  try{ await cargarDiaNinera(); }catch(e){ console.error('[inicio] día nuevo', e); return refrescarTarjetasDia(); }
  if(document.querySelector('main.pantalla-inicio') && diaDelInicioNinera !== todayISO() && !arrastreNinera && !document.getElementById('modal-ninera')) return renderInicio();
}
document.addEventListener('visibilitychange', () => refrescarInicioNinera());
setInterval(() => { if(diaDelInicioNinera !== todayISO()) refrescarInicioNinera(); }, 30000);
if('serviceWorker' in navigator) navigator.serviceWorker.addEventListener?.('message', e => { if(e.data === 'aviso-nuevo') refrescarInicioNinera(); });

// Sin conexión o la base no responde al arrancar: "Reintentar" vuelve a cargar.
function mostrarErrorCargaInicio(){
  mostrarErrorNinera('No pudimos cargar tus pedidos.', 'Revisa tu conexión a internet y vuelve a intentar.');
}

// "Domingo 4 de octubre", de un 'AAAA-MM-DD' (al mediodía, como sumarDiasISO: la zona del celular no mueve el día).
// Los días vienen de pedido.js y los meses de comun.js.
function fechaLargaNinera(fechaISO){
  const d = new Date(fechaISO + 'T12:00:00');
  return `${DIAS_LARGOS_NINERA[d.getDay()]} ${d.getDate()} de ${TEMP_MESES_LARGO[d.getMonth()]}`;
}

// La campanita de los avisos (antes, el botón "Avisos" del final del inicio): arriba a la derecha, con un puntito si
// hay alguno sin leer (lo pone cargarContadoresNinera, chat.js). Sin la migración del chat no hay avisos.
function htmlCampanitaNinera(){
  if(chatNineraSinMigrar === true) return '';
  return `<button type="button" class="campanita" id="inicio-campanita" aria-label="Avisos" onclick="irA('#mis-avisos')">
      ${iconoNinera('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>')}<span class="campanita-punto" hidden></span>
    </button>`;
}

/* ---- Próximos sittings (etapa 2, 27/10/2026) ----
   De hoy a 60 días, previstos (los fijos que carga la base) y confirmados, desde
   ninera_mis_sittings(): la base nunca manda montos, notas internas ni el apellido de la madre, y la
   dirección (u origen / destino) solo cuando está confirmado. Se pinta solo #proximos-sittings: los
   avisos y el pie de arriba no se tocan. */

// Las filas de la última lectura: el detalle y el calendario las buscan por id.
let sittingsNineraCargados = [];
const FALLA_CARGAR_SITTINGS = 'No pudimos cargar tus sittings. Revisa tu conexión a internet y vuelve a intentar.';
const DIAS_CORTOS_NINERA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

async function cargarProximosSittings({ silencioso = false } = {}){
  const lista = document.getElementById('proximos-sittings-lista');
  if(!lista) return;
  if(!silencioso) lista.innerHTML = '<p class="vacio">Cargando…</p>';
  let filas;
  try{
    const { data, error } = await sbn.rpc('ninera_mis_sittings');
    if(error) throw error;
    filas = Array.isArray(data) ? data : [];
  }catch(e){
    // Sin la función (base sin la migración): el inicio sigue como en la etapa 1, sin la sección.
    if(e && e.code === 'PGRST202'){
      const seccion = document.getElementById('proximos-sittings');
      if(seccion) seccion.remove();
      return;
    }
    console.error('[ninera_mis_sittings]', e);
    if(silencioso) return;
    const actual = document.getElementById('proximos-sittings-lista');
    if(actual) actual.innerHTML = `<div class="falla-inicio"><p class="vacio">${escaparHtml(FALLA_CARGAR_SITTINGS)}</p>
      <button type="button" class="btn ghost ancho reintentar" onclick="cargarProximosSittings()">Reintentar</button></div>`;
    return;
  }
  sittingsNineraCargados = filas;
  // Puede haber cambiado de pantalla mientras cargaba: se busca de nuevo.
  const actual = document.getElementById('proximos-sittings-lista');
  // El de anoche que todavía sigue ya tiene su tarjeta arriba.
  filas = filas.filter(s => s.fecha >= todayISO());
  if(actual) actual.innerHTML = filas.length ? htmlProximosNinera(filas) : '<p class="vacio">No tienes sittings próximos.</p>';
  const semana = document.getElementById('semana-ninera');
  if(semana) semana.innerHTML = filas.length ? htmlSemanaNinera(filas) : '';
  // La tarjeta del día usa estos chicos y direcciones (dia.js): puede haberse pintado antes.
  refrescarTarjetasDia();
  pintarProximoNinera();
}

// Un día sin nada: en el bloque de arriba, cuándo es lo próximo. Espera las dos lecturas (la del día y la de los sittings).
function pintarProximoNinera(){
  const p = document.getElementById('inicio-proximo');
  if(!p) return;
  const hoyISO = todayISO();
  // Lo de hoy que todavía no empezó también: la tarjeta recién sale tres horas antes.
  const ahora = horaMvdNinera(Date.now());
  const prox = document.querySelector('#inicio-dia[data-cargada]:empty')
    && sittingsNineraCargados.find(s => s.fecha > hoyISO || (s.fecha === hoyISO && (!s.hora_inicio || horaCortaNinera(s.hora_inicio) > ahora)));
  p.textContent = prox ? `Lo próximo: ${textoDiaNinera(prox.fecha, hoyISO).toLowerCase()}, ${horasSittingNinera(prox)}${prox.zona ? `, en ${prox.zona}` : ''}.` : '';
}

// La semana de un vistazo (27/12/2026, maqueta docs/maquetas/apps): los próximos siete días, con un punto en los que
// trabaja. Tocar uno baja hasta ese día de la lista; los libres no se tocan.
function htmlSemanaNinera(filas, hoyISO = todayISO()){
  const conSitting = new Set(filas.map(s => s.fecha));
  return `<ul class="semana" aria-label="Tu semana">${Array.from({ length: 7 }, (_, i) => {
    const fecha = sumarDiasISO(hoyISO, i), hay = conSitting.has(fecha);
    return `<li><button type="button" ${hay ? '' : 'disabled '}aria-label="${escaparHtml(fechaLargaNinera(fecha))}, ${hay ? 'tienes trabajo' : 'libre'}" onclick="irAlDiaNinera(${argJs(fecha)})">
      ${DIAS_CORTOS_NINERA[new Date(fecha + 'T12:00:00').getDay()]}<b>${Number(fecha.slice(8))}</b><i></i></button></li>`;
  }).join('')}</ul>`;
}
function irAlDiaNinera(fecha){
  if(!document.querySelector(`.sittings-dia[data-fecha="${CSS.escape(fecha)}"]`)) verTodosLosSittings();
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelector(`.sittings-dia[data-fecha="${CSS.escape(fecha)}"]`)?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' });
}

// "Hoy", "Mañana" o "jue 30/10". Al mediodía, como sumarDiasISO: la zona horaria del celular nunca
// mueve la fecha.
function textoDiaNinera(fechaISO, hoyISO){
  if(fechaISO === hoyISO) return 'Hoy';
  if(fechaISO === sumarDiasISO(hoyISO, 1)) return 'Mañana';
  const d = new Date(fechaISO + 'T12:00:00');
  return `${DIAS_CORTOS_NINERA[d.getDay()]} ${fechaISO.slice(8, 10)}/${fechaISO.slice(5, 7)}`;
}

// "Familia de Carolina A."; si la familia está cargada como "Familia Pérez", la base manda "Familia P." y se deja así
// (antes decía "Familia: Familia P."). madre viene de madre_nombre_inicial(): nunca el apellido completo.
function textoFamiliaNinera(madre){
  return /^(la )?(familia\b|flia\b|fam\.)/i.test(madre) ? madre.charAt(0).toUpperCase() + madre.slice(1) : `Familia de ${madre}`;
}

// La base manda "2 chicos (3 y 5 años)" o lo que escribió la familia ("Juana y Pedro"): "Chicos:" solo hace falta en lo segundo.
function textoChicosNinera(chicos){ return /^\d+ chicos?\b/.test(chicos) ? chicos : `Chicos: ${chicos}`; }
function htmlChicosNinera(chicos){
  if(!chicos) return '';
  return /^\d+ chicos?\b/.test(chicos) ? `<p>${escaparHtml(chicos)}</p>` : `<p><span class="detalle-etiqueta">Chicos:</span> ${escaparHtml(chicos)}</p>`;
}

function horaCortaNinera(h){ return String(h).slice(0, 5); }

// "18:00 a 22:00"; sin hora de fin (un traslado de ida, un pedido sin hora de vuelta), "desde las
// 18:00"; si cruza la medianoche, se dice: si no, "22:00 a 02:00" parece un error.
function horasSittingNinera(s){
  if(!s.hora_inicio) return 'horario a confirmar';
  const inicio = horaCortaNinera(s.hora_inicio);
  if(!s.hora_fin) return `desde las ${inicio}`;
  return `${inicio} a ${horaCortaNinera(s.hora_fin)}${s.termina_dia_siguiente ? ', termina al día siguiente' : ''}`;
}

function tipoSittingNinera(s){ return s.tipo === 'traslado' ? 'Traslado' : 'Sitting'; }

// Los pedidos van debajo: con un fijo cargado a 60 días, la lista entera los dejaba varias pantallas más abajo.
const SITTINGS_A_LA_VISTA = 3;
let todosLosSittingsALaVista = false;
function htmlProximosNinera(filas){
  // Por uno solo de más no vale la pena un botón.
  if(todosLosSittingsALaVista || filas.length <= SITTINGS_A_LA_VISTA + 1) return htmlSittingsNinera(filas);
  return `${htmlSittingsNinera(filas.slice(0, SITTINGS_A_LA_VISTA))}
    <button type="button" class="btn ghost ancho" id="ver-todos-sittings" onclick="verTodosLosSittings()">Ver los ${filas.length} próximos</button>`;
}
function verTodosLosSittings(){
  todosLosSittingsALaVista = true;
  const lista = document.getElementById('proximos-sittings-lista');
  if(lista) lista.innerHTML = htmlSittingsNinera(sittingsNineraCargados.filter(s => s.fecha >= todayISO()));
}

// La lista agrupada por día (vienen ordenadas por fecha y hora desde la base). Una tarjeta por
// sitting: se toca entera para ver el detalle.
function htmlSittingsNinera(filas, hoyISO = todayISO()){
  const dias = [];
  filas.forEach(s => {
    const ultimo = dias[dias.length - 1];
    if(ultimo && ultimo.fecha === s.fecha) ultimo.filas.push(s);
    else dias.push({ fecha: s.fecha, filas: [s] });
  });
  return dias.map(d => `<h3 class="sittings-dia" data-fecha="${escaparHtml(d.fecha)}">${escaparHtml(textoDiaNinera(d.fecha, hoyISO))}</h3>
    ${d.filas.map(s => `<button type="button" class="sitting-tarjeta" onclick="abrirDetalleSittingNinera(${argJs(s.id)})">
      <span class="sitting-horas">${escaparHtml(horasSittingNinera(s))}</span>
      <span class="sitting-tipo">${escaparHtml(tipoSittingNinera(s))}${s.zona ? escaparHtml(s.tipo !== 'traslado' ? ` en ${s.zona}` : s.destino_zona ? ` de ${s.zona} a ${s.destino_zona}` : ` desde ${s.zona}`) : ''}</span>
      ${s.madre ? `<span>${escaparHtml(textoFamiliaNinera(s.madre))}</span>` : ''}
      ${s.chicos ? `<span>${escaparHtml(textoChicosNinera(s.chicos))}</span>` : ''}
      ${iconoNinera('<path d="M9 6l6 6-6 6"/>', 'icono chevron')}
    </button>`).join('')}`).join('');
}

// Adónde tiene que ir: en un traslado, el destino (o el origen si no hay); si no, la casa.
function lugarSittingNinera(s){
  if(s.tipo === 'traslado') return s.destino || s.origen || s.direccion || '';
  return s.direccion || '';
}

// Las tres formas de llegar (etapa 6, 01/11/2026, Diego): antes se elegía una sola según el celular, pero
// cada niñera usa la que tiene (Waze es muy común acá). Todas con la dirección codificada.
function linksMapaNinera(lugar){
  const q = encodeURIComponent(lugar);
  return [
    ['Google Maps', `https://www.google.com/maps/search/?api=1&query=${q}`],
    ['Waze', `https://waze.com/ul?q=${q}&navigate=yes`],
    ['Mapas', `https://maps.apple.com/?q=${q}`],
  ];
}

// "Cómo llegar" despliega la elección ahí mismo: sin otro modal, "Cerrar" sigue siendo uno solo. Un traslado tiene
// dos (etapa 11): al origen y al destino.
function alternarComoLlegarNinera(id = 'como-llegar-opciones'){
  const op = document.getElementById(id);
  if(!op) return;
  op.hidden = !op.hidden;
  document.querySelector(`[aria-controls="${CSS.escape(id)}"]`)?.setAttribute('aria-expanded', String(!op.hidden));
}
// clase: 'primary' en el detalle; 'ghost' en la tarjeta del día, donde el botón principal es otro.
function htmlComoLlegarNinera(lugar, texto, id, clase = 'primary'){
  return `<button type="button" class="btn ${clase} ancho" aria-expanded="false" aria-controls="${id}" onclick="alternarComoLlegarNinera(${argJs(id)})">${escaparHtml(texto)}</button>
    <div id="${id}" class="como-llegar" hidden>
      ${linksMapaNinera(lugar).map(([nombre, url]) => `<a class="btn ghost ancho" href="${urlSegura(url)}" target="_blank" rel="noopener">${nombre}</a>`).join('')}
    </div>`;
}

// Desde la tarjeta de hoy: las tres formas de llegar en la hoja de abajo, sin abrir todo el detalle.
function abrirComoLlegarNinera(id){
  const s = sittingsNineraCargados.find(x => x.id === id);
  const lugar = s && lugarSittingNinera(s);
  if(!lugar) return;
  abrirModalNinera(`<h2 class="modal-titulo">Cómo llegar</h2>
    <p class="helper">${escaparHtml(lugar)}</p>
    <div class="hoja-opciones">${linksMapaNinera(lugar).map(([nombre, url]) => `<a class="btn ghost ancho" href="${urlSegura(url)}" target="_blank" rel="noopener">${nombre}</a>`).join('')}</div>`, { hoja: true });
}

// titulo: 'Sitting' desde la lista; "¡Quedaste seleccionada!" cuando se abre desde su tarjeta (pedido.js).
// Las Indicaciones y el precio por hora (lo que se le ofreció, nunca un total) llegan solo si el registro salió
// de un pedido y está confirmado; la base nunca manda notas internas.
function abrirDetalleSittingNinera(id, { titulo } = {}){
  const s = sittingsNineraCargados.find(x => x.id === id);
  if(!s) return;
  const linea = (etiqueta, valor) => valor ? `<p><span class="detalle-etiqueta">${etiqueta}:</span> ${escaparHtml(valor)}</p>` : '';
  const lugar = lugarSittingNinera(s);
  let donde;
  if(s.tipo === 'traslado' && (s.origen || s.destino)) donde = linea('Desde', s.origen) + linea('Hasta', s.destino);
  else donde = linea('Dirección', s.direccion);
  // La base manda la dirección solo si está confirmado. Un previsto (un fijo antes de su día) la
  // muestra el día; un confirmado sin dirección cargada no promete nada.
  if(!lugar && s.estado === 'previsto') donde = s.tipo === 'traslado' ? '<p class="helper">Las direcciones aparecen el día del traslado.</p>'
    : '<p class="helper">La dirección aparece el día del sitting.</p>';
  const traslado = s.tipo === 'traslado';
  const precio = traslado ? (pesosTextoNinera(s.precio_viaje) ? `${pesosTextoNinera(s.precio_viaje)} por viaje` : '') : pesosTextoNinera(s.precio_hora);
  // Un traslado con las dos direcciones: "Cómo llegar" a cada una; si no, al único lugar que hay.
  const comoLlegar = traslado && s.origen && s.destino
    ? htmlComoLlegarNinera(s.origen, 'Cómo llegar al origen', 'como-llegar-origen') + htmlComoLlegarNinera(s.destino, 'Cómo llegar al destino', 'como-llegar-destino')
    : lugar ? htmlComoLlegarNinera(lugar, 'Cómo llegar', 'como-llegar-opciones') : '';
  abrirModalNinera(`<h2 class="modal-titulo">${escaparHtml(titulo || tipoSittingNinera(s))}</h2>
    <div class="detalle-sitting">
      <p class="detalle-cuando">${escaparHtml(textoDiaNinera(s.fecha, todayISO()))}, ${escaparHtml(horasSittingNinera(s))}${s.horario_aproximado ? ` ${MARCA_APROXIMADA_NINERA}` : ''}</p>
      ${traslado && s.destino_zona ? linea('Zonas', `de ${s.zona || '?'} a ${s.destino_zona}`) : linea('Zona', s.zona)}
      ${s.madre ? `<p>${escaparHtml(textoFamiliaNinera(s.madre))}</p>` : ''}
      ${htmlChicosNinera(s.chicos)}
      ${donde}
      ${linea('Indicaciones', s.notas_para_ninera)}
      ${linea(traslado ? 'Precio' : 'Precio por hora', precio)}
    </div>
    ${comoLlegar}
    ${traslado ? '' : `<button type="button" class="btn ghost ancho" onclick="cerrarModalNinera(); pantallaParaSitting(${argJs(s.id)})">Para este sitting</button>`}
    <button type="button" class="btn ghost ancho" onclick="descargarIcsSitting(${argJs(s)})">Agregar al calendario</button>
    ${s.tipo !== 'traslado' && !etapa8NineraSinMigrar ? `<section class="detalle-sitting detalle-ficha" id="detalle-ficha" data-sitting="${escaparHtml(s.id)}"><p class="helper">Cargando la ficha de la familia…</p></section>` : ''}`, { hoja: true });
  // La ficha de la familia (ficha.js, etapa 8): llega sola, sin frenar el detalle.
  if(s.tipo !== 'traslado' && !etapa8NineraSinMigrar) pintarFichaEnDetalle(s.id);
}

/* ---- Calendario (.ics, RFC 5545) ----
   Hora local de Montevideo con su zona (VTIMEZONE: UTC-3 todo el año, sin horario de verano desde
   2015), así el evento cae a la misma hora aunque el celular esté en otra zona. Sin montos. */

// Texto de un campo: \ ; , y los saltos de línea van escapados. También un \r suelto (27/10/2026):
// dentro de una línea del .ics la cortaría y el calendario leería mal el resto.
function textoIcsNinera(t){
  return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

// Ninguna línea pasa de 75 bytes: se sigue en la próxima con un espacio adelante. Por letra, para no
// cortar una tilde (2 bytes en UTF-8) por la mitad.
function doblarLineaIcsNinera(linea){
  const utf8 = new TextEncoder();
  const partes = [];
  let actual = '', bytes = 0;
  for(const c of linea){
    const b = utf8.encode(c).length;
    const max = partes.length ? 74 : 75;
    if(bytes + b > max){ partes.push(actual); actual = ''; bytes = 0; }
    actual += c; bytes += b;
  }
  partes.push(actual);
  return partes.join('\r\n ');
}

function fechaIcsNinera(fechaISO){ return fechaISO.replace(/-/g, ''); }

// fecha + "HH:MM" + minutos → "AAAAMMDDTHHMMSS", pasando al día siguiente si hace falta.
function momentoIcsNinera(fechaISO, minutos){
  const dias = Math.floor(minutos / 1440), resto = minutos % 1440;
  const fecha = dias ? sumarDiasISO(fechaISO, dias) : fechaISO;
  return `${fechaIcsNinera(fecha)}T${String(Math.floor(resto / 60)).padStart(2, '0')}${String(resto % 60).padStart(2, '0')}00`;
}
function minutosNinera(h){ const [hh, mm] = String(h).split(':').map(Number); return hh * 60 + mm; }

// El texto del .ics de un sitting. `ahora` es el DTSTAMP (cuándo se armó el archivo).
function armarIcsSitting(s, ahora = new Date()){
  const stamp = ahora.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const tz = 'TZID=America/Montevideo';
  let cuando;
  if(!s.hora_inicio){
    // Sin hora: un evento de todo el día.
    cuando = [`DTSTART;VALUE=DATE:${fechaIcsNinera(s.fecha)}`, `DTEND;VALUE=DATE:${fechaIcsNinera(sumarDiasISO(s.fecha, 1))}`];
  }else{
    const inicio = minutosNinera(s.hora_inicio);
    let fin;
    if(!s.hora_fin) fin = inicio + 60; // sin hora de fin: una hora, para que se vea en el calendario
    else{
      fin = minutosNinera(s.hora_fin);
      // Cruza la medianoche (o un fin que no está después del inicio: el calendario no acepta un
      // evento que termina antes de empezar).
      if(s.termina_dia_siguiente || fin <= inicio) fin += 1440;
    }
    cuando = [`DTSTART;${tz}:${momentoIcsNinera(s.fecha, inicio)}`, `DTEND;${tz}:${momentoIcsNinera(s.fecha, fin)}`];
  }
  const descripcion = [
    s.madre ? textoFamiliaNinera(s.madre) : '',
    s.chicos ? `Chicos: ${s.chicos}` : '',
    s.tipo === 'traslado' && s.origen ? `Desde: ${s.origen}` : '',
    s.tipo === 'traslado' && s.destino ? `Hasta: ${s.destino}` : '',
  ].filter(Boolean).join('\n');
  const lugar = lugarSittingNinera(s);
  const lineas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Parents Break//App ninieras//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE', 'TZID:America/Montevideo', 'BEGIN:STANDARD', 'DTSTART:19700101T000000',
    'TZOFFSETFROM:-0300', 'TZOFFSETTO:-0300', 'TZNAME:-03', 'END:STANDARD', 'END:VTIMEZONE',
    'BEGIN:VEVENT', `UID:${s.id}@parentsbreak`, `DTSTAMP:${stamp}`, ...cuando,
    `SUMMARY:${tipoSittingNinera(s)} Parents' Break`,
    lugar ? `LOCATION:${textoIcsNinera(lugar)}` : '',
    descripcion ? `DESCRIPTION:${textoIcsNinera(descripcion)}` : '',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean);
  return lineas.map(doblarLineaIcsNinera).join('\r\n') + '\r\n';
}

// Baja el archivo: el celular lo ofrece para sumarlo al calendario.
function descargarIcsSitting(s){
  const url = URL.createObjectURL(new Blob([armarIcsSitting(s)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `sitting-${s.fecha}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
