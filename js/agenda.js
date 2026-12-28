/* ================= AGENDA (solicitudes) ================= */
let agendaAncla = null; // primer día visible — arranca siempre en hoy
let agendaFamilias = [];
let agendaFamiliasLeidas = false; // hasta que se lean bien, una familia que no está en la lista no es "nueva"
let agendaNinierasBase = [];
let agendaSolicitudes = [];
let agendaResizeListenerAttached = false;
let agendaReemplazoNineraSel = null;
let agendaPausas = []; // pausas de los fijos (vacaciones), solo con los fijos automáticos activados

function agendaDiasVisibles(){ return 7; } // la página siempre es de una semana — lo que cambia con el ancho es CÓMO se dibuja (ver agendaEnLista)
// En lista también en la tablet vertical (26/12/2026): con el menú al costado las 7 columnas quedaban de 65 px y los montos se cortaban.
function agendaEnLista(){ return window.innerWidth <= 1000; }
function attachAgendaResizeListener(){
  if(agendaResizeListenerAttached) return;
  agendaResizeListenerAttached = true;
  let resizeTimer = null;
  window.addEventListener('resize', ()=>{
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(()=>{
      if(moduloActivo!=='agenda') return;
      const lbl = document.getElementById('agenda-fecha-label');
      if(lbl) lbl.textContent = agendaRangoLabel();
      renderAgendaGrid();
    }, 200);
  });
}
const AGENDA_START_MIN = 480, AGENDA_END_MIN = 1200, AGENDA_ROWH = 35;
const AGENDA_GRIDH = Math.round(((AGENDA_END_MIN-AGENDA_START_MIN)/60)*AGENDA_ROWH);

function agendaMinutos(hhmm){
  if(!hhmm) return null;
  const [h,m] = hhmm.split(':').map(Number);
  return h*60+(m||0);
}
function agendaTop(hhmm){
  const min = agendaMinutos(hhmm);
  if(min==null) return 0;
  return Math.max(0, Math.min(AGENDA_GRIDH, ((min-AGENDA_START_MIN)/60)*AGENDA_ROWH));
}
function agendaAlto(inicio, fin, cruza){
  const mi = agendaMinutos(inicio);
  if(mi==null) return 40;
  if(cruza){
    return Math.max(28, AGENDA_GRIDH - agendaTop(inicio));
  }
  const mf = agendaMinutos(fin);
  const dur = (mf!=null && mf>mi) ? (mf-mi) : 60;
  return Math.max(28, (dur/60)*AGENDA_ROWH);
}
function agendaFechaLarga(f){
  const d = new Date(f+'T00:00:00');
  const s = new Intl.DateTimeFormat('es-UY',{weekday:'long', day:'numeric', month:'long'}).format(d);
  return s.charAt(0).toUpperCase()+s.slice(1);
}
const AGENDA_MESES_CORTO = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function agendaRangoLabel(){
  const n = agendaDiasVisibles();
  const d1 = new Date(agendaAncla+'T00:00:00');
  if(n===1) return agendaFechaLarga(agendaAncla);
  const d2 = new Date(d1); d2.setDate(d2.getDate()+n-1);
  const mismoMes = d1.getMonth()===d2.getMonth();
  return mismoMes
    ? `${d1.getDate()}–${d2.getDate()} ${AGENDA_MESES_CORTO[d1.getMonth()]}`
    : `${d1.getDate()} ${AGENDA_MESES_CORTO[d1.getMonth()]} – ${d2.getDate()} ${AGENDA_MESES_CORTO[d2.getMonth()]}`;
}
function cambiarAgendaRango(delta){
  const n = agendaDiasVisibles();
  agendaAncla = sumarDiasISO(agendaAncla, delta*n);
  const lbl = document.getElementById('agenda-fecha-label');
  if(lbl) lbl.textContent = agendaRangoLabel();
  cargarAgendaSolicitudes();
}
function waLink(telefono, mensaje){
  let tel = (telefono||'').replace(/[^0-9]/g,'');
  // Sin celular cargado, WhatsApp deja elegir el contacto (28/12/2026): antes el botón abría el panel de nuevo en otra pestaña.
  if(!tel) return `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
  if(!tel.startsWith('598')) tel = '598'+tel.replace(/^0+/,'');
  return `https://wa.me/${tel}?text=${encodeURIComponent(mensaje)}`;
}
function mensajeWA(s, nineraNombre){
  const horario = s.hora_fin ? `${s.hora_inicio.slice(0,5)} a ${s.hora_fin.slice(0,5)}` : s.hora_inicio.slice(0,5);
  const tipoTxt = s.tipo==='traslado' ? 'un traslado' : 'un sitting';
  const fechaTxt = new Date(s.fecha+'T00:00:00').toLocaleDateString('es-UY',{day:'2-digit',month:'2-digit'});
  return `Hola ${(nineraNombre||'').split(' ')[0]}! Te escribo de Parents’ Break — ¿podés cubrir ${tipoTxt} con la familia ${s.familia_nombre} el ${fechaTxt} de ${horario}${s.zona?` (zona ${s.zona})`:''}? Avisame si te queda bien.`;
}
function agendaTelefonoNinera(nombre){
  const n = agendaNinierasBase.find(x=>normaliza(x.nombre)===normaliza(nombre));
  return n ? n.telefono : '';
}
async function actualizarAgendaBadge(){
  const dot = document.getElementById('agenda-navdot');
  if(!dot) return;
  const { data, error } = await sb.from('solicitudes').select('id').in('estado', ['sin_asignar','pendiente_confirmar']).gte('fecha', todayISO());
  if(error) return;
  dot.innerHTML = (data && data.length) ? '<span class="navdot"></span>' : '';
}

async function renderAgenda(cont){
  agendaAncla = agendaAncla || todayISO();
  attachAgendaResizeListener();
  cont.innerHTML = moduloHeader('Agenda') + `
    <div class="mesbar">
      <div class="mesnav">
        <button onclick="cambiarAgendaRango(-1)" aria-label="Días anteriores"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 5l-7 7 7 7"/></svg></button>
        <div class="mesnav-label" id="agenda-fecha-label">${agendaRangoLabel()}</div>
        <button onclick="cambiarAgendaRango(1)" aria-label="Días siguientes"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 5l7 7-7 7"/></svg></button>
      </div>
      <div class="agenda-acciones">
        <button class="smallbtn" onclick="abrirPegarWhatsApp()">Pegar WhatsApp</button>
        <button class="smallbtn" onclick="abrirModalNuevaSolicitud()">+ Nueva solicitud</button>
      </div>
    </div>
    <div class="agenda-legend">
      <span><span class="agenda-dot dot-sinasignar"></span>Sin asignar</span>
      <span><span class="agenda-dot dot-pendiente"></span>Pendiente de confirmar</span>
      <span><span class="agenda-dot dot-confirmada"></span>Confirmada</span>
    </div>
    <div id="agenda-fijos-pedidos"></div>
    <div id="agenda-grid-wrap"><div class="empty"><span class="spinner dark"></span> Cargando…</div></div>
  `;
  cargarFijosPedidos(); // aparte, sin frenar la Agenda
  // cargarAgendaBase va primero (no en paralelo): cargarAgendaSolicitudes ahora
  // necesita agendaFamilias ya cargada para resolver la zona de cada registro.
  await cargarAgendaBase();
  await cargarAgendaSolicitudes();
}

async function cargarAgendaBase(){
  const [{data:fams, error:eFams}, {data:nins}] = await Promise.all([
    leerFamiliasConTerminos('id,nombre,zona,telefono,cobro_hora,pago_hora', q=>q.order('nombre')),
    sb.from('ninieras').select('id,nombre,zona,tipo,telefono').eq('activa', true).order('nombre'),
  ]);
  // Si una lectura falla queda la lista anterior: se vuelve a leer con el fijo a medio cargar.
  agendaFamilias = fams || agendaFamilias;
  agendaFamiliasLeidas = !eFams;
  agendaNinierasBase = nins || agendaNinierasBase;
  pintarCrearFamiliaFijo(); // "+ Nueva solicitud" se puede abrir antes de que terminen de leerse
}

/* Fijos que piden las madres desde su app (27/12/2026): no son una solicitud de un día, así que no están en la grilla.
   Quedan acá, arriba, hasta que una admin arma el fijo o los marca resueltos; mientras tanto, a la madre le figura
   "Recibimos tu pedido". Con la base sin la tabla no se muestra nada. */
let fijosPedidos = [];
async function cargarFijosPedidos(){
  let r;
  try{
    r = await sb.from('pedidos_familia').select('id,familia_id,fecha,dias,hora_inicio,hora_fin,chicos,preferidas,nota,familias(nombre)')
      .eq('tipo', 'fijo').is('resuelto_en', null).is('cancelado_en', null).order('creado_en');
  }catch(e){ r = { error: e }; }
  let chicos = [], nins = [];
  if(!r.error && r.data.length){
    // Los nombres: si fallan, el pedido se ve igual.
    const ids = lista => [...new Set(lista.flat())];
    const [c, n] = await Promise.all([
      sb.from('hijos_familia').select('id,nombre').in('id', ids(r.data.map(p=>p.chicos || []))),
      sb.from('ninieras').select('id,nombre').in('id', ids(r.data.map(p=>p.preferidas || []))),
    ]).catch(()=>[{}, {}]);
    chicos = c.data || []; nins = n.data || [];
  }
  const caja = document.getElementById('agenda-fijos-pedidos');
  if(!caja) return;
  if(r.error){
    if(esFaltaTabla(r.error)){ pintarSiCambio(caja, ''); return; }
    pintarSiCambio(caja, `<div class="card pedidos-curso-card"><h2>Piden un fijo</h2><div class="warnbox">No se pudieron leer los fijos que pidieron desde la app.</div>
      <button type="button" class="smallbtn" onclick="cargarFijosPedidos()">Reintentar</button></div>`);
    return;
  }
  const nombres = (ids, lista) => (ids || []).map(id=>lista.find(x=>x.id===id)?.nombre).filter(Boolean);
  fijosPedidos = r.data.map(p=>({ ...p, familia: p.familias?.nombre || '(familia)', nombresChicos: nombres(p.chicos, chicos), nombresPreferidas: nombres(p.preferidas, nins) }));
  pintarSiCambio(caja, fijosPedidos.length ? `<div class="card pedidos-curso-card"><h2>Piden un fijo</h2>${fijosPedidos.map(htmlFijoPedido).join('')}</div>` : '');
}
function htmlFijoPedido(p){
  const dias = ['L','M','X','J','V','S','D'].filter(d=>(p.dias||[]).includes(d)).map(d=>DIAS_CORTO[d]).join(', ');
  const desde = new Date(p.fecha+'T00:00:00').toLocaleDateString('es-UY',{weekday:'long',day:'numeric',month:'long'});
  const linea = (titulo, texto) => texto ? `<div class="helper">${titulo}: ${escaparHtml(texto)}</div>` : '';
  return `<div class="pedido-curso">
    <b>${escaparHtml(p.familia)}</b>
    <div class="helper">${dias}, de ${p.hora_inicio.slice(0,5)} a ${p.hora_fin.slice(0,5)}${p.hora_fin < p.hora_inicio ? ' del día siguiente' : ''}, a partir del ${desde}</div>
    ${linea('Chicos', p.nombresChicos.join(', '))}${linea('Prefiere', p.nombresPreferidas.join(', '))}${linea('Dice', p.nota)}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
      <button type="button" class="smallbtn" onclick="conGuardado(this, ()=>armarFijoPedido(${argJs(p.id)}))">Armar el fijo</button>
      <button type="button" class="smallbtn" onclick="conGuardado(this, ()=>preguntarFijoResuelto(${argJs(p.id)}))">Ya está resuelto</button>
    </div></div>`;
}
let fijoPedidoArmando = null; // al guardar el fijo, este pedido queda resuelto solo
async function armarFijoPedido(id){
  const p = fijosPedidos.find(x=>x.id===id);
  if(!p) return;
  // Las listas primero: así el formulario se abre ya completo. Si mientras tanto abrió otra cosa, no se la pisa.
  const token = modalToken;
  if(!agendaFamiliasLeidas) await cargarAgendaBase();
  if(token !== modalToken) return;
  abrirModalNuevaSolicitud();
  fijoPedidoArmando = id;
  onAgendaModoChange('repetir');
  document.getElementById('agenda-familia').value = p.familia;
  document.getElementById('agenda-repetir-ninera').value = p.nombresPreferidas[0] || '';
  document.getElementById('agenda-repetir-desde').value = p.fecha < todayISO() ? todayISO() : p.fecha;
  document.querySelectorAll('#agenda-repetir-dias .daybtn').forEach(b=>b.classList.toggle('selected', p.dias.includes(b.dataset.dia)));
  setHoraSelect('agenda-rep-hi', p.hora_inicio);
  setHoraSelect('agenda-rep-hf', p.hora_fin);
  pintarCrearFamiliaFijo();
}
async function preguntarFijoResuelto(id){
  const p = fijosPedidos.find(x=>x.id===id);
  if(!p || !(await confirmarAccion(`El pedido de ${p.familia} sale de esta lista y del inicio de la madre. No arma ningún fijo.`, 'Ya está resuelto'))) return;
  if(await marcarFijoResuelto(id)) toast('Listo, quedó resuelto.');
}
// false si no quedó, con el aviso a la vista. Si la familia lo canceló o lo resolvió otra admin, lo dice.
async function marcarFijoResuelto(id){
  const { data, error } = await sb.from('pedidos_familia').update({ resuelto_en: new Date().toISOString() }).eq('id', id).is('resuelto_en', null).is('cancelado_en', null).select('id');
  if(error) toast('No se pudo marcar como resuelto: '+motivoError(error), 'bad');
  else if(!data.length) toast('Ese pedido ya no estaba: lo canceló la familia o lo resolvió otra persona.', 'bad');
  await cargarFijosPedidos();
  return !error && data.length > 0;
}

function diaDeFecha(fechaISO){ return diaSemanaDeISO(fechaISO); }
async function cargarAgendaSolicitudes(){
  const wrap = document.getElementById('agenda-grid-wrap');
  if(wrap) wrap.innerHTML = '<div class="empty"><span class="spinner dark"></span> Cargando…</div>';
  const n = agendaDiasVisibles();
  const desde = agendaAncla, hasta = sumarDiasISO(agendaAncla, n-1);

  await esperarConfigFijos();
  const [{data:sols, error: e1}, {data:asigs, error: e2}, {data:registros, error: e3}, pausas] = await Promise.all([
    sb.from('solicitudes').select('*, solicitud_ninieras(*)').gte('fecha', desde).lte('fecha', hasta).order('hora_inicio', {ascending:true}),
    sb.from('asignaciones').select('*, familias(nombre)'),
    sb.from('sittings_traslados').select('*').gte('fecha', desde).lte('fecha', hasta),
    cargarPausasFijos(),
  ]);
  // Las tres lecturas (28/12/2026): sin los fijos la semana parecía libre y sin los registros se ofrecía cargar de nuevo un día ya cargado.
  const error = e1 || e2 || e3;
  if(error){ if(wrap) wrap.innerHTML = errBox(error) + '<button class="btn" onclick="cargarAgendaSolicitudes()">Probar de nuevo</button>'; return; }
  agendaPausas = pausas;
  // Fijos automáticos (06/10/2026): el día de un fijo ya cargado como "previsto" se sigue
  // dibujando como la tarjeta del fijo (con lo previsto adentro), no como un registro.
  const previstosPorAsig = new Map((registros||[]).filter(r=>r.asignacion_id && esPrevisto(r)).map(r=>[r.asignacion_id+'|'+r.fecha, r]));
  const reales = (registros||[]).filter(r=>!esPrevisto(r));
  // Ya registrado en Sittings, por día+niñera+familia (antes era solo niñera+familia, sin día).
  const registradosSet = new Set(reales.map(r=>r.fecha+'|'+normaliza(r.ninera_nombre||'')+'|'+normaliza(r.familia_nombre||'')));
  // Lo registrado desde un fijo queda vinculado a su asignación (05/10/2026): ese día el
  // fijo ya está cubierto aunque haya ido otra niñera (reemplazo) o no haya ido nadie.
  const registradosPorAsig = new Set(reales.filter(r=>r.asignacion_id).map(r=>r.asignacion_id+'|'+r.fecha));
  const previstosUsados = new Set();

  // Solicitudes puntuales: al confirmar una niñera (guardarAsignacionDirecta) se crea de una
  // el registro real en Sittings & traslados -- si no se filtra acá, la solicitud confirmada
  // queda como tarjeta aparte, duplicada con el registro real del mismo día.
  const puntuales = (sols||[]).map(s=>({...s, ninieras: s.solicitud_ninieras||[], _fuente:'solicitud'}))
    .filter(s=>{
      const nineraConfirmada = (s.solicitud_ninieras||[]).find(x=>x.estado==='confirmada');
      if(!nineraConfirmada) return true; // sin niñera confirmada todavía, no puede tener registro real
      const yaRegistrado = registradosSet.has(s.fecha+'|'+normaliza(nineraConfirmada.ninera_nombre||'')+'|'+normaliza(s.familia_nombre||''));
      return !yaRegistrado;
    });

  // Horarios fijos: una instancia por cada día visible cuyo día de semana matchee.
  // Si ese día+niñera+familia ya tiene un registro real cargado en Sittings & traslados
  // (registradosSet), NO se agrega la tarjeta del fijo -- si no, queda duplicado: la
  // tarjeta "pendiente" del fijo Y la tarjeta del registro real, para el mismo día.
  const fijas = [];
  for(let i=0;i<n;i++){
    const fechaISO = sumarDiasISO(agendaAncla, i);
    const diaSemana = diaDeFecha(fechaISO);
    // Solo dentro de su vigencia: antes un fijo se dibujaba en TODAS las semanas, pasadas
    // incluidas, con la niñera de hoy -- al cambiarla, el pasado aparecía como de la nueva (E2).
    (asigs||[]).filter(a=>Array.isArray(a.dias) && a.dias.includes(diaSemana) && asignacionVigenteEn(a, fechaISO) && !fijoPausadoEn(pausas, a.id, fechaISO)).forEach(a=>{
      const yaRegistrado = registradosPorAsig.has(a.id+'|'+fechaISO)
        || registradosSet.has(fechaISO+'|'+normaliza(a.ninera_nombre||'')+'|'+normaliza(a.familias?.nombre||''));
      if(yaRegistrado) return; // el registro real (en `registrados`, más abajo) ya cubre este día
      const previsto = previstosPorAsig.get(a.id+'|'+fechaISO) || null;
      if(previsto){
        previstosUsados.add(previsto.id);
        // Un previsto de "no fue" ya está resuelto: se dibuja como cancelado, igual que un registro.
        if(previsto.cancelado) return;
      }
      fijas.push({
        id: 'asig:'+a.id+'@'+fechaISO,
        fecha: fechaISO,
        _fuente: 'asignacion',
        _raw: a,
        _asigId: a.id,
        _yaRegistrado: false,
        familia_nombre: a.familias?.nombre || '(familia)',
        tipo: tipoAsignacion(a),
        hora_inicio: a.hora_inicio,
        hora_fin: a.hora_fin,
        termina_dia_siguiente: fijoCruzaMedianoche(a),
        zona: null,
        cobro_familia: null,
        estado: 'confirmada',
        ninieras: [{ id:'asigninera:'+a.id+'@'+fechaISO, ninera_nombre:(previsto?previsto.ninera_nombre:a.ninera_nombre), estado:'confirmada' }],
        _previsto: previsto,
      });
      if(previsto){
        const f = fijas[fijas.length-1];
        f.hora_inicio = previsto.hora_inicio; f.hora_fin = previsto.hora_fin;
        f.termina_dia_siguiente = !!previsto.termina_dia_siguiente;
        f.cobro_familia = previsto.cobro_familia;
      }
    });
  }

  // Registros ya cargados en Sittings & traslados dentro del rango visible (los previstos
  // que ya se dibujan en la tarjeta de su fijo no se repiten).
  const registrados = (registros||[]).filter(r=>!previstosUsados.has(r.id) || r.cancelado).map(r=>({
    id: 'reg:'+r.id,
    fecha: r.fecha,
    _fuente: 'registro',
    _regId: r.id,
    familia_nombre: r.familia_nombre || '(familia)',
    tipo: r.tipo,
    hora_inicio: r.hora_inicio,
    hora_fin: r.hora_fin,
    termina_dia_siguiente: r.termina_dia_siguiente || false,
    zona: agendaFamilias.find(f=>f.id===r.familia_id)?.zona || null,
    cobro_familia: r.cobro_familia,
    pago_ninera: r.pago_ninera,
    cancelado: r.cancelado || false,
    _esPrevisto: esPrevisto(r),
    // El pedido del que salió (etapa 8): "Cambiar de niñera" y "Cancelar el pedido" en su modal.
    _solicitudId: r.solicitud_id || null,
    _nineraId: r.ninera_id || null,
    _pagado: !!r.pagado,
    estado: 'confirmada',
    ninieras: [{ id:'regninera:'+r.id, ninera_nombre:r.ninera_nombre, estado:'confirmada' }],
  }));

  agendaSolicitudes = [...puntuales, ...fijas, ...registrados];
  renderAgendaGrid();
}

function renderAgendaGrid(){
  const wrap = document.getElementById('agenda-grid-wrap');
  if(!wrap) return;
  const n = agendaDiasVisibles();
  const hoy = todayISO();
  const dias = [];
  for(let i=0;i<n;i++){
    dias.push(sumarDiasISO(agendaAncla, i));
  }
  const porDia = dias.map(fecha=>{
    const esHoy = fecha===hoy;
    const items = agendaSolicitudes
      .filter(s=>s.fecha===fecha && s.estado!=='cancelada')
      .sort((a,b)=>(a.hora_inicio||'').localeCompare(b.hora_inicio||''));
    const d = new Date(fecha+'T00:00:00');
    const diaLabel = new Intl.DateTimeFormat('es-UY',{weekday:'short'}).format(d).replace('.','');
    return { fecha, esHoy, items, numero: d.getDate(), diaLabel };
  });

  if(agendaEnLista()){
    // Celular y tablet vertical: lista vertical, un día abajo del otro — entran los 7 sin apretar
    // columnas ni scrollear al costado, solo hace falta scrollear para abajo.
    // Cada día tiene su propio fondo en el encabezado (no solo una línea fina)
    // para que se distinga bien uno de otro, y cada sitting es una sola línea
    // compacta — así un día con varios sittings no empuja tanto al resto.
    wrap.innerHTML = porDia.map(({fecha, esHoy, items, numero, diaLabel})=>`
      <div style="margin-bottom:18px;">
        <div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;margin-bottom:6px;background:${esHoy?'var(--accent-soft)':'var(--paper)'};">
          <div style="font-size:11px;font-weight:700;color:${esHoy?'var(--accent)':'var(--ink-soft)'};text-transform:uppercase;letter-spacing:0.03em;">${diaLabel}</div>
          <div style="font-size:16px;font-weight:700;color:${esHoy?'var(--accent)':'var(--ink)'};">${numero}</div>
          ${esHoy ? `<div style="font-size:10px;font-weight:700;color:var(--accent);background:var(--bg);padding:2px 7px;border-radius:100px;margin-left:2px;">HOY</div>` : ''}
        </div>
        ${items.length ? items.map(s=>renderAgendaFilaMobile(s)).join('') : '<div class="helper" style="padding:4px 10px;">Sin pedidos</div>'}
      </div>`).join('');
  } else {
    // Compu: columnas lado a lado, cada una crece según su propio contenido.
    wrap.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(${n}, minmax(0,1fr));gap:8px;align-items:start;">
        ${porDia.map(({fecha, esHoy, items, numero, diaLabel})=>`
        <div style="border:1px solid ${esHoy?'var(--accent)':'var(--line)'};border-radius:12px;padding:8px;background:${esHoy?'var(--accent-soft)':'var(--paper)'};">
          <div style="text-align:center;margin-bottom:8px;">
            <div style="font-size:11px;color:${esHoy?'var(--accent)':'var(--ink-soft)'};font-weight:${esHoy?700:400};text-transform:uppercase;">${diaLabel}</div>
            <div style="font-size:16px;font-weight:700;color:${esHoy?'var(--accent)':'var(--ink)'};">${numero}</div>
          </div>
          ${items.length ? items.map(s=>renderAgendaTarjetaDia(s)).join('') : '<div class="helper" style="text-align:center;padding-top:16px;">Sin pedidos</div>'}
        </div>`).join('')}
      </div>
    `;
  }
}
// El pago de la niñera en la tarjeta de un sitting se ve por hora, "$250/h" (25/10/2026, Paulina
// y Delfina): sale del total por las horas reales. Un traslado sigue con su precio por viaje.
function textoPagoAgenda(s){
  const total = Number(s.pago_ninera||0);
  if(s.tipo==='sitting' && total && s.hora_inicio && s.hora_fin){
    const horas = horasSitting(s.hora_inicio, s.hora_fin, !!s.termina_dia_siguiente, null, s.fecha);
    if(horas?.real) return `$${redondearPago(total/horas.real).toLocaleString('es-UY')}/h`;
  }
  return `$${total.toLocaleString('es-UY')}`;
}
function renderAgendaFilaMobile(s){
  const sinAsignar = !s.ninieras.length || s.ninieras.every(x=>x.estado!=='confirmada');
  const horaTxt = s.hora_inicio ? s.hora_inicio.slice(0,5) : '--:--';
  const ninTxt = s.ninieras.length ? s.ninieras.map(x=>(x.ninera_nombre||'').split(' ')[0]).join(' + ') : null;
  const esRegistro = s._fuente==='registro' && !s.cancelado;
  const previsto = !!(s._previsto || s._esPrevisto);
  return `<div style="padding:7px 10px;border-bottom:1px solid var(--line);font-size:13px;cursor:pointer;" onclick="abrirModalSolicitud(${argJs(s.id)})">
    <div style="display:flex;align-items:center;gap:8px;">
      <div style="color:var(--ink-soft);font-variant-numeric:tabular-nums;width:38px;flex-shrink:0;">${horaTxt}</div>
      <div style="flex:1;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escaparHtml(s.familia_nombre)}</div>
      ${s.cancelado
        ? `<span class="badge warn" style="font-size:10px;padding:2px 7px;flex-shrink:0;">Cancelado</span>`
        : `<div style="font-size:11px;font-weight:700;color:${sinAsignar?'var(--warn)':'var(--good)'};flex-shrink:0;">${sinAsignar ? 'Sin asignar' : escaparHtml(ninTxt)}</div>`}
      ${previsto ? `<span class="agenda-previsto">Previsto</span>` : ''}
      ${s.horario_aproximado && !s.cancelado && !esRegistro ? `<span class="badge warn" style="font-size:10px;padding:2px 7px;flex-shrink:0;">aproximado</span>` : ''}
    </div>
    ${esRegistro ? `<div style="display:flex;gap:14px;margin-top:4px;padding-left:46px;font-size:11px;color:var(--ink-soft);">
      <span>Cobro <b style="color:var(--ink);font-family:'IBM Plex Mono',monospace;">$${Number(s.cobro_familia||0).toLocaleString('es-UY')}</b></span>
      <span>Pago <b style="color:var(--ink);font-family:'IBM Plex Mono',monospace;">${textoPagoAgenda(s)}</b></span>
      ${s.zona ? `<span style="margin-left:auto;text-align:right;">${escaparHtml(s.zona)}</span>` : ''}
    </div>` : ''}
  </div>`;
}
function renderAgendaTarjetaDia(s){
  const sinAsignar = !s.ninieras.length || s.ninieras.every(x=>x.estado!=='confirmada');
  const horaTxt = s.hora_inicio ? s.hora_inicio.slice(0,5) : 'Sin hora';
  const ninTxt = s.ninieras.length ? s.ninieras.map(x=>(x.ninera_nombre||'').split(' ')[0]).join(' + ') : null;
  const esRegistro = s._fuente==='registro' && !s.cancelado;
  const previsto = !!(s._previsto || s._esPrevisto);
  return `<div style="background:var(--bg);border-radius:8px;padding:7px 8px;margin-bottom:6px;cursor:pointer;font-size:12px;" onclick="abrirModalSolicitud(${argJs(s.id)})">
    <div style="font-weight:700;color:var(--ink);margin-bottom:2px;">${escaparHtml(s.familia_nombre)}</div>
    <div class="helper" style="margin:0 0 4px;">${horaTxt}${s.horario_aproximado && !s.cancelado && !esRegistro ? ', aproximado' : ''}${previsto ? ` · <span class="agenda-previsto">Previsto</span>` : ''}</div>
    ${s.cancelado
      ? `<span class="badge warn" style="font-size:10.5px;padding:3px 8px;">Cancelado</span>`
      : esRegistro
        ? `<div style="display:flex;justify-content:space-between;font-size:11px;color:var(--ink-soft);margin-bottom:1px;"><span>Cobro</span><span style="font-family:'IBM Plex Mono',monospace;color:var(--ink);font-weight:600;">$${Number(s.cobro_familia||0).toLocaleString('es-UY')}</span></div>
           <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--ink-soft);margin-bottom:6px;"><span>Pago</span><span style="font-family:'IBM Plex Mono',monospace;color:var(--ink);font-weight:600;">${textoPagoAgenda(s)}</span></div>
           ${ninTxt ? `<span class="badge good" style="font-size:10.5px;padding:3px 8px;">${escaparHtml(ninTxt)}</span>` : ''}
           ${s.zona ? `<span class="badge accent" style="font-size:10.5px;padding:3px 8px;">${escaparHtml(s.zona)}</span>` : ''}`
        : `<span class="badge ${sinAsignar?'warn':'good'}" style="font-size:10.5px;padding:3px 8px;">${sinAsignar ? 'Sin asignar' : escaparHtml(ninTxt)}</span>`}
  </div>`;
}

function onHoraSelectChange(){
  actualizarAgendaTotal();
  pintarFinCobroAgenda();
  actualizarAgendaPrecioTraslado();
  actualizarPrecioSugeridoTraslado();
  actualizarCobroPagoPorHorario();
}
// "Hora real 17:46, se cobra hasta 18:00" al registrar un día de un fijo o su reemplazo
// (términos y condiciones). Cada aviso lleva la familia y la fecha del día que se registra.
function pintarFinCobroAgenda(){
  [['agenda-fija-fin-cobro', 'agenda-fija-hi', 'agenda-fija-hf', 'agenda-fija-cruza'],
   ['agenda-fija-rfin-cobro', 'agenda-fija-rhi', 'agenda-fija-rhf', 'agenda-fija-rcruza']].forEach(([id, hi, hf, cruza])=>{
    const box = document.getElementById(id);
    if(!box) return;
    const familia = agendaFamilias.find(f=>f.id===box.dataset.familia);
    const horas = horasSitting(leerHora(hi), leerHora(hf), document.getElementById(cruza)?.checked, familia, box.dataset.fecha);
    const cruceMal = cruceMedianocheMalMarcado(leerHora(hi), leerHora(hf), document.getElementById(cruza)?.checked);
    box.textContent = cruceMal ? AVISO_CRUCE_MEDIANOCHE : textoFinCobrado(leerHora(hf), horas);
    box.style.color = cruceMal ? 'var(--bad)' : '';
  });
}
function selectHora(idPrefix, valHH='', valMM=''){
  const horas = Array.from({length:24},(_,i)=>String(i).padStart(2,'0'));
  const mins = Array.from({length:60},(_,i)=>String(i).padStart(2,'0'));
  return `<div class="timepick">
    <select id="${idPrefix}-hh" onchange="onHoraSelectChange()"><option value="">--</option>${horas.map(h=>`<option value="${h}" ${h===valHH?'selected':''}>${h}</option>`).join('')}</select>
    <span>:</span>
    <select id="${idPrefix}-mm" onchange="onHoraSelectChange()"><option value="">--</option>${mins.map(m=>`<option value="${m}" ${m===valMM?'selected':''}>${m}</option>`).join('')}</select>
  </div>`;
}
function leerHora(idPrefix){
  const hh = document.getElementById(idPrefix+'-hh')?.value;
  if(!hh) return ''; // sin hora elegida, no hay horario — esto sí queda vacío
  const mm = document.getElementById(idPrefix+'-mm')?.value;
  return `${hh}:${mm || '00'}`; // minutos en blanco = :00, para no obligar a tocar los dos selectores siempre
}
function setHoraSelect(idPrefix, hhmm){
  if(!hhmm) return;
  const [hh,mm] = hhmm.slice(0,5).split(':');
  const selHH = document.getElementById(idPrefix+'-hh');
  const selMM = document.getElementById(idPrefix+'-mm');
  if(selHH) selHH.value = hh;
  if(selMM) selMM.value = mm; // ahora el selector tiene los 60 minutos — coincide exacto, sin redondear
}
function mostrarAgendaFamiliaDropdown(){
  const input = document.getElementById('agenda-familia');
  const dd = document.getElementById('agenda-familia-dropdown');
  if(!input || !dd) return;
  const q = normaliza(input.value.trim());
  const matches = agendaFamilias.filter(f=>!q || normaliza(f.nombre).includes(q)).slice(0,8);
  if(!matches.length){
    dd.innerHTML = q ? `<div class="autocomplete-empty">${agendaModoNueva==='repetir' ? 'Ninguna familia coincide.' : 'Ninguna familia coincide — se va a cargar como nueva.'}</div>` : '';
    dd.style.display = q ? 'block' : 'none';
    return;
  }
  dd.innerHTML = matches.map(f=>`<div class="autocomplete-item" onmousedown="elegirAgendaFamilia(${argJs(f.id)})">${escaparHtml(f.nombre)}</div>`).join('');
  dd.style.display = 'block';
}
function ocultarAgendaFamiliaDropdown(){
  setTimeout(()=>{ const dd = document.getElementById('agenda-familia-dropdown'); if(dd) dd.style.display='none'; }, 150);
}
function elegirAgendaFamilia(id){
  const f = agendaFamilias.find(x=>x.id===id);
  if(!f) return;
  document.getElementById('agenda-familia').value = f.nombre;
  const dd = document.getElementById('agenda-familia-dropdown');
  if(dd) dd.style.display = 'none';
  onAgendaFamiliaInput();
}
function onAgendaFamiliaInput(){
  mostrarAgendaFamiliaDropdown();
  const val = document.getElementById('agenda-familia').value;
  const f = familiaNuevaSolicitud();
  const cobroInput = document.getElementById('agenda-cobro');
  const pagoInput = document.getElementById('agenda-pago-hora');
  if(f){
    // Si todavía no marcaron ninguna zona, se precargan las de la familia elegida.
    if(f.zona && !leerZonasChecklist('agenda')) setZonasChecklist('agenda', f.zona);
    if(cobroInput && !cobroInput.value && f.cobro_hora) cobroInput.value = f.cobro_hora;
  }
  if(pagoInput) precargarPagoHoraAgenda();
  prepararRutaAgenda();
  actualizarAgendaTotal();
  if(f || !val.trim()) cerrarFamiliaNuevaFijo(); // eligió una que ya existe: la ficha nueva sobra
  pintarCrearFamiliaFijo();
}
/* Familia nueva desde un fijo (26/12/2026): un fijo necesita la familia cargada (asignaciones.familia_id es
   obligatorio en la base). Antes se mandaba sin familia y salía el error de la base en inglés: el 25/12 una
   admin lo intentó tres veces y el fijo no quedó. La ficha corta se completa acá mismo, sin perder lo cargado,
   como en el registro de un sitting (fichaFamiliaNuevaHtml, sittings.js). En "Puntual" la familia nueva
   sigue entrando solo con el nombre. */
const AVISO_FAMILIAS_NO_LEIDAS = 'No se pudieron leer las familias. Revisá tu conexión y volvé a intentar.';
function pintarCrearFamiliaFijo(){
  const box = document.getElementById('agenda-familia-create');
  if(!box) return;
  const val = document.getElementById('agenda-familia').value.trim();
  const fichaAbierta = !!document.getElementById('agendafam-telefono');
  const ofrecer = agendaModoNueva==='repetir' && val && !familiaNuevaSolicitud() && !fichaAbierta && agendaFamiliasLeidas;
  box.innerHTML = ofrecer ? `<button type="button" class="createbtn" onclick="abrirFamiliaNuevaFijo()">+ Familia nueva "${escaparHtml(val)}"</button>` : '';
}
async function abrirFamiliaNuevaFijo(){
  if(!zonaGruposCache) await cargarZonaGrupos(); // con las zonas ya cargadas el selector no se vuelve a pintar solo
  const panel = document.getElementById('agenda-familia-nueva');
  if(!panel || document.getElementById('agendafam-telefono')) return;
  panel.innerHTML = fichaFamiliaNuevaHtml('agendafam', { cancelar: 'cerrarFamiliaNuevaFijo()', crear: 'crearFamiliaDesdeFijo()' });
  panel.querySelector('.zona-detalle')?.remove(); // "Editar zonas" abre su propio modal en lugar de este
  const dd = document.getElementById('agenda-familia-dropdown');
  if(dd) dd.style.display = 'none';
  pintarCrearFamiliaFijo();
  document.getElementById('agendafam-telefono').focus();
}
function cerrarFamiliaNuevaFijo(){
  const panel = document.getElementById('agenda-familia-nueva');
  if(!panel || !panel.innerHTML) return;
  panel.innerHTML = '';
  pintarCrearFamiliaFijo();
}
let creandoFamiliaFijo = false; // cancelar y abrir otra ficha durante el guardado trae un botón nuevo: conGuardado no lo frena
async function crearFamiliaDesdeFijo(){
  if(creandoFamiliaFijo) return;
  creandoFamiliaFijo = true;
  try{ await guardarFamiliaDesdeFijo(); } finally { creandoFamiliaFijo = false; }
}
async function guardarFamiliaDesdeFijo(){
  const input = document.getElementById('agenda-familia');
  // Se vuelve a leer la lista justo antes: otra admin la pudo crear mientras tanto, y dos familias con el
  // mismo nombre no se distinguen.
  await cargarAgendaBase();
  if(!input.isConnected || !document.getElementById('agendafam-warn')) return; // cerraron la ventana o la ficha
  if(!agendaFamiliasLeidas){ document.getElementById('agendafam-warn').innerHTML = `<div class="warnbox">${AVISO_FAMILIAS_NO_LEIDAS}</div>`; return; }
  if(familiaNuevaSolicitud()){
    document.getElementById('agenda-nueva-warn').innerHTML = '';
    onAgendaFamiliaInput();
    document.getElementById('agenda-familia-dropdown').style.display = 'none';
    toast('Esa familia ya estaba cargada: quedó elegida.');
    return;
  }
  const data = await insertarFamiliaNueva('agendafam', input.value.trim(), agendaFamilias);
  if(!data) return;
  agendaFamilias.push(data);
  if(!input.isConnected){ toast('Familia creada. El fijo no se guardó: se cerró la ventana.'); return; }
  input.value = data.nombre;
  document.getElementById('agenda-nueva-warn').innerHTML = '';
  onAgendaFamiliaInput(); // la reconoce: cierra la ficha y precarga su zona y su tarifa
  document.getElementById('agenda-familia-dropdown').style.display = 'none';
  toast('Familia creada. Hijos, cuentas y notas se agregan desde Familias.');
}
/* Precio por niñera (01/11/2026): "Precio por hora a la niñera" viene con el de la niñera elegida con
   esa familia (precioHoraNinera; sin niñera o sin precio, la tarifa). Lo tipeado a mano no se pisa.
   Los precios de la familia se leen una vez por familia (agendaPreciosFam). */
let agendaPreciosFam = { familiaId: null, filas: null, leida: false }; // filas null: leyéndose (leida false) o no se pudieron leer
function familiaNuevaSolicitud(){
  const val = normaliza((document.getElementById('agenda-familia')?.value || '').trim()); // el teclado del celular deja un espacio al final
  if(!val) return null;
  const conEseNombre = agendaFamilias.filter(f=>normaliza((f.nombre||'').trim())===val);
  // Dos familias pueden llamarse igual: si se está armando el fijo que pidió una, es esa.
  const pedido = fijosPedidos.find(p=>p.id===fijoPedidoArmando);
  return conEseNombre.find(f=>f.id===pedido?.familia_id) || conEseNombre[0] || null;
}
function nineraNuevaSolicitud(){
  const val = (document.getElementById('agenda-ninera')?.value || '').trim();
  return val ? agendaNinierasBase.find(n=>normaliza(n.nombre)===normaliza(val)) || null : null;
}
function preciosNuevaSolicitud(f){ return (f && agendaPreciosFam.familiaId===f.id && agendaPreciosFam.filas) || []; }
async function precargarPagoHoraAgenda(){
  const f = familiaNuevaSolicitud();
  // Si la lectura anterior falló, elegir la niñera la vuelve a probar (31/10/2026).
  const reintentar = agendaPreciosFam.leida && preciosNoLeidos(agendaPreciosFam.filas) && !!nineraNuevaSolicitud();
  if(f && (agendaPreciosFam.familiaId!==f.id || reintentar)){
    const carga = { familiaId: f.id, filas: null, leida: false };
    agendaPreciosFam = carga;
    // Mientras se lee, la tarifa: guardar en ese momento no puede dar un pago de $0 (revisión final,
    // 31/10/2026). Cuando llega la lectura se corrige con el precio de la niñera (si no se tipeó a mano).
    aplicarPagoHoraAgenda(f);
    carga.promesa = leerPreciosNinera(f.id).then(filas=>{ carga.filas = filas; carga.leida = true; });
    await carga.promesa;
    if(agendaPreciosFam!==carga || familiaNuevaSolicitud()?.id!==f.id) return; // mientras tanto cambió la familia
  }
  aplicarPagoHoraAgenda(f);
}
function aplicarPagoHoraAgenda(f){
  const input = document.getElementById('agenda-pago-hora');
  if(!input) return;
  if(f && !input.dataset.tocadoManual){
    input.value = precioHoraNinera(f, nineraNuevaSolicitud()?.id || null, preciosNuevaSolicitud(f)) ?? '';
    actualizarAgendaPagoPreview();
  }
  pintarGuardarPrecioAgenda();
}
// Guardar con la lectura en camino (27/12/2026): como esperarPreciosSit (sittings.js). Sin niñera no hay
// pago que calcular: no se espera nada.
async function esperarPreciosAgenda(){
  if(document.getElementById('agenda-tipo')?.value!=='sitting' || !nineraNuevaSolicitud()) return true;
  if(!agendaPreciosFam.promesa || agendaPreciosFam.leida) return true;
  const token = modalToken;
  while(agendaPreciosFam.promesa && !agendaPreciosFam.leida) await agendaPreciosFam.promesa;
  if(!modalSigueAbierto(token)) return false;
  aplicarPagoHoraAgenda(familiaNuevaSolicitud());
  return nadaNuevoTrasEsperarPrecios('agenda-precios-aviso', 'agenda-guardar-precio-wrap', nineraNuevaSolicitud()?.nombre);
}
// La lectura de los precios falló (la tabla existe): el precio por hora va con la tarifa, con el aviso a
// la vista (avisoPreciosNoLeidosTarifa, core.js). Solo con niñera elegida: sin niñera no se guarda pago.
function pintarAvisoPreciosAgenda(){
  const box = document.getElementById('agenda-precios-aviso');
  if(!box) return;
  const f = familiaNuevaSolicitud(), n = nineraNuevaSolicitud();
  const falla = f && n && document.getElementById('agenda-tipo')?.value==='sitting'
    && agendaPreciosFam.familiaId===f.id && agendaPreciosFam.leida && preciosNoLeidos(agendaPreciosFam.filas);
  box.innerHTML = falla ? `<div class="warnbox" style="margin:-4px 0 10px;">${escaparHtml(avisoPreciosNoLeidosTarifa(n.nombre))}</div>` : '';
}
// "Guardar como precio de [niñera] con esta familia" (respuesta 3 de Diego, 31/10/2026): con niñera
// elegida y otro precio por hora tipeado a mano. Tildada solo si esa niñera no tiene precio con esa
// familia; si ya tiene, destildada (un precio especial de un día no pisa el guardado).
function pintarGuardarPrecioAgenda(){
  pintarAvisoPreciosAgenda();
  const wrap = document.getElementById('agenda-guardar-precio-wrap'), chk = document.getElementById('agenda-guardar-precio');
  if(!wrap || !chk) return;
  const input = document.getElementById('agenda-pago-hora');
  const f = familiaNuevaSolicitud(), n = nineraNuevaSolicitud();
  const casilla = f && n && document.getElementById('agenda-tipo')?.value==='sitting'
    ? casillaPrecioNinera({ familiaId: f.id, nineraId: n.id, filas: agendaPreciosFam.familiaId===f.id ? agendaPreciosFam.filas : null,
        valor: input?.value, tocadoManual: !!input?.dataset.tocadoManual, pagoActual: precioHoraNinera(f, n.id, preciosNuevaSolicitud(f)) })
    : null;
  if(!casilla){ wrap.style.display = 'none'; return; }
  const clave = f.id+'|'+n.id;
  if(chk.dataset.par!==clave){ chk.checked = casilla.tildada; chk.dataset.par = clave; }
  document.getElementById('agenda-guardar-precio-txt').textContent = `Guardar como precio de ${n.nombre} con esta familia`;
  wrap.style.display = '';
}
function precioNineraAGuardarAgenda(){
  const wrap = document.getElementById('agenda-guardar-precio-wrap');
  if(!wrap || wrap.style.display==='none' || !document.getElementById('agenda-guardar-precio')?.checked) return null;
  const f = familiaNuevaSolicitud(), n = nineraNuevaSolicitud();
  if(!f || !n) return null;
  return { familiaId: f.id, nineraId: n.id, nineraNombre: n.nombre, pagoHora: redondearPago(document.getElementById('agenda-pago-hora').value), // sin centavos, como en la ficha
    nueva: !preciosNuevaSolicitud(f).some(p=>p.ninera_id===n.id) };
}
function onAgendaCruzaChange(){
  const cruza = document.getElementById('agenda-cruza-medianoche').checked;
  const wrapFin = document.getElementById('agenda-hora-fin-wrap');
  if(wrapFin) wrapFin.querySelector('.helper')?.remove();
  if(cruza && wrapFin){
    wrapFin.insertAdjacentHTML('beforeend', `<div class="helper" style="margin-top:4px;">Termina al día siguiente, a esta hora.</div>`);
  }
  actualizarAgendaTotal();
}
function onAgendaTipoChange(){
  const tipo = document.getElementById('agenda-tipo').value;
  avisoCarsittingNuevaSolicitud();
  pintarBotonNuevaSolicitud();
  document.getElementById('agenda-campo-sitting').style.display = tipo==='sitting' ? '' : 'none';
  document.getElementById('agenda-campo-traslado').style.display = tipo==='traslado' ? '' : 'none';
  document.getElementById('agenda-campo-traslado-cobro').style.display = tipo==='traslado' ? '' : 'none';
  document.getElementById('agenda-campo-pago-hora').style.display = tipo==='sitting' ? '' : 'none';
  document.getElementById('agenda-total-preview').textContent = '';
  document.getElementById('agenda-pago-preview').textContent = '';
  pintarGuardarPrecioAgenda();
  // En un traslado la zona es la de origen, y la ruta viene precargada con lo último de la familia (etapa 11).
  setZonasChecklist('agenda', leerZonasChecklist('agenda'), tipo==='traslado' ? 'Zona de origen' : 'Zona');
  if(tipo==='traslado') prepararRutaAgenda();
  if(tipo==='traslado' && !tarifaTrasladoConfig) cargarTarifaTrasladoConfig().then(actualizarAgendaPrecioTraslado);
  if(tipo==='traslado') actualizarAgendaPrecioTraslado();
}
// Origen y destino de "+ Nueva solicitud" (pedidos.js, htmlRutaTraslado): se leen de nuevo si cambia la familia.
function prepararRutaAgenda(){
  if(document.getElementById('agenda-tipo')?.value !== 'traslado') return;
  const f = familiaNuevaSolicitud();
  const id = f ? f.id : null;
  if(rutasTraslado.agenda && rutasTraslado.agenda.familiaId === id) return;
  prepararRutaTraslado('agenda', 'agenda', id, { onKm: actualizarAgendaPrecioTraslado });
}
// Mismo cálculo que en Sittings & traslados (tarifa base + km × precio/km, con recargo
// horario) -- antes esta pantalla nunca miraba los km, usaba siempre la tarifa por hora
// de un sitting común, aunque el tipo elegido fuera Traslado.
function actualizarAgendaPrecioTraslado(){
  const box = document.getElementById('agenda-traslado-precio-box');
  if(!box) return;
  if(!tarifaTrasladoConfig){ box.style.display='none'; return; }
  const km = Number(document.getElementById('agenda-km')?.value||0);
  box.style.display = '';
  if(!km){ box.innerHTML = `<div class="helper" style="margin:0;">Cargá los km para ver el precio sugerido.</div>`; return; }
  const { cobro, pago } = precioTrasladoPorKm(km, leerHora('agenda-hora-inicio'));
  const cobroInput = document.getElementById('agenda-cobro-traslado');
  if(cobroInput && !cobroInput.dataset.tocadoManual){ cobroInput.value = cobro; marcarCampoSugerido('agenda-cobro-traslado'); }
  const pagoInput = document.getElementById('agenda-pago-traslado');
  if(pagoInput && !pagoInput.dataset.tocadoManual){ pagoInput.value = pago; marcarCampoSugerido('agenda-pago-traslado'); }
  box.innerHTML = `
    <div class="helper" style="margin:0;">Precio sugerido: <b>$${cobro.toLocaleString('es-UY')}</b> a cobrar y <b>$${pago.toLocaleString('es-UY')}</b> a la niñera (ya cargados abajo, con el borde punteado — los podés editar).</div>`;
}
// "Pago a la niñera: $750 (3 h)": el precio por hora a la niñera por las horas reales (a la
// niñera se le paga la hora real, sin el redondeo de los términos). Solo sittings con hora de fin.
function actualizarAgendaPagoPreview(){
  const el = document.getElementById('agenda-pago-preview');
  if(!el) return;
  const pagoHora = Number(document.getElementById('agenda-pago-hora')?.value||0);
  const hi = leerHora('agenda-hora-inicio'), hf = leerHora('agenda-hora-fin');
  const cruza = document.getElementById('agenda-cruza-medianoche')?.checked;
  const horas = document.getElementById('agenda-tipo')?.value==='sitting' && pagoHora && hi && hf && !cruceMedianocheMalMarcado(hi, hf, cruza)
    ? horasSitting(hi, hf, cruza, null, document.getElementById('agenda-nueva-fecha')?.value) : null;
  el.textContent = horas ? `Pago a la niñera: $${redondearPago(pagoHora*horas.real).toLocaleString('es-UY')} (${textoDuracion(horas.real)})${porDiaAgenda()}` : '';
}
function actualizarAgendaTotal(){
  actualizarAgendaPagoPreview();
  const el = document.getElementById('agenda-total-preview');
  if(!el) return;
  if(document.getElementById('agenda-tipo')?.value==='traslado'){ el.textContent=''; return; }
  const tarifa = Number(document.getElementById('agenda-cobro')?.value||0);
  const hi = leerHora('agenda-hora-inicio');
  const hf = leerHora('agenda-hora-fin');
  const cruza = document.getElementById('agenda-cruza-medianoche')?.checked;
  if(cruceMedianocheMalMarcado(hi, hf, cruza)){ el.textContent = AVISO_CRUCE_MEDIANOCHE; return; }
  if(tarifa && hi && !hf){ el.textContent = 'Sin hora de fin: el total se calcula cuando se cargue a qué hora terminó.'; return; }
  if(!tarifa || !hi || !hf){ el.textContent=''; return; }
  const familia = agendaFamilias.find(f=>normaliza(f.nombre)===normaliza(document.getElementById('agenda-familia')?.value||''));
  const horas = horasSitting(hi, hf, cruza, familia, document.getElementById('agenda-nueva-fecha')?.value);
  if(!horas){ el.textContent = !cruza ? 'La hora de fin tiene que ser después de la de inicio (o marcá "Termina al día siguiente").' : ''; return; }
  const finCobro = textoFinCobrado(hf, horas);
  el.textContent = `Total estimado: $${redondearCobro(tarifa*horas.cobro).toLocaleString('es-UY')} (${textoDuracion(horas.cobro)})${finCobro ? ' · '+finCobro : ''}${porDiaAgenda()}`;
}
function porDiaAgenda(){ return fechasNuevaSolicitud().length>1 ? ', cada día' : ''; }
let agendaModoNueva = 'puntual';
const AYUDA_MODO_AGENDA = {
  puntual: 'Un día, o varios con el mismo horario.',
  repetir: 'Todas las semanas, los mismos días, hasta que lo termines.',
};
/* Varios días de una vez (28/12/2026, pedido de Diego): en "Puntual", la fecha elegida y los 6 días siguientes. Cada
   día tildado es su propio pedido (y su registro, si va con niñera), como si se cargaran de a uno: no queda un fijo. */
function pintarDiasAgenda(){
  const cont = document.getElementById('agenda-dias'), fecha = document.getElementById('agenda-nueva-fecha')?.value;
  if(!cont) return;
  const antes = fechasNuevaSolicitud().slice(1); // al cambiar la fecha quedan los días tildados a mano que siguen a la vista
  cont.innerHTML = !fecha ? '' : Array.from({ length: 7 }, (_, i)=>sumarDiasISO(fecha, i)).map((f, i)=>{
    const va = i===0 || antes.includes(f);
    return `<button type="button" class="diabtn${va ? ' selected' : ''}" data-fecha="${f}" aria-pressed="${va}" aria-label="${escaparHtml(fechaLargaAviso(f))}"${i===0 ? ' disabled' : ''} onclick="toggleDiaAgenda(this)">${DIAS_CORTO[diaDeFecha(f)]}<b>${Number(f.slice(8))}</b></button>`;
  }).join('');
  pintarBotonNuevaSolicitud();
  actualizarAgendaTotal();
}
function toggleDiaAgenda(btn){
  btn.setAttribute('aria-pressed', String(btn.classList.toggle('selected')));
  pintarBotonNuevaSolicitud();
  actualizarAgendaTotal();
}
function fechasNuevaSolicitud(){
  return [...document.querySelectorAll('#agenda-dias .diabtn.selected')].map(b=>b.dataset.fecha);
}
// "lun 5, mié 7 y vie 9"
function textoFechasCortas(fechas){
  const dias = fechas.map(f=>`${new Date(f+'T12:00:00').toLocaleDateString('es-UY', { weekday: 'short' }).replace('.', '')} ${Number(f.slice(8))}`);
  return dias.length>1 ? `${dias.slice(0, -1).join(', ')} y ${dias[dias.length-1]}` : dias.join('');
}
// El botón dice cuántos va a crear y qué días.
function pintarBotonNuevaSolicitud(){
  const boton = document.getElementById('agenda-nueva-guardar');
  if(!boton || boton.dataset.guardando) return;
  const fechas = agendaModoNueva==='puntual' ? fechasNuevaSolicitud() : [];
  boton.textContent = fechas.length>1
    ? `Crear ${fechas.length} ${document.getElementById('agenda-tipo').value==='traslado' ? 'traslados' : 'sittings'}: ${textoFechasCortas(fechas)}`
    : 'Guardar solicitud';
}
function onAgendaModoChange(modo){
  agendaModoNueva = modo;
  document.getElementById('agenda-modo-puntual-btn').classList.toggle('selected', modo==='puntual');
  document.getElementById('agenda-modo-repetir-btn').classList.toggle('selected', modo==='repetir');
  document.getElementById('agenda-bloque-puntual').style.display = modo==='puntual' ? 'block' : 'none';
  document.getElementById('agenda-bloque-repetir').style.display = modo==='repetir' ? 'block' : 'none';
  document.getElementById('agenda-familia').placeholder = modo==='repetir' ? 'Escribí el nombre de la familia' : 'Escribí el nombre — si es nueva, se carga igual';
  document.getElementById('agenda-modo-ayuda').textContent = AYUDA_MODO_AGENDA[modo];
  pintarBotonNuevaSolicitud();
  if(modo!=='repetir') cerrarFamiliaNuevaFijo();
  pintarCrearFamiliaFijo();
}
function toggleAgendaDia(btn){
  btn.classList.toggle('selected');
  renderAgendaHorarioPorDia();
}
function onAgendaRepetirVariaChange(){
  const varia = document.getElementById('agenda-repetir-varia').checked;
  document.getElementById('agenda-repetir-horario-unico').style.display = varia ? 'none' : 'grid';
  document.getElementById('agenda-repetir-horario-por-dia').style.display = varia ? 'block' : 'none';
  if(varia) renderAgendaHorarioPorDia();
}
function renderAgendaHorarioPorDia(){
  const cont = document.getElementById('agenda-repetir-horario-por-dia');
  if(!cont || cont.style.display==='none') return;
  const dias = [...document.querySelectorAll('#agenda-repetir-dias .daybtn.selected')].map(b=>b.dataset.dia);
  if(!dias.length){ cont.innerHTML = '<div class="helper">Elegí los días primero.</div>'; return; }
  cont.innerHTML = dias.map(d=>`
    <div class="grid3" style="align-items:end;margin-bottom:8px;">
      <div class="field" style="margin-bottom:0;"><label>${DIAS_CORTO[d]}</label></div>
      <div class="field" style="margin-bottom:0;">${selectHora('agenda-rep-hi-'+d)}</div>
      <div class="field" style="margin-bottom:0;">${selectHora('agenda-rep-hf-'+d)}</div>
    </div>`).join('');
}
function abrirModalNuevaSolicitud(){
  agendaModoNueva = 'puntual';
  fijoPedidoArmando = null;
  delete rutasTraslado.agenda; // la ruta se lee de nuevo en cada solicitud
  agendaPreciosFam = { familiaId: null, filas: null, leida: false }; // se leen de nuevo en cada solicitud

  const html = `
    <h2>Nueva solicitud</h2>
    <div class="field" style="position:relative;">
      <label>Familia</label>
      <input type="text" id="agenda-familia" autocomplete="off" oninput="onAgendaFamiliaInput()" onfocus="mostrarAgendaFamiliaDropdown()" onblur="ocultarAgendaFamiliaDropdown()" placeholder="Escribí el nombre — si es nueva, se carga igual">
      <div id="agenda-familia-dropdown" class="autocomplete-dropdown" style="display:none;"></div>
      <div id="agenda-familia-create"></div>
    </div>
    <div id="agenda-familia-nueva"></div>
    <div class="tiporow" style="margin-bottom:14px;">
      <button type="button" class="tipobtn selected" id="agenda-modo-puntual-btn" onclick="onAgendaModoChange('puntual')">Puntual</button>
      <button type="button" class="tipobtn" id="agenda-modo-repetir-btn" onclick="onAgendaModoChange('repetir')">Fijo (se repite)</button>
    </div>
    <div class="helper" id="agenda-modo-ayuda" style="margin:-6px 0 12px;">${AYUDA_MODO_AGENDA.puntual}</div>
    <div id="agenda-bloque-puntual">
      <div class="grid2">
        <div class="field"><label>Tipo</label><select id="agenda-tipo" onchange="onAgendaTipoChange()"><option value="sitting">Sitting</option><option value="traslado">Traslado</option></select></div>
        <div class="field"><label>Fecha</label><input type="date" id="agenda-nueva-fecha" value="${agendaAncla}" oninput="pintarDiasAgenda()"></div>
      </div>
      <div class="field"><label id="agenda-dias-label">Más días con el mismo horario (opcional)</label>
        <div class="diasrow" id="agenda-dias" role="group" aria-labelledby="agenda-dias-label"></div>
      </div>
      <div class="field" style="position:relative;"><label>Niñera (opcional)</label>
        <input type="text" id="agenda-ninera" autocomplete="off" placeholder="Si ya sabés quién va, queda asignada y cargada en Sittings">
        <div id="agenda-ninera-dropdown" class="autocomplete-dropdown" style="display:none;"></div>
      </div>
      <div id="agenda-carsitting-aviso"></div>
      ${checklistZonas('agenda', '', 'Zona')}
      <div id="agenda-campo-traslado" style="display:none;">${htmlRutaTraslado('agenda')}</div>
      <div class="grid3">
        <div class="field"><label>Hora inicio</label>${selectHora('agenda-hora-inicio')}</div>
        <div class="field" id="agenda-hora-fin-wrap"><label>Hora fin</label>${selectHora('agenda-hora-fin')}</div>
        <div class="field" id="agenda-campo-sitting"><label>Precio por hora a la familia</label><div class="moneyfield por-hora"><input type="number" id="agenda-cobro" oninput="actualizarAgendaTotal()"></div></div>
      </div>
      <div class="grid3" id="agenda-campo-pago-hora">
        <div class="field"><label>Precio por hora a la niñera</label><div class="moneyfield por-hora"><input type="number" id="agenda-pago-hora" oninput="marcarCampoEditadoManual('agenda-pago-hora');actualizarAgendaPagoPreview();pintarGuardarPrecioAgenda()"></div></div>
      </div>
      <label class="chk chk-largo" id="agenda-guardar-precio-wrap" style="display:none;margin:-4px 0 10px;"><input type="checkbox" id="agenda-guardar-precio"> <span id="agenda-guardar-precio-txt"></span></label>
      <div id="agenda-precios-aviso"></div>
      <div id="agenda-traslado-precio-box" style="display:none;margin:-4px 0 10px;"></div>
      <div class="grid2" id="agenda-campo-traslado-cobro" style="display:none;">
        <div class="field"><label>Cobro total del traslado</label><div class="moneyfield"><input type="number" id="agenda-cobro-traslado" oninput="marcarCampoEditadoManual('agenda-cobro-traslado')"></div></div>
        <div class="field"><label>Pago a la niñera por viaje</label><div class="moneyfield"><input type="number" id="agenda-pago-traslado" oninput="marcarCampoEditadoManual('agenda-pago-traslado')"></div></div>
      </div>
      <label class="chk" style="margin:-4px 0 10px;"><input type="checkbox" id="agenda-cruza-medianoche" onchange="onAgendaCruzaChange()"> Termina al día siguiente</label>
      <label class="chk" style="margin:-4px 0 10px;"><input type="checkbox" id="agenda-aproximado"> Horario aproximado (se puede extender)</label>
      <div class="helper" id="agenda-total-preview" style="min-height:16px;"></div>
      <div class="helper" id="agenda-pago-preview" style="min-height:16px;margin-top:2px;"></div>
    </div>
    <div id="agenda-bloque-repetir" style="display:none;">
      <div class="field" style="position:relative;"><label>Niñera</label>
        <input type="text" id="agenda-repetir-ninera" autocomplete="off" placeholder="Escribí el nombre de la niñera">
        <div id="agenda-repetir-ninera-dropdown" class="autocomplete-dropdown" style="display:none;"></div>
      </div>
      <div class="grid2">
        <div class="field"><label>Tipo</label><select id="agenda-repetir-tipo"><option value="sitting">Sitting</option><option value="traslado">Traslado</option></select></div>
        <div class="field"><label>Desde</label><input type="date" id="agenda-repetir-desde" value="${todayISO()}"></div>
      </div>
      <div class="grid2">
        <div class="field"><label>Cobro por traslado (solo traslados)</label><div class="moneyfield"><input type="number" id="agenda-repetir-cobro"></div></div>
        <div class="field"><label>Pago a la niñera por traslado</label><div class="moneyfield"><input type="number" id="agenda-repetir-pago"></div></div>
      </div>
      <div class="field"><label>Días</label>
        <div class="dayrow" id="agenda-repetir-dias">
          ${['L','M','X','J','V','S','D'].map(d=>`<button type="button" class="daybtn" data-dia="${d}" onclick="toggleAgendaDia(this)">${DIAS_CORTO[d]}</button>`).join('')}
        </div>
      </div>
      <label class="chk"><input type="checkbox" id="agenda-repetir-varia" onchange="onAgendaRepetirVariaChange()"> El horario cambia según el día</label>
      <div id="agenda-repetir-horario-unico" class="grid2" style="margin-top:6px;">
        <div class="field"><label>Hora inicio</label>${selectHora('agenda-rep-hi')}</div>
        <div class="field"><label>Hora fin</label>${selectHora('agenda-rep-hf')}</div>
      </div>
      <div id="agenda-repetir-horario-por-dia" style="display:none;margin-top:6px;"></div>
    </div>
    <div id="agenda-nueva-direccion"></div>
    <div id="agenda-nueva-warn"></div>
    <button class="btn primary" id="agenda-nueva-guardar" style="width:100%;margin-top:6px;" onclick="conGuardado(this, ()=>guardarSolicitud())">Guardar solicitud</button>
  `;
  abrirModal(html);
  pintarDiasAgenda();
  // El modal se arma en el momento: el autocompletar se engancha ya (con un setTimeout, lo que
  // se escribía en esos primeros milisegundos no abría la lista; 06/10/2026, falló en el CI).
  attachAutocomplete('agenda-repetir-ninera', 'agenda-repetir-ninera-dropdown', ()=>agendaNinierasBase, ()=>{});
  // Solicitud en un paso (25/10/2026): la niñera se puede elegir acá mismo; solo las que hacen
  // ese tipo de servicio (el tipo se lee al escribir, por si cambia).
  // Cada niñera puede tener su precio con esa familia: elegirla (o cambiarla) lo precarga.
  attachAutocomplete('agenda-ninera', 'agenda-ninera-dropdown', ()=>agendaNinierasBase.filter(n=>nineraHaceTipo(n, document.getElementById('agenda-tipo')?.value)), ()=>{ precargarPagoHoraAgenda(); avisoCarsittingNuevaSolicitud(); }, {sinCoincidencias:'Ninguna niñera coincide.'});
}
// Un traslado con una niñera sin el carsitting aprobado (etapa 10): aviso sin frenar (ninieras.js).
function avisoCarsittingNuevaSolicitud(){
  const n = document.getElementById('agenda-tipo')?.value === 'traslado' ? nineraNuevaSolicitud() : null;
  pintarAvisoCarsitting('agenda-carsitting-aviso', n ? n.id : null, n ? n.nombre : '');
}
// Sitting: cualquiera menos las que solo hacen traslados; traslado: "Traslados" o "Ambas".
function nineraHaceTipo(n, tipo){
  return tipo==='traslado' ? (n.tipo==='Traslados' || n.tipo==='Ambas') : (n.tipo!=='Traslados');
}
async function guardarSolicitud(){
  if(agendaModoNueva==='repetir') return await guardarAsignacionFijaNueva();
  return await guardarSolicitudPuntual();
}
async function guardarSolicitudPuntual(){
  if(!(await esperarPreciosAgenda())) return;
  const familiaTxt = document.getElementById('agenda-familia').value.trim();
  const tipo = document.getElementById('agenda-tipo').value;
  const zona = leerZonasChecklist('agenda');
  const fecha = document.getElementById('agenda-nueva-fecha').value;
  const horaInicio = leerHora('agenda-hora-inicio');
  const horaFin = leerHora('agenda-hora-fin');
  const cruza = document.getElementById('agenda-cruza-medianoche').checked;
  const tarifa = document.getElementById('agenda-cobro').value;
  const warn = document.getElementById('agenda-nueva-warn');
  if(!familiaTxt || !fecha || !horaInicio){ warn.innerHTML = '<div class="warnbox">Completá al menos familia, fecha y hora de inicio.</div>'; return; }
  if(!agendaFamilias.some(f=>normaliza(f.nombre)===normaliza(familiaTxt)) && !(await confirmarNombreNuevo(familiaTxt, agendaFamilias, 'familia'))) return;
  if(!cruza && horaFin && horaFin <= horaInicio){
    warn.innerHTML = '<div class="warnbox">La hora de fin tiene que ser después de la de inicio. Si termina pasada la medianoche, marcá "Termina al día siguiente".</div>';
    return;
  }
  if(cruceMedianocheMalMarcado(horaInicio, horaFin, cruza)){ warn.innerHTML = `<div class="warnbox">${escaparHtml(AVISO_CRUCE_MEDIANOCHE)}</div>`; return; }
  const fam = agendaFamilias.find(f=>normaliza(f.nombre)===normaliza(familiaTxt));
  // La ruta de un traslado (etapa 11): no es obligatoria para guardar, sí para mandarlo por la app.
  const ruta = tipo==='traslado' ? leerRutaTraslado('agenda') : null;
  // Uno o varios días con el mismo horario: las horas que se cobran salen de cada fecha (los términos de la familia).
  const tildadas = fechasNuevaSolicitud();
  const fechas = tildadas[0]===fecha ? tildadas : [fecha];
  const cobroDe = f => {
    if(tipo==='traslado'){
      // Traslado: el total ya viene armado (por km, o tipeado a mano) — no se multiplica por
      // horas, eso es solo para sitting.
      const cobroTraslado = document.getElementById('agenda-cobro-traslado')?.value;
      return cobroTraslado ? Number(cobroTraslado) : null;
    }
    const horas = tarifa && horaFin ? horasSitting(horaInicio, horaFin, cruza, fam, f) : null;
    return horas ? redondearCobro(Number(tarifa)*horas.cobro) : null;
  };
  // Solicitud en un paso (25/10/2026): si ya viene con niñera, queda confirmada, con su niñera y
  // cargada en Sittings & traslados, con los mismos avisos que al asignar desde la tarjeta.
  const nineraTxt = document.getElementById('agenda-ninera')?.value.trim() || '';
  let ninera = null, direccion = null;
  const pagoDe = f => {
    if(tipo==='traslado') return redondearPago(Number(document.getElementById('agenda-pago-traslado')?.value)||0);
    const pagoHora = Number(document.getElementById('agenda-pago-hora')?.value)||0;
    const horas = horaFin ? horasSitting(horaInicio, horaFin, cruza, fam, f) : null;
    return horas && pagoHora ? redondearPago(pagoHora*horas.real) : 0; // sin hora de fin va en $0, como el registro
  };
  // Se calculan ahora: si cierra la ventana mientras se guarda, los campos ya no están.
  const cobros = Object.fromEntries(fechas.map(f=>[f, cobroDe(f)])), pagos = Object.fromEntries(fechas.map(f=>[f, pagoDe(f)]));
  if(nineraTxt){
    ninera = agendaNinierasBase.find(n=>normaliza(n.nombre)===normaliza(nineraTxt));
    if(!ninera){ warn.innerHTML = '<div class="warnbox">Elegí una niñera de la lista (o dejá el campo vacío para asignarla después).</div>'; return; }
    // Sin tarifa el campo queda vacío: se pide, así no se guarda en $0 sin que nadie lo vea (28/12/2026).
    if((tipo==='traslado' || horaFin) && !document.getElementById(tipo==='traslado' ? 'agenda-pago-traslado' : 'agenda-pago-hora')?.value.trim()){
      warn.innerHTML = '<div class="warnbox">Falta el pago a la niñera. Si no se le paga, escribí 0.</div>'; return;
    }
    // Pasa por "Asignar" (etapa 8, 02/11/2026; decisiones 6.5): la dirección es obligatoria en un sitting, como al
    // asignar desde la tarjeta. Se pide antes de crear nada, así no queda un pedido a medias.
    if(tipo==='sitting' && fam){
      const campoDir = document.getElementById('agenda-asignar-direccion');
      direccion = campoDir ? campoDir.value.trim() : null;
      if(campoDir && !campoDir.value.trim()){ warn.innerHTML = '<div class="warnbox">Falta la dirección de la familia. Escribila para asignar: la niñera la ve cuando queda confirmada.</div>'; return; }
      if(!campoDir){
        const { data: fd, error: eDir } = await sb.from('familias').select('direccion').eq('id', fam.id).maybeSingle();
        if(eDir){ warn.innerHTML = errBox(eDir); return; }
        if(!String(fd?.direccion || '').trim()){
          const lugar = document.getElementById('agenda-nueva-direccion');
          if(lugar) lugar.innerHTML = campoDireccionAsignar();
          warn.innerHTML = '<div class="warnbox">Falta la dirección de la familia. Escribila para asignar: la niñera la ve cuando queda confirmada.</div>';
          return;
        }
      }
    }
    // La doble reserva y la familia ya cubierta, en la base (como "Asignar"), antes de crear el pedido.
    const revisados = await Promise.all(fechas.map(async f=>({ f,
      choque: await chequearDobleReservaDB(ninera.nombre, f, horaInicio, horaFin || null, { familiaId: fam?.id || null }),
      cubierta: fam ? await chequearFamiliaYaCubierta(fam.id, f, horaInicio, horaFin || null, ninera.nombre, null) : null })));
    const sinLeer = { choque: false, cubierta: false }; // "no se pudo revisar" se pregunta una vez, no una por día
    for(const { f, choque, cubierta } of revisados){
      if(!(choque?.sinLeer && sinLeer.choque) && !(await avisarSiDobleReserva(choque && { fecha: f, ...choque }, ninera.nombre, 'Asignar igual'))) return;
      if(!(cubierta?.sinLeer && sinLeer.cubierta) && !(await avisarSiFamiliaYaCubierta(cubierta && fechas.length>1 ? { ...cubierta, fecha: cubierta.fecha || f } : cubierta, familiaTxt, 'Sí, van dos'))) return;
      sinLeer.choque ||= !!choque?.sinLeer;
      sinLeer.cubierta ||= !!cubierta?.sinLeer;
    }
  }
  // Sin hora de fin no hay total: la tarifa por hora no es lo que se cobra. Antes se guardaba la
  // tarifa como cobro total y pasaba así al registro al asignar (auditoría, 21/10/2026). El total
  // se calcula cuando se carga la hora de fin en Sittings & traslados.
  const solicitudes = fechas.map(f=>({
    familia_id: fam ? fam.id : null,
    familia_nombre: familiaTxt,
    tipo, zona: zona || (fam ? fam.zona : null),
    fecha: f, hora_inicio: horaInicio, hora_fin: horaFin || null,
    termina_dia_siguiente: cruza,
    horario_aproximado: !!document.getElementById('agenda-aproximado')?.checked,
    cobro_familia: cobros[f],
    ...(ruta ? { origen: ruta.origen, destino: ruta.destino, destino_zona: ruta.destino_zona, km: ruta.km } : {}),
    // Con niñera nace sin asignar y la toma "Asignar" (asignarNineraAlPedido), como cualquier pedido (etapa 8).
    estado: 'sin_asignar',
  }));
  const solicitud = solicitudes[0];
  const marcaAproximado = solicitud.horario_aproximado;
  // Varios días entran juntos o no entra ninguno.
  const insertar = async ()=>{
    if(solicitudes.length===1){
      const r = await sb.from('solicitudes').insert(solicitud).select('id').single();
      return { error: r.error, creadas: r.data ? [{ ...solicitud, id: r.data.id }] : [] };
    }
    const r = await sb.from('solicitudes').insert(solicitudes).select('id,fecha');
    return { error: r.error, creadas: (r.data||[]).map(x=>({ ...solicitudes.find(y=>y.fecha===x.fecha), id: x.id })) };
  };
  const precioNinera = ninera && tipo==='sitting' ? precioNineraAGuardarAgenda() : null;
  let { creadas, error } = await insertar();
  // Base sin la migración de la etapa 11: se guarda sin la ruta y se avisa.
  const conRuta = !!(ruta && (ruta.origen || ruta.destino || ruta.destino_zona || ruta.km));
  let sinRuta = false;
  if(esFaltaColumnaRuta(error)){
    solicitudes.forEach(s=>['origen', 'destino', 'destino_zona', 'km'].forEach(c=>{ delete s[c]; }));
    sinRuta = conRuta;
    ({ creadas, error } = await insertar());
  }
  // Base sin la migración de la etapa 6: se guarda igual, sin la marca, y se avisa (como el ticket de WhatsApp).
  if(esFaltaColumnaSolicitudApp(error)){
    solicitudes.forEach(s=>{ delete s.horario_aproximado; });
    ({ creadas, error } = await insertar());
  }
  if(error){ warn.innerHTML = errBox(error); return; }
  agendaAncla = fecha;
  const lbl = document.getElementById('agenda-fecha-label');
  if(lbl) lbl.textContent = agendaRangoLabel();
  if(ninera && creadas.length>1){
    if(!(await asignarVariosDias(creadas, ninera, fam || null, pagos, direccion))) return;
  } else if(ninera){
    // La misma asignación que "Asignar": toma el pedido, guarda la dirección, carga la niñera y el registro, y abre
    // la confirmación para la madre (que reemplaza este modal). Ya se miraron la doble reserva y la familia.
    const asignada = await asignarNineraAlPedido({ s: { ...creadas[0], ninieras: [] }, ninera, familia: fam || null, pago: pagos[fecha],
      direccion, warnId: 'agenda-nueva-warn', yaChequeado: true });
    if(!asignada){
      // El pedido quedó guardado sin niñera: "Guardar solicitud" no puede crear otro. Se cierra y se asigna desde la tarjeta.
      warn.insertAdjacentHTML('beforeend', '<div class="warnbox">El pedido quedó guardado sin niñera: cerrá y asignala desde la tarjeta.</div>');
      guardarPasaACerrar();
      return;
    }
  } else {
    cerrarModal();
    await cargarAgendaSolicitudes();
    actualizarAgendaBadge();
    toast(creadas.length>1 ? `Quedaron ${creadas.length} pedidos sin niñera: ${textoFechasCortas(fechas)}.` : 'Solicitud guardada.');
  }
  if(sinRuta) toast('Falta actualizar la base: la solicitud se guardó sin el origen, el destino ni los km. Avisale a Diego.', 'bad');
  if(marcaAproximado && !('horario_aproximado' in solicitud)) toast('Falta actualizar la base: la solicitud se guardó sin la marca de horario aproximado. Avisale a Diego.', 'bad');
  // El precio de la niñera con esta familia, después de asignarla: si falla, lo asignado queda y se avisa.
  if(precioNinera){
    const aviso = avisoPrecioGuardado(await guardarPrecioNineraFamilia(precioNinera), precioNinera.nineraNombre, 'Quedó asignada, pero');
    if(aviso) toast(aviso.texto, aviso.tipo);
    else toast(`Precio de ${precioNinera.nineraNombre} con esta familia guardado.`);
  }
}
// Lo creado queda: el botón no puede crearlo otra vez.
function guardarPasaACerrar(){
  const boton = document.getElementById('agenda-nueva-guardar');
  if(boton) boton.outerHTML = '<button class="btn" style="width:100%;margin-top:6px;" onclick="cerrarModal();cargarAgendaSolicitudes().then(actualizarAgendaBadge)">Cerrar</button>';
}
/* Los pedidos de varios días, cada uno por el mismo camino que "Asignar". De a uno: si uno falla, los demás siguen y el
   aviso dice cuáles quedaron sin niñera. El mensaje para la madre es de un solo día: queda en cada uno, en la Agenda.
   Devuelve cuántos quedaron asignados. */
async function asignarVariosDias(pedidos, ninera, familia, pagos, direccion){
  const token = modalToken, warn = document.getElementById('agenda-nueva-warn');
  const sinNinera = [], sinRegistro = [];
  const motivos = new Set(); // cada aviso una sola vez
  for(const s of [...pedidos].sort((a, b)=>a.fecha.localeCompare(b.fecha))){
    const quedo = await asignarNineraAlPedido({ s: { ...s, ninieras: [] }, ninera, familia, pago: pagos[s.fecha], direccion, warnId: 'agenda-nueva-warn', yaChequeado: true, varios: true });
    if(!quedo){ sinNinera.push(s.fecha); motivos.add(warn?.innerHTML || ''); }
    else if(quedo.errorRegistro) sinRegistro.push(s.fecha);
  }
  if(sinRegistro.length) toast(`Asignados, pero no se pudieron cargar en Sittings & traslados: ${textoFechasCortas(sinRegistro)}.`, 'bad');
  const bien = pedidos.map(p=>p.fecha).filter(f=>!sinNinera.includes(f)).sort();
  if(sinNinera.length){
    const texto = `${bien.length ? `Con ${ninera.nombre}: ${textoFechasCortas(bien)}. ` : ''}Guardados sin niñera: ${textoFechasCortas(sinNinera)}. Cerrá y asignalos desde su tarjeta.`;
    if(!modalSigueAbierto(token)){ toast(texto, 'bad'); return bien.length; }
    warn.innerHTML = [...motivos].join('') + `<div class="warnbox">${escaparHtml(texto)}</div>`;
    guardarPasaACerrar();
    return bien.length;
  }
  if(modalSigueAbierto(token)) cerrarModal();
  await cargarAgendaSolicitudes();
  actualizarAgendaBadge();
  if(!sinRegistro.length) toast(`Listo: ${ninera.nombre} quedó asignada ${textoFechasCortas(bien)}.${pedidos[0].tipo==='traslado' || pedidos[0].hora_fin ? '' : ' Falta la hora de fin: el cobro se calcula cuando la cargues en Sittings & traslados.'}`);
  return bien.length;
}
/* La niñera confirmada del pedido y, de una, el registro real en Sittings & traslados (al asignar
   desde la tarjeta y, desde el 25/10/2026, al guardar una solicitud que ya viene con niñera). Ya
   no hace falta un paso aparte de "Cargar sitting". Un sitting sin hora de fin va en $0 y se
   calcula al cargarla (un pedido viejo puede traer la tarifa por hora guardada como total); un
   traslado no tiene hora de fin: lleva su cobro total.
   snIdApp (etapa 5, 02/11/2026): la fila de esa niñera que ya recibió el pedido por la app. Se confirma
   esa misma fila, con la condición del estado que tenía al abrir (si respondió otra cosa mientras se
   elegía, no se pisa: respuestaCambio), en vez de insertar otra.
   Etapa 6 (01/11/2026): la fila que nace en el panel lleva su precio por hora (lo ve la niñera en los
   datos del sitting; la de la app conserva el que se le ofreció), y el registro, el pedido del que sale
   (solicitud_id: de ahí la niñera lee las indicaciones). Con la base sin esas columnas se guarda sin ellas. */
async function cargarNineraYRegistro(s, ninera, pago, familia, snIdApp = null){
  const filaApp = snIdApp ? (s.ninieras||[]).find(x=>x.id===snIdApp) : null;
  if(filaApp){
    const { data: tocadas, error: errorNinera } = await sb.from('solicitud_ninieras').update({ estado: 'confirmada', pago_ninera: pago })
      .eq('id', snIdApp).eq('estado', filaApp.estado).select('id');
    if(errorNinera) return { errorNinera };
    if(!tocadas || !tocadas.length) return { errorNinera: { message: 'La respuesta cambió mientras se elegía.' }, respuestaCambio: true };
  } else {
    const fila = { solicitud_id: s.id, ninera_id: ninera.id, ninera_nombre: ninera.nombre, estado: 'confirmada', pago_ninera: pago };
    const precioHora = precioHoraDelPago(s, pago);
    if(precioHora!=null) fila.precio_hora = precioHora;
    // Un traslado (etapa 11): lo que se le paga por el viaje, que la niñera ve como "Precio: $X por viaje".
    if(s.tipo==='traslado' && Number(pago) > 0) fila.precio_viaje = redondearPago(pago);
    const { error: errorNinera } = await insertarSinColumnasFaltantes('solicitud_ninieras', fila, ['precio_hora', 'precio_viaje']);
    if(errorNinera) return { errorNinera };
  }
  const faltaFin = s.tipo!=='traslado' && !s.hora_fin;
  const { error: errorRegistro } = await insertarSinColumnasFaltantes('sittings_traslados', {
    tipo: s.tipo, registrado_por: registradoPorUsuario(),
    familia_id: familia?.id || s.familia_id || null, familia_nombre: s.familia_nombre,
    ninera_id: ninera.id, ninera_nombre: ninera.nombre,
    fecha: s.fecha, hora_inicio: s.hora_inicio, hora_fin: s.hora_fin || null,
    termina_dia_siguiente: !!s.termina_dia_siguiente,
    cobro_familia: faltaFin ? 0 : (Number(s.cobro_familia)||0), pago_ninera: pago,
    cobrado: false, pagado: false, notas: 'Asignado desde Agenda', solicitud_id: s.id,
    // La ruta del pedido (etapa 11): la niñera ve las direcciones en el registro confirmado.
    ...(s.tipo==='traslado' ? { origen: s.origen || null, destino: s.destino || null, km: Number(s.km) > 0 ? Number(s.km) : null } : {}),
  }, ['solicitud_id']);
  return { errorRegistro, faltaFin };
}
// El precio por hora de una niñera asignada sin pasar por la app: el pago por las horas reales (las que se
// le pagan; el redondeo de los términos es solo del cobro). Solo sittings, y solo con hora de fin y pago.
function precioHoraDelPago(s, pago){
  if(s.tipo!=='sitting' || !(Number(pago) > 0)) return null;
  const horas = horasSitting(s.hora_inicio, s.hora_fin, !!s.termina_dia_siguiente, null, s.fecha);
  return horas && horas.real > 0 ? redondearPago(Number(pago) / horas.real) : null;
}
// Inserta y, si la base todavía no tiene alguna de las columnas `opcionales` (el panel se publica antes que la
// migración: Supabase da PGRST204), la vuelve a mandar sin esa columna. Cualquier otro error vuelve tal cual.
async function insertarSinColumnasFaltantes(tabla, fila, opcionales){
  const cuerpo = { ...fila };
  let res = await sb.from(tabla).insert(cuerpo);
  for(let intento = 0; res.error && intento < opcionales.length; intento++){
    const falta = opcionales.find(c => c in cuerpo && esFaltaColumnaLlamada(res.error, c));
    if(!falta) break;
    delete cuerpo[falta];
    res = await sb.from(tabla).insert(cuerpo);
  }
  return res;
}
function esFaltaColumnaLlamada(error, columna){
  return !!error && (error.code==='PGRST204' || error.code==='42703') && new RegExp(`\\b${columna}\\b`).test(error.message || '');
}
function avisarResultadoAsignacion({errorRegistro, faltaFin}){
  if(errorRegistro) toast('Quedó asignado, pero no se pudo cargar en Sittings & traslados: '+motivoError(errorRegistro), 'bad');
  else if(faltaFin) toast('Asignado. Falta la hora de fin: el cobro se calcula cuando la cargues en Sittings & traslados.');
  else toast('Asignado — ya quedó cargado en Sittings & traslados.');
}
async function guardarAsignacionFijaNueva(){
  const familiaTxt = document.getElementById('agenda-familia').value.trim();
  const nineraNombre = document.getElementById('agenda-repetir-ninera').value.trim();
  const warn = document.getElementById('agenda-nueva-warn');
  if(!familiaTxt || !nineraNombre){ warn.innerHTML = '<div class="warnbox">Elegí la familia y la niñera.</div>'; return; }
  if(!agendaFamiliasLeidas) await cargarAgendaBase();
  if(!warn.isConnected) return;
  const fam = familiaNuevaSolicitud();
  if(!fam){
    if(!agendaFamiliasLeidas){ warn.innerHTML = `<div class="warnbox">${AVISO_FAMILIAS_NO_LEIDAS}</div>`; return; }
    const parecida = nombreParecido(familiaTxt, agendaFamilias);
    warn.innerHTML = `<div class="warnbox">${escaparHtml(`"${familiaTxt}" no está cargada en Familias. ${parecida ? `Si es "${parecida.nombre}", elegila arriba. Si es nueva, creala` : 'Creala'} arriba y volvé a guardar.`)}</div>`;
    await abrirFamiliaNuevaFijo();
    return;
  }
  if(!agendaNinierasBase.some(n=>normaliza(n.nombre)===normaliza(nineraNombre)) && !(await confirmarNombreNuevo(nineraNombre, agendaNinierasBase, 'niñera'))) return;
  const dias = [...document.querySelectorAll('#agenda-repetir-dias .daybtn.selected')].map(b=>b.dataset.dia);
  if(!dias.length){ warn.innerHTML = '<div class="warnbox">Elegí al menos un día.</div>'; return; }
  const varia = document.getElementById('agenda-repetir-varia').checked;
  const ninera = agendaNinierasBase.find(n=>normaliza(n.nombre)===normaliza(nineraNombre));
  const tipo = document.getElementById('agenda-repetir-tipo')?.value || 'sitting';
  const desde = document.getElementById('agenda-repetir-desde')?.value || todayISO();
  const precio = tipo==='traslado' ? { cobro_traslado: Number(document.getElementById('agenda-repetir-cobro')?.value)||null, pago_traslado: Number(document.getElementById('agenda-repetir-pago')?.value)||null } : {};
  const base = { familia_id: fam.id, ninera_nombre:nineraNombre, ninera_id: ninera?.id || null, tipo, vigente_desde: desde, ...precio };
  let filas = [];
  if(varia){
    for(const d of dias){
      filas.push({ ...base, dias:[d], hora_inicio: leerHora('agenda-rep-hi-'+d)||null, hora_fin: leerHora('agenda-rep-hf-'+d)||null });
    }
  } else {
    filas.push({ ...base, dias, hora_inicio: leerHora('agenda-rep-hi')||null, hora_fin: leerHora('agenda-rep-hf')||null });
  }
  for(const fila of filas){
    const problema = problemaFijoNuevo(fila);
    if(problema){ warn.innerHTML = `<div class="warnbox">${escaparHtml(problema)}${varia ? ` (${escaparHtml(DIAS_CORTO[fila.dias[0]]||fila.dias[0])})` : ''}</div>`; return; }
  }
  if(!(await avisarSiFijoDuplicado({ familia_id: base.familia_id, ninera_nombre: nineraNombre, dias, vigente_desde: desde }))) return;
  let choque = null;
  for(const fila of filas){
    choque = await chequearFijoNuevoContraTodo(nineraNombre, fila.dias, fila.hora_inicio, fila.hora_fin) || choque;
    if(choque && !choque.sinLeer) break;
  }
  if(!(await avisarSiDobleReserva(choque, nineraNombre, 'Crear igual'))) return;
  // El que pidió la madre, si es de esta familia, queda resuelto solo. Se lee de nuevo: lo pudo cancelar ella, o
  // armarlo otra admin, con el formulario abierto.
  let pedido = fijosPedidos.find(p=>p.id===fijoPedidoArmando && p.familia_id===fam.id);
  if(pedido){
    const { data, error: errPedido } = await sb.from('pedidos_familia').select('id').eq('id', pedido.id).is('resuelto_en', null).is('cancelado_en', null);
    if(errPedido){ warn.innerHTML = errBox(errPedido); return; }
    if(!data.length){
      if(!(await confirmarAccion('Este pedido ya no está: lo canceló la familia o ya lo resolvió otra persona. ¿Creás el fijo igual?', 'Crear igual'))) return;
      pedido = null;
    }
  }
  const { error } = await escribirAsignacion(p=>sb.from('asignaciones').insert(p), filas);
  if(error){ warn.innerHTML = errBox(error); return; }
  fijoPedidoArmando = null;
  cerrarModal();
  if(pedido) await marcarFijoResuelto(pedido.id); else cargarFijosPedidos();
  await sincronizarPrevistosFijos();
  await cargarAgendaSolicitudes();
  actualizarAgendaBadge();
  toast('Asignación fija guardada — va a aparecer en Agenda los días que elegiste.');
}

// La familia de un pedido: por su id (el nombre del pedido es el de cuando se cargó, y dos familias pueden
// llamarse igual; revisión final, 31/10/2026); el nombre, solo para pedidos sin familia_id.
function familiaDeSolicitud(s){
  if(!s) return null;
  return (s.familia_id && agendaFamilias.find(f=>f.id===s.familia_id))
    || agendaFamilias.find(f=>normaliza(f.nombre)===normaliza(s.familia_nombre)) || null;
}
// "Asignar niñera" abre "Elegir niñeras" (etapa 5, 02/11/2026, pedidos.js): la misma lista ordenada
// para asignar directo o mandar el pedido por la app. El historial que leía este modal antes sigue en
// datosSugeridasViejos, de respaldo con la base sin migrar.
async function abrirModalAsignar(solicitudId){
  return await abrirElegirNineras(solicitudId);
}
function onAgendaNineraSel(pagoSugerido){
  const wrap = document.getElementById('agenda-asignar-pago-wrap');
  const pagoInput = document.getElementById('agenda-asignar-pago');
  if(!wrap || !pagoInput) return;
  wrap.style.display = '';
  if(!pagoInput.dataset.tocadoManual){ pagoInput.value = pagoSugerido || ''; marcarCampoSugerido('agenda-asignar-pago'); }
  // Si no se pudieron leer los precios, el sugerido va con la tarifa: a la vista, con el nombre de la elegida.
  const aviso = document.getElementById('agenda-asignar-precio-aviso');
  const sel = document.querySelector('input[name="agenda-asignar-ninera"]:checked');
  // "Elegir niñeras" muestra el pago abajo, fijo: dice a quién se asigna.
  const quien = document.getElementById('agenda-asignar-quien');
  if(quien) quien.textContent = sel ? `Asignar a ${sel.dataset.nombre}` : '';
  if(aviso) aviso.innerHTML = wrap.dataset.preciosNoLeidos && sel ? `<div class="warnbox">${escaparHtml(avisoPreciosNoLeidosTarifa(sel.dataset.nombre))}</div>` : '';
  // "Elegir niñeras" (pedidos.js): si a la elegida le falta la guía, lo dice (etapa 4).
  avisoGuiaElegida(sel);
}
async function guardarAsignacionDirecta(solicitudId){
  const sel = document.querySelector('input[name="agenda-asignar-ninera"]:checked');
  const warn = document.getElementById('agenda-asignar-warn');
  if(!sel){ warn.innerHTML = '<div class="warnbox">Elegí una niñera.</div>'; return; }
  const s = agendaSolicitudes.find(x=>x.id===solicitudId);
  if(!s) return;
  // Un traslado (etapa 11): el recorrido de "Elegir niñeras" va a la solicitud antes, así llega al registro.
  const errRuta = await guardarRutaElegir();
  if(errRuta){ warn.innerHTML = errBox(errRuta) + '<div class="warnbox">No se guardó el recorrido: no se asignó.</div>'; return; }
  // Si ya le llegó por la app (etapa 5), se confirma SU fila en vez de crear otra.
  await asignarNineraAlPedido({
    s, ninera: { id: sel.value, nombre: sel.dataset.nombre }, familia: familiaDeSolicitud(s),
    pago: redondearPago(document.getElementById('agenda-asignar-pago').value), snIdApp: sel.dataset.snApp || null,
  });
}
/* La dirección de una familia que no la tenía (27/12/2026): si mientras se escribía otra admin cargó una distinta,
   no se pisa. Devuelve { error } o { otra: la que ya está }; sin ninguna de las dos, quedó la escrita. */
async function guardarDireccionSiFalta(familiaId, direccion){
  const leer = ()=> sb.from('familias').select('direccion').eq('id', familiaId).single();
  const { data, error } = await leer();
  if(error) return { error };
  const distinta = d => { const t = String(d || '').trim(); return t && t !== direccion ? t : null; };
  if(String(data.direccion || '').trim()) return { otra: distinta(data.direccion) };
  const cambio = sb.from('familias').update({ direccion }).eq('id', familiaId);
  const { data: filas, error: e2 } = await (data.direccion == null ? cambio.is('direccion', null) : cambio.eq('direccion', data.direccion)).select('id');
  if(e2) return { error: e2 };
  if(filas?.length) return {};
  const ahora = await leer(); // la cargaron justo entre la lectura y el guardado
  return ahora.error ? { error: ahora.error } : { otra: distinta(ahora.data.direccion) };
}
/* La asignación de una niñera a un pedido (etapa 6, 01/11/2026): la comparten "Guardar asignación" de "Elegir
   niñeras" y "Asignar" de "Pedidos en curso" (abrirAsignarPedido, pedidos.js), así la regla de dos admins a la
   vez vive en un solo lugar. Las dos pantallas usan los mismos campos: #agenda-asignar-direccion (solo si a
   la familia de un sitting le falta la dirección) y #agenda-asignar-warn.
   s: la solicitud con sus filas (s.ninieras); snIdApp: la fila de la app de esa niñera, si la tiene.
   Los avisos a las niñeras ("¡Quedaste seleccionada!", "Ya se cubrió") los manda la base con un trigger
   cuando la fila pasa a 'confirmada': el panel no manda nada. Devuelve true si quedó asignada (con varios, el resultado). */
async function asignarNineraAlPedido({ s, ninera, familia, pago, snIdApp = null, warnId = 'agenda-asignar-warn', yaChequeado = false, varios = false, direccion = null }){
  const warn = document.getElementById(warnId);
  const aviso = html => { if(warn) warn.innerHTML = html; };
  aviso('');
  // yaChequeado: "+ Nueva solicitud" ya leyó y miró todo, y trae la dirección. Acá no se mira la pantalla: mientras se
  // asignan varios días puede haber otra ventana abierta con estos mismos campos.
  const campoDireccion = yaChequeado ? null : document.getElementById('agenda-asignar-direccion');
  if(campoDireccion) direccion = campoDireccion.value.trim();
  if(campoDireccion && !direccion){ aviso('<div class="warnbox">Falta la dirección de la familia. Escribila para asignar: la niñera la ve cuando queda confirmada.</div>'); return false; }
  // Sin tarifa ni precio ofrecido el campo arranca vacío (28/12/2026): antes decía 0 y se guardaba un sitting sin pago sin que nadie lo viera.
  if(!yaChequeado && document.getElementById('agenda-asignar-pago')?.value.trim() === '' && (s.tipo==='traslado' || s.hora_fin)){ aviso('<div class="warnbox">Falta el pago a la niñera. Si no se le paga, escribí 0.</div>'); return false; }
  // La doble reserva se mira en la base, no en lo que tiene cargado la Agenda: "Asignar" también se abre desde
  // Hoy (Pedidos en curso), donde la Agenda no está cargada y el chequeo pasaba sin mirar nada (revisión de la
  // tarea 6.4, 01/11/2026). Además ve los registros y los fijos de ese día, no solo los pedidos confirmados.
  // Este pedido no choca consigo mismo: todavía no tiene ninguna fila 'confirmada' ni registro.
  // yaChequeado: "+ Nueva solicitud" (etapa 8) ya lo miró antes de crear el pedido.
  const choque = yaChequeado ? null : await chequearDobleReservaDB(ninera.nombre, s.fecha, s.hora_inicio, s.hora_fin, { familiaId: familia?.id || s.familia_id || null });
  if(!(await avisarSiDobleReserva(choque && { fecha: s.fecha, ...choque }, ninera.nombre, 'Asignar igual'))) return false;
  if(familia && s.hora_inicio && !yaChequeado){
    const choqueFamilia = await chequearFamiliaYaCubierta(familia.id, s.fecha, s.hora_inicio, s.hora_fin, ninera.nombre, null);
    if(!(await avisarSiFamiliaYaCubierta(choqueFamilia, s.familia_nombre, 'Sí, van dos'))) return false;
  }
  // La dirección va a la ficha de la familia antes de tomar el pedido: si no se pudo guardar, no se asigna
  // (la niñera elegida la necesita para llegar).
  if(direccion){
    const familiaId = familia?.id || s.familia_id;
    const { error: eDir, otra } = await guardarDireccionSiFalta(familiaId, direccion);
    if(eDir){ aviso(errBox(eDir) + '<div class="warnbox">No se pudo guardar la dirección. No se asignó.</div>'); return false; }
    if(otra){
      if(campoDireccion?.isConnected) campoDireccion.value = otra;
      aviso(`<div class="warnbox">Alguien más ya cargó la dirección de la familia: "${escaparHtml(otra)}". No se asignó todavía.${yaChequeado ? '' : ' Si está bien, tocá de nuevo; si no, corregila en la ficha de la familia.'}</div>`);
      return false;
    }
  }
  // Primero se toma el pedido, con la condición de que siga sin asignar: si otra admin lo asignó
  // (o lo canceló) mientras se elegía, no se carga una segunda niñera ni un segundo registro
  // (auditoría, 21/10/2026). Si las dos guardan a la vez, la base deja pasar a una sola.
  const estadoAntes = s.estado || 'sin_asignar';
  const { data: tomada, error: e0 } = await sb.from('solicitudes').update({estado:'confirmada'})
    .eq('id', s.id).in('estado', ['sin_asignar','pendiente_confirmar']).select('id');
  if(e0){ aviso(errBox(e0)); return false; }
  if(!tomada || !tomada.length){
    aviso('<div class="warnbox">No se cargó nada: mientras elegías, alguien más ya asignó este pedido (o lo canceló). Cerrá para ver cómo quedó.</div>');
    return false;
  }
  const resultado = await cargarNineraYRegistro(s, ninera, pago, familia, snIdApp);
  if(resultado.errorNinera){
    // El pedido vuelve a como estaba, así se puede reintentar sin que quede "confirmado" sin niñera.
    const { error: eVuelta } = await sb.from('solicitudes').update({estado: estadoAntes}).eq('id', s.id).eq('estado', 'confirmada');
    const motivo = resultado.respuestaCambio
      ? `<div class="warnbox">${escaparHtml(`La respuesta de ${ninera.nombre} cambió mientras elegías: no se asignó. Cerrá y volvé a abrir el pedido.`)}</div>`
      : errBox(resultado.errorNinera);
    aviso(motivo + (eVuelta ? '<div class="warnbox">Además, el pedido quedó como confirmado sin niñera: avisale a Diego.</div>' : ''));
    return false;
  }
  if(varios) return resultado; // el aviso y la recarga, al terminar con todos (asignarVariosDias)
  avisarResultadoAsignacion(resultado);
  // Después, el mensaje para la madre (pantalla 5), con la Agenda al día atrás si está a la vista.
  // Lo mismo con "Pedidos en curso" de Hoy, si se asignó desde ahí: el pedido sale de la tarjeta de atrás.
  // El puntito de "Agenda" en el menú se ve desde cualquier pantalla: se actualiza siempre (27/12/2026).
  const recarga = document.getElementById('agenda-grid-wrap') ? cargarAgendaSolicitudes().then(actualizarAgendaBadge) : actualizarAgendaBadge();
  const recargaHoy = document.getElementById('dash-pedidos') ? cargarPedidosEnCurso() : null;
  await Promise.all([abrirConfirmacionMadre(s.id, ninera.nombre), recarga, recargaHoy]);
  return true;
}
/* Respuestas de la app en el modal de la solicitud (fase 1, etapa 5, tarea 5.8, 02/11/2026). Las filas con
   origen 'app' son las que se mandaron por "Elegir niñeras": dicen "Puede", "No puede: [motivo]" o "Sin
   responder", con el precio por hora que se le ofreció, y no tienen "Confirmar": elegir a la que va se hace con
   "Asignar" en "Elegir niñeras" y, desde la etapa 6, con "Asignar" en cada fila que puede (htmlPedidoEnCurso,
   pedidos.js). Los textos del motivo son los mismos que ve la niñera
   (ninera/js/pedido.js); con "Otro" se muestra lo que ella escribió. */
const MOTIVOS_NO_PUEDO_PANEL = { otro_trabajo:'Tengo otro trabajo o sitting', facultad:'Tengo examen o facultad', lejos:'Me queda lejos', tarde:'Es muy tarde para la vuelta', otro:'Otro motivo' };
function textoMotivoNoPuede(n){
  if(n.motivo_no==='otro' && String(n.motivo_texto||'').trim()) return String(n.motivo_texto).trim();
  return MOTIVOS_NO_PUEDO_PANEL[n.motivo_no] || '';
}
function horaMontevideoPanel(iso){
  const d = new Date(iso);
  if(!iso || isNaN(d)) return '';
  return new Intl.DateTimeFormat('es-UY', { timeZone: ZONA_NEGOCIO, hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).format(d);
}
function esRespuestaApp(n){ return n.origen==='app'; }
function badgeRespuestaApp(n){
  if(n.estado==='acepto') return '<span class="badge good">Puede</span>';
  if(n.estado==='no_puedo'){
    const motivo = textoMotivoNoPuede(n);
    return `<span class="badge bad" style="white-space:normal;">${escaparHtml('No puede'+(motivo ? ': '+motivo : ''))}</span>`;
  }
  if(n.estado==='confirmada') return '<span class="badge good">Confirmada</span>';
  if(n.estado==='rechazada') return '<span class="badge bad">Rechazada</span>';
  return '<span class="badge warn">Sin responder</span>';
}
function encabezadoEnvioApp(s){
  const deApp = (s.ninieras||[]).filter(esRespuestaApp);
  if(!deApp.length) return '';
  const enviado = horaMontevideoPanel(s.enviado_app_en || deApp.map(n=>n.enviado_en).filter(Boolean).sort()[0]);
  const hasta = horaMontevideoPanel(s.responder_hasta);
  return `<div class="helper sol-envio" style="margin:8px 0 0;">Mandado a ${deApp.length}${enviado ? ' a las '+enviado : ''}.${hasta ? ' Responder antes de las '+hasta+'.' : ''}</div>`;
}
function filaNineraSolicitud(s, n){
  const deApp = esRespuestaApp(n);
  const estadoPanel = `<span class="badge ${n.estado==='confirmada'?'good':n.estado==='rechazada'?'bad':'warn'}">${n.estado==='confirmada'?'Confirmada':n.estado==='rechazada'?'Rechazada':'Pendiente'}</span>`;
  const precio = deApp
    ? (s.tipo==='traslado' && Number(n.precio_viaje) > 0 ? `<div class="helper" style="margin:2px 0 0;">$${Number(n.precio_viaje).toLocaleString('es-UY')} por viaje</div>`
      : n.precio_hora!=null ? `<div class="helper" style="margin:2px 0 0;">$${Number(n.precio_hora).toLocaleString('es-UY')} por hora</div>` : '')
    : (n.pago_ninera ? `<div class="helper" style="margin:2px 0 0;">Pago ${textoPagoAgenda({...s, pago_ninera: n.pago_ninera})}</div>` : '');
  return `
      <div class="agenda-ninerarow">
        <div style="min-width:0;">
          <b>${escaparHtml(n.ninera_nombre)}</b>
          ${deApp ? badgeRespuestaApp(n) : estadoPanel}
          ${precio}
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          ${!deApp && n.estado!=='confirmada' ? `<button class="smallbtn" onclick="conGuardado(this, ()=>confirmarNinera(${argJs(n.id)}))">Confirmar</button>` : ''}
          <a class="smallbtn" href="${urlSegura(waLink(agendaTelefonoNinera(n.ninera_nombre), mensajeWA(s, n.ninera_nombre)))}" target="_blank" rel="noopener">WhatsApp</a>
        </div>
      </div>`;
}
function cuerpoModalSolicitud(s){
  const horario = s.termina_dia_siguiente
    ? `${s.hora_inicio.slice(0,5)} → día siguiente${s.hora_fin?' '+s.hora_fin.slice(0,5):''}`
    : (s.hora_fin ? `${s.hora_inicio.slice(0,5)}–${s.hora_fin.slice(0,5)}` : s.hora_inicio.slice(0,5));
  const fechaTxt = new Date(s.fecha+'T00:00:00').toLocaleDateString('es-UY',{weekday:'long',day:'numeric',month:'long'});
  const encabezado = `
    <h2>${escaparHtml(s.familia_nombre)}</h2>
    <div class="helper">${s.tipo==='traslado'?'Traslado':'Sitting'} · ${fechaTxt} · ${horario}${s.horario_aproximado ? ' (aproximado)' : ''}${s.zona?escaparHtml(' · '+s.zona):''}</div>
    ${s.cobro_familia ? `<div class="helper">Cobro a la familia: $${Number(s.cobro_familia).toLocaleString('es-UY')}</div>`:''}
    ${s.origen && s.destino ? `<div class="helper">Desde ${escaparHtml(s.origen)} hasta ${escaparHtml(s.destino)}</div>` : ''}
    ${/* Lo que escribió la madre en su app (27/12/2026): interno, la niñera no lo ve. */ s.notas ? `<div id="sol-notas" style="white-space:pre-line;margin-top:10px;">${escaparHtml(s.notas)}</div>` : ''}`;
  // Mandado por la app y sin elegida (etapa 6, 01/11/2026): el mismo detalle que "Pedidos en curso" de Hoy, con
  // "Asignar", los mensajes para la madre y "Cancelar el pedido". Las filas del panel (sin origen) van al final de
  // la lista, como siempre (con "Confirmar"). El historial ("Ya fue N veces") llega después: lo pide abrirModalSolicitud.
  if(s.estado==='pendiente_confirmar' && (s.ninieras||[]).some(esRespuestaApp)){
    const historial = historialModalSolicitud && historialModalSolicitud.id===s.id ? historialModalSolicitud.historial : null;
    const filasPanel = s.ninieras.filter(n=>!esRespuestaApp(n)).map(n=>filaNineraSolicitud(s, n)).join('');
    return `${encabezado}
    <div style="margin:10px 0 0;">${htmlPedidoEnCurso(s, historial, { enModal: true, filasExtra: filasPanel })}</div>`;
  }
  const ninierasHtml = s.ninieras.map(n=>filaNineraSolicitud(s, n)).join('');
  return `${encabezado}
    ${encabezadoEnvioApp(s)}
    <div style="margin:14px 0;">${ninierasHtml || '<div class="empty">Todavía no hay niñeras asignadas.</div>'}</div>
    ${s.estado==='confirmada' ? botonMensajeMadre(s.id, (s.ninieras||[]).find(n=>n.estado==='confirmada')?.ninera_nombre || '') : ''}
    ${s.estado==='sin_asignar' ? `<button class="btn primary" style="width:100%;margin-bottom:8px;" onclick="cerrarModal();abrirModalAsignar(${argJs(s.id)})">Asignar niñera</button>` : ''}
    ${s.estado==='pendiente_confirmar' ? `<button class="btn primary" style="width:100%;margin-bottom:8px;" onclick="cerrarModal();abrirElegirNineras(${argJs(s.id)})">Elegir niñeras</button>` : ''}
    ${s.estado!=='cancelada' ? `<button class="btn danger" style="width:100%;" onclick="conGuardado(this, ()=>cancelarSolicitud(${argJs(s.id)}, ${argJs(s.estado)}))">Cancelar solicitud</button>` : `<div class="warnbox">Esta solicitud fue cancelada.</div>`}
  `;
}
function abrirModalSolicitud(id){
  const s = agendaSolicitudes.find(x=>x.id===id);
  if(!s) return;
  if(s._fuente==='asignacion'){ abrirModalAsignacionFija(s); return; }
  if(s._fuente==='registro'){ abrirModalRegistroDesdeAgenda(s); return; }
  historialModalSolicitud = null;
  abrirModal(`<div id="sol-cuerpo">${cuerpoModalSolicitud(s)}</div>`);
  // Las respuestas de las niñeras llegan con el modal abierto: canal propio, como el chat de la ficha de
  // la niñera. Se abre con el modal y se suelta al cerrarlo (alCerrarModal); el de todo el módulo no
  // repinta mientras hay un modal abierto.
  const apertura = ++aperturaModalSolicitud;
  canalModalSolicitud = sb.channel(`solicitud-${id}-${apertura}`)
    .on('postgres_changes', { event:'*', schema:'public', table:'solicitud_ninieras', filter:`solicitud_id=eq.${id}` }, ()=>{
      if(apertura === aperturaModalSolicitud) repintarModalSolicitud(id, apertura);
    })
    .subscribe();
  alCerrarModal(cerrarCanalModalSolicitud);
  // "Ya fue N veces" de un pedido en curso: una lectura aparte, sin frenar el modal; si falla, sin esa línea.
  if(s.estado==='pendiente_confirmar' && (s.ninieras||[]).some(esRespuestaApp)){
    historialPedidosEnCurso([s]).then(h=>{
      if(apertura !== aperturaModalSolicitud || !h) return;
      historialModalSolicitud = { id, historial: h[id] || null };
      const actual = agendaSolicitudes.find(x=>x.id===id), cuerpo = document.getElementById('sol-cuerpo');
      if(actual && cuerpo) cuerpo.innerHTML = cuerpoModalSolicitud(actual);
    });
  }
}
let historialModalSolicitud = null; // { id, historial } del pedido en curso abierto en el modal
let aperturaModalSolicitud = 0;
let canalModalSolicitud = null;
function cerrarCanalModalSolicitud(){
  aperturaModalSolicitud++; // lo que siga leyendo ya no pinta
  const canal = canalModalSolicitud;
  canalModalSolicitud = null;
  if(canal) sb.removeChannel(canal).catch(e=>console.error('[solicitud] al quitar el canal', e));
}
// Lee de nuevo las respuestas de esa solicitud (una consulta por las niñeras y otra por la solicitud, en
// paralelo) y repinta solo el cuerpo del modal. Si falla, el modal queda como estaba.
async function repintarModalSolicitud(id, apertura){
  const [r1, r2] = await Promise.all([
    sb.from('solicitud_ninieras').select('*').eq('solicitud_id', id),
    sb.from('solicitudes').select('*').eq('id', id).maybeSingle(),
  ]);
  if(apertura !== aperturaModalSolicitud) return;
  if(r1.error || r2.error || !r2.data){ console.error('[solicitud] no se pudieron leer las respuestas', r1.error || r2.error); return; }
  const s = agendaSolicitudes.find(x=>x.id===id);
  if(!s) return;
  Object.assign(s, { estado: r2.data.estado, enviado_app_en: r2.data.enviado_app_en ?? null, responder_hasta: r2.data.responder_hasta ?? null, ninieras: r1.data||[] });
  const cuerpo = document.getElementById('sol-cuerpo');
  if(cuerpo) cuerpo.innerHTML = cuerpoModalSolicitud(s);
}
/* Link del push a las admins ("?ir=agenda&solicitud=<id>") y de la campanita: la Agenda en la semana del
   pedido y su modal. Si el pedido ya no está en la Agenda (se asignó y quedó como registro, o se borró),
   se avisa. */
async function abrirSolicitudDeLink(id){
  const { data, error } = await sb.from('solicitudes').select('fecha').eq('id', id).maybeSingle();
  if(error || !data){ toast(error ? 'No se pudo abrir el pedido. Revisá la conexión.' : 'No se encontró ese pedido en la Agenda.', 'bad'); return; }
  if(!agendaAncla || data.fecha < agendaAncla || data.fecha > sumarDiasISO(agendaAncla, agendaDiasVisibles()-1)){
    agendaAncla = data.fecha;
    const lbl = document.getElementById('agenda-fecha-label');
    if(lbl) lbl.textContent = agendaRangoLabel();
    await cargarAgendaSolicitudes();
  }
  // Ya asignado y registrado, el pedido se ve como su registro (etapa 8: el aviso "No puede con el nuevo horario" trae
  // el pedido): se abre el registro vigente.
  const registro = agendaSolicitudes.find(x=>x._solicitudId===id && !x.cancelado) || agendaSolicitudes.find(x=>x._solicitudId===id);
  if(!agendaSolicitudes.some(x=>x.id===id) && registro){ abrirModalSolicitud(registro.id); return; }
  if(!agendaSolicitudes.some(x=>x.id===id)){ toast('Ese pedido ya no está en la Agenda: buscalo en Sittings.', 'bad'); return; }
  abrirModalSolicitud(id);
}
function abrirModalAsignacionFija(s){
  const asigId = s._asigId;
  const a = s._raw;
  const horario = a.hora_inicio ? `${a.hora_inicio.slice(0,5)}${a.hora_fin?'–'+a.hora_fin.slice(0,5):''}` : 'Sin horario cargado';
  const diasTxt = (a.dias||[]).map(d=>DIAS_CORTO[d]||d).join(' ');
  const esTraslado = tipoAsignacion(a)==='traslado';
  // Cambio de niñera "desde una fecha" (05/10/2026, E2): por defecto desde hoy, nunca antes
  // de que empiece este fijo.
  const hoy = todayISO();
  const desdeSugerido = a.vigente_desde && a.vigente_desde > hoy ? a.vigente_desde : hoy;
  // Un fijo que ya terminó (por ejemplo, la asignación vieja después de un cambio de niñera)
  // se ve en las semanas pasadas solo para registrar esos días: no se le cambia la niñera,
  // el horario ni se borra (perdería su historia).
  const terminado = asignacionTerminada(a, hoy);
  // Fijos automáticos: si este día ya está cargado como previsto, "solo este día" cambia esa
  // fila (horario, no fue, reemplazo) en vez de crear otra.
  const prev = s._previsto || null;
  const desdeHorarioSugerido = a.vigente_desde && a.vigente_desde > hoy ? a.vigente_desde : hoy;
  const pausasDelFijo = (agendaPausas||[]).filter(p=>p.asignacion_id===asigId && p.hasta >= hoy);
  const fmtCorta = iso => new Date(iso+'T12:00:00').toLocaleDateString('es-UY',{day:'2-digit',month:'2-digit'});
  const cuerpo = `
    <h2>${escaparHtml(s.familia_nombre)}</h2>
    <div class="helper">${esTraslado?'Traslado':'Sitting'} fijo · ${diasTxt || 'sin días'} · ${horario}${esTraslado && a.cobro_traslado!=null ? ` · $${Number(a.cobro_traslado).toLocaleString('es-UY')} / $${Number(a.pago_traslado||0).toLocaleString('es-UY')}` : ''}</div>
    <div class="helper" style="margin-top:2px;">Lo hace <b>${escaparHtml(a.ninera_nombre||'(sin niñera)')}</b> · vigente ${textoVigencia(a)}</div>
    ${terminado ? `<div class="helper" style="margin:14px 0 8px;">Este fijo terminó el ${new Date(a.vigente_hasta+'T12:00:00').toLocaleDateString('es-UY',{day:'2-digit',month:'2-digit',year:'2-digit'})}. Para cambiar quién lo hace de acá en adelante, abrí una tarjeta de una semana actual.</div>
    <button class="btn" style="width:100%;margin-bottom:8px;" onclick="abrirModalVigenciaAsignacion(${argJs(asigId)})">Editar vigencia y tipo</button>` : `
    <div class="grid2" style="margin-top:14px;">
      <div class="field" style="position:relative;"><label>Cambiar a la niñera</label>
        <input type="text" id="agenda-fija-ninera-${asigId}" autocomplete="off" placeholder="Elegí la niñera nueva">
        <div id="agenda-fija-ninera-${asigId}-dropdown" class="autocomplete-dropdown" style="display:none;"></div>
      </div>
      <div class="field"><label>Desde</label><input type="date" id="agenda-fija-desde-${asigId}" value="${desdeSugerido}"></div>
    </div>
    <div class="helper" style="margin:-4px 0 8px;">Lo anterior a esa fecha no cambia: sigue siendo de quien lo hizo.</div>
    <div id="agenda-fija-warn"></div>
    <button class="btn primary" id="agenda-fija-guardar-${asigId}" style="width:100%;margin-bottom:8px;" onclick="conGuardado(this, ()=>cambiarNineraAsignacionFija(${argJs(asigId)}))">Cambiar niñera desde esa fecha</button>
    <button class="btn" style="width:100%;margin-bottom:8px;" onclick="abrirModalVigenciaAsignacion(${argJs(asigId)})">${esTraslado && 'cobro_traslado' in a ? 'Editar vigencia, tipo y precio' : 'Editar vigencia y tipo'}</button>

    <div style="height:1px;background:var(--line);margin:14px 0;"></div>
    <button type="button" class="btn" id="agenda-fija-edit-toggle" style="width:100%;" onclick="document.getElementById('agenda-fija-edit-box').style.display='block';this.style.display='none';">Editar horarios futuros</button>
    <div id="agenda-fija-edit-box" style="display:none;">
      <div class="helper" style="margin:10px 0 8px;">Desde la fecha que elijas. Lo anterior conserva el horario que tuvo y lo ya registrado no se toca:</div>
      <div class="field" style="margin-bottom:8px;"><label>Desde</label><input type="date" id="agenda-fija-edit-desde" value="${desdeHorarioSugerido}"></div>
      <div class="grid2" style="margin-bottom:8px;">
        <div class="field"><label>Hora inicio</label>${selectHora('agenda-fija-edit-hi')}</div>
        <div class="field"><label>Hora fin</label>${selectHora('agenda-fija-edit-hf')}</div>
      </div>
      <label class="chk" style="margin:-4px 0 10px;"><input type="checkbox" id="agenda-fija-edit-cruza"${fijoCruzaMedianoche(a)?' checked':''}> Termina al día siguiente</label>
      <div class="dayrow" id="agenda-fija-edit-dias" style="margin-bottom:8px;">
        ${['L','M','X','J','V','S','D'].map(d=>`<button type="button" class="daybtn ${(a.dias||[]).includes(d)?'selected':''}" data-dia="${d}" onclick="this.classList.toggle('selected')">${DIAS_CORTO[d]}</button>`).join('')}
      </div>
      <div id="agenda-fija-edit-warn"></div>
      <button class="btn primary" style="width:100%;margin-bottom:8px;" onclick="conGuardado(this, ()=>guardarHorarioAsignacionFija(${argJs(asigId)}))">Guardar horario/días desde esa fecha</button>
    </div>
    ${fijosAutomaticosActivos ? `
    <div style="height:1px;background:var(--line);margin:14px 0;"></div>
    ${pausasDelFijo.map(p=>`<div class="agenda-ninerarow"><div>Pausado del ${fmtCorta(p.desde)} al ${fmtCorta(p.hasta)}${p.motivo?` <span class="helper" style="margin:0;">· ${escaparHtml(p.motivo)}</span>`:''}</div>
      <button class="smallbtn" onclick="conGuardado(this, ()=>quitarPausaFijo(${argJs(p.id)}))">Quitar pausa</button></div>`).join('')}
    <button class="btn" style="width:100%;" onclick="abrirModalPausarFijo(${argJs(asigId)})">Pausar este fijo (vacaciones)</button>` : ''}`}

    <div style="height:1px;background:var(--line);margin:14px 0;"></div>
    ${prev
      ? `<div class="helper" style="margin-bottom:8px;">Este día (${fmtCorta(s.fecha)}) ya está <b>previsto</b> con ${escaparHtml(prev.ninera_nombre)}${prev.cobro_familia!=null?` · cobro $${Number(prev.cobro_familia).toLocaleString('es-UY')}`:''}: se confirma solo ese día. Si cambia algo solo ese día, corregilo acá:</div>`
      : `<div class="helper" style="margin-bottom:8px;">Corregir solo el día de hoy (${s.fecha}), sin tocar el fijo:</div>`}
    ${s._yaRegistrado
      ? `<div class="helper" style="margin-bottom:8px;">Ya hay un registro cargado para ${escaparHtml(a.ninera_nombre)} este día en Sittings.</div>`
      : `<div class="grid2" style="margin-bottom:8px;">
           <div class="field"><label>Hora inicio</label>${selectHora('agenda-fija-hi')}</div>
           <div class="field"><label>Hora fin</label>${selectHora('agenda-fija-hf')}</div>
         </div>
         <label class="chk" style="margin:-4px 0 10px;"><input type="checkbox" id="agenda-fija-cruza" onchange="pintarFinCobroAgenda()"> Termina al día siguiente</label>
         ${esTraslado ? '' : `<div class="helper" id="agenda-fija-fin-cobro" data-familia="${escaparHtml(a.familia_id)}" data-fecha="${escaparHtml(s.fecha)}" style="margin:-4px 0 8px;"></div>`}
         ${esTraslado ? `<div class="grid2" style="margin-bottom:8px;">
           <div class="field"><label>Cobro del traslado</label><div class="moneyfield"><input type="number" id="agenda-fija-cobro"></div></div>
           <div class="field"><label>Pago a la niñera</label><div class="moneyfield"><input type="number" id="agenda-fija-pago"></div></div>
         </div>
         <div class="helper" id="agenda-fija-precio-helper" style="margin:-4px 0 8px;"></div>` : ''}
         <div id="agenda-fija-horario-warn"></div>
         <button class="btn primary" style="width:100%;margin-bottom:8px;" onclick="conGuardado(this, ()=>registrarSittingFijoDeHoy(${argJs(s.id)}))">${prev ? 'Guardar el cambio de este día' : `Registrar ${esTraslado?'traslado':'sitting'} de este día`}</button>
         <button class="btn" style="width:100%;margin-bottom:8px;" onclick="mostrarExcepcionAsignacionFija(${argJs(s.id)})">Este día no fue</button>`}
    ${terminado ? '' : `<button class="btn danger" style="width:100%;" onclick="abrirModalTerminarFijo(${argJs(asigId)})">Terminar este fijo desde una fecha</button>`}
  `;
  abrirModal(cuerpo);
  setHoraSelect('agenda-fija-edit-hi', a.hora_inicio||'');
  setHoraSelect('agenda-fija-edit-hf', a.hora_fin||'');
  if(!s._yaRegistrado){
    setHoraSelect('agenda-fija-hi', (prev ? prev.hora_inicio : a.hora_inicio)||'');
    setHoraSelect('agenda-fija-hf', (prev ? prev.hora_fin : a.hora_fin)||'');
    document.getElementById('agenda-fija-cruza').checked = prev ? !!prev.termina_dia_siguiente : fijoCruzaMedianoche(a);
    pintarFinCobroAgenda();
  }
  attachAutocomplete('agenda-fija-ninera-'+asigId, 'agenda-fija-ninera-'+asigId+'-dropdown', ()=>agendaNinierasBase, ()=>{});
  if(esTraslado && !s._yaRegistrado){
    if(prev){
      const c = document.getElementById('agenda-fija-cobro'), p = document.getElementById('agenda-fija-pago');
      if(c) c.value = Number(prev.cobro_familia)||0;
      if(p) p.value = Number(prev.pago_ninera)||0;
    } else precargarPrecioTrasladoFijo(a);
  }
}
/* Un traslado fijo no se cobra por hora: se precarga con el precio cargado en el fijo o, si
   no tiene, con lo del último traslado de ese fijo (o de esa familia), y queda editable. */
// Al partir un fijo (otra niñera u otro horario desde una fecha) el nuevo conserva el precio
// del traslado. Solo si la base ya tiene esas columnas.
function precioTrasladoDelFijo(a){
  return 'cobro_traslado' in a ? {cobro_traslado: a.cobro_traslado ?? null, pago_traslado: a.pago_traslado ?? null} : {};
}
async function precargarPrecioTrasladoFijo(a){
  const cobro0 = document.getElementById('agenda-fija-cobro');
  const pago0 = document.getElementById('agenda-fija-pago');
  const helper0 = document.getElementById('agenda-fija-precio-helper');
  if(a.cobro_traslado!=null && a.pago_traslado!=null && cobro0 && pago0){
    if(!cobro0.value) cobro0.value = Number(a.cobro_traslado)||0;
    if(!pago0.value) pago0.value = Number(a.pago_traslado)||0;
    if(helper0) helper0.textContent = 'Precio del fijo.';
    return;
  }
  // Solo traslados que ya pasaron y no son previstos: antes tomaba un previsto del futuro
  // ("último traslado (22/10)") que a su vez venía de un precio con la comida sumada (13/10/2026).
  // cobro_familia nunca incluye los gastos extra (van aparte), así que no hay nada que restar.
  const hoy = todayISO();
  let { data } = await sinPrevistos(sb.from('sittings_traslados').select('fecha,cobro_familia,pago_ninera').eq('asignacion_id', a.id).eq('cancelado', false)).lte('fecha', hoy).order('fecha', {ascending:false}).limit(1);
  if(!data || !data.length){
    ({ data } = await sinPrevistos(sb.from('sittings_traslados').select('fecha,cobro_familia,pago_ninera').eq('familia_id', a.familia_id).eq('tipo', 'traslado').eq('cancelado', false)).lte('fecha', hoy).order('fecha', {ascending:false}).limit(1));
  }
  const ultimo = (data||[])[0];
  const cobro = document.getElementById('agenda-fija-cobro');
  const pago = document.getElementById('agenda-fija-pago');
  const helper = document.getElementById('agenda-fija-precio-helper');
  if(!ultimo || !cobro || !pago) return;
  if(!cobro.value) cobro.value = Number(ultimo.cobro_familia)||0;
  if(!pago.value) pago.value = Number(ultimo.pago_ninera)||0;
  if(helper) helper.textContent = `Precargado con el último traslado (${new Date(ultimo.fecha+'T12:00:00').toLocaleDateString('es-UY',{day:'2-digit',month:'2-digit'})}). Revisalo antes de registrar.`;
}
/* Editar horarios futuros DESDE una fecha (06/10/2026). Antes cambiaba el fijo entero y
   las semanas pasadas sin registrar pasaban a mostrar el horario nuevo (el mismo problema
   que E2 con la niñera). Ahora funciona igual que el cambio de niñera: cierra el fijo el día
   anterior y abre otro igual con el horario o los días nuevos. Si la fecha es el primer
   día del fijo (o antes), no hay pasado que cuidar y se cambia ahí mismo. Lo ya registrado
   no se toca; los previstos automáticos se recalculan desde esa fecha. */
async function guardarHorarioAsignacionFija(asigId){
  const warn = document.getElementById('agenda-fija-edit-warn');
  const horaIni = leerHora('agenda-fija-edit-hi');
  const horaFin = leerHora('agenda-fija-edit-hf');
  const desde = document.getElementById('agenda-fija-edit-desde')?.value || todayISO();
  const dias = [...document.querySelectorAll('#agenda-fija-edit-dias .daybtn.selected')].map(b=>b.dataset.dia);
  if(!horaIni || !horaFin){ if(warn) warn.innerHTML = '<div class="warnbox">Completá las dos horas.</div>'; return; }
  const cruza = document.getElementById('agenda-fija-edit-cruza').checked;
  if(!cruza && horaFin<=horaIni){ if(warn) warn.innerHTML = '<div class="warnbox">La hora de fin tiene que ser después de la de inicio (o marcá "Termina al día siguiente").</div>'; return; }
  if(cruceMedianocheMalMarcado(horaIni, horaFin, cruza)){ if(warn) warn.innerHTML = `<div class="warnbox">${escaparHtml(AVISO_CRUCE_MEDIANOCHE)}</div>`; return; }
  if(!dias.length){ if(warn) warn.innerHTML = '<div class="warnbox">Elegí al menos un día.</div>'; return; }
  const item = agendaSolicitudes.find(s=>s._asigId===asigId);
  const a = item?._raw;
  if(!a) return;
  if(a.vigente_hasta && desde > a.vigente_hasta){ if(warn) warn.innerHTML = `<div class="warnbox">Este fijo termina el ${escaparHtml(a.vigente_hasta)}: elegí una fecha anterior.</div>`; return; }
  if(a.ninera_nombre){
    const choque = await chequearFijoNuevoContraTodo(a.ninera_nombre, dias, horaIni, horaFin, asigId);
    if(!(await avisarSiDobleReserva(choque, a.ninera_nombre, 'Guardar igual'))) return;
  }
  const baseSinVigencia = asignacionesSinVigencia || !('vigente_desde' in a);
  const enElMismoLugar = baseSinVigencia || !a.vigente_desde || desde <= a.vigente_desde;
  if(enElMismoLugar && !a.vigente_desde && !baseSinVigencia){
    if(warn) warn.innerHTML = '<div class="warnbox">Este fijo no tiene fecha de inicio cargada. Tocá "Editar vigencia y tipo", cargá desde cuándo corre y después cambiá el horario.</div>';
    return;
  }
  let aHoy = null; // el fijo que rige hoy después del cambio (para el sitting de hoy)
  if(enElMismoLugar){
    const { error } = await sb.from('asignaciones').update({hora_inicio: horaIni, hora_fin: horaFin, dias}).eq('id', asigId);
    if(error){ if(warn) warn.innerHTML = errBox(error); return; }
    aHoy = {...a, hora_inicio: horaIni, hora_fin: horaFin, dias};
  } else {
    const nuevaAsig = {
      familia_id: a.familia_id, ninera_nombre: a.ninera_nombre, ninera_id: a.ninera_id || null,
      dias, hora_inicio: horaIni, hora_fin: horaFin,
      cobro_hora: a.cobro_hora ?? null, pago_hora: a.pago_hora ?? null,
      tipo: tipoAsignacion(a), vigente_desde: desde, vigente_hasta: a.vigente_hasta || null,
      ...precioTrasladoDelFijo(a),
    };
    const { data: creada, error: e1 } = await escribirAsignacion(p=>sb.from('asignaciones').insert(p).select().single(), nuevaAsig);
    if(e1){ if(warn) warn.innerHTML = errBox(e1); return; }
    const { error: e2 } = await escribirAsignacion(p=>sb.from('asignaciones').update(p).eq('id', asigId), {vigente_hasta: sumarDiasISO(desde, -1)});
    if(e2){
      const { error: e3 } = await sb.from('asignaciones').delete().eq('id', creada.id);
      if(warn) warn.innerHTML = e3
        ? `<div class="warnbox">No se pudo cerrar el horario anterior y tampoco deshacer el nuevo: quedaron los dos. Abrí "Editar vigencia y tipo" en el fijo anterior y poné "hasta" el día antes del cambio. (${escaparHtml(motivoError(e2))})</div>`
        : errBox(e2);
      return;
    }
    aHoy = creada;
    await moverVariantesAlFijoNuevo(asigId, creada.id); // sus variantes de precio lo siguen (23/10/2026)
  }
  cerrarModal();
  await sincronizarPrevistosFijos();
  // Si hoy deja de ser uno de sus días, el de hoy se cancela; si no, toma el horario nuevo.
  if(desde <= todayISO()) await alinearRegistroDeHoy(asigId, aHoy, 'Cambió el horario del fijo: hoy no va');
  await cargarAgendaSolicitudes();
  const fechaTxt = new Date(desde+'T12:00:00').toLocaleDateString('es-UY',{day:'numeric',month:'long'});
  toast(`Desde el ${fechaTxt} el fijo va de ${horaIni} a ${horaFin}${cruza ? ' del día siguiente' : ''}. Lo anterior conserva su horario.`);
  await revisarPrevistosEditadosFueraDelFijo([asigId]);
}
/* Un solo flujo para registrar el sitting de hoy: el horario sale precargado
   con el habitual de la asignación, pero siempre queda editable ahí mismo —
   si no cambió nada, se registra tal cual; si la niñera se quedó de más o se
   fue antes, se ajusta el horario antes de tocar Registrar. Calcula cobro/pago
   exacto por la duración real, con la tarifa de la familia (misma cuenta que
   en Sittings & traslados). */
async function registrarSittingFijoDeHoy(id){
  const s = agendaSolicitudes.find(x=>x.id===id);
  if(!s) return;
  const a = s._raw;
  const horaIni = leerHora('agenda-fija-hi');
  const horaFin = leerHora('agenda-fija-hf');
  const cruza = document.getElementById('agenda-fija-cruza')?.checked || false;
  const warn = document.getElementById('agenda-fija-horario-warn');
  if(!horaIni || !horaFin){ if(warn) warn.innerHTML = '<div class="warnbox">Completá las dos horas.</div>'; return; }
  if(cruceMedianocheMalMarcado(horaIni, horaFin, cruza)){ if(warn) warn.innerHTML = `<div class="warnbox">${escaparHtml(AVISO_CRUCE_MEDIANOCHE)}</div>`; return; }
  const mi = agendaMinutos(horaIni);
  let mf = agendaMinutos(horaFin);
  if(cruza) mf += 24*60;
  if(mf<=mi){ if(warn) warn.innerHTML = '<div class="warnbox">La hora de fin tiene que ser después de la de inicio (o marcá "Termina al día siguiente").</div>'; return; }
  const familia = agendaFamilias.find(f=>f.id===a.familia_id);
  const horas = horasSitting(horaIni, horaFin, cruza, familia, s.fecha);
  const cobroHora = familia ? Number(familia.cobro_hora)||0 : 0;
  const tipo = tipoAsignacion(a);
  // Pago por hora de un día de fijo (01/11/2026): el precio propio del fijo, si no el de la niñera de
  // ese día con esta familia, si no la tarifa. Si el previsto ya figura con otra niñera (un
  // reemplazo), es el de ella, sin el del fijo.
  const prevDia = s._previsto || null;
  const nineraDia = prevDia ? { id: prevDia.ninera_id || null, nombre: prevDia.ninera_nombre } : { id: a.ninera_id || null, nombre: a.ninera_nombre };
  const preciosDia = tipo==='traslado' || !nineraDia.id ? [] : await leerPreciosNinera(a.familia_id, nineraDia.id);
  if(preciosNoLeidos(preciosDia)){ if(warn) warn.innerHTML = `<div class="warnbox">${escaparHtml(AVISO_PRECIOS_NO_LEIDOS)}</div>`; return; }
  const pagoHora = Number(precioHoraNinera(familia, nineraDia.id, preciosDia, pagoFijoDeNinera(a, nineraDia.id, nineraDia.nombre)))||0;
  let cobro = redondearCobro(horas.cobro*cobroHora), pago = redondearPago(horas.real*pagoHora);
  if(tipo==='traslado'){
    const cobroTxt = document.getElementById('agenda-fija-cobro')?.value ?? '';
    const pagoTxt = document.getElementById('agenda-fija-pago')?.value ?? '';
    if(cobroTxt==='' || pagoTxt===''){ if(warn) warn.innerHTML = '<div class="warnbox">Completá el cobro del traslado y el pago a la niñera.</div>'; return; }
    cobro = redondearCobro(cobroTxt); pago = redondearPago(pagoTxt);
  }
  const choque = chequearDobleReservaAgenda(a.ninera_nombre, s.fecha, horaIni, horaFin, s.id);
  if(!(await avisarSiDobleReserva(choque, a.ninera_nombre, 'Registrar igual'))) return;
  const prev = s._previsto || null;
  if(familia){
    const choqueFamilia = await chequearFamiliaYaCubierta(familia.id, s.fecha, horaIni, horaFin, prev ? prev.ninera_nombre : a.ninera_nombre, prev?.id || null);
    if(!(await avisarSiFamiliaYaCubierta(choqueFamilia, s.familia_nombre, 'Sí, van dos'))) return;
  }
  if(prev){
    // Día ya previsto: se corrige esa misma fila y deja de ser automática (el proceso no
    // la vuelve a recalcular). Sigue "prevista" hasta que llegue el día.
    // Los campos de un traslado ya traen el total con sus variantes: si no cambió queda todo igual, y si se escribió
    // otro monto vale ese, sin variantes. En un sitting el precio sale de las horas y se vuelven a aplicar.
    const mismoTotal = cobro===Number(prev.cobro_familia) && pago===Number(prev.pago_ninera);
    const precio = tipo!=='traslado' ? precioDiaConVariantes(prev, cobro, pago)
      : { cobro_familia: cobro, pago_ninera: pago, ...(prev.precio_variantes && !mismoTotal ? { precio_variantes: null } : {}) };
    const { data: hechas, error } = await sb.from('sittings_traslados').update({
      hora_inicio: horaIni, hora_fin: horaFin, termina_dia_siguiente: cruza,
      ...precio, generado_automatico: false,
      registrado_por: registradoPorUsuario(),
    }).eq('id', prev.id).eq('cobrado', false).eq('pagado', false).select('id');
    if(error){ if(warn) warn.innerHTML = errBox(error); return; }
    if(!hechas?.length){ if(warn) warn.innerHTML = '<div class="warnbox">No se guardó: ese día ya está marcado como cobrado o pagado, o alguien lo borró. Miralo en Sittings &amp; traslados.</div>'; return; }
    cerrarModal();
    await cargarAgendaSolicitudes();
    toast('Listo: ese día queda con el horario nuevo.');
    return;
  }
  // Niñera y tipo salen de la asignación vigente ESE día (la Agenda solo muestra la que
  // corresponde a cada fecha), y el registro queda vinculado a ella.
  const { error } = await sb.from('sittings_traslados').insert({
    tipo,
    registrado_por: registradoPorUsuario(),
    asignacion_id: a.id,
    familia_id: a.familia_id || null,
    familia_nombre: s.familia_nombre,
    ninera_id: a.ninera_id || null,
    ninera_nombre: a.ninera_nombre,
    fecha: s.fecha,
    hora_inicio: horaIni,
    hora_fin: horaFin,
    termina_dia_siguiente: cruza,
    cobro_familia: cobro,
    pago_ninera: pago,
    cobrado: false, pagado: false,
    notas: `${tipo==='traslado'?'Traslado':'Sitting'} fijo — registrado desde Agenda`,
  });
  if(error){ if(warn) warn.innerHTML = errBox(error); return; }
  cerrarModal();
  await cargarAgendaSolicitudes();
  actualizarAgendaBadge();
  toast(tipoAsignacion(a)==='traslado' ? 'Traslado registrado.' : 'Sitting registrado.');
}
function mostrarExcepcionAsignacionFija(id){
  const s = agendaSolicitudes.find(x=>x.id===id);
  if(!s) return;
  const a = s._raw;
  const fechaTxt = new Date(s.fecha+'T00:00:00').toLocaleDateString('es-UY',{day:'numeric',month:'long'});
  const cuerpo = `
    <h2 style="margin:0 0 6px;">¿${escaparHtml(s._previsto ? s._previsto.ninera_nombre : a.ninera_nombre)} no ${s.fecha>todayISO()?'va':'fue'} el ${fechaTxt} a lo de ${escaparHtml(s.familia_nombre)}?</h2>
    <div class="helper" style="margin-bottom:16px;">No se le cobra nada a la familia ni se le paga nada a ${escaparHtml(a.ninera_nombre)} por este día.</div>
    <button class="btn" style="width:100%;margin-bottom:8px;text-align:left;" onclick="conGuardado(this, ()=>registrarExcepcionFija(${argJs(id)}))">No fue nadie ese día</button>
    <button class="btn primary" style="width:100%;text-align:left;" onclick="mostrarReemplazoFijoHoy(${argJs(id)})">Vino otra niñera</button>
    <div id="agenda-fija-reemplazo-box"></div>
  `;
  abrirModal(cuerpo);
}
async function registrarExcepcionFija(id){
  const s = agendaSolicitudes.find(x=>x.id===id);
  if(!s) return;
  const a = s._raw;
  if(s._previsto){
    // Previsto: esa misma fila pasa a la de $0 (cancelado), así el proceso no lo recrea.
    const { error } = await sb.from('sittings_traslados').update({
      cancelado: true, cobro_familia: 0, pago_ninera: 0, cobrado: true, pagado: true,
      generado_automatico: false, notas: `${s._previsto.ninera_nombre} no va — sin reemplazo`,
    }).eq('id', s._previsto.id);
    if(error){ toast('No se pudo guardar: '+motivoError(error), 'bad'); return; }
    cerrarModal();
    await cargarAgendaSolicitudes();
    toast('Listo: ese día no va nadie.');
    return;
  }
  const { error } = await sb.from('sittings_traslados').insert({
    tipo: tipoAsignacion(a),
    asignacion_id: a.id,
    familia_id: a.familia_id || null,
    familia_nombre: s.familia_nombre,
    ninera_id: a.ninera_id || null,
    ninera_nombre: a.ninera_nombre,
    fecha: s.fecha,
    hora_inicio: a.hora_inicio || null,
    hora_fin: a.hora_fin || null,
    cobro_familia: 0,
    pago_ninera: 0,
    cancelado: true,
    cobrado: true,
    pagado: true,
    notas: `${a.ninera_nombre} no fue — sin reemplazo`,
  });
  if(error){ toast('No se pudo registrar: '+motivoError(error), 'bad'); return; }
  cerrarModal();
  await cargarAgendaSolicitudes();
  actualizarAgendaBadge();
  toast('Registrado: no fue nadie ese día.');
}
/* Reemplazo puntual: otra niñera cubrió el horario fijo ese día. Se registra
   directo su sitting con el cálculo automático de cobro/pago — sin saltar a
   Sittings & traslados a completarlo a mano. */
function mostrarReemplazoFijoHoy(id){
  const s = agendaSolicitudes.find(x=>x.id===id);
  if(!s) return;
  const a = s._raw;
  agendaReemplazoNineraSel = null;
  const box = document.getElementById('agenda-fija-reemplazo-box');
  if(!box) return;
  box.innerHTML = `
    <div style="height:1px;background:var(--line);margin:14px 0;"></div>
    <div class="field" style="position:relative;margin-bottom:8px;"><label>¿Quién vino en su lugar?</label>
      <input type="text" id="agenda-fija-reemplazo-ninera" autocomplete="off" oninput="agendaReemplazoNineraSel=null;">
      <div id="agenda-fija-reemplazo-ninera-dropdown" class="autocomplete-dropdown" style="display:none;"></div>
    </div>
    <div class="grid2" style="margin-bottom:8px;">
      <div class="field"><label>Hora inicio</label>${selectHora('agenda-fija-rhi')}</div>
      <div class="field"><label>Hora fin</label>${selectHora('agenda-fija-rhf')}</div>
    </div>
    <label class="chk" style="margin:-4px 0 10px;"><input type="checkbox" id="agenda-fija-rcruza" onchange="pintarFinCobroAgenda()"> Termina al día siguiente</label>
    ${tipoAsignacion(a)==='traslado' ? '' : `<div class="helper" id="agenda-fija-rfin-cobro" data-familia="${escaparHtml(a.familia_id)}" data-fecha="${escaparHtml(s.fecha)}" style="margin:-4px 0 8px;"></div>`}
    ${tipoAsignacion(a)==='traslado' ? `<div class="grid2" style="margin-bottom:8px;">
      <div class="field"><label>Cobro del traslado</label><div class="moneyfield"><input type="number" id="agenda-fija-rcobro"></div></div>
      <div class="field"><label>Pago a la niñera</label><div class="moneyfield"><input type="number" id="agenda-fija-rpago"></div></div>
    </div>` : ''}
    <div id="agenda-fija-reemplazo-warn"></div>
    <button class="btn primary" style="width:100%;" onclick="conGuardado(this, ()=>confirmarReemplazoFijoHoy(${argJs(id)}))">Registrar reemplazo</button>`;
  setHoraSelect('agenda-fija-rhi', a.hora_inicio||'');
  setHoraSelect('agenda-fija-rhf', a.hora_fin||'');
  document.getElementById('agenda-fija-rcruza').checked = fijoCruzaMedianoche(a);
  pintarFinCobroAgenda();
  attachAutocomplete('agenda-fija-reemplazo-ninera', 'agenda-fija-reemplazo-ninera-dropdown', ()=>agendaNinierasBase, (o)=>{ agendaReemplazoNineraSel = o; });
}
async function confirmarReemplazoFijoHoy(id){
  const s = agendaSolicitudes.find(x=>x.id===id);
  if(!s) return;
  const a = s._raw;
  const warn = document.getElementById('agenda-fija-reemplazo-warn');
  const nineraTxt = document.getElementById('agenda-fija-reemplazo-ninera')?.value.trim();
  if(!nineraTxt){ if(warn) warn.innerHTML = '<div class="warnbox">Elegí quién vino en su lugar.</div>'; return; }
  const horaIni = leerHora('agenda-fija-rhi');
  const horaFin = leerHora('agenda-fija-rhf');
  const cruza = document.getElementById('agenda-fija-rcruza')?.checked || false;
  if(!horaIni || !horaFin){ if(warn) warn.innerHTML = '<div class="warnbox">Completá las dos horas.</div>'; return; }
  if(cruceMedianocheMalMarcado(horaIni, horaFin, cruza)){ if(warn) warn.innerHTML = `<div class="warnbox">${escaparHtml(AVISO_CRUCE_MEDIANOCHE)}</div>`; return; }
  const mi = agendaMinutos(horaIni);
  let mf = agendaMinutos(horaFin);
  if(cruza) mf += 24*60;
  if(mf<=mi){ if(warn) warn.innerHTML = '<div class="warnbox">La hora de fin tiene que ser después de la de inicio (o marcá "Termina al día siguiente").</div>'; return; }
  const familia = agendaFamilias.find(f=>f.id===a.familia_id);
  const horas = horasSitting(horaIni, horaFin, cruza, familia, s.fecha);
  const cobroHora = familia ? Number(familia.cobro_hora)||0 : 0;
  // Elegida de la lista o escrita entera (sin tildes ni mayúsculas), como findNinera en Sittings: si no, se
  // guardaba sin ninera_id y con la tarifa aunque tuviera su precio (revisión final, 31/10/2026).
  const nineraSel = (agendaReemplazoNineraSel && normaliza(agendaReemplazoNineraSel.nombre)===normaliza(nineraTxt) ? agendaReemplazoNineraSel : null)
    || agendaNinierasBase.find(n=>normaliza(n.nombre)===normaliza(nineraTxt)) || null;
  const nombreRe = nineraSel?.nombre || nineraTxt;
  // La reemplazante cobra su propio precio con esta familia, o la tarifa: nunca el precio del fijo,
  // que es de la titular (respuesta 2 de Diego, 31/10/2026).
  const preciosRe = tipoAsignacion(a)==='traslado' || !nineraSel ? [] : await leerPreciosNinera(a.familia_id, nineraSel.id);
  if(preciosNoLeidos(preciosRe)){ if(warn) warn.innerHTML = `<div class="warnbox">${escaparHtml(AVISO_PRECIOS_NO_LEIDOS)}</div>`; return; }
  const pagoHora = Number(precioHoraNinera(familia, nineraSel?.id || null, preciosRe, pagoFijoDeNinera(a, nineraSel?.id || null, nombreRe)))||0;
  let cobro = redondearCobro(horas.cobro*cobroHora), pago = redondearPago(horas.real*pagoHora);
  if(tipoAsignacion(a)==='traslado'){
    const cobroTxt = document.getElementById('agenda-fija-rcobro')?.value ?? '';
    const pagoTxt = document.getElementById('agenda-fija-rpago')?.value ?? '';
    if(cobroTxt==='' || pagoTxt===''){ if(warn) warn.innerHTML = '<div class="warnbox">Completá el cobro del traslado y el pago a la niñera.</div>'; return; }
    cobro = redondearCobro(cobroTxt); pago = redondearPago(pagoTxt);
  }
  const choque = chequearDobleReservaAgenda(nombreRe, s.fecha, horaIni, horaFin, s.id);
  if(!(await avisarSiDobleReserva(choque, nombreRe, 'Registrar igual'))) return;
  if(familia){
    const choqueFamilia = await chequearFamiliaYaCubierta(familia.id, s.fecha, horaIni, horaFin, nombreRe, s._previsto?.id || null);
    if(!(await avisarSiFamiliaYaCubierta(choqueFamilia, s.familia_nombre, 'Sí, van dos'))) return;
  }
  if(s._previsto){
    // Previsto: cambia la niñera de esa fila, solo ese día.
    const { error } = await sb.from('sittings_traslados').update({
      ninera_id: nineraSel?.id || null, ninera_nombre: nombreRe,
      hora_inicio: horaIni, hora_fin: horaFin, termina_dia_siguiente: cruza,
      cobro_familia: cobro, pago_ninera: pago, generado_automatico: false,
      notas: `Reemplazo de ${s._previsto.ninera_nombre}`,
    }).eq('id', s._previsto.id);
    if(error){ if(warn) warn.innerHTML = errBox(error); return; }
    cerrarModal();
    await cargarAgendaSolicitudes();
    toast(`Listo: ese día va ${nombreRe}.`);
    return;
  }
  const { error } = await sb.from('sittings_traslados').insert({
    tipo: tipoAsignacion(a),
    registrado_por: registradoPorUsuario(),
    asignacion_id: a.id,
    familia_id: a.familia_id || null,
    familia_nombre: s.familia_nombre,
    ninera_id: nineraSel?.id || null,
    ninera_nombre: nombreRe,
    fecha: s.fecha,
    hora_inicio: horaIni,
    hora_fin: horaFin,
    termina_dia_siguiente: cruza,
    cobro_familia: cobro,
    pago_ninera: pago,
    cobrado: false, pagado: false,
    notas: `Reemplazo de ${a.ninera_nombre}`,
  });
  if(error){ if(warn) warn.innerHTML = errBox(error); return; }
  cerrarModal();
  await cargarAgendaSolicitudes();
  actualizarAgendaBadge();
  toast('Reemplazo registrado.');
}
/* Cambiar la niñera de un fijo DESDE una fecha (05/10/2026, E2). Antes se pisaba el nombre
   en la misma asignación y el fijo, que no tenía fechas, pasaba a dibujarse como de la niñera
   nueva también en las semanas anteriores. Ahora la asignación vieja se cierra el día antes
   y se abre una nueva (mismos días, horario y tipo) desde esa fecha. Si la fecha es el
   primer día del fijo (o antes), no hay pasado que cuidar y se cambia la niñera ahí mismo. */
async function cambiarNineraAsignacionFija(asigId){
  const nueva = document.getElementById('agenda-fija-ninera-'+asigId).value.trim();
  const desde = document.getElementById('agenda-fija-desde-'+asigId)?.value || todayISO();
  const warn = document.getElementById('agenda-fija-warn');
  const item = agendaSolicitudes.find(s=>s._asigId===asigId);
  const a = item?._raw;
  if(!a) return;
  if(!nueva){ warn.innerHTML = '<div class="warnbox">Elegí la niñera nueva.</div>'; return; }
  if(normaliza(nueva)===normaliza(a.ninera_nombre||'')){ warn.innerHTML = '<div class="warnbox">Esa ya es la niñera de este fijo.</div>'; return; }
  if(a.vigente_hasta && desde > a.vigente_hasta){ warn.innerHTML = `<div class="warnbox">Este fijo termina el ${a.vigente_hasta}: elegí una fecha anterior.</div>`; return; }
  if(!agendaNinierasBase.some(n=>normaliza(n.nombre)===normaliza(nueva)) && !(await confirmarNombreNuevo(nueva, agendaNinierasBase, 'niñera'))) return;
  if(a.hora_inicio && Array.isArray(a.dias)){
    const choque = await chequearFijoNuevoContraTodo(nueva, a.dias, a.hora_inicio, a.hora_fin, asigId);
    if(!(await avisarSiDobleReserva(choque, nueva, 'Asignar igual'))) return;
  }
  const ninera = agendaNinierasBase.find(n=>normaliza(n.nombre)===normaliza(nueva));
  // Si la asignación ni siquiera trae la columna, la base todavía no tiene la migración:
  // se cambia en el mismo lugar, como antes.
  const baseSinVigencia = asignacionesSinVigencia || !('vigente_desde' in a);
  const enElMismoLugar = baseSinVigencia || !a.vigente_desde || desde <= a.vigente_desde;
  if(enElMismoLugar && !a.vigente_desde && !baseSinVigencia){
    // Fijo viejo sin fecha de inicio: no se sabe desde cuándo corre, así que no se puede
    // cuidar el pasado partiéndolo. Se pide primero cargarle la vigencia.
    warn.innerHTML = '<div class="warnbox">Este fijo no tiene fecha de inicio cargada. Tocá "Editar vigencia y tipo", cargá desde cuándo corre y después cambiá la niñera.</div>';
    return;
  }
  let aHoy = null; // el fijo que rige hoy después del cambio (para el sitting de hoy)
  // El precio propio del fijo (pago_hora) es de la niñera anterior: con otra niñera no se copia, y
  // ella cobra el suyo con esta familia o la tarifa (01/11/2026).
  if(enElMismoLugar){
    const cambio = {ninera_nombre: nueva, ninera_id: ninera?.id || null, ...(a.pago_hora!=null ? {pago_hora: null} : {})};
    const { error } = await sb.from('asignaciones').update(cambio).eq('id', asigId);
    if(error){ warn.innerHTML = errBox(error); return; }
    aHoy = {...a, ...cambio};
  } else {
    const nuevaAsig = {
      familia_id: a.familia_id, ninera_nombre: nueva, ninera_id: ninera?.id || null,
      dias: a.dias, hora_inicio: a.hora_inicio, hora_fin: a.hora_fin,
      cobro_hora: a.cobro_hora ?? null, pago_hora: null,
      tipo: tipoAsignacion(a), vigente_desde: desde, vigente_hasta: a.vigente_hasta || null,
      ...precioTrasladoDelFijo(a),
    };
    const { data: creada, error: e1 } = await escribirAsignacion(p=>sb.from('asignaciones').insert(p).select().single(), nuevaAsig);
    if(e1){ warn.innerHTML = errBox(e1); return; }
    const { error: e2 } = await escribirAsignacion(p=>sb.from('asignaciones').update(p).eq('id', asigId), {vigente_hasta: sumarDiasISO(desde, -1)});
    if(e2){
      // Sin cerrar la vieja quedarían dos fijos superpuestos: se deshace la nueva.
      const { error: e3 } = await sb.from('asignaciones').delete().eq('id', creada.id);
      warn.innerHTML = e3
        ? `<div class="warnbox">No se pudo cerrar el fijo anterior y tampoco deshacer el nuevo: quedaron los dos. Abrí "Editar vigencia y tipo" en el de ${escaparHtml(a.ninera_nombre)} y poné "hasta" el día antes del cambio. (${escaparHtml(motivoError(e2))})</div>`
        : errBox(e2);
      return;
    }
    aHoy = creada;
    await moverVariantesAlFijoNuevo(asigId, creada.id); // sus variantes de precio lo siguen (23/10/2026)
  }
  cerrarModal();
  await sincronizarPrevistosFijos();
  if(desde <= todayISO()) await alinearRegistroDeHoy(asigId, aHoy, 'El fijo no corre hoy');
  await cargarAgendaSolicitudes();
  const fechaTxt = new Date(desde+'T12:00:00').toLocaleDateString('es-UY',{day:'numeric',month:'long'});
  toast(`Desde el ${fechaTxt} el fijo lo hace ${nueva}. Lo anterior sigue como estaba.`);
  await revisarPrevistosEditadosFueraDelFijo([asigId]);
}
/* Vigencia (desde / hasta) y tipo de una asignación, editables desde la app para
   corregirlos sin SQL. Se abre desde el fijo en la Agenda y desde la ficha de la familia. */
async function abrirModalVigenciaAsignacion(asigId){
  const { data: a, error } = await sb.from('asignaciones').select('*, familias(nombre)').eq('id', asigId).single();
  if(error || !a){ toast('No se pudo abrir la asignación: '+(error ? motivoError(error) : 'no existe'), 'bad'); return; }
  const diasTxt = (a.dias||[]).map(d=>DIAS_CORTO[d]||d).join(' ');
  // Precio fijo por traslado (06/10/2026): solo si la base ya tiene las columnas.
  const conPrecio = 'cobro_traslado' in a;
  abrirModal(`
    <h2 style="margin:0 0 4px;">Vigencia y tipo del fijo</h2>
    <div class="helper" style="margin-bottom:14px;">${escaparHtml(a.familias?.nombre||'(familia)')} · ${escaparHtml(a.ninera_nombre)} · ${diasTxt||'sin días'}</div>
    <div class="grid3">
      <div class="field"><label>Vigente desde</label><input type="date" id="vig-desde" value="${escaparHtml(a.vigente_desde)}"></div>
      <div class="field"><label>Vigente hasta</label><input type="date" id="vig-hasta" value="${escaparHtml(a.vigente_hasta)}"></div>
      <div class="field"><label>Tipo</label><select id="vig-tipo" onchange="const b=document.getElementById('vig-precio-box'); if(b) b.style.display=this.value==='traslado'?'':'none';"><option value="sitting">Sitting</option><option value="traslado">Traslado</option></select></div>
    </div>
    <div class="helper">"Hasta" vacío = sigue vigente. La Agenda solo muestra el fijo entre esas fechas; lo que ya está registrado no se toca.</div>
    ${'inicio_real' in a ? `<div class="field" style="margin-top:10px;"><label>Empezó el (si arrancó antes de la app)</label><input type="date" id="vig-inicio-real" value="${escaparHtml(a.inicio_real)}"></div>
    <div class="helper">Solo se muestra en la ficha. La Agenda no dibuja nada antes de "Vigente desde".</div>` : ''}
    ${conPrecio ? `<div id="vig-precio-box" style="margin-top:12px;">
      <div class="grid2">
        <div class="field"><label>Cobro por traslado</label><div class="moneyfield"><input type="number" id="vig-cobro-traslado" value="${escaparHtml(a.cobro_traslado??'')}"></div></div>
        <div class="field"><label>Pago a la niñera por traslado</label><div class="moneyfield"><input type="number" id="vig-pago-traslado" value="${escaparHtml(a.pago_traslado??'')}"></div></div>
      </div>
      <div class="helper">Lo que se cobra y se paga cada traslado de este fijo (sin gastos extra: esos van aparte, con su ticket).</div>
    </div>` : ''}
    <div id="vig-warn"></div>
    <div class="confirmbtns">
      <button class="btn ghost" onclick="cerrarModal()">Cancelar</button>
      <button class="btn primary" onclick="conGuardado(this, ()=>guardarVigenciaAsignacion(${argJs(a.id)}))">Guardar</button>
    </div>`);
  document.getElementById('vig-tipo').value = tipoAsignacion(a);
  const precioBox = document.getElementById('vig-precio-box');
  if(precioBox) precioBox.style.display = tipoAsignacion(a)==='traslado' ? '' : 'none';
}
async function guardarVigenciaAsignacion(asigId){
  const desde = document.getElementById('vig-desde').value || null;
  const hasta = document.getElementById('vig-hasta').value || null;
  const tipo = document.getElementById('vig-tipo').value;
  const warn = document.getElementById('vig-warn');
  if(!desde){ warn.innerHTML = '<div class="warnbox">Cargá desde cuándo corre el fijo.</div>'; return; }
  if(hasta && hasta < desde){ warn.innerHTML = '<div class="warnbox">"Hasta" no puede ser antes que "desde".</div>'; return; }
  if(asignacionesSinVigencia){ warn.innerHTML = '<div class="warnbox">La base todavía no tiene vigencia de los fijos. Avisale a Diego.</div>'; return; }
  const cambios = {vigente_desde: desde, vigente_hasta: hasta, tipo};
  const inicioRealEl = document.getElementById('vig-inicio-real');
  if(inicioRealEl) cambios.inicio_real = inicioRealEl.value || null;
  const cobroEl = document.getElementById('vig-cobro-traslado'), pagoEl = document.getElementById('vig-pago-traslado');
  if(cobroEl && pagoEl && tipo==='traslado'){
    const cobroTxt = cobroEl.value.trim(), pagoTxt = pagoEl.value.trim();
    // Sin precio ya no se puede (13/10/2026): el "último traslado" puede traer la comida sumada.
    if(!(Number(cobroTxt)>0) || !(Number(pagoTxt)>0)){ warn.innerHTML = '<div class="warnbox">Un traslado fijo necesita lo que se cobra y lo que se paga a la niñera por cada traslado.</div>'; return; }
    cambios.cobro_traslado = Number(cobroTxt);
    cambios.pago_traslado = Number(pagoTxt);
  }
  const { data: actualizada, error } = await escribirAsignacion(p=>sb.from('asignaciones').update(p).eq('id', asigId).select().maybeSingle(), cambios);
  if(error){ warn.innerHTML = errBox(error); return; }
  if(asignacionesSinVigencia){ warn.innerHTML = '<div class="warnbox">La base todavía no tiene vigencia de los fijos. Avisale a Diego.</div>'; return; }
  cerrarModal();
  await sincronizarPrevistosFijos();
  // Precio nuevo del traslado: también para el de hoy (06/10/2026). Un cambio de vigencia no
  // cancela el de hoy desde acá (eso es "Terminar" o "Pausar").
  if('cobro_traslado' in cambios && actualizada) await alinearRegistroDeHoy(asigId, actualizada, null, {noCancelar:true});
  toast('Vigencia del fijo guardada.');
  if(document.getElementById('agenda-grid-wrap')) await cargarAgendaSolicitudes();
  if(document.getElementById('familiaslist') && typeof cargarFamilias==='function') await cargarFamilias();
  await revisarPrevistosEditadosFueraDelFijo([asigId]);
}
/* Terminar un fijo desde una fecha (05/10/2026, paso 5). Antes "Quitar" BORRABA la
   asignación: desaparecía de todas las semanas, también de las pasadas, y los sittings ya
   registrados quedaban apuntando a un fijo que no existía (desde la ficha de la familia,
   además, sin pedir confirmación). Ahora se completa vigente_hasta con el día anterior a la
   fecha elegida: desde ese día no aparece más en la Agenda ni en Hoy, y lo anterior queda
   como estaba, con sus registros vinculados. Se abre desde la Agenda y desde la ficha. */
async function abrirModalTerminarFijo(asigId){
  const { data: a, error } = await sb.from('asignaciones').select('*, familias(nombre)').eq('id', asigId).single();
  if(error || !a){ toast('No se pudo abrir el fijo: '+(error ? motivoError(error) : 'no existe'), 'bad'); return; }
  const hoy = todayISO();
  const minimo = a.vigente_desde ? sumarDiasISO(a.vigente_desde, 1) : null;
  const sugerida = minimo && minimo > hoy ? minimo : hoy;
  const diasTxt = (a.dias||[]).map(d=>DIAS_CORTO[d]||d).join(' ');
  // Fijo creado por error (05/10/2026): si todavía no pasó ningún día y no tiene nada
  // registrado, se puede borrar del todo. Si ya pasó algún día, solo se termina.
  const { data: vinculados } = await sb.from('sittings_traslados').select('*').eq('asignacion_id', asigId);
  const borrable = fijoSePuedeBorrar(a, vinculados, hoy);
  abrirModal(`
    <h2 style="margin:0 0 4px;">Terminar el fijo</h2>
    <div class="helper" style="margin-bottom:14px;">${escaparHtml(a.familias?.nombre||'(familia)')} · ${escaparHtml(a.ninera_nombre)} · ${diasTxt||'sin días'} · vigente ${textoVigencia(a)}</div>
    <div class="field"><label>Deja de correr desde</label><input type="date" id="terminar-desde" value="${sugerida}"${minimo?` min="${minimo}"`:''}></div>
    <div class="helper">Desde ese día el fijo ya no aparece en la Agenda ni en Hoy. Lo anterior, y los sittings que ya están registrados, quedan como están.</div>
    <div id="terminar-warn"></div>
    <div class="confirmbtns">
      <button class="btn ghost" onclick="cerrarModal()">Cancelar</button>
      <button class="btn danger" onclick="conGuardado(this, ()=>terminarFijoDesde(${argJs(a.id)}))">Terminar el fijo</button>
    </div>
    ${borrable ? `<div style="height:1px;background:var(--line);margin:14px 0;"></div>
    <div class="helper" style="margin-bottom:8px;">¿Se creó por error? Todavía no pasó ningún día de este fijo, así que se puede borrar del todo${(vinculados||[]).length ? `, con sus ${(vinculados||[]).length} día${(vinculados||[]).length===1?'':'s'} previsto${(vinculados||[]).length===1?'':'s'}` : ''}.</div>
    <button class="btn danger" id="borrar-fijo-btn" style="width:100%;" onclick="conGuardado(this, ()=>borrarFijoCreadoPorError(${argJs(a.id)}))">Borrar el fijo (se creó por error)</button>` : ''}`);
}
/* Primer día en que corre el fijo (desde vigente_desde, el primer día de la semana que
   tiene). null si no tiene días o no se sabe desde cuándo corre. */
function primerDiaDelFijo(a){
  if(!a || !a.vigente_desde || !Array.isArray(a.dias) || !a.dias.length) return null;
  for(let i=0; i<7; i++){
    const f = sumarDiasISO(a.vigente_desde, i);
    if(a.dias.includes(diaSemanaDeISO(f))) return f;
  }
  return null;
}
// Se puede borrar del todo solo si ningún día del fijo es anterior a hoy y lo único
// vinculado son días previstos (nada registrado, ni un "no fue").
function fijoSePuedeBorrar(a, vinculados, hoyISO){
  if(!a || !('vigente_desde' in a) || !a.vigente_desde) return false;
  const primero = primerDiaDelFijo(a);
  if(primero && primero < hoyISO) return false;
  return (vinculados||[]).every(r => r.estado==='previsto' && r.fecha >= hoyISO);
}
async function borrarFijoCreadoPorError(asigId){
  const warn = document.getElementById('terminar-warn');
  const hoy = todayISO();
  // Se vuelve a mirar en la base: entre que se abrió el modal y ahora pudo cargarse algo.
  const [{ data: a, error: e0 }, { data: vinculados, error: e1 }] = await Promise.all([
    sb.from('asignaciones').select('*, familias(nombre)').eq('id', asigId).single(),
    sb.from('sittings_traslados').select('*').eq('asignacion_id', asigId),
  ]);
  if(e0 || e1 || !a){ warn.innerHTML = errBox(e0 || e1 || 'El fijo ya no existe.'); return; }
  if(!fijoSePuedeBorrar(a, vinculados, hoy)){
    warn.innerHTML = '<div class="warnbox">Este fijo ya tiene días que pasaron o algo registrado: no se puede borrar. Usá "Terminar el fijo".</div>';
    return;
  }
  const previstos = (vinculados||[]).map(r=>r.id);
  const ok = await confirmarAccion(`¿Borrar del todo el fijo de ${a.familias?.nombre||'la familia'} con ${a.ninera_nombre}${previstos.length ? ` y sus ${previstos.length} día${previstos.length===1?'':'s'} previsto${previstos.length===1?'':'s'}` : ''}? No se puede deshacer.`, 'Borrar el fijo');
  if(!ok) return;
  if(previstos.length){
    const { error: e2 } = await sb.from('sittings_traslados').delete().in('id', previstos);
    if(e2){ warn.innerHTML = errBox(e2); return; }
  }
  const { error: e3 } = await sb.from('asignaciones').delete().eq('id', asigId);
  if(e3){
    // Los previstos se vuelven a cargar solos con el fijo, que sigue estando.
    await sincronizarPrevistosFijos();
    warn.innerHTML = errBox(e3);
    return;
  }
  cerrarModal();
  toast('Fijo borrado.');
  if(document.getElementById('agenda-grid-wrap')) await cargarAgendaSolicitudes();
  if(document.getElementById('familiaslist') && typeof cargarFamilias==='function') await cargarFamilias();
}
async function terminarFijoDesde(asigId){
  const warn = document.getElementById('terminar-warn');
  const desde = document.getElementById('terminar-desde')?.value;
  if(!desde){ warn.innerHTML = '<div class="warnbox">Elegí desde qué día deja de correr.</div>'; return; }
  const { data: a, error: e0 } = await sb.from('asignaciones').select('*').eq('id', asigId).single();
  if(e0 || !a){ warn.innerHTML = errBox(e0 || 'El fijo ya no existe.'); return; }
  if(asignacionesSinVigencia || !('vigente_desde' in a)){
    warn.innerHTML = '<div class="warnbox">La base todavía no tiene vigencia de los fijos. Avisale a Diego.</div>';
    return;
  }
  const fmt = iso => new Date(iso+'T12:00:00').toLocaleDateString('es-UY',{day:'numeric',month:'long'});
  if(a.vigente_desde && desde <= a.vigente_desde){
    warn.innerHTML = `<div class="warnbox">Este fijo empezó el ${fmt(a.vigente_desde)}: elegí un día posterior. Si la fecha de inicio estaba mal, corregila con "Editar vigencia y tipo".</div>`;
    return;
  }
  const hasta = sumarDiasISO(desde, -1);
  if(a.vigente_hasta && a.vigente_hasta <= hasta){
    warn.innerHTML = `<div class="warnbox">Este fijo ya termina el ${fmt(a.vigente_hasta)}.</div>`;
    return;
  }
  const { error } = await sb.from('asignaciones').update({vigente_hasta: hasta}).eq('id', asigId);
  if(error){ warn.innerHTML = errBox(error); return; }
  cerrarModal();
  await sincronizarPrevistosFijos();
  // Terminar desde hoy (o antes): el de hoy ya se confirmó solo a las 03:00; se cancela ($0)
  // si nadie lo tocó, igual que con una pausa (06/10/2026, decisión de Diego).
  if(desde <= todayISO()) await alinearRegistroDeHoy(asigId, {...a, vigente_hasta: hasta}, 'Fijo terminado');
  toast(`Listo: el fijo corre hasta el ${fmt(hasta)}. Desde el ${fmt(desde)} ya no aparece en la Agenda.`);
  if(document.getElementById('agenda-grid-wrap')) await cargarAgendaSolicitudes();
  if(document.getElementById('familiaslist') && typeof cargarFamilias==='function') await cargarFamilias();
  await revisarPrevistosEditadosFueraDelFijo([asigId]);
}
/* Pausar un fijo (vacaciones, 06/10/2026): en ese rango no se cargan previstos y la Agenda
   no lo dibuja, sin terminarlo. Solo con los fijos automáticos activados. */
async function abrirModalPausarFijo(asigId){
  const { data: a, error } = await sb.from('asignaciones').select('*, familias(nombre)').eq('id', asigId).single();
  if(error || !a){ toast('No se pudo abrir el fijo: '+(error ? motivoError(error) : 'no existe'), 'bad'); return; }
  const hoy = todayISO();
  abrirModal(`
    <h2 style="margin:0 0 4px;">Pausar el fijo</h2>
    <div class="helper" style="margin-bottom:14px;">${escaparHtml(a.familias?.nombre||'(familia)')} · ${escaparHtml(a.ninera_nombre)}</div>
    <div class="grid2">
      <div class="field"><label>Desde</label><input type="date" id="pausa-desde" value="${hoy}"></div>
      <div class="field"><label>Hasta (inclusive)</label><input type="date" id="pausa-hasta"></div>
    </div>
    <div class="field"><label>Motivo (opcional)</label><input type="text" id="pausa-motivo" placeholder="Vacaciones"></div>
    <div class="helper">En esos días no se carga nada y el fijo no aparece en la Agenda. Después sigue solo, con la misma niñera y horario. Lo que ya está registrado no se toca.</div>
    <div id="pausa-warn"></div>
    <div class="confirmbtns">
      <button class="btn ghost" onclick="cerrarModal()">Cancelar</button>
      <button class="btn primary" onclick="conGuardado(this, ()=>guardarPausaFijo(${argJs(a.id)}))">Pausar</button>
    </div>`);
}
async function guardarPausaFijo(asigId){
  const warn = document.getElementById('pausa-warn');
  const desde = document.getElementById('pausa-desde')?.value;
  const hasta = document.getElementById('pausa-hasta')?.value;
  const motivo = document.getElementById('pausa-motivo')?.value.trim() || null;
  if(!desde || !hasta){ warn.innerHTML = '<div class="warnbox">Elegí las dos fechas.</div>'; return; }
  if(hasta < desde){ warn.innerHTML = '<div class="warnbox">"Hasta" no puede ser antes que "desde".</div>'; return; }
  if(hasta < todayISO()){ warn.innerHTML = '<div class="warnbox">Esas fechas ya pasaron: lo que no fue se marca día por día con "Este día no fue".</div>'; return; }
  const { error } = await sb.from('asignaciones_pausas').insert({ asignacion_id: asigId, desde, hasta, motivo, creado_por: registradoPorUsuario() });
  if(error){ warn.innerHTML = errBox(error); return; }
  cerrarModal();
  await sincronizarPrevistosFijos();
  const hoyP = todayISO();
  if(desde <= hoyP && hasta >= hoyP) await alinearRegistroDeHoy(asigId, null, 'Fijo en pausa'+(motivo ? ': '+motivo : ''));
  const fmt = iso => new Date(iso+'T12:00:00').toLocaleDateString('es-UY',{day:'numeric',month:'long'});
  toast(`Fijo pausado del ${fmt(desde)} al ${fmt(hasta)}.`);
  if(document.getElementById('agenda-grid-wrap')) await cargarAgendaSolicitudes();
  if(document.getElementById('familiaslist') && typeof cargarFamilias==='function') await cargarFamilias();
  await revisarPrevistosEditadosFueraDelFijo([asigId]);
}
async function quitarPausaFijo(pausaId){
  if(!(await confirmarAccion('¿Quitar la pausa? Esos días vuelven a cargarse como siempre.', 'Quitar la pausa'))) return;
  const { error } = await sb.from('asignaciones_pausas').delete().eq('id', pausaId);
  if(error){ toast('No se pudo quitar la pausa: '+motivoError(error), 'bad'); return; }
  cerrarModal();
  await sincronizarPrevistosFijos();
  toast('Pausa quitada.');
  if(document.getElementById('agenda-grid-wrap')) await cargarAgendaSolicitudes();
  if(document.getElementById('familiaslist') && typeof cargarFamilias==='function') await cargarFamilias();
}
/* Cambios del fijo "desde hoy" (06/10/2026, decisión de Diego). El sitting de hoy ya se
   confirmó solo a las 03:00 y el proceso de la noche no vuelve a tocar el día de hoy: si la
   niñera, el horario o el precio del fijo cambiaban desde hoy, el de hoy quedaba con lo de
   antes (y se le pagaba a la niñera anterior). Acá se corrige el de hoy para que siga al
   fijo: se actualiza, o se cancela ($0, como "no fue") si con el cambio el fijo ya no corre
   hoy (una pausa, otros días). Solo si lo cargó el proceso y nadie lo tocó
   (generado_automatico, sin cobrar ni pagar): si alguien lo editó, se avisa y no se pisa.
   asigId: fijo al que está vinculado hoy el registro. aHoy: el fijo que rige hoy después del
   cambio (el mismo, ya cambiado, o el nuevo), o null si hoy ya no corre. */
function horaCorta(h){ return h ? String(h).slice(0,5) : null; }
async function filaDeHoySegunFijo(aHoy, r){
  const tipo = tipoAsignacion(aHoy);
  const hi = horaCorta(aHoy.hora_inicio), hf = horaCorta(aHoy.hora_fin);
  const cruza = !!(hi && hf && hf <= hi);
  const fila = { asignacion_id: aHoy.id, ninera_id: aHoy.ninera_id || null, ninera_nombre: aHoy.ninera_nombre,
    tipo, hora_inicio: hi, hora_fin: hf, termina_dia_siguiente: cruza };
  if(tipo==='traslado'){
    // Un traslado no se cobra por hora: el precio del fijo; si no tiene, el que ya traía.
    fila.cobro_familia = aHoy.cobro_traslado ?? r.cobro_familia;
    fila.pago_ninera = aHoy.pago_traslado ?? r.pago_ninera;
  } else {
    // Igual que generar_previstos_fijos: horas del fijo por la tarifa de la familia (el
    // cobro, con las horas redondeadas si aceptó los términos) y el pago por hora de un día de fijo
    // (01/11/2026): el del fijo, si no el de su niñera con esta familia, si no la tarifa.
    const [{ data: fam, error }, precios] = await Promise.all([
      leerFamiliasConTerminos('cobro_hora,pago_hora', q=>q.eq('id', aHoy.familia_id).maybeSingle()),
      aHoy.ninera_id ? leerPreciosNinera(aHoy.familia_id, aHoy.ninera_id) : [],
    ]);
    if(error) throw error;
    if(preciosNoLeidos(precios)) throw errorClaro(AVISO_PRECIOS_NO_LEIDOS); // no se pisa el pago del de hoy con la tarifa
    const horas = horasSitting(hi, hf, cruza, fam, todayISO()) || { real: 0, cobro: 0 };
    const pagoHora = precioHoraNinera(fam && { ...fam, id: aHoy.familia_id }, aHoy.ninera_id || null, precios, aHoy.pago_hora);
    fila.cobro_familia = redondearCobro(horas.cobro * (Number(fam?.cobro_hora) || 0));
    fila.pago_ninera = redondearPago(horas.real * (Number(pagoHora) || 0));
  }
  return fila;
}
function filaDeHoyCambia(r, fila){
  return Object.keys(fila).some(k=>{
    if(k==='hora_inicio' || k==='hora_fin') return horaCorta(r[k]) !== fila[k];
    if(k==='cobro_familia' || k==='pago_ninera') return Number(r[k]||0) !== Number(fila[k]||0);
    if(k==='termina_dia_siguiente') return !!r[k] !== !!fila[k];
    return (r[k] ?? null) !== (fila[k] ?? null);
  });
}
async function alinearRegistroDeHoy(asigId, aHoy, motivoCancelado, {noCancelar=false, queSeGuardo='el cambio del fijo'}={}){
  await esperarConfigFijos();
  if(!fijosAutomaticosActivos || !asigId) return;
  const hoy = todayISO();
  try{
    const { data: filas, error } = await sb.from('sittings_traslados').select('*').eq('asignacion_id', asigId).eq('fecha', hoy);
    if(error) throw error;
    for(const r of (filas||[])){
      const corre = !!aHoy && Array.isArray(aHoy.dias) && aHoy.dias.includes(diaSemanaDeISO(hoy)) && asignacionVigenteEn(aHoy, hoy);
      const tocado = !r.generado_automatico || r.cobrado || r.pagado;
      let cambios;
      if(!corre){
        if(r.cancelado || noCancelar) continue; // ya estaba como que no va, o el cambio es solo de precio
        cambios = { cancelado: true, cobro_familia: 0, pago_ninera: 0, cobrado: true, pagado: true,
          generado_automatico: false, notas: motivoCancelado || 'El fijo no corre hoy' };
      } else {
        if(r.cancelado) continue; // "no fue": lo decidió alguien, no se revive
        const fila = await filaDeHoySegunFijo(aHoy, r);
        if(!filaDeHoyCambia(r, fila)) continue;
        cambios = fila;
      }
      if(tocado){
        toast(`El sitting de hoy (${r.familia_nombre}, ${r.ninera_nombre}) lo había cambiado alguien a mano o ya está cobrado o pagado: no se tocó. Si también cambia hoy, corregilo en Sittings & traslados.`, 'bad');
        continue;
      }
      // Solo si sigue sin tocar (por si alguien lo editó en este mismo momento).
      const { data: hechas, error: e2 } = await sb.from('sittings_traslados').update(cambios)
        .eq('id', r.id).eq('generado_automatico', true).eq('cobrado', false).eq('pagado', false).select('id');
      if(e2) throw e2;
      if(!(hechas||[]).length) toast(`El sitting de hoy (${r.familia_nombre}) lo acaba de cambiar alguien: no se tocó. Revisalo en Sittings & traslados.`, 'bad');
    }
  }catch(err){
    toast('Se guardó '+queSeGuardo+', pero no se pudo corregir el sitting de hoy ('+motivoError(err)+'). Revisalo en Sittings & traslados.', 'bad');
  }
}
/* Días previstos que alguien cambió a mano (un horario distinto, un reemplazo, un "no va")
   y que, después de cambiar el fijo, ya no le corresponden: el fijo terminó, cambió de
   niñera u horario desde una fecha, o quedó en pausa. El proceso no los toca (son
   decisiones de alguien): se muestran para decidir si se borran o se dejan. */
async function revisarPrevistosEditadosFueraDelFijo(asigIds){
  if(!fijosAutomaticosActivos || !asigIds || !asigIds.length) return;
  const hoy = todayISO();
  const [{data:filas, error: e1}, {data:asigs, error: e2}, pausas] = await Promise.all([
    sb.from('sittings_traslados').select('*').in('asignacion_id', asigIds).eq('estado', 'previsto').eq('generado_automatico', false).gt('fecha', hoy).order('fecha'),
    sb.from('asignaciones').select('*').in('id', asigIds),
    cargarPausasFijos(),
  ]);
  // Sin los fijos, todos los días parecían sobrar y se ofrecía borrarlos (28/12/2026).
  if(e1 || e2){ toast('El fijo se guardó, pero no se pudo revisar si quedaron días cambiados a mano. Miralos en la Agenda.', 'bad'); return; }
  const fuera = (filas||[]).filter(r=>{
    const a = (asigs||[]).find(x=>x.id===r.asignacion_id);
    return !a || !asignacionVigenteEn(a, r.fecha) || !(a.dias||[]).includes(diaSemanaDeISO(r.fecha)) || fijoPausadoEn(pausas, a.id, r.fecha);
  });
  if(!fuera.length) return;
  const fmt = iso => new Date(iso+'T12:00:00').toLocaleDateString('es-UY',{weekday:'short',day:'2-digit',month:'2-digit'});
  abrirModal(`
    <h2 style="margin:0 0 6px;">Días cambiados a mano</h2>
    <div class="helper" style="margin-bottom:12px;">Estos días los había cambiado alguien a mano y, con el cambio del fijo, ya no le corresponden. No se tocaron: ¿los borramos?</div>
    ${fuera.map(r=>`<div class="agenda-ninerarow"><div><b>${fmt(r.fecha)}</b> · ${escaparHtml(r.ninera_nombre)} · ${escaparHtml((r.hora_inicio||'').slice(0,5))}${r.hora_fin?'–'+escaparHtml(r.hora_fin.slice(0,5)):''}${r.cancelado?' · no va':''}</div></div>`).join('')}
    <div class="confirmbtns">
      <button class="btn ghost" onclick="cerrarModal()">Dejarlos</button>
      <button class="btn danger" onclick="conGuardado(this, ()=>borrarPrevistosEditados(${argJs(fuera.map(r=>r.id))}))">Borrar estos días</button>
    </div>`);
}
async function borrarPrevistosEditados(ids){
  const { error } = await sb.from('sittings_traslados').delete().in('id', ids).eq('estado', 'previsto');
  if(error){ toast('No se pudieron borrar: '+motivoError(error), 'bad'); return; }
  cerrarModal();
  toast(ids.length===1 ? 'Día borrado.' : `${ids.length} días borrados.`);
  if(document.getElementById('agenda-grid-wrap')) await cargarAgendaSolicitudes();
}
// "Mensaje para la madre" (05/11/2026, Paulina): la confirmación de un pedido ya asignado, otra vez, con "Copiar" y
// "Abrir WhatsApp". No manda nada.
function botonMensajeMadre(solicitudId, nineraNombre){
  return `<button class="btn" style="width:100%;margin-bottom:8px;" onclick="abrirConfirmacionMadre(${argJs(solicitudId)}, ${argJs(nineraNombre)}, { reabrir: true })">Mensaje para la madre</button>`;
}
function abrirModalRegistroDesdeAgenda(s){
  // Un registro que salió de un pedido y no pasó (etapa 8): se puede cambiar la niñera o cancelar el pedido.
  const dePedido = !!s._solicitudId && !s.cancelado && !s._esPrevisto && s.fecha >= todayISO();
  const horario = s.termina_dia_siguiente
    ? `${(s.hora_inicio||'--:--').slice(0,5)} → +1 día${s.hora_fin?' '+s.hora_fin.slice(0,5):''}`
    : (s.hora_inicio ? (s.hora_fin ? `${s.hora_inicio.slice(0,5)}–${s.hora_fin.slice(0,5)}` : s.hora_inicio.slice(0,5)) : 'Sin horario');
  const cuerpo = `
    <h2>${escaparHtml(s.familia_nombre)}</h2>
    <div class="helper">${s.tipo==='traslado'?'Traslado':'Sitting'} · ${horario} · ${s._esPrevisto ? 'previsto (se confirma solo ese día)' : 'ya registrado en Sittings &amp; traslados'}</div>
    <div style="margin:14px 0;">
      <div class="agenda-ninerarow"><div><b>${escaparHtml(s.ninieras[0].ninera_nombre)}</b></div></div>
      ${s.cancelado
        ? `<div class="helper"><span class="badge warn" style="font-size:10.5px;padding:3px 8px;">Cancelado</span> Sin cargo: no se cobra ni se paga.</div>`
        : (s.cobro_familia ? `<div class="helper">Cobro a la familia: $${Number(s.cobro_familia).toLocaleString('es-UY')}</div>` : '')}
    </div>
    <div id="reg-cambio-horario"></div>
    ${s._solicitudId && !s.cancelado && !s._esPrevisto ? botonMensajeMadre(s._solicitudId, s.ninieras[0].ninera_nombre) : ''}
    ${s.cancelado ? `<button class="btn primary" style="width:100%;margin-bottom:8px;" onclick="conGuardado(this, ()=>reactivarRegistroDesdeAgenda(${argJs(s._regId)}))">Reactivar este registro</button>` : ''}
    ${s._esPrevisto ? '' : `<button class="btn ${s.cancelado ? '' : 'primary'}" style="width:100%;margin-bottom:8px;" onclick="editarRegistroDesdeAgenda(${argJs(s._regId)})">Editar este registro</button>`}
    ${dePedido && !s._pagado ? `<button class="btn" style="width:100%;margin-bottom:8px;" onclick="conGuardado(this, ()=>abrirCambiarNinera(${argJs(s._regId)}))">Cambiar de niñera</button>` : ''}
    ${dePedido ? `<button class="btn danger" style="width:100%;margin-bottom:8px;" onclick="conGuardado(this, ()=>cancelarSolicitud(${argJs(s._solicitudId)}, 'confirmada', ${argJs(s.ninieras[0].ninera_nombre)}))">Cancelar el pedido</button>` : ''}
    <button class="btn danger" style="width:100%;" onclick="conGuardado(this, ()=>eliminarRegistroDesdeAgenda(${argJs(s._regId)}))">Eliminar este registro</button>
  `;
  abrirModal(cuerpo);
  // Lo que respondió la niñera al último cambio de horario de este sitting (etapa 8), sin frenar el modal.
  if(s.tipo!=='traslado' && !s.cancelado) pintarRespuestaCambioHorario(s._regId, s._nineraId, s.ninieras[0].ninera_nombre);
}
/* Reactivar un registro cancelado (25/10/2026): vuelve a quedar como estaba antes de
   cancelarlo. Lo que cambió al cancelar (montos, cobrado / pagado, notas, si era automático)
   sale del historial de cambios: la fila del trigger en la que `cancelado` pasó a true, y de
   ella solo los valores de "antes". Sin esa fila (nació cancelado con "No fue nadie ese día",
   cancelación anterior al trigger o base sin la tabla) queda en $0 y se abre el registro para
   cargar los montos: no se inventa un precio. */
async function estadoAntesDeCancelar(regId){
  const { data, error } = await sb.from('sittings_historial').select('cambios')
    .eq('sitting_id', regId).eq('accion', 'cambio').order('cuando', {ascending:false}).limit(50);
  if(error || !data) return null;
  const fila = data.find(h=>h.cambios?.cancelado?.despues===true);
  if(!fila) return null;
  const antes = {};
  for(const [campo, c] of Object.entries(fila.cambios)) antes[campo] = c.antes;
  return antes;
}
async function reactivarRegistroDesdeAgenda(regId){
  const s = agendaSolicitudes.find(x=>x._regId===regId);
  const antes = await estadoAntesDeCancelar(regId);
  const plata = n => '$'+(Number(n)||0).toLocaleString('es-UY');
  const msg = antes
    ? `¿Reactivar este registro? Vuelve a quedar como estaba antes de cancelarlo: cobro ${plata(antes.cobro_familia)} y pago ${plata(antes.pago_ninera)}.`
    : '¿Reactivar este registro? No hay registro de cómo estaba antes de cancelarlo: queda con cobro $0 y pago $0, y se abre para que cargues los montos.';
  if(!(await confirmarAccion(msg, 'Reactivar'))) return;
  const cambios = antes ? { ...antes, cancelado: false } : { cancelado: false, cobrado: false, pagado: false };
  // Si otra admin lo reactivó o lo corrigió mientras tanto, no se pisa nada (regla del 21/10/2026).
  const { data, error } = await sb.from('sittings_traslados').update(cambios).eq('id', regId).eq('cancelado', true).select('id');
  if(error){ toast('No se pudo reactivar: '+motivoError(error), 'bad'); return; }
  if(!data || !data.length){
    toast('Ese registro ya no estaba cancelado: lo cambió alguien más hace un momento. No se cambió nada.', 'bad');
    cerrarModal();
    await cargarAgendaSolicitudes();
    return;
  }
  cerrarModal();
  toast(antes ? 'Registro reactivado.' : 'Registro reactivado en $0: cargá los montos.');
  await cargarAgendaSolicitudes();
  actualizarAgendaBadge();
  if(!antes && !s?._esPrevisto) await editarRegistroDesdeAgenda(regId);
}
async function eliminarRegistroDesdeAgenda(regId){
  // Con gastos extra: mismo cuidado que en Sittings (gastosDelRegistroABorrar, sittings.js).
  const gastos = await gastosDelRegistroABorrar(regId);
  if(!gastos) return;
  const ok = await confirmarAccion('¿Eliminar este registro? No se puede deshacer.'+textoGastosAlBorrar(gastos));
  if(!ok) return;
  const { error } = await sb.from('sittings_traslados').delete().eq('id', regId);
  if(error){ toast('No se pudo eliminar: '+motivoError(error), 'bad'); return; }
  cerrarModal();
  const faltas = await limpiarGastosDeRegistroBorrado(gastos);
  if(faltas.length) toast('Registro eliminado, pero no se pudo borrar '+faltas.join(' ni ')+'.', 'bad');
  else toast('Registro eliminado.');
  await cargarAgendaSolicitudes();
  actualizarAgendaBadge();
}
async function editarRegistroDesdeAgenda(regId){
  cerrarModal();
  await setModulo('sittings'); // espera a que sitItems ya esté cargado antes de buscar el registro
  await abrirModalSitForm(regId);
}
/* "Cambiar de niñera" de un pedido ya asignado (etapa 8, 02/11/2026; decisiones 6.5): el mismo registro pasa a la
   nueva, así no se pierde nada de lo cargado (cobro, variantes, notas). Tres escrituras, en este orden:
   1. la fila de la que deja de ir pasa a 'rechazada' (con la condición de que siga 'confirmada');
   2. la de la nueva queda 'confirmada' (la suya de la app si se lo mandaron; si no, una nueva del panel): el trigger
      le manda "¡Quedaste seleccionada!";
   3. el registro pasa a la nueva, con la condición de que siga con la anterior, sin pagar ni cancelar: el trigger de
      sittings_traslados le manda a la anterior "Ya no vas al sitting" (a la nueva no le repite "Tienes un sitting":
      ya tiene su fila confirmada).
   Si falla un paso, lo anterior vuelve atrás y el aviso dice qué pasó. */
let cambioNinera = null; // { r: el registro, token: el modal abierto }
async function abrirCambiarNinera(regId){
  cambioNinera = null;
  abrirModal('<div class="empty"><span class="spinner dark"></span> Cargando el registro…</div>');
  const token = modalToken;
  const { data: r, error } = await sb.from('sittings_traslados')
    .select('id,solicitud_id,tipo,fecha,hora_inicio,hora_fin,termina_dia_siguiente,familia_id,familia_nombre,ninera_id,ninera_nombre,pago_ninera,pagado,cancelado')
    .eq('id', regId).maybeSingle();
  if(token !== modalToken) return;
  if(error || !r){ abrirModal(`<h2>Cambiar de niñera</h2>${error ? errBox(error) : '<div class="warnbox">No se encontró el registro.</div>'}`); return; }
  if(r.cancelado || r.pagado || !r.solicitud_id){
    abrirModal('<h2>Cambiar de niñera</h2><div class="warnbox">Este registro ya está cancelado o pagado: no se puede cambiar la niñera.</div>');
    return;
  }
  const fechaTxt = new Date(r.fecha+'T00:00:00').toLocaleDateString('es-UY',{weekday:'long',day:'numeric',month:'long'});
  const horario = r.hora_inicio ? `de ${horaTxt(r.hora_inicio)}${r.hora_fin ? ` a ${horaTxt(r.hora_fin)}` : ''}` : 'sin horario';
  abrirModal(`<h2>Cambiar de niñera</h2>
    <div class="helper">${escaparHtml(`${r.familia_nombre || 'Familia'}, ${fechaTxt}, ${horario}. Ahora va ${r.ninera_nombre}.`)}</div>
    <div class="field" style="position:relative;margin-top:12px;"><label for="cambio-ninera">Niñera nueva</label>
      <input type="text" id="cambio-ninera" autocomplete="off" placeholder="Escribí el nombre de la niñera">
      <div id="cambio-ninera-dropdown" class="autocomplete-dropdown" style="display:none;"></div>
    </div>
    <div class="field"><label for="cambio-ninera-pago">${r.tipo==='traslado' ? 'Pago a la niñera por el viaje' : 'Pago a la niñera'}</label>
      <div class="moneyfield"><input type="number" id="cambio-ninera-pago" value="${escaparHtml(String(Number(r.pago_ninera)||0))}" oninput="marcarCampoEditadoManual('cambio-ninera-pago')"></div>
      <div class="helper" id="cambio-ninera-pago-ayuda"></div>
    </div>
    <div id="cambio-ninera-precios-aviso"></div>
    <div id="cambio-ninera-carsitting-aviso"></div>
    <div class="helper">${escaparHtml(`A ${r.ninera_nombre} le llega que ya no va y a la nueva, que quedó seleccionada (si tienen la app). Después sale el mensaje para la madre.`)}</div>
    <div id="cambio-ninera-warn"></div>
    <button class="btn primary" style="width:100%;margin-top:8px;" onclick="conGuardado(this, ()=>guardarCambioDeNinera())">Cambiar de niñera</button>`);
  cambioNinera = { r, token: modalToken }; // el modal de este cambio: lo que llega tarde de otro no pinta
  attachAutocomplete('cambio-ninera', 'cambio-ninera-dropdown',
    ()=>agendaNinierasBase.filter(n=>nineraHaceTipo(n, r.tipo) && n.id!==r.ninera_id), ()=>{
      // Guardar espera esta lectura (27/12/2026): si no, la nueva quedaba con el pago de la anterior.
      const st = cambioNinera, lectura = precargarPagoCambioNinera();
      st.lectura = lectura;
      lectura.then(()=>{ if(st.lectura===lectura) st.lectura = null; });
      // Un traslado a una niñera sin el carsitting aprobado (etapa 10): aviso sin frenar.
      const n = nineraCambioElegida();
      if(r.tipo==='traslado') pintarAvisoCarsitting('cambio-ninera-carsitting-aviso', n ? n.id : null, n ? n.nombre : '');
    }, {sinCoincidencias:'Ninguna niñera coincide.'});
}
function nineraCambioElegida(){
  const st = cambioNinera;
  const txt = document.getElementById('cambio-ninera')?.value.trim() || '';
  return st && txt ? agendaNinierasBase.find(n=>normaliza(n.nombre)===normaliza(txt) && nineraHaceTipo(n, st.r.tipo)) || null : null;
}
// Un sitting con hora de fin: el precio por hora de la nueva con esa familia (precioHoraNinera) por las horas reales.
// Un traslado (o sin hora de fin) queda con el pago del registro. Lo tipeado a mano no se pisa.
async function precargarPagoCambioNinera(){
  const st = cambioNinera, n = nineraCambioElegida();
  if(!st || !n || st.r.tipo==='traslado' || !st.r.hora_fin) return;
  const precios = await leerPreciosNinera(st.r.familia_id, n.id);
  if(st !== cambioNinera || st.token !== modalToken || nineraCambioElegida()?.id !== n.id) return;
  const familia = agendaFamilias.find(f=>f.id===st.r.familia_id) || null;
  const porHora = precioHoraNinera(familia, n.id, precios || []);
  const horas = horasSitting(st.r.hora_inicio, st.r.hora_fin, !!st.r.termina_dia_siguiente, null, st.r.fecha);
  const aviso = document.getElementById('cambio-ninera-precios-aviso');
  if(aviso) aviso.innerHTML = preciosNoLeidos(precios) ? `<div class="warnbox">${escaparHtml(avisoPreciosNoLeidosTarifa(n.nombre))}</div>` : '';
  const input = document.getElementById('cambio-ninera-pago'), ayuda = document.getElementById('cambio-ninera-pago-ayuda');
  if(!input || !porHora || !horas) return;
  if(!input.dataset.tocadoManual){ input.value = redondearPago(porHora * horas.real); marcarCampoSugerido('cambio-ninera-pago'); }
  if(ayuda) ayuda.textContent = `$${Number(porHora).toLocaleString('es-UY')} por hora`;
}
async function guardarCambioDeNinera(){
  const st = cambioNinera;
  if(!st) return;
  const r = st.r;
  const warn = document.getElementById('cambio-ninera-warn');
  const aviso = html => { if(warn) warn.innerHTML = html; };
  aviso('');
  if(st.lectura){
    while(st.lectura) await st.lectura;
    if(!modalSigueAbierto(st.token)) return; // se cerró mientras tanto
    const falla = document.getElementById('cambio-ninera-precios-aviso')?.textContent;
    if(falla){ toast(falla, 'bad'); return; } // recién ahora se ve: que lo revise antes de guardar
  }
  const n = nineraCambioElegida();
  if(!n){ aviso('<div class="warnbox">Elegí una niñera de la lista.</div>'); return; }
  const pago = redondearPago(Number(document.getElementById('cambio-ninera-pago')?.value)||0);
  const choque = await chequearDobleReservaDB(n.nombre, r.fecha, r.hora_inicio, r.hora_fin, { familiaId: r.familia_id || null });
  if(!(await avisarSiDobleReserva(choque && { fecha: r.fecha, ...choque }, n.nombre, 'Cambiar igual'))) return;
  const { data: filas, error: eFilas } = await sb.from('solicitud_ninieras').select('id,ninera_id,ninera_nombre,estado,pago_ninera').eq('solicitud_id', r.solicitud_id);
  if(eFilas){ aviso(errBox(eFilas)); return; }
  const esLaAnterior = f => r.ninera_id ? f.ninera_id===r.ninera_id : normaliza(f.ninera_nombre||'')===normaliza(r.ninera_nombre||'');
  const viejas = (filas||[]).filter(f=>f.estado==='confirmada' && esLaAnterior(f));
  if((filas||[]).some(f=>f.estado==='confirmada' && !esLaAnterior(f))){
    aviso('<div class="warnbox">No se cambió nada: este pedido ya tiene otra niñera confirmada (lo cambió alguien más). Cerrá para ver cómo quedó.</div>');
    return;
  }
  const yaCambiado = '<div class="warnbox">No se cambió nada: mientras elegías, alguien más cambió este pedido. Cerrá para ver cómo quedó.</div>';
  // 1. La que deja de ir.
  if(viejas.length){
    const { data: tocadas, error: e1 } = await sb.from('solicitud_ninieras').update({ estado: 'rechazada' })
      .in('id', viejas.map(f=>f.id)).eq('estado', 'confirmada').select('id');
    if(e1){ aviso(errBox(e1)); return; }
    if((tocadas||[]).length !== viejas.length){ await volverFilasCambio(viejas, null); aviso(yaCambiado); return; }
  }
  // 2. La nueva: su fila de la app (o la que ya tenía), o una nueva del panel con su precio por hora.
  const suya = (filas||[]).find(f=>f.ninera_id===n.id);
  let nueva;
  if(suya){
    const { data: tocadas, error: e2 } = await sb.from('solicitud_ninieras').update({ estado: 'confirmada', pago_ninera: pago })
      .eq('id', suya.id).eq('estado', suya.estado).select('id');
    if(e2 || !(tocadas||[]).length){ await volverFilasCambio(viejas, null); aviso(e2 ? errBox(e2) : yaCambiado); return; }
    nueva = { id: suya.id, antes: { estado: suya.estado, pago_ninera: suya.pago_ninera ?? null } };
  } else {
    const fila = { solicitud_id: r.solicitud_id, ninera_id: n.id, ninera_nombre: n.nombre, estado: 'confirmada', pago_ninera: pago };
    const precioHora = precioHoraDelPago(r, pago);
    if(precioHora!=null) fila.precio_hora = precioHora;
    // Un traslado (etapa 11): lo que se le paga por el viaje, como al asignar.
    if(r.tipo==='traslado' && Number(pago) > 0) fila.precio_viaje = redondearPago(pago);
    let { data: creada, error: e2 } = await sb.from('solicitud_ninieras').insert(fila).select('id');
    if(esFaltaColumnaRuta(e2)){ delete fila.precio_viaje; ({ data: creada, error: e2 } = await sb.from('solicitud_ninieras').insert(fila).select('id')); }
    if(e2 || !(creada||[]).length){ await volverFilasCambio(viejas, null); aviso(e2 ? errBox(e2) : yaCambiado); return; }
    nueva = { id: creada[0].id, antes: null };
  }
  // 3. El registro.
  let q = sb.from('sittings_traslados').update({ ninera_id: n.id, ninera_nombre: n.nombre, pago_ninera: pago })
    .eq('id', r.id).eq('pagado', false).eq('cancelado', false);
  q = r.ninera_id ? q.eq('ninera_id', r.ninera_id) : q.eq('ninera_nombre', r.ninera_nombre);
  const { data: reg, error: e3 } = await q.select('id');
  if(e3 || !(reg||[]).length){
    const vuelta = await volverFilasCambio(viejas, nueva);
    aviso((e3 ? errBox(e3) : yaCambiado)
      + `<div class="warnbox">${escaparHtml(`El registro sigue con ${r.ninera_nombre}. Si ${n.nombre} tiene la app, ya le llegó que quedó seleccionada: avisale por WhatsApp que no va.`)}</div>`
      + (vuelta ? '' : '<div class="warnbox">Además, no se pudo dejar el pedido como estaba: avisale a Diego.</div>'));
    return;
  }
  cambioNinera = null;
  toast(`Listo, ahora va ${n.nombre}.`);
  // Desde Sittings ("Editar este registro", 27/12/2026) la que se ve atrás es su lista.
  const recarga = document.getElementById('agenda-grid-wrap') ? cargarAgendaSolicitudes().then(actualizarAgendaBadge)
    : document.getElementById('sit-list-wrap') ? cargarSitLista({ liviana: true }) : null;
  await Promise.all([abrirConfirmacionMadre(r.solicitud_id, n.nombre), recarga]);
}
// Deja las filas del pedido como estaban: las que se pasaron a 'rechazada' vuelven a 'confirmada' y la nueva vuelve
// a su estado (o se borra, si se creó recién). true si todo volvió.
async function volverFilasCambio(viejas, nueva){
  const pasos = [];
  if(nueva) pasos.push(nueva.antes
    ? sb.from('solicitud_ninieras').update(nueva.antes).eq('id', nueva.id)
    : sb.from('solicitud_ninieras').delete().eq('id', nueva.id));
  if(viejas.length) pasos.push(sb.from('solicitud_ninieras').update({ estado: 'confirmada' }).in('id', viejas.map(f=>f.id)).eq('estado', 'rechazada'));
  const res = await Promise.all(pasos);
  return res.every(x=>!x.error);
}
/* Lo que respondió la niñera al último cambio de horario de este sitting (cambios_horario, etapa 8): "No puede con
   el nuevo horario" es el aviso que llega a las admins; acá queda a la vista. Sin la tabla o si falla, sin la línea. */
async function pintarRespuestaCambioHorario(regId, nineraId, nineraNombre){
  if(!nineraId) return;
  const token = modalToken;
  const { data, error } = await sb.from('cambios_horario').select('respuesta,hora_inicio,hora_fin,termina_dia_siguiente')
    .eq('sitting_id', regId).eq('ninera_id', nineraId).order('creado_en', {ascending:false}).limit(1);
  const cont = document.getElementById('reg-cambio-horario');
  if(token !== modalToken || error || !data || !data.length || !cont) return;
  const c = data[0];
  const horario = c.hora_inicio ? `de ${horaTxt(c.hora_inicio)}${c.hora_fin ? ` a ${horaTxt(c.hora_fin)}${c.termina_dia_siguiente ? ' del día siguiente' : ''}` : ''}` : 'sin horario';
  if(c.respuesta === false) cont.innerHTML = `<div class="warnbox">${escaparHtml(`${nineraNombre} no puede con el nuevo horario (${horario}). Cambiá de niñera o volvé al horario de antes.`)}</div>`;
  else if(c.respuesta === true) cont.innerHTML = `<div class="helper">${escaparHtml(`${nineraNombre} confirmó el nuevo horario (${horario}).`)}</div>`;
  else cont.innerHTML = `<div class="helper">${escaparHtml(`${nineraNombre} todavía no respondió el cambio de horario (${horario}).`)}</div>`;
}
async function confirmarNinera(solNineraId){
  let sPrevio = null, nPrevio = null;
  for(const sx of agendaSolicitudes){ const nx = sx.ninieras.find(x=>x.id===solNineraId); if(nx){ sPrevio=sx; nPrevio=nx; break; } }
  if(sPrevio && nPrevio){
    const choque = chequearDobleReservaAgenda(nPrevio.ninera_nombre, sPrevio.fecha, sPrevio.hora_inicio, sPrevio.hora_fin, sPrevio.id);
    if(!(await avisarSiDobleReserva(choque, nPrevio.ninera_nombre, 'Confirmar igual'))) return;
  }
  if(!(await sbGuardar(sb.from('solicitud_ninieras').update({estado:'confirmada'}).eq('id', solNineraId), 'la confirmación'))) return;
  let solId = null;
  for(const s of agendaSolicitudes){ if(s.ninieras.some(n=>n.id===solNineraId)){ solId = s.id; break; } }
  await cargarAgendaSolicitudes();
  if(solId){
    const s2 = agendaSolicitudes.find(x=>x.id===solId);
    if(s2 && s2.ninieras.length && s2.ninieras.every(n=>n.estado==='confirmada')){
      await sbGuardar(sb.from('solicitudes').update({estado:'confirmada'}).eq('id', solId), 'la solicitud');
      await cargarAgendaSolicitudes();
    }
    abrirModalSolicitud(solId);
  }
  actualizarAgendaBadge();
}
/* Cancelar un pedido, desde el modal de la Agenda y desde "Pedidos en curso" de Hoy (etapa 6). estadoAntes: el estado
   que tenía en la pantalla. Se escribe con esa condición (regla de dos admins a la vez, 01/11/2026): si mientras se
   confirmaba otra admin lo asignó (o lo canceló), no se pisa: antes quedaba cancelado con la niñera elegida, su
   aviso y el registro en Sittings. Los avisos a las niñeras que dijeron "Puedo" los manda la base (trigger). */
async function cancelarSolicitud(id, estadoAntes, nineraNombre = null){
  let textoCancelar = '¿Cancelar el pedido? A las niñeras que dijeron que pueden por la app les llega un aviso de que se canceló.';
  // Ya asignado (etapa 8, 02/11/2026): la base cancela también el registro de la elegida en $0 (si no está cobrado ni
  // pagado) y le avisa (solicitudes_al_cancelar y el trigger de sittings_traslados). Antes había que avisarle por
  // WhatsApp y cancelarlo a mano. nineraNombre: desde el modal del registro, donde la solicitud no está en la lista.
  if(estadoAntes === 'confirmada'){
    const sol = agendaSolicitudes.find(x=>x.id===id);
    const elegida = sol && (sol.ninieras||[]).find(n=>n.estado==='confirmada' && n.ninera_nombre);
    const nombre = nineraNombre || elegida?.ninera_nombre || 'la niñera';
    textoCancelar = `¿Cancelar el pedido? El registro de ${nombre} en Sittings & traslados queda cancelado en $0 (si no está cobrado ni pagado) y, si tiene la app, le llega un aviso.`;
  }
  const ok = await confirmarAccion(textoCancelar, 'Cancelar el pedido');
  if(!ok) return;
  let filas = null;
  const consulta = sb.from('solicitudes').update({estado:'cancelada'}).eq('id', id).eq('estado', estadoAntes).select('id')
    .then(r=>{ filas = r.data; return r; });
  if(!(await sbGuardar(consulta, 'la cancelación'))) return;
  const cambio = !!(filas && filas.length);
  cerrarModal();
  // Se pone al día lo que esté a la vista (también si no se canceló: así se ve cómo quedó).
  if(document.getElementById('agenda-grid-wrap')) cargarAgendaSolicitudes();
  if(document.getElementById('dash-pedidos')) cargarPedidosEnCurso();
  actualizarAgendaBadge();
  if(!cambio) toast('No se canceló: mientras tanto alguien más asignó o canceló este pedido. Fijate cómo quedó.', 'bad');
}

/* ---- Actualización en vivo (Supabase Realtime) ----
   Cada módulo se suscribe a cambios en sus tablas relevantes. Cuando alguien
   (en otra sesión/celular) inserta, edita o borra algo en esas tablas, se
   vuelve a cargar la vista actual sola, sin que haga falta recargar la página. */
const RT_TABLAS_POR_MODULO = {
  hoy: ['sittings_traslados','gastos_generales','solicitudes','asignaciones','candidatas','ninieras','familias','solicitud_ninieras'],
  agenda: ['solicitudes','solicitud_ninieras','asignaciones','sittings_traslados','familias','ninieras'],
  rrhh: ['candidatas','entrevistas','carsitting_datos','ninieras'],
  ninieras: ['ninieras','candidatas','resenas_ninieras','sittings_traslados','juguetes'],
  familias: ['familias','asignaciones','sittings_traslados','resenas_ninieras','ninieras'],
  sittings: ['sittings_traslados','familias','ninieras','resenas_ninieras','tarifas_traslado_config'],
  finanzas: ['sittings_traslados','gastos_generales','gastos_extra','ajustes_saldo','gastos_fijos','familias','ninieras','asignaciones','app_config','intermediaciones_enrique','intermediaciones_eventos','intermediaciones_eventos_ninieras'],
  marketing: ['fechas_marketing'],
  legal: ['contratos','ninieras','familias'],
  juguetes: ['juguetes','juguetes_movimientos','ninieras'],
  intermediaciones: ['intermediaciones_enrique','intermediaciones_eventos','intermediaciones_eventos_ninieras','intermediaciones_enrique_pool','ninieras'],
};
let rtChannel = null;
let rtRefrescarTimer = null;
// Recarga liviana por módulo: solo trae los datos de nuevo y repinta la lista, sin destruir
// y reconstruir el módulo entero (buscador, filtros, etc.) como hace renderModulo(). Antes,
// CUALQUIER cambio en 'ninieras' o 'familias' — incluido tu propio guardado, que ya se
// mostraba bien al toque — disparaba 600ms después una reconstrucción completa del módulo
// vía Realtime, y esa reconstrucción de más era la causa real de que el scroll se siguiera
// yendo arriba pese a los dos intentos anteriores (que sí guardaban/restauraban el scroll,
// pero sobre un DOM que se estaba tirando abajo y volviendo a armar de cero). De paso, esto
// evita perder lo que estabas escribiendo en el buscador cuando llega un cambio de otro lado.
const RT_RECARGA_LIVIANA = {
  ninieras: 'cargarNinieras',
  familias: 'cargarFamilias',
  // 05/10/2026 (testing exploratorio): reconstruir Finanzas borraba el resultado de la
  // conciliación con el extracto, y reconstruir RR.HH. borraba una entrevista a medio llenar
  // cada vez que entraba una candidata nueva por el formulario público.
  finanzas: 'refrescarFinanzasCompleto',
  sittings: 'refrescarSittings', // 27/12/2026: el propio guardado borraba los filtros del historial
  rrhh: 'refrescarRrhhSinPisarEntrevista',
};
// Eco del propio guardado (27/10/2026, parpadeo en Niñeras): guardar ya recarga la lista
// (cargarNinieras), y el UPDATE propio volvía por Realtime 600 ms después y disparaba OTRA recarga
// completa (y una tercera cuando también se tocaba la ficha de candidata). Cada una repintaba
// Utilización y Temporadas con su fundido y, como cada carga tarda distinto, se veían prender y
// apagar varias veces. La recarga liviana del módulo avisa cuándo empieza y termina
// (marcarRecargaLiviana, desde cargarNinieras); un evento que llega con esa recarga en curso o
// dentro de esta ventana es el eco del guardado y se ignora. Un cambio de otra admin que llega
// después sigue recargando. Las recargas que lanza el propio Realtime no cuentan: si no, un
// segundo cambio ajeno que llegara mientras se aplica el primero se perdería.
const RT_VENTANA_ECO_MS = 1500;
let rtRecargaPropia = {}; // módulo -> { enCurso: true } o { terminoEn: performance.now() }
let rtRecargaDesdeRealtime = null; // módulo cuya recarga liviana lanzó Realtime (no es un guardado)
function marcarRecargaLiviana(modulo, enCurso){
  if(rtRecargaDesdeRealtime === modulo) return;
  // performance.now(): es un intervalo, no una fecha (y los tests fijan el reloj de Date).
  rtRecargaPropia[modulo] = enCurso ? { enCurso: true } : { terminoEn: performance.now() };
}
function esEcoDeRecargaPropia(modulo){
  const r = rtRecargaPropia[modulo];
  return !!r && (r.enCurso || performance.now() - r.terminoEn < RT_VENTANA_ECO_MS);
}
function suscribirRealtimeModuloActivo(){
  if(rtChannel){ sb.removeChannel(rtChannel); rtChannel = null; }
  const clave = moduloActivo && !moduloActivo.startsWith('pend-') ? moduloActivo : 'hoy';
  const tablas = RT_TABLAS_POR_MODULO[clave] || [];
  if(!tablas.length) return;
  rtChannel = sb.channel('rt-'+clave+'-'+Date.now());
  tablas.forEach(t=>{
    rtChannel.on('postgres_changes', {event:'*', schema:'public', table:t}, ()=>{
      clearTimeout(rtRefrescarTimer);
      const refrescar = async ()=>{
        const claveAhora = moduloActivo && !moduloActivo.startsWith('pend-') ? moduloActivo : 'hoy';
        if(claveAhora !== clave) return; // ya se cambió de módulo: ese módulo cargó datos frescos
        // Con un formulario abierto no se interrumpe, pero el cambio no se pierde: se aplica
        // apenas se cierra (antes se descartaba y la pantalla quedaba vieja hasta recargar).
        if(document.querySelector('.confirmoverlay.show')){ rtRefrescarTimer = setTimeout(refrescar, 800); return; }
        const recargaLiviana = RT_RECARGA_LIVIANA[clave] && window[RT_RECARGA_LIVIANA[clave]];
        if(recargaLiviana && esEcoDeRecargaPropia(clave)) return;
        const scrollRT = guardarScrollMainarea();
        if(recargaLiviana){
          rtRecargaDesdeRealtime = clave;
          try { await recargaLiviana(); } finally { rtRecargaDesdeRealtime = null; }
        }
        else { renderModulo(); }
        restaurarScrollMainarea(scrollRT);
      };
      rtRefrescarTimer = setTimeout(refrescar, 600);
    });
  });
  rtChannel.subscribe();
}
function renderModulo(){
  guardarBorradoresPendientes(); // lo último que se escribió queda en su borrador antes de redibujar
  renderSidebar();
  document.getElementById('modfooter').innerHTML = '';
  suscribirRealtimeModuloActivo();
  esperarConfigFijos(); // arranca la lectura de la marca de fijos automáticos sin frenar el pintado
  const cont = document.getElementById('modcontent');
  // Devuelve la promesa del render específico (cuando la tiene) para que quien llame a
  // renderModulo()/setModulo() pueda hacer `await` y saber que los datos ya cargaron de
  // verdad, en vez de adivinar un setTimeout con un tiempo fijo (ver editarRegistroDesdeAgenda,
  // cargarSittingDesdePendiente, agendarDesdeIntake, irANotificacion).
  if(!moduloActivo){ return renderDashboard(cont); }
  if(moduloActivo.startsWith('pend-')){ return renderPendHoy(cont); }
  const m = MODULOS.find(x=>x.key===moduloActivo);
  if(moduloActivo==='agenda'){ return renderAgenda(cont); }
  if(moduloActivo==='rrhh'){ cont.innerHTML = moduloHeader(m.label) + rrhhShell(); return afterRrhhRender(); }
  if(moduloActivo==='ninieras'){ cont.innerHTML = moduloHeader(m.label) + '<div id="ninieras-body"></div>'; return renderNinieras(document.getElementById('ninieras-body')); }
  if(moduloActivo==='familias'){ cont.innerHTML = moduloHeader(m.label) + '<div id="fam-body"></div>'; return renderFamilias(document.getElementById('fam-body')); }
  if(moduloActivo==='finanzas'){ return renderFinanzas(cont); }
  if(moduloActivo==='sittings'){ cont.innerHTML = moduloHeader(m.label) + '<div id="sit-body"></div>'; return renderSittings(document.getElementById('sit-body')); }
  if(moduloActivo==='marketing'){ return renderMarketing(cont); }
  if(moduloActivo==='legal'){ return renderLegal(cont); }
  if(moduloActivo==='juguetes'){ cont.innerHTML = moduloHeader(m.label) + '<div id="jug-body"></div>'; return renderJuguetes(document.getElementById('jug-body')); }
  if(moduloActivo==='intermediaciones'){ return renderIntermediaciones(cont); }
  if(moduloActivo==='notificaciones'){ cont.innerHTML = moduloHeader(m.label) + '<div id="notifcfg-body"></div>'; return renderNotifConfig(document.getElementById('notifcfg-body')); }
}

