// App de madres (27/12/2026): el link que manda el equipo (crear la contraseña o cambiarla), el ingreso con el celular y
// cerrar sesión.

const FAMILIA_CUENTA_URL = `${SUPABASE_URL}/functions/v1/familia-cuenta`;
// Los mismos topes que controla la función familia-cuenta (cuenta.ts). El máximo, en bytes: una ñ cuenta dos.
const MIN_PASSWORD_FAMILIA = 8;
const MAX_PASSWORD_FAMILIA_BYTES = 72;
const TEXTO_PASSWORD_CORTA_FAMILIA = 'Es muy corta. Tiene que tener 8 o más.';
const TEXTO_PASSWORD_LARGA_FAMILIA = 'Es demasiado larga. Probá con una más corta.';
const TEXTO_SIN_CONEXION_FAMILIA = 'Revisá tu conexión a internet y volvé a intentar.';

// Un solo campo con "Ver" en vez de escribirla dos veces. ayuda: el id del texto que la explica.
function htmlPasswordFamilia(id, etiqueta, autocompletar, ayuda = ''){
  return `<label for="${id}">${etiqueta}</label>
    <div class="clave">
      <input type="password" id="${id}" class="campo" autocomplete="${autocompletar}" autocapitalize="none" spellcheck="false" aria-describedby="${ayuda} cuenta-error">
      <button type="button" aria-label="Ver la contraseña" onclick="verPasswordFamilia(this)">Ver</button>
    </div>`;
}
function verPasswordFamilia(boton){
  const campo = boton.previousElementSibling;
  const ver = campo.type === 'password';
  campo.type = ver ? 'text' : 'password';
  boton.textContent = ver ? 'Ocultar' : 'Ver';
  boton.setAttribute('aria-label', `${boton.textContent} la contraseña`);
}
// El foco vuelve al campo (por defecto, la contraseña): mientras guarda, el botón queda deshabilitado y lo pierde.
function avisarCuentaFamilia(texto, campo = document.querySelector('.clave .campo')){
  document.getElementById('cuenta-error').textContent = texto;
  document.querySelectorAll('.campo').forEach(c => c.removeAttribute('aria-invalid'));
  if(!texto) return;
  campo.setAttribute('aria-invalid', 'true');
  campo.focus();
}

/* ---- El link: familia/?i=<token> ---- */

// Con fetch y no con functions.invoke, que esconde el código de estado. Sin conexión, status 0.
async function llamarFamiliaCuenta(cuerpo){
  try{
    const r = await fetch(FAMILIA_CUENTA_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify(cuerpo),
    });
    return { status: r.status, json: (await r.json().catch(() => null)) || {} };
  }catch(e){
    return { status: 0, json: {} };
  }
}

// Lo que no se arregla reintentando: [título, texto]. null si es una falla del momento.
function linkFamiliaQueNoSirve(r){
  return {
    vencido: ['Este link ya no sirve', 'Si ya creaste tu contraseña, entrá con tu celular. Si no, pedinos uno nuevo por WhatsApp.'],
    no_existe: ['Este link no es válido', 'Pedinos uno nuevo por WhatsApp.'],
    token: ['Este link no es válido', 'Fijate que esté completo o pedinos uno nuevo por WhatsApp.'],
    inactiva: ['Tu cuenta no está activa', 'Escribinos por WhatsApp y lo vemos.'],
    celular_en_uso: ['No pudimos crear tu cuenta', 'Tu celular ya figura en otra cuenta. Escribinos por WhatsApp y lo arreglamos.'],
  }[r.json.error] || null;
}
function textoFallaLinkFamilia(r){
  return r.status ? 'No pudimos terminar. Probá de nuevo en un rato o escribinos por WhatsApp.' : TEXTO_SIN_CONEXION_FAMILIA;
}

async function pantallaLinkFamilia(token){
  mostrarCargaFamilia();
  const r = await llamarFamiliaCuenta({ token });
  if(r.status !== 200 || typeof r.json.nombre !== 'string'){ pantallaLinkFamiliaConError(r); return; }
  const nombre = escaparHtml(r.json.nombre);
  pintarFamilia(`<main class="col entrada">
    <img src="../logo.png" alt="Parents’ Break" class="logo">
    <h1>${r.json.es_reset ? `Hola de nuevo, ${nombre}` : `Hola, ${nombre}`}</h1>
    <p>${r.json.es_reset ? 'Elegí una contraseña nueva.' : 'Elegí una contraseña y ya tenés tu cuenta.'} Vas a entrar con tu celular terminado en ${escaparHtml(String(r.json.celular_mascarado || '').slice(-3))}.</p>
    <form id="form-link" novalidate>
      ${htmlPasswordFamilia('link-pass', 'Tu contraseña', 'new-password', 'link-ayuda')}
      <p class="sub" id="link-ayuda">8 letras o números, o más.</p>
      <p id="cuenta-error" class="error" role="alert"></p>
      <button type="submit" class="b primary" id="link-btn">${r.json.es_reset ? 'Guardar y entrar' : 'Crear mi cuenta'}</button>
    </form>
  </main>`);
  document.getElementById('form-link').addEventListener('submit', e => {
    e.preventDefault();
    conGuardado(document.getElementById('link-btn'), () => guardarPasswordFamilia(token));
  });
}

function pantallaLinkFamiliaConError(r){
  const fijo = linkFamiliaQueNoSirve(r);
  const [titulo, texto] = fijo || ['No pudimos abrir tu link', textoFallaLinkFamilia(r)];
  const boton = fijo ? '' : '<button type="button" class="b primary" onclick="location.reload()">Reintentar</button>';
  // Quien ya creó su cuenta y vuelve a tocar el link del WhatsApp no queda trabada acá.
  const entrar = r.json.error === 'inactiva' ? '' : `<button type="button" class="b ${fijo ? 'primary' : 'bor'}" onclick="salirDelLinkFamilia()">Entrar con mi celular</button>`;
  pintarMensajeFamilia(titulo, texto, boton + entrar);
}
function salirDelLinkFamilia(){
  history.replaceState(null, '', location.pathname);
  return arrancarFamilia();
}

async function guardarPasswordFamilia(token){
  const password = document.getElementById('link-pass').value;
  avisarCuentaFamilia('');
  if(password.trim().length < MIN_PASSWORD_FAMILIA){ avisarCuentaFamilia(TEXTO_PASSWORD_CORTA_FAMILIA); return; }
  if(new TextEncoder().encode(password).length > MAX_PASSWORD_FAMILIA_BYTES){ avisarCuentaFamilia(TEXTO_PASSWORD_LARGA_FAMILIA); return; }
  const r = await llamarFamiliaCuenta({ token, password });
  if(r.status !== 200 || !r.json.celular){
    if(r.json.error === 'password_corta') avisarCuentaFamilia(TEXTO_PASSWORD_CORTA_FAMILIA);
    else if(r.json.error === 'password_larga') avisarCuentaFamilia(TEXTO_PASSWORD_LARGA_FAMILIA);
    else if(linkFamiliaQueNoSirve(r)) pantallaLinkFamiliaConError(r);
    else avisarCuentaFamilia(textoFallaLinkFamilia(r)); // queda lo escrito para reintentar
    return;
  }
  // El link ya se usó: sale de la dirección, así al recargar no vuelve a esta pantalla.
  history.replaceState(null, '', location.pathname);
  const error = await abrirSesionFamilia(r.json.celular, password);
  if(error){
    pantallaEntrarFamilia();
    avisarCuentaFamilia(`Tu contraseña quedó guardada. ${textoErrorEntrarFamilia(error)}`);
    return;
  }
  await seguirConSesionFamilia();
}

/* ---- Entrar con el celular ---- */

function pantallaEntrarFamilia(){
  pintarFamilia(`<main class="col entrada">
    <img src="../logo.png" alt="Parents’ Break" class="logo">
    <h1>Entrá a tu cuenta</h1>
    <form id="form-entrar" novalidate>
      <label for="entrar-celular">Tu celular</label>
      <input type="tel" id="entrar-celular" class="campo" autocomplete="username" inputmode="tel" placeholder="099 123 456" aria-describedby="cuenta-error">
      ${htmlPasswordFamilia('entrar-pass', 'Tu contraseña', 'current-password')}
      <p id="cuenta-error" class="error" role="alert"></p>
      <button type="submit" class="b primary" id="entrar-btn">Entrar</button>
    </form>
    <button type="button" class="link" onclick="olvidePasswordFamilia()">Olvidé mi contraseña</button>
    <p id="entrar-olvide" role="status"></p>
  </main>`);
  document.getElementById('form-entrar').addEventListener('submit', e => {
    e.preventDefault();
    conGuardado(document.getElementById('entrar-btn'), entrarFamilia);
  });
}

// Devuelve el error, o null si entró.
async function abrirSesionFamilia(celular, password){
  try{
    const { data, error } = await sbf.auth.signInWithPassword({ email: mailSinteticoFamilia(celular), password });
    if(error) return error;
    sesionFamilia = data.session;
    return null;
  }catch(e){ return e; }
}
function textoErrorEntrarFamilia(error){
  // 429: Supabase frena los ingresos seguidos desde el mismo lugar; no es la contraseña.
  if(error.status === 429) return 'Fueron muchos intentos seguidos. Esperá un minuto y volvé a probar.';
  return esErrorDeRedFamilia(error) ? TEXTO_SIN_CONEXION_FAMILIA : 'El celular o la contraseña no coinciden. Fijate y volvé a probar.';
}

async function entrarFamilia(){
  const celular = normalizarCelular(document.getElementById('entrar-celular').value);
  const password = document.getElementById('entrar-pass').value;
  avisarCuentaFamilia('');
  if(!celular){ avisarCuentaFamilia('Revisá el número de celular.', document.getElementById('entrar-celular')); return; }
  if(!password){ avisarCuentaFamilia('Escribí tu contraseña.'); return; }
  const error = await abrirSesionFamilia(celular, password);
  if(error){ avisarCuentaFamilia(textoErrorEntrarFamilia(error)); return; }
  await seguirConSesionFamilia();
}

// Sin mails: la contraseña se cambia con un link que manda el equipo.
function olvidePasswordFamilia(){
  document.getElementById('entrar-olvide').textContent = 'Pedinos un link nuevo por WhatsApp y elegís otra.';
}

/* ---- Cuenta dada de baja y cerrar sesión ---- */

function pantallaFamiliaInactiva(){
  pintarMensajeFamilia('Tu cuenta no está activa', 'Escribinos por WhatsApp y lo vemos.',
    '<button type="button" class="b bor" onclick="conGuardado(this, ()=>cerrarSesionFamilia())">Cerrar sesión</button>');
}

// scope 'local': cierra solo este celular (regla del panel, 21/10/2026). Sin conexión, supabase-js devuelve un error pero
// igual saca la sesión de acá: se avisa solo si de verdad quedó guardada.
async function cerrarSesionFamilia(){
  cerrandoFamilia = true;
  await quitarAvisosFamilia();
  try{ await sbf.auth.signOut({ scope: 'local' }); }catch(e){ console.warn('[cerrar sesión]', e); }
  cerrandoFamilia = false;
  if(haySesionFamiliaGuardada()){ toast(`No pudimos cerrar la sesión. ${TEXTO_SIN_CONEXION_FAMILIA}`, 'bad'); return; }
  salirFamilia();
}
let cerrandoFamilia = false;
// Lo de esta familia no queda para quien entre después en el mismo celular.
function salirFamilia(){
  guardarBorradorPedido(null);
  guardarBorradorFicha({});
  irAlIngresoFamilia();
}
// No la cerró ella: el pedido a medias queda guardado y vuelve cuando entre con la misma cuenta.
function sesionVencidaFamilia(){
  pedidoFamilia = null;
  irAlIngresoFamilia();
  toast('Se venció tu sesión. Volvé a entrar.', 'bad');
}
function irAlIngresoFamilia(){
  avisoFamilia = '';
  verTodoFamilia = false;
  sesionFamilia = null;
  datosFamilia = null;
  olvidarMensajesFamilia();
  olvidarFichaFamilia();
  history.replaceState(null, '', location.pathname);
  pantallaEntrarFamilia();
}
