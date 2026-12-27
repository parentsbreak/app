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
