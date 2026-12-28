// App de madres (28/12/2026): los mensajes con el equipo, una sola conversación por familia. Se lee y se escribe por
// funciones de la base (20270101_mensajes_familia); la madre no lee la tabla, así que no hay Realtime: con la
// conversación a la vista se pregunta cada tanto por lo nuevo.

const CADA_CUANTO_MENSAJES = 10000;
const TEXTO_FALLA_MENSAJES = 'No pudimos cargar los mensajes.';
let hayMensajesFamilia = true; // false con la base sin la migración: no se ofrecen
let sinLeerFamilia = 0;
let mensajesFamilia = []; // en orden
let mensajesLeidosUnaVez = false; // hasta que una lectura ande, falta lo que ya había
// Hasta dónde se leyó. Sale solo de una lectura, nunca de lo que ella manda: si no, lo que el equipo escribió antes no
// llegaría nunca y quedaría marcado como leído.
let desdeMensajesFamilia = null;
let textoMensajeFamilia = ''; // lo escrito y sin mandar: sigue ahí al volver
let envioMensajeFamilia = null; // { id, texto, fallo } del que se está mandando o falló: reintentar no lo duplica
let mandandoMensajeFamilia = null; // el envío en viaje: de a uno, aunque salga y vuelva a entrar (el botón nuevo no sabe del anterior)
let relojMensajesFamilia = null;

// Si no se pudo contar, queda el número de antes.
async function contarMensajesFamilia(){
  const { data, error } = await rpcFamilia('familia_mensajes_sin_leer');
  if(error?.code === 'PGRST202') hayMensajesFamilia = false;
  if(!error) sinLeerFamilia = data || 0;
}
function olvidarMensajesFamilia(){
  clearInterval(relojMensajesFamilia);
  hayMensajesFamilia = true;
  sinLeerFamilia = 0;
  mensajesFamilia = [];
  mensajesLeidosUnaVez = false;
  desdeMensajesFamilia = null;
  textoMensajeFamilia = '';
  envioMensajeFamilia = mandandoMensajeFamilia = null;
}

function htmlFilaMensajesFamilia(){
  if(!hayMensajesFamilia) return '';
  const nuevos = sinLeerFamilia ? `${sinLeerFamilia} ${sinLeerFamilia === 1 ? 'mensaje nuevo' : 'mensajes nuevos'}` : 'Paulina, Delfina y Fede';
  return `<div class="fila-mensajes">${filaFamilia(icoFamilia('msj'), 'Mensajes con el equipo', nuevos, "irFamilia('mensajes')", sinLeerFamilia ? `<i class="punto" aria-hidden="true">${sinLeerFamilia}</i>` : undefined)}</div>`;
}

function pantallaMensajesFamilia(){
  pintarFamilia(`<header class="arriba"><button type="button" class="red" onclick="volverFamilia()" aria-label="Volver">${icoFamilia('atras')}</button><h1>Paulina, Delfina y Fede</h1></header>
  <main class="chat">
    <div id="msjs" class="col msjs">${mensajesLeidosUnaVez ? '' : '<p class="sub">Cargando…</p>'}</div>
    <form class="escribir" novalidate onsubmit="event.preventDefault(); conGuardado(document.getElementById('msj-enviar'), ()=>enviarMensajeFamilia())"><div class="col">
      <div class="rapidas">${RAPIDAS_FAMILIA.map(t => `<button type="button" onclick="ponerRapidaFamilia(${argJs(t)})">${t}</button>`).join('')}</div>
      <p id="msj-error" class="error" role="alert"></p>
      <div class="renglon"><textarea id="msj-texto" class="campo" rows="1" maxlength="2000" placeholder="Mensaje" aria-label="Tu mensaje" oninput="alEscribirMensajeFamilia()"></textarea>
      <button type="submit" id="msj-enviar" class="env" aria-label="Enviar">${icoFamilia('enviar')}</button></div>
    </div></form>
  </main>`);
  document.getElementById('msj-texto').value = textoMensajeFamilia;
  alEscribirMensajeFamilia();
  if(mensajesLeidosUnaVez) pintarMensajesFamilia({ bajar: true });
  leerMensajesFamilia();
  clearInterval(relojMensajesFamilia);
  relojMensajesFamilia = setInterval(() => {
    if(!document.getElementById('msjs')) clearInterval(relojMensajesFamilia);
    else if(!document.hidden) leerMensajesFamilia();
  }, CADA_CUANTO_MENSAJES);
}
// Las pone en el cuadro: las manda ella, o las completa.
const RAPIDAS_FAMILIA = ['Cambió el horario', 'Quiero cancelar', '¡Gracias!'];
function ponerRapidaFamilia(texto){
  const campo = document.getElementById('msj-texto');
  campo.value = campo.value.trim() ? `${campo.value.trim()} ${texto}` : texto;
  alEscribirMensajeFamilia();
  campo.focus();
}
function mensajesAbajo(){ return window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 80; }
function bajarMensajes(){ window.scrollTo(0, document.documentElement.scrollHeight); }
// El cuadro crece: si estaba viendo lo último, lo sigue viendo.
function avisarMensajeFamilia(texto){
  const abajo = mensajesAbajo();
  document.getElementById('msj-error').textContent = texto;
  if(abajo) bajarMensajes();
}
function alEscribirMensajeFamilia(){
  const campo = document.getElementById('msj-texto'), abajo = mensajesAbajo();
  textoMensajeFamilia = campo.value;
  campo.style.height = 'auto'; // crece con lo que escribe, hasta el tope del CSS
  campo.style.height = `${campo.scrollHeight + campo.offsetHeight - campo.clientHeight}px`;
  if(abajo) bajarMensajes();
}

function horaMensajeFamilia(ts){ return new Intl.DateTimeFormat('en-GB', { timeZone: ZONA_NEGOCIO, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ts)); }
function pintarMensajesFamilia({ bajar = false } = {}){
  const caja = document.getElementById('msjs');
  if(!caja) return;
  const abajo = mensajesAbajo();
  let ultimoDia = '';
  caja.innerHTML = mensajesFamilia.map(m => {
    const dia = fechaNegocioISO(new Date(m.creado_en));
    const corte = dia === ultimoDia ? '' : `<h2 class="dia">${mayusculaFamilia(fechaFamilia(dia, true))}</h2>`;
    ultimoDia = dia;
    return `${corte}<div class="m ${m.mio ? 'yo' : ''}">${m.mio ? '<span class="solo-voz">Vos:</span>' : `<b>${escaparHtml(m.autor)}${m.de === 'admin' ? ', del equipo' : ''}</b>`}${escaparHtml(m.texto)}<small>${horaMensajeFamilia(m.creado_en)}</small></div>`;
  }).join('') || '<p class="sub">Escribinos lo que necesites. Te contestamos por acá.</p>';
  if(bajar || abajo) bajarMensajes();
}
// Suma los que faltan, sin repetir, y devuelve cuántos eran nuevos.
function sumarMensajesFamilia(nuevos){
  const antes = new Set(mensajesFamilia.map(m => m.id));
  const faltan = nuevos.filter(m => !antes.has(m.id));
  mensajesFamilia = [...mensajesFamilia, ...faltan].sort((a, b) => Date.parse(a.creado_en) - Date.parse(b.creado_en));
  return faltan;
}

let leyendoMensajesFamilia = false;
async function leerMensajesFamilia(){
  if(leyendoMensajesFamilia) return;
  leyendoMensajesFamilia = true;
  const primera = !mensajesLeidosUnaVez, cuenta = sesionFamilia;
  let r;
  try{ r = await rpcFamilia('familia_mensajes_leer', { p_desde: desdeMensajesFamilia }); }
  finally{ leyendoMensajesFamilia = false; }
  if(!cuenta || sesionFamilia?.user?.id !== cuenta.user?.id) return; // cerró sesión mientras tanto
  const caja = document.getElementById('msjs');
  if(r.error){
    if(primera && caja) caja.innerHTML = `<p class="sub">${TEXTO_FALLA_MENSAJES} ${TEXTO_SIN_CONEXION_FAMILIA}</p><button type="button" class="b bor" onclick="reintentarMensajesFamilia()">Reintentar</button>`;
    return;
  }
  if(!r.data){ if(caja) pantallaFamiliaInactiva(); return; }
  mensajesLeidosUnaVez = true;
  desdeMensajesFamilia = r.data.at(-1)?.creado_en || desdeMensajesFamilia;
  const faltan = sumarMensajesFamilia(r.data);
  // Uno que figuraba sin mandar había llegado: lo que se perdió fue la respuesta.
  if(envioMensajeFamilia && faltan.some(m => m.id === envioMensajeFamilia.id)) soltarEnvioQueLlego();
  if(!caja) return;
  if(faltan.length || primera) pintarMensajesFamilia({ bajar: primera });
  const delEquipo = faltan.filter(m => m.de === 'admin');
  if(!primera && delEquipo.length) document.getElementById('voz').textContent = delEquipo.map(m => `${m.autor}: ${m.texto}`).join('. ');
  // Con la pantalla apagada no los vio: se marcan al volver.
  if(!document.hidden) marcarMensajesFamilia();
}
function soltarEnvioQueLlego(){
  const { texto, fallo } = envioMensajeFamilia, campo = document.getElementById('msj-texto');
  envioMensajeFamilia = null;
  if(!fallo) return; // todavía se está mandando: el cuadro ya tiene otro mensaje
  // Se saca solo si sigue como quedó al fallar: si lo cambió, es otro.
  if(textoMensajeFamilia === texto || textoMensajeFamilia.startsWith(`${texto}\n`)) textoMensajeFamilia = textoMensajeFamilia.slice(texto.length + 1);
  if(!campo) return;
  campo.value = textoMensajeFamilia;
  alEscribirMensajeFamilia();
  avisarMensajeFamilia('');
}
function reintentarMensajesFamilia(){
  document.getElementById('msjs').innerHTML = '<p class="sub">Cargando…</p>';
  leerMensajesFamilia();
}
// Si falla no se avisa: siguen como nuevos hasta la próxima lectura.
async function marcarMensajesFamilia(){
  const vistos = mensajesFamilia.filter(m => m.de === 'admin' && !m.leido);
  if(!vistos.length) return;
  sinLeerFamilia = 0; // antes de esperar: puede volver al inicio enseguida
  const { error } = await rpcFamilia('familia_mensajes_marcar_leidos', { p_hasta: vistos.at(-1).creado_en });
  if(!error) vistos.forEach(m => { m.leido = true; });
}
document.addEventListener('visibilitychange', () => { if(!document.hidden && document.getElementById('msjs')) leerMensajesFamilia(); });

const ERRORES_MENSAJE = { mensaje_largo: 'Es muy largo: mandalo en dos partes.', demasiados: 'Mandaste muchos mensajes seguidos. Esperá un rato o escribinos por WhatsApp.' };
// El cuadro se vacía al mandar: lo que escriba mientras tanto es otro mensaje. Si falla, vuelve adelante de eso.
async function enviarMensajeFamilia(){
  const campo = document.getElementById('msj-texto');
  const texto = campo.value.trim();
  avisarMensajeFamilia('');
  campo.focus();
  if(!texto) return;
  if(mandandoMensajeFamilia){ avisarMensajeFamilia('Todavía se está mandando el anterior. Probá de nuevo en un momento.'); return; }
  if(envioMensajeFamilia?.texto !== texto) envioMensajeFamilia = { id: crypto.randomUUID(), texto };
  const envio = mandandoMensajeFamilia = envioMensajeFamilia, cuenta = sesionFamilia;
  envio.fallo = false; // si es un reintento, el cuadro ya no tiene este mensaje
  campo.value = '';
  alEscribirMensajeFamilia();
  const { data, error } = await rpcFamilia('familia_enviar_mensaje', { p_id: envio.id, p_texto: texto });
  if(mandandoMensajeFamilia === envio) mandandoMensajeFamilia = null;
  if(sesionFamilia?.user?.id !== cuenta.user?.id) return;
  if(error?.message === 'no_autorizada'){ olvidarMensajesFamilia(); pantallaFamiliaInactiva(); return; }
  if(!error){
    envioMensajeFamilia = null;
    sumarMensajesFamilia([data]);
    pintarMensajesFamilia({ bajar: true });
    if(document.getElementById('msj-error')) avisarMensajeFamilia(''); // el de "todavía se está mandando"
    if(!mensajesLeidosUnaVez) leerMensajesFamilia(); // la lectura había fallado: falta lo anterior
    return;
  }
  if(envioMensajeFamilia !== envio) return; // una lectura ya lo trajo
  envio.fallo = true;
  textoMensajeFamilia = textoMensajeFamilia.trim() ? `${texto}\n${textoMensajeFamilia}` : texto;
  const abierto = document.getElementById('msj-texto'); // pudo salir y volver a entrar
  if(!abierto){ toast(`Tu mensaje no se mandó. ${TEXTO_SIN_CONEXION_FAMILIA}`, 'bad'); return; }
  abierto.value = textoMensajeFamilia;
  alEscribirMensajeFamilia();
  avisarMensajeFamilia(ERRORES_MENSAJE[error.message] || `No se mandó. ${TEXTO_SIN_CONEXION_FAMILIA}`);
}
