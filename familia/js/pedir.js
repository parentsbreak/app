// App de madres (27/12/2026): "Pedir una niñera", una pregunta por pantalla (maqueta aprobada, docs/maquetas/apps/). Lo elegido
// queda guardado en el celular hasta que se envía.

const CLAVE_BORRADOR_PEDIDO = 'pb-familia-pedido';
const PASOS_PEDIDO = { puntual: ['tipo', 'dia', 'hora', 'chicos', 'quien', 'revisar'], fijo: ['tipo', 'dias', 'hora', 'chicos', 'quien', 'revisar'],
  traslado: ['tipo', 'dia', 'viaje', 'chicos', 'quien', 'revisar'] };
const MAX_DIAS_PEDIDO = 180; // el mismo tope que familia_pedir
const MIN_HORAS_PEDIDO = 60, MAX_HORAS_PEDIDO = 16 * 60; // hasta donde llegan los botones de media hora
const MAX_PREFERIDAS = 10; // el mismo tope que familia_pedir
let pedidoFamilia = null; // el que se está armando
let semanasPedido = 5;

function pedidoNuevo(){
  // El id va desde ahora: si la respuesta se pierde y se vuelve a enviar, es el mismo pedido.
  return { id: crypto.randomUUID(), tipo: '', fecha: '', dias: [], ini: 20 * 60, fin: 0, origen: '', destino: '', recibe: '', nota: '',
    chicos: datosFamilia.chicos.map(c => c.id), preferidas: [], repetido: false, hechos: [] }; // hechos: las preguntas que ya contestó
}
function duracionPedido(f){ return (f.fin - f.ini + 1440) % 1440; }

/* ---- Borrador ---- */
function guardarBorradorPedido(f){
  pedidoFamilia = f;
  try{
    if(f) localStorage.setItem(CLAVE_BORRADOR_PEDIDO, JSON.stringify({ de: sesionFamilia.user.id, f }));
    else localStorage.removeItem(CLAVE_BORRADOR_PEDIDO);
  }catch(e){ /* sin lugar o en modo privado: sigue en memoria */ }
}
function yaLlegoPedido(f){ return datosFamilia.pedidos.some(p => p.id === f.id); }
// Solo el de esta cuenta, si no llegó ya, y sin chicos ni niñeras que ya no estén. Si el día pasó, se vuelve a preguntar.
function leerBorradorPedido(){
  pedidoFamilia = null;
  try{
    const { de, f } = JSON.parse(localStorage.getItem(CLAVE_BORRADOR_PEDIDO)) || {};
    if(!f || de !== sesionFamilia.user.id || !PASOS_PEDIDO[f.tipo]) return;
    if(yaLlegoPedido(f)){ guardarBorradorPedido(null); return; }
    const estan = (ids, lista) => ids.filter(id => lista.some(x => x.id === id));
    pedidoFamilia = { ...pedidoNuevo(), ...f, chicos: estan(f.chicos, datosFamilia.chicos), preferidas: estan(f.preferidas, datosFamilia.conocidas) };
    if(pedidoFamilia.fecha && pedidoFamilia.fecha < todayISO()) Object.assign(pedidoFamilia, { fecha: '', fechaElegida: false });
  }catch(e){ console.warn('[borrador del pedido]', e); }
}
function cambiarPedido(cambios){ guardarBorradorPedido({ ...pedidoFamilia, ...cambios }); }
function resumenBorradorPedido(){
  const f = pedidoFamilia;
  if(f.tipo === 'fijo') return f.dias.length ? mayusculaFamilia(diasFijosFamilia(f.dias)) : 'Todas las semanas';
  return [f.tipo === 'traslado' ? 'Un traslado' : '', f.fecha ? fechaFamilia(f.fecha) : ''].filter(Boolean).map((t, i) => i ? t : mayusculaFamilia(t)).join(', ') || 'Una vez';
}

/* ---- Entrar y moverse ---- */
// Una pregunta con una sola respuesta posible no se hace.
function pasosPedido(){
  return (PASOS_PEDIDO[pedidoFamilia.tipo] || ['tipo']).filter(p => (p !== 'chicos' || datosFamilia.chicos.length > 1) && (p !== 'quien' || datosFamilia.conocidas.length));
}
function pasoPedido(){ return pasosPedido().includes(history.state?.paso) ? history.state.paso : 'tipo'; }
function irAlPaso(paso){ irFamilia('pedir', { paso }); }
function empezarPedido(){
  semanasPedido = 5;
  pedidoFamilia = pedidoNuevo(); // se guarda, y pisa el que hubiera a medias, recién cuando elige algo
  irAlPaso('tipo');
}
function repetirPedido(){
  const u = datosFamilia.ultimo;
  semanasPedido = 5;
  guardarBorradorPedido({ ...pedidoNuevo(), tipo: 'puntual', ini: minutosFamilia(u.hora_inicio), fin: minutosFamilia(u.hora_fin), preferidas: u.ninera_id ? [u.ninera_id] : [], repetido: true,
    hechos: PASOS_PEDIDO.puntual.filter(p => p !== 'dia') });
  irAlPaso('dia');
}
// A la primera pregunta sin contestar; si no falta ninguna, a revisar.
function seguirPedido(){
  semanasPedido = 5;
  irAlPaso(pasosPedido().slice(0, -1).find(p => !pedidoFamilia.hechos.includes(p) || !PREGUNTAS_PEDIDO[p]().listo) || 'revisar');
}
function siguientePaso(){
  const pasos = pasosPedido(), paso = pasoPedido();
  if(!PREGUNTAS_PEDIDO[paso]().listo) return;
  cambiarPedido({ hechos: [...new Set([...pedidoFamilia.hechos, paso])] });
  // Repetir: solo pregunta el día. Desde "Cambiar", se vuelve a revisar.
  irAlPaso(pedidoFamilia.repetido || history.state.cambia ? 'revisar' : pasos[pasos.indexOf(paso) + 1]);
}
function cambiarPaso(paso){ irFamilia('pedir', { paso, cambia: true }); }

/* ---- Las preguntas ---- */
// Cada una: pregunta, html y si ya se puede seguir. En "tipo" no hay botón: tocar una opción sigue sola.
const PREGUNTAS_PEDIDO = {
  tipo: () => ({ pregunta: '¿Qué necesitás?', listo: !!pedidoFamilia.tipo, sinSeguir: true, html: [
    ['puntual', 'cal', 'Una vez', 'Una salida, una reunión, un cumpleaños'], ['fijo', 'repetir', 'Todas las semanas', 'Los mismos días y horarios'],
    ['traslado', 'auto', 'Un traslado', 'Llevarlos o ir a buscarlos']].map(([v, dibujo, titulo, detalle]) =>
    `<button type="button" class="gran" id="tipo-${v}" onclick="elegirTipo(${argJs(v)})" aria-pressed="${pedidoFamilia.tipo === v}">${icoFamilia(dibujo)}<span>${titulo}<small>${detalle}</small></span></button>`).join('') }),
  dia: () => ({ pregunta: '¿Qué día?', listo: !!pedidoFamilia.fecha, html: htmlCalendarioPedido() }),
  dias: () => ({ pregunta: '¿Qué días?', listo: pedidoFamilia.dias.length > 0 && !!pedidoFamilia.fecha, html: `<div class="sem7">${Object.entries(DIAS_FAMILIA).map(([d, nombre]) =>
    `<button type="button" class="chip" id="sem-${d}" onclick="elegirDiaFijo(${argJs(d)})" aria-label="${nombre}" aria-pressed="${pedidoFamilia.dias.includes(d)}">${mayusculaFamilia(nombre.slice(0, 2))}</button>`).join('')}</div>
    <h2>¿A partir de cuándo?</h2>${htmlCalendarioPedido()}` }),
  hora: () => {
    const f = pedidoFamilia;
    return { pregunta: '¿De qué hora a qué hora?', listo: duracionPedido(f) > 0 && !yaPasoPedido(f), html: `${htmlHoraPedido('Desde', 'ini')}${htmlHoraPedido('Hasta', 'fin')}
      <p class="cuenta">${textoCuentaHoras()}</p>` };
  },
  viaje: () => {
    const f = pedidoFamilia, campo = (id, etiqueta, ejemplo, max) => `<label for="viaje-${id}">${etiqueta}</label>
      <input id="viaje-${id}" class="campo" autocomplete="off" maxlength="${max}" placeholder="Por ejemplo: ${ejemplo}" value="${escaparHtml(f[id])}" oninput="escribirPedido(${argJs(id)}, this.value)">`;
    return { pregunta: '¿De dónde a dónde?', listo: !!f.origen.trim() && !!f.destino.trim() && !yaPasoPedido(f), html: `${htmlHoraPedido('Sale', 'ini')}
      <p class="cuenta">${textoCuentaHoras()}</p>
      ${campo('origen', 'Desde', 'el colegio', 300)}${campo('destino', 'Hasta', 'casa', 300)}${campo('recibe', '¿Quién los recibe? (opcional)', 'la abuela', 120)}` };
  },
  chicos: () => ({ pregunta: pedidoFamilia.tipo === 'traslado' ? '¿Quiénes viajan?' : '¿Con quién se queda?', listo: pedidoFamilia.chicos.length > 0, html: datosFamilia.chicos.map(c =>
    `<button type="button" class="gran" id="chico-${c.id}" onclick="alternarPedido('chicos', ${argJs(c.id)})" aria-pressed="${pedidoFamilia.chicos.includes(c.id)}">${caraFamilia(c.nombre)}
      <span>${escaparHtml(nombreChicoPedido(c))}${edadChicoPedido(c)}</span><i class="tilde" aria-hidden="true">✓</i></button>`).join('') }),
  quien: () => ({ pregunta: '¿Quién te gustaría?', listo: true, html: `<p class="ayuda">Ya fueron a tu casa. Tocalas en orden: si no pueden, buscamos a alguien más.</p>${datosFamilia.conocidas.map(n => {
    const i = pedidoFamilia.preferidas.indexOf(n.id);
    return `<button type="button" class="gran" id="quien-${n.id}" onclick="alternarPedido('preferidas', ${argJs(n.id)})" aria-pressed="${i >= 0}">${caraFamilia(n.nombre)}
      <span>${escaparHtml(n.nombre)}<small>Fue ${n.veces === 1 ? 'una vez' : `${n.veces} veces`}</small></span><i class="tilde">${i >= 0 ? i + 1 : ''}</i></button>`; }).join('')}` }),
  revisar: () => {
    const f = pedidoFamilia, pasos = pasosPedido();
    const fila = (dibujo, titulo, detalle, paso) => filaFamilia(icoFamilia(dibujo), titulo, detalle, `cambiarPaso(${argJs(paso)})`, '<em>Cambiar</em>');
    const chicos = listaFamilia(datosFamilia.chicos.filter(c => f.chicos.includes(c.id)).map(nombreChicoPedido));
    const preferidas = listaFamilia(f.preferidas.map(id => datosFamilia.conocidas.find(n => n.id === id).nombre));
    return { pregunta: '¿Está bien así?', listo: pasos.slice(0, -1).every(p => PREGUNTAS_PEDIDO[p]().listo), html: `
      ${f.tipo === 'fijo' ? fila('repetir', mayusculaFamilia(diasFijosFamilia(f.dias)), f.fecha ? `A partir del ${fechaFamilia(f.fecha)}` : '', 'dias') : fila('cal', f.fecha ? mayusculaFamilia(fechaFamilia(f.fecha)) : 'Falta el día', '', 'dia')}
      ${f.tipo === 'traslado' ? fila('auto', `Desde ${f.origen.trim()} hasta ${f.destino.trim()}`, `Sale a las ${horaFamilia(f.ini)}${f.recibe.trim() ? `. Recibe: ${f.recibe.trim()}` : ''}`, 'viaje')
        : fila('reloj', `${horaFamilia(f.ini)} a ${horaFamilia(f.fin)}`, `${duracionFamilia(duracionPedido(f))}, aproximado`, 'hora')}
      ${pasos.includes('chicos') ? fila('familia', chicos || 'Falta elegir', '', 'chicos') : chicos ? filaFamilia(icoFamilia('familia'), chicos, '') : ''}
      ${pasos.includes('quien') ? fila('corazon', preferidas || 'Cualquier niñera', f.preferidas.length > 1 ? 'En ese orden, si pueden' : f.preferidas.length ? 'Si puede' : '', 'quien') : ''}
      ${yaPasoPedido(f) ? '<p class="error">Esa hora ya pasó. Cambiá el día o la hora.</p>' : ''}
      <label for="pedido-nota">¿Algo más?</label>
      <textarea id="pedido-nota" class="campo" rows="2" maxlength="500" placeholder="Por ejemplo: cenan antes" oninput="escribirPedido('nota', this.value)">${escaparHtml(f.nota)}</textarea>` };
  },
};
function nombreChicoPedido(c){ return c.nombre || 'Sin nombre'; }
function edadChicoPedido(c){ return c.edad === null ? '' : `<small>${c.edad < 1 ? 'Menos de un año' : c.edad === 1 ? '1 año' : `${c.edad} años`}</small>`; }
function yaPasoPedido(f){ return !!f.fecha && (f.fecha < todayISO() || (f.fecha === todayISO() && f.ini <= ahoraFamilia())); }
function textoCuentaHoras(){
  const f = pedidoFamilia, dura = duracionPedido(f);
  if(yaPasoPedido(f)) return '<b>Esa hora ya pasó.</b> Elegí una más tarde.';
  if(f.tipo === 'traslado') return '';
  if(!dura) return '<b>Elegí a qué hora termina.</b>';
  return `<b>Son ${duracionFamilia(dura)}.</b> ${f.fin < f.ini ? 'Termina al día siguiente. ' : ''}${dura > MAX_HORAS_PEDIDO ? 'Fijate si está bien.' : 'Es aproximado.'}`;
}

function htmlCalendarioPedido(){
  const hoy = todayISO(), f = pedidoFamilia;
  const lunes = sumarDiasISO(hoy, -'LMXJVSD'.indexOf(diaSemanaDeISO(hoy)));
  const dias = Array.from({ length: semanasPedido * 7 }, (_, n) => sumarDiasISO(lunes, n));
  const limite = sumarDiasISO(hoy, MAX_DIAS_PEDIDO);
  const meses = [...new Set(dias.map(d => TEMP_MESES_LARGO[+d.slice(5, 7) - 1]))];
  return `<div class="cal">${Object.values(DIAS_FAMILIA).map(d => `<span aria-hidden="true">${mayusculaFamilia(d.slice(0, 2))}</span>`).join('')}${dias.map(d =>
    `<button type="button" id="dia-${d}" onclick="elegirFecha(${argJs(d)})" ${d < hoy || d > limite ? 'disabled' : ''} aria-label="${fechaFamilia(d)}" aria-pressed="${f.fecha === d}">${+d.slice(8)}${
      d.slice(8) === '01' ? `<small>${TEMP_MESES_LARGO[+d.slice(5, 7) - 1].slice(0, 3)}</small>` : ''}</button>`).join('')}</div>
    <p class="cuenta">${f.fecha ? `<b>${mayusculaFamilia(fechaFamilia(f.fecha))}</b>` : `<span class="sub">${mayusculaFamilia(listaFamilia(meses))}</span>`}</p>
    ${dias[dias.length - 1] < limite ? '<button type="button" class="link" id="mas-dias" onclick="verMasDiasPedido()">Ver más días</button>' : ''}`;
}
// El número se ve siempre en 24 horas; el campo de verdad está encima, transparente, y abre la rueda del celular.
function htmlHoraPedido(etiqueta, id){
  const hora = horaFamilia(pedidoFamilia[id]);
  return `<div class="hora"><b>${etiqueta}</b>
    <button type="button" class="mm" id="${id}-menos" onclick="moverHora(${argJs(id)}, -30)" aria-label="${etiqueta}, media hora antes">−</button>
    <span class="num"><span id="${id}-num">${hora}</span><input type="time" id="${id}-hora" value="${hora}" aria-label="${etiqueta}" onclick="abrirRuedaHora(this)" onchange="escribirHora(${argJs(id)}, this.value)"></span>
    <button type="button" class="mm" id="${id}-mas" onclick="moverHora(${argJs(id)}, 30)" aria-label="${etiqueta}, media hora después">+</button></div>`;
}
function abrirRuedaHora(campo){ try{ campo.showPicker(); }catch(e){ /* el navegador ya la abre solo, o se escribe */ } }

/* ---- Pintar ---- */
// Al entrar a un paso, desde arriba y con el foco en la pregunta. Al elegir algo (mismo paso), sin mover nada.
function pintarPasoPedir({ quieta = false } = {}){
  const pasos = pasosPedido(), paso = pasoPedido(), q = PREGUNTAS_PEDIDO[paso]();
  const total = pedidoFamilia.tipo ? pasos.length : PASOS_PEDIDO.puntual.length, n = pasos.indexOf(paso) + 1;
  const html = `<header class="arriba"><button type="button" class="red" onclick="volverFamilia()" aria-label="Volver">${icoFamilia('atras')}</button>
      <div class="avz" role="img" aria-label="Paso ${n} de ${total}"><i style="transform:scaleX(${n / total})"></i></div>
      <button type="button" class="red" onclick="alInicioFamilia()" aria-label="Cerrar">✕</button></header>
    <main class="col pasopedir ${quieta ? '' : 'entra'}"><h1 class="preg">${q.pregunta}</h1>${q.html}
    ${q.sinSeguir ? '' : `<div class="sig">${paso === 'revisar' ? `<p id="pedido-error" class="error" role="alert"></p><button type="button" class="b primary" id="pedido-seguir" onclick="conGuardado(this, ()=>enviarPedidoFamilia())" ${q.listo ? '' : 'disabled'}>Enviar pedido</button>`
      : `<button type="button" class="b primary" id="pedido-seguir" onclick="siguientePaso()" ${q.listo ? '' : 'disabled'}>Seguir</button>`}</div>`}</main>`;
  if(!quieta){ pintarFamilia(html); return; }
  const y = window.scrollY, foco = document.activeElement?.id;
  document.getElementById('app').innerHTML = html;
  window.scrollTo(0, y);
  if(foco) document.getElementById(foco)?.focus({ preventScroll: true });
  decirCuentaPedido();
}
function decirCuentaPedido(){ document.getElementById('voz').textContent = document.querySelector('.cuenta')?.textContent || ''; }
function elegirYRepintar(cambios){ cambiarPedido(cambios); pintarPasoPedir({ quieta: true }); }

/* ---- Lo que se toca ---- */
function elegirTipo(tipo){
  // Cambiar de tipo propone su horario de siempre; tocar el mismo no pisa el que ya eligió.
  if(tipo !== pedidoFamilia.tipo) cambiarPedido({ tipo, hechos: [], dias: [], ...(pedidoFamilia.fechaElegida ? {} : { fecha: '' }), ...{ puntual: { ini: 20 * 60, fin: 0 }, fijo: { ini: 16 * 60, fin: 19 * 60 }, traslado: { ini: 17 * 60, fin: 18 * 60 } }[tipo] });
  cambiarPedido({ hechos: [...new Set([...pedidoFamilia.hechos, 'tipo'])] });
  irAlPaso(pasosPedido()[1]);
}
function elegirFecha(fecha){ elegirYRepintar({ fecha, fechaElegida: true }); }
// Mientras no elija otra cosa, un fijo arranca el primer día marcado que venga.
function elegirDiaFijo(d){
  const f = pedidoFamilia, dias = f.dias.includes(d) ? f.dias.filter(x => x !== d) : [...f.dias, d];
  let fecha = f.fecha;
  if(!f.fechaElegida) fecha = [1, 2, 3, 4, 5, 6, 7].map(n => sumarDiasISO(todayISO(), n)).find(x => dias.includes(diaSemanaDeISO(x))) || '';
  elegirYRepintar({ dias, fecha });
}
function verMasDiasPedido(){
  const ultimo = [...document.querySelectorAll('.cal button')].pop().id.slice(4);
  semanasPedido += 4;
  pintarPasoPedir({ quieta: true });
  document.getElementById(`dia-${sumarDiasISO(ultimo, 1)}`).focus({ preventScroll: true });
}
function moverHora(id, minutos){
  const f = pedidoFamilia, dura = duracionPedido(f);
  if(id === 'ini'){
    const ini = (f.ini + minutos + 1440) % 1440;
    elegirYRepintar({ ini, fin: (ini + Math.min(Math.max(dura - minutos, MIN_HORAS_PEDIDO), MAX_HORAS_PEDIDO)) % 1440 });
    return;
  }
  // Escrita a mano puede quedar fuera de los topes: el botón que la acerca anda, el que la aleja no.
  const nueva = dura + minutos;
  if(minutos > 0 ? nueva <= MAX_HORAS_PEDIDO : nueva >= MIN_HORAS_PEDIDO) elegirYRepintar({ fin: (f.ini + Math.max(nueva, MIN_HORAS_PEDIDO)) % 1440 });
}
// Sin repintar: con el teclado, el campo avisa por cada número y seguiría escribiendo en uno que ya no está.
function escribirHora(id, hhmm){
  if(!/^\d\d:\d\d/.test(hhmm)) return;
  cambiarPedido({ [id]: minutosFamilia(hhmm) });
  document.getElementById(`${id}-num`).textContent = horaFamilia(pedidoFamilia[id]);
  document.querySelector('.cuenta').innerHTML = textoCuentaHoras();
  decirCuentaPedido();
  document.getElementById('pedido-seguir').disabled = !PREGUNTAS_PEDIDO[pasoPedido()]().listo;
}
// Sin repintar: se está escribiendo.
function escribirPedido(campo, valor){
  cambiarPedido({ [campo]: valor });
  document.getElementById('pedido-seguir').disabled = !PREGUNTAS_PEDIDO[pasoPedido()]().listo;
}
function alternarPedido(lista, id){
  const l = pedidoFamilia[lista];
  if(lista === 'preferidas' && l.length >= MAX_PREFERIDAS && !l.includes(id)){ toast(`Podés elegir hasta ${MAX_PREFERIDAS}.`, 'bad'); return; }
  elegirYRepintar({ [lista]: l.includes(id) ? l.filter(x => x !== id) : [...l, id] });
}

/* ---- Enviar ---- */
const ERRORES_PEDIDO = { fecha: 'Ese día u horario ya no se puede pedir. Elegí otro.', horario: 'Revisá el horario.', dias: 'Elegí qué días.', ruta: 'Falta de dónde a dónde.',
  chicos: 'Elegí de nuevo con quién se queda.', ninera: 'Alguna de las que elegiste ya no está. Elegí de nuevo quién te gustaría.', largo: 'El texto es muy largo.',
  demasiados: 'Ya hiciste muchos pedidos hoy. Escribinos por WhatsApp y lo vemos.' };

// Mientras se envía, la pantalla espera: salir o cambiar algo en el medio dejaría dudas de qué se mandó. Con un tope, para no
// quedar trabada con mala conexión; si igual llegó, reintentar no lo duplica.
let ESPERA_ENVIO_PEDIDO = 20000;
let pasoEnviando = null; // el paso del historial que no se puede dejar
async function mandarPedido(p_id, p_pedido){
  const app = document.getElementById('app');
  pasoEnviando = history.state.n;
  app.inert = true;
  try{
    const { error } = await Promise.race([rpcFamilia('familia_pedir', { p_id, p_pedido }), new Promise(r => setTimeout(r, ESPERA_ENVIO_PEDIDO, { error: new Error('sin respuesta') }))]);
    const leido = (!error || error.message === 'ya_enviado') && await Promise.race([actualizarDatosFamilia(), new Promise(r => setTimeout(r, ESPERA_ENVIO_PEDIDO, false))]);
    return { error, leido };
  }finally{
    pasoEnviando = null;
    app.inert = false;
  }
}
async function enviarPedidoFamilia(){
  if(!PREGUNTAS_PEDIDO.revisar().listo){ pintarPasoPedir({ quieta: true }); return; } // la hora pudo pasar con la pantalla abierta
  const f = pedidoFamilia;
  avisarPedido('');
  const p_pedido = { tipo: f.tipo, fecha: f.fecha, hora_inicio: horaFamilia(f.ini), chicos: f.chicos, preferidas: f.preferidas, nota: f.nota,
    ...(f.tipo === 'traslado' ? { origen: f.origen, destino: f.destino, recibe: f.recibe } : { hora_fin: horaFamilia(f.fin) }), ...(f.tipo === 'fijo' ? { dias: f.dias } : {}) };
  const { error, leido } = await mandarPedido(f.id, p_pedido);
  if(!sesionFamilia) return; // se venció: ya está en el ingreso, con lo suyo guardado
  if(error?.message === 'no_autorizada'){ pantallaFamiliaInactiva(); return; }
  if(error?.message === 'cancelado'){
    // Un envío anterior llegó y después lo canceló: este es otro pedido.
    cambiarPedido({ id: crypto.randomUUID() });
    return enviarPedidoFamilia();
  }
  const yaEnviado = error?.message === 'ya_enviado';
  if((error && !yaEnviado) || (yaEnviado && !leido)){
    // P0001: el raise de familia_pedir. Uno que no conocemos no es de la conexión.
    avisarPedido(error.code !== 'P0001' || yaEnviado ? `No pudimos enviar tu pedido. ${TEXTO_SIN_CONEXION_FAMILIA}`
      : ERRORES_PEDIDO[error.message] || 'No pudimos enviar tu pedido. Escribinos por WhatsApp y lo vemos.');
    return;
  }
  guardarBorradorPedido(null);
  if(yaEnviado){
    // Llegó la primera vez y ahora dice otra cosa: el cambio no se guardó.
    if(datosFamilia.pedidos.some(p => p.id === f.id)) alInicioFamilia({ vista: 'pedido', datos: { id: f.id, sinElCambio: true } });
    else alInicioFamilia(null, 'Tu pedido ya nos había llegado, sin tu último cambio. Para cambiarlo, escribinos por WhatsApp.');
    return;
  }
  // El pedido ya entró: si la lectura falla, se muestra igual con lo que se mandó.
  if(!leido) datosFamilia.pedidos.push({ id: f.id, tipo: f.tipo, fecha: f.fecha, dias: f.dias, hora_inicio: p_pedido.hora_inicio, hora_fin: p_pedido.hora_fin || null,
    origen: f.origen, destino: f.destino, estado: 'recibido' });
  toast('Listo, recibimos tu pedido.');
  alInicioFamilia({ vista: 'pedido', datos: { id: f.id } });
}
function avisarPedido(texto){ document.getElementById('pedido-error').textContent = texto; }
