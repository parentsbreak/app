// App de niñeras (fase 1, etapa 2, 27/10/2026): el perfil. La niñera lo completa una sola vez
// (servicios, zonas, datos bancarios y una foto opcional) con ninera_mi_perfil,
// ninera_zonas_disponibles y ninera_guardar_perfil. La foto no reemplaza la del CV: queda como
// "foto propuesta" en el bucket privado y la aprueba una admin desde la ficha. Textos en "tú".

// Lo cargado para la pantalla de perfil: su id arma la ruta de la foto (fotos/<id>/propuesta.jpg).
// La foto elegida se guarda acá hasta "Guardar" (se sube recién ahí).
let perfilNineraActual = null;
let fotoPerfilElegida = null;
// La foto del certificado de RCP elegida (etapa 4): se sube recién al guardar, como la foto.
let certificadoRcpElegido = null;
// Base sin la migración de la etapa 2 (las RPC dan 404 PGRST202): el Perfil muestra solo la cuenta.
let perfilNineraSinMigrar = false;

// Los valores de ninieras.tipo, con el nombre que les dan las dueñas (textos.md, sección 3).
const SERVICIOS_NINERA = [['Niñera', 'Sittings'], ['Traslados', 'Traslados'], ['Ambas', 'Ambos']];
const FALLA_SUBIR_FOTO = 'No pudimos subir tu foto. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_GUARDAR_PERFIL = 'No pudimos guardar tu perfil. Revisa tu conexión a internet y vuelve a intentar.';
const FOTO_TIPO_INVALIDO = 'La foto tiene que ser JPG o PNG.';
// La base rechaza más de 10 cuentas (demasiadas_cuentas, 27/10/2026): no es un problema de conexión.
const DEMASIADAS_CUENTAS = 'Puedes cargar hasta 10 cuentas.';
const PERFIL_GUARDADO = '¡Listo! Tu perfil quedó guardado.';
const FALLA_ABRIR_PERFIL = 'No pudimos abrir tu perfil. Revisa tu conexión a internet y vuelve a intentar.';
// El RCP se guarda en su propia pantalla del Perfil (rediseño, 23/11/2026): ya no va con el resto del perfil.
const FALLA_RCP_PERFIL = 'No pudimos guardar lo del curso de RCP. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_SUBIR_CERTIFICADO = 'No pudimos subir la foto del certificado. Revisa tu conexión a internet y vuelve a intentar.';

// { perfil, sinMigrar }. Sin la migración, la app sigue como en la etapa 1; cualquier otro error
// (sin conexión) lo decide quien llama.
async function cargarPerfilNinera(){
  const { data, error } = await sbn.rpc('ninera_mi_perfil');
  if(error){
    if(error.code === 'PGRST202'){ perfilNineraSinMigrar = true; return { perfil: null, sinMigrar: true }; }
    throw error;
  }
  perfilNineraSinMigrar = false;
  return { perfil: (Array.isArray(data) ? data[0] : data) || null, sinMigrar: false };
}

// La primera vez que entra a la app, todas lo completan (Diego, 29/10/2026): perfil_app_en vacío es
// que nunca lo guardó desde acá. Antes se miraba la zona, pero casi todas las fichas ya la tienen
// cargada desde el panel y así nadie confirmaba sus servicios ni su cuenta.
function perfilIncompleto(perfil){
  return !perfil.perfil_app_en;
}

async function cargarZonasNinera(){
  const { data, error } = await sbn.rpc('ninera_zonas_disponibles');
  if(error) throw error;
  return data || [];
}

// dd/mm en Montevideo, aunque el celular tenga otra zona horaria. Por partes y con el cero a mano,
// como fechaCortaApp del panel: es-UY con '2-digit' igual da "2/10".
function fechaCortaNinera(ts){
  const d = ts ? new Date(ts) : null;
  if(!d || isNaN(d)) return '';
  const partes = new Intl.DateTimeFormat('es-UY', { day: 'numeric', month: 'numeric', timeZone: 'America/Montevideo' }).formatToParts(d);
  const p = t => (partes.find(x => x.type === t)?.value || '').padStart(2, '0');
  return `${p('day')}/${p('month')}`;
}

/* ---- Los campos (los usan la primera vez y cada pantalla del Perfil) ---- */

// Sin tildes ni mayúsculas: una zona cargada a mano en el panel ("pocitos") igual sale marcada.
function zonasMarcadasNinera(zonaTexto){
  return new Set(String(zonaTexto || '').split('/').map(z => normaliza(z.trim())).filter(Boolean));
}
function cuentasNinera(perfil){
  const c = perfil.cuenta_bancaria;
  if(Array.isArray(c)) return c.filter(Boolean);
  return String(c || '').split('\n').map(l => l.trim()).filter(Boolean);
}
function htmlServiciosPerfil(perfil, leyenda = '¿Qué servicios realizas?'){
  return `<fieldset class="grupo">
      <legend>${escaparHtml(leyenda)}</legend>
      ${SERVICIOS_NINERA.map(([valor, texto]) => `<label class="radio"><input type="radio" name="perfil-tipo" value="${escaparHtml(valor)}"${perfil.tipo === valor ? ' checked' : ''} onchange="mostrarAvisoAutoPerfil()"> ${escaparHtml(texto)}</label>`).join('')}
      <p class="aviso-info" id="perfil-aviso-auto" hidden>Los datos del auto se cargan en Carsitting, en tu Perfil.</p>
    </fieldset>`;
}
function htmlZonasPerfil(perfil, zonas, leyenda = 'Zonas donde puedes tomar servicios'){
  const marcadas = zonasMarcadasNinera(perfil.zona);
  return `<fieldset class="grupo">
      <legend>${escaparHtml(leyenda)}</legend>
      ${zonas.map(z => `<label class="chk"><input type="checkbox" class="perfil-zona" value="${escaparHtml(z.nombre)}"${marcadas.has(normaliza(z.nombre)) ? ' checked' : ''}> ${escaparHtml(z.nombre)}</label>`).join('')}
    </fieldset>`;
}
/* ---- Cobro (27/12/2026, rediseño PR 4): una tarjeta por cuenta, con el banco de una lista, la moneda y el número ----
   En la base sigue siendo un texto por cuenta ("BROU 001234567 pesos"), para que la ficha, Por pagar y "Copiar" del panel
   anden igual. La moneda va después del número: así la ficha del panel sigue reconociendo el banco. Una cuenta ya
   cargada que no se entiende ("BROU caja de ahorro 0012...") queda como texto editable, y la que no se toca vuelve a la
   base tal cual estaba. */

// Los bancos y las billeteras de Uruguay que se ofrecen (BTG Pactual compró HSBC: hay cuentas con los dos nombres).
const BANCOS_NINERA = ['BROU', 'Itaú', 'Santander', 'BBVA', 'Scotiabank', 'BTG Pactual', 'HSBC', 'Heritage', 'Bandes', 'Prex', 'Mercado Pago', 'MiDinero', 'OCA Blue'];
const MONEDAS_NINERA = [['pesos', 'Pesos'], ['dólares', 'Dólares']];
const MAXIMO_CUENTAS_NINERA = 10; // el tope de la base (demasiadas_cuentas)
const OTRO_BANCO_NINERA = '__otro__';
let ultimaCuentaPerfil = 0; // para los id de los campos de cada cuenta

// { banco, numero, moneda, sucursal } o null si no se puede separar sin perder algo. La sucursal la carga el panel
// ("(Sucursal Pocitos)"). Un banco que no está en la lista solo se reconoce con la moneda, como lo guarda esta pantalla.
function interpretarCuentaNinera(texto){
  const m = String(texto || '').trim().match(/^(\D+?)[\s\-–:]*(\d[\d\s.\-\/]*?)(?:\s+(pesos|d[oó]lares))?(?:\s*\(Sucursal\s+([^()]+)\))?$/i);
  if(!m) return null;
  const conocido = BANCOS_NINERA.find(b => normaliza(b) === normaliza(m[1].trim()));
  const moneda = m[3] ? (normaliza(m[3]) === 'pesos' ? 'pesos' : 'dólares') : '';
  if(!conocido && !(moneda && /^[\p{L} .&']+$/u.test(m[1].trim()))) return null;
  return { banco: conocido || m[1].trim(), numero: m[2].trim(), moneda, sucursal: (m[4] || '').trim() };
}
function textoCuentaNinera({ banco, numero, moneda, sucursal }){
  return `${banco} ${numero} ${moneda}${sucursal ? ` (Sucursal ${sucursal})` : ''}`;
}

// Un campo de texto borra los saltos de línea: una cuenta cargada en dos renglones se muestra con un espacio.
function cuentaEnUnRenglon(texto){ return String(texto || '').replace(/\s*[\r\n]+\s*/g, ' ').trim(); }

// escrito: lo que había quedado sin guardar en esta tarjeta (cuidarPerfilNinera).
function htmlCuentaPerfil(original = '', escrito = null){
  const texto = escrito?.texto ?? cuentaEnUnRenglon(original);
  const id = `cuenta-${++ultimaCuentaPerfil}`;
  const quitar = '<button type="button" class="cuenta-quitar" onclick="quitarCuentaPerfil(this)">Quitar</button>';
  const c = escrito ? (escrito.texto == null ? escrito : null) : texto ? interpretarCuentaNinera(texto) : { banco: '', numero: '', moneda: '', sucursal: '' };
  if(!c) return `<div class="cuenta-perfil" data-original="${escaparHtml(original)}">
      <div class="field"><label for="${id}-texto">Cuenta</label>
        <input type="text" id="${id}-texto" class="cuenta-texto" maxlength="120" autocomplete="off" value="${escaparHtml(texto)}">
        <p class="helper">Así la tenemos guardada. Si cambió, corrígela, o quítala y agrega otra.</p></div>
      ${quitar}
    </div>`;
  const otro = escrito ? c.otro : !!c.banco && !BANCOS_NINERA.includes(c.banco);
  return `<div class="cuenta-perfil" data-original="${escaparHtml(original)}">
      <div class="field"><label for="${id}-banco">Banco</label>
        <select id="${id}-banco" class="cuenta-banco" onchange="cambioBancoPerfil(this)">
          <option value="">Elige el banco</option>
          ${BANCOS_NINERA.map(b => `<option${b === c.banco ? ' selected' : ''}>${escaparHtml(b)}</option>`).join('')}
          <option value="${OTRO_BANCO_NINERA}"${otro ? ' selected' : ''}>Otro</option>
        </select>
        <input type="text" class="cuenta-otro" maxlength="40" autocomplete="off" aria-label="Nombre del banco" placeholder="Nombre del banco" value="${otro ? escaparHtml(c.banco) : ''}"${otro ? '' : ' hidden'}></div>
      <div class="field"><span class="etiqueta" id="${id}-moneda">Moneda</span>
        <div class="segmentos" role="group" aria-labelledby="${id}-moneda">
          ${MONEDAS_NINERA.map(([v, t]) => `<button type="button" class="cuenta-moneda" value="${v}" aria-pressed="${v === c.moneda}" onclick="elegirMonedaPerfil(this)">${t}</button>`).join('')}
        </div></div>
      <div class="field"><label for="${id}-numero">Número de cuenta</label>
        <input type="text" id="${id}-numero" class="cuenta-numero" maxlength="40" autocomplete="off" value="${escaparHtml(c.numero)}"></div>
      ${c.sucursal ? `<div class="field"><label for="${id}-sucursal">Sucursal</label>
        <input type="text" id="${id}-sucursal" class="cuenta-sucursal" maxlength="30" autocomplete="off" value="${escaparHtml(c.sucursal)}"></div>` : ''}
      ${quitar}
    </div>`;
}
function htmlCobroPerfil(perfil){
  const cuentas = cuentasNinera(perfil);
  return `<fieldset class="grupo" id="perfil-cuentas">
      <legend>Datos bancarios para pagarte</legend>
      <div id="perfil-cuentas-lista">${(cuentas.length ? cuentas : ['']).map(c => htmlCuentaPerfil(c)).join('')}</div>
      <button type="button" class="btn ghost ancho" id="perfil-cuenta-agregar" onclick="agregarCuentaPerfil()"${cuentas.length >= MAXIMO_CUENTAS_NINERA ? ' hidden' : ''}>Agregar otra cuenta</button>
    </fieldset>`;
}
function cambioBancoPerfil(select){
  const otro = select.parentElement.querySelector('.cuenta-otro');
  otro.hidden = select.value !== OTRO_BANCO_NINERA;
  if(!otro.hidden) otro.focus();
}
function elegirMonedaPerfil(boton){
  boton.parentElement.querySelectorAll('.cuenta-moneda').forEach(b => b.setAttribute('aria-pressed', String(b === boton)));
}
function mostrarAgregarCuentaPerfil(){
  document.getElementById('perfil-cuenta-agregar').hidden = document.querySelectorAll('.cuenta-perfil').length >= MAXIMO_CUENTAS_NINERA;
}
function agregarCuentaPerfil(){
  const lista = document.getElementById('perfil-cuentas-lista');
  lista.insertAdjacentHTML('beforeend', htmlCuentaPerfil());
  lista.lastElementChild.querySelector('.cuenta-banco').focus();
  mostrarAgregarCuentaPerfil();
}
// Se borra de la base recién al guardar. Si era la única, queda una vacía para escribir.
function quitarCuentaPerfil(boton){
  const lista = document.getElementById('perfil-cuentas-lista');
  boton.closest('.cuenta-perfil').remove();
  if(!lista.children.length) lista.innerHTML = htmlCuentaPerfil();
  mostrarAgregarCuentaPerfil();
}
/* ---- Lo escrito y sin guardar (28/12/2026) ----
   Salir a copiar el número al banco podía cerrar la app y perder todo, justo la primera vez. Mismo borrador que el cierre
   (base.js); acá aparte porque las cuentas se suman y se quitan. */
function leerPerfilEscrito(){
  const v = (fila, clase) => fila.querySelector(clase)?.value || '';
  const e = {};
  if(document.querySelector('input[name="perfil-tipo"]')) e.tipo = document.querySelector('input[name="perfil-tipo"]:checked')?.value || '';
  if(document.querySelector('.perfil-zona')) e.zonas = Array.from(document.querySelectorAll('.perfil-zona:checked'), z => z.value);
  if(document.getElementById('perfil-cuentas')) e.cuentas = Array.from(document.querySelectorAll('.cuenta-perfil'), f => f.querySelector('.cuenta-texto')
    ? { original: f.dataset.original, texto: v(f, '.cuenta-texto') }
    : { original: f.dataset.original, otro: v(f, '.cuenta-banco') === OTRO_BANCO_NINERA, banco: v(f, '.cuenta-banco') === OTRO_BANCO_NINERA ? v(f, '.cuenta-otro') : v(f, '.cuenta-banco'),
      moneda: f.querySelector('.cuenta-moneda[aria-pressed="true"]')?.value || '', numero: v(f, '.cuenta-numero'), sucursal: v(f, '.cuenta-sucursal') });
  return e;
}
function cuidarPerfilNinera(que){
  const raiz = document.querySelector('main.pantalla');
  const alAbrir = JSON.stringify(leerPerfilEscrito());
  let b = borradorVigenteNinera(claveBorradorNinera(que));
  // Si lo guardado cambió desde entonces (lo corrigió el equipo, o se guardó y la respuesta se cortó), manda la base:
  // reponer el borrador volvía a poner la cuenta vieja.
  if(b && b.base !== alAbrir){ borrarBorradorNinera(que); b = null; }
  if(b){
    if(b.tipo != null) raiz.querySelectorAll('input[name="perfil-tipo"]').forEach(r => { r.checked = r.value === b.tipo; });
    if(b.zonas) raiz.querySelectorAll('.perfil-zona').forEach(z => { z.checked = b.zonas.includes(z.value); });
    const lista = document.getElementById('perfil-cuentas-lista');
    if(b.cuentas && b.cuentas.length && lista){ lista.innerHTML = b.cuentas.map(c => htmlCuentaPerfil(c.original, c)).join(''); mostrarAgregarCuentaPerfil(); }
    if(JSON.stringify(leerPerfilEscrito()) === alAbrir) borrarBorradorNinera(que);
    else raiz.querySelector('.cabecera, h1').insertAdjacentHTML('afterend', AVISO_BORRADOR_NINERA);
  }
  const guardar = () => {
    if(!raiz.isConnected) return;
    const ahora = leerPerfilEscrito();
    if(JSON.stringify(ahora) === alAbrir) borrarBorradorNinera(que); else guardarCamposNinera(que, { ...ahora, base: alAbrir });
  };
  raiz.addEventListener('input', guardar);
  // La moneda, "Agregar otra cuenta" y "Quitar" son botones. El de guardar no: al terminar borra el borrador.
  raiz.addEventListener('click', e => { if(e.target.closest('.cuenta-moneda, #perfil-cuenta-agregar, .cuenta-quitar')) setTimeout(guardar); });
}

// { cuentas } o { error } con lo que falta. Una tarjeta vacía no cuenta; una que no se tocó va como estaba.
function leerCuentasPerfil(){
  const cuentas = [];
  for(const fila of document.querySelectorAll('.cuenta-perfil')){
    const valor = clase => (fila.querySelector(clase)?.value || '').trim();
    const original = fila.dataset.original;
    let texto;
    if(fila.querySelector('.cuenta-texto')) texto = valor('.cuenta-texto') === cuentaEnUnRenglon(original) ? original : valor('.cuenta-texto');
    else{
      const elegido = valor('.cuenta-banco');
      const c = { banco: elegido === OTRO_BANCO_NINERA ? valor('.cuenta-otro') : elegido, numero: valor('.cuenta-numero'),
        moneda: fila.querySelector('.cuenta-moneda[aria-pressed="true"]')?.value || '', sucursal: valor('.cuenta-sucursal') };
      const antes = original ? interpretarCuentaNinera(cuentaEnUnRenglon(original)) : null;
      if(antes && Object.keys(antes).every(k => antes[k] === c[k])) texto = original;
      else if(!elegido && !c.numero && !c.moneda) continue;
      else if(!c.banco) return { error: elegido ? 'Escribe el nombre del banco.' : 'Elige el banco de la cuenta.' };
      else if(!c.moneda) return { error: 'Elige si la cuenta es en pesos o en dólares.' };
      else if(!/\d/.test(c.numero)) return { error: 'Escribe el número de cuenta.' };
      else texto = textoCuentaNinera(c);
    }
    if(texto && !cuentas.includes(texto)) cuentas.push(texto);
  }
  return { cuentas };
}

function htmlFotoPerfil(perfil, etiqueta = 'Tu foto (opcional)'){
  const fechaFoto = fechaCortaNinera(perfil.foto_propuesta_en);
  const enviada = perfil.foto_propuesta_ruta
    ? `<p class="helper">${escaparHtml(fechaFoto ? `Foto enviada el ${fechaFoto}, el equipo la va a revisar.` : 'Foto enviada, el equipo la va a revisar.')}</p>`
    : '';
  return `<div class="field">
      <label for="perfil-foto">${escaparHtml(etiqueta)}</label>
      ${htmlElegirFoto({ id: 'perfil-foto', que: 'tu foto', alElegir: 'elegirFotoPerfil', redonda: true })}
      <p class="helper">La ve el equipo y, si la aprueban, pasa a tu perfil.</p>
      ${enviada}
    </div>`;
}

/* ---- La primera vez: "Completa esto una sola vez" ---- */

// Al entrar sin el perfil hecho (arranque.js): todo junto en una pantalla, sin "Volver" ni barra de abajo.
async function pantallaPerfil(modo, perfil){
  let zonas;
  try{
    zonas = await cargarZonasNinera();
  }catch(e){
    console.error('[ninera_zonas_disponibles]', e);
    mostrarErrorCargaInicio();
    return;
  }
  perfilNineraActual = perfil;
  limpiarFotoPerfil();
  certificadoRcpElegido = null;
  marcarRuta('#perfil');
  ocultarBarraNinera();
  pintar(`<main class="pantalla">
    <header class="cabecera">
      <img src="../logo-simbolo.png" alt="" class="cabecera-simbolo">
      <h1>Completa esto una sola vez</h1>
    </header>
    ${htmlServiciosPerfil(perfil)}
    ${htmlZonasPerfil(perfil, zonas)}
    ${htmlCobroPerfil(perfil)}
    ${htmlFotoPerfil(perfil)}
    <p class="error-form" id="perfil-error" role="alert"></p>
    <button class="btn primary ancho" id="perfil-guardar" onclick="conGuardado(this, ()=>guardarPerfilNinera(${argJs(modo)}))">Guardar</button>
  </main>`);
  cuidarPerfilNinera('perfil');
  mostrarAvisoAutoPerfil();
}

// RCP presencial (etapa 4, decisiones 8): Sí / No y, si lo hizo, la foto del certificado (opcional). Solo desde el
// Perfil (la primera vez no) y con la base ya migrada (el perfil trae rcp_presencial).
function htmlRcpPerfil(perfil){
  const marca = v => perfil.rcp_presencial === v ? ' checked' : '';
  return `<fieldset class="grupo" id="perfil-rcp">
      <legend>¿Hiciste un curso presencial de RCP?</legend>
      <label class="radio"><input type="radio" name="perfil-rcp" value="si"${marca(true)} onchange="mostrarCertificadoRcp()"> Sí</label>
      <label class="radio"><input type="radio" name="perfil-rcp" value="no"${marca(false)} onchange="mostrarCertificadoRcp()"> No</label>
      <div class="field" id="perfil-rcp-certificado"${perfil.rcp_presencial === true ? '' : ' hidden'}>
        <label for="perfil-certificado">Foto del certificado (opcional)</label>
        ${htmlElegirFoto({ id: 'perfil-certificado', que: 'foto del certificado', alElegir: 'elegirCertificadoRcp', cargada: !!perfil.rcp_certificado })}
        <p class="helper">${perfil.rcp_certificado ? 'Ya cargaste tu certificado. Si eliges otra foto, reemplaza la anterior.' : 'Lo ve solo el equipo de Parents\' Break.'}</p>
      </div>
    </fieldset>`;
}
function mostrarCertificadoRcp(){
  const si = document.querySelector('input[name="perfil-rcp"]:checked')?.value === 'si';
  const caja = document.getElementById('perfil-rcp-certificado');
  if(caja) caja.hidden = !si;
}
function elegirCertificadoRcp(input){
  certificadoRcpElegido = (input.files && input.files[0]) || null;
}
// Sube el certificado (si eligió uno) y guarda el RCP. Devuelve el aviso si algo falló.
async function guardarRcpPerfil(perfil){
  const marcado = document.querySelector('input[name="perfil-rcp"]:checked');
  if(!marcado) return 'Elige Sí o No.';
  const presencial = marcado.value === 'si';
  let conCertificado = presencial && !!perfil.rcp_certificado;
  if(presencial && certificadoRcpElegido){
    const archivo = await achicarFoto(certificadoRcpElegido, 1600, 0.8);
    if(!/^image\/(jpeg|png|webp)$/.test(archivo.type || '')) return FOTO_TIPO_INVALIDO;
    try{
      const { error } = await sbn.storage.from('ninieras-privado').upload(`rcp/${perfil.id}/certificado.jpg`, archivo, { upsert: true, contentType: archivo.type });
      if(error) throw error;
    }catch(e){
      console.error('[perfil] al subir el certificado', e);
      return textoFallaSubidaNinera(e, FALLA_SUBIR_CERTIFICADO);
    }
    conCertificado = true;
  }
  try{
    const { error } = await sbn.rpc('ninera_guardar_rcp', { p_presencial: presencial, p_con_certificado: conCertificado });
    if(error) throw error;
  }catch(e){
    console.error('[perfil] al guardar el RCP', e);
    return FALLA_RCP_PERFIL;
  }
  certificadoRcpElegido = null;
  return null;
}

// Traslados o Ambos: dónde se cargan los datos del auto (etapa 10).
function mostrarAvisoAutoPerfil(){
  const marcado = document.querySelector('input[name="perfil-tipo"]:checked');
  const aviso = document.getElementById('perfil-aviso-auto');
  if(aviso) aviso.hidden = !(marcado && (marcado.value === 'Traslados' || marcado.value === 'Ambas'));
}

function elegirFotoPerfil(input){
  fotoPerfilElegida = (input.files && input.files[0]) || null;
}

function limpiarFotoPerfil(){
  fotoPerfilElegida = null;
}

// Sube la foto elegida a su ruta. Devuelve { ruta } (null si no eligió ninguna) o { error } con el aviso. La foto va
// siempre a la misma ruta con upsert (decisiones de la etapa 2, 27/10/2026): si subió y después falló el perfil, el
// reintento la pisa, nunca quedan fotos huérfanas.
async function subirFotoPerfilNinera(perfil, elegida){
  if(!elegida) return { ruta: null };
  const ruta = `fotos/${perfil.id}/propuesta.jpg`;
  // achicarFoto devuelve el original si ya es chica o si no la puede leer (HEIC que el navegador
  // no convirtió, un PDF renombrado). El bucket acepta solo JPG, PNG y WEBP: sin este control la
  // base la rechazaba y el aviso hablaba de la conexión. Se sube con su tipo real (27/10/2026):
  // supabase-js manda un File en un formulario con el tipo del archivo, no el de contentType.
  const archivo = await achicarFoto(elegida, 1600, 0.8);
  if(!/^image\/(jpeg|png|webp)$/.test(archivo.type || '')) return { error: FOTO_TIPO_INVALIDO };
  try{
    const { error } = await sbn.storage.from('ninieras-privado').upload(ruta, archivo, { upsert: true, contentType: archivo.type });
    if(error) throw error;
  }catch(e){
    console.error('[perfil] al subir la foto', e);
    return { error: textoFallaSubidaNinera(e, FALLA_SUBIR_FOTO) };
  }
  return { ruta };
}

// Llama a ninera_guardar_perfil. Devuelve el aviso si falló o null.
async function guardarPerfilEnBaseNinera({ tipo, zonas, cuenta, fotoRuta }){
  try{
    const { error } = await sbn.rpc('ninera_guardar_perfil', { p_tipo: tipo, p_zonas: zonas, p_cuenta: cuenta, p_foto_ruta: fotoRuta });
    if(error) throw error;
    return null;
  }catch(e){
    console.error('[perfil] al guardar', e);
    return /demasiadas_cuentas/.test(e?.message || '') ? DEMASIADAS_CUENTAS : FALLA_GUARDAR_PERFIL;
  }
}

// La primera vez: primero la foto (si eligió una) y después el perfil. Si algo falla no se repinta nada: el aviso
// queda arriba del botón y lo escrito sigue ahí para reintentar. Después sigue a donde iba la app cuando se abrió (el
// hilo, si la abrió el push del chat; 30/10/2026).
async function guardarPerfilNinera(){
  const aviso = document.getElementById('perfil-error');
  const perfil = perfilNineraActual;
  if(!aviso || !perfil) return;
  aviso.textContent = '';
  const servicio = document.querySelector('input[name="perfil-tipo"]:checked');
  const zonas = Array.from(document.querySelectorAll('.perfil-zona:checked'), c => c.value);
  if(!servicio){ aviso.textContent = 'Elige qué servicios realizas.'; return; }
  if(!zonas.length){ aviso.textContent = 'Elige al menos una zona.'; return; }
  const { cuentas: cuenta, error: faltaCuenta } = leerCuentasPerfil();
  if(faltaCuenta){ aviso.textContent = faltaCuenta; return; }
  const foto = await subirFotoPerfilNinera(perfil, fotoPerfilElegida);
  if(foto.error){ aviso.textContent = foto.error; return; }
  const fallo = await guardarPerfilEnBaseNinera({ tipo: servicio.value, zonas, cuenta, fotoRuta: foto.ruta });
  if(fallo){ aviso.textContent = fallo; return; }
  borrarBorradorNinera('perfil');
  limpiarFotoPerfil();
  toast(PERFIL_GUARDADO);
  await abrirPrimeraPantallaNinera();
}

/* ---- Perfil (#perfil, rediseño 23/11/2026; maqueta docs/maquetas/app-ninera.html) ----
   Reemplaza "Mi perfil" (el formulario entero) y "Mi cuenta" (el modal que solo tenía "Cerrar sesión"). Arriba la
   tarjeta (foto aprobada o iniciales, nombre y celular) y tres grupos: Mi trabajo, Papeles y Cuenta. Cada fila abre su
   pantalla (#perfil/<parte>), que guarda solo eso y manda lo demás como estaba. */

const FILA_CHEVRON_NINERA = '<path d="M9 6l6 6-6 6"/>';
const ICONOS_PERFIL_NINERA = {
  servicios: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/>',
  zonas: '<path d="M12 22s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  cobro: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>',
  guia: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  rcp: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/><path d="M8 12h2l1-2 2 4 1-2h2"/>',
  carsitting: '<rect x="2" y="9" width="20" height="8" rx="3"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  avisos: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  contrasena: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  salir: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>',
};
// Las zonas que se pueden tocar en el Perfil: se piden una vez por apertura del Perfil.
let zonasDisponiblesNinera = null;

// Dos letras del nombre ("Carla Ejemplo" → "CE"), para el círculo cuando no hay foto aprobada.
function inicialesNinera(nombre){
  const partes = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  return partes.slice(0, 2).map(p => p.charAt(0).toLocaleUpperCase('es')).join('') || '?';
}

// Los segmentos de la zona de la ficha ("Pocitos/Centro viejo") que son un grupo de los que se eligen en la app, con
// el nombre del grupo, sin repetir y en orden. Lo demás no se manda: la base rechaza una zona que no es un grupo, y
// guardar los servicios o la cuenta no puede fallar por una zona que la niñera nunca eligió (23/11/2026).
function zonasParaGuardarNinera(zonaTexto, zonas){
  const porNombre = new Map((zonas || []).map(z => [normaliza(String(z.nombre).trim()), z.nombre]));
  const salida = [];
  String(zonaTexto || '').split('/').forEach(seg => {
    const nombre = porNombre.get(normaliza(seg.trim()));
    if(nombre && !salida.includes(nombre)) salida.push(nombre);
  });
  return salida;
}

// 'AAAA-MM-DD' de un momento, en Montevideo.
function fechaMvdNinera(ts){
  const d = ts ? new Date(ts) : null;
  if(!d || isNaN(d)) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function fechaLargaNumerosNinera(iso){ return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : ''; }

// El detalle de la fila "Guía" y su marca: con la firma vigente, hasta cuándo vale (365 días desde la firma, a la hora
// en que firmó: el último día entero es el anterior, como "Tienes hasta el" de guia.js); si no, qué falta.
function estadoGuiaPerfil(e){
  if(!e) return { detalle: 'No pudimos ver cómo va.', marca: '' };
  if(e.firma_vigente){
    const desde = fechaMvdNinera(e.ultima_firma);
    return { detalle: desde ? `Firmada hasta el ${fechaLargaNumerosNinera(sumarDiasISO(desde, 364))}` : 'Firmada', marca: '<span class="marca-ok">Al día</span>' };
  }
  const pendiente = '<span class="marca-pendiente">Pendiente</span>';
  if(e.completa) return { detalle: 'Solo te falta firmar.', marca: pendiente };
  if(e.ultima_firma) return { detalle: e.motivo === 'gracia' ? `Repásala y firma antes del ${fechaGuiaNinera(e.hasta)}.` : 'Repásala y firma de nuevo.', marca: pendiente };
  return { detalle: e.motivo === 'plazo' ? `Tienes hasta el ${ultimoDiaGuiaNinera(e.hasta)}.` : 'Termínala para recibir pedidos.', marca: pendiente };
}
function estadoCarsittingPerfil(c, fallo){
  if(fallo || !c) return { detalle: 'No pudimos ver cómo va.', marca: '' };
  if(!c.enviado_en) return { detalle: 'Falta completar', marca: '<span class="marca-pendiente">Pendiente</span>' };
  if(c.revision === 'rehacer') return { detalle: 'Hay que corregir', marca: '<span class="marca-pendiente">Pendiente</span>' };
  if(c.revision === 'pendiente' && !c.aprobado_en) return { detalle: 'El equipo lo está revisando', marca: '' };
  return { detalle: 'Aprobado', marca: '<span class="marca-ok">Al día</span>' };
}
function textoRcpPerfil(perfil){
  if(perfil.rcp_presencial === true) return perfil.rcp_certificado ? 'Hiciste el curso, con certificado' : 'Hiciste el curso';
  if(perfil.rcp_presencial === false) return 'No hiciste el curso';
  return 'Sin responder';
}
function textoCobroPerfil(perfil){
  const cuentas = cuentasNinera(perfil);
  if(!cuentas.length) return 'Sin cargar';
  return cuentas.length > 1 ? `${cuentas[0]} y ${cuentas.length - 1} más` : cuentas[0];
}

// Una fila tocable. accion: el código del onclick (sin datos adentro: los datos van con argJs en quien la arma). Sin
// accion, la fila solo informa (los avisos activados): un div sin flecha.
function htmlFilaPerfil({ icono, titulo, detalle = '', marca = '', accion = '', clase = '' }){
  const contenido = `${iconoNinera(ICONOS_PERFIL_NINERA[icono])}
      <span class="fila-texto"><span class="fila-titulo">${escaparHtml(titulo)}</span>${detalle ? `<small>${escaparHtml(detalle)}</small>` : ''}</span>
      ${marca}`;
  if(!accion) return `<div class="fila-perfil fila-fija${clase ? ` ${clase}` : ''}">${contenido}</div>`;
  return `<button type="button" class="fila-perfil${clase ? ` ${clase}` : ''}" onclick="${accion}">
      ${contenido}${iconoNinera(FILA_CHEVRON_NINERA, 'icono chevron')}
    </button>`;
}
function htmlGrupoPerfil(titulo, filas){
  return `<section class="perfil-grupo"><h2 class="perfil-grupo-titulo">${escaparHtml(titulo)}</h2>${filas.join('')}</section>`;
}
// Cómo están los avisos en este celular: 'activados', 'apagados', 'bloqueados' (el permiso quedó negado en Ajustes),
// 'sin_instalar' (abierta en el navegador del iPhone, donde no llegan) o 'no_soporta'.
async function estadoAvisosNinera(){
  if(!avisosSoportados()) return esAppInstalada() ? 'no_soporta' : 'sin_instalar';
  if(Notification.permission === 'denied') return 'bloqueados';
  return (await avisosActivados()) ? 'activados' : 'apagados';
}
// La fila de los avisos, sin interruptor (Diego, 23/11/2026): son obligatorios, no se apagan desde acá. Apagados, la
// fila entera los activa; bloqueados, lleva a los pasos de Ajustes; sin instalar, a cómo instalarla.
function htmlFilaAvisosNinera(estado){
  const accion = t => `<span class="marca-accion">${t}</span>`;
  const filas = {
    activados: { detalle: '', marca: '<span class="marca-ok">Activados</span>' },
    apagados: { detalle: 'Apagados. Sin avisos te vas a perder pedidos.', marca: accion('Activarlos'), accion: "conGuardado(this, ()=>activarAvisosNinera('#perfil'))" },
    bloqueados: { detalle: 'Bloqueados en los Ajustes del celular', marca: accion('Ver los pasos'), accion: 'pantallaAvisosBloqueados({ desdePerfil: true })' },
    sin_instalar: { detalle: 'Instala la app para recibirlos', marca: accion('Ver cómo'), accion: "irA('#instalar')" },
    no_soporta: { detalle: 'Este celular no puede recibir avisos', marca: '' },
  };
  return htmlFilaPerfil({ icono: 'avisos', titulo: 'Avisos', ...(filas[estado] || filas.no_soporta) });
}
// El grupo Cuenta: está siempre, aunque el perfil no se pueda leer (para poder cerrar la sesión).
function htmlGrupoCuentaNinera(estadoAvisos){
  return htmlGrupoPerfil('Tu cuenta', [
    htmlFilaAvisosNinera(estadoAvisos),
    htmlFilaPerfil({ icono: 'contrasena', titulo: 'Cambiar contraseña', accion: "irA('#perfil/contrasena')" }),
    htmlFilaPerfil({ icono: 'salir', titulo: 'Cerrar sesión', accion: 'conGuardado(this, ()=>cerrarSesionNinera())', clase: 'fila-salir' }),
  ]);
}

/* ---- Cambiar la contraseña (#perfil/contrasena) ----
   Sin pedir la actual (Diego, 23/11/2026): ya entró con ella en este celular. Con "Secure password change" apagado en
   Supabase alcanza con la sesión; si alguna vez lo prenden, Auth pide reautenticarse con un mail que la niñera no tiene
   (su mail es sintético): ahí se le dice que pida un link nuevo al equipo, como cuando se olvida la contraseña. */
function pantallaContrasenaNinera(){
  marcarRuta('#perfil/contrasena');
  pintar(`<main class="pantalla pantalla-perfil-editar">
    <button type="button" class="link-boton volver" onclick="irA('#perfil')">Volver</button>
    <h1>Cambiar contraseña</h1>
    <div class="field">
      <label for="pass-nueva">Contraseña nueva</label>
      <input type="password" id="pass-nueva" autocomplete="new-password">
      <div class="helper">Mínimo 8 letras o números.</div>
    </div>
    <div class="field">
      <label for="pass-nueva2">Repite la contraseña nueva</label>
      <input type="password" id="pass-nueva2" autocomplete="new-password">
    </div>
    <p class="error-form" id="pass-error" role="alert"></p>
    <button class="btn primary ancho" onclick="conGuardado(this, ()=>guardarContrasenaNinera())">Cambiar contraseña</button>
  </main>`);
}
function textoErrorContrasenaNinera(error){
  const codigo = (error && error.code) || '';
  if(codigo === 'reauthentication_needed' || codigo === 'reauthentication_not_valid') return 'Por seguridad no podemos cambiarla desde aquí. Pídele al equipo un link nuevo para cambiar tu contraseña.';
  if(codigo === 'same_password') return 'Es la misma contraseña que ya tienes.';
  if(codigo === 'weak_password') return 'Esa contraseña no sirve. Prueba con otra de 8 letras o números o más.';
  return 'No pudimos cambiar tu contraseña. Revisa tu conexión a internet y vuelve a intentar.';
}
async function guardarContrasenaNinera(){
  const aviso = document.getElementById('pass-error');
  if(!aviso) return;
  aviso.textContent = '';
  const pass = document.getElementById('pass-nueva').value;
  const pass2 = document.getElementById('pass-nueva2').value;
  if(pass.trim().length < MIN_PASSWORD_NINERA){ aviso.textContent = 'Mínimo 8 letras o números.'; return; }
  if(contrasenaMuyLargaNinera(pass)){ aviso.textContent = CONTRASENA_MUY_LARGA; return; }
  if(pass !== pass2){ aviso.textContent = 'Las contraseñas no coinciden.'; return; }
  const vigente = tomarTurnoNinera();
  let error = null;
  try{ ({ error } = await sbn.auth.updateUser({ password: pass })); }catch(e){ error = e; }
  if(error){
    console.error('[contraseña]', error);
    avisarFallaGuardadoNinera(vigente, aviso, textoErrorContrasenaNinera(error));
    return;
  }
  // La contraseña no se ve en ninguna pantalla: si ya salió, alcanza con el aviso.
  await terminarGuardadoNinera(vigente, 'Listo, cambiaste tu contraseña.', null, () => {
    toast('Listo, cambiaste tu contraseña.');
    return pantallaPerfilNinera();
  });
}

async function pantallaPerfilNinera(){
  marcarRuta('#perfil');
  const vigente = tomarTurnoNinera();
  pintar(`<main class="pantalla pantalla-perfil">
    <h1>Perfil</h1>
    <p class="vacio">Cargando…</p>
  </main>`);
  const estadoAvisos = await estadoAvisosNinera();
  let cargado;
  try{
    cargado = await cargarPerfilNinera();
  }catch(e){
    console.error('[ninera_mi_perfil]', e);
    if(!vigente()) return;
    pintar(`<main class="pantalla pantalla-perfil">
      <h1>Perfil</h1>
      <p class="vacio">${escaparHtml(FALLA_ABRIR_PERFIL)}</p>
      <button type="button" class="btn ghost ancho reintentar" onclick="pantallaPerfilNinera()">Reintentar</button>
      ${htmlGrupoCuentaNinera(estadoAvisos)}
    </main>`);
    return;
  }
  const perfil = cargado.perfil;
  const traslados = !!perfil && ['Traslados', 'Ambas'].includes(perfil.tipo) && !carsittingNineraSinMigrar;
  // La guía y el carsitting a la vez; si uno falla, su fila lo dice y lo demás sale igual.
  const [guia, carsitting] = await Promise.allSettled([
    perfil && !guiaNineraSinMigrar ? cargarEstadoGuia() : Promise.resolve(null),
    traslados ? leerCarsittingNinera() : Promise.resolve(null),
  ]);
  if(!vigente()) return;
  perfilNineraActual = perfil;
  zonasDisponiblesNinera = null;
  if(!perfil){
    // Base sin la migración de la etapa 2: el nombre de la cuenta y Cuenta.
    const nombre = sesionNinera?.user?.user_metadata?.nombre || '';
    pintar(`<main class="pantalla pantalla-perfil">
      <h1>Perfil</h1>
      ${nombre ? `<div class="perfil-yo perfil-yo-fijo"><span class="avatar">${escaparHtml(inicialesNinera(nombre))}</span><span class="perfil-yo-texto"><b>${escaparHtml(nombre)}</b></span></div>` : ''}
      ${htmlGrupoCuentaNinera(estadoAvisos)}
    </main>`);
    return;
  }
  const foto = perfil.foto ? urlSegura(perfil.foto) : '';
  const filasPapeles = [];
  if(!guiaNineraSinMigrar){
    const g = estadoGuiaPerfil(guia.status === 'fulfilled' ? guia.value : null);
    filasPapeles.push(htmlFilaPerfil({ icono: 'guia', titulo: 'Guía', detalle: g.detalle, marca: g.marca, accion: "irA('#guia')" }));
  }
  if('rcp_presencial' in perfil) filasPapeles.push(htmlFilaPerfil({ icono: 'rcp', titulo: 'RCP', detalle: textoRcpPerfil(perfil), accion: "irA('#perfil/rcp')" }));
  if(traslados && !carsittingNineraSinMigrar){
    const c = estadoCarsittingPerfil(carsitting.value, carsitting.status === 'rejected');
    filasPapeles.push(htmlFilaPerfil({ icono: 'carsitting', titulo: 'Carsitting', detalle: c.detalle, marca: c.marca, accion: "abrirCarsittingDesdePerfil()" }));
  }
  const servicio = SERVICIOS_NINERA.find(([v]) => v === perfil.tipo);
  const zonasTexto = String(perfil.zona || '').split('/').map(z => z.trim()).filter(Boolean).join(', ');
  pintar(`<main class="pantalla pantalla-perfil">
    <h1>Perfil</h1>
    <button type="button" class="perfil-yo" onclick="irA('#perfil/foto')" aria-label="Tu foto">
      <span class="avatar-caja">
        ${foto ? `<img class="avatar-foto" src="${escaparHtml(foto)}" alt="" onerror="this.hidden=true;this.nextElementSibling.hidden=false">` : ''}
        <span class="avatar"${foto ? ' hidden' : ''}>${escaparHtml(inicialesNinera(perfil.nombre))}</span>
      </span>
      <span class="perfil-yo-texto"><b>${escaparHtml(perfil.nombre || '')}</b>${perfil.telefono ? `<small>${escaparHtml(perfil.telefono)}</small>` : ''}</span>
      ${iconoNinera(FILA_CHEVRON_NINERA, 'icono chevron')}
    </button>
    ${htmlGrupoPerfil('Tu trabajo', [
      htmlFilaPerfil({ icono: 'servicios', titulo: 'Servicios', detalle: servicio ? servicio[1] : 'Sin elegir', accion: "irA('#perfil/servicios')" }),
      htmlFilaPerfil({ icono: 'zonas', titulo: 'Zonas', detalle: zonasTexto || 'Sin elegir', accion: "irA('#perfil/zonas')" }),
      htmlFilaPerfil({ icono: 'cobro', titulo: 'Cobro', detalle: textoCobroPerfil(perfil), accion: "irA('#perfil/cobro')" }),
    ])}
    ${filasPapeles.length ? htmlGrupoPerfil('Tus papeles', filasPapeles) : ''}
    ${htmlGrupoCuentaNinera(estadoAvisos)}
  </main>`);
}

/* ---- Cada parte del Perfil (#perfil/servicios, /zonas, /cobro, /foto, /rcp) ---- */
const PARTES_PERFIL_NINERA = { servicios: 'Servicios', zonas: 'Zonas', cobro: 'Cobro', foto: 'Tu foto', rcp: 'Curso de RCP' };

async function pantallaEditarPerfilNinera(parte){
  if(parte === 'contrasena') return pantallaContrasenaNinera();
  if(!PARTES_PERFIL_NINERA[parte]) return pantallaPerfilNinera();
  const vigente = tomarTurnoNinera();
  // Abierta de un link o después de recargar: sin el perfil en memoria, se lee.
  let perfil = perfilNineraActual;
  try{
    if(!perfil){
      const cargado = await cargarPerfilNinera();
      if(!vigente()) return;
      if(cargado.sinMigrar || !cargado.perfil) return pantallaPerfilNinera();
      perfil = perfilNineraActual = cargado.perfil;
    }
    if(parte !== 'rcp' && !zonasDisponiblesNinera) zonasDisponiblesNinera = await cargarZonasNinera();
  }catch(e){
    console.error('[perfil] al abrir', parte, e);
    if(!vigente()) return;
    toast(FALLA_ABRIR_PERFIL, 'bad');
    return;
  }
  if(!vigente()) return;
  if(parte === 'rcp' && !('rcp_presencial' in perfil)) return pantallaPerfilNinera();
  limpiarFotoPerfil();
  certificadoRcpElegido = null;
  const campos = {
    servicios: () => htmlServiciosPerfil(perfil),
    zonas: () => htmlZonasPerfil(perfil, zonasDisponiblesNinera),
    cobro: () => htmlCobroPerfil(perfil),
    foto: () => htmlFotoPerfil(perfil, 'Elige una foto tuya'),
    rcp: () => htmlRcpPerfil(perfil),
  }[parte]();
  marcarRuta(`#perfil/${parte}`);
  pintar(`<main class="pantalla pantalla-perfil-editar">
    <button type="button" class="link-boton volver" onclick="irA('#perfil')">Volver</button>
    <h1>${escaparHtml(PARTES_PERFIL_NINERA[parte])}</h1>
    ${campos}
    <p class="error-form" id="perfil-error" role="alert"></p>
    <button class="btn primary ancho" id="perfil-guardar" onclick="conGuardado(this, ()=>guardarParteNinera(${argJs(parte)}))">Guardar</button>
  </main>`);
  if(parte === 'cobro') cuidarPerfilNinera('cobro');
  if(parte === 'servicios') mostrarAvisoAutoPerfil();
}

// Guarda solo la parte que se editó: lo demás va como estaba en el perfil leído (las zonas, solo las que son un grupo).
// Si falla, el aviso queda arriba del botón y lo escrito sigue ahí.
async function guardarParteNinera(parte){
  const aviso = document.getElementById('perfil-error');
  const perfil = perfilNineraActual;
  if(!aviso || !perfil) return;
  aviso.textContent = '';
  const vigente = tomarTurnoNinera();
  const listo = () => terminarGuardadoNinera(vigente, PERFIL_GUARDADO, '#perfil', () => {
    limpiarFotoPerfil();
    toast(PERFIL_GUARDADO);
    return pantallaPerfilNinera();
  });
  if(parte === 'rcp'){
    const fallo = await guardarRcpPerfil(perfil);
    if(fallo){ avisarFallaGuardadoNinera(vigente, aviso, fallo); return; }
    return listo();
  }
  // Lo editado se lee ahora, antes de esperar nada: si toca "Volver" mientras guarda, los campos ya no están y Cobro
  // guardaba "sin cuentas" (lo encontró la revisión, 27/12/2026).
  const editado = {};
  if(parte === 'servicios'){
    editado.tipo = document.querySelector('input[name="perfil-tipo"]:checked')?.value;
    if(!editado.tipo){ aviso.textContent = 'Elige qué servicios realizas.'; return; }
  }
  if(parte === 'zonas'){
    editado.zonas = Array.from(document.querySelectorAll('.perfil-zona:checked'), c => c.value);
    if(!editado.zonas.length){ aviso.textContent = 'Elige al menos una zona.'; return; }
  }
  if(parte === 'cobro'){
    const leidas = leerCuentasPerfil();
    if(leidas.error){ aviso.textContent = leidas.error; return; }
    editado.cuenta = leidas.cuentas;
  }
  const fotoElegida = parte === 'foto' ? fotoPerfilElegida : null;
  if(parte === 'foto' && !fotoElegida){ aviso.textContent = 'Elige una foto.'; return; }
  const disponibles = zonasDisponiblesNinera; // al volver al Perfil se vacía
  // Lo que no se edita acá se vuelve a leer justo antes de guardar (27/12/2026): si el equipo cambió la cuenta desde el
  // panel con el Perfil abierto, guardar otra parte volvía a poner la vieja.
  let actual;
  try{
    actual = (await cargarPerfilNinera()).perfil;
    if(!actual) throw new Error('perfil vacío');
  }catch(e){
    console.error('[perfil] al releer antes de guardar', e);
    avisarFallaGuardadoNinera(vigente, aviso, FALLA_GUARDAR_PERFIL);
    return;
  }
  const tipo = editado.tipo || (SERVICIOS_NINERA.some(([v]) => v === actual.tipo) ? actual.tipo : null);
  const zonas = editado.zonas || zonasParaGuardarNinera(actual.zona, disponibles);
  const cuenta = editado.cuenta || cuentasNinera(actual);
  if(!tipo){ avisarFallaGuardadoNinera(vigente, aviso, 'Antes elige tus servicios.'); return; }
  if(!zonas.length){ avisarFallaGuardadoNinera(vigente, aviso, 'Antes elige al menos una zona en Zonas.'); return; }
  const foto = await subirFotoPerfilNinera(perfil, fotoElegida);
  if(foto.error){ avisarFallaGuardadoNinera(vigente, aviso, foto.error); return; }
  const fallo = await guardarPerfilEnBaseNinera({ tipo, zonas, cuenta, fotoRuta: foto.ruta });
  if(fallo){ avisarFallaGuardadoNinera(vigente, aviso, fallo); return; }
  if(parte === 'cobro') borrarBorradorNinera('cobro');
  await listo();
}
