/* ============================================================
   Helpers compartidos por las dos puertas (fase 1, 26/10/2026): el panel de admins
   (index.html) y la app de niñeras (ninera/index.html). Se sacaron de core.js sin cambiarlos.
   Lo cargan las dos primero, antes que cualquier otro archivo de la app.
   - Una función de acá no se redefine en ningún otro archivo (tests/estatico.spec.js).
   - Nada de plata: la app de niñeras no calcula montos. Los redondeos, precios y variantes
     siguen en core.js.
   - Lo que llaman en tiempo de ejecución y no está acá (abrirModal en copiarAlPortapapeles)
     lo pone cada puerta.
   - ZONA_NEGOCIO y guardandoActivo vinieron con fechaNegocioISO y conGuardado; el panel también
     los lee (app-shell.js, postulantes.js, protegerModal en core.js).
   ============================================================ */

// Proyecto de Supabase. La clave publicable puede estar en el código: lo que se ve lo decide
// RLS. El cliente (sb) lo crea cada puerta con su propia sesión.
const SUPABASE_URL = 'https://wvewzamdohrpfhpccvcz.supabase.co';
const SUPABASE_KEY = 'sb_publishable_NX4E4FfAkwFQSFo4Rgl0Jg_IcebuaaI';

/* ============================================================
   Registro de errores (27/12/2026). Hasta acá, si a una usuaria le fallaba algo no quedaba en ningún
   lado: un fijo que la base rechazó tres veces se supo días después, mirando los registros de Supabase.
   Ahora cada error distinto se anota en la base (registrar_error, tabla errores_app) y le llega un aviso
   a la cuenta de desarrollo. Es una red de seguridad: si anotar falla, la app sigue como siempre.
   - Cada puerta crea su cliente con global.fetch = fetchConRegistro y llama a iniciarRegistroErrores().
   - Los datos personales los tacha la base (limpiar_error); lo que ella no puede reconocer (el nombre de un
     archivo, un dato citado en el mensaje) no sale de acá.
   - Las dos puertas la usan solo si existe: recién publicada, un celular puede tener este archivo viejo en caché.
   ============================================================ */
let _registro = null;               // { cliente, puerta, pantalla }
const _erroresAnotados = new Set(); // uno por error distinto y por carga: un loop no llena la base
const MAX_ERRORES_POR_CARGA = 20;
const RPC_REGISTRAR_ERROR = 'registrar_error';
// Lo que la pantalla ya explica con su texto: reglas de la base ("ya lo tomó otra") y la fila que otra acaba de cambiar.
const CODIGOS_ESPERADOS = ['P0001', 'PGRST116'];
function iniciarRegistroErrores(cliente, puerta, pantalla){
  if(!cliente) return;
  _registro = { cliente, puerta, pantalla };
  window.addEventListener('error', ev => {
    // De una extensión del navegador o de otro sitio ("Script error.", sin archivo): no dice nada.
    if(!String(ev.filename).startsWith(location.origin) || /ResizeObserver/.test(ev.message)) return;
    registrarError('pantalla', `${ev.filename.replace(location.origin, '').split('?')[0]}:${ev.lineno}`, null, ev.message);
  });
  window.addEventListener('unhandledrejection', ev => {
    const r = ev.reason, msg = String((r && r.message) || r || '');
    if(esErrorDeConexion(msg)) return;
    const linea = /\/(?:js|ninera)\/[\w./-]+(?:\?v=\w+)?:\d+/.exec((r && r.stack) || '');
    registrarError('pantalla', linea ? linea[0].replace(/\?v=\w+/, '') : 'promesa', (r && r.code) || null, msg);
  });
}
function esErrorDeConexion(msg){ return !navigator.onLine || /fetch|network|load failed|conexi|timeout|abort/i.test(msg); }
// El navegador y Postgres citan el valor que no entendieron: "Ana..." is not valid JSON, enum estado: "Ana...".
function sinDatosCitados(msg){
  return String(msg).replace(/".*"(?=\.{0,3} is not valid JSON)/s, '"..."').replace(/((?:enum|literal|type) ?[\w. ]*: )".*"/s, '$1"..."');
}
async function registrarError(tipo, donde, codigo, mensaje){
  if(!_registro || !mensaje) return;
  const clave = [tipo, donde, codigo, mensaje].join('|');
  if(_erroresAnotados.has(clave) || _erroresAnotados.size >= MAX_ERRORES_POR_CARGA) return;
  _erroresAnotados.add(clave);
  try{
    const { data } = await _registro.cliente.auth.getSession();
    if(!data?.session) return; // la base solo acepta a admins y niñeras
    await _registro.cliente.rpc(RPC_REGISTRAR_ERROR, {
      p_puerta: _registro.puerta, p_tipo: tipo, p_donde: donde, p_codigo: codigo == null ? null : String(codigo),
      p_mensaje: sinDatosCitados(mensaje).slice(0, 1000), p_pantalla: String(_registro.pantalla() || '').slice(0, 100), p_dispositivo: navigator.userAgent.slice(0, 300),
    });
  }catch(e){ /* red de seguridad: nunca molesta */ }
}
// De un archivo, solo la carpeta principal: el nombre original puede traer el de una persona.
function rutaSinArchivo(ruta){
  return ruta.replace(/^\/(rest|storage|functions)\/v1\//, '').replace(/^(object\/(?:(?:sign|public|authenticated|upload|info)\/)*[^/]+)\/.+$/, '$1');
}
// El fetch de supabase-js: responde lo mismo y, si la base o Storage rechazaron el pedido, lo anota.
// No cuentan: el ingreso (una contraseña mal escrita), la sesión vencida, los topes de uso (429) ni CODIGOS_ESPERADOS.
async function fetchConRegistro(url, opciones){
  const r = await fetch(url, opciones);
  try{
    const ruta = new URL(typeof url === 'string' ? url : url.url || String(url)).pathname;
    if(r.status >= 400 && ![401, 429].includes(r.status) && !ruta.startsWith('/auth/') && !ruta.endsWith('/' + RPC_REGISTRAR_ERROR)){
      const copia = r.clone();
      copia.json().catch(() => ({})).then(c => {
        if(c && CODIGOS_ESPERADOS.includes(c.code)) return;
        const metodo = (opciones && opciones.method) || 'GET';
        registrarError('base', `${metodo} ${rutaSinArchivo(ruta)}`, (c && c.code) || r.status, (c && (c.message || c.error)) || 'Respuesta ' + r.status);
      });
    }
  }catch(e){ /* anotar nunca cambia la respuesta */ }
  return r;
}

/* ============================================================
   Escape de datos (05/10/2026, paso 4). Nombres, notas y URLs llegan de la base, y las
   candidatas, desde un formulario público: un apóstrofo (D'Alessandro) rompía los
   onclick y un "<img onerror=...>" se ejecutaba. Todo dato que va a innerHTML o a un
   handler inline pasa por UNO de estos tres:
   - escaparHtml(t): texto o valor de atributo.
   - argJs(v): un dato como argumento de un handler inline -> el handler queda como  f(${argJs(x)})  dentro del atributo.
     Genera un literal JSON escapado para el atributo; el navegador lo desescapa antes
     de correr el JS, así que llega exactamente el mismo valor (string, número o null).
   - urlSegura(u): para href y src. Solo http(s), blob:, data:image, mailto:, tel: o
     rutas relativas; cualquier otra cosa (javascript:...) queda vacía.
   ============================================================ */
function escaparHtml(t){ return String(t ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function argJs(v){ return escaparHtml(JSON.stringify(v === undefined ? null : v)); }
function urlSegura(u){
  const t = String(u ?? '').trim();
  // El navegador ignora tabs y saltos dentro del esquema ("java\nscript:"): se miran sin ellos.
  const limpio = t.replace(/[\u0000-\u0020\u007f]/g, '');
  if(!limpio) return '';
  if(/^(https?:|blob:|mailto:|tel:|data:image\/)/i.test(limpio) || !/^[a-z][a-z0-9+.-]*:/i.test(limpio)) return escaparHtml(t);
  return '';
}

// Para buscar sin tildes ni mayúsculas (buscadores, nombres parecidos, zonas).
function normaliza(s){ return (s||'').toString().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(); }

/* ============================================================
   Cuentas de las niñeras (fase 1, 26/10/2026): entran con el celular y una contraseña. Por
   dentro la cuenta es un mail sintético armado con el celular normalizado, que nadie recibe
   (.invalid es un dominio reservado).
   Una sola regla en tres lugares: normalizar_celular() / mail_sintetico_ninera() en la base
   (migración 20261026_cuentas_ninieras), normalizarCelular() / MAIL_DOMINIO_NINERA en la Edge
   Function ninera-cuenta (cuenta.ts) y estas dos. Si cambia una, cambian las tres: si no, la
   app arma un mail y la cuenta tiene otro, y la niñera no puede entrar. Los mismos 11 casos se
   prueban en las tres (tests/ninera-cuenta.spec.js).
   ============================================================ */
const MAIL_DOMINIO_NINERA = 'ninieras.parentsbreak.invalid';
// Celular uruguayo como '598' + 8 dígitos que empiezan en 9, o null. Solo dígitos; se quita un
// 00 inicial; si empieza en 598, la parte local es el resto; de la parte local se quita un 0
// inicial. Así '+598 99 123 456', '099123456', '99 123 456' y '+598 099 123 456' dan lo mismo.
function normalizarCelular(s){
  const digitos = (typeof s === 'string' ? s : '').replace(/[^0-9]/g, '').replace(/^00/, '');
  const local = (digitos.startsWith('598') ? digitos.slice(3) : digitos).replace(/^0/, '');
  return /^9[0-9]{7}$/.test(local) ? '598' + local : null;
}
// Recibe el celular YA normalizado (el de normalizarCelular o el que devuelve ninera-cuenta) y no
// lo vuelve a normalizar: la cuenta se creó con ese texto tal cual.
function mailSinteticoNinera(celular){ return celular ? `${celular}@${MAIL_DOMINIO_NINERA}` : null; }

/* ---- Push (Web Push + VAPID), las dos puertas ----
   La clave pública con la que se suscribe cada dispositivo. El panel y la app de niñeras usan
   el mismo par de claves (la privada vive en app_secrets, solo la leen las Edge Functions).
   Vino de app-shell.js el 26/10/2026. */
const VAPID_PUBLIC_KEY = 'BPfb5Yy4XNWZVci1Cq7fnwxS-pVApiKii_QOTeRwUEzJMy1D9K1e8RMef4Lp8TBmXX1jhYTRHL9A5318e0ikHkc';
function urlBase64ToUint8Array(base64String){
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for(let i=0;i<rawData.length;++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

/* ============================================================
   Fechas en hora de Montevideo (05/10/2026). todayISO() usaba
   new Date().toISOString(), que es UTC: de 21:00 a 24:00 en Uruguay ya devolvía
   el día de mañana (un sitting cargado de noche quedaba con la fecha siguiente).
   Todo "hoy" sale de acá, fijado a America/Montevideo aunque el celular esté en
   otra zona; para sumar días a una fecha "AAAA-MM-DD" usar sumarDiasISO().
   ============================================================ */
const ZONA_NEGOCIO = 'America/Montevideo';
let _fmtFechaNegocio = null;
function fechaNegocioISO(d){
  d = d || new Date();
  try{
    if(!_fmtFechaNegocio) _fmtFechaNegocio = new Intl.DateTimeFormat('en-CA', {timeZone:ZONA_NEGOCIO, year:'numeric', month:'2-digit', day:'2-digit'});
    const p = {};
    _fmtFechaNegocio.formatToParts(d).forEach(x=>{ p[x.type] = x.value; });
    if(p.year && p.month && p.day) return `${p.year}-${p.month}-${p.day}`;
  }catch(e){}
  // Navegador sin soporte de zonas horarias: la fecha local del aparato.
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function todayISO(){ return fechaNegocioISO(new Date()); }
function currentMonthStr(){ return todayISO().slice(0,7); }
function diaSemanaDeISO(fechaISO){ return ['D','L','M','X','J','V','S'][new Date(fechaISO+'T12:00:00').getDay()]; }
function sumarDiasISO(fechaISO, n){
  const d = new Date(fechaISO+'T12:00:00'); // mediodía: sumar días nunca cruza de fecha por la zona horaria
  d.setDate(d.getDate()+n);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// Calcula la edad a partir de una fecha de nacimiento (YYYY-MM-DD), a una fecha de
// referencia dada (por default hoy). Reemplaza el viejo criterio de guardar "19 años" como
// texto fijo, que quedaba vieja apenas la persona cumplía años.
function calcularEdad(fechaNacISO, fechaRefISO){
  if(!fechaNacISO) return null;
  const nac = new Date(fechaNacISO+'T00:00:00');
  const ref = new Date((fechaRefISO || todayISO())+'T00:00:00');
  if(isNaN(nac)) return null;
  let edad = ref.getFullYear() - nac.getFullYear();
  const noLlegoAlCumple = (ref.getMonth() < nac.getMonth()) || (ref.getMonth()===nac.getMonth() && ref.getDate() < nac.getDate());
  if(noLlegoAlCumple) edad--;
  return edad;
}

// opciones.deshacer (23/10/2026): suma un botón "Deshacer" y el aviso queda 8 segundos, para
// volver atrás algo reversible (marcar cobrado / pagado) sin un diálogo previo.
function toast(msg, type='good', opciones={}){
  let stack = document.querySelector('.toaststack');
  if(!stack){ stack = document.createElement('div'); stack.className='toaststack'; stack.setAttribute('role','status'); document.body.appendChild(stack); }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  const irse = () => { if(!el.isConnected || el.classList.contains('leaving')) return; el.classList.add('leaving'); setTimeout(()=>el.remove(), 220); };
  if(opciones.deshacer){
    el.classList.add('con-accion');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-accion';
    btn.textContent = 'Deshacer';
    btn.addEventListener('click', async ()=>{
      if(btn.disabled) return;
      btn.disabled = true;
      irse();
      await opciones.deshacer();
    });
    el.appendChild(btn);
  }
  stack.appendChild(el);
  setTimeout(irse, opciones.deshacer ? 8000 : 3200);
}

/* Envoltorio para escrituras de Supabase (insert/update/delete/upsert): si falla, avisa con
   un mensaje consistente y devuelve false para poder cortar el flujo. Antes algunas escrituras
   sueltas no chequeaban error en absoluto (fallaban en silencio, la pantalla seguía como si
   hubiera funcionado) o usaban un alert() feo del navegador en vez del aviso normal de la app.
   Uso: if(!(await sbGuardar(sb.from('solicitudes').update({...}).eq('id', id), 'la solicitud'))) return; */
/* Doble toque en "Guardar" (05/10/2026, paso 5). El 19/09 quedaron cuatro sittings iguales
   guardados en medio segundo: cada toque disparaba otro insert. Todo botón que escribe en la
   base llama a su función a través de conGuardado(this, ()=>guardarX(...)): el botón queda
   deshabilitado y con la ruedita hasta que el guardado termina (bien o mal), y un segundo
   toque mientras tanto no hace nada. La función de adentro tiene que devolver la promesa
   (async/await) para que el botón se libere recién al final. */
// Cuántos guardados hay en curso: un modal que se cierra o se reemplaza mientras tanto es porque
// se guardó, y su borrador ya no hace falta (protegerModal).
let guardandoActivo = 0;
async function conGuardado(btn, accion){
  if(btn && btn.dataset.guardando) return;
  let htmlAntes = null;
  if(btn){
    btn.dataset.guardando = '1';
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    htmlAntes = btn.innerHTML;
    const fondoOscuro = btn.classList.contains('primary') || (btn.classList.contains('btn') && btn.classList.contains('danger'));
    // El ícono de algunos botones (tacho) se reemplaza; el texto queda, con la ruedita adelante.
    const texto = btn.textContent.trim();
    btn.innerHTML = `<span class="spinner${fondoOscuro?'':' dark'}"></span>${texto ? ' '+escaparHtml(texto) : ''}`;
  }
  guardandoActivo++;
  try {
    return await accion();
  } finally {
    guardandoActivo--;
    // Si el modal se cerró, el botón ya no está en pantalla y no hay nada que restaurar.
    if(btn && btn.isConnected){
      btn.innerHTML = htmlAntes;
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      delete btn.dataset.guardando;
    }
  }
}
/* ============================================================
   Errores en palabras simples (27/12/2026). A Paulina le apareció "violates foreign key constraint": nadie que usa
   la app tiene que ver nunca un mensaje de la base, del navegador ni en inglés. Todo lo que se muestra pasa por
   motivoError(); el detalle técnico queda en la consola y en el registro de errores (errores_app).
   Lo controla tests/estatico.spec.js.
   ============================================================ */
const MOTIVO_SIN_CONEXION = 'revisá tu conexión y probá de nuevo';
const MOTIVO_SIN_PERMISO = 'tu cuenta no tiene permiso para hacer esto';
const MOTIVO_SESION = 'se venció tu sesión, cerrá sesión y volvé a entrar';
const MOTIVO_BASE_VIEJA = 'hay que avisarle a Diego que falta actualizar la base';
const MOTIVO_DATO = 'hay un dato que no es válido, revisá lo que cargaste';
const MOTIVO_NO_ESTA = 'no se encontró, puede que alguien lo haya borrado o cambiado. Actualizá la página';
const MOTIVO_GENERAL = 'probá de nuevo y avisale a Diego si sigue pasando';
// Por código: los de Postgres, los de PostgREST (PGRST...), los de Auth y los que levantan nuestras funciones.
const MOTIVOS_ERROR = {
  23505: 'ya hay uno igual cargado', 23502: 'falta completar un dato',
  23514: MOTIVO_DATO, 22001: MOTIVO_DATO, 22003: MOTIVO_DATO, 22007: MOTIVO_DATO, 22008: MOTIVO_DATO, '22P02': MOTIVO_DATO,
  42501: MOTIVO_SIN_PERMISO, no_autorizada: MOTIVO_SIN_PERMISO,
  57014: 'está tardando demasiado, probá de nuevo en un momento',
  '42P01': MOTIVO_BASE_VIEJA, 42703: MOTIVO_BASE_VIEJA, 42883: MOTIVO_BASE_VIEJA,
  PGRST202: MOTIVO_BASE_VIEJA, PGRST204: MOTIVO_BASE_VIEJA, PGRST205: MOTIVO_BASE_VIEJA,
  PGRST301: MOTIVO_SESION, PGRST303: MOTIVO_SESION, session_not_found: MOTIVO_SESION, session_expired: MOTIVO_SESION,
  PGRST116: MOTIVO_NO_ESTA, no_existe: MOTIVO_NO_ESTA,
  same_password: 'la contraseña nueva tiene que ser distinta de la anterior', weak_password: 'la contraseña es muy fácil de adivinar, elegí otra',
  over_request_rate_limit: 'hubo muchos intentos seguidos, esperá unos minutos y probá de nuevo',
};
function textoTecnico(e){ return String((e && e.message) || e || ''); }
// Un error con un texto nuestro, que sí se muestra.
function errorClaro(texto){ return Object.assign(new Error(texto), { claro: true }); }
// El motivo, para poner después de "No se pudo guardar: ". Empieza en minúscula y va sin punto final. `general` es lo que dice
// cuando no se reconoce el error.
function motivoError(e, general = MOTIVO_GENERAL){
  if(e && e.claro) return e.message.replace(/\.$/, '');
  const msg = textoTecnico(e), estado = Number(e && (e.status || e.statusCode)) || 0;
  console.warn('[error]', e);
  // 23503: se borra algo que otros datos usan, o se guarda algo que apunta a un dato que ya no está.
  if(e && e.code === '23503') return /update or delete on/i.test(msg) ? 'hay otros datos cargados que dependen de este'
    : 'un dato que elegiste ya no existe o no terminó de guardarse. Actualizá la página y elegilo de nuevo';
  const conocido = e && ((Object.hasOwn(MOTIVOS_ERROR, e.code) && MOTIVOS_ERROR[e.code]) || (Object.hasOwn(MOTIVOS_ERROR, msg) && MOTIVOS_ERROR[msg]));
  if(conocido) return conocido;
  if(/maximum allowed size|payload too large/i.test(msg) || estado === 413) return 'el archivo es demasiado grande';
  if(/mime type/i.test(msg)) return 'ese tipo de archivo no se puede subir';
  if(/row-level security/i.test(msg)) return MOTIVO_SIN_PERMISO;
  if(/\bjwt\b|session missing/i.test(msg) || estado === 401) return MOTIVO_SESION; // Auth contesta 403 con un JWT inválido
  if(estado === 403) return MOTIVO_SIN_PERMISO;
  if(estado === 429) return MOTIVOS_ERROR.over_request_rate_limit;
  if(e && e.name === 'NotAllowedError') return 'se canceló o faltó dar permiso, probá de nuevo';
  if(esErrorDeConexion(msg)) return MOTIVO_SIN_CONEXION;
  // Una falla del código que alguien atajó: antes se leía en pantalla; ahora queda anotada para Diego.
  if(e instanceof Error && !e.code && !estado) registrarError('pantalla', 'atajado', e.name, msg);
  return general;
}

async function sbGuardar(consulta, queCosa='los cambios'){
  try {
    const { error } = await consulta;
    if(error){
      console.error('[Supabase] al guardar', queCosa, error);
      toast(`No se pudo guardar ${queCosa}: ${motivoError(error)}.`, 'bad');
      return false;
    }
    return true;
  } catch(e){
    console.error('[Supabase] al guardar', queCosa, e);
    toast(`No se pudo guardar ${queCosa}. Revisá tu conexión.`, 'bad');
    return false;
  }
}

// Copia un dato con un toque (cuentas y montos para pagar desde el celular, 21/10/2026). Si el
// navegador no deja usar el portapapeles, lo muestra seleccionado para copiarlo a mano.
// Cada puerta pone su modal: abrirModal en el panel (core.js), abrirModalNinera en la app de
// niñeras (ninera/js/base.js), que además le habla de "tú".
async function copiarAlPortapapeles(texto, aviso='Copiado.'){
  try{ await navigator.clipboard.writeText(texto); toast(aviso); }
  catch(e){
    // Encima de lo que esté abierto, sin reemplazarlo (27/12/2026: se perdía la ficha a medio llenar). En un
    // textarea: los mensajes tienen varios renglones.
    const enPanel = typeof abrirModal === 'function';
    document.getElementById('copia-a-mano')?.remove();
    const overlay = document.createElement('div');
    overlay.className = 'confirmoverlay show';
    overlay.id = 'copia-a-mano';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `<div class="confirmbox"><button type="button" class="modal-close" aria-label="Cerrar">×</button><h2 style="margin:0 0 8px;">${enPanel ? 'Copialo de acá' : 'Cópialo de aquí'}</h2><textarea id="copiar-a-mano" readonly rows="${Math.min(10, String(texto).split('\n').length + 1)}" style="width:100%;">${escaparHtml(texto)}</textarea></div>`;
    overlay.addEventListener('click', ev=>{ if(ev.target===overlay || ev.target.closest('.modal-close')) overlay.remove(); });
    document.body.appendChild(overlay);
    document.getElementById('copiar-a-mano').select();
  }
}

/* Fotos livianas (mejora 9, 06/10/2026): una foto de celular pesa 1-4 MB y la lista de niñeras
   con datos móviles bajaba 10-15 MB. Antes de subirla se achica a 800 px de lado como mucho, en
   JPEG. Si el navegador no la puede leer (por ejemplo HEIC en algunos) o ya es chica, se sube
   tal cual: nunca se pierde la foto por esto.
   Vive en comun.js desde el 27/10/2026 (fase 1, etapa 2): la app de niñeras la usa para la foto
   del perfil, con achicarFoto(file, 1600, 0.8). */
async function achicarFoto(file, ladoMax=800, calidad=0.82){
  try{
    if(!file || !/^image\/(jpeg|png|webp)$/i.test(file.type||'')) return file;
    const url = URL.createObjectURL(file);
    try{
      const img = await new Promise((ok, mal)=>{ const i = new Image(); i.onload = ()=>ok(i); i.onerror = mal; i.src = url; });
      const escala = Math.min(1, ladoMax / Math.max(img.naturalWidth||0, img.naturalHeight||0));
      if(escala >= 1 && file.size <= 300*1024) return file;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth*escala));
      canvas.height = Math.max(1, Math.round(img.naturalHeight*escala));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); // PNG con transparencia: fondo blanco
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(ok=>canvas.toBlob(ok, 'image/jpeg', calidad));
      if(!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]*$/, '')+'.jpg', { type:'image/jpeg' });
    } finally { URL.revokeObjectURL(url); }
  }catch(e){ return file; }
}

/* Quincenas de la temporada (etapa 9, 31/10/2026): las usan el panel (Niñeras) y la app de niñeras
   (ninera/js/temporada.js), por eso viven acá y no en ninieras.js. Una quincena q es el mes (q >> 1) y
   la primera (par) o la segunda (impar) de ese mes, sin año. */
const TEMP_MESES_LARGO = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','setiembre','octubre','noviembre','diciembre'];
function textoQuincenas(qs){
  // "Todo el año" / "enero y febrero completos, 1ra quincena de marzo"
  const set = new Set(qs);
  if(!set.size) return 'No va';
  if(set.size===24) return 'Todo el año';
  const partes = [];
  let m = 0;
  while(m<12){
    if(set.has(m*2) && set.has(m*2+1)){
      let fin = m;
      while(fin+1<12 && set.has((fin+1)*2) && set.has((fin+1)*2+1)) fin++;
      partes.push(fin===m ? TEMP_MESES_LARGO[m] : `${TEMP_MESES_LARGO[m]} a ${TEMP_MESES_LARGO[fin]}`);
      m = fin+1;
    } else {
      if(set.has(m*2)) partes.push(`1ra quincena de ${TEMP_MESES_LARGO[m]}`);
      if(set.has(m*2+1)) partes.push(`2da quincena de ${TEMP_MESES_LARGO[m]}`);
      m++;
    }
  }
  return partes.join(', ');
}

// Los lugares que puede marcar una niñera en cada quincena (temporada_lugares). "Otro" lleva su texto.
const LUGARES_TEMPORADA = { montevideo: 'Montevideo', punta: 'Punta del Este', la_paloma: 'La Paloma', fuera_pais: 'Fuera del país', otro: 'Otro' };

// Un renglón por cada lugar distinto de Montevideo, en el orden Punta, La Paloma, Fuera del país y
// después cada "Otro" por su texto ("Otro (Rocha)"), con sus quincenas. Sin escapar: escapa quien lo
// pinta. Vacío si todo es Montevideo.
function resumenLugaresTemporada(lugares){
  const por = new Map();
  for(let q=0; q<24; q++){
    const v = lugares ? lugares[String(q)] : null;
    let clave = null;
    if(typeof v === 'string' && v !== 'montevideo' && LUGARES_TEMPORADA[v] && v !== 'otro') clave = v;
    else if(v && typeof v === 'object' && typeof v.otro === 'string') clave = 'otro:' + v.otro;
    if(clave === null) continue;
    if(!por.has(clave)) por.set(clave, []);
    por.get(clave).push(q);
  }
  const orden = ['punta', 'la_paloma', 'fuera_pais'];
  const claves = [...orden.filter(k => por.has(k)), ...[...por.keys()].filter(k => k.startsWith('otro:'))];
  return claves.map(k => ({
    etiqueta: k.startsWith('otro:') ? `Otro (${k.slice(5)})` : LUGARES_TEMPORADA[k],
    quincenas: por.get(k),
  }));
}

/* ---- La ficha de la familia (fase 1, etapa 8, 02/11/2026; decisiones.md 6.5) ----
   Los campos de la ficha de la guía original, en su orden y con sus textos: la completa la niñera con los padres
   (ninera/js/ficha.js) y las admins la ven y la copian para la próxima niñera (familias.js). Las claves son las
   de ficha_familia_campos() en la base: si cambia una, cambian las dos. La familia, la fecha y la niñera no son
   campos: las pone la base (son las del sitting). largo: un cuadro de varias líneas. ayuda: el ejemplo de la guía. */
const GRUPOS_FICHA_FAMILIA = [
  ['Los chicos', [
    { clave: 'chicos', etiqueta: 'Nombre y edad de cada chico', largo: true, ayuda: 'Ej.: Juana, 4 años. Felipe, 10 meses.' },
    { clave: 'alergias', etiqueta: 'Alergias (alimentos, remedios, picaduras) y qué hacer si hay una reacción', largo: true, ayuda: 'Si no tiene: no tiene' },
  ]],
  ['Teléfonos', [
    { clave: 'tel_madre', etiqueta: 'Teléfono de la madre', tel: true },
    { clave: 'tel_padre', etiqueta: 'Teléfono del padre', tel: true },
    { clave: 'otro_adulto', etiqueta: 'Otro adulto de confianza (nombre y teléfono)' },
    { clave: 'emergencia', etiqueta: 'Emergencia móvil (nombre y número de socio)' },
    { clave: 'mutualista', etiqueta: 'Mutualista o prestador de salud' },
  ]],
  ['Salud', [
    { clave: 'medicacion', etiqueta: 'Medicación: cuál, dosis y horario', largo: true },
    { clave: 'salud', etiqueta: 'Problemas de salud, autismo, TDAH o discapacidad, y cómo acompañarlo', largo: true, ayuda: 'Cómo se comunica, qué lo calma, qué lo altera' },
  ]],
  ['Rutina y reglas', [
    { clave: 'comidas', etiqueta: 'Comidas: qué come, qué no puede comer, horarios', largo: true },
    { clave: 'sueno', etiqueta: 'Siesta y sueño: horario y cómo se duerme', largo: true },
    { clave: 'reglas', etiqueta: 'Pantallas, golosinas, salidas y otras reglas', largo: true },
  ]],
  ['La casa', [
    { clave: 'direccion', etiqueta: 'Dirección exacta de la casa', ayuda: 'Calle, número, apartamento y esquina, para dar al 911' },
    { clave: 'retira', etiqueta: 'Quién puede retirar a los chicos' },
    { clave: 'otros', etiqueta: 'Mascotas y otras indicaciones', largo: true },
  ]],
];
const CAMPOS_FICHA_FAMILIA = GRUPOS_FICHA_FAMILIA.flatMap(([, campos]) => campos);
// "Antes de que se vayan los padres": lo que revisó la niñera de ese sitting (no pasa a la siguiente).
const CASILLAS_FICHA_FAMILIA = [
  ['c_botiquin', 'Sé dónde está el botiquín'],
  ['c_llaves', 'Sé dónde están las llaves y la salida'],
  ['c_linterna', 'Tengo ubicada una linterna'],
  ['c_telefonos', 'Guardé los teléfonos en mi celular'],
  ['c_medicacion', 'Si hay medicación, me la dejaron indicada por escrito'],
  ['c_adrenalina', 'Si hay autoinyector de adrenalina, me mostraron cómo se usa'],
];
const LARGO_MAXIMO_FICHA = 1000;

// Los datos cargados de una ficha, en orden: [{etiqueta, valor}], sin los vacíos ni las casillas. Sin escapar.
function lineasFichaFamilia(datos){
  return CAMPOS_FICHA_FAMILIA
    .map(c => ({ etiqueta: c.etiqueta, valor: typeof datos?.[c.clave] === 'string' ? datos[c.clave].trim() : '' }))
    .filter(l => l.valor);
}
// El texto para pasarle la ficha a la próxima niñera por WhatsApp (el mismo formato que la guía original).
function textoFichaFamilia(datos){
  return ["*Ficha de la familia, Parents' Break*", ...lineasFichaFamilia(datos).map(l => `*${l.etiqueta}:* ${l.valor}`)].join('\n');
}

/* ---- El carsitting (fase 1, etapa 10, 02/11/2026; decisiones.md 6.7) ----
   Los campos del formulario "Carsitters datos" y las 7 fotos, con las claves de carsitting_campos() y carsitting_fotos()
   en la base (si cambia una, cambian las dos). Los usan la app de niñeras (ninera/js/carsitting.js) y el panel (Hoy y la
   ficha de la niñera). Todos obligatorios salvo los que dicen opcional. */
const GRUPOS_CARSITTING = [
  ['Tus datos', [
    { clave: 'nombre_completo', etiqueta: 'Nombre completo' },
    { clave: 'cedula', etiqueta: 'Cédula de identidad' },
  ]],
  ['Licencia de conducir', [
    { clave: 'numero_licencia', etiqueta: 'Número de licencia' },
    { clave: 'anio_licencia', etiqueta: 'Año en que se obtuvo', numero: true },
  ]],
  ['El auto', [
    { clave: 'modelo_auto', etiqueta: 'Modelo' },
    { clave: 'anio_fabricacion', etiqueta: 'Año de fabricación', numero: true },
    { clave: 'color_auto', etiqueta: 'Color' },
    { clave: 'matricula', etiqueta: 'Matrícula' },
    { clave: 'padron', etiqueta: 'Padrón' },
    { clave: 'libreta_propiedad', etiqueta: 'Número de la libreta de propiedad (opcional)', opcional: true },
    { clave: 'cantidad_asientos', etiqueta: 'Cantidad de asientos', numero: true },
    { clave: 'cantidad_cinturones', etiqueta: 'Cantidad de cinturones', numero: true },
  ]],
  ['Seguro', [
    { clave: 'compania_seguro', etiqueta: 'Compañía de seguro' },
    { clave: 'tipo_seguro', etiqueta: 'Tipo de seguro (frente a terceros, total…)' },
  ]],
];
const CAMPOS_CARSITTING = GRUPOS_CARSITTING.flatMap(([, campos]) => campos);
const FOTOS_CARSITTING = [
  ['licencia_frente', 'Licencia de conducir, frente'],
  ['licencia_dorso', 'Licencia de conducir, dorso'],
  ['libreta_frente', 'Libreta de propiedad, frente'],
  ['libreta_dorso', 'Libreta de propiedad, dorso'],
  ['asientos', 'Asientos de atrás'],
  ['auto_dentro', 'El auto por dentro'],
  ['auto_fuera', 'El auto por fuera'],
];
const LARGO_MAXIMO_CARSITTING = 120;
