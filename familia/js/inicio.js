// App de madres (27/12/2026): el inicio (lo de hoy, lo que viene, pedir) y un pedido que todavía no está confirmado. El
// CV llega en las próximas entregas (docs/pendientes.md, "App de madres").

let datosFamilia = null; // lo último que dio familia_inicio()
let datosFamiliaEn = 0;
let verTodoFamilia = false;
let avisoFamilia = ''; // algo que tiene que quedar escrito en el inicio, no solo en un aviso que se va
let inicioPintado = '';
const FILAS_INICIO_FAMILIA = 6;

// El dibujo del logo, de la maqueta aprobada.
const ABRAZO_FAMILIA = `<svg class="abrazo" viewBox="0 0 250 300" aria-hidden="true">
  <circle cx="104" cy="52" r="42" fill="#DF8386"/><path d="M20 300C8 176 44 106 118 106c70 0 112 48 112 194Z" fill="#DF8386"/>
  <path d="M176 300c60-10 62-112 6-132-46-16-94 6-118 40 38-14 82-14 98 12 12 22 2 54-18 80Z" fill="#C8666B"/>
  <circle cx="118" cy="186" r="28" fill="#757CBB"/><path d="M66 300c-2-52 18-78 54-78s54 28 52 78Z" fill="#757CBB"/>
  <path d="M168 300c42-20 60-60 48-92-10 40-46 62-104 62-16 0-24 18-8 22 22 6 44 8 64 8Z" fill="#DF8386"/></svg>`;

function saludoFamilia(){
  // El nombre lo deja familia-cuenta al crear la cuenta; es solo para saludar.
  const nombre = String(sesionFamilia?.user?.user_metadata?.nombre || '').trim().split(/\s+/)[0];
  return nombre ? `Hola, ${escaparHtml(nombre)}` : 'Hola';
}
const CERRAR_SESION_FAMILIA = '<button type="button" class="link" onclick="conGuardado(this, ()=>cerrarSesionFamilia())">Cerrar sesión</button>';

// Con la base sin la migración de los pedidos.
function pantallaMuyProntoFamilia(){
  pintarFamilia(`<main>
    <section class="casa">${ABRAZO_FAMILIA}<div class="col"><h1>${saludoFamilia()}</h1><p>Tu cuenta ya está lista.</p></div></section>
    <div class="col">
      <h2>Muy pronto</h2>
      <p>Vas a poder pedir una niñera desde acá. Mientras tanto, escribinos por WhatsApp como siempre.</p>
      ${CERRAR_SESION_FAMILIA}
    </div>
  </main>`);
}

/* ---- Textos de un sitting o un pedido ---- */
function horarioFamilia(x){ return x.hora_fin ? `${x.hora_inicio} a ${x.hora_fin}` : `A las ${x.hora_inicio}`; }
function yaTerminoFamilia(s){
  if(!s.hora_inicio || s.fecha !== todayISO()) return false; // el de anoche solo llega si sigue
  if(!s.hora_fin) return ahoraFamilia() > minutosFamilia(s.hora_inicio) + 60; // un traslado no tiene hora de fin
  return s.hora_fin > s.hora_inicio && ahoraFamilia() >= minutosFamilia(s.hora_fin);
}
function quienVaFamilia(s){
  if(!s.ninera) return 'Falta definir quién va';
  if(s.tipo === 'traslado') return `Traslado con ${s.ninera}`;
  return `${yaTerminoFamilia(s) ? 'Fue' : 'Va'} ${s.ninera}`;
}
function cuandoPedidoFamilia(p){ return mayusculaFamilia(p.tipo === 'fijo' ? diasFijosFamilia(p.dias) : fechaFamilia(p.fecha)); }
const ESTADO_PEDIDO_FAMILIA = { recibido: 'Recibimos tu pedido', buscando: 'Estamos buscando quién puede ir', cancelado: 'Se canceló' };

/* ---- Inicio ---- */
function pantallaInicioFamilia(){
  if(pedidoFamilia && !pedidoFamilia.tipo) leerBorradorPedido(); // abrió "Pedir" y no eligió nada: vuelve el que tenía
  inicioPintado = htmlInicioFamilia();
  pintarFamilia(inicioPintado);
}
function htmlInicioFamilia(){
  const d = datosFamilia, hoy = todayISO();
  const deHoy = d.proximos.filter(s => s.fecha <= hoy);
  const luego = [
    ...d.pedidos.map(p => ({ orden: `${p.fecha} ${p.hora_inicio}`, html: filaFamilia(icoFamilia(p.tipo === 'traslado' ? 'auto' : p.tipo === 'fijo' ? 'repetir' : 'cal'), cuandoPedidoFamilia(p),
      ESTADO_PEDIDO_FAMILIA[p.estado], `irFamilia('pedido', { id: ${argJs(p.id)} })`) })),
    ...d.proximos.filter(s => s.fecha > hoy).map(s => ({ orden: `${s.fecha} ${s.hora_inicio || ''}`,
      html: filaFamilia(caraFamilia(s.ninera), mayusculaFamilia(fechaFamilia(s.fecha, true)), [s.hora_inicio && horarioFamilia(s), quienVaFamilia(s)].filter(Boolean).join('. ')) })),
  ].sort((a, b) => a.orden < b.orden ? -1 : 1);
  const visibles = verTodoFamilia ? luego : luego.slice(0, FILAS_INICIO_FAMILIA);
  const sigue = deHoy.find(s => s.ninera && s.hora_inicio && s.fecha === hoy && ahoraFamilia() < minutosFamilia(s.hora_inicio));
  const u = d.ultimo;
  return `<main>
    <section class="casa">${ABRAZO_FAMILIA}<div class="col">
      <h1>${saludoFamilia()}</h1>
      <p>${sigue ? `Hoy a las ${sigue.hora_inicio} ${sigue.tipo === 'traslado' ? 'es el traslado con' : 'va'} ${escaparHtml(sigue.ninera)}.` : '¿Necesitás una niñera?'}</p>
      <button type="button" class="b primary" onclick="empezarPedido()">Pedir una niñera</button>
      ${pedidoFamilia ? `<button type="button" class="rep" onclick="seguirPedido()">Seguir con el pedido que dejaste<small>${escaparHtml(resumenBorradorPedido())}</small></button>`
        : u ? `<button type="button" class="rep" onclick="repetirPedido()">Repetir el último<small>${escaparHtml(`${mayusculaFamilia(DIAS_FAMILIA[diaSemanaDeISO(u.fecha)])}, ${horarioFamilia(u)}${u.ninera_id ? `, con ${u.ninera}` : ''}`)}</small></button>` : ''}
    </div></section>
    <div class="col">
      ${avisoFamilia ? `<p class="nota">${escaparHtml(avisoFamilia)}</p>` : ''}
      ${hayMensajesFamilia ? `<div class="fila-mensajes">${htmlFilaMensajesFamilia()}${htmlFilaAvisosFamilia()}</div>` : ''}
      ${deHoy.length ? `<h2>Hoy</h2>${deHoy.map(s => filaFamilia(caraFamilia(s.ninera), quienVaFamilia(s), s.hora_inicio ? horarioFamilia(s) : '')).join('')}` : ''}
      <h2>Lo que viene</h2>
      <div class="lo-que-viene">${visibles.map(x => x.html).join('') || '<p class="sub">Todavía no hay nada. Lo que pidas aparece acá.</p>'}</div>
      ${luego.length > visibles.length ? `<button type="button" class="link" onclick="verTodoLoQueViene()">Ver todo (${luego.length})</button>` : ''}
      <div class="tu-casa"><h2>Tu casa</h2>${filaFamilia(icoFamilia('familia'), 'Mi familia', 'Lo que tiene que saber la niñera', "irFamilia('mifamilia')")}</div>
      <div class="final">${CERRAR_SESION_FAMILIA}</div>
    </div>
  </main>`;
}
function verTodoLoQueViene(){
  verTodoFamilia = true;
  const y = window.scrollY;
  pantallaInicioFamilia();
  window.scrollTo(0, y);
  const nueva = document.querySelectorAll('.lo-que-viene .fila')[FILAS_INICIO_FAMILIA]; // sigue leyendo desde donde estaba
  if(nueva){ nueva.tabIndex = nueva.tagName === 'BUTTON' ? 0 : -1; nueva.focus({ preventScroll: true }); }
}

// false si no se pudo leer: quedan los datos de antes.
async function actualizarDatosFamilia(){
  const [{ data, error }] = await Promise.all([rpcFamilia('familia_inicio'), hayMensajesFamilia ? contarMensajesFamilia() : null, mirarAvisosFamilia()]);
  if(error || !data) return false;
  datosFamilia = data;
  datosFamiliaEn = Date.now();
  // El que quedó a medias ya había llegado: no se ofrece seguirlo.
  if(history.state?.vista !== 'pedir' && pedidoFamilia && yaLlegoPedido(pedidoFamilia)) guardarBorradorPedido(null);
  return true;
}
// Al volver a la app se actualiza sola, pero solo en las pantallas donde no se escribe nada.
document.addEventListener('visibilitychange', async () => {
  const seLee = () => sesionFamilia && datosFamilia && !['pedir', 'mensajes', 'avisos', 'mifamilia', 'ficha'].includes(history.state?.vista) && !document.querySelector('#app [data-ocupada]');
  if(document.hidden || !seLee() || Date.now() - datosFamiliaEn < 60000) return;
  if(!await actualizarDatosFamilia() || !seLee()) return;
  // Aunque los datos sean los mismos, "Va Ana" puede ser ya "Fue Ana". Si no cambió nada, no se mueve.
  if(history.state?.vista === 'pedido' || htmlInicioFamilia() !== inicioPintado) pintarVistaFamilia();
});

/* ---- Un pedido sin confirmar ---- */
function pantallaPedidoFamilia(id){
  const p = datosFamilia.pedidos.find(x => x.id === id);
  const paso = { recibido: 0, buscando: 1 }[p.estado];
  pintarFamilia(`<header class="arriba"><button type="button" class="red" onclick="volverFamilia()" aria-label="Volver">${icoFamilia('atras')}</button><p>Tu pedido</p></header>
  <main class="col">
    <h1 class="preg">${escaparHtml(cuandoPedidoFamilia(p))}</h1>
    <p>${p.tipo === 'traslado' ? `Desde ${escaparHtml(p.origen)} hasta ${escaparHtml(p.destino)}, a las ${p.hora_inicio}` : horarioFamilia(p)}${p.tipo === 'fijo' ? `, a partir del ${fechaFamilia(p.fecha)}` : ''}</p>
    ${history.state.sinElCambio ? '<p class="nota">Este pedido ya nos había llegado, sin tu último cambio. Si no te sirve así, cancelalo y pedí otro.</p>' : ''}
    ${p.estado === 'cancelado' ? '<p class="nota">Este pedido se canceló. Si no sabías, escribinos por WhatsApp.</p>'
      : `<ol class="pasos">${['Recibido', 'Buscando', 'Confirmado'].map((t, i) => `<li class="${i <= paso ? 'l' : ''}" ${i === paso ? 'aria-current="step"' : ''}>${t}</li>`).join('')}</ol>
    <p>${p.tipo === 'fijo' ? 'Lo vemos y te escribimos por WhatsApp para armarlo.' : 'Buscamos quién puede ir y te escribimos por WhatsApp.'} Hasta entonces no está confirmado.</p>
    ${hayMensajesFamilia ? `<button type="button" class="b primary escribirle" onclick="irFamilia('mensajes')">Escribirle al equipo</button>` : ''}
    <div id="pedido-cancelar"><button type="button" class="b bor" onclick="preguntarCancelarPedido(${argJs(id)})">Cancelar el pedido</button></div>`}
  </main>`);
}
function preguntarCancelarPedido(id){
  document.getElementById('pedido-cancelar').innerHTML = `<div data-ocupada><h2 tabindex="-1">¿Cancelar el pedido?</h2>
    <p class="sub">Todavía no hay nadie confirmado, así que no hay problema.</p>
    <button type="button" class="b primary" onclick="conGuardado(this, ()=>cancelarPedidoFamilia(${argJs(id)}))">Sí, cancelarlo</button>
    <button type="button" class="b bor" onclick="pintarVistaFamilia()">Dejarlo como está</button></div>`;
  document.querySelector('#pedido-cancelar h2').focus();
}
async function cancelarPedidoFamilia(id){
  const { error } = await rpcFamilia('familia_cancelar_pedido', { p_id: id });
  if(error?.message === 'no_autorizada'){ pantallaFamiliaInactiva(); return; }
  if(error?.message === 'ya_confirmado' || error?.message === 'no_existe'){
    await actualizarDatosFamilia();
    alInicioFamilia(null, error.message === 'ya_confirmado' ? 'Ese pedido ya está confirmado. Para cancelarlo, escribinos por WhatsApp.' : 'Ese pedido ya no está. Si tenés dudas, escribinos por WhatsApp.');
    return;
  }
  if(error){ toast(`No pudimos cancelarlo. ${TEXTO_SIN_CONEXION_FAMILIA}`, 'bad'); return; }
  // Aunque la lectura falle, ese pedido ya no está.
  if(!await actualizarDatosFamilia()) datosFamilia.pedidos = datosFamilia.pedidos.filter(p => p.id !== id);
  toast('Pedido cancelado.');
  alInicioFamilia();
}
