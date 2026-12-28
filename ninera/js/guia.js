// App de niñeras (fase 1, etapa 4, 02/11/2026): la guía obligatoria y la firma anual (decisiones.md 4.6 a
// 4.9 y 8). El contenido es ninera/guia/contenido.json (la guía de Paulina, sale de guia-original.html con
// scripts/guia-desde-html.mjs; el texto queda en voseo, como el publicado). La base guarda lo leído, los
// repasos aprobados y la firma (ninera_estado_guia, ninera_marcar_leida, ninera_aprobar_repaso,
// ninera_firmar_guia). Protocolos y RCP son obligatorios: sin terminarlos y firmar no llegan pedidos. Todo en
// una sola ruta, #guia (el link de los avisos). Textos en "tú".

let guiaContenidoPromesa = null;
let guiaEstadoNinera = null;
// Base sin la migración de la etapa 4 (las RPC dan 404 PGRST202): ni tarjeta ni pantalla.
let guiaNineraSinMigrar = false;
// El repaso que está en pantalla (rediseño, 27/12/2026: una pregunta por vez): el módulo y por cuál va.
let repasoGuia = null; // { modulo, i }
let firmaTrazada = false;

const FALLA_ABRIR_GUIA = 'No pudimos abrir la guía. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_GUARDAR_GUIA = 'No pudimos guardarlo. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_SUBIR_FIRMA = 'No pudimos subir tu firma. Revisa tu conexión a internet y vuelve a intentar.';
const TEXTO_GUIA_OBLIGATORIA = 'Antes de tu primer sitting. Lee Protocolos, RCP y primeros auxilios y responde el repaso.';
const DECLARACION_FIRMA = "Leí y entendí la guía de Protocolos y RCP y primeros auxilios de Parents' Break.";

// El contenido se baja una vez por apertura (si falla, la próxima vez se reintenta).
function cargarContenidoGuia(){
  if(!guiaContenidoPromesa){
    guiaContenidoPromesa = fetch('guia/contenido.json', { cache: 'no-cache' }).then(r => {
      if(!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
    guiaContenidoPromesa.catch(() => { guiaContenidoPromesa = null; });
  }
  return guiaContenidoPromesa;
}

/* ---- "Ver la guía como niñera" (rediseño, 27/12/2026) ----
   El panel abre ninera/?vista=guia para que Paulina recorra lecciones, repasos y firma como los ve una niñera, sin
   cuenta y sin guardar nada: lo leído y lo aprobado viven en esta variable y se pierden al recargar. Todo lo que la
   guía guarda pasa por guardarEnGuia() y guardarImagenFirma(), que acá no llaman a la base. */
let vistaPreviaGuia = null; // { leidas, aprobados, firmada }; null: la app de verdad
function abrirVistaPreviaGuia(){
  vistaPreviaGuia = { leidas: new Set(), aprobados: new Set(), firmada: false };
  return pantallaGuiaNinera();
}
function estadoVistaPreviaGuia(guia){
  const { leidas, aprobados, firmada } = vistaPreviaGuia;
  const obligatorios = guia.modulos.filter(m => m.obligatorio);
  return {
    completa: obligatorios.every(m => m.lecciones.every(l => leidas.has(l.id)) && aprobados.has(m.id)),
    firma_vigente: firmada, puede: firmada, motivo: firmada ? null : 'sin_guia', hasta: null,
    ultima_firma: firmada ? new Date().toISOString() : null, version_firma: firmada ? guia.version : null,
    lecciones_leidas: [...leidas], repasos_aprobados: [...aprobados], lecciones_ciclo: [...leidas], repasos_ciclo: [...aprobados],
  };
}
async function guardarEnGuia(funcion, datos){
  if(vistaPreviaGuia){
    if(funcion === 'ninera_marcar_leida') vistaPreviaGuia.leidas.add(datos.p_leccion_id);
    if(funcion === 'ninera_aprobar_repaso') vistaPreviaGuia.aprobados.add(datos.p_modulo_id);
    if(funcion === 'ninera_firmar_guia') vistaPreviaGuia.firmada = true;
    return;
  }
  const { error } = await sbn.rpc(funcion, datos);
  if(error) throw error;
}
async function guardarImagenFirma(blob){
  if(vistaPreviaGuia) return;
  const { error } = await sbn.storage.from('ninieras-privado').upload(`firmas/${nineraIdSesion}/${todayISO()}.png`, blob, { upsert: true, contentType: 'image/png' });
  if(error) throw error;
}

// La fila de ninera_estado_guia(), o null con la base sin migrar (o sin ficha). Un error de red tira.
async function cargarEstadoGuia(){
  if(vistaPreviaGuia) return estadoVistaPreviaGuia(await cargarContenidoGuia());
  const { data, error } = await sbn.rpc('ninera_estado_guia');
  if(error){
    if(error.code === 'PGRST202'){ guiaNineraSinMigrar = true; return null; }
    throw error;
  }
  guiaNineraSinMigrar = false;
  guiaEstadoNinera = (Array.isArray(data) ? data[0] : data) || null;
  return guiaEstadoNinera;
}

// dd/mm de un 'AAAA-MM-DD' (la fecha ya es de Montevideo: la arma la base).
function fechaGuiaNinera(iso){ return iso ? `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}` : ''; }
// "Tienes hasta el" dice el día anterior a `hasta`: el plazo vence ese día a la hora en que activó la app, así que
// ese día ya no lo tiene completo (orquestador, 02/11/2026). La base sigue devolviendo el día del vencimiento.
function ultimoDiaGuiaNinera(hasta){ return hasta ? fechaGuiaNinera(sumarDiasISO(String(hasta).slice(0, 10), -1)) : ''; }

// La firma dice que leyó Protocolos y RCP: mientras vale, esos módulos figuran leídos y no "0 de 7 leídas" (rediseño,
// 27/12/2026, lo encontró Diego después de firmar). Con una versión nueva de la guía (e.version_nueva, la pone
// cargarGuiaParaPantalla) vuelve el contador. Los demás módulos no los cubre la firma: cuentan lo leído.
function cubiertoPorFirmaGuia(modulo, e){ return !!(modulo.obligatorio && e.firma_vigente && !e.version_nueva); }
// Lo leído que cuenta: en los obligatorios, sin la firma vigente, solo lo del ciclo nuevo (después de la última
// firma: hay que releer para firmar de nuevo); en el resto, lo leído alguna vez.
function leidasGuia(modulo, e){
  if(cubiertoPorFirmaGuia(modulo, e)) return new Set(modulo.lecciones.map(l => l.id));
  return new Set(modulo.obligatorio ? (e.lecciones_ciclo || []) : (e.lecciones_leidas || []));
}
function repasoAprobadoGuia(modulo, e){
  if(cubiertoPorFirmaGuia(modulo, e)) return true;
  return (modulo.obligatorio ? (e.repasos_ciclo || []) : (e.repasos_aprobados || [])).includes(modulo.id);
}
// dd/mm/aaaa de la firma, en Montevideo.
function fechaFirmaGuia(e){ return e.ultima_firma ? fechaNegocioISO(new Date(e.ultima_firma)).split('-').reverse().join('/') : ''; }
// El renglón de avance de cada módulo en el índice. El contador, solo si empezó y le falta algo.
function avanceModuloGuia(modulo, e){
  if(cubiertoPorFirmaGuia(modulo, e)) return `✓ Leída, la firmaste el ${fechaFirmaGuia(e)}`;
  if(moduloTerminadoGuia(modulo, e)) return '✓ Terminado';
  const leidas = leidasGuia(modulo, e), total = modulo.lecciones.length;
  const n = modulo.lecciones.filter(l => leidas.has(l.id)).length;
  if(n === total) return 'Te falta el repaso';
  return n || modulo.obligatorio ? `${n} de ${total} leídas` : `${total} ${total === 1 ? 'lección' : 'lecciones'}`;
}
function moduloTerminadoGuia(modulo, e){
  const leidas = leidasGuia(modulo, e);
  return modulo.lecciones.every(l => leidas.has(l.id)) && (!modulo.repaso.length || repasoAprobadoGuia(modulo, e));
}

// Qué decirle según el estado (decisiones 8, textos.md 6), o null si está al día.
function avisoGuiaNinera(e){
  if(!e) return null;
  if(e.firma_vigente) return null;
  if(e.completa) return { titulo: 'Ya leíste todo', texto: 'Solo te falta firmar.', boton: 'Firmar', accion: 'pantallaFirmaGuia()' };
  if(e.ultima_firma){
    const texto = e.motivo === 'gracia'
      ? `Hace un año que hiciste Protocolos y RCP. Repásalos y firma de nuevo antes del ${fechaGuiaNinera(e.hasta)} para seguir recibiendo pedidos.`
      : 'Hace un año que hiciste Protocolos y RCP. Hasta que los repases y firmes de nuevo no te llegarán pedidos.';
    return { titulo: 'Repasa la guía', texto, boton: 'Repasar', accion: 'pantallaGuiaNinera()' };
  }
  const hasta = e.motivo === 'plazo' ? `Tienes hasta el ${ultimoDiaGuiaNinera(e.hasta)} para completarla.` : 'Hasta que lo termines no te llegarán pedidos.';
  const empezo = (e.lecciones_ciclo || []).length > 0 || (e.repasos_ciclo || []).length > 0;
  return { titulo: 'Guía obligatoria', texto: `${TEXTO_GUIA_OBLIGATORIA} ${hasta}`, boton: empezo ? 'Seguir' : 'Empezar', accion: 'pantallaGuiaNinera()' };
}

/* ---- Tarjeta del inicio ---- */

// Se pide sin esperar a pintar el resto del inicio. Sin migrar o si la lectura falla no aparece nada: la
// pantalla de arriba no depende de esto.
async function cargarTarjetaGuia(){
  try{
    if(guiaNineraSinMigrar) return;
    let e;
    try{
      e = await cargarEstadoGuia();
    }catch(err){
      console.error('[guía] al leer', err);
      return;
    }
    const cont = document.getElementById('inicio-guia');
    const aviso = avisoGuiaNinera(e);
    if(!cont || !cont.isConnected) return;
    if(!aviso) return;
    cont.innerHTML = `<section class="tarjeta-guia" role="status">
      <h2>${escaparHtml(aviso.titulo)}</h2>
      <p>${escaparHtml(aviso.texto)}</p>
      <button type="button" class="btn primary ancho" onclick="${aviso.accion}">${escaparHtml(aviso.boton)}</button>
    </section>`;
  }finally{
    // Marca de que la carga terminó (con tarjeta o sin ella): los tests esperan esto.
    const cont = document.getElementById('inicio-guia');
    if(cont) cont.setAttribute('data-cargada', '1');
    // Sin la migración de la guía, la barra de abajo saca la pestaña Guía.
    if(guiaNineraSinMigrar) actualizarBarraNinera();
  }
}

/* ---- Pantallas (todas en #guia) ---- */

function cabeceraGuia(titulo, volver, nombre){
  return `${htmlArribaNinera(titulo, volver, nombre)}${vistaPreviaGuia ? `<div class="guia-vista-previa" role="note">
      <p><b>Así la ve una niñera.</b> Es una prueba: no se guarda nada.</p>
      <a href="../">Volver al panel</a>
    </div>` : ''}`;
}

// Carga el contenido y el estado; si algo falla, avisa y vuelve al inicio. Devuelve { guia, e } o null (también si
// mientras cargaba se abrió otra pantalla).
async function cargarGuiaParaPantalla(){
  const vigente = tomarTurnoNinera();
  let guia, e;
  try{
    [guia, e] = await Promise.all([cargarContenidoGuia(), cargarEstadoGuia()]);
  }catch(err){
    console.error('[guía] al abrir', err);
    if(!vigente()) return null;
    if(vistaPreviaGuia){ mostrarErrorNinera('No pudimos abrir la guía.', 'Revisa tu conexión a internet y vuelve a intentar.'); return null; }
    // Se queda en la guía: en una emergencia sin señal, los teléfonos tienen que estar (28/12/2026: volvía al inicio).
    marcarRuta('#guia');
    pintar(`<main class="pantalla pantalla-guia">
      ${cabeceraGuia('Guía')}
      ${htmlUrgenciaGuia()}
      <p class="vacio" role="alert">${escaparHtml(FALLA_ABRIR_GUIA)}</p>
      <button type="button" class="btn primary ancho reintentar" onclick="pantallaGuiaNinera()">Reintentar</button>
    </main>`);
    return null;
  }
  if(!vigente()) return null;
  if(!e){ await renderInicio(); return null; }
  e.version_nueva = !!(e.firma_vigente && e.version_firma !== guia.version);
  return { guia, e };
}

// El índice, por grupo ("Antes de ir", "Por edad", "Necesidades especiales").
async function pantallaGuiaNinera(){
  // Enseguida, antes de leer (26/12/2026): con internet lenta, tocar la pestaña parecía no hacer nada.
  marcarRuta('#guia');
  pintar(`<main class="pantalla pantalla-guia">
    ${cabeceraGuia('Guía')}
    ${vistaPreviaGuia ? '' : htmlUrgenciaGuia()}
    <p class="vacio">Cargando…</p>
  </main>`);
  const cargada = await cargarGuiaParaPantalla();
  if(!cargada) return;
  const { guia, e } = cargada;
  const aviso = avisoGuiaNinera(e);
  const grupos = [];
  guia.modulos.forEach(m => {
    let g = grupos.find(x => x.nombre === m.grupo);
    if(!g){ g = { nombre: m.grupo, modulos: [] }; grupos.push(g); }
    g.modulos.push(m);
  });
  pintar(`<main class="pantalla pantalla-guia">
    ${cabeceraGuia('Guía')}
    ${aviso ? `<div class="guia-estado" role="status"><p><b>${escaparHtml(aviso.titulo)}.</b> ${escaparHtml(aviso.texto)}</p></div>` : `<p class="helper">${e.version_nueva && !e.completa ? 'Hay una versión nueva de la guía. Vuelve a leer Protocolos y RCP.' : 'Tu guía está al día.'}</p>`}
    ${htmlUrgenciaGuia()}
    ${grupos.map(g => `<section class="guia-grupo${g.nombre === GRUPO_EDADES_GUIA ? ' guia-edades' : ''}">
      <h2>${escaparHtml(g.nombre)}</h2>
      ${g.modulos.map((m, i) => `<button type="button" class="guia-modulo" data-modulo="${escaparHtml(m.id)}" onclick="pantallaModuloGuia(${argJs(m.id)})">
          ${g.nombre === GRUPO_EDADES_GUIA ? `<svg class="guia-edad-dibujo" viewBox="0 0 60 90" aria-hidden="true">${personaDia(30, 90, .55 + i * .11, COLORES_EDAD_GUIA[i % COLORES_EDAD_GUIA.length])}</svg>` : ''}<span class="guia-modulo-nombre">${escaparHtml(m.nombre)}${m.obligatorio ? ' <span class="guia-obligatorio">Obligatorio</span>' : ''}</span>
          <span class="guia-modulo-detalle">${escaparHtml(detalleModuloGuia(m))}</span>
          <span class="guia-modulo-avance${moduloTerminadoGuia(m, e) ? ' listo' : ''}">${escaparHtml(avanceModuloGuia(m, e))}</span>
        </button>`).join('')}
    </section>`).join('')}
    ${e.completa && !e.firma_vigente ? '<button type="button" class="btn primary ancho" onclick="pantallaFirmaGuia()">Firmar la guía</button>' : ''}
    ${vistaPreviaGuia && !e.completa && !e.firma_vigente ? '<button type="button" class="btn ghost ancho" onclick="saltarAFirmaVistaPrevia()">Probar la firma sin leer todo</button>' : ''}
  </main>`);
}

// Las edades van en mosaico, con una figura que crece (maqueta docs/maquetas/apps/). El dibujo es decoración.
const GRUPO_EDADES_GUIA = 'Por edad';
const COLORES_EDAD_GUIA = ['#DF8386', '#757CBB', '#D9964A', '#5E9A75', '#B8555A', '#565DA6'];

// "0 a 3 meses" o, en los obligatorios, de qué trata ("Qué hacer si pasa algo"): ahí adentro ya lo dice la descripción.
function detalleModuloGuia(m){
  return m.edad.charAt(0).toUpperCase() + m.edad.slice(1);
}

// En una emergencia no se busca una lección: primero los teléfonos.
function htmlUrgenciaGuia(){
  return `<button type="button" class="guia-urgencia" aria-haspopup="dialog" onclick="abrirUrgenciaGuia()">
      ${iconoNinera(ICONO_AYUDA_DIA)}
      <span><b>Es una emergencia</b>911 e intoxicaciones</span></button>
    <button type="button" class="btn ghost ancho guia-que-hacer" onclick="pantallaLeccionGuia('auxilios', 'x3')">Qué hacer y a quién avisar</button>`;
}
// En la guía, solo los dos teléfonos (Paulina, 28/12/2026). conChat: desde la tarjeta del día, con el sitting en curso,
// también qué hacer y escribirle al equipo.
function abrirUrgenciaGuia({ conChat = false } = {}){
  abrirModalNinera(`<h2 class="modal-titulo">${conChat ? 'Necesito ayuda' : 'Es una emergencia'}</h2>
    <div class="hoja-opciones">
      <a class="btn llamar ancho" href="tel:911">Llamar al 911</a>
      <a class="btn llamar-ciat ancho" href="tel:1722">Intoxicaciones, CIAT: 1722</a>
      ${conChat ? `<button type="button" class="btn ghost ancho" onclick="cerrarModalNinera(); pantallaLeccionGuia('auxilios', 'x3')">Qué hacer y a quién avisar</button>
      <button type="button" class="btn ghost ancho" onclick="cerrarModalNinera(); irA('#chat')">Escribirle al equipo</button>` : ''}
    </div>
    ${conChat ? '<p class="helper">Emergencia móvil: la de la familia, anotada en la ficha.</p>' : ''}`, { hoja: true });
}

// Solo en la vista del panel: da por leído lo obligatorio, para ver la firma sin pasar por las 20 lecciones.
async function saltarAFirmaVistaPrevia(){
  const cargada = await cargarGuiaParaPantalla();
  if(!cargada || !vistaPreviaGuia) return;
  cargada.guia.modulos.filter(m => m.obligatorio).forEach(m => {
    m.lecciones.forEach(l => vistaPreviaGuia.leidas.add(l.id));
    vistaPreviaGuia.aprobados.add(m.id);
  });
  return pantallaFirmaGuia();
}

async function pantallaModuloGuia(moduloId){
  const cargada = await cargarGuiaParaPantalla();
  if(!cargada) return;
  const { guia, e } = cargada;
  const m = guia.modulos.find(x => x.id === moduloId);
  if(!m) return pantallaGuiaNinera();
  const leidas = leidasGuia(m, e);
  const aprobado = repasoAprobadoGuia(m, e);
  marcarRuta('#guia');
  pintar(`<main class="pantalla pantalla-guia">
    ${cabeceraGuia(m.nombre, 'pantallaGuiaNinera()', 'Volver a la guía')}
    ${m.obligatorio && m.intro ? '' : `<p class="helper">${escaparHtml(detalleModuloGuia(m))}</p>`}
    ${m.intro ? `<p>${escaparHtml(m.intro)}</p>` : ''}
    <div class="guia-lecciones">
      ${m.lecciones.map((l, i) => `<button type="button" class="guia-leccion-fila" data-leccion="${escaparHtml(l.id)}" onclick="pantallaLeccionGuia(${argJs(m.id)}, ${argJs(l.id)})">
        <span class="guia-leccion-num">${leidas.has(l.id) ? '✓' : i + 1}</span>
        <span><b>${escaparHtml(l.titulo)}</b>${l.subtitulo ? `<small>${escaparHtml(l.subtitulo)}</small>` : ''}</span>
      </button>`).join('')}
    </div>
    ${m.repaso.length ? `<button type="button" class="btn ${aprobado ? 'ghost' : 'primary'} ancho" onclick="pantallaRepasoGuia(${argJs(m.id)})">${aprobado ? '✓ Repaso aprobado (hacerlo de nuevo)' : 'Hacer el repaso'}</button>` : ''}
  </main>`);
}

// "Lección 2 de 6" y la barra del repaso: cuánto falta del módulo, a la vista en cada lección.
function htmlAvanceLeccionGuia(m, l){
  const i = m.lecciones.indexOf(l);
  return `<p class="helper guia-repaso-paso">Lección ${i + 1} de ${m.lecciones.length}</p>
    <div class="guia-progreso" aria-hidden="true">${m.lecciones.map((_, k) => `<i${k <= i ? ' class="ok"' : ''}></i>`).join('')}</div>`;
}

// El HTML de la lección es contenido del repo (la guía), no datos de nadie: va con innerHTML (decisiones 8). Las de
// actividades traen sus juegos (`juegos`, juegos.js) debajo del texto, como el original. Con sittingId (abierta desde
// "Para este sitting", etapa 12) vuelve ahí y queda en su ruta.
async function pantallaLeccionGuia(moduloId, leccionId, { sittingId } = {}){
  let guia;
  try{
    guia = await cargarContenidoGuia();
  }catch(err){
    console.error('[guía] al abrir la lección', err);
    toast(FALLA_ABRIR_GUIA, 'bad');
    return;
  }
  const m = guia.modulos.find(x => x.id === moduloId);
  const l = m && m.lecciones.find(x => x.id === leccionId);
  if(!l) return sittingId ? pantallaParaSitting(sittingId) : pantallaGuiaNinera();
  marcarRuta(sittingId ? `#sitting/${sittingId}/guia` : '#guia');
  const desde = sittingId ? `, ${argJs(sittingId)}` : '';
  pintar(`<main class="pantalla pantalla-guia">
    ${sittingId ? cabeceraGuia(l.titulo, `pantallaParaSitting(${argJs(sittingId)})`, 'Volver a Para este sitting')
      : cabeceraGuia(l.titulo, `pantallaModuloGuia(${argJs(m.id)})`, `Volver a ${m.nombre}`)}
    ${sittingId ? '' : htmlAvanceLeccionGuia(m, l)}
    ${sittingId ? `<p class="helper guia-desde-sitting">${escaparHtml(m.nombre)}, ${escaparHtml(m.edad)}</p>` : ''}
    ${l.subtitulo ? `<p class="helper">${escaparHtml(l.subtitulo)}</p>` : ''}
    <article class="guia-leccion" id="guia-leccion"></article>
    <div id="guia-kit"></div>
    <p class="error-form" id="guia-error" role="alert"></p>
    <button type="button" class="btn primary ancho" onclick="conGuardado(this, ()=>marcarLeidaGuia(${argJs(m.id)}, ${argJs(l.id)}${desde}))">Ya lo leí</button>
  </main>`);
  document.getElementById('guia-leccion').innerHTML = l.html;
  montarKitJuegos(document.getElementById('guia-kit'), l.juegos);
  window.scrollTo(0, 0);
}

// Anota la lección y sigue con la próxima del módulo (o vuelve al módulo si era la última); abierta desde "Para este
// sitting" (sittingId), vuelve ahí. Si falla, el aviso queda arriba del botón para reintentar. El aviso no se borra al
// empezar: si se borrara, la pantalla subiría y un segundo toque rápido caería en "Volver" (02/11/2026, lo encontró
// el test del doble toque).
async function marcarLeidaGuia(moduloId, leccionId, sittingId){
  const vigente = tomarTurnoNinera();
  const aviso = document.getElementById('guia-error');
  let guia;
  try{
    guia = await cargarContenidoGuia();
    await guardarEnGuia('ninera_marcar_leida', { p_leccion_id: leccionId, p_version: guia.version });
  }catch(err){
    console.error('[guía] al marcar leída', err);
    avisarFallaGuardadoNinera(vigente, aviso, /no_autorizada/.test(err?.message || '') ? CUENTA_NO_ACTIVA : FALLA_GUARDAR_GUIA);
    return;
  }
  if(!vigente()) return; // se fue a otra pantalla mientras guardaba: ya quedó anotada
  avisarCambioBajoElDedo(); // la próxima lección trae su "Ya lo leí" en el mismo lugar
  if(sittingId) return pantallaParaSitting(sittingId);
  const m = guia.modulos.find(x => x.id === moduloId);
  const i = m.lecciones.findIndex(x => x.id === leccionId);
  if(i >= 0 && i < m.lecciones.length - 1) return pantallaLeccionGuia(moduloId, m.lecciones[i + 1].id);
  return pantallaModuloGuia(moduloId);
}

/* ---- Repaso (rediseño, 27/12/2026) ----
   Una pregunta por pantalla, con la barra de progreso. Se sigue recién con la correcta (todas bien para aprobarlo),
   con reintentos libres y la explicación al instante (decisiones 4.6). */

async function pantallaRepasoGuia(moduloId){
  let guia;
  try{
    guia = await cargarContenidoGuia();
  }catch(err){
    console.error('[guía] al abrir el repaso', err);
    toast(FALLA_ABRIR_GUIA, 'bad');
    return;
  }
  const m = guia.modulos.find(x => x.id === moduloId);
  if(!m || !m.repaso.length) return pantallaGuiaNinera();
  repasoGuia = { modulo: m, i: 0 };
  marcarRuta('#guia');
  pintarPreguntaGuia();
}

function pintarPreguntaGuia(){
  const { modulo: m, i } = repasoGuia;
  const r = m.repaso[i], total = m.repaso.length, ultima = i === total - 1;
  const seguir = ultima
    ? `<button type="button" class="btn primary ancho" id="guia-seguir-repaso" disabled onclick="conGuardado(this, ()=>aprobarRepasoGuia())">Terminar el repaso</button>`
    : '<button type="button" class="btn primary ancho" id="guia-seguir-repaso" disabled onclick="siguientePreguntaGuia()">Siguiente pregunta</button>';
  pintar(`<main class="pantalla pantalla-guia">
    ${cabeceraGuia(`Repaso: ${m.nombre}`, `pantallaModuloGuia(${argJs(m.id)})`, `Volver a ${m.nombre}`)}
    <p class="helper guia-repaso-paso">Pregunta ${i + 1} de ${total}</p>
    <div class="guia-progreso" aria-hidden="true">${m.repaso.map((_, k) => `<i${k <= i ? ' class="ok"' : ''}></i>`).join('')}</div>
    <section class="guia-pregunta" data-pregunta="${i}" aria-labelledby="guia-pregunta-titulo">
      <h2 id="guia-pregunta-titulo" tabindex="-1">${escaparHtml(r.q)}</h2>
      ${r.o.map((op, j) => `<button type="button" class="guia-opcion" aria-pressed="false" data-opcion="${j}" onclick="responderRepasoGuia(${j})">${escaparHtml(op)}</button>`).join('')}
      <p class="guia-explicacion" id="guia-explicacion" aria-live="polite"></p>
    </section>
    <p class="error-form" id="guia-error" role="alert"></p>
    ${seguir}
  </main>`);
}

function siguientePreguntaGuia(){
  if(!repasoGuia || repasoGuia.i >= repasoGuia.modulo.repaso.length - 1) return;
  repasoGuia.i++;
  pintarPreguntaGuia();
  avisarCambioBajoElDedo(); // donde estaba "Siguiente pregunta" puede haber quedado una opción de la que sigue
  document.getElementById('guia-pregunta-titulo').focus({ preventScroll: true }); // el lector de pantalla lee la nueva
}

function responderRepasoGuia(j){
  const r = repasoGuia && repasoGuia.modulo.repaso[repasoGuia.i];
  const seguir = document.getElementById('guia-seguir-repaso');
  if(!r || !seguir || seguir.dataset.guardando) return;
  const bien = j === r.a;
  document.querySelectorAll('.guia-pregunta .guia-opcion').forEach((b, k) => {
    b.setAttribute('aria-pressed', String(k === j));
    b.classList.toggle('bien', k === j && bien);
    b.classList.toggle('mal', k === j && !bien);
  });
  const exp = document.getElementById('guia-explicacion');
  exp.className = 'guia-explicacion ' + (bien ? 'bien' : 'mal');
  exp.innerHTML = `<b>${bien ? 'Bien.' : 'No es esa.'}</b> ${escaparHtml(r.e)}`;
  seguir.disabled = !bien;
}

async function aprobarRepasoGuia(){
  const moduloId = repasoGuia.modulo.id;
  const vigente = tomarTurnoNinera();
  const aviso = document.getElementById('guia-error'); // no se borra al empezar (ver marcarLeidaGuia)
  try{
    const guia = await cargarContenidoGuia();
    await guardarEnGuia('ninera_aprobar_repaso', { p_modulo_id: moduloId, p_version: guia.version });
  }catch(err){
    console.error('[guía] al aprobar el repaso', err);
    avisarFallaGuardadoNinera(vigente, aviso, /no_autorizada/.test(err?.message || '') ? CUENTA_NO_ACTIVA : FALLA_GUARDAR_GUIA);
    return;
  }
  toast('¡Repaso aprobado!');
  if(!vigente()) return; // ya se fue a otra pantalla
  const e = await cargarEstadoGuia().catch(() => null);
  if(!vigente()) return;
  // Con Protocolos y RCP terminados, directo a firmar.
  if(e && e.completa && !e.firma_vigente) return pantallaFirmaGuia();
  return pantallaModuloGuia(moduloId);
}

/* ---- Firma anual (decisiones 4.7): la declaración, el nombre tipeado y la firma dibujada con el dedo ---- */

async function pantallaFirmaGuia(){
  const cargada = await cargarGuiaParaPantalla();
  if(!cargada) return;
  const { e } = cargada;
  if(e.firma_vigente || !e.completa) return pantallaGuiaNinera();
  firmaTrazada = false;
  marcarRuta('#guia');
  // La firma va sola, sin la barra de abajo (rediseño, 23/11/2026): el lienzo necesita todo el alto.
  ocultarBarraNinera();
  pintar(`<main class="pantalla pantalla-guia">
    ${cabeceraGuia('Firma de la guía', 'pantallaGuiaNinera()', 'Volver a la guía')}
    <p class="helper">Una vez por año confirmas que leíste Protocolos y RCP.</p>
    <label class="chk guia-declaracion"><input type="checkbox" id="firma-declaracion"> ${escaparHtml(DECLARACION_FIRMA)}</label>
    <div class="field">
      <label for="firma-nombre">Tu nombre completo</label>
      <input type="text" id="firma-nombre" maxlength="120" autocomplete="name">
    </div>
    <div class="field">
      <label for="firma-lienzo">Firma con el dedo</label>
      <canvas id="firma-lienzo" class="firma-lienzo" aria-label="Espacio para firmar"></canvas>
      <button type="button" class="link-boton" onclick="borrarFirmaGuia()">Borrar la firma</button>
    </div>
    <p class="error-form" id="guia-error" role="alert"></p>
    <button type="button" class="btn primary ancho" onclick="conGuardado(this, ()=>firmarGuia())">Firmar</button>
  </main>`);
  prepararLienzoFirma();
}

// El lienzo con el tamaño real en el celular (más nítido) y fondo blanco. Dibuja con el dedo o el mouse.
function prepararLienzoFirma(){
  const lienzo = document.getElementById('firma-lienzo');
  if(!lienzo) return;
  const escala = Math.min(window.devicePixelRatio || 1, 2);
  lienzo.width = Math.round((lienzo.clientWidth || 300) * escala);
  lienzo.height = Math.round((lienzo.clientHeight || 180) * escala);
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.strokeStyle = '#1c1c28';
  ctx.lineWidth = 2.5 * escala;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let dibujando = false;
  const punto = ev => {
    const r = lienzo.getBoundingClientRect();
    return [(ev.clientX - r.left) * lienzo.width / r.width, (ev.clientY - r.top) * lienzo.height / r.height];
  };
  lienzo.addEventListener('pointerdown', ev => {
    dibujando = true;
    lienzo.setPointerCapture?.(ev.pointerId);
    const [x, y] = punto(ev);
    ctx.beginPath();
    ctx.moveTo(x, y);
  });
  lienzo.addEventListener('pointermove', ev => {
    if(!dibujando) return;
    const [x, y] = punto(ev);
    ctx.lineTo(x, y);
    ctx.stroke();
    firmaTrazada = true;
  });
  const soltar = () => { dibujando = false; };
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);
}

function borrarFirmaGuia(){
  const lienzo = document.getElementById('firma-lienzo');
  if(!lienzo) return;
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  firmaTrazada = false;
}

// Primero la imagen (a firmas/<su id>/<hoy>.png: la única ruta que la base le deja usar) y después la firma.
// Si algo falla, el aviso queda arriba del botón y lo escrito y dibujado siguen ahí para reintentar (la imagen
// del mismo día se pisa, nunca quedan sueltas).
async function firmarGuia(){
  const aviso = document.getElementById('guia-error');
  const lienzo = document.getElementById('firma-lienzo');
  if(!aviso || !lienzo) return; // el aviso no se borra al empezar (ver marcarLeidaGuia)
  const nombre = (document.getElementById('firma-nombre').value || '').replace(/\s+/g, ' ').trim();
  if(!document.getElementById('firma-declaracion').checked){ aviso.textContent = 'Marca la casilla para confirmar que leíste la guía.'; return; }
  if(nombre.length < 3){ aviso.textContent = 'Escribe tu nombre completo.'; return; }
  if(!firmaTrazada){ aviso.textContent = 'Firma con el dedo en el recuadro.'; return; }
  const vigente = tomarTurnoNinera();
  let guia;
  try{
    guia = await cargarContenidoGuia();
  }catch(err){
    console.error('[guía] al firmar', err);
    aviso.textContent = FALLA_GUARDAR_GUIA;
    return;
  }
  const blob = await new Promise(ok => lienzo.toBlob(ok, 'image/png'));
  if(!blob){ aviso.textContent = FALLA_SUBIR_FIRMA; return; }
  try{
    await guardarImagenFirma(blob);
  }catch(err){
    console.error('[guía] al subir la firma', err);
    avisarFallaGuardadoNinera(vigente, aviso, FALLA_SUBIR_FIRMA);
    return;
  }
  try{
    await guardarEnGuia('ninera_firmar_guia', { p_nombre: nombre, p_version: guia.version });
  }catch(err){
    console.error('[guía] al guardar la firma', err);
    const motivo = err?.message || '';
    avisarFallaGuardadoNinera(vigente, aviso, /no_autorizada/.test(motivo) ? CUENTA_NO_ACTIVA
      : /guia_incompleta/.test(motivo) ? 'Te falta terminar Protocolos y RCP antes de firmar.'
      : /nombre_invalido/.test(motivo) ? 'Escribe tu nombre completo.'
      : FALLA_GUARDAR_GUIA);
    return;
  }
  await terminarGuardadoNinera(vigente, '¡Listo! Ya puedes recibir pedidos.', '#guia', pantallaGuiaFirmada);
}
function pantallaGuiaFirmada(){
  marcarRuta('#guia');
  pintar(`<main class="pantalla pantalla-guia">
    ${cabeceraGuia(vistaPreviaGuia ? 'Así termina la firma' : '¡Listo! Ya puedes recibir pedidos.')}
    <p>Esta guía no reemplaza un curso presencial de RCP: si hiciste uno, cárgalo en tu perfil.</p>
    ${vistaPreviaGuia
      ? '<button type="button" class="btn primary ancho" onclick="pantallaGuiaNinera()">Volver a la guía</button>'
      : `<button type="button" class="btn primary ancho" onclick="irA('#perfil')">Ir a Perfil</button>
    <button type="button" class="link-boton" onclick="renderInicio()">Volver al inicio</button>`}
  </main>`);
}
