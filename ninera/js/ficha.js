// App de niñeras (fase 1, etapa 8, 02/11/2026): la ficha de la familia y los cambios de horario (decisiones.md 6.5,
// textos.md 5). Textos en "tú".
// - La ficha: desde la tarjeta del día ("Ficha de la familia", #sitting/<id>/ficha), opcional, se repasa con los
//   padres antes de que se vayan. La arma la primera niñera (Paulina, 28/12/2026): si la familia no tiene, se abre sola
//   al marcar "Ya llegué", con los chicos primero (cuántos, nombre, edad y alergias). A la siguiente le llega completa,
//   con las partes cerradas y su resumen, sin decir de quién: solo cambia lo que haga falta. La base la guarda por
//   sitting (ninera_guardar_ficha_familia): lo que escribe la niñera nunca pisa la ficha de la familia del panel. Se ve
//   desde que queda confirmada hasta que cierra su sitting, o 3 horas después del fin (ninera_ficha_familia decide).
// - Los chicos se guardan como texto en los mismos campos de siempre, un renglón por chico ("Sofía, 3 años" en chicos,
//   "Sofía: maní" en alergias): el panel los lee igual. Lo que no se entiende así (una ficha vieja) queda como texto.
// - Los cambios de horario: una tarjeta por cada uno sin responder ("Ok" / "A esa hora no puedo",
//   ninera_responder_cambio), arriba del inicio. #cambio/<id> es el link del aviso. "No puedo" le avisa al equipo
//   (lo manda la base); el registro no cambia: decide una admin.
// Con la base sin la migración de la etapa 8 (las RPC dan 404 PGRST202): ni tarjeta de cambios ni ficha.

let etapa8NineraSinMigrar = false;
// Los cambios de la última lectura (la ruta #cambio/<id> los busca por id).
let cambiosNinera = [];
// La lectura de los cambios en curso: #cambio/<id> la espera antes de buscar.
let cargaCambiosNinera = Promise.resolve();

const FALLA_CARGAR_FICHA = 'No pudimos cargar la ficha de la familia. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_GUARDAR_FICHA = 'No pudimos guardar la ficha. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_CARGAR_CAMBIOS = 'No pudimos cargar los cambios de tus sittings. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_RESPONDER_CAMBIO = 'No pudimos enviar tu respuesta. Revisa tu conexión a internet y vuelve a intentar.';
const CAMBIO_NO_PENDIENTE = 'Este cambio ya no está pendiente.';
const SITTING_FUERA_DEL_DIA = 'Este sitting ya no está en tu día. Si algo no está bien, escríbenos por el chat.';

// Sin la migración: lo que ya está en pantalla de la etapa 8 se va (el botón de la ficha en la tarjeta del día).
function marcarEtapa8SinMigrar(){
  etapa8NineraSinMigrar = true;
  refrescarTarjetasDia();
}

/* ---- La ficha de la familia ---- */

// { datos, actualizada_en, es_de_este_sitting } o null (sin ficha, o no le corresponde verla). Un error tira.
async function leerFichaFamiliaNinera(sittingId){
  const { data, error } = await sbn.rpc('ninera_ficha_familia', { p_sitting_id: sittingId });
  if(error){
    if(error.code === 'PGRST202'){ marcarEtapa8SinMigrar(); return null; }
    throw error;
  }
  const fila = Array.isArray(data) ? data[0] : data;
  return fila && fila.datos && typeof fila.datos === 'object' ? fila : null;
}

// El acceso debajo de la tarjeta del día (dia.js): es opcional.
function htmlBotonFichaDia(s){
  if(etapa8NineraSinMigrar) return '';
  return htmlAtajoDia('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>', 'Ficha de la familia',
    `pantallaFichaFamilia(${argJs(s.id)})`);
}

// Al marcar "Ya llegué" (dia.js): si nadie armó la ficha de esta familia, se abre sola. Si ya está, no se la hace repetir.
// Es una ayuda: si no se puede leer, o ya se fue a otra pantalla, no molesta (el botón de la ficha sigue en la tarjeta).
async function proponerFichaAlLlegar(id){
  const s = diaNinera.find(x => x.id === id);
  const r = sittingsNineraCargados.find(x => x.id === id);
  if(!s || s.tipo === 'traslado' || etapa8NineraSinMigrar || !sittingALaVistaNinera(s)) return;
  // Una familia escrita a mano en el panel (sin zona, chicos ni dirección) no tiene dónde guardarla.
  if(!s.zona && !r?.chicos && !r?.direccion) return;
  let ficha;
  try{ ficha = await leerFichaFamiliaNinera(id); }
  catch(err){ console.error('[ficha] al llegar', err); return; }
  if(ficha || etapa8NineraSinMigrar || rutaActual() !== '#inicio' || document.getElementById('modal-ninera')) return;
  await pantallaFichaFamilia(id, { alLlegar: true });
}

/* ---- Los chicos de la ficha, uno por uno ---- */

const MAXIMO_CHICOS_FICHA = 10;
const SIN_NOMBRE_FICHA = /^Chico \d+$/, SIN_EDAD_FICHA = 'sin edad';
// Los de la ficha abierta: [{ nombre, edad, unidad, alergias }]. Los que se sacan con "−" quedan al final por si fue sin querer.
let chicosFicha = [];
let cuantosChicosFicha = 0;

// Los nombres como se guardan: sin nombre, "Chico 2"; dos iguales, "Sofi" y "Sofi 2", así una alergia nunca es de la otra.
function nombresChicosFicha(chicos){
  const usados = [];
  chicos.forEach((c, i) => {
    const base = c.nombre.replace(/[\s,:.]+/g, ' ').trim() || `Chico ${i + 1}`;
    let nombre = base;
    for(let n = 2; usados.includes(nombre); n++) nombre = `${base} ${n}`;
    usados.push(nombre);
  });
  return usados;
}
function edadChicoFicha(c){
  const n = parseInt(c.edad, 10);
  return Number.isFinite(n) ? `${n} ${c.unidad === 'meses' ? (n === 1 ? 'mes' : 'meses') : (n === 1 ? 'año' : 'años')}` : '';
}
// Uno solo y vacío es que todavía no escribió nada; con dos o más, cuántos son ya es un dato.
function textoChicosFicha(chicos){
  if(chicos.length === 1 && !chicos[0].nombre.trim() && !edadChicoFicha(chicos[0]) && !chicos[0].alergias.trim()) return '';
  const nombres = nombresChicosFicha(chicos);
  return chicos.map((c, i) => `${nombres[i]}, ${edadChicoFicha(c) || SIN_EDAD_FICHA}`).join('\n');
}
function textoAlergiasFicha(chicos){
  const nombres = nombresChicosFicha(chicos);
  return chicos.map((c, i) => c.alergias.trim() ? `${nombres[i]}: ${c.alergias.replace(/\s+/g, ' ').trim()}` : '').filter(Boolean).join('\n');
}
// Del texto a los chicos. null si algún renglón no es "nombre, edad": ahí se deja el texto tal cual, sin adivinar ("Juana, 4
// años. Alergia al maní." no son dos chicos).
function leerChicosFicha(texto){
  const renglones = String(texto || '').split(/\n|\.(?=\s|$)/).map(t => t.trim()).filter(Boolean);
  if(!renglones.length || renglones.length > MAXIMO_CHICOS_FICHA) return null;
  const chicos = renglones.map(t => {
    const m = /^([^,:]{1,60}), ?(?:(\d{1,2}) (años?|mes|meses)|sin edad)$/.exec(t);
    return m && { nombre: SIN_NOMBRE_FICHA.test(m[1]) ? '' : m[1].trim(), edad: m[2] || '', unidad: /^mes/.test(m[3] || '') ? 'meses' : 'años', alergias: '' };
  });
  const nombres = chicos.filter(c => c && c.nombre).map(c => c.nombre);
  return chicos.includes(null) || new Set(nombres).size !== nombres.length ? null : chicos;
}
// Reparte las alergias entre los chicos. false si algún renglón no es de uno de ellos: una alergia nunca se pierde.
function repartirAlergiasFicha(texto, chicos){
  const nombres = nombresChicosFicha(chicos), alergias = chicos.map(() => '');
  for(const t of String(texto || '').split('\n').map(x => x.trim()).filter(Boolean)){
    const corte = t.indexOf(': ');
    const i = corte < 0 ? -1 : nombres.indexOf(t.slice(0, corte));
    if(i < 0 || alergias[i]) return false;
    alergias[i] = t.slice(corte + 2);
  }
  chicos.forEach((c, i) => { c.alergias = alergias[i]; });
  return true;
}
// Las edades que ya sabemos del sitting (ninera_mis_sittings), para no volver a preguntarlas.
function chicosDelSittingFicha(r){
  return [
    ...(r?.edades_meses || []).map(m => m < 24 ? { edad: String(m), unidad: 'meses' } : { edad: String(Math.floor(m / 12)), unidad: 'años' }),
    ...(r?.edades_anios || []).map(a => ({ edad: String(a), unidad: 'años' })),
  ].slice(0, MAXIMO_CHICOS_FICHA).map(c => ({ nombre: '', alergias: '', ...c }));
}

// Arma los chicos desde los dos textos (al abrir, y al volver un borrador). Lo que no se entiende queda como cuadro de texto.
function armarChicosFicha(porDefecto = []){
  const texto = document.getElementById('ficha-chicos'), alergias = document.getElementById('ficha-alergias');
  const chicos = texto.value.trim() ? leerChicosFicha(texto.value) : porDefecto.length ? porDefecto : [{ nombre: '', edad: '', unidad: 'años', alergias: '' }];
  const repartidas = !!chicos && repartirAlergiasFicha(alergias.value, chicos);
  chicosFicha = chicos || [];
  cuantosChicosFicha = chicosFicha.length;
  const caja = document.getElementById('ficha-lista-chicos');
  caja.hidden = !chicos;
  caja.dataset.alergias = repartidas ? '1' : '';
  texto.closest('.field').hidden = !!chicos;
  alergias.closest('.field').hidden = repartidas;
  if(chicos) pintarChicosFicha();
}
function pintarChicosFicha(){
  const caja = document.getElementById('ficha-lista-chicos'), conAlergias = !!caja.dataset.alergias;
  caja.innerHTML = `<div class="ficha-cuantos" role="group" aria-label="Cuántos chicos hay">
      <span class="ficha-cuantos-titulo">¿Cuántos chicos hay?</span>
      <button type="button" aria-label="Uno menos" onclick="cambiarCuantosChicos(-1)"${cuantosChicosFicha <= 1 ? ' disabled' : ''}>−</button>
      <b aria-live="polite">${cuantosChicosFicha}</b>
      <button type="button" aria-label="Uno más" onclick="cambiarCuantosChicos(1)"${cuantosChicosFicha >= MAXIMO_CHICOS_FICHA ? ' disabled' : ''}>+</button>
    </div>
    ${chicosFicha.slice(0, cuantosChicosFicha).map((c, i) => `<div class="ficha-chico" role="group" aria-label="Chico ${i + 1}">
      <div class="field"><label for="chico-nombre-${i}">Nombre${cuantosChicosFicha > 1 ? ` del chico ${i + 1}` : ''}</label>
        <input type="text" id="chico-nombre-${i}" data-chico="${i}" data-dato="nombre" maxlength="40" autocomplete="off" value="${escaparHtml(c.nombre)}"></div>
      <div class="ficha-edad">
        <div class="field"><label for="chico-edad-${i}">Edad</label>
          <input type="text" inputmode="numeric" id="chico-edad-${i}" data-chico="${i}" data-dato="edad" maxlength="2" autocomplete="off" value="${escaparHtml(c.edad)}"></div>
        <div class="field"><label for="chico-unidad-${i}">Años o meses</label>
          <select id="chico-unidad-${i}" data-chico="${i}" data-dato="unidad">${['años', 'meses'].map(u => `<option${c.unidad === u ? ' selected' : ''}>${u}</option>`).join('')}</select></div>
      </div>
      ${conAlergias ? `<div class="field"><label for="chico-alergias-${i}">Alergias, y qué hacer si hay una reacción</label>
        <textarea id="chico-alergias-${i}" data-chico="${i}" data-dato="alergias" rows="2" maxlength="300" placeholder="Si no tiene: no tiene">${escaparHtml(c.alergias)}</textarea></div>` : ''}
    </div>`).join('')}`;
  pasarChicosFicha();
}
// De los chicos a los dos textos, que son lo que se guarda (y lo que cuida el borrador).
function pasarChicosFicha(){
  const caja = document.getElementById('ficha-lista-chicos');
  if(!caja || caja.hidden) return;
  const chicos = chicosFicha.slice(0, cuantosChicosFicha);
  document.getElementById('ficha-chicos').value = textoChicosFicha(chicos);
  if(caja.dataset.alergias) document.getElementById('ficha-alergias').value = textoAlergiasFicha(chicos);
}
function cambiarCuantosChicos(cuanto){
  cuantosChicosFicha = Math.min(MAXIMO_CHICOS_FICHA, Math.max(1, cuantosChicosFicha + cuanto));
  while(chicosFicha.length < cuantosChicosFicha) chicosFicha.push({ nombre: '', edad: '', unidad: 'años', alergias: '' });
  pintarChicosFicha();
  const caja = document.getElementById('ficha-lista-chicos');
  caja.dispatchEvent(new Event('input', { bubbles: true })); // el borrador y el resumen
  // El botón se volvió a pintar: el foco sigue en el mismo (o en el otro, si quedó apagado).
  const [menos, mas] = caja.querySelectorAll('.ficha-cuantos button');
  (cuanto < 0 ? (menos.disabled ? mas : menos) : (mas.disabled ? menos : mas)).focus({ preventScroll: true });
}

/* ---- La pantalla ---- */

// Lo que dice cada parte cerrada: lo que ya está cargado, o que falta.
function resumenParteFicha(campos){
  const valores = campos.map(c => {
    const v = document.getElementById(`ficha-${c.clave}`)?.value.trim();
    return v && c.clave === 'alergias' ? `Alergias: ${v}` : v;
  }).filter(Boolean);
  return valores.length ? valores.map(v => v.replace(/\s*\n\s*/g, ', ').replace(/\.$/, '')).join('. ') : 'Sin completar';
}
function pintarResumenesFicha(){
  GRUPOS_FICHA_FAMILIA.forEach(([, campos], i) => {
    const parte = document.getElementById(`ficha-parte-${i}`);
    if(parte) parte.querySelector('.ficha-resumen').textContent = resumenParteFicha(campos);
  });
}

// #sitting/<id>/ficha: el formulario, precargado. Las casillas son de lo que revisó ella en este sitting: solo se
// precargan de su propia ficha, nunca de la de otra niñera.
async function pantallaFichaFamilia(id, { alLlegar = false } = {}){
  marcarRuta(`#sitting/${id}/ficha`);
  const vigente = tomarTurnoNinera();
  // Con salida desde el principio: con internet colgada quedaba en "Cargando…" sin poder volver (28/12/2026).
  pintarMensajeNinera('Cargando la ficha…', '<button type="button" class="link-boton" onclick="renderInicio()">Volver</button>');
  let s, ficha;
  try{
    await cargarDiaNinera();
    s = diaNinera.find(x => x.id === id);
    ficha = s && !etapa8NineraSinMigrar ? await leerFichaFamiliaNinera(id) : null;
  }catch(err){
    console.error('[ficha] al abrir', err);
    if(!vigente()) return;
    pintarMensajeNinera(FALLA_CARGAR_FICHA, `<button type="button" class="btn primary ancho" onclick="pantallaFichaFamilia(${argJs(id)})">Reintentar</button>
      <button type="button" class="link-boton" onclick="renderInicio()">Volver</button>`);
    return;
  }
  if(!vigente()) return;
  if(diaNineraSinMigrar || etapa8NineraSinMigrar) return renderInicio();
  if(!s || !sittingALaVistaNinera(s)){
    pintarMensajeNinera(SITTING_FUERA_DEL_DIA, '<button type="button" class="btn primary ancho" onclick="renderInicio()">Volver al inicio</button>');
    return;
  }
  const datos = { ...(ficha ? ficha.datos : {}) };
  const propia = !!(ficha && ficha.es_de_este_sitting);
  const delSitting = sittingsNineraCargados.find(x => x.id === id);
  // La primera ficha de la familia ya sale con la dirección del sitting.
  if(!ficha && delSitting?.direccion) datos.direccion = delSitting.direccion;
  const campo = c => {
    const valor = typeof datos[c.clave] === 'string' ? datos[c.clave] : '';
    const idCampo = `ficha-${c.clave}`;
    const control = c.largo
      ? `<textarea id="${idCampo}" rows="2" maxlength="${LARGO_MAXIMO_FICHA}"${c.ayuda ? ` placeholder="${escaparHtml(c.ayuda)}"` : ''}>${escaparHtml(valor)}</textarea>`
      : `<input type="${c.tel ? 'tel' : 'text'}" id="${idCampo}" maxlength="${LARGO_MAXIMO_FICHA}" autocomplete="off" value="${escaparHtml(valor)}"${c.ayuda ? ` placeholder="${escaparHtml(c.ayuda)}"` : ''}>`;
    return `<div class="field"><label for="${idCampo}">${escaparHtml(c.etiqueta)}</label>${control}</div>`;
  };
  // Los chicos y las alergias, abiertos mientras falten; el resto se abre de a uno.
  const abierta = i => i === 0 && !(datos.chicos && datos.alergias);
  pintar(`<main class="pantalla pantalla-ficha">
    ${htmlArribaNinera('Ficha de la familia', 'renderInicio()')}
    ${ficha ? '' : `<h2 class="ficha-titulo">${alLlegar ? '¡Llegaste! Armemos la ficha' : 'Armemos la ficha'}</h2>`}
    <p class="helper">${ficha ? 'Repásala con los padres antes de que se vayan.' : 'Pregúntales a los padres antes de que se vayan. Empieza por los chicos: el resto, si hay tiempo. La próxima niñera ya la tiene hecha.'}${s.madre ? ` ${escaparHtml(textoFamiliaNinera(s.madre).replace(/\.$/, ''))}.` : ''}</p>
    ${ficha && !propia ? '<p class="aviso-info">La ficha ya está armada. Revisa con los padres que siga igual y toca solo lo que cambió.</p>' : ''}
    ${propia ? `<p class="aviso-info">Ya la guardaste a las ${escaparHtml(horaMvdNinera(Date.parse(ficha.actualizada_en)))}. Puedes corregirla hasta que cierres el sitting.</p>` : ''}
    <div class="ficha-partes">
    ${GRUPOS_FICHA_FAMILIA.map(([titulo, campos], i) => `<details class="ficha-parte" id="ficha-parte-${i}"${abierta(i) ? ' open' : ''}>
      <summary><span class="ficha-parte-titulo">${escaparHtml(titulo)}</span><span class="ficha-resumen"></span>${iconoNinera('<path d="m6 9 6 6 6-6"/>')}</summary>
      ${i === 0 ? '<div id="ficha-lista-chicos"></div>' : ''}
      ${campos.map(campo).join('')}
    </details>`).join('')}
    </div>
    <fieldset class="grupo">
      <legend>Antes de que se vayan los padres</legend>
      ${CASILLAS_FICHA_FAMILIA.map(([clave, texto]) => `<label class="chk"><input type="checkbox" id="ficha-${clave}"${propia && datos[clave] === true ? ' checked' : ''}> ${escaparHtml(texto)}</label>`).join('')}
    </fieldset>
    <p class="error-form" id="ficha-error" role="alert"></p>
    <button type="button" class="btn primary ancho" onclick="conGuardado(this, ()=>guardarFichaFamilia(${argJs(id)}))">${ficha && !propia ? 'Está todo bien, guardar' : 'Guardar la ficha'}</button>
    ${alLlegar ? '<button type="button" class="link-boton" onclick="renderInicio()">Más tarde</button>' : ''}
  </main>`);
  if(alLlegar) avisarCambioBajoElDedo();
  armarChicosFicha(propia ? [] : chicosDelSittingFicha(delSitting));
  document.getElementById('ficha-lista-chicos').addEventListener('input', ev => {
    const { chico, dato } = ev.target.dataset;
    if(dato) chicosFicha[chico][dato] = ev.target.value;
    pasarChicosFicha();
  });
  const alAbrir = leerCamposNinera(document.querySelector('main.pantalla'));
  cuidarLoEscritoNinera(`ficha:${id}`, () => {
    armarChicosFicha();
    // Lo que había quedado sin guardar, a la vista.
    GRUPOS_FICHA_FAMILIA.forEach(([, campos], i) => {
      if(campos.some(c => document.getElementById(`ficha-${c.clave}`).value !== alAbrir[`ficha-${c.clave}`])) document.getElementById(`ficha-parte-${i}`).open = true;
    });
  });
  pintarResumenesFicha();
  document.querySelector('.ficha-partes').addEventListener('input', pintarResumenesFicha);
}

function mensajeErrorFicha(err){
  const motivo = err?.message || '';
  if(/no_autorizada/.test(motivo)) return CUENTA_NO_ACTIVA;
  if(/texto_largo/.test(motivo)) return `Algún dato es demasiado largo: hasta ${LARGO_MAXIMO_FICHA.toLocaleString('es-UY')} caracteres.`;
  if(/no_existe/.test(motivo)) return SITTING_FUERA_DEL_DIA;
  return FALLA_GUARDAR_FICHA;
}

// Todos los campos van (los vacíos como texto vacío: la base no los guarda) y las casillas como true / false.
async function guardarFichaFamilia(id){
  const aviso = document.getElementById('ficha-error');
  const datos = {};
  CAMPOS_FICHA_FAMILIA.forEach(c => { datos[c.clave] = (document.getElementById(`ficha-${c.clave}`)?.value || '').trim(); });
  CASILLAS_FICHA_FAMILIA.forEach(([clave]) => { datos[clave] = !!document.getElementById(`ficha-${clave}`)?.checked; });
  const vigente = tomarTurnoNinera();
  try{
    const { error } = await sbn.rpc('ninera_guardar_ficha_familia', { p_sitting_id: id, p_datos: datos });
    if(error) throw error;
  }catch(err){
    console.error('[ficha] al guardar', err);
    avisarFallaGuardadoNinera(vigente, aviso, mensajeErrorFicha(err));
    return;
  }
  borrarBorradorNinera(`ficha:${id}`);
  const texto = '¡Gracias! La ficha quedó guardada.';
  await terminarGuardadoNinera(vigente, texto, '#inicio', () => pintarMensajeNinera(texto, '<button type="button" class="btn primary ancho" onclick="renderInicio()">Volver al inicio</button>'));
}

// En el detalle del sitting y en "¡Quedaste seleccionada!" (inicio.js): la ficha que le toca ver, sin las casillas.
// Llega después del modal; si mientras tanto se cerró o se abrió otro sitting, no pinta nada.
async function pintarFichaEnDetalle(sittingId){
  const cont = () => {
    const el = document.getElementById('detalle-ficha');
    return el && el.dataset.sitting === sittingId ? el : null;
  };
  if(etapa8NineraSinMigrar){ cont()?.remove(); return; }
  let ficha;
  try{
    ficha = await leerFichaFamiliaNinera(sittingId);
  }catch(err){
    console.error('[ficha] en el detalle', err);
    const el = cont();
    if(el) el.innerHTML = `<p class="helper">${escaparHtml(FALLA_CARGAR_FICHA)}</p>`;
    return;
  }
  const el = cont();
  if(!el) return;
  const lineas = ficha ? lineasFichaFamilia(ficha.datos) : [];
  if(!lineas.length){ el.remove(); return; }
  el.innerHTML = `<h3>Ficha de la familia</h3>
    ${lineas.map(l => `<p><span class="detalle-etiqueta">${escaparHtml(l.etiqueta)}:</span> ${escaparHtml(l.valor)}</p>`).join('')}`;
}

/* ---- Los cambios de horario ---- */

function horarioCambioNinera(c){
  if(!c.hora_inicio) return '';
  if(!c.hora_fin) return `a las ${horaCortaNinera(c.hora_inicio)}`;
  return `de ${horaCortaNinera(c.hora_inicio)} a ${horaCortaNinera(c.hora_fin)}${c.termina_dia_siguiente ? ' del día siguiente' : ''}`;
}
function textoCambioNinera(c){
  const horario = horarioCambioNinera(c);
  const dia = diaLargoNinera(c.desde);
  return c.es_fijo ? `Desde el ${dia}${horario ? `, ${horario}` : ''}.` : `${dia}${horario ? `, ${horario}` : ''}.`;
}
function htmlTarjetaCambio(c){
  const id = argJs(c.id);
  return `<section class="tarjeta-dia tarjeta-cambio" id="cambio-${escaparHtml(c.id)}">
    <h2>${c.tipo === 'traslado' ? (c.es_fijo ? 'Cambió el horario de tu fijo de traslados' : 'Cambió el horario de tu traslado')
      : (c.es_fijo ? 'Cambió el horario de tu fijo' : 'Cambió el horario de tu sitting')}</h2>
    <p class="dia-cuando">${escaparHtml(textoCambioNinera(c))}</p>
    ${c.madre ? `<p class="helper">${escaparHtml(textoFamiliaNinera(c.madre))}${c.zona && c.tipo !== 'traslado' ? `, en ${escaparHtml(c.zona)}` : ''}</p>` : ''}
    <div class="dia-botones">
      <button type="button" class="btn primary ancho" onclick="conGuardado(this, ()=>responderCambioNinera(${id}, true))">Ok</button>
      <button type="button" class="btn ghost ancho" onclick="conGuardado(this, ()=>responderCambioNinera(${id}, false))">A esa hora no puedo</button>
    </div>
    <p class="error-form dia-error" id="cambio-error-${escaparHtml(c.id)}" role="alert"></p>
  </section>`;
}

// La tarjeta del inicio: se pide sin esperar al resto. Si falla, lo dice con "Reintentar".
function cargarTarjetaCambios({ silencioso = false } = {}){
  cargaCambiosNinera = leerTarjetaCambios(silencioso);
  return cargaCambiosNinera;
}
let lecturaCambiosNinera = 0; // una respuesta vieja no revive un cambio que ya contestó
async function leerTarjetaCambios(silencioso){
  const lectura = ++lecturaCambiosNinera;
  if(!document.getElementById('inicio-cambios') || etapa8NineraSinMigrar) return;
  let filas;
  try{
    const { data, error } = await sbn.rpc('ninera_mis_cambios');
    if(error){
      if(error.code === 'PGRST202'){ marcarEtapa8SinMigrar(); return; }
      throw error;
    }
    filas = Array.isArray(data) ? data : [];
  }catch(err){
    console.error('[cambios] al leer', err);
    if(silencioso) return;
    const actual = document.getElementById('inicio-cambios');
    if(actual) actual.innerHTML = `<section class="tarjeta-dia falla-inicio">
      <p class="vacio">${escaparHtml(FALLA_CARGAR_CAMBIOS)}</p>
      <button type="button" class="btn ghost ancho" onclick="cargarTarjetaCambios()">Reintentar</button>
    </section>`;
    return;
  }finally{
    document.getElementById('inicio-cambios')?.setAttribute('data-cargada', '1');
  }
  if(lectura !== lecturaCambiosNinera) return;
  const iguales = JSON.stringify(filas) === JSON.stringify(cambiosNinera);
  cambiosNinera = filas;
  const actual = document.getElementById('inicio-cambios');
  // Sin novedades no se toca: quedaría sin el error o el "gracias" que está leyendo.
  if(silencioso && iguales && !actual?.querySelector('.vacio')) return;
  if(actual) actual.innerHTML = filas.map(htmlTarjetaCambio).join('');
}

function mensajeErrorCambio(err){
  const motivo = err?.message || '';
  if(/no_autorizada/.test(motivo)) return CUENTA_NO_ACTIVA;
  if(/no_existe/.test(motivo)) return CAMBIO_NO_PENDIENTE;
  return FALLA_RESPONDER_CAMBIO;
}

// Un toque. La base devuelve la primera respuesta (un segundo toque, o desde otro celular, no la cambia): lo que
// se ve es lo que quedó.
async function responderCambioNinera(id, ok){
  const aviso = document.getElementById(`cambio-error-${id}`);
  let quedo;
  try{
    const { data, error } = await sbn.rpc('ninera_responder_cambio', { p_cambio_id: id, p_ok: ok });
    if(error) throw error;
    quedo = data === true;
  }catch(err){
    console.error('[cambios] al responder', err);
    if(aviso) aviso.textContent = mensajeErrorCambio(err);
    return;
  }
  lecturaCambiosNinera++;
  cambiosNinera = cambiosNinera.filter(c => c.id !== id);
  const tarjeta = document.getElementById(`cambio-${id}`);
  if(tarjeta) tarjeta.outerHTML = `<p class="aviso-info aviso-cambio" role="status">${escaparHtml(quedo
    ? 'Listo, gracias por confirmar.'
    : 'Le avisamos al equipo. Te escribimos si hace falta.')}</p>`;
}

// #cambio/<id>, del aviso: el inicio con ese cambio a la vista. Si ya no está (lo respondió, o ya pasó), lo dice.
async function abrirCambioNinera(id){
  if(document.getElementById('inicio-cambios')){
    marcarRuta('#inicio');
    await cargarTarjetaCambios();
  }else{
    await renderInicio();
    await cargaCambiosNinera;
  }
  const cont = document.getElementById('inicio-cambios');
  if(!cont || etapa8NineraSinMigrar) return;
  const tarjeta = document.getElementById(`cambio-${id}`);
  if(tarjeta){
    tarjeta.classList.add('destacada');
    tarjeta.scrollIntoView({ block: 'center' });
  }else if(!cont.querySelector('.vacio')){
    cont.insertAdjacentHTML('afterbegin', `<p class="aviso-info aviso-cambio" role="status">${escaparHtml(CAMBIO_NO_PENDIENTE)}</p>`);
  }
}
