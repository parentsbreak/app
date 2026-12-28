// App de niñeras (fase 1, 26/10/2026): cliente de Supabase con su propia sesión, navegación por
// hash, pantalla de carga, errores y el modal. Lo usan cuenta.js, inicio.js y arranque.js.
// Los textos de esta app van en "tú" (docs/fase1/textos.md), no en voseo como el panel.

// Cliente propio con OTRA clave de sesión ('sb-ninera-auth'). Las dos puertas comparten origen y
// localStorage: sin esto, la socia que tiene cuenta de admin y de niñera abriría una con la sesión
// de la otra (decisiones.md 5.1). Solo la clave publicable: lo que ve cada niñera lo decide la
// base. Si supabase-js no cargó, sbn queda en null y bootNinera lo avisa (como el panel).
// Con el almacenamiento bloqueado ("Bloquear todas las cookies") el navegador tira error con solo nombrar localStorage: la
// app quedaba en "Cargando…" para siempre (28/12/2026). Sin él no hay sesión posible: bootNinera lo explica.
const almacenNinera = (() => {
  try{
    localStorage.setItem('pb-ninera-prueba', '1');
    localStorage.removeItem('pb-ninera-prueba');
    return window.localStorage;
  }catch(e){ return null; }
})();
const sbn = window.supabase && almacenNinera ? supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storage: almacenNinera, storageKey: 'sb-ninera-auth' },
  global: typeof fetchConRegistro === 'function' ? { fetch: fetchConRegistro } : {},
}) : null;
// Sin el id: '#pedido/<id>' queda '#pedido'.
if(typeof iniciarRegistroErrores === 'function') iniciarRegistroErrores(sbn, 'ninera', () => location.hash.split('/')[0] || '#inicio');
let sesionNinera = null;
// El id de su ficha, de ninera_actual() al entrar (arranque.js): el chat filtra su canal de Realtime
// con eso (30/10/2026), sin otra consulta.
let nineraIdSesion = null;

// La carpeta de la app (…/ninera/), resuelta desde donde se abrió: en GitHub Pages vive dentro del
// subpath del repo. Es el link para abrir en Safari y el alcance de su service worker.
const NINERA_URL_BASE = new URL('./', location.href).href;

// localStorage puede no estar (modo privado, datos borrados): nada de lo que se guarda acá es
// imprescindible, así que si falla se sigue sin eso.
function leerLocalNinera(clave){ try{ return localStorage.getItem(clave); }catch(e){ return null; } }
function guardarLocalNinera(clave, valor){ try{ localStorage.setItem(clave, valor); }catch(e){} }
function borrarLocalNinera(clave){ try{ localStorage.removeItem(clave); }catch(e){} }

/* ---- Lo escrito y sin enviar (27/12/2026) ----
   El cierre, la ficha de la familia y carsitting son largos y se llenan de a ratos: salir de la pantalla (o que el
   celular cierre la app) perdía todo. Queda en este celular, por cuenta, solo lo que cambió respecto de cómo abrió la
   pantalla: lo que no tocó sale siempre de la base. Se borra al enviar, al cerrar sesión y a los 3 días. Las fotos no
   se guardan: hay que volver a elegirlas. */
const PREFIJO_BORRADOR_NINERA = 'ninera-borrador:';
const BORRADOR_NINERA_MS = 3 * 864e5;
const claveBorradorNinera = que => `${PREFIJO_BORRADOR_NINERA}${nineraIdSesion}:${que}`;
function leerCamposNinera(raiz){
  const v = {};
  raiz.querySelectorAll('input, textarea').forEach(el => {
    if(el.type === 'file' || el.dataset.dato) return; // data-dato: arma otra casilla (los chicos de la ficha), que es la que cuenta
    if(el.type === 'radio'){ if(el.checked) v[`radio:${el.name}`] = el.value; }
    else if(el.id) v[el.id] = el.type === 'checkbox' ? el.checked : el.value;
  });
  return v;
}
function borradorVigenteNinera(clave){
  let b = null;
  try{ b = JSON.parse(leerLocalNinera(clave)); }catch(e){}
  return b && b.campos && Date.now() - b.guardado < BORRADOR_NINERA_MS ? b.campos : null;
}
function borrarBorradorNinera(que){ borrarLocalNinera(claveBorradorNinera(que)); }
// que y salvo: los de esta cuenta que empiezan así ("ficha:"), menos los de esos sittings.
function borrarBorradoresNinera({ soloVencidos = false, que = null, salvo = [] } = {}){
  const empieza = que ? claveBorradorNinera(que) : PREFIJO_BORRADOR_NINERA;
  try{
    Object.keys(localStorage).filter(k => k.startsWith(empieza) && !(soloVencidos && borradorVigenteNinera(k)) && !salvo.includes(k.slice(empieza.length)))
      .forEach(borrarLocalNinera);
  }catch(e){}
}
// Al abrir la app, con o sin sesión: los de un sitting que ya pasó no se vuelven a abrir y traen datos de la familia.
borrarBorradoresNinera({ soloVencidos: true });
function guardarCamposNinera(que, campos){ guardarLocalNinera(claveBorradorNinera(que), JSON.stringify({ guardado: Date.now(), campos })); }
const AVISO_BORRADOR_NINERA = '<p class="aviso-info" id="aviso-borrador" role="status">Quedó lo que habías escrito. Todavía no se envió.</p>';
// Después de pintar el formulario: pone lo que había quedado y desde ahí guarda con cada cambio.
function cuidarLoEscritoNinera(que, alPoner){
  const raiz = document.querySelector('main.pantalla');
  if(!raiz) return;
  const alAbrir = leerCamposNinera(raiz);
  const guardado = borradorVigenteNinera(claveBorradorNinera(que));
  if(guardado){
    raiz.querySelectorAll('input, textarea').forEach(el => {
      const clave = el.type === 'radio' ? `radio:${el.name}` : el.id;
      if(el.type === 'file' || !Object.hasOwn(guardado, clave)) return;
      if(el.type === 'radio') el.checked = el.value === guardado[clave];
      else if(el.type === 'checkbox') el.checked = guardado[clave] === true;
      else el.value = guardado[clave];
    });
    if(alPoner) alPoner();
    // Si ya es lo mismo que hay en la base (se guardó y la respuesta no llegó), no queda nada sin enviar.
    const ahora = leerCamposNinera(raiz);
    if(Object.keys(ahora).every(k => ahora[k] === alAbrir[k])) borrarBorradorNinera(que);
    else raiz.querySelector('.arriba')?.insertAdjacentHTML('afterend', AVISO_BORRADOR_NINERA);
  }
  const guardar = () => {
    const ahora = leerCamposNinera(raiz);
    const campos = Object.fromEntries(Object.entries(ahora).filter(([k, v]) => v !== alAbrir[k]));
    if(Object.keys(campos).length) guardarCamposNinera(que, campos);
    else borrarBorradorNinera(que);
  };
  // Solo 'input': 'change' también sale al perder el foco, y después de enviar volvía a guardar lo enviado.
  raiz.addEventListener('input', guardar);
}

// Lee la sesión que supabase-js guarda bajo 'sb-ninera-auth', con el mismo criterio que
// leerSesionGuardada() del panel (auth.js). Solo sirve para decidir qué pintar primero: sin
// sesión guardada, el login sale al instante, sin esperar a supabase-js.
function leerSesionNineraGuardada(){
  try{
    const raw = localStorage.getItem('sb-ninera-auth');
    if(!raw) return null;
    const s = JSON.parse(raw);
    return (s && s.user && s.refresh_token) ? s : null;
  }catch(e){ return null; }
}

// Lo que la pantalla abierta deja para hacer cuando se va de ella (30/10/2026): el chat quita su canal
// de Realtime. Pasa por acá porque toda pantalla se pinta con pintar(), también el login si la
// sesión se cierra o el error que no deja seguir.
let alSalirDePantallaNinera = null;
function pintar(html){
  if(alSalirDePantallaNinera){
    const salir = alSalirDePantallaNinera;
    alSalirDePantallaNinera = null;
    try{ salir(); }catch(e){ console.error('[pantalla] al salir', e); }
  }
  // Si el cuadro del chat tenía el foco, al irse de la pantalla no siempre llega el focusout (chat.js).
  document.body.classList.remove('escribiendo');
  const app = document.getElementById('app');
  if(app) app.innerHTML = html;
  // En Android la barra de la hora toma este color: el del bloque de arriba o el del fondo.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', document.querySelector('.pantalla-inicio') ? '#565DA6' : '#FFFFFF');
  // Toda pantalla empieza desde arriba (26/12/2026): la Guía abría por la mitad si se venía de más abajo en otra pestaña.
  window.scrollTo(0, 0);
}

// La misma pantalla de carga de index.html (el símbolo latiendo). Si ya está, solo cambia el texto.
function mostrarCargaNinera(msg = 'Cargando…'){
  if(!document.getElementById('pantalla-carga')){
    pintar(`<div class="pantallacarga" id="pantalla-carga" role="status" aria-live="polite">
      <img src="../logo-simbolo.png" alt="Parents’ Break" class="pantallacarga-simbolo simbolo-latido">
      <div class="pantallacarga-msg" id="pantallacarga-msg"></div>
    </div>`);
  }
  const el = document.getElementById('pantallacarga-msg');
  if(el) el.textContent = msg;
}

// Error que no deja seguir: el título y el detalle, y "Reintentar" vuelve a cargar todo. Con su
// propia ruta (#error), como cada pantalla.
function mostrarErrorNinera(titulo, detalle){
  marcarRuta('#error');
  pintar(`<div class="pantallacarga" id="pantalla-error" role="alert">
    <img src="../logo.png" alt="Parents’ Break" class="pantallacarga-logo">
    <div class="pantallacarga-msg"><b>${escaparHtml(titulo)}</b> ${escaparHtml(detalle)}</div>
    <button class="btn primary" onclick="location.reload()">Reintentar</button>
  </div>`);
}

/* ---- Lo que se repite arriba de cada pantalla (28/12/2026) ----
   htmlArribaNinera: el título y, si se llegó desde otra, la flecha para volver. Queda fija: en las pantallas largas
   (temporada, carsitting, la ficha) "Volver" estaba recién al final. volver es código (los datos, con argJs).
   htmlPuertaNinera: el bloque de color de las pantallas que van solas (invitación, login, instalar, avisos, un mensaje). */
function htmlArribaNinera(titulo, volver = '', nombre = 'Volver'){
  return `<header class="arriba${volver ? '' : ' arriba-sola'}">
      ${volver ? `<button type="button" class="arriba-volver" aria-label="${escaparHtml(nombre)}" onclick="${volver}">${iconoNinera('<path d="M15 5l-7 7 7 7"/>')}</button>` : ''}
      <h1>${escaparHtml(titulo)}</h1>
    </header>`;
}
function htmlPuertaNinera(){
  return `<div class="puerta">
      <img src="../logo.png" alt="Parents’ Break" class="pantalla-logo">
      <svg class="puerta-dibujo" viewBox="0 0 260 74" aria-hidden="true" focusable="false">
        <circle cx="42" cy="20" r="11" fill="#F6C9A9"/><path d="M-4000 74V62C60 52 90 58 130 60s90-8 130-2h4000v16Z" fill="#F3CBCD"/>
        ${personaDia(112, 66, .82, '#565DA6')}${personaDia(142, 67, .52, '#DF8386')}${personaDia(165, 66, .4, '#D9964A')}
      </svg>
    </div>`;
}
// Una contraseña con "Ver": se escribe a ciegas en el celular y un error de tipeo la deja afuera.
function htmlClaveNinera(id, etiqueta, autocompletar, ayuda = ''){
  return `<div class="field">
      <label for="${id}">${escaparHtml(etiqueta)}</label>
      <div class="clave"><input type="password" id="${id}" autocomplete="${autocompletar}" autocapitalize="none" spellcheck="false">
        <button type="button" class="clave-ver" aria-pressed="false" aria-controls="${id}" onclick="alternarClaveNinera(this)">Ver<span class="solo-lector"> lo escrito</span></button></div>
      ${ayuda ? `<div class="helper">${escaparHtml(ayuda)}</div>` : ''}
    </div>`;
}
function alternarClaveNinera(boton){
  const input = document.getElementById(boton.getAttribute('aria-controls'));
  const ver = input.type === 'password';
  input.type = ver ? 'text' : 'password';
  boton.setAttribute('aria-pressed', String(ver));
  boton.firstChild.textContent = ver ? 'Ocultar' : 'Ver';
}
// Lo que falta en un formulario largo: el aviso queda abajo, al lado de "Enviar"; la pregunta se marca y se lleva a la
// vista. La marca se va cuando la toca.
function marcarFaltaNinera(campo, texto){
  document.querySelectorAll('[data-falta]').forEach(x => x.removeAttribute('data-falta'));
  const caja = campo && campo.closest('.field, .cuenta-perfil, .grupo');
  if(!caja) return;
  caja.dataset.falta = texto;
  const quitar = () => { caja.removeAttribute('data-falta'); caja.removeEventListener('input', quitar); caja.removeEventListener('click', quitar); };
  caja.addEventListener('input', quitar);
  caja.addEventListener('click', quitar);
  caja.scrollIntoView({ block: 'center' });
}

// Pantalla con un solo mensaje (link vencido, cuenta no activa) y los botones que correspondan.
function pintarMensajeNinera(texto, acciones = ''){
  pintar(`<main class="pantalla pantalla-puerta pantalla-mensaje">
    ${htmlPuertaNinera()}
    <p class="mensaje" role="alert">${escaparHtml(texto)}</p>
    ${acciones}
  </main>`);
}

/* ---- Navegación por hash: #inicio, #login, #invitacion, #instalar, #avisos, #perfil, #perfil/<parte>, #chat, #mis-avisos, #temporada, #guia, #carsitting, #pedido/<id>, #sitting/<id>/cierre, #sitting/<id>/ficha, #sitting/<id>/guia, #cambio/<id>, #no-puedo, #inactiva, #error ----
   La URL dice en qué pantalla está. Se cambia con replaceState, sin sumar pasos al historial:
   "Atrás" en el celular no tiene que volver a una pantalla vieja (el login después de entrar). */
function marcarRuta(hash){
  turnoPantallaNinera++;
  if(location.hash !== hash) history.replaceState(history.state, '', location.pathname + location.search + hash);
  actualizarBarraNinera();
}
function rutaActual(){ return location.hash; }
// Con la barra a la vista se puede tocar otra pestaña mientras una todavía carga (26/12/2026): la que terminaba después
// le pisaba la pantalla a la última que tocó. Una pantalla que lee antes de pintar pide su turno al empezar y, después
// de cada lectura, sigue solo si nadie abrió otra: `const vigente = tomarTurnoNinera(); ... if(!vigente()) return;`.
let turnoPantallaNinera = 0;
function tomarTurnoNinera(){
  const turno = ++turnoPantallaNinera;
  return () => turno === turnoPantallaNinera;
}
// Al terminar de guardar un formulario que pidió su turno (26/12/2026): con internet lenta se puede tocar "Volver" y
// ponerse a escribir en el chat; la pantalla que venía después de guardar se la sacaba y borraba lo escrito. Si ya está
// en otra pantalla, solo se avisa; si esa pantalla es la que muestra lo guardado, se vuelve a cargar.
function terminarGuardadoNinera(vigente, texto, rutaQueLoMuestra, seguir){
  if(vigente()) return seguir();
  toast(texto);
  if(rutaActual() === rutaQueLoMuestra) return irA(rutaQueLoMuestra);
}
// El error va en el formulario; si ya salió de ahí, también en un aviso (si no, creería que se guardó).
function avisarFallaGuardadoNinera(vigente, aviso, texto){
  if(aviso) aviso.textContent = texto;
  if(!vigente()) toast(texto, 'bad');
}
function irA(hash){
  // #avisos es la pantalla para activar los avisos del celular; #mis-avisos, la lista (etapa 3).
  const pantallas = { '#inicio': renderInicio, '#login': pantallaLogin, '#instalar': pantallaInstalar, '#avisos': pantallaAvisos, '#perfil': pantallaPerfilNinera,
    '#chat': pantallaChatNinera, '#mis-avisos': pantallaAvisosNinera, '#temporada': pantallaTemporadaNinera, '#guia': pantallaGuiaNinera, '#carsitting': pantallaCarsitting };
  // #pedido/<id>: el link de un push de pedido nuevo (pedido.js).
  if(typeof hash === 'string' && hash.startsWith('#pedido/')) return abrirPedidoNinera(hash.slice('#pedido/'.length));
  // #sitting/<id>/cierre: el cierre del sitting (dia.js, etapa 7), el link de los avisos de fin.
  if(typeof hash === 'string' && hash.startsWith('#sitting/')) return abrirRutaSittingNinera(hash);
  // #perfil/<parte>: una parte del Perfil (perfil.js, rediseño 23/11/2026).
  if(typeof hash === 'string' && hash.startsWith('#perfil/')) return pantallaEditarPerfilNinera(hash.slice('#perfil/'.length));
  // #cambio/<id>: el link del aviso de un cambio de horario (ficha.js, etapa 8).
  if(typeof hash === 'string' && hash.startsWith('#cambio/')) return abrirCambioNinera(hash.slice('#cambio/'.length));
  return pantallas[hash] ? pantallas[hash]() : undefined;
}

// Un error de auth que no es "datos mal" (sin conexión, servidor caído): supabase-js lo devuelve
// sin status o con 5xx (AuthRetryableFetchError).
function esErrorDeRedAuth(error){
  return !error || !error.status || error.status >= 500 || error.name === 'AuthRetryableFetchError';
}

/* ---- Modal mínimo (copiar a mano, el detalle de un sitting) ----
   copiarAlPortapapeles (js/comun.js) lo usa cuando el navegador no deja copiar. Mismo aspecto que
   el del panel (confirmoverlay / confirmbox), sin borradores: acá no hay formularios largos. */
// hoja: sube desde abajo en el celular ("Algo pasó", dia.js); en la tablet y la compu, el cuadro de siempre.
function abrirModalNinera(html, { hoja = false } = {}){
  cerrarModalNinera();
  const overlay = document.createElement('div');
  overlay.className = `confirmoverlay${hoja ? ' hoja' : ''}`;
  overlay.id = 'modal-ninera';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `<div class="confirmbox"><button type="button" class="modal-close" onclick="cerrarModalNinera()" aria-label="Cerrar">×</button>${html}</div>`;
  overlay.addEventListener('click', e => { if(e.target === overlay) cerrarModalNinera(); });
  document.body.appendChild(overlay);
  if(hoja) avisarCambioBajoElDedo();
  requestAnimationFrame(() => overlay.classList.add('show'));
}
function cerrarModalNinera(){
  const overlay = document.getElementById('modal-ninera');
  if(overlay) overlay.remove();
}

/* ---- Doble toque (27/12/2026) ----
   conGuardado frena el segundo toque mientras guarda; después, en el mismo lugar puede haber quedado OTRO botón ("Ya
   entré" donde estaba "Estoy saliendo", una opción de "Algo pasó" que subió bajo el dedo) y se marcaba algo que no se
   puede deshacer. Quien cambia lo que hay bajo el dedo lo avisa, y por un momento se ignora un toque en el mismo punto
   que el anterior si cae en otro botón. El mismo botón (reintentar) y cualquier otro punto responden siempre. */
const PAUSA_DOBLE_TOQUE_MS = 800;
const RADIO_DOBLE_TOQUE_PX = 40;
let ultimoToqueNinera = null;
let cambioBajoElDedo = 0; // el temporizador en curso; 0: no hay nada que frenar
function avisarCambioBajoElDedo(){
  clearTimeout(cambioBajoElDedo);
  cambioBajoElDedo = setTimeout(() => { cambioBajoElDedo = 0; }, PAUSA_DOBLE_TOQUE_MS);
}
document.addEventListener('click', e => {
  if(!e.detail) return; // teclado o lector de pantalla: no hay dedo
  const antes = ultimoToqueNinera;
  const boton = e.target.closest('button, a');
  if(cambioBajoElDedo && antes && boton !== antes.boton && Math.hypot(e.clientX - antes.x, e.clientY - antes.y) < RADIO_DOBLE_TOQUE_PX){
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  ultimoToqueNinera = { x: e.clientX, y: e.clientY, boton };
}, true);

/* ---- El botón que se desliza (27/12/2026, .desliza) ----
   Para lo que avisa y no se deshace: un toque sin querer no hace nada. Con teclado o lector de pantalla se activa como
   cualquier botón (el click llega sin dedo). Un toque lo mueve un poco para mostrar cómo es; al segundo toque pregunta, así
   nadie queda sin poder avisar. */
let arrastreNinera = null;
let gestoDesliza = null; // el último, para saber en el click si fue un toque o un deslizamiento
let toquesDesliza = { accion: '', veces: 0 };
document.addEventListener('pointerdown', e => {
  const boton = e.target.closest?.('.desliza');
  if(!boton || boton.disabled || (e.pointerType === 'mouse' && e.button)) return;
  arrastreNinera = gestoDesliza = { boton, id: e.pointerId, x0: e.clientX, x: 0, movido: false };
  boton.classList.add('arrastrando');
  try{ boton.setPointerCapture(e.pointerId); }catch(_){ /* el dedo ya se levantó */ }
});
function correrPerilla(boton, x){
  const perilla = boton.querySelector('.desliza-perilla'), texto = boton.querySelector('.desliza-texto');
  if(perilla) perilla.style.transform = x ? `translateX(${x}px)` : '';
  if(texto) texto.style.opacity = x ? Math.max(0, 1 - x / (boton.clientWidth - 56) * 1.4) : '';
}
document.addEventListener('pointermove', e => {
  const a = arrastreNinera;
  if(!a || e.pointerId !== a.id) return;
  a.x = Math.max(0, Math.min(a.boton.clientWidth - 56, e.clientX - a.x0));
  if(Math.abs(e.clientX - a.x0) > 6) a.movido = true;
  correrPerilla(a.boton, a.x);
});
function soltarDesliza(e){
  const a = arrastreNinera;
  if(!a || e.pointerId !== a.id) return;
  arrastreNinera = null;
  a.boton.classList.remove('arrastrando');
  const llego = e.type === 'pointerup' && a.x > (a.boton.clientWidth - 56) * .72;
  correrPerilla(a.boton, 0);
  // Pudo volver a pintarse la tarjeta mientras deslizaba: el botón viejo no avisa nada.
  if(!a.boton.isConnected || a.boton.disabled) return;
  if(llego){ toquesDesliza.veces = 0; a.boton.click(); }
}
document.addEventListener('pointerup', soltarDesliza);
document.addEventListener('pointercancel', soltarDesliza);

// El toque se atiende en el click y no al levantar el dedo: ese mismo click caía en el fondo de la hoja y la cerraba.
document.addEventListener('click', e => {
  const boton = e.target.closest('.desliza');
  if(!boton || !e.detail) return; // sin detail: el final del deslizamiento, el teclado o la hoja de abajo
  e.preventDefault();
  e.stopPropagation();
  const gesto = gestoDesliza;
  gestoDesliza = null;
  if(gesto && gesto.movido) return;
  const accion = boton.getAttribute('onclick');
  toquesDesliza = { accion, veces: toquesDesliza.accion === accion ? toquesDesliza.veces + 1 : 1 };
  // Un click sin dedo antes lo manda un lector de pantalla: no puede deslizar, se le pregunta directo.
  if(gesto && toquesDesliza.veces < 2){ correrPerilla(boton, 46); setTimeout(() => correrPerilla(boton, 0), 240); return; }
  toquesDesliza.veces = 0;
  preguntarDesliza(accion, boton.getAttribute('aria-label'));
}, true);
function preguntarDesliza(accion, nombre){
  abrirModalNinera(`<h2 class="modal-titulo">¿Lo marcamos?</h2>
    <p class="helper">También puedes deslizar el botón hasta el final.</p>
    <div class="hoja-opciones"><button type="button" class="btn primary ancho" id="desliza-si">${escaparHtml(nombre)}</button></div>`, { hoja: true });
  document.getElementById('desliza-si').onclick = () => {
    cerrarModalNinera();
    // La tarjeta pudo pintarse de nuevo con la hoja abierta: se busca el botón de ahora, y si ya no está, se dice.
    const actual = [...document.querySelectorAll('.desliza')].find(b => b.getAttribute('onclick') === accion);
    if(actual) actual.click();
    else toast('No se marcó: cambió lo que toca ahora. Míralo en el inicio.', 'bad');
  };
}

/* ---- La barra de abajo (rediseño, 23/11/2026; maqueta docs/maquetas/app-ninera.html) ----
   Una sola, fuera de #app: pintar() no la toca, así no parpadea ni pierde el número de Mensajes al cambiar de pantalla.
   Se ve en las pantallas de cada pestaña (RUTAS_CON_BARRA) y solo después de las puertas del arranque (login,
   instalar, avisos, el perfil de la primera vez). Se esconde en todo lo demás: los formularios con su "Guardar"
   (cierre, ficha, temporada, carsitting, editar el perfil) y las rutas de una pantalla que va sola. La firma vive
   en #guia y se esconde a mano (ocultarBarraNinera). */
const RUTAS_CON_BARRA = { '#inicio': 'inicio', '#mis-avisos': 'inicio', '#chat': 'mensajes', '#guia': 'guia', '#perfil': 'perfil' };
// Íconos de línea propios (los de la maqueta), sin relleno: toman el color del texto.
const ICONOS_BARRA_NINERA = {
  inicio: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  mensajes: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>',
  guia: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
};
function iconoNinera(trazos, clase = 'icono'){
  return `<svg class="${clase}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${trazos}</svg>`;
}
function crearBarraNinera(){
  let nav = document.getElementById('barra-ninera');
  if(nav) return nav;
  const pestanas = [['inicio', 'Inicio', '#inicio'], ['mensajes', 'Mensajes', '#chat'], ['guia', 'Guía', '#guia'], ['perfil', 'Perfil', '#perfil']];
  nav = document.createElement('nav');
  nav.id = 'barra-ninera';
  nav.className = 'barra-ninera';
  nav.setAttribute('aria-label', 'Secciones');
  nav.hidden = true;
  // El número de Mensajes lo pone cargarContadoresNinera (chat.js).
  nav.innerHTML = pestanas.map(([clave, texto, hash]) => `<button type="button" class="tab" data-tab="${clave}" onclick="irA(${argJs(hash)})">
      ${iconoNinera(ICONOS_BARRA_NINERA[clave])}<span class="tab-texto">${texto}</span>${clave === 'mensajes' ? '<span class="tab-numero" hidden></span>' : ''}
    </button>`).join('');
  document.body.appendChild(nav);
  return nav;
}
// La muestra o la esconde según la ruta, marca la pestaña y saca las que la base todavía no tiene (sin la migración del
// chat no hay Mensajes; sin la de la guía, no hay Guía). Se llama en cada marcarRuta y cuando se sabe qué falta migrar.
function actualizarBarraNinera(){
  const tab = puertasPasadasNinera ? RUTAS_CON_BARRA[location.hash] : null;
  if(!tab && !document.getElementById('barra-ninera')) return;
  const nav = crearBarraNinera();
  nav.hidden = !tab;
  document.body.classList.toggle('con-barra', !!tab);
  nav.querySelectorAll('.tab').forEach(b => {
    if(b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  nav.querySelector('[data-tab="mensajes"]').hidden = chatNineraSinMigrar === true;
  nav.querySelector('[data-tab="guia"]').hidden = guiaNineraSinMigrar === true;
}
// Para una pantalla que vive en la ruta de una pestaña pero va sola (la firma, en #guia).
function ocultarBarraNinera(){
  const nav = document.getElementById('barra-ninera');
  if(nav) nav.hidden = true;
  document.body.classList.remove('con-barra');
}

/* ---- Elegir una foto (27/12/2026, rediseño PR 4) ----
   Botón propio con vista previa en lugar del "Seleccionar archivo / Ningún archivo seleccionado" del navegador. El input
   sigue estando (escondido): lo abre el botón o su label. alElegir: el nombre de la función que recibe el input. */
function htmlElegirFoto({ id, que, alElegir, redonda = false, cargada = false }){
  const texto = cargada ? 'Cambiar foto' : 'Elegir foto';
  return `<div class="elegir-foto" data-cargada="${cargada}">
      <input type="file" id="${id}" class="solo-lector" tabindex="-1" accept="image/*" onchange="mostrarFotoElegida(this);${alElegir}(this)">
      <img id="${id}-previa" class="foto-previa${redonda ? ' redonda' : ''}" alt="Vista previa: ${escaparHtml(que)}" hidden>
      <button type="button" class="btn ghost" aria-label="${texto}: ${escaparHtml(que)}" data-que="${escaparHtml(que)}" onclick="document.getElementById(${argJs(id)}).click()">${texto}</button>
      <button type="button" class="link-boton quitar-foto" aria-label="Quitar: ${escaparHtml(que)}" onclick="quitarFotoElegida(${argJs(id)})" hidden>Quitar</button>
    </div>`;
}
function mostrarFotoElegida(input){
  const caja = input.closest('.elegir-foto');
  const img = caja.querySelector('.foto-previa');
  const boton = caja.querySelector('.btn');
  const file = input.files && input.files[0];
  boton.textContent = file || caja.dataset.cargada === 'true' ? 'Cambiar foto' : 'Elegir foto';
  boton.setAttribute('aria-label', `${boton.textContent}: ${boton.dataset.que}`);
  caja.querySelector('.quitar-foto').hidden = !file;
  img.hidden = !file;
  if(!file){ img.removeAttribute('src'); return; }
  const url = URL.createObjectURL(file);
  // Ya dibujada, la dirección temporal no hace falta. Una que el navegador no puede mostrar queda sin vista previa: si no
  // sirve, lo dice el aviso al guardar.
  img.onload = () => URL.revokeObjectURL(url);
  img.onerror = () => { URL.revokeObjectURL(url); if(input.files[0] === file) img.hidden = true; };
  img.src = url;
}
// Una foto que no sirve (un formato que no se puede leer) no puede trabar el resto del formulario (28/12/2026).
function quitarFotoElegida(id){
  const input = document.getElementById(id);
  input.value = '';
  input.onchange();
  input.closest('.elegir-foto').querySelector('.btn').focus();
}
// Una foto muy pesada no es la conexión: reintentar no sirve.
const FOTO_MUY_PESADA = 'Esa foto es muy pesada. Prueba con otra.';
function textoFallaSubidaNinera(error, texto){
  const codigo = String((error && (error.statusCode || error.status)) || '');
  return codigo === '413' || /maximum allowed size|too large/i.test((error && error.message) || '') ? FOTO_MUY_PESADA : texto;
}
