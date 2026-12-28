// App de niñeras (fase 1, etapa 3, 30/10/2026): el chat con el equipo de Parents' Break (#chat) y la
// lista de avisos (#mis-avisos). La niñera escribe y marca leído solo por sus funciones de la base
// (ninera_enviar_mensaje, ninera_marcar_chat_leido, ninera_marcar_avisos_leidos) y lee solo su hilo
// y sus avisos (RLS). Los mensajes nuevos llegan por Realtime sin repintar lo que está escribiendo.
// Textos en "tú" (docs/fase1/textos.md 1 y 6). Nunca montos ni pagos.

const FALLA_ENVIAR_MENSAJE = 'No pudimos enviar tu mensaje. Revisa tu conexión a internet y vuelve a intentar.';
// La base no guarda más de 2.000 caracteres (mensaje_largo). El campo ya no deja escribir más; esto
// queda para lo que igual llegue (no es un problema de conexión).
const MENSAJE_MUY_LARGO = 'Tu mensaje es muy largo. Escríbelo en partes más cortas.';
const FALLA_CARGAR_CHAT = 'No pudimos cargar los mensajes. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_CARGAR_AVISOS = 'No pudimos cargar tus avisos. Revisa tu conexión a internet y vuelve a intentar.';

// Base sin la migración de la etapa 3 (chat_mensajes y avisos no existen): null mientras no se sabe,
// true sin la migración (el inicio no muestra Mensajes ni Avisos y #chat va al inicio), false con ella.
let chatNineraSinMigrar = null;

// La tabla no existe (404 PGRST205 de PostgREST): la base todavía no tiene la migración.
function esTablaSinMigrarNinera(error){
  return !!error && (error.code === 'PGRST205' || error.status === 404);
}

// "HH:MM" si es de hoy; si no, "dd/mm HH:MM". Siempre en Montevideo, aunque el celular tenga otra
// zona horaria (como fechaCortaNinera, perfil.js).
function momentoCortoNinera(ts, hoyISO = todayISO()){
  const d = ts ? new Date(ts) : null;
  if(!d || isNaN(d)) return '';
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const p = t => (partes.find(x => x.type === t)?.value || '');
  const hora = `${p('hour')}:${p('minute')}`;
  return `${p('year')}-${p('month')}-${p('day')}` === hoyISO ? hora : `${p('day')}/${p('month')} ${hora}`;
}

/* ---- Lo que falta leer: el número de Mensajes (barra de abajo) y el puntito de la campanita ----
   Rediseño (23/11/2026): antes eran los botones "Mensajes" y "Avisos" del final del inicio. Mientras no se sabe si la
   base tiene la migración (chatNineraSinMigrar === null) la pestaña y la campanita se muestran; si no la tiene, se van. */

// Cuántos sin leer: solo los ids de lo que falta leer (son pocos; más de 99 se muestra "99+"). Sin
// reintentos: es solo el número, y sin conexión la barra tiene que salir igual, enseguida.
// Devuelve el número, 'sin_migrar' o null si no se pudo (ahí no se muestra número ni puntito).
async function contarSinLeerNinera(consulta){
  try{
    const { data, error } = await consulta.limit(100).retry(false);
    if(error) return esTablaSinMigrarNinera(error) ? 'sin_migrar' : null;
    return Array.isArray(data) ? data.length : null;
  }catch(e){ return null; }
}

// Los avisos del chat no se cuentan en la campanita: cada mensaje del equipo también deja un aviso, y ya
// está en el número de Mensajes (se contaría dos veces).
async function cargarContadoresNinera(){
  if(chatNineraSinMigrar === true) return;
  let chat = sbn.from('chat_mensajes').select('id').eq('de', 'admin').is('leido_ninera_en', null);
  let avisos = sbn.from('avisos').select('id').is('leido_en', null).neq('tipo', 'chat');
  if(nineraIdSesion){ chat = chat.eq('ninera_id', nineraIdSesion); avisos = avisos.eq('para_ninera_id', nineraIdSesion); }
  const [sinLeerChat, sinLeerAvisos] = await Promise.all([contarSinLeerNinera(chat), contarSinLeerNinera(avisos)]);
  if(sinLeerChat === 'sin_migrar' || sinLeerAvisos === 'sin_migrar'){
    chatNineraSinMigrar = true;
    cerrarCanalContadoresNinera();
    document.getElementById('inicio-campanita')?.remove();
    actualizarBarraNinera();
    return;
  }
  if(sinLeerChat !== null || sinLeerAvisos !== null) chatNineraSinMigrar = false;
  pintarNumeroMensajesNinera(sinLeerChat);
  // Puede haber cambiado de pantalla mientras contaba: la campanita se busca recién ahora.
  const punto = document.querySelector('#inicio-campanita .campanita-punto');
  const campanita = document.getElementById('inicio-campanita');
  if(punto && campanita){
    punto.hidden = !(sinLeerAvisos > 0);
    campanita.setAttribute('aria-label', sinLeerAvisos > 0 ? 'Avisos, tienes avisos sin leer' : 'Avisos');
  }
}

// En vivo (Diego, 23/11/2026): un canal propio mientras haya sesión, aparte del del hilo ('chat-ninera', que vive solo
// con el chat abierto). Cualquier cambio en sus mensajes o sus avisos (llega uno, se marca leído desde otro celular)
// vuelve a contar; varios juntos, una sola vez. La RLS y el filtro hacen que solo le lleguen los suyos.
let canalContadoresNinera = null;
let canalContadoresDe = null;
let esperaContadoresNinera = null;
function recontarNineraEnUnRato(){
  clearTimeout(esperaContadoresNinera);
  esperaContadoresNinera = setTimeout(() => { if(puertasPasadasNinera) cargarContadoresNinera(); }, 300);
}
function abrirCanalContadoresNinera(){
  const id = nineraIdSesion;
  if(!id || chatNineraSinMigrar === true) return;
  if(canalContadoresNinera && canalContadoresDe === id) return;
  cerrarCanalContadoresNinera();
  canalContadoresDe = id;
  canalContadoresNinera = sbn.channel('contadores-ninera')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_mensajes', filter: `ninera_id=eq.${id}` }, recontarNineraEnUnRato)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'avisos', filter: `para_ninera_id=eq.${id}` }, recontarNineraEnUnRato)
    .subscribe();
}
// Al cerrar sesión (cuenta.js y el aviso de sesión cerrada en arranque.js) y si la base no tiene el chat.
function cerrarCanalContadoresNinera(){
  clearTimeout(esperaContadoresNinera);
  const canal = canalContadoresNinera;
  canalContadoresNinera = null;
  canalContadoresDe = null;
  if(canal) sbn.removeChannel(canal).catch(e => console.error('[contadores] al quitar el canal', e));
}
// Al volver a la app: en el iPhone la conexión de Realtime se corta con la pantalla apagada y lo que llegó mientras
// tanto no vino por el canal.
document.addEventListener('visibilitychange', () => {
  if(document.visibilityState === 'visible' && puertasPasadasNinera && sesionNinera) cargarContadoresNinera();
});

function pintarNumeroMensajesNinera(n){
  const tab = document.querySelector('#barra-ninera [data-tab="mensajes"]');
  if(!tab) return;
  const numero = tab.querySelector('.tab-numero');
  tab.querySelectorAll('.solo-lector').forEach(x => x.remove());
  if(n > 0){
    numero.textContent = n > 99 ? '99+' : String(n);
    numero.hidden = false;
    tab.insertAdjacentHTML('beforeend', '<span class="solo-lector"> sin leer</span>');
  }else{
    numero.textContent = '';
    numero.hidden = true;
  }
}

/* ---- Chat (#chat) ----
   El hilo se lee directo (la RLS deja solo el suyo) y los nuevos llegan por el canal 'chat-ninera'.
   Cada apertura tiene su número: lo que termina de cargar después de salir (o de volver a entrar)
   no toca la pantalla nueva. Un mensaje se agrega una sola vez (por id), en su lugar por la hora:
   el que ella manda puede llegar por la respuesta de la RPC y por Realtime, en cualquier orden. */
let aperturaChatNinera = 0;
let idsChatNinera = new Set();
let canalChatNinera = null;
let cierreCanalChatNinera = Promise.resolve();
// Llegó algo del equipo con la app en segundo plano: no lo vio, se marca leído al volver al frente.
let chatPorMarcarNinera = false;

// El campo crece con lo que escribe, hasta el tope del CSS.
function ajustarAltoChat(campo){
  campo.style.height = 'auto';
  campo.style.height = `${campo.scrollHeight + campo.offsetHeight - campo.clientHeight}px`;
}

// Lo que estaba escribiendo sigue ahí si va a otra pestaña o se cierra la app (28/12/2026).
function cuidarTextoChat(texto){
  if(texto.trim()) guardarCamposNinera('chat', { texto }); else borrarBorradorNinera('chat');
}

async function pantallaChatNinera(){
  if(chatNineraSinMigrar) return renderInicio();
  marcarRuta('#chat');
  pintar(`<main class="pantalla pantalla-chat">
    <div class="chat-cabecera">
      <h1>Equipo de Parents' Break</h1>
      <p class="helper">Contáctate con una operadora de Parents' Break.</p>
    </div>
    <div id="chat-hilo" class="chat-hilo" role="log" aria-live="polite"><p class="vacio chat-provisorio">Cargando…</p></div>
    <div class="chat-escribir">
      <p class="error-form" id="chat-error" role="alert"></p>
      <div class="chat-fila">
        <textarea id="chat-texto" rows="1" maxlength="2000" placeholder="Escribe tu mensaje" aria-label="Tu mensaje" oninput="ajustarAltoChat(this);cuidarTextoChat(this.value)"></textarea>
        <button class="btn primary chat-enviar" aria-label="Enviar" onclick="conGuardado(this, ()=>enviarMensajeNinera())">${iconoNinera('<path d="M12 19V5M5 12l7-7 7 7"/>')}</button>
      </div>
    </div>
  </main>`);
  const campo = document.getElementById('chat-texto');
  campo.value = borradorVigenteNinera(claveBorradorNinera('chat'))?.texto || '';
  if(campo.value) ajustarAltoChat(campo);
  // Después de pintar: pintar() ya cerró lo de la apertura anterior.
  const apertura = ++aperturaChatNinera;
  idsChatNinera = new Set();
  alSalirDePantallaNinera = () => { cerrarCanalChatNinera(); soltarPantallaChat(); };
  fijarPantallaChat();
  // El canal antes que la lectura: lo que llegue mientras carga no se pierde (el id evita repetirlo).
  abrirCanalChatNinera(apertura);
  await cargarHiloChatNinera(apertura);
}

// El chat queda quieto, como WhatsApp (Paulina, 28/12/2026): solo se desliza la lista. Con el teclado abierto el iPhone no
// achica la página, la corre, y se llevaba el título: la pantalla sigue a lo que de verdad se ve (visualViewport).
function medirPantallaChat(){
  const v = window.visualViewport;
  if(!v || v.scale > 1.01) return; // con zoom, lo que se ve es un pedazo
  const hilo = document.getElementById('chat-hilo');
  const abajo = hilo && hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 80;
  document.body.style.setProperty('--chat-alto', `${Math.round(v.height)}px`);
  document.body.style.setProperty('--chat-arriba', `${Math.round(v.offsetTop)}px`);
  if(abajo) hilo.scrollTop = hilo.scrollHeight;
}
function fijarPantallaChat(){
  document.body.classList.add('en-chat');
  medirPantallaChat();
  window.visualViewport?.addEventListener('resize', medirPantallaChat);
  window.visualViewport?.addEventListener('scroll', medirPantallaChat);
}
function soltarPantallaChat(){
  document.body.classList.remove('en-chat');
  window.visualViewport?.removeEventListener('resize', medirPantallaChat);
  window.visualViewport?.removeEventListener('scroll', medirPantallaChat);
}

// La niñera de esta apertura sigue en el chat: el hilo a pintar, o null.
function hiloChatVigente(apertura){
  return apertura === aperturaChatNinera ? document.getElementById('chat-hilo') : null;
}

// Los últimos 200 mensajes. silencioso: al volver a la app (Realtime pudo perder algo mientras el
// celular dormía) suma lo que falte sin mostrar "Cargando…" ni errores.
async function cargarHiloChatNinera(apertura, { silencioso = false } = {}){
  let filas;
  try{
    let consulta = sbn.from('chat_mensajes').select('id, de, autor, texto, creado_en').order('creado_en', { ascending: false }).limit(200);
    if(nineraIdSesion) consulta = consulta.eq('ninera_id', nineraIdSesion);
    const { data, error } = await consulta;
    if(error) throw error;
    filas = (data || []).slice().reverse();
  }catch(e){
    if(esTablaSinMigrarNinera(e)){
      chatNineraSinMigrar = true;
      if(hiloChatVigente(apertura)) await renderInicio();
      return;
    }
    console.error('[chat] al cargar el hilo', e);
    const hilo = hiloChatVigente(apertura);
    if(hilo && !silencioso){
      hilo.querySelectorAll('.chat-provisorio').forEach(x => x.remove());
      hilo.insertAdjacentHTML('afterbegin', `<div class="chat-falla"><p class="vacio">${escaparHtml(FALLA_CARGAR_CHAT)}</p>
        <button type="button" class="btn ghost ancho reintentar" onclick="reintentarHiloChatNinera()">Reintentar</button></div>`);
    }
    return;
  }
  chatNineraSinMigrar = false;
  const hilo = hiloChatVigente(apertura);
  if(!hilo) return;
  hilo.querySelectorAll('.chat-falla').forEach(x => x.remove());
  const nuevos = agregarMensajesChatNinera(filas, { bajar: !silencioso });
  if(!hilo.querySelector('.chat-msg')){
    hilo.querySelectorAll('.chat-provisorio').forEach(x => x.remove());
    hilo.insertAdjacentHTML('afterbegin', '<p class="vacio chat-provisorio">Todavía no hay mensajes.</p>');
  }
  // Recién cuando los vio: si no cargó, siguen sin leer.
  if(!silencioso || nuevos || chatPorMarcarNinera){
    chatPorMarcarNinera = false;
    marcarChatLeidoNinera();
  }
}

function reintentarHiloChatNinera(){
  const hilo = hiloChatVigente(aperturaChatNinera);
  if(!hilo) return;
  hilo.querySelectorAll('.chat-falla').forEach(x => x.remove());
  if(!hilo.querySelector('.chat-msg')) hilo.insertAdjacentHTML('afterbegin', '<p class="vacio chat-provisorio">Cargando…</p>');
  return cargarHiloChatNinera(aperturaChatNinera);
}

// Un mensaje: los suyos a la derecha; los del equipo a la izquierda con quién escribió. El texto
// tal cual, escapado; los renglones los respeta el CSS (white-space: pre-wrap), sin <br> armados.
function htmlMensajeChatNinera(m){
  const mio = m.de === 'ninera';
  return `<div class="chat-msg ${mio ? 'mio' : 'equipo'}" data-t="${Date.parse(m.creado_en) || 0}">${
    mio ? '' : `<span class="chat-autor">${escaparHtml(m.autor || "Parents' Break")}</span>`
  }<span class="chat-texto">${escaparHtml(m.texto)}</span><span class="chat-hora">${escaparHtml(momentoCortoNinera(m.creado_en))}</span></div>`;
}

// Suma al hilo los que todavía no están, cada uno en su lugar por la hora, sin tocar el campo de
// texto. Baja al último si se pide (al abrir, al mandar) o si ya estaba abajo; si subió a leer algo
// viejo, no la mueve. Devuelve cuántos sumó.
function agregarMensajesChatNinera(filas, { bajar = false } = {}){
  const hilo = document.getElementById('chat-hilo');
  if(!hilo) return 0;
  const estabaAbajo = hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 80;
  let nuevos = 0;
  for(const m of filas){
    if(!m || !m.id || idsChatNinera.has(m.id)) continue;
    idsChatNinera.add(m.id);
    const molde = document.createElement('div');
    molde.innerHTML = htmlMensajeChatNinera(m);
    const el = molde.firstElementChild;
    const t = Number(el.dataset.t);
    const siguiente = Array.from(hilo.querySelectorAll('.chat-msg')).find(x => Number(x.dataset.t) > t);
    hilo.insertBefore(el, siguiente || null);
    nuevos++;
  }
  if(nuevos){
    hilo.querySelectorAll('.chat-provisorio').forEach(x => x.remove());
    if(bajar || estabaAbajo) hilo.scrollTop = hilo.scrollHeight;
  }
  return nuevos;
}

// Sin el id de su ficha (no debería pasar después de entrar) no hay filtro: sin Realtime, el hilo se
// pone al día al volver a la app.
async function abrirCanalChatNinera(apertura){
  const id = nineraIdSesion;
  if(!id) return;
  // Si recién salió, se espera a que el canal anterior termine de cerrarse: con el mismo nombre,
  // supabase-js devolvería el que se está yendo.
  await cierreCanalChatNinera;
  if(apertura !== aperturaChatNinera) return;
  canalChatNinera = sbn.channel('chat-ninera')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_mensajes', filter: `ninera_id=eq.${id}` }, payload => {
      if(apertura !== aperturaChatNinera) return;
      const m = payload && payload.new;
      // Uno del equipo con el hilo abierto y la app a la vista: ya lo vio. En segundo plano no (con la
      // pantalla apagada el número de "Mensajes" tiene que seguir): se marca al volver.
      if(!agregarMensajesChatNinera([m]) || m.de !== 'admin') return;
      if(document.visibilityState === 'visible') marcarChatLeidoNinera();
      else chatPorMarcarNinera = true;
    })
    .subscribe();
}

// Al salir del chat (alSalirDePantallaNinera, base.js): se quita el canal y lo que siga cargando de
// esta apertura ya no pinta nada.
function cerrarCanalChatNinera(){
  aperturaChatNinera++;
  chatPorMarcarNinera = false;
  const canal = canalChatNinera;
  canalChatNinera = null;
  if(canal) cierreCanalChatNinera = sbn.removeChannel(canal).catch(e => console.error('[chat] al quitar el canal', e));
}

// Mientras escribe, la barra de abajo se esconde (rediseño, 23/11/2026): con el teclado abierto, en el iPhone quedaba
// encima del cuadro y le comía lugar a lo que escribe. Vuelve un rato después de salir del cuadro: si volvía en el
// acto, al tocar "Enviar" el cuadro perdía el foco, la barra aparecía, todo subía y el toque caía fuera del botón.
let vueltaBarraChat = null;
document.addEventListener('focusin', ev => {
  if(!ev.target || ev.target.id !== 'chat-texto') return;
  clearTimeout(vueltaBarraChat);
  document.body.classList.add('escribiendo');
});
document.addEventListener('focusout', ev => {
  if(!ev.target || ev.target.id !== 'chat-texto') return;
  volverBarraChat();
});
function volverBarraChat(){
  clearTimeout(vueltaBarraChat);
  vueltaBarraChat = setTimeout(() => {
    vueltaBarraChat = null;
    if(document.activeElement?.id !== 'chat-texto') document.body.classList.remove('escribiendo');
  }, 300);
}
// Con un dedo apoyado se espera de nuevo: al reintentar rápido "Enviar", la barra volvía en medio del toque y se perdía (28/12/2026).
document.addEventListener('pointerdown', () => { if(vueltaBarraChat) volverBarraChat(); }, true);

// Al volver a la app con el chat abierto: en el iPhone la conexión de Realtime se corta con la
// pantalla apagada, y lo que llegó mientras tanto no vino por el canal.
document.addEventListener('visibilitychange', () => {
  if(document.visibilityState === 'visible' && hiloChatVigente(aperturaChatNinera)) cargarHiloChatNinera(aperturaChatNinera, { silencioso: true });
});

// Un push con la app ya abierta (30/10/2026): en el iPhone, la app instalada puede reusar la ventana
// y solo cambiar el hash a #chat, sin volver a cargar. Se sigue solo si ya pasó todas las puertas
// del arranque (login, cuenta activa, instalar, avisos, perfil de la primera vez) y está en el
// inicio, el chat o los avisos; si no, el hash vuelve a decir la pantalla que está a la vista.
// marcarRuta() usa replaceState, que no dispara este evento.
window.addEventListener('hashchange', ev => {
  const pedida = location.hash;
  if(pedida !== '#chat' && pedida !== '#mis-avisos' && pedida !== '#temporada' && pedida !== '#guia' && pedida !== '#carsitting' && !pedida.startsWith('#pedido/') && !pedida.startsWith('#sitting/') && !pedida.startsWith('#cambio/')) return;
  const anterior = new URL(ev.oldURL).hash;
  // #perfil (rediseño, 23/11/2026): es una pestaña de la barra; sus pantallas de editar (#perfil/<parte>) no, para no
  // perder lo que está escribiendo.
  if(puertasPasadasNinera && nineraIdSesion && (['#inicio', '#chat', '#mis-avisos', '#temporada', '#guia', '#carsitting', '#no-puedo', '#perfil'].includes(anterior) || anterior.startsWith('#sitting/'))) irA(pedida);
  else marcarRuta(anterior);
});

// Si falla no se avisa: lo único que pasa es que el número de "Mensajes" sigue hasta la próxima vez.
async function marcarChatLeidoNinera(){
  try{
    const { error } = await sbn.rpc('ninera_marcar_chat_leido');
    if(error) throw error;
    cargarContadoresNinera();
  }catch(e){
    console.error('[chat] al marcar leído', e);
  }
}

// Manda lo escrito tal cual (la base saca los blancos de alrededor). Si falla, el aviso arriba del
// campo y el texto queda para reintentar; nunca un mensaje en el hilo que no se guardó.
async function enviarMensajeNinera(){
  const campo = document.getElementById('chat-texto');
  const aviso = document.getElementById('chat-error');
  if(!campo || !aviso) return;
  const texto = campo.value;
  aviso.textContent = '';
  if(!texto.trim()){ campo.focus(); return; }
  let fila;
  try{
    const { data, error } = await sbn.rpc('ninera_enviar_mensaje', { p_texto: texto });
    if(error) throw error;
    fila = Array.isArray(data) ? data[0] : data;
    if(!fila || !fila.id) throw new Error('la base no devolvió el mensaje');
  }catch(e){
    const motivo = (e && e.message) || '';
    // Solo blancos que el navegador no ve como tales: no hay nada que mandar.
    if(/mensaje_vacio/.test(motivo)) return;
    // La dieron de baja con el chat abierto (30/10/2026): reintentar no sirve, que lo sepa.
    if(/no_autorizada/.test(motivo)){ aviso.textContent = CUENTA_NO_ACTIVA; return; }
    console.error('[chat] al enviar', e);
    aviso.textContent = /mensaje_largo/.test(motivo) ? MENSAJE_MUY_LARGO : FALLA_ENVIAR_MENSAJE;
    return;
  }
  agregarMensajesChatNinera([fila], { bajar: true });
  // Lo que escribió mientras se mandaba queda: se saca solo lo que ya salió. Pudo ir a otra pestaña y volver: es otro cuadro.
  const actual = document.getElementById('chat-texto');
  const escrito = actual ? actual.value : borradorVigenteNinera(claveBorradorNinera('chat'))?.texto || '';
  if(!escrito.startsWith(texto)) return;
  const resto = escrito.slice(texto.length).replace(/^\s+/, '');
  cuidarTextoChat(resto);
  if(actual){ actual.value = resto; ajustarAltoChat(actual); }
}

/* ---- Avisos (#mis-avisos) ----
   Los últimos 50, el más nuevo arriba. Uno con link de la app (empieza con #) se toca para ir ahí;
   cualquier otro link no se sigue. Al abrir se marcan leídos (después de mostrarlos: los que no
   había leído se ven distintos esa vez). */
async function pantallaAvisosNinera(){
  if(chatNineraSinMigrar) return renderInicio();
  marcarRuta('#mis-avisos');
  pintar(`<main class="pantalla">
    ${htmlArribaNinera('Avisos', "irA('#inicio')")}
    <div id="avisos-lista" class="avisos-lista" aria-live="polite"><p class="vacio">Cargando…</p></div>
  </main>`);
  await cargarAvisosNinera();
}

async function cargarAvisosNinera(){
  const lista = document.getElementById('avisos-lista');
  if(!lista) return;
  lista.innerHTML = '<p class="vacio">Cargando…</p>';
  let filas;
  try{
    let consulta = sbn.from('avisos').select('id, titulo, cuerpo, url, creado_en, leido_en').order('creado_en', { ascending: false }).limit(50);
    if(nineraIdSesion) consulta = consulta.eq('para_ninera_id', nineraIdSesion);
    const { data, error } = await consulta;
    if(error) throw error;
    filas = data || [];
  }catch(e){
    if(esTablaSinMigrarNinera(e)){
      chatNineraSinMigrar = true;
      if(lista.isConnected) await renderInicio();
      return;
    }
    console.error('[avisos] al cargar', e);
    if(lista.isConnected) lista.innerHTML = `<p class="vacio">${escaparHtml(FALLA_CARGAR_AVISOS)}</p>
      <button type="button" class="btn ghost ancho reintentar" onclick="cargarAvisosNinera()">Reintentar</button>`;
    return;
  }
  chatNineraSinMigrar = false;
  // Puede haber cambiado de pantalla mientras cargaba.
  if(!lista.isConnected) return;
  lista.innerHTML = filas.length ? filas.map(htmlAvisoNinera).join('') : '<p class="vacio">No tienes avisos.</p>';
  if(filas.some(a => !a.leido_en)) marcarAvisosLeidosNinera();
}

function htmlAvisoNinera(a){
  const clase = `aviso-item${a.leido_en ? '' : ' sin-leer'}`;
  const contenido = `<span class="aviso-titulo">${escaparHtml(a.titulo)}</span>${
    a.cuerpo ? `<span class="aviso-cuerpo">${escaparHtml(a.cuerpo)}</span>` : ''
  }<span class="aviso-fecha">${escaparHtml(momentoCortoNinera(a.creado_en))}</span>`;
  // Solo una pantalla de la app: irA ignora lo que no conoce, y un link de afuera no se abre.
  if(typeof a.url === 'string' && a.url.startsWith('#')) return `<button type="button" class="${clase}" onclick="irA(${argJs(a.url)})">${contenido}</button>`;
  return `<div class="${clase}">${contenido}</div>`;
}

async function marcarAvisosLeidosNinera(){
  try{
    const { error } = await sbn.rpc('ninera_marcar_avisos_leidos');
    if(error) throw error;
    cargarContadoresNinera();
  }catch(e){
    console.error('[avisos] al marcar leídos', e);
  }
}
