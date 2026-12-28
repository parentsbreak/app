// App de madres (27/12/2026): cliente de Supabase con su propia sesión, pintar, carga y errores. Los textos van de "vos".

// Las tres puertas comparten origen y localStorage: cada una guarda su sesión con otra clave, así quien es niñera y madre
// (o socia) no abre una app con la cuenta de la otra. Lo que ve cada familia lo decide la base. Si supabase-js no cargó,
// queda en null y bootFamilia lo avisa.
const CLAVE_SESION_FAMILIA = 'sb-familia-auth';
const sbf = window.supabase ? supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storage: window.localStorage, storageKey: CLAVE_SESION_FAMILIA,
    detectSessionInUrl: false }, // un link armado con la sesión de otra cuenta en la dirección no entra acá
}) : null;
// Sin iniciarRegistroErrores todavía: la base rechaza la puerta 'familia' (docs/pendientes.md).
let sesionFamilia = null;

// Igual que mail_sintetico_familia() en la base y MAIL_DOMINIO_FAMILIA en la función familia-cuenta. Recibe el celular ya
// normalizado (normalizarCelular, js/comun.js).
const MAIL_DOMINIO_FAMILIA = 'familias.parentsbreak.invalid';
function mailSinteticoFamilia(celular){ return celular ? `${celular}@${MAIL_DOMINIO_FAMILIA}` : null; }

// Solo para decidir qué pintar primero: sin sesión guardada, el ingreso sale al instante.
function haySesionFamiliaGuardada(){
  try{
    const s = JSON.parse(localStorage.getItem(CLAVE_SESION_FAMILIA));
    return !!(s && s.user && s.refresh_token);
  }catch(e){ return false; }
}

// Pinta una pantalla y le pasa el foco al título, para que el lector de pantalla diga dónde está.
function pintarFamilia(html){
  document.getElementById('app').innerHTML = html;
  window.scrollTo(0, 0);
  const titulo = document.querySelector('#app h1');
  if(titulo){ titulo.tabIndex = -1; titulo.focus({ preventScroll: true }); }
}

function mostrarCargaFamilia(){
  if(document.getElementById('pantalla-carga')) return;
  pintarFamilia(`<div class="pantallacarga" id="pantalla-carga" role="status">
    <img src="../logo-simbolo.png" alt="Parents’ Break" class="simbolo-latido">
    <p>Cargando…</p>
  </div>`);
}

// Una pantalla con un solo mensaje y los botones que correspondan.
function pintarMensajeFamilia(titulo, texto, acciones = ''){
  pintarFamilia(`<main class="col entrada mensaje">
    <img src="../logo.png" alt="Parents’ Break" class="logo">
    <h1>${escaparHtml(titulo)}</h1>
    <p>${escaparHtml(texto)}</p>
    ${acciones}
  </main>`);
}

function mostrarErrorFamilia(){
  pintarMensajeFamilia('No pudimos abrir la app', 'Revisá tu conexión a internet y volvé a intentar.',
    '<button type="button" class="b primary" onclick="location.reload()">Reintentar</button>');
}

// Sin conexión o servidor caído: supabase-js lo devuelve sin status o con 5xx.
function esErrorDeRedFamilia(error){ return !error || !error.status || error.status >= 500; }

// Una función de la base: { data, error }, también si se corta la conexión.
async function rpcFamilia(nombre, argumentos = {}){
  let r;
  try{ r = await sbf.rpc(nombre, argumentos); }catch(e){ r = { data: null, error: e }; }
  if(r.error && r.error.code !== 'P0001') console.error(`[${nombre}]`, r.error);
  return r;
}

/* ---- Dibujos y textos que usan todas las pantallas ---- */
const TRAZOS_FAMILIA = { // de la maqueta aprobada
  atras: '<path d="M14.5 5 8 12l6.5 7"/>', va: '<path d="m9 5 7 7-7 7"/>', cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', auto: '<path d="M4 16v-3.5l2-5A2 2 0 0 1 8 6h8a2 2 0 0 1 2 1.5l2 5V16zM4 12.5h16"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>',
  repetir: '<path d="M5 11a7 7 0 0 1 12-4l2 2M19 4.5V9h-4.5M19 13a7 7 0 0 1-12 4l-2-2M5 19.5V15h4.5"/>',
  corazon: '<path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z"/>',
  msj: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>', enviar: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  campana: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4"/>',
  casa: '<path d="M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>', tel: '<path d="M6 4h3.5l1.5 4-2 1.5a10 10 0 0 0 5 5l1.5-2 4 1.5V17.5a2 2 0 0 1-2 2A14.5 14.5 0 0 1 4 6a2 2 0 0 1 2-2z"/>',
  familia: '<circle cx="8.5" cy="7.5" r="3.5"/><circle cx="17" cy="11" r="2.5"/><path d="M2.5 20c.5-4 2.7-6.5 6-6.5 2 0 3.7 1 4.7 2.7M13 20c.3-2.5 1.7-4 4-4s3.7 1.5 4 4"/>',
};
function icoFamilia(n, clase = ''){ return `<svg class="ico ${clase}" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS_FAMILIA[n]}</svg>`; }
// Sin foto: la inicial.
function caraFamilia(nombre){ return `<span class="cara" aria-hidden="true">${escaparHtml((nombre || '?').slice(0, 1).toUpperCase())}</span>`; }
// Una fila que se toca (con al, su handler) o solo se lee.
function filaFamilia(dibujo, titulo, detalle, al = '', fin = icoFamilia('va', 'va')){
  const dentro = `${dibujo}<span><b>${escaparHtml(titulo)}</b>${detalle ? `<small>${escaparHtml(detalle)}</small>` : ''}</span>`;
  return al ? `<button type="button" class="fila" onclick="${al}">${dentro}${fin}</button>` : `<div class="fila">${dentro}</div>`;
}

const DIAS_FAMILIA = { L: 'lunes', M: 'martes', X: 'miércoles', J: 'jueves', V: 'viernes', S: 'sábado', D: 'domingo' };
function mayusculaFamilia(t){ return t.charAt(0).toUpperCase() + t.slice(1); }
function listaFamilia(l){ return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0] || ''; }
// "sábado 9 de enero"; con cerca, "hoy" y "mañana" por su nombre.
function fechaFamilia(iso, cerca = false){
  if(cerca && iso === todayISO()) return 'hoy';
  if(cerca && iso === sumarDiasISO(todayISO(), 1)) return 'mañana';
  return `${DIAS_FAMILIA[diaSemanaDeISO(iso)]} ${+iso.slice(8)} de ${TEMP_MESES_LARGO[+iso.slice(5, 7) - 1]}`;
}
// "todos los lunes y sábados"
function diasFijosFamilia(dias){ return `todos los ${listaFamilia(Object.keys(DIAS_FAMILIA).filter(d => dias.includes(d)).map(d => DIAS_FAMILIA[d] + ('SD'.includes(d) ? 's' : '')))}`; }
function minutosFamilia(hhmm){ return +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5); }
function horaFamilia(min){ return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`; }
function duracionFamilia(min){ return [Math.floor(min / 60) ? `${Math.floor(min / 60)} h` : '', min % 60 ? `${min % 60}${min < 60 ? ' min' : ''}` : ''].filter(Boolean).join(' '); }
// La hora de Montevideo, en minutos, aunque el celular esté en otra zona.
function ahoraFamilia(){
  return minutosFamilia(new Intl.DateTimeFormat('en-GB', { timeZone: ZONA_NEGOCIO, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()));
}

/* ---- Navegación ---- */
// Cada pantalla es un paso del historial: el gesto de volver del celular anda, y recargar deja donde estaba. n: cuántos
// pasos hay hasta el inicio.
let destinoFamilia = null;
function irFamilia(vista, datos = {}){
  avisoFamilia = '';
  history.pushState({ vista, ...datos, n: (history.state?.n || 0) + 1 }, '');
  pintarVistaFamilia();
}
function volverFamilia(){ history.back(); }
// Al inicio, sacando del historial lo que quedó en el medio. Con destino, después abre esa pantalla.
function alInicioFamilia(destino = null, aviso = ''){
  avisoFamilia = aviso;
  destinoFamilia = destino;
  if(history.state?.n) history.go(-history.state.n);
  else llegarFamilia();
}
function llegarFamilia(){
  const destino = destinoFamilia;
  destinoFamilia = null;
  if(destino) irFamilia(destino.vista, destino.datos);
  else pintarVistaFamilia();
}
// Sin los datos del inicio (en el ingreso o en un aviso de error) no hay nada para pintar.
window.addEventListener('popstate', () => {
  if(!sesionFamilia || !datosFamilia) return;
  const n = history.state?.n || 0;
  if(pasoEnviando !== null){ if(n !== pasoEnviando) history.go(pasoEnviando - n); return; } // familia/js/pedir.js
  llegarFamilia();
});
function pintarVistaFamilia(){
  const e = history.state || {};
  if(e.vista === 'pedir' && pedidoFamilia) pintarPasoPedir();
  else if(e.vista === 'pedido' && datosFamilia.pedidos.some(p => p.id === e.id)) pantallaPedidoFamilia(e.id);
  else if(e.vista === 'mensajes' && hayMensajesFamilia) pantallaMensajesFamilia();
  else if(e.vista === 'avisos') pantallaAvisosFamilia();
  else if(e.vista === 'mifamilia') pantallaMiFamilia();
  else if(e.vista === 'ficha') pantallaFicha();
  else pantallaInicioFamilia();
}
