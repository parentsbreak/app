/* ---- Niñeras ---- */
let ninierasItems = [];
let sitHistResenas = {};
// CV desactualizado: el de la app, si cambió algo de lo que se dibujó; el de Canva, si cumplió años
// después de generarlo (motivoCvViejo, más abajo). Compartido entre la ficha, el badge de la lista y
// la campanita.
function cvEstaDesactualizado(n){ return !!motivoCvViejo(n); }
// Cumple hoy (mismo día y mes que la fecha de nacimiento, año aparte).
function esCumpleHoy(n){
  const fn = n.candidatas?.fecha_nacimiento;
  if(!fn) return false;
  return String(fn).slice(5,10) === todayISO().slice(5,10);
}
let ninFiltroZonas = new Set(); // claveZona() de las zonas marcadas en el filtro
function toggleFiltroZonaNin(k, marcada){
  if(k===null) ninFiltroZonas.clear();
  else if(marcada) ninFiltroZonas.add(k); else ninFiltroZonas.delete(k);
  const w = document.getElementById('filt-zonas-wrap');
  if(w) w.innerHTML = htmlFiltroZonas(ninFiltroZonas, 'toggleFiltroZonaNin');
  filtrarNinieras();
}
function renderNinieras(body){
  body.innerHTML = `
    <div id="nin-cumpleaneras-wrap"></div>
    <div id="nin-zonasnuevas-wrap"></div>
    <div id="nin-temporadas-wrap"></div>
    <div id="nin-carsitting-wrap"></div>
    <div id="nin-utilizacion-wrap"></div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-bottom:10px;"><a class="btn" id="nin-ver-guia" href="ninera/?vista=guia" target="_blank" rel="noopener" style="text-decoration:none;">Ver la guía como niñera</a><button class="btn primary" onclick="abrirModalNuevaNinera()">+ Agregar niñera</button></div>
    <div class="card" style="padding:14px 18px;"><div class="grid2">
      <div class="field" style="margin:0;"><label>Buscar (nombre, universidad, idioma...)</label><input type="text" id="filt-nombre" autocomplete="off" placeholder="Escribí para filtrar..." oninput="filtrarNinieras()"></div>
      <div class="field" style="margin:0;"><label>Tipo</label><select id="filt-tipo" onchange="filtrarNinieras()"><option value="">Todas</option><option>Niñera</option><option>Traslados</option><option>Ambas</option></select></div>
    </div>
    <div class="field" style="margin:12px 0 0;"><label>Zonas</label><div id="filt-zonas-wrap">${htmlFiltroZonas(ninFiltroZonas, 'toggleFiltroZonaNin')}</div></div>
    <div class="field" style="margin:12px 0 0;"><label>Cuándo (junto con una zona: quiénes están ahí esos meses)</label><div id="filt-meses-wrap">${htmlFiltroMeses()}</div></div>
    </div>
    <div id="ninierasgrid"></div>
  `;
  return cargarNinieras();
}
// Mini sección arriba de todo, separada de la lista general -- solo aparece si hay alguna
// cumpleañera hoy, para no ocupar espacio de más el resto del año.
function renderCumpleaneras(){
  const wrap = document.getElementById('nin-cumpleaneras-wrap');
  if(!wrap) return;
  const cumpleaneras = ninierasItems.filter(esCumpleHoy);
  if(!cumpleaneras.length){ pintarSiCambio(wrap, ''); return; }
  pintarSiCambio(wrap, `<div class="card" style="padding:12px 18px;border-left:3px solid var(--accent);margin-bottom:10px;">
    <div style="font-weight:600;margin-bottom:2px;">🎂 Cumpleañera${cumpleaneras.length>1?'s':''} hoy</div>
    <div class="helper" style="margin:0;">${escaparHtml(cumpleaneras.map(n=>n.nombre).join(', '))}</div>
  </div>`);
}
/* Una sola carga en vuelo (27/10/2026, parpadeo en Niñeras): el guardado y el eco de Realtime
   llamaban a cargarNinieras a la vez y las dos pintadas se intercalaban (cada una vuelve a crear
   Utilización y Temporadas con su fundido). Una llamada que llega con otra en curso espera esa
   misma y, como puede haber datos nuevos, la carga se repite una vez al terminar. Le avisa a
   Realtime cuándo empieza y termina (marcarRecargaLiviana, agenda.js) para que el eco del propio
   guardado no dispare otra. */
let ninCargaEnVuelo = null, ninCargaDesde = 0, ninCargaRepetir = false;
function cargarNinieras(){
  // Una lectura colgada (fetch no tiene timeout) no puede dejar la pantalla trabada para siempre.
  if(ninCargaEnVuelo && performance.now() - ninCargaDesde < 20000){ ninCargaRepetir = true; return ninCargaEnVuelo; }
  marcarRecargaLiviana('ninieras', true);
  ninCargaDesde = performance.now();
  const carga = cargarNinierasUnaVez().finally(()=>{
    if(ninCargaEnVuelo === carga) ninCargaEnVuelo = null;
    marcarRecargaLiviana('ninieras', false);
    if(ninCargaRepetir){ ninCargaRepetir = false; return cargarNinieras(); }
  });
  ninCargaEnVuelo = carga;
  return carga;
}
async function cargarNinierasUnaVez(){
  asegurarEstilosTemporada();
  // Los grupos de zona ahora se esperan: además del checklist de "Editar", la lista los usa
  // para saber qué zonas son de afuera (temporadas) al filtrar y al poner el badge.
  await Promise.all([
    zonaGruposCache ? null : cargarZonaGrupos(),
    zonasConfirmadasCache ? null : cargarZonasConfirmadas(),
  ]);
  const { data, error } = await sb.from('ninieras').select('*, candidatas(*)').eq('activa', true).order('nombre');
  if(error){ const g = document.getElementById('ninierasgrid'); if(g) g.innerHTML = errBox(error); return; }
  ninierasItems = data;
  const fechasEntrevista = cargarFechasEntrevistaNinieras(); // en paralelo: para el orden de la lista
  const guia = cargarGuiaNinieras(); // en paralelo: la marca "Sin guía" (etapa 4)
  const inactivas = cargarNinierasInactivas();
  renderCumpleaneras();
  renderZonasNuevasPanel();
  renderTemporadasPanel();
  cargarPanelCarsitting(); // etapa 10: sin esperar, el panel llega solo
  await cargarUtilizacionNinieras();
  await cargarConteoIncidentesNinieras();
  const wZonas = document.getElementById('filt-zonas-wrap');
  if(wZonas) wZonas.innerHTML = htmlFiltroZonas(ninFiltroZonas, 'toggleFiltroZonaNin');
  await Promise.all([fechasEntrevista, guia, inactivas]);
  filtrarNinieras();
}
/* Dar de baja (27/12/2026). Antes la única forma de sacar a una niñera de las listas era eliminarla, y se perdía su ficha.
   Con activa=false deja de aparecer para asignar y no puede usar la app (la base lo controla: ninera_actual()), y su
   ficha y su historial quedan. Las inactivas (también las que colocó Enrique) van plegadas al final de la lista. */
let ninInactivas = [];
let ninInactivasAbierto = false;
async function cargarNinierasInactivas(){
  const { data, error } = await sb.from('ninieras').select('id,nombre,tipo').eq('activa', false).order('nombre');
  if(!error) ninInactivas = data || []; // si falla, queda lo último leído: no frena la lista
}
function htmlNinierasInactivas(textoNormalizado){
  const lista = ninInactivas.filter(n=>!textoNormalizado || normaliza(n.nombre).includes(textoNormalizado));
  if(!lista.length) return '';
  return `<details id="nin-inactivas" style="margin:18px 0 0;" ${ninInactivasAbierto || textoNormalizado ? 'open' : ''}>
      <summary style="cursor:pointer;padding:12px 0;font-weight:600;" onclick="ninInactivasAbierto=!this.parentElement.open">Inactivas (${lista.length})</summary>
      <div class="helper" style="margin:0 0 8px;">No aparecen para asignar. Su ficha y su historial quedan guardados.</div>
      <div class="person-list">${lista.map(n=>`
        <div class="person-row">
          <div class="info"><div class="name">${escaparHtml(n.nombre)}</div><div class="meta">${escaparHtml(n.tipo||'Niñera')}</div></div>
          <div class="rowbtns"><button class="smallbtn" onclick="conGuardado(this, ()=>reactivarNinera(${argJs(n.id)}))">Volver a activar</button></div>
        </div>`).join('')}</div>
    </details>`;
}
// Lo que tiene por delante, para el cartel. Los días de sus fijos ya están cargados como sittings: se cuentan con el fijo.
// Un reemplazo en el fijo de otra sí se cuenta aparte.
async function trabajosPorDelante(id){
  const hoy = todayISO();
  const [fijos, sittings] = await Promise.all([
    sb.from('asignaciones').select('id').eq('ninera_id', id).or(`vigente_hasta.is.null,vigente_hasta.gte.${hoy}`),
    sb.from('sittings_traslados').select('id,asignacion_id').eq('ninera_id', id).eq('cancelado', false).gte('fecha', hoy),
  ]);
  if(fijos.error || sittings.error) return null;
  const suyos = new Set(fijos.data.map(a=>a.id));
  return { fijos: fijos.data.length, sueltos: sittings.data.filter(r=>!suyos.has(r.asignacion_id)).length };
}
function textoPorDelante(t){
  if(!t) return 'No se pudo revisar si tiene fijos o sittings por delante: miralo en la Agenda.';
  const partes = [t.fijos && `${t.fijos} ${t.fijos===1 ? 'fijo' : 'fijos'}`, t.sueltos && `${t.sueltos} ${t.sueltos===1 ? 'sitting o traslado' : 'sittings o traslados'}`].filter(Boolean);
  return partes.length ? `Ojo: tiene ${partes.join(' y ')} por delante, que siguen a su nombre. Pasáselos a otra desde la Agenda.` : '';
}
async function darDeBajaNinera(id){
  const n = nineraPorId(id);
  if(!n) return;
  const aviso = textoPorDelante(await trabajosPorDelante(id));
  const seguir = await confirmarAccion([
    `¿Dar de baja a ${n.nombre}? No va a aparecer más para asignar${n.user_id ? ' ni va a poder usar la app' : ''}. Su ficha y su historial quedan, y la podés volver a activar.`,
    aviso,
  ].filter(Boolean).join(' '), 'Dar de baja');
  if(seguir) await cambiarActivaNinera(id, false, `${n.nombre} quedó de baja. Está al final de la lista, en Inactivas.`);
}
async function reactivarNinera(id){
  const n = ninInactivas.find(x=>x.id===id);
  await cambiarActivaNinera(id, true, `${n?.nombre || 'La niñera'} está activa de nuevo.`);
}
async function cambiarActivaNinera(id, activa, listo){
  const { data, error } = await sb.from('ninieras').update({ activa }).eq('id', id).eq('activa', !activa).select('id');
  if(error){ toast(`No se pudo ${activa ? 'volver a activar' : 'dar de baja'}: ${motivoError(error)}.`, 'bad'); return; }
  if(data?.length) toast(listo);
  else toast('No se cambió nada: alguien más la cambió recién. La lista ya está al día.', 'bad');
  const scroll = guardarScrollMainarea();
  await cargarNinieras();
  restaurarScrollMainarea(scroll);
}
/* La guía de las niñeras con app (fase 1, etapa 4, 02/11/2026): una lectura para toda la lista
   (guia_estado_ninieras). Sin la migración o si falla, no hay marcas: no frena la lista. */
let ninGuia = {}; // id de la niñera -> { puede, motivo, hasta, ultima_firma, version_firma, completa }
async function cargarGuiaNinieras(){
  ninGuia = {};
  try {
    const { data, error } = await sb.rpc('guia_estado_ninieras');
    if(error) return;
    (data || []).forEach(g => { ninGuia[g.ninera_id] = g; });
  } catch(e){ /* sin marcas */ }
}
/* Orden de la lista (21/10/2026, pedido de Paulina y Delfina): por la fecha de la entrevista, de la
   más nueva a la más vieja; las de antes de la app, sin entrevista, al final. La fecha es la de la
   entrevista completa más reciente de su candidata (si solo hay una a medias, esa). */
let ninFechaEntrevista = {}; // id de la niñera -> 'AAAA-MM-DD'
async function cargarFechasEntrevistaNinieras(){
  const porCandidata = {};
  ninierasItems.forEach(n=>{ if(n.candidata_id) porCandidata[n.candidata_id] = n.id; });
  const ids = Object.keys(porCandidata);
  ninFechaEntrevista = {};
  if(!ids.length) return;
  const { data, error } = await sb.from('entrevistas').select('candidata_id,fecha,estado,created_at').in('candidata_id', ids);
  if(error) return; // sin las fechas, queda por nombre: no frena la lista
  const mejor = {};
  (data||[]).forEach(e=>{
    const fecha = e.fecha || (e.created_at ? fechaNegocioISO(new Date(e.created_at)) : null);
    if(!fecha) return;
    const completa = e.estado !== 'en_curso';
    const antes = mejor[e.candidata_id];
    if(!antes || (completa && !antes.completa) || (completa===antes.completa && fecha > antes.fecha)) mejor[e.candidata_id] = { fecha, completa };
  });
  Object.entries(mejor).forEach(([cid, m])=>{ ninFechaEntrevista[porCandidata[cid]] = m.fecha; });
}
function ordenarNinierasPorEntrevista(a, b){
  const fa = ninFechaEntrevista[a.id], fb = ninFechaEntrevista[b.id];
  if(fa && fb && fa!==fb) return fb.localeCompare(fa);
  if(fa && !fb) return -1;
  if(fb && !fa) return 1;
  return String(a.nombre||'').localeCompare(String(b.nombre||''), 'es');
}
/* Cuántos trabajos viene haciendo cada una, en su fila (21/10/2026): sittings y traslados que se
   hicieron (sin previstos ni cancelados), de toda la historia. Sale de la misma lectura que el
   panel de utilización: no suma consultas. */
let ninConteoTrabajos = { porId: {}, porNombre: {} };
function conteoTrabajosNinera(n){
  const a = ninConteoTrabajos.porId[n.id] || { sitting:0, traslado:0 };
  const b = ninConteoTrabajos.porNombre[normaliza(n.nombre||'')] || { sitting:0, traslado:0 };
  return { sittings: a.sitting + b.sitting, traslados: a.traslado + b.traslado };
}
function textoTrabajosNinera(n){
  const { sittings, traslados } = conteoTrabajosNinera(n);
  if(!sittings && !traslados) return 'Sin sittings todavía';
  const partes = [];
  if(sittings) partes.push(`${sittings} sitting${sittings===1?'':'s'}`);
  if(traslados) partes.push(`${traslados} traslado${traslados===1?'':'s'}`);
  return partes.join(' · ');
}
const NIN_UTIL_DIAS = 30;
let ninUtilChart = null;
let ninUtilAbierto = false; // arranca cerrado — con 77 niñeras sin actividad era un cartel inmenso
let ninUtilPorNinera = {};
let ninUtilUltimaActividad = {};
/* E2 · Utilización de niñeras: cuántos sittings/traslados hizo cada una en
   los últimos 30 días, y quiénes no tuvieron ninguno (con la fecha de su
   último sitting, alguna vez) — para decidir a quién darle más changas,
   a quién no sobrecargar, y a quién dar de baja si ya no trabaja más con
   el equipo. No bloquea el resto de la pantalla si falla — es secundario. */
async function cargarUtilizacionNinieras(){
  await esperarConfigFijos(); // fijos automáticos: saber si hay que sacar los previstos
  const { data, error } = await leerTodasLasFilas(()=>sinPrevistos(sb.from('sittings_traslados').select('ninera_id,ninera_nombre,fecha,tipo,cancelado')).order('id'));
  if(error || !document.getElementById('nin-utilizacion-wrap')) return;
  const desde30 = sumarDiasISO(todayISO(), -NIN_UTIL_DIAS);
  const porNinera = {};
  const ultimaActividad = {};
  const conteo = { porId: {}, porNombre: {} };
  (data||[]).forEach(r=>{
    if(!r.cancelado){
      // Cada registro cuenta una sola vez: por la niñera vinculada o, si no tiene, por el nombre.
      const mapa = r.ninera_id ? conteo.porId : conteo.porNombre;
      const k = r.ninera_id || normaliza(r.ninera_nombre||'');
      if(k){ mapa[k] ||= { sitting:0, traslado:0 }; mapa[k][r.tipo==='traslado' ? 'traslado' : 'sitting']++; }
    }
    const k = normaliza(r.ninera_nombre||'');
    if(!k || !r.fecha || r.cancelado) return; // un sitting que no se hizo no es actividad (28/12/2026)
    if(r.fecha >= desde30){
      if(!porNinera[k]) porNinera[k] = {nombre:r.ninera_nombre, cant:0};
      porNinera[k].cant += 1;
    }
    if(!ultimaActividad[k] || r.fecha > ultimaActividad[k]) ultimaActividad[k] = r.fecha;
  });
  ninUtilPorNinera = porNinera;
  ninUtilUltimaActividad = ultimaActividad;
  ninConteoTrabajos = conteo;
  renderUtilizacionNinieras();
}
function toggleNinUtil(){ ninUtilAbierto = !ninUtilAbierto; renderUtilizacionNinieras(); }
function renderUtilizacionNinieras(){
  const wrap = document.getElementById('nin-utilizacion-wrap');
  if(!wrap) return;
  const porNinera = ninUtilPorNinera;
  const top = Object.values(porNinera).sort((a,b)=>b.cant-a.cant).slice(0, 8);
  const sinActividad = ninierasItems
    .filter(n => !porNinera[normaliza(n.nombre)])
    .sort((a,b)=>{
      const ua = ninUtilUltimaActividad[normaliza(a.nombre)] || ''; // nunca tuvo sitting = más atrasada de todas
      const ub = ninUtilUltimaActividad[normaliza(b.nombre)] || '';
      return ua.localeCompare(ub);
    });

  const etiquetas = top.map(x=>(x.nombre||'').split(' ')[0]);
  const valores = top.map(x=>x.cant);
  const html = !top.length && !sinActividad.length ? '' : `
    <div class="card" style="padding:14px 18px;margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;cursor:pointer;" onclick="toggleNinUtil()">
        <h2 style="margin:0;">Utilización — últimos ${NIN_UTIL_DIAS} días</h2>
        <div class="helper" style="margin:0;">${sinActividad.length} sin actividad · ${ninUtilAbierto?'tocá para cerrar ▲':'tocá para ver ▼'}</div>
      </div>
      ${ninUtilAbierto ? `
      ${top.length ? `<div style="height:220px;margin-top:12px;"><canvas id="ninUtilChart"></canvas></div>` : `<div class="empty">Sin sittings registrados en este período.</div>`}
      ${sinActividad.length ? `
        <div class="helper" style="margin:14px 0 6px;">Sin ningún sitting en ${NIN_UTIL_DIAS} días (${sinActividad.length}) — de la más atrasada a la más reciente:</div>
        <div style="display:flex;flex-direction:column;gap:2px;">
          ${sinActividad.map(n=>{
            const ultima = ninUtilUltimaActividad[normaliza(n.nombre)];
            const hace = ultima ? `Último sitting: ${new Date(ultima+'T00:00:00').toLocaleDateString('es-UY',{day:'2-digit',month:'short',year:'numeric'})}` : 'Nunca tuvo un sitting registrado';
            return `
            <div class="agendarow" style="border-bottom:1px solid var(--line);padding:7px 0;align-items:center;flex-wrap:wrap;gap:6px;">
              <div style="flex:1;min-width:160px;">
                <div>${escaparHtml(n.nombre)}</div>
                <div class="helper" style="margin:0;">${hace}</div>
              </div>
              ${n.telefono
                ? `<button class="smallbtn" onclick="enviarWhatsappNinera(${argJs(n.id)})">Enviar por WhatsApp</button>`
                : `<span class="helper" style="margin:0;">Sin teléfono cargado</span>`}
              <button class="smallbtn" onclick="conGuardado(this, ()=>darDeBajaNinera(${argJs(n.id)}))">Dar de baja</button>
              <button class="smallbtn" style="color:var(--bad);border-color:var(--bad);" onclick="conGuardado(this, ()=>eliminarNinera(${argJs(n.id)}))">Eliminar niñera</button>
            </div>`;
          }).join('')}
        </div>` : ''}` : ''}
    </div>`;
  if(!pintarSiCambio(wrap, html)){
    // El panel quedó igual: el gráfico no se vuelve a armar, solo recibe los conteos de hoy (las
    // barras no están en el HTML, así que pueden cambiar sin que cambie el panel).
    if(ninUtilAbierto && ninUtilChart){ ninUtilChart.data.labels = etiquetas; ninUtilChart.data.datasets[0].data = valores; ninUtilChart.update(); }
    return;
  }

  if(ninUtilAbierto && top.length){
    asegurarChart().then(()=>{
      const canvas = document.getElementById('ninUtilChart');
      if(!canvas || !window.Chart) return;
      if(ninUtilChart){ ninUtilChart.destroy(); ninUtilChart = null; }
      ninUtilChart = new Chart(canvas, {
        type:'bar',
        data:{ labels: etiquetas, datasets:[{ label:'Sittings/traslados', data: valores, backgroundColor:'#757CBB', borderRadius:6 }] },
        options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}}, scales:{ y:{ beginAtZero:true, ticks:{ precision:0 } } } }
      });
    });
  }
}
/* Borrador — igual que el de familias, pendiente de revisión por Pau/Delfi. */
function mensajeUtilizacionPara(n){
  const primerNombre = (n.nombre||'').trim().split(' ')[0] || n.nombre;
  return `¡Hola ${primerNombre}! Somos de Parents’ Break 💛 Hace un tiempo que no te agendamos ningún sitting y queríamos saber cómo estás y si seguís con ganas de tomar changas. ¡Contanos!`;
}
function enviarWhatsappNinera(id){
  const n = nineraPorId(id);
  if(!n) return;
  const tel = formatearTelefonoWhatsApp(n.telefono);
  if(!tel){ toast('Esta niñera no tiene teléfono cargado — agregalo en su ficha primero.', 'bad'); return; }
  window.open(`https://wa.me/${tel}?text=${encodeURIComponent(mensajeUtilizacionPara(n))}`, '_blank');
}
let ninIncidentesCount = {};
async function cargarConteoIncidentesNinieras(){
  const { data } = await sb.from('incidentes').select('ninera_id,ninera_nombre').not('ninera_nombre','is',null);
  ninIncidentesCount = {};
  (data||[]).forEach(i=>{
    const key = normaliza(i.ninera_nombre||'');
    if(!key) return;
    ninIncidentesCount[key] = (ninIncidentesCount[key]||0) + 1;
  });
}
// Las zonas por las que se filtra: las marcadas, más una zona de afuera escrita tal cual en el
// buscador ("Punta del Este", "José Ignacio"), que se busca igual que si se marcara, con la
// misma regla de temporada (21/10/2026: escribiendo "Punta del Este" aparecía una niñera que
// dijo que no va, porque lo tenía en los barrios).
function zonasDelFiltroNin(textoBuscado){
  const zonas = new Set(ninFiltroZonas);
  const g = grupoDeZona(textoBuscado||'');
  if(g?.fuera_de_montevideo) zonas.add(claveZona(g.nombre));
  return { zonas, porTexto: !!g?.fuera_de_montevideo };
}
// "Dijo que no va" (21/10/2026): cargó la temporada sin ninguna quincena en una zona de afuera
// que tiene en su zona y que está en el filtro. Sin meses elegidos aparece, con esta marca; con
// meses, no aparece.
function dijoQueNoVa(n, zonas){
  // 31/10/2026: una temporada de la temporada anterior no cuenta (igual que sin cargar).
  if(estadoTemporada(n)!=='ok') return false;
  return gruposFueraDeNinera(n).some(g=>zonas.has(claveZona(g.nombre)) && !quincenasDeGrupo(n.temporada, g.id).length);
}
function filtrarNinieras(){
  const grid = document.getElementById('ninierasgrid');
  if(!grid) return;
  const textoBuscado = document.getElementById('filt-nombre')?.value||'';
  const { zonas, porTexto } = zonasDelFiltroNin(textoBuscado);
  const fn = porTexto ? '' : normaliza(textoBuscado);
  const hayZonas = zonas.size>0;
  const ft = document.getElementById('filt-tipo')?.value||'';
  const qsFiltro = quincenasDeMeses(ninFiltroMeses);
  const filtraPeriodo = !!(hayZonas && qsFiltro.length);
  const cobertura = {}; // id -> 'todo' | 'parte' (solo con filtro de período)
  const filtradas = ninierasItems.filter(n => {
    const cd = datosFichaCandidata(n.candidatas);
    const blob = normaliza([n.nombre, n.notas, cd.universidad, cd.idiomas, cd.experiencia, n.barrios].filter(Boolean).join(' '));
    const matchTexto = !fn || blob.includes(fn);
    const matchZona = coincideFiltroZonas(n.zona, zonas);
    const matchTipo = !ft || (n.tipo||'Niñera')===ft;
    if(!(matchTexto && matchZona && matchTipo)) return false;
    if(!filtraPeriodo) return true;
    // Solo las zonas marcadas que ella tiene (si marcaste Carrasco y Punta del Este y ella
    // es solo de Carrasco, se mira si está en Carrasco esos meses).
    const suyas = zonasNormalizadas(n.zona).map(claveZona).filter(k=>zonas.has(k));
    const c = coberturaPeriodo(n, suyas, qsFiltro);
    cobertura[n.id] = c;
    // Con un período elegido, las que no tienen temporada cargada (no se sabe si están) van
    // aparte, al final, como "sin temporada cargada" (21/10/2026; antes no se mostraban).
    return c!=='nada';
  });
  filtradas.sort(ordenarNinierasPorEntrevista);
  const zonaLabel = escaparHtml(nombresZonasFiltro(zonas).join(' o '));
  const hayZonaAfuera = [...zonas].some(k=>grupoFueraDeZona(k));
  const mesesTxt = [...ninFiltroMeses].sort((a,b)=>a-b).map(m=>TEMP_MESES_LARGO[m]).join(', ');
  const completas = filtraPeriodo ? filtradas.filter(n=>cobertura[n.id]==='todo') : filtradas;
  const parciales = filtraPeriodo ? filtradas.filter(n=>cobertura[n.id]==='parte') : [];
  const sinDato = filtraPeriodo ? filtradas.filter(n=>cobertura[n.id]==='desconocido') : [];
  let countMsg;
  if(filtraPeriodo){
    countMsg = `<div class="helper" style="margin:0 0 8px;">${completas.length} en ${zonaLabel} todo ${mesesTxt}${parciales.length?`, ${parciales.length} solo una parte`:''}${sinDato.length?`, ${sinDato.length} sin temporada cargada`:''}.</div>`;
  } else {
    countMsg = `<div class="helper" style="margin:0 0 8px;">${filtradas.length} de ${ninierasItems.length} niñeras${ninFiltroMeses.size && !hayZonas ? '. Elegí también una zona para filtrar por mes.' : ''}</div>`;
  }
  if(!filtradas.length){ grid.innerHTML = countMsg + '<div class="empty">Ninguna niñera coincide con la búsqueda.</div>' + htmlNinierasInactivas(fn); return; }
  const mostrarTira = filtraPeriodo || hayZonaAfuera;
  const filaNinera = n=>`
    <div class="person-row">
      <div class="av" ${n.foto?`style="cursor:zoom-in;" onclick="abrirLightboxFoto(${argJs(n.foto)}, ${argJs('Foto de '+n.nombre)})"`:''}>${n.foto?`<img loading="lazy" decoding="async" src="${urlSegura(n.foto)}" alt="Foto de ${escaparHtml(n.nombre)}" onerror="this.parentElement.textContent=${argJs((n.nombre||'?').charAt(0).toUpperCase())}">`:escaparHtml((n.nombre||'?').charAt(0).toUpperCase())}</div>
      <div class="info">
        <div class="name">${escaparHtml(n.nombre)}${cvEstaDesactualizado(n) ? ` <span style="color:var(--warn);font-weight:600;font-size:12px;">· Actualizar CV</span>` : ''}</div>
        <div class="meta">${escaparHtml(textoZonasConBarrios(n.zona, n.barrios)||'zona s/d')}${escaparHtml((() => { const anios = calcularEdad(n.candidatas?.fecha_nacimiento); return anios!==null ? ' · '+anios+' años' : (n.candidatas?.edad ? ' · '+n.candidatas.edad : ''); })())}${n.candidatas?.universidad?escaparHtml(' · '+n.candidatas.universidad):''}</div>
        <div class="meta nin-trabajos">${escaparHtml(textoTrabajosNinera(n))}</div>
        ${mostrarTira ? htmlMiniTemporada(n, qsFiltro) : ''}
      </div>
      <div class="badge-slot">
        <span class="badge brand" style="font-size:10px;padding:2px 8px;">${escaparHtml(n.tipo||'Niñera')}</span>
        ${!n.candidatas?.fecha_nacimiento ? `<span class="badge warn" style="font-size:10px;padding:2px 8px;">Sin fecha de nac.</span>` : ''}
        ${ninIncidentesCount[normaliza(n.nombre)] ? `<span class="badge bad" style="font-size:10px;padding:2px 8px;">${ninIncidentesCount[normaliza(n.nombre)]} incidente${ninIncidentesCount[normaliza(n.nombre)]===1?'':'s'}</span>` : ''}
        ${badgeTemporada(n)}
        ${hayZonaAfuera && !filtraPeriodo && dijoQueNoVa(n, zonas) ? `<span class="badge warn ninera-no-va" style="font-size:10px;padding:2px 8px;">Dijo que no va</span>` : ''}
        ${n.telefono_pendiente ? `<span class="badge warn" style="font-size:10px;padding:2px 8px;">Celular nuevo por confirmar</span>` : ''}
        ${n.user_id && ninGuia[n.id]?.puede === false ? `<span class="badge warn ninera-sin-guia" style="font-size:10px;padding:2px 8px;">Sin guía</span>` : ''}
      </div>
      <div class="rowbtns">
        <button class="smallbtn" onclick="verNinera(${argJs(n.id)})">Ver ficha</button>
        <button class="smallbtn" onclick="editarNinera(${argJs(n.id)})">Editar</button>
        <button class="smallbtn" onclick="abrirCvNinera(${argJs(n.id)})">CV</button>
        <button class="smallbtn" onclick="conGuardado(this, ()=>darDeBajaNinera(${argJs(n.id)}))">Dar de baja</button>
        <button class="pcard-delete" style="position:static;box-shadow:none;" onclick="conGuardado(this, ()=>eliminarNinera(${argJs(n.id)}))" title="Eliminar niñera" aria-label="Eliminar niñera">${ICONS.trash}</button>
      </div>
    </div>`;
  grid.innerHTML = countMsg + '<div class="person-list">' + completas.map(filaNinera).join('') + '</div>'
    + (parciales.length ? `<div class="helper" style="margin:16px 0 8px;">Solo parte del período (la tira muestra en qué quincenas está en ${zonaLabel}${hayZonaAfuera?'':' — lo pintado es cuándo está afuera'})</div><div class="person-list">${parciales.map(filaNinera).join('')}</div>` : '')
    + (sinDato.length ? `<div class="helper" id="nin-sin-temporada" style="margin:16px 0 8px;">Sin temporada cargada: no sabemos si están en ${zonaLabel} esos meses</div><div class="person-list">${sinDato.map(filaNinera).join('')}</div>` : '')
    + htmlNinierasInactivas(fn);
}
// Sección "Datos de carsitting" reutilizable: busca por nombre (sin importar tildes/mayúsculas)
// contra TODOS los registros de carsitting_datos, sin depender de si ya está en Niñeras o
// todavía en Candidatas — así aparece sola apenas ella manda el form, esté donde esté.
// Etapa 10 (02/11/2026): con nineraId (la ficha de la niñera) manda la fila de la app (por id): el estado de la revisión,
// la marca "Carsitting pendiente" mientras no está aprobado (solo con app) y las 7 fotos con link firmado. Una niñera con app que no lo
// completó ve "Carsitting pendiente" sin los mails del formulario (lo pide la app).
async function cargarCarsittingSeccion(nombre, boxId, tipo, mail, nineraId = null, conApp = false){
  const box = document.getElementById(boxId);
  if(!box) return;
  const { data } = await sb.from('carsitting_datos').select('*').order('created_at', {ascending:false});
  const nombreNorm = normaliza(nombre);
  const deLaApp = nineraId ? (data||[]).find(r=>r.enviado_en && r.ninera_id===nineraId) : null;
  const c = deLaApp || (data||[]).find(r=>!r.enviado_en && normaliza(r.ninera_nombre)===nombreNorm);
  const hace = tipo==='Traslados' || tipo==='Ambas';
  const est = estadoCarsitting(c || null);
  // La marca, solo a las que tienen la app (orquestador, 02/11/2026): sin app no lo pueden completar.
  const marca = hace && nineraId && conApp ? `<span class="badge ${est==='aprobado' ? 'good' : 'warn'} cs-marca" style="margin-left:6px;">${ESTADOS_CARSITTING[est==='aprobado' ? 'aprobado' : 'pendiente']}</span>` : '';
  if(c){
    const campos = [
      ['Auto', [c.modelo_auto, c.color_auto].filter(Boolean).join(' · ')],
      ['Padrón / Matrícula', [c.padron, c.matricula].filter(Boolean).join(' · ')],
      ['Año de fabricación', c.anio_fabricacion],
      ['Asientos / Cinturones', [c.cantidad_asientos, c.cantidad_cinturones].filter(Boolean).join(' / ')],
      ['Seguro', [c.compania_seguro, c.tipo_seguro].filter(Boolean).join(' · ')],
      ['Licencia de conducir', [c.numero_licencia, c.anio_licencia?'obtenida '+c.anio_licencia:''].filter(Boolean).join(' · ')],
      ['Libreta de propiedad', c.libreta_propiedad],
      ['Cédula', c.cedula],
    ].filter(([,v])=>v);
    const fotosApp = c.enviado_en ? FOTOS_CARSITTING.filter(([k])=>(c.fotos||{})[k]) : [];
    const fotos = [['Foto licencia', c.foto_licencia_url], ['Foto libreta', c.foto_libreta_url], ['Foto asientos', c.foto_asientos_url]].filter(([,v])=>v);
    let estadoTxt = '';
    if(c.enviado_en){
      if(est==='aprobado') estadoTxt = `Aprobado el ${fechaCortaCarsitting(c.aprobado_en)}${c.revision==='pendiente' ? '. Actualizó los datos del auto: están para revisar en Hoy.' : '.'}`;
      else if(est==='rehacer') estadoTxt = `Le pedimos que corrija algo: ${c.comentario || ''}`;
      else estadoTxt = `Lo mandó el ${fechaCortaCarsitting(c.enviado_en)}: está para revisar en Hoy.`;
    }
    box.innerHTML = `
      <div style="margin-top:14px;">
        <h2 class="card-section-title" style="margin-top:0;">Datos de carsitting${marca}</h2>
        ${estadoTxt ? `<div class="helper cs-estado" style="margin:0 0 6px;">${escaparHtml(estadoTxt)}</div>` : ''}
        <div class="fichadl">${campos.map(([l,v])=>`<div><b>${l}</b>${escaparHtml(v)}</div>`).join('')}</div>
        ${fotos.length?`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">${fotos.map(([l,v])=>`<a href="${urlSegura(v)}" target="_blank" rel="noopener" class="smallbtn">${l}</a>`).join('')}</div>`:''}
        ${fotosApp.length?`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">${fotosApp.map(([k,l])=>`<button type="button" class="smallbtn" onclick="verFotoCarsitting(${argJs(c.fotos[k])})">${escaparHtml(l)}</button>`).join('')}</div>`:''}
      </div>`;
    return;
  }
  // Con app: lo pide la app (etapa 10), sin los mails del formulario.
  if(hace && conApp){
    box.innerHTML = `<div style="margin-top:14px;">
        <h2 class="card-section-title" style="margin-top:0;">Datos de carsitting${marca}</h2>
        <div class="helper" style="margin:0;">Todavía no completó los datos en la app: se los pide la app.</div>
      </div>`;
    return;
  }
  // todavía no completó el form -- si hace traslados, ofrecemos mandarle el mail ya armado
  if(tipo==='Traslados' || tipo==='Ambas'){
    const primerNombre = (nombre||'').split(' ')[0];
    const asunto = encodeURIComponent('¡Bienvenida al equipo de traslados de Parents’ Break!');
    const cuerpo = encodeURIComponent(`Hola ${primerNombre},\n\n¡Qué alegría contar con vos para hacer traslados con Parents’ Break! Ya vimos en tu entrevista que tenés licencia de conducir y ganas de sumarte a esta parte del equipo.\n\nPara terminar de darte de alta como carsitter, necesitamos que completes este formulario con los datos de tu auto y algunos datos más:\n\nhttps://forms.gle/J4QXgNJQ8kXMsA4C6\n\nCon esto ya vas a quedar lista para que te empecemos a asignar traslados.\n\nCualquier duda, escribinos.\n\nUn abrazo,\nParents’ Break`);
    const href = `mailto:${escaparHtml(mail)}?subject=${asunto}&body=${cuerpo}`;
    const asuntoPersonal = encodeURIComponent('Parents’ Break');
    const cuerpoPersonal = encodeURIComponent(`Hola ${primerNombre},\n\n\n\nUn abrazo,\nParents’ Break`);
    const hrefPersonal = `mailto:${escaparHtml(mail)}?subject=${asuntoPersonal}&body=${cuerpoPersonal}`;
    box.innerHTML = `
      <div style="margin-top:14px;background:var(--accent-soft);border-radius:12px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div style="font-size:13px;color:var(--ink);">Hace traslados pero todavía no completó el form de carsitting.</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a class="btn" style="padding:7px 14px;font-size:12.5px;text-decoration:none;" href="${urlSegura(hrefPersonal)}">Mail personalizado</a>
          <a class="btn primary" style="padding:7px 14px;font-size:12.5px;text-decoration:none;" href="${urlSegura(href)}">Enviar mail de carsitting</a>
        </div>
      </div>`;
  }
}
// Lo que contestó en el formulario, con lo corregido en la entrevista: en la ficha y al lado del CV.
function htmlDatosNinera(n){
  const cd = datosFichaCandidata(n.candidatas);
  const edadCalculada = calcularEdad(cd.fecha_nacimiento);
  // Si hay fecha de nacimiento cargada, la edad calculada pisa al texto viejo ("19 años")
  // en la lista de campos — así nunca se muestran las dos ni queda la vieja dando vueltas.
  const rows = FICHA_CAMPOS.filter(f=>cd[f.key] && !(f.key==='edad' && edadCalculada!==null)).map(f=>`<div><b>${f.label}</b>${escaparHtml(cd[f.key])}</div>`).join('');
  const edadRow = edadCalculada!==null ? `<div><b>Edad</b>${edadCalculada} años</div>` : '';
  return `${edadRow}${rows||(edadRow?'':'<div>Sin más datos.</div>')}<div><b>Zona</b>${escaparHtml(textoZonasConBarrios(n.zona, n.barrios)||'—')}</div>`;
}
async function verNinera(id){
  await esperarConfigFijos(); // fijos automáticos: saber si hay que sacar los previstos
  const n = nineraPorId(id);
  if(!n){ toast('No se encontró la niñera.', 'bad'); return; }
  const cd = datosFichaCandidata(n.candidatas);
  // Aviso si el CV quedó viejo (motivoCvViejo: cambió la foto, el nombre o los datos, o cumplió años).
  const motivoCv = motivoCvViejo(n);
  const fotoHtml = n.foto ? `<img src="${urlSegura(n.foto)}" alt="Foto de ${escaparHtml(n.nombre)}" style="width:96px;height:96px;border-radius:50%;object-fit:cover;margin-bottom:12px;cursor:zoom-in;" onclick="abrirLightboxFoto(${argJs(n.foto)}, ${argJs('Foto de '+n.nombre)})" onerror="this.style.display='none'">` : '';
  abrirModal(`
    ${fotoHtml}
    ${htmlFotoPropuesta(n)}
    <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;padding-right:44px;">
      <h2 style="margin:0 0 10px;">${escaparHtml(n.nombre)} ${resenaBadge ? resenaBadge(n.nombre) : ''}</h2>
      <button class="smallbtn" onclick="abrirModalIncidente(${argJs({ninera_id:n.id, ninera_nombre:n.nombre})})">+ Registrar incidente</button>
    </div>
    ${htmlCambioTelefono(n)}
    ${motivoCv ? `<div class="warnbox cv-viejo" style="margin-bottom:10px;">${escaparHtml(`El CV quedó viejo (${motivoCv}): generalo de nuevo.`)}</div>` : ''}
    <div class="fichadl">${htmlDatosNinera(n)}<div><b>Teléfono</b><span id="vn-telefono">${escaparHtml(n.telefono||'—')}</span></div><div><b>App</b><span id="vn-app" data-ninera="${escaparHtml(n.id)}">Cargando…</span></div><div><b>Tipo</b>${escaparHtml(n.tipo||'Niñera')}</div>${n.user_id ? `<div><b>Guía</b><span id="vn-guia" data-ninera="${escaparHtml(n.id)}">Cargando…</span></div><div><b>RCP presencial</b><span id="vn-rcp">${htmlRcpFicha(n)}</span></div>` : ''}<div><b>CV</b><button type="button" class="smallbtn" onclick="abrirCvNinera(${argJs(n.id)})">${n.cv_url ? 'Ver el CV' : 'Generar el CV'}</button></div><div><b>Cuenta bancaria</b>${escaparHtml(textoCuentasBancarias(n.cuenta_bancaria))}</div><div><b>Notas</b>${escaparHtml(n.notas||'—')}</div></div>
    ${htmlFichaTemporada(n)}
    <div id="vn-chat" data-ninera="${escaparHtml(n.id)}" style="margin-top:18px;"></div>
    <div id="vn-carsitting"></div>
    <div id="vn-juguetes"></div>
    <div id="vn-saldo" style="margin-top:18px;"></div>
    <div id="vn-precios-fam" data-ninera="${escaparHtml(n.id)}" style="margin-top:18px;"></div>
    <div id="vn-incidentes" style="margin-top:18px;"></div>
    <div id="vn-intermediaciones" style="margin-top:18px;"></div>
    <div style="margin-top:18px;">
      <h2 class="card-section-title" style="margin-top:0;">Sittings y traslados de ${escaparHtml(n.nombre.split(' ')[0])}</h2>
      <div class="grid2">
        <div class="field"><label>Familia</label><select id="vn-familia" onchange="renderNineraHistorial(${argJs(n.id)})"><option value="">Todas</option></select></div>
        <div class="field"><label>Período</label><select id="vn-periodo" onchange="renderNineraHistorial(${argJs(n.id)})">
          <option value="0">Todo</option><option value="7">Últimos 7 días</option><option value="15">Últimos 15 días</option><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option>
        </select></div>
      </div>
      <div id="vn-historial"><div class="empty"><span class="spinner dark"></span> Cargando…</div></div>
    </div>`);
  cargarEstadoAppNinera(n.id);
  if(n.user_id) cargarGuiaFicha(n.id);
  pintarChatFicha(n);
  if(n.foto_propuesta_ruta) cargarFotoPropuesta(n.id, n.foto_propuesta_ruta);
  cargarCarsittingSeccion(n.nombre, 'vn-carsitting', n.tipo, cd.mail, n.id, !!n.user_id);
  cargarJuguetesDeNinera(n.nombre);
  renderIncidentesEnFicha('vn-incidentes', 'ninera', n.id, n.nombre);
  pintarSaldoEnFicha('vn-saldo', 'ninera', n.id, n.nombre);
  pintarPreciosFamiliaEnFichaNinera(n.id);
  renderIntermediacionesEnFicha('vn-intermediaciones', n.id);
  // cargar los sittings de esta niñera y sus reseñas (si no están cargadas ya globalmente) en paralelo
  const necesitaResenas = !Object.keys(sitHistResenas).length;
  const [{data}, resenasRes] = await Promise.all([
    sinPrevistos(sb.from('sittings_traslados').select('*')).eq('ninera_nombre', n.nombre).order('fecha', {ascending:false}),
    necesitaResenas ? sb.from('resenas_ninieras').select('ninera_nombre,puntuacion') : Promise.resolve({data:null}),
  ]);
  nineraHistItems = data || [];
  if(necesitaResenas){
    (resenasRes.data||[]).forEach(r=>{
      if(r.puntuacion==null) return;
      const k = normaliza(r.ninera_nombre||'');
      if(!k) return;
      if(!sitHistResenas[k]) sitHistResenas[k] = {suma:0, cant:0};
      sitHistResenas[k].suma += Number(r.puntuacion);
      sitHistResenas[k].cant += 1;
    });
  }
  const sel = document.getElementById('vn-familia');
  if(sel){
    const famMap = new Map();
    nineraHistItems.forEach(s=>{
      const raw = (s.familia_nombre||'').trim();
      if(!raw) return;
      const key = normaliza(raw);
      if(!famMap.has(key)) famMap.set(key, raw);
    });
    const fams = [...famMap.entries()].sort((a,b)=>a[1].localeCompare(b[1]));
    sel.innerHTML = `<option value="">Todas</option>` + fams.map(([key,label])=>`<option value="${escaparHtml(key)}">${escaparHtml(label)}</option>`).join('');
  }
  renderNineraHistorial(n.id);
}
/* "Precio por familia" (01/11/2026, respuesta 4 de Diego): lo que cobra esta niñera por hora con cada
   familia cuando no es la tarifa. Solo para mirar: se carga y se cambia en la ficha de la familia
   ("Precio por niñera", familias.js). Una sola lectura, con el nombre de la familia en la misma consulta.
   Sin la tabla no aparece; si la lectura falla se dice (no es lo mismo que "sin precios"). */
async function pintarPreciosFamiliaEnFichaNinera(nineraId){
  if(!document.getElementById('vn-precios-fam') || !preciosNineraDisponible) return;
  const { data, error } = await sb.from('precios_ninera_familia').select('id,familia_id,pago_hora,nota,actualizado_en,familias(nombre)').eq('ninera_id', nineraId);
  if(error && esFaltaTabla(error)) preciosNineraDisponible = false;
  const cont = document.getElementById('vn-precios-fam');
  if(!cont || cont.dataset.ninera !== nineraId) return; // se cerró o se abrió otra ficha mientras se leía
  if(!preciosNineraDisponible){ cont.innerHTML = ''; return; }
  const titulo = '<h2 class="card-section-title" style="margin-top:0;">Precio por familia</h2>';
  if(error){
    cont.innerHTML = `${titulo}<div class="warnbox" style="margin-top:0;">No se pudieron leer los precios por familia.</div>
      <button class="smallbtn" style="min-height:36px;margin-top:8px;" onclick="pintarPreciosFamiliaEnFichaNinera(${argJs(nineraId)})">Reintentar</button>`;
    return;
  }
  const filas = (data||[]).map(p=>({ ...p, nombre: p.familias?.nombre || 'Familia sin nombre' })).sort((a, b)=>a.nombre.localeCompare(b.nombre, 'es'));
  cont.innerHTML = titulo + (filas.length
    ? filas.map(p=>`<div class="agendarow precio-fam-fila" style="border-bottom:1px solid var(--line);">${htmlRenglonPrecioNinera(p.nombre, p)}</div>`).join('')
    : '<div class="helper" style="margin:0;">Sin precios especiales: cobra la tarifa de cada familia.</div>');
}
// Un renglón de las listas de precios de las dos fichas (la de la familia está en familias.js): quién,
// "$X/h", la nota y "cambiado el dd/mm" (de Montevideo). Todo escapado: la nota la escribe una admin.
function htmlRenglonPrecioNinera(nombre, p){
  const detalle = [p.nota ? escaparHtml(p.nota) : '', p.actualizado_en ? `cambiado el ${fechaCortaApp(p.actualizado_en)}` : ''].filter(Boolean).join(' · ');
  return `<div style="flex:1;min-width:0;">
      <div style="font-weight:600;">${escaparHtml(nombre)} <span style="white-space:nowrap;">$${Number(p.pago_hora).toLocaleString('es-UY')}/h</span></div>
      ${detalle ? `<div class="helper" style="margin:2px 0 0;">${detalle}</div>` : ''}
    </div>`;
}
// Cambio de celular pedido desde la página de temporada (entró con nombre porque su número
// no coincidía con el cargado). No se aplica solo: Pau o Delfi lo aceptan o lo descartan.
function htmlCambioTelefono(n){
  if(!n || !n.telefono_pendiente) return '';
  const cuando = n.telefono_pendiente_en ? new Date(n.telefono_pendiente_en).toLocaleDateString('es-UY',{day:'numeric',month:'short'}) : '';
  return `
    <div id="cambio-tel-box" style="background:var(--accent-soft);border-radius:12px;padding:12px 14px;margin:0 0 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <div style="font-size:13px;line-height:1.5;">
        <div style="font-weight:600;">Pidió cambiar su celular${cuando?` el ${cuando}`:''}</div>
        <div>Nuevo: <span style="font-family:'IBM Plex Mono',monospace;">${escaparHtml(n.telefono_pendiente)}</span>. Ahora: <span style="font-family:'IBM Plex Mono',monospace;">${escaparHtml(n.telefono||'sin celular')}</span></div>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn ghost" style="padding:7px 14px;font-size:12.5px;" onclick="conGuardado(this, ()=>resolverCambioTelefono(${argJs(n.id)}, false))">Descartar</button>
        <button class="btn primary" style="padding:7px 14px;font-size:12.5px;" onclick="conGuardado(this, ()=>resolverCambioTelefono(${argJs(n.id)}, true))">Aceptar</button>
      </div>
    </div>`;
}
async function resolverCambioTelefono(id, aceptar){
  const n = nineraPorId(id);
  if(!n || !n.telefono_pendiente) return;
  const cambios = { telefono_pendiente: null, telefono_pendiente_en: null };
  if(aceptar) cambios.telefono = n.telefono_pendiente;
  const { error } = await sb.from('ninieras').update(cambios).eq('id', id);
  if(error){ toast('No se pudo guardar: '+motivoError(error), 'bad'); return; }
  const nuevo = n.telefono_pendiente;
  Object.assign(n, cambios);
  const box = document.getElementById('cambio-tel-box');
  if(box) box.remove();
  // Si está en "Editar", el campo de teléfono queda con el número nuevo (si no, al guardar
  // la edición se volvería a pisar con el viejo).
  const campo = document.getElementById('ed-telefono');
  if(campo && aceptar) campo.value = nuevo;
  const enFicha = document.getElementById('vn-telefono');
  if(enFicha && aceptar) enFicha.textContent = nuevo;
  filtrarNinieras();
  toast(aceptar ? 'Celular actualizado.' : 'Cambio descartado, queda el celular de antes.');
  // La cuenta de la app entra con el celular: con uno nuevo necesita otro link (como al editar la ficha, 27/12/2026).
  if(aceptar && n.user_id) toast('Cambió el celular: va a necesitar un link nuevo para entrar (Invitar a la app).');
  if(aceptar && document.getElementById('vn-app')?.dataset.ninera === String(id)) cargarEstadoAppNinera(id);
}
/* ---- App de niñeras (fase 1, 26/10/2026) ----
   La ficha muestra en qué anda la cuenta de la niñera y arma el link de invitación (o de cambio
   de contraseña, si ya tiene cuenta). El link lo crea la base (crear_invitacion_ninera: invalida
   el anterior y vence solo) y el mensaje NUNCA sale solo: la admin lo copia o abre WhatsApp. */
// dd/mm en hora de Montevideo. Se arma a mano: con 'es-UY', day:'2-digit' igual da "3/10".
function fechaCortaApp(iso){
  const partes = new Intl.DateTimeFormat('es-UY', { day:'numeric', month:'numeric', timeZone:'America/Montevideo' }).formatToParts(new Date(iso));
  const p = t => (partes.find(x=>x.type===t)?.value || '').padStart(2, '0');
  return `${p('day')}/${p('month')}`;
}
// Pura (sin DOM): n es la fila de ninieras, invitacion la última de ninera_invitaciones (o null)
// y pushs cuántos dispositivos de esa cuenta tienen los avisos prendidos.
function estadoAppNinera(n, invitacion, pushs){
  let texto = 'Sin app', linkVigente = false;
  if(n.user_id){
    texto = (n.app_activada_en ? `App activa desde ${fechaCortaApp(n.app_activada_en)}` : 'App activa')
      + (pushs > 0 ? ' · avisos activados' : ' · sin avisos');
  } else if(invitacion && !invitacion.usada_en && !invitacion.reemplazada_en && invitacion.vence_en){
    linkVigente = new Date(invitacion.vence_en).getTime() > Date.now();
    texto = linkVigente
      ? `Invitada el ${fechaCortaApp(invitacion.creada_en)}, el link vence el ${fechaCortaApp(invitacion.vence_en)}`
      : `Link vencido el ${fechaCortaApp(invitacion.vence_en)}`;
  }
  let motivo = '';
  if(!n.activa) motivo = 'Está inactiva';
  else if(!normalizarCelular(n.telefono)) motivo = 'Cargá un celular uruguayo válido para invitarla';
  return { texto, puedeInvitar: !motivo, motivo, esReset: !!n.user_id, linkVigente };
}
// Perfil desde la app (etapa 2, 27/10/2026): perfil_app_en es el primer guardado y
// perfil_actualizado_en el último. La niñera puede cambiar su cuenta bancaria desde la app, así que
// la ficha dice también cuándo editó por última vez (con un minuto de margen: el primer guardado
// escribe las dos columnas casi juntas). Pura: con la base sin migrar no hay columnas y da ''.
function textoPerfilApp(n){
  if(!n || !n.perfil_app_en) return '';
  let texto = `Perfil completado en la app el ${fechaCortaApp(n.perfil_app_en)}`;
  if(n.perfil_actualizado_en && new Date(n.perfil_actualizado_en).getTime() - new Date(n.perfil_app_en).getTime() > 60000){
    texto += `, editado el ${fechaCortaApp(n.perfil_actualizado_en)}`;
  }
  return texto;
}
/* "Guía" en la ficha (etapa 4, decisiones 8): completa y firmada, o qué le falta y hasta cuándo, con la firma a
   la vista (link firmado de ninieras-privado). Se lee al abrir la ficha, aparte de la lista. Sin la migración
   o si falla una lectura, lo dice en esa línea y la ficha sigue. */
async function cargarGuiaFicha(id){
  const [puede, firmas, progreso, cfg] = await Promise.all([
    sb.rpc('ninera_puede_recibir_pedidos', { p_ninera_id: id }),
    sb.from('guia_firmas').select('firmado_en,version,firma_ruta').eq('ninera_id', id).order('firmado_en', { ascending:false }).limit(1),
    sb.from('guia_progreso').select('leccion_id,leido_en').eq('ninera_id', id),
    sb.from('app_config').select('valor').eq('id', 'guia').maybeSingle(),
  ]);
  const cont = document.getElementById('vn-guia');
  if(!cont || cont.dataset.ninera !== id) return;
  const error = puede.error || firmas.error || progreso.error || cfg.error;
  if(error){ cont.textContent = esFaltaFuncion(puede.error) ? 'Falta actualizar la base para ver la guía.' : 'No se pudo leer la guía.'; return; }
  const e = (Array.isArray(puede.data) ? puede.data[0] : puede.data) || {};
  const firma = (firmas.data || [])[0] || null;
  cont.innerHTML = htmlGuiaFicha(e, firma, progreso.data || [], cfg.data?.valor || {});
}
function fechaLargaGuia(ts){ return ts ? fmtFechaCv(fechaNegocioISO(new Date(ts))) : ''; }
// "tiene hasta el" dice el día anterior a `hasta` (el plazo y la gracia vencen ese día a la hora en que activó la
// app o firmó: ese día ya no lo tiene completo; orquestador, 02/11/2026), como la app de niñeras.
function fechaDiaGuia(hasta){ return hasta ? fmtFechaCv(sumarDiasISO(String(hasta).slice(0, 10), -1)) : ''; }
// Pura (para probarla): el texto de la fila "Guía" con el estado (ninera_puede_recibir_pedidos), su última firma
// y lo que leyó después de esa firma, contra las obligatorias de app_config 'guia'. Los repasos se sacaron el 28/12/2026.
function htmlGuiaFicha(e, firma, progreso, cfg){
  const desde = firma ? Date.parse(firma.firmado_en) : -Infinity;
  const lecciones = cfg.lecciones_obligatorias || [];
  const leidas = new Set(progreso.filter(p => Date.parse(p.leido_en) > desde).map(p => p.leccion_id));
  const nLeidas = lecciones.filter(l => leidas.has(l)).length;
  const completa = lecciones.length > 0 && nLeidas === lecciones.length;
  const avance = completa ? 'leyó todo, le falta firmar' : `leyó ${nLeidas} de ${lecciones.length} lecciones`;
  const verFirma = firma ? ` <button type="button" class="smallbtn" onclick="verArchivoPrivadoNinera(${argJs(firma.firma_ruta)}, 'la firma')">Ver firma</button>` : '';
  let texto;
  if(e.puede && !e.motivo) texto = `Completa, firmada el ${fechaLargaGuia(firma?.firmado_en)}${firma?.version ? ` (v${firma.version})` : ''}.`;
  else if(e.motivo === 'gracia') texto = `Pasó el año de la firma: tiene hasta el ${fechaDiaGuia(e.hasta)} para repasarla y firmar de nuevo (${avance}).`;
  else if(e.motivo === 'firma_vencida') texto = `Firma vencida: no recibe pedidos hasta que la repase y firme de nuevo (${avance}).`;
  else if(e.motivo === 'plazo') texto = `Le falta la guía: tiene hasta el ${fechaDiaGuia(e.hasta)} (${avance}).`;
  else texto = `Le falta la guía: no recibe pedidos hasta terminarla (${avance}).`;
  return `${escaparHtml(texto)}${verFirma}`;
}
function htmlRcpFicha(n){
  if(n.rcp_presencial === undefined) return '—'; // base sin la migración de la guía
  if(n.rcp_presencial === true) return `Sí${n.rcp_certificado_ruta ? ` <button type="button" class="smallbtn" onclick="verArchivoPrivadoNinera(${argJs(n.rcp_certificado_ruta)}, 'el certificado')">Ver certificado</button>` : ''}`;
  if(n.rcp_presencial === false) return 'No';
  return 'Sin cargar';
}
// La firma y el certificado viven en el bucket privado: se abren con un link firmado de 10 minutos.
async function verArchivoPrivadoNinera(ruta, que){
  let r;
  try { r = await sb.storage.from('ninieras-privado').createSignedUrl(ruta, 600); } catch(e){ r = { error: e }; }
  if(r.error || !r.data?.signedUrl){ toast(`No se pudo abrir ${que}. Probá de nuevo.`, 'bad'); return; }
  window.open(r.data.signedUrl, '_blank', 'noopener');
}
async function cargarEstadoAppNinera(id){
  const n = nineraPorId(id);
  if(!n) return;
  const [inv, push] = await Promise.all([
    sb.from('ninera_invitaciones').select('vence_en,usada_en,reemplazada_en,creada_en')
      .eq('ninera_id', id).order('creada_en', { ascending:false }).limit(1),
    n.user_id ? sb.from('push_subscriptions').select('id').eq('user_id', n.user_id) : Promise.resolve({ data: [] }),
  ]);
  const cont = document.getElementById('vn-app');
  // La ficha se cerró o ya es la de otra niñera (se abrió otra mientras esto cargaba): no se pinta.
  if(!cont || cont.dataset.ninera !== id) return;
  // El perfil completado sale de la fila de ninieras: se muestra aunque falle la lectura del estado.
  const perfil = textoPerfilApp(n);
  const perfilHtml = perfil ? `<div class="helper" style="margin-top:4px;">${escaparHtml(perfil)}</div>` : '';
  if(inv.error || push.error){ cont.innerHTML = `<span>No se pudo cargar el estado de la app</span>${perfilHtml}`; return; }
  const est = estadoAppNinera(n, (inv.data||[])[0] || null, (push.data||[]).length);
  const etiqueta = est.esReset ? 'Link para cambiar la contraseña' : 'Invitar a la app';
  cont.innerHTML = `<span>${escaparHtml(est.texto)}</span> `
    + (est.puedeInvitar
      ? `<button class="smallbtn" onclick="conGuardado(this, ()=>abrirInvitacionApp(${argJs(id)}, ${est.linkVigente}))">${etiqueta}</button>`
      : `<button class="smallbtn" disabled>${etiqueta}</button><div class="helper" style="margin-top:4px;">${escaparHtml(est.motivo)}</div>`)
    + perfilHtml;
}
/* Niñera dada de baja abierta desde Hoy o el push del chat (30/10/2026): la lista (ninierasItems) es
   solo de activas, así que su fila se lee aparte (abrirFichaNineraCuandoCargue, app-shell.js) y queda
   acá, sin entrar a la lista. Todo lo de la ficha la busca con nineraPorId. Se vuelve a leer cada vez
   que se abre y se suelta al guardar "Editar". No se suelta al cerrar el modal: alCerrarModal corre
   también cuando "Editar" (o el paso de la temporada) reemplaza la ficha, y esos necesitan la fila
   para guardar sobre la misma niñera (sin ella, guardar crearía una candidata nueva). */
let nineraFueraDeLista = null;
function nineraPorId(id){
  return ninierasItems.find(x=>x.id===id) || (nineraFueraDeLista && nineraFueraDeLista.id===id ? nineraFueraDeLista : undefined);
}
/* ---- Chat con la niñera en su ficha (fase 1, etapa 3, 30/10/2026) ----
   Debajo de la fila "App". La admin escribe directo en chat_mensajes: la base deja solo de 'admin', a
   una niñera activa con cuenta, y pone el id, la hora y lo leído. Lo de la niñera llega desde su app.
   Mientras la ficha está abierta el hilo tiene su propio canal de Realtime (se quita al cerrarla o al
   abrir otro modal: alCerrarModal, core.js): lo nuevo se suma como nodos, sin tocar lo que se está
   escribiendo, y sin repetir (por id: lo propio también vuelve por Realtime). Sin la migración de la
   etapa 3 (la tabla no existe) la sección no se muestra. */
let chatTablasSinMigrar = null; // null: todavía no se sabe; true: la base no tiene la etapa 3; false: sí
let aperturaChatFicha = 0;      // cada ficha pintada o cerrada suma uno: lo que llega tarde no pinta
let canalChatFicha = null;
let idsChatFicha = new Set();
let chatFichaPorMarcar = null;  // id de la niñera si llegó algo suyo con el panel en segundo plano
let chatFichaEnfocar = null;    // id de la niñera cuya ficha se abre "en el chat" (Hoy, campanita, push)

// "HH:MM" si es de hoy; si no, "dd/mm HH:MM". Siempre en Montevideo, aunque el aparato tenga otra zona.
function momentoChatFicha(ts){
  const d = ts ? new Date(ts) : null;
  if(!d || isNaN(d)) return '';
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_NEGOCIO, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(d);
  const p = t => (partes.find(x=>x.type===t)?.value || '');
  const hora = `${p('hour')}:${p('minute')}`;
  return `${p('year')}-${p('month')}-${p('day')}` === todayISO() ? hora : `${p('day')}/${p('month')} ${hora}`;
}
function asegurarEstilosChat(){
  if(document.getElementById('estilos-chat-ficha')) return;
  const st = document.createElement('style');
  st.id = 'estilos-chat-ficha';
  st.textContent = `
.chatf-hilo{max-height:340px;overflow-y:auto;-webkit-overflow-scrolling:touch;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:8px;}
.chatf-hilo .helper{margin:0;}
.chatf-msg{max-width:85%;width:fit-content;margin:0 0 8px;padding:8px 12px;border-radius:14px;font-size:14px;line-height:1.4;overflow-wrap:anywhere;box-sizing:border-box;}
.chatf-msg:last-child{margin-bottom:0;}
.chatf-msg span{display:block;}
.chatf-msg.ella{margin-right:auto;background:var(--paper);border:1px solid var(--line);border-bottom-left-radius:4px;}
.chatf-msg.equipo{margin-left:auto;background:var(--accent-soft);border-bottom-right-radius:4px;}
.chatf-autor{font-size:12px;font-weight:700;color:var(--accent);margin-bottom:2px;}
.chatf-texto{white-space:pre-wrap;}
.chatf-hora{font-size:11.5px;color:var(--ink-soft);text-align:right;margin-top:2px;}
.chatf-escribir{display:flex;gap:8px;align-items:flex-end;}
.chatf-escribir textarea{flex:1;min-width:0;min-height:48px;max-height:140px;resize:vertical;font-size:16px;}
.chatf-escribir .btn{flex:none;min-height:48px;}
.chat-hoy-fila{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:none;border-bottom:1px solid var(--line);padding:10px 2px;cursor:pointer;font-family:inherit;color:var(--ink);font-size:14px;}
.chat-hoy-fila:last-child{border-bottom:none;}
.chat-hoy-cuerpo{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}
.chat-hoy-ultimo{color:var(--ink-soft);font-size:13px;overflow-wrap:anywhere;}
.chat-hoy-cant{flex:none;min-width:24px;height:24px;border-radius:12px;background:var(--clay);color:#fff;font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 7px;box-sizing:border-box;}
`;
  document.head.appendChild(st);
}
// Pinta la sección en la ficha recién abierta (verNinera). Sin cuenta no hay nada que leer: solo el aviso.
function pintarChatFicha(n){
  const cont = document.getElementById('vn-chat');
  if(!cont || !n) return;
  const apertura = ++aperturaChatFicha;
  idsChatFicha = new Set();
  chatFichaPorMarcar = null;
  alCerrarModal(cerrarChatFicha);
  const enfocar = chatFichaEnfocar === n.id;
  chatFichaEnfocar = null;
  if(chatTablasSinMigrar){ cont.innerHTML = ''; return; }
  asegurarEstilosChat();
  const titulo = '<h2 class="card-section-title" style="margin-top:0;">Chat</h2>';
  if(!n.user_id){
    cont.innerHTML = `${titulo}<div class="helper">Todavía no tiene la app: escribile por WhatsApp.</div>`;
  } else {
    const nombre = (n.nombre||'').trim().split(/\s+/)[0] || 'ella';
    const hilo = '<div id="vn-chat-hilo" class="chatf-hilo" aria-live="polite"><div class="helper chatf-provisorio">Cargando…</div></div>';
    // Dada de baja: la base no deja escribirle; el hilo queda para leer lo que mandó.
    cont.innerHTML = n.activa === false ? `${titulo}${hilo}<div class="helper">Está inactiva: no se le puede escribir por el chat.</div>` : `${titulo}
      ${hilo}
      <div class="chatf-escribir">
        <textarea id="vn-chat-texto" rows="2" maxlength="2000" oninput="guardarBorradorChatFicha(${argJs(n.id)}, this)" placeholder="Escribile a ${escaparHtml(nombre)}" aria-label="Escribile a ${escaparHtml(nombre)}"></textarea>
        <button class="btn primary" onclick="conGuardado(this, ()=>enviarMensajeChatFicha(${argJs(n.id)}))">Enviar</button>
      </div>`;
    const campo = document.getElementById('vn-chat-texto');
    if(campo) campo.value = leerBorrador('chat:'+n.id)?.texto || ''; // lo que quedó sin mandar
    // El canal antes que la lectura: lo que llegue mientras carga no se pierde (el id evita repetirlo).
    abrirCanalChatFicha(n.id, apertura);
    cargarHiloChatFicha(n.id, apertura);
  }
  if(enfocar) cont.scrollIntoView({ block: 'start' });
}
// Al cerrar la ficha o abrir otro modal encima: se quita el canal y lo que siga cargando ya no pinta.
function cerrarChatFicha(){
  aperturaChatFicha++;
  chatFichaPorMarcar = null;
  const canal = canalChatFicha;
  canalChatFicha = null;
  if(canal) sb.removeChannel(canal).catch(e=>console.error('[chat] al quitar el canal', e));
}
function abrirCanalChatFicha(id, apertura){
  // Un nombre por apertura: con el mismo, supabase-js devolvería el canal anterior si todavía se está yendo.
  canalChatFicha = sb.channel(`chat-ficha-${id}-${apertura}`)
    .on('postgres_changes', { event:'INSERT', schema:'public', table:'chat_mensajes', filter:`ninera_id=eq.${id}` }, payload=>{
      if(apertura !== aperturaChatFicha) return;
      const m = payload && payload.new;
      if(!agregarMensajesChatFicha([m]) || m.de !== 'ninera') return;
      // Lo de ella con la ficha abierta y a la vista ya está leído; en segundo plano, al volver.
      if(document.visibilityState === 'visible') marcarChatFichaLeido(id);
      else chatFichaPorMarcar = id;
    })
    .subscribe();
}
async function cargarHiloChatFicha(id, apertura){
  const { data, error } = await sb.from('chat_mensajes').select('id,de,autor,texto,creado_en,leido_admin_en')
    .eq('ninera_id', id).order('creado_en', { ascending:false }).limit(200);
  if(apertura !== aperturaChatFicha) return;
  const hilo = document.getElementById('vn-chat-hilo');
  if(!hilo) return;
  if(error){
    if(esFaltaTabla(error)){
      chatTablasSinMigrar = true;
      cerrarChatFicha();
      const cont = document.getElementById('vn-chat');
      if(cont) cont.innerHTML = '';
      return;
    }
    hilo.querySelectorAll('.chatf-provisorio, .chatf-falla').forEach(x=>x.remove());
    hilo.insertAdjacentHTML('afterbegin', `<div class="helper chatf-falla">No se pudo cargar el chat. Revisá la conexión. <button class="smallbtn" onclick="reintentarHiloChatFicha(${argJs(id)})">Reintentar</button></div>`);
    return;
  }
  chatTablasSinMigrar = false;
  hilo.querySelectorAll('.chatf-provisorio, .chatf-falla').forEach(x=>x.remove());
  const filas = (data||[]).slice().reverse();
  agregarMensajesChatFicha(filas, { bajar:true });
  if(!hilo.querySelector('.chatf-msg')) hilo.insertAdjacentHTML('afterbegin', '<div class="helper chatf-provisorio">Todavía no hay mensajes.</div>');
  // Recién cuando se ven: si no cargó, siguen sin leer (en Hoy y en la campanita).
  if(filas.some(m=>m.de==='ninera' && !m.leido_admin_en)) marcarChatFichaLeido(id);
}
function reintentarHiloChatFicha(id){
  const hilo = document.getElementById('vn-chat-hilo');
  if(!hilo) return;
  hilo.querySelectorAll('.chatf-falla').forEach(x=>x.remove());
  if(!hilo.querySelector('.chatf-msg')) hilo.insertAdjacentHTML('afterbegin', '<div class="helper chatf-provisorio">Cargando…</div>');
  return cargarHiloChatFicha(id, aperturaChatFicha);
}
// Un mensaje: los de ella a la izquierda; los del equipo a la derecha, con quién escribió. El texto
// tal cual, escapado; los renglones los respeta el CSS (white-space: pre-wrap), sin <br> armados.
function htmlMensajeChatFicha(m){
  const deElla = m.de === 'ninera';
  return `<div class="chatf-msg ${deElla ? 'ella' : 'equipo'}" data-t="${Date.parse(m.creado_en) || 0}">${
    deElla ? '' : `<span class="chatf-autor">${escaparHtml(m.autor || 'Equipo')}</span>`
  }<span class="chatf-texto">${escaparHtml(m.texto)}</span><span class="chatf-hora">${escaparHtml(momentoChatFicha(m.creado_en))}</span></div>`;
}
// Suma al hilo los que todavía no están, cada uno en su lugar por la hora, sin tocar el campo de texto.
// Baja al último si se pide (al abrir, al mandar) o si ya estaba abajo. Devuelve cuántos sumó.
function agregarMensajesChatFicha(filas, { bajar = false } = {}){
  const hilo = document.getElementById('vn-chat-hilo');
  if(!hilo) return 0;
  const estabaAbajo = hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 60;
  let nuevos = 0;
  for(const m of filas){
    if(!m || !m.id || idsChatFicha.has(m.id)) continue;
    idsChatFicha.add(m.id);
    const molde = document.createElement('div');
    molde.innerHTML = htmlMensajeChatFicha(m);
    const el = molde.firstElementChild;
    const t = Number(el.dataset.t);
    const siguiente = Array.from(hilo.querySelectorAll('.chatf-msg')).find(x=>Number(x.dataset.t) > t);
    hilo.insertBefore(el, siguiente || null);
    nuevos++;
  }
  if(nuevos){
    hilo.querySelectorAll('.chatf-provisorio').forEach(x=>x.remove());
    if(bajar || estabaAbajo) hilo.scrollTop = hilo.scrollHeight;
  }
  return nuevos;
}
// Marca leídos todos los de ella que falten. Si falla no se avisa: siguen en Hoy y en la campanita
// hasta la próxima vez que se abra la ficha. Después la campanita se pone al día (el aviso sale).
async function marcarChatFichaLeido(id){
  const { error } = await sb.from('chat_mensajes').update({ leido_admin_en: new Date().toISOString() })
    .eq('ninera_id', id).eq('de', 'ninera').is('leido_admin_en', null);
  if(!error) cargarNotificaciones();
}
document.addEventListener('visibilitychange', ()=>{
  if(document.visibilityState !== 'visible' || !chatFichaPorMarcar) return;
  const id = chatFichaPorMarcar;
  chatFichaPorMarcar = null;
  if(document.getElementById('vn-chat-hilo')) marcarChatFichaLeido(id);
});
// Lo escrito y sin mandar queda en el dispositivo (27/12/2026): cerrar la ficha lo perdía.
function guardarBorradorChatFicha(id, campo){
  const clave = 'chat:'+id;
  if(!campo.value.trim()){ borrarBorrador(clave); return; }
  programarBorrador(clave, ()=>({ texto: campo.value }));
}
function campoChatFichaDe(id){
  const campo = document.getElementById('vn-chat-texto');
  return campo && document.getElementById('vn-chat')?.dataset.ninera === String(id) ? campo : null;
}
// "Enviar": el texto sin los blancos de alrededor. Si falla, el aviso y el texto vuelve al cuadro para reintentar;
// nunca un mensaje en el hilo que la base no devolvió.
async function enviarMensajeChatFicha(id){
  const campo = document.getElementById('vn-chat-texto');
  if(!campo) return;
  const escrito = campo.value;
  const texto = escrito.trim();
  if(!texto){ campo.focus(); return; }
  const apertura = aperturaChatFicha; // la ficha desde la que se manda
  // El cuadro se vacía al mandar (27/12/2026): lo que se escriba mientras tanto, acá o con la ficha reabierta, es otro
  // mensaje. Si falla, vuelve adelante de eso.
  campo.value = '';
  borrarBorrador('chat:'+id);
  const { data, error, status } = await sb.from('chat_mensajes')
    .insert({ ninera_id: id, de: 'admin', autor: nombreUsuario(), texto })
    .select('id,de,autor,texto,creado_en').single();
  if(error || !data){
    // Sin respuesta de la base (status 0) es la conexión: no se muestra el "TypeError: Failed to fetch".
    const motivo = !error ? 'la base no devolvió el mensaje.'
      : !status ? 'revisá la conexión e intentá de nuevo.'
      : error.code === '42501' ? 'ya no tiene la app activa. Escribile por WhatsApp.'
      : error.code === '23514' ? 'es muy largo o está vacío.'
      : motivoError(error);
    toast('No se pudo enviar el mensaje: ' + motivo, 'bad');
    guardarBorradoresPendientes();
    const abierto = campoChatFichaDe(id);
    const despues = (abierto ? abierto.value : leerBorrador('chat:'+id)?.texto) || '';
    const junto = despues.trim() ? `${escrito}\n${despues}` : escrito;
    if(abierto) abierto.value = junto;
    escribirBorrador('chat:'+id, { texto: junto });
    return;
  }
  // Se cerró la ficha (o se abrió la de otra niñera) mientras se mandaba: el mensaje se guardó, pero no
  // va en el hilo que está a la vista ni se toca lo que se escribe ahí.
  if(apertura !== aperturaChatFicha || !document.getElementById('vn-chat-hilo')){
    toast(`Mensaje enviado a ${(nineraPorId(id)||{}).nombre || 'la niñera'}.`);
    return;
  }
  agregarMensajesChatFicha([data], { bajar:true });
}
const ERRORES_INVITACION = {
  ninera_inactiva: 'la niñera está inactiva',
  celular_invalido: 'el celular no es válido',
  no_autorizada: 'tu cuenta no tiene permiso',
  ninera_no_encontrada: 'no se encontró la niñera',
  // De una familia (28/12/2026).
  cuenta_inactiva: 'ya no puede entrar a la app. Dale acceso de nuevo.',
  cuenta_no_encontrada: 'ya no está en la app de esta familia.',
};
// Sin respuesta de la base (status 0) es la conexión: no se muestra el "TypeError: Failed to fetch".
function motivoInvitacion(error, status){
  return !error ? 'la base no devolvió el link'
    : !status ? 'revisá la conexión e intentá de nuevo.'
    : (ERRORES_INVITACION[error.message] || motivoError(error));
}
function valeInvitacion(venceEn){
  const dias = Math.max(1, Math.round((new Date(venceEn).getTime() - Date.now()) / 86400000)) || 7;
  return `Vale por ${dias} ${dias===1 ? 'día' : 'días'}.`;
}
let invitacionAppMensaje = '';
// Celular repetido (26/10/2026): la cuenta es una por celular (el mail sintético sale de él), así que
// una segunda ficha con el mismo celular no puede tener cuenta: Auth la rechaza con email_exists y la
// niñera ve un error genérico. Se controla antes de invitar, contra TODAS las fichas (también las
// inactivas, que cargarNinieras no trae; son unas 100 filas, una sola lectura). Devuelve las otras
// fichas con ese celular, o null si no se pudo leer.
async function fichasConMismoCelular(id, telefono){
  const { data, error } = await sb.from('ninieras').select('id,nombre,telefono,activa');
  if(error || !Array.isArray(data)) return null;
  const propio = normalizarCelular((data.find(x=>x.id===id) || {}).telefono ?? telefono);
  if(!propio) return [];
  return data.filter(x=>x.id!==id && normalizarCelular(x.telefono)===propio);
}
async function abrirInvitacionApp(id, linkVigente=false){
  const n = nineraPorId(id);
  if(!n) return;
  // Nunca se invita sin saber si el celular está repetido: si la lectura falla, no se crea el link.
  const repetidas = await fichasConMismoCelular(id, n.telefono);
  if(!repetidas){ toast('No se pudo verificar el celular: revisá la conexión e intentá de nuevo.', 'bad'); return; }
  // En la fila "App" y no en un toast: hay que leer el nombre e ir a corregir una de las dos fichas.
  const cont = document.getElementById('vn-app');
  cont?.querySelector('.app-celular-repetido')?.remove();
  if(repetidas.length){
    const lista = repetidas.map(x=>`${(x.nombre||'').trim() || 'Sin nombre'} (${x.activa ? 'activa' : 'inactiva'})`).join(', ');
    const aviso = `Otra ficha tiene el mismo celular: ${lista}. Corregí el celular en una de las dos antes de invitar.`;
    if(cont && cont.dataset.ninera === id) cont.insertAdjacentHTML('beforeend', `<div class="warnbox app-celular-repetido" style="margin-top:8px;">${escaparHtml(aviso)}</div>`);
    else toast(aviso, 'bad'); // toast usa textContent: no hace falta escapar
    return;
  }
  // Cada link nuevo invalida el anterior: si ya le mandaron uno que todavía sirve, se pregunta antes.
  if(linkVigente && !(await confirmarAccion('Ya tiene un link vigente, que deja de servir si creás otro. ¿Crear otro?', 'Crear otro link'))) return;
  const { data, error, status } = await sb.rpc('crear_invitacion_ninera', { p_ninera_id: id });
  const fila = Array.isArray(data) ? data[0] : data;
  if(error || !fila || !fila.token){
    toast('No se pudo crear el link: ' + motivoInvitacion(error, status), 'bad');
    return;
  }
  const link = `${new URL('ninera/', location.href).href}?i=${encodeURIComponent(fila.token)}`;
  const nombre = (n.nombre||'').trim().split(/\s+/)[0];
  const vale = valeInvitacion(fila.vence_en);
  // Textos de docs/fase1/textos.md, sección 2 (a la niñera, en "tú").
  invitacionAppMensaje = fila.es_reset
    ? `¡Hola ${nombre}! Con este link puedes crear una contraseña nueva: ${link}. ${vale}`
    : `¡Hola ${nombre}! Desde ahora los pedidos de Parents' Break te van a llegar por nuestra app. Haz click aquí para crear tu usuario y contraseña: ${link}. ${vale}`;
  mostrarInvitacionApp(fila.es_reset, nombre, n.telefono);
  cargarEstadoAppNinera(id);
}
// Muestra invitacionAppMensaje para mandarlo, a una niñera o a una familia (familias.js).
function mostrarInvitacionApp(esReset, nombre, telefono){
  const titulo = esReset ? 'Link para cambiar la contraseña' : 'Invitar a la app';
  cerrarInvitacionApp();
  // Va en un modal aparte, encima de la ficha: al cerrarlo la ficha sigue ahí, con la fila "App" al día.
  const overlay = document.createElement('div');
  overlay.className = 'confirmoverlay';
  overlay.id = 'invitar-overlay';
  overlay.innerHTML = `
    <div class="confirmbox wide" role="dialog" aria-label="${titulo}">
      <h2 style="margin:0 0 4px;">${titulo}</h2>
      <div class="helper" style="margin:0 0 12px;">Mandale este mensaje a ${escaparHtml(nombre)} por WhatsApp. El link sirve una sola vez.</div>
      <div id="invitar-mensaje" style="white-space:pre-wrap;overflow-wrap:anywhere;background:var(--accent-soft);border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.5;">${escaparHtml(invitacionAppMensaje)}</div>
      <div class="confirmbtns" style="flex-wrap:wrap;margin-top:14px;">
        <button class="btn ghost" onclick="cerrarInvitacionApp()">Cerrar</button>
        <button class="btn" onclick="copiarMensajeInvitacion()">Copiar mensaje</button>
        <a class="btn primary" href="${urlSegura(waLink(telefono, invitacionAppMensaje))}" target="_blank" rel="noopener">Abrir WhatsApp</a>
      </div>
    </div>`;
  overlay.addEventListener('click', e=>{ if(e.target===overlay) cerrarInvitacionApp(); });
  document.body.appendChild(overlay);
  requestAnimationFrame(()=>overlay.classList.add('show'));
}
async function copiarMensajeInvitacion(){
  await copiarAlPortapapeles(invitacionAppMensaje, 'Mensaje copiado. Pegalo en WhatsApp.');
  // Sin portapapeles, copiarAlPortapapeles pone el texto en el modal de abajo: se cierra este para verlo.
  if(document.getElementById('copiar-a-mano')) cerrarInvitacionApp();
}
function cerrarInvitacionApp(){
  const o = document.getElementById('invitar-overlay');
  if(!o) return;
  o.classList.remove('show');
  o.id = '';
  setTimeout(()=>o.remove(), 180);
}
let nineraHistItems = [];
function renderNineraHistorial(id){
  const cont = document.getElementById('vn-historial');
  if(!cont) return;
  const famF = document.getElementById('vn-familia')?.value||'';
  const periodo = parseInt(document.getElementById('vn-periodo')?.value||'0');
  let items = nineraHistItems.slice();
  if(famF) items = items.filter(s=>normaliza(s.familia_nombre)===famF);
  if(periodo>0){
    const limiteISO = sumarDiasISO(todayISO(), -periodo);
    items = items.filter(s=>s.fecha && s.fecha >= limiteISO);
  }
  if(!items.length){ cont.innerHTML = '<div class="empty">No hay sittings registrados con estos filtros.</div>'; return; }
  const totalPago = items.reduce((s,r)=>s+(Number(r.pago_ninera)||0),0);
  cont.innerHTML = `
    <div class="helper" style="margin:8px 0;">${items.length} registro(s) · total pagado a la niñera: $${totalPago.toLocaleString('es-UY')}</div>
    <div class="tablewrap"><table class="asigtable"><thead><tr><th>Fecha</th><th>Familia</th><th>Cobro</th><th>Pago</th></tr></thead>
    <tbody>${items.map(r=>{
      const fechaFmt = r.fecha ? new Date(r.fecha+'T00:00:00').toLocaleDateString('es-UY',{day:'2-digit',month:'short'}) : '—';
      return `<tr><td>${fechaFmt}</td><td>${escaparHtml(r.familia_nombre)}</td><td>${plataFin(r.cobro_familia)}</td><td>${plataFin(r.pago_ninera)}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}
/* Alta directa de una niñera (05/10/2026, E5). Antes la única forma era pasar por toda la
   entrevista de RR.HH. (o crearla al vuelo desde un sitting). Nombre y celular son obligatorios
   (el celular, salvo que solo haga traslados; 27/10/2026); lo demás se puede completar después
   con "Editar". */
function abrirModalNuevaNinera(){
  abrirModal(`
    <h2 style="margin:0 0 6px;">Nueva niñera</h2>
    <div class="helper" style="margin-bottom:14px;">Nombre y celular son obligatorios (el celular, salvo que solo haga traslados). Lo demás (foto, fecha de nacimiento, temporada, categorías) se completa después desde "Editar".</div>
    <div class="grid2">
      <div class="field"><label>Nombre</label><input type="text" id="nn-nombre" autocomplete="off"></div>
      <div class="field"><label>Celular</label><input type="tel" id="nn-telefono"></div>
      <div class="field"><label>Tipo</label><select id="nn-tipo"><option>Niñera</option><option>Traslados</option><option>Ambas</option></select></div>
    </div>
    ${checklistZonas('nn', '', 'Zonas (opcional)')}
    ${htmlCuentasBancarias('nn', [])}
    <div class="field"><label>Notas (opcional)</label><textarea id="nn-notas"></textarea></div>
    <div class="confirmbtns">
      <button class="btn ghost" onclick="cerrarModal()">Cancelar</button>
      <button class="btn primary" onclick="conGuardado(this, ()=>addNinera())">Agregar niñera</button>
    </div>`);
  setTimeout(()=>document.getElementById('nn-nombre')?.focus(), 30);
  protegerModal('ninera:nueva');
}
async function addNinera(){
  const nombre = document.getElementById('nn-nombre').value.trim().replace(/\s+/g, ' ');
  if(!nombre){ toast('Falta el nombre.', 'bad'); return; }
  const telefono = document.getElementById('nn-telefono').value.trim();
  const tipo = document.getElementById('nn-tipo').value || 'Niñera';
  const problemaCel = problemaCelularNinera(telefono, tipo);
  if(problemaCel){ toast(problemaCel, 'bad'); document.getElementById('nn-telefono').focus(); return; }
  if(!(await confirmarNombreNuevo(nombre, ninierasItems||[], 'niñera'))) return;
  const notas = document.getElementById('nn-notas').value.trim();
  const ninera = {
    nombre,
    telefono: telefono || null,
    tipo,
    zona: leerZonasChecklist('nn') || null,
    cuenta_bancaria: leerCuentasBancarias('nn'),
    notas: notas || null,
    activa: true,
  };
  const { error } = await sb.from('ninieras').insert(ninera);
  if(error){ toast('No se pudo agregar: '+motivoError(error), 'bad'); return; }
  cerrarModal();
  toast(`${nombre} ya está en Niñeras.`);
  await cargarNinieras();
}
function editarNinera(id){
  const n = nineraPorId(id);
  // Si le falta la temporada, se pide antes de la edición normal (con "Omitir por ahora").
  // 31/10/2026: la niñera con app la carga ella, el panel no se la pide.
  if(n && !n.user_id && estadoTemporada(n)!=='ok' && !ninTempOmitidas.has(id) && gruposParaEditor(n).length){
    abrirPasoTemporada(id);
    return;
  }
  const tipos = ['Niñera','Traslados','Ambas'];
  ninEditCandidataCache = datosFichaCandidata(n.candidatas);
  registrarRenderizadorZona('ed', ()=>editarNinera(id));
  abrirModal(`
    <h2 style="margin:0 0 12px;">Editar a ${escaparHtml(n.nombre)}</h2>
    ${htmlCambioTelefono(n)}
    <div style="margin-bottom:14px;">
      <div id="ed-foto-preview" style="width:100%;height:160px;border-radius:12px;background:var(--bg);border:1px dashed var(--line);display:flex;align-items:center;justify-content:center;overflow:hidden;font-size:12px;color:var(--ink-soft);">
        ${n.foto?`<img src="${urlSegura(n.foto)}" style="width:100%;height:100%;object-fit:cover;">`:'sin foto'}
      </div>
      <div style="display:flex;gap:10px;align-items:center;margin-top:8px;flex-wrap:wrap;">
        <input type="file" accept="image/*" id="ed-foto-input" style="font-size:12px;" onchange="subirFotoNinera(this)">
        <button class="smallbtn" type="button" onclick="quitarFotoNinera()">Quitar foto</button>
      </div>
      <div id="ed-foto-status" class="helper" style="margin:2px 0 0;"></div>
    </div>
    <div class="grid2">
      <div class="field"><label>Nombre</label><input type="text" id="ed-nombre" value="${escaparHtml(n.nombre)}"></div>
      <div class="field"><label>Celular</label><input type="tel" id="ed-telefono" value="${escaparHtml(n.telefono)}"></div>
      <div class="field"><label>Tipo</label><select id="ed-tipo">${tipos.map(t=>`<option ${n.tipo===t?'selected':''}>${t}</option>`).join('')}</select></div>
    </div>
    ${htmlCuentasBancarias('ed', n.cuenta_bancaria)}
    ${checklistZonas('ed', n.zona)}
    ${htmlBarriosMarcados(n.zona, n.barrios)}
    ${gruposParaEditor(n).length ? `
    <div class="field">
      <label>Temporada de verano</label>
      <div class="helper" style="margin:0 0 4px;">Quincenas en que está en Punta del Este. Tocá el mes para marcarlo entero. Lo que no esté marcado cuenta como que está en Montevideo o Canelones.${temporadaCargada(n)?` Última actualización: ${textoFuenteTemporada(n)}.`:''}</div>
      ${htmlEditorTemporada('ed-temp', gruposParaEditor(n), n.temporada)}
      <span data-temp-guardar="ed-temp" style="display:none;"></span>
      <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">
        <button type="button" class="smallbtn" onclick="setTodasQuincenas('ed-temp', true)">Todo el año</button>
        <button type="button" class="smallbtn" onclick="setTodasQuincenas('ed-temp', false)">No va</button>
      </div>
    </div>` : ''}
    <div class="field"><label>Notas</label><textarea id="ed-notas">${escaparHtml(n.notas)}</textarea></div>
    <div class="field">
      <label>Fecha de nacimiento</label>
      <input type="date" id="ed-fecha-nac" value="${escaparHtml(n.candidatas && n.candidatas.fecha_nacimiento)}" oninput="pintarEdadFicha()" onchange="ocultarEdadViejaSiHayFecha(this)">
      <div id="ed-edad" aria-live="polite" style="margin-top:6px;font-weight:600;">${textoEdadNacimiento(n.candidatas?.fecha_nacimiento)}</div>
      <div class="helper" style="margin:4px 0 0;">Con esto cargado, la edad se calcula sola en todos lados (ficha y CV) — no vuelve a quedar vieja.</div>
    </div>
    <div id="ed-extra-fields"></div>
    <button class="btn" type="button" style="width:100%;margin-top:10px;" onclick="abrirSelectorCategoriaNinera()">+ Agregar categorías</button>
    <div class="confirmbtns" style="margin-top:18px;">
      <button class="btn ghost" onclick="cerrarModal()">Cancelar</button>
      <button class="btn primary" onclick="conGuardado(this, ()=>guardarEdicionNinera(${argJs(id)}))">Guardar</button>
    </div>`);
  ninFotoUrlPendiente = n.foto || null;
  // precargar los campos de categorías que ya tenían datos cargados —
  // si no se hace esto, al reabrir "Editar" los campos con dato quedaban
  // invisibles (solo se veían en "Ver ficha") y no había forma de corregirlos
  // La fecha de nacimiento tiene su calendario propio arriba: no va también como categoría de
  // texto (21/10/2026, aparecía dos veces, "2005-07-05" debajo del calendario).
  FICHA_CAMPOS.forEach(f=>{
    if(!['nombre','apellido','telefono','zona','fecha_nacimiento'].includes(f.key) && ninEditCandidataCache[f.key]){
      agregarCampoExtraNinera(f.key);
    }
  });
  // Si ya tenía fecha de nacimiento real cargada de antes, la fila de "Edad (texto viejo)"
  // que se acaba de precargar arriba tampoco hace falta -- se saca también acá, no solo
  // cuando la fecha se carga recién en este momento (ver ocultarEdadViejaSiHayFecha).
  if(ninEditCandidataCache.fecha_nacimiento){
    const filaEdad = document.querySelector('#ed-extra-fields [data-campo="edad"]');
    if(filaEdad) filaEdad.closest('.field').remove();
  }
  ninEditAntes = { id, fila: {...n}, form: leerFormularioNinera() };
  protegerModal('ninera:'+id, { conAlAbrir: true, propios: PROPIOS_FICHA_NINERA }); // borrador y aviso antes de cerrar con cambios (21/10/2026)
}
// Lo de la ficha que no es un campo común, para el borrador (27/12/2026): foto, temporada y categorías extra.
const PROPIOS_FICHA_NINERA = {
  leer(){
    const extra = key => document.querySelector(`#ed-extra-fields [data-campo="${key}"]`);
    return {
      foto: ninFotoUrlPendiente,
      // `tocada` aparte: "No va" sobre una temporada sin cargar no cambia ninguna quincena, y es una respuesta.
      temporada: { tocada: document.querySelector('[data-temp-guardar="ed-temp"]')?.dataset.tocado==='1', quincenas: leerEditorTemporada('ed-temp') },
      ...Object.fromEntries(FICHA_CAMPOS.map(f=>['extra:'+f.key, extra(f.key)?.value ?? null])), // null: no está agregada
    };
  },
  poner(valores){
    Object.entries(valores).forEach(([id, valor])=>{
      if(id==='foto') ponerFotoNinera(valor);
      else if(id==='temporada') ponerEditorTemporada('ed-temp', valor.quincenas);
      else {
        const key = id.slice('extra:'.length);
        if(valor!==null) agregarCampoExtraNinera(key);
        const campo = document.querySelector(`#ed-extra-fields [data-campo="${key}"]`);
        if(valor===null) campo?.closest('.field').remove();
        else if(campo) campo.value = valor;
      }
    });
  },
  nombrar(id, valor){
    if(id==='foto') return ['Foto', valor ? 'otra foto' : 'sin foto'];
    if(id==='temporada') return ['Temporada de verano', textoQuincenas([...new Set(Object.values(valor.quincenas).flat())].sort((a,b)=>a-b))];
    return [FICHA_CAMPOS.find(f=>'extra:'+f.key===id)?.label || 'un dato', valor];
  },
};
// Cómo estaban la ficha y el formulario al abrir "Editar": al guardar se manda solo lo que cambió la admin.
let ninEditAntes = null;
function leerFormularioNinera(){
  return {
    nombre: document.getElementById('ed-nombre').value,
    telefono: document.getElementById('ed-telefono').value.trim() || null,
    zona: textoZonas(leerZonasChecklist('ed')), // igual si las casillas todavía están cargando
    tipo: document.getElementById('ed-tipo').value,
    foto: ninFotoUrlPendiente,
    cuenta_bancaria: leerCuentasBancarias('ed'),
    notas: document.getElementById('ed-notas').value,
  };
}
// Al cargar una fecha de nacimiento real, la fila de "Edad (texto viejo)" ya no aporta nada
// -- se saca de la vista al toque (el guardado también la limpia en la base, más abajo).
function ocultarEdadViejaSiHayFecha(inputFecha){
  if(!inputFecha.value) return;
  const filaEdad = document.querySelector('#ed-extra-fields [data-campo="edad"]');
  if(filaEdad) filaEdad.closest('.field').remove();
}
// La edad debajo de la fecha, para no sacar la cuenta al armar el perfil (Delfina, 29/12/2026).
function pintarEdadFicha(){
  document.getElementById('ed-edad').textContent = textoEdadNacimiento(document.getElementById('ed-fecha-nac').value);
}
function ponerFotoNinera(url){
  ninFotoUrlPendiente = url || null;
  const vista = document.getElementById('ed-foto-preview');
  vista.innerHTML = url ? `<img src="${urlSegura(url)}" style="width:100%;height:100%;object-fit:cover;">` : 'sin foto';
  avisarCambioFormulario(vista);
}
function quitarFotoNinera(){
  ponerFotoNinera(null);
  const input = document.getElementById('ed-foto-input');
  if(input) input.value = '';
}
let ninEditCandidataCache = {};
function abrirSelectorCategoriaNinera(){
  const yaAgregadas = new Set([...document.querySelectorAll('#ed-extra-fields [data-campo]')].map(el=>el.dataset.campo));
  // "edad" no se ofrece más para agregar -- el campo correcto para cargar el cumpleaños es
  // la fecha de nacimiento (más abajo, con calendario). Si una niñera ya tenía texto viejo
  // ahí, sigue precargado y editable (ver el forEach de arriba) -- esto solo saca la opción
  // para las que no tienen nada, así no se vuelve a usar el campo de texto libre.
  const disponibles = FICHA_CAMPOS.filter(f=>!['nombre','apellido','telefono','zona','edad','fecha_nacimiento'].includes(f.key) && !yaAgregadas.has(f.key));
  const seleccionadas = new Set();
  const overlay = document.createElement('div');
  overlay.className = 'confirmoverlay';
  overlay.innerHTML = `
    <div class="confirmbox" style="max-width:480px;max-height:78vh;overflow-y:auto;text-align:left;">
      <h2 style="margin:0 0 4px;">Agregar categorías</h2>
      <div class="helper" style="margin:0 0 14px;">Elegí las que quieras agregar a la ficha.</div>
      <div id="cat-picker-list" style="display:flex;flex-direction:column;gap:6px;"></div>
      <div class="confirmbtns" style="margin-top:16px;">
        <button class="btn ghost" id="cat-picker-cancelar">Cancelar</button>
        <button class="btn primary" id="cat-picker-confirmar">Confirmar</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(()=>overlay.classList.add('show'));
  const lista = overlay.querySelector('#cat-picker-list');
  if(!disponibles.length){
    lista.innerHTML = '<div class="helper" style="margin:0;">Ya agregaste todas las categorías disponibles.</div>';
  }
  disponibles.forEach(f=>{
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border:1px solid var(--line);border-radius:8px;cursor:pointer;';
    row.innerHTML = `<span style="font-size:13px;">${f.label}${ninEditCandidataCache[f.key]?' <span class="helper" style="margin:0;">(con dato)</span>':''}</span><span data-marca style="font-size:12px;font-weight:600;color:var(--accent);">+</span>`;
    row.addEventListener('click', ()=>{
      if(seleccionadas.has(f.key)){
        seleccionadas.delete(f.key);
        row.style.background = '';
        row.querySelector('[data-marca]').textContent = '+';
      } else {
        seleccionadas.add(f.key);
        row.style.background = 'var(--accent-soft)';
        row.querySelector('[data-marca]').textContent = 'agregada';
      }
    });
    lista.appendChild(row);
  });
  function cerrar(){ overlay.classList.remove('show'); setTimeout(()=>overlay.remove(), 180); }
  overlay.addEventListener('click', e=>{ if(e.target===overlay) cerrar(); });
  overlay.querySelector('#cat-picker-cancelar').addEventListener('click', cerrar);
  overlay.querySelector('#cat-picker-confirmar').addEventListener('click', ()=>{
    seleccionadas.forEach(key=>agregarCampoExtraNinera(key));
    cerrar();
  });
}
function agregarCampoExtraNinera(key){
  const campo = FICHA_CAMPOS.find(f=>f.key===key);
  if(!campo) return;
  const cont = document.getElementById('ed-extra-fields');
  if(cont.querySelector(`[data-campo="${key}"]`)) return; // ya está agregado
  const row = document.createElement('div');
  row.className = 'field';
  row.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <label style="margin:0;">${campo.label}</label>
      <button type="button" title="Quitar esta categoría" aria-label="Quitar esta categoría" onclick="quitarCampoExtraNinera(this)" style="width:20px;height:20px;border-radius:50%;border:none;background:var(--bad);color:#fff;font-size:15px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;flex-shrink:0;">−</button>
    </div>
    <textarea data-campo="${key}" rows="2">${escaparHtml(ninEditCandidataCache[key])}</textarea>`;
  cont.appendChild(row);
  avisarCambioFormulario(cont);
}
function quitarCampoExtraNinera(btn){
  btn.closest('.field').remove();
  avisarCambioFormulario(document.getElementById('ed-extra-fields'));
}
async function subirFotoNinera(input){
  const original = input.files[0];
  if(!original) return;
  const status = document.getElementById('ed-foto-status');
  status.textContent = 'Subiendo...';
  const file = await achicarFoto(original);
  const path = `ninera-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g,'_')}`;
  const { error } = await sb.storage.from('ninieras-fotos').upload(path, file, { upsert:true, contentType: file.type || undefined });
  // La ficha se cerró, o ya es la de otra, mientras subía: la foto no es de la que está en pantalla.
  if(!input.isConnected) return;
  if(error){ status.textContent = 'Error al subir: '+motivoError(error); return; }
  const { data:pub } = sb.storage.from('ninieras-fotos').getPublicUrl(path);
  ponerFotoNinera(pub.publicUrl);
  status.textContent = 'Foto lista.';
}
let ninFotoUrlPendiente = null;
/* ---- Foto propuesta por la niñera (fase 1, etapa 2, 27/10/2026) ----
   La foto que la niñera sube desde su app NO reemplaza la del CV (la ven las madres): queda en el
   bucket privado 'ninieras-privado' (fotos/<id>/propuesta.jpg) y una admin la usa o la descarta
   desde la ficha. Con la base sin migrar la fila no trae foto_propuesta_ruta: no hay bloque. */
function htmlFotoPropuesta(n){
  if(!n || !n.foto_propuesta_ruta) return '';
  const cuando = n.foto_propuesta_en ? ` el ${fechaCortaApp(n.foto_propuesta_en)}` : '';
  return `
    <div id="vn-foto-propuesta" style="background:var(--accent-soft);border-radius:12px;padding:12px 14px;margin:0 0 12px;max-width:100%;box-sizing:border-box;">
      <div style="font-weight:600;font-size:13px;padding-right:36px;">Foto propuesta por la niñera${cuando}</div>
      <div id="vn-foto-propuesta-img" data-ninera="${escaparHtml(n.id)}" style="margin:8px 0;font-size:13px;">Cargando…</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn ghost" style="padding:7px 14px;font-size:12.5px;" onclick="conGuardado(this, ()=>descartarFotoPropuesta(${argJs(n.id)}, ${argJs(n.foto_propuesta_en)}))">Descartar</button>
        <button class="btn primary" style="padding:7px 14px;font-size:12.5px;" onclick="conGuardado(this, ()=>aprobarFotoPropuesta(${argJs(n.id)}, ${argJs(n.foto_propuesta_en)}))">Usar como foto del CV</button>
      </div>
    </div>`;
}
// El bucket es privado: la imagen se ve con una URL firmada por 10 minutos (lo que dura mirar la ficha).
async function cargarFotoPropuesta(id, ruta){
  let url = null;
  try {
    const { data, error } = await sb.storage.from('ninieras-privado').createSignedUrl(ruta, 600);
    if(!error) url = data?.signedUrl || null;
  } catch(e){ url = null; }
  const cont = document.getElementById('vn-foto-propuesta-img');
  // La ficha se cerró o ya es la de otra niñera: no se pinta.
  if(!cont || cont.dataset.ninera !== id) return;
  if(!url){ cont.textContent = 'No se pudo mostrar la foto'; return; }
  cont.innerHTML = `<img src="${urlSegura(url)}" alt="Foto propuesta" style="width:96px;height:96px;border-radius:50%;object-fit:cover;cursor:zoom-in;" onclick="abrirLightboxFoto(this.src, 'Foto propuesta')" onerror="this.parentElement.textContent='No se pudo mostrar la foto'">`;
}
// La niñera puede mandar otra foto (misma ruta, upsert) mientras la admin mira la ficha: el update
// va con la condición de foto_propuesta_en tal como se pintó (`antes`), como las marcas que dos
// admins pueden cambiar a la vez. Devuelve 'ok', 'cambio' (no se actualizó ninguna fila: la foto
// ya es otra) o 'error' (ya avisado, como sbGuardar).
async function guardarSiFotoPropuestaNoCambio(id, antes, cambios, queCosa){
  try {
    let q = sb.from('ninieras').update(cambios).eq('id', id);
    q = antes == null ? q.is('foto_propuesta_en', null) : q.eq('foto_propuesta_en', antes);
    const { data, error } = await q.select('id');
    if(error){
      console.error('[Supabase] al guardar', queCosa, error);
      toast(`No se pudo guardar ${queCosa}: ${motivoError(error)}`, 'bad');
      return 'error';
    }
    return (data || []).length ? 'ok' : 'cambio';
  } catch(e){
    console.error('[Supabase] al guardar', queCosa, e);
    toast(`No se pudo guardar ${queCosa}. Revisá tu conexión.`, 'bad');
    return 'error';
  }
}
// Relee solo las columnas de la foto (no toda la lista) y repinta: la ficha muestra lo que hay ahora.
async function avisarFotoPropuestaCambiada(id){
  toast('La niñera mandó otra foto mientras la mirabas. Volvé a abrir la ficha.', 'bad');
  const n = nineraPorId(id);
  if(!n) return;
  const { data, error } = await sb.from('ninieras').select('foto,foto_propuesta_ruta,foto_propuesta_en').eq('id', id);
  if(!error && data && data[0]) Object.assign(n, data[0]);
  verNinera(id);
}
// Copia la propuesta al bucket público del CV y recién después cambia la ficha (el update va
// último: si algo falla antes, la ficha queda como estaba). El nombre es nuevo cada vez, como en
// subirFotoNinera: pisar un nombre fijo cambiaría la foto del CV antes del update (y si el update
// falla quedaría a medias), y el navegador seguiría mostrando la vieja desde su caché.
async function aprobarFotoPropuesta(id, antes){
  const n = nineraPorId(id);
  if(!n || !n.foto_propuesta_ruta) return;
  const ruta = n.foto_propuesta_ruta;
  const fotoAnterior = n.foto;
  let blob = null;
  try {
    const { data, error } = await sb.storage.from('ninieras-privado').download(ruta);
    if(!error) blob = data;
  } catch(e){ blob = null; }
  if(!blob){ toast('No se pudo descargar la foto propuesta', 'bad'); return; }
  // La app de niñeras sube el tipo real (JPG, PNG o WEBP) aunque la ruta diga .jpg.
  const ext = { 'image/png':'png', 'image/webp':'webp' }[blob.type] || 'jpg';
  const nombre = `ninera-${Date.now()}-${id}.${ext}`;
  const publico = sb.storage.from('ninieras-fotos');
  let subida = false;
  try {
    const { error } = await publico.upload(nombre, blob, { upsert:true, contentType: blob.type || undefined });
    subida = !error;
  } catch(e){ subida = false; }
  if(!subida){ toast('No se pudo subir la foto al CV', 'bad'); return; }
  const cambios = { foto: publico.getPublicUrl(nombre).data.publicUrl, foto_propuesta_ruta: null, foto_propuesta_en: null };
  const resultado = await guardarSiFotoPropuestaNoCambio(id, antes, cambios, 'la foto del CV');
  if(resultado !== 'ok'){
    // Que la copia no quede suelta en el bucket público: no la usa ninguna ficha. La propuesta
    // privada no se toca (si cambió, es la foto nueva de la niñera).
    try { await publico.remove([nombre]); } catch(e){ /* nada más que hacer */ }
    if(resultado === 'cambio') await avisarFotoPropuestaCambiada(id);
    return;
  }
  // Ya no se muestra en ningún lado: si no se puede borrar, solo se anota.
  try {
    const { error } = await sb.storage.from('ninieras-privado').remove([ruta]);
    if(error) console.warn('[foto propuesta] no se pudo borrar', error);
  } catch(e){ console.warn('[foto propuesta] no se pudo borrar', e); }
  Object.assign(n, cambios);
  await borrarFotoAnteriorCv(fotoAnterior, id);
  filtrarNinieras();
  verNinera(id);
  toast('Foto del CV actualizada.');
}
// La ruta dentro de ninieras-fotos de una URL pública de este proyecto, o null si la foto es de otro
// bucket (por ejemplo, la de la candidata) o de otro sitio. Pura, para poder probarla.
function rutaEnFotosNinieras(url){
  const prefijo = `${SUPABASE_URL}/storage/v1/object/public/ninieras-fotos/`;
  if(typeof url !== 'string' || !url.startsWith(prefijo)) return null;
  const ruta = decodeURIComponent(url.slice(prefijo.length).split(/[?#]/)[0]);
  return ruta && !ruta.includes('..') ? ruta : null;
}
// Al aprobar una foto nueva, la anterior del CV se borra del bucket público para no dejar archivos
// sueltos (Diego, 29/10/2026). Solo si es de ninieras-fotos y ninguna otra ficha la usa; va después
// de guardar, así un fallo acá nunca deja la ficha sin foto. Si no se puede borrar, solo se anota.
async function borrarFotoAnteriorCv(url, id){
  const ruta = rutaEnFotosNinieras(url);
  if(!ruta || ninierasItems.some(x => x.id !== id && x.foto === url)) return;
  try {
    const { error } = await sb.storage.from('ninieras-fotos').remove([ruta]);
    if(error) console.warn('[foto del CV] no se pudo borrar la anterior', error);
  } catch(e){ console.warn('[foto del CV] no se pudo borrar la anterior', e); }
}
// Primero limpia la ficha (con la condición de `antes`) y recién después borra el archivo: así nunca
// se borra una foto que la niñera mandó mientras la admin miraba. Si el borrado falla, la ficha ya
// no la muestra y la próxima foto de la niñera la pisa (misma ruta): solo se anota.
async function descartarFotoPropuesta(id, antes){
  const n = nineraPorId(id);
  if(!n || !n.foto_propuesta_ruta) return;
  const ruta = n.foto_propuesta_ruta;
  if(!(await confirmarAccion('¿Descartar la foto propuesta?', 'Descartar la foto'))) return;
  const cambios = { foto_propuesta_ruta: null, foto_propuesta_en: null };
  const resultado = await guardarSiFotoPropuestaNoCambio(id, antes, cambios, 'los cambios');
  if(resultado === 'cambio'){ await avisarFotoPropuestaCambiada(id); return; }
  if(resultado !== 'ok') return;
  try {
    const { error } = await sb.storage.from('ninieras-privado').remove([ruta]);
    if(error) console.warn('[foto propuesta] no se pudo borrar', error);
  } catch(e){ console.warn('[foto propuesta] no se pudo borrar', e); }
  Object.assign(n, cambios);
  verNinera(id);
  toast('Foto propuesta descartada.');
}
/* ---- Guardar sin pisar lo que la niñera cambió desde su app (27/12/2026) ----
   Ella puede cambiar su tipo, zona, cuenta y temporada mientras una admin tiene la ficha abierta. El
   update va con la condición de las dos fechas que mueve la app, tal como estaban en `antes`. Si no entró,
   se relee la fila: si ella tocó otra cosa, se guarda igual; si tocó lo mismo (`mios`), se pregunta.
   `armar(fila)` devuelve qué guardar según la fila de ese momento. Devuelve { resultado, cambios,
   releido } con 'ok', 'cancelado' (no se guardó nada) o 'error' (ya avisado). `releido` trae solo las
   columnas de la app: el resto de la copia de `antes` puede haber quedado viejo. */
const NIN_FECHAS_APP = ['perfil_actualizado_en', 'temporada_actualizada_en'];
const NIN_COLUMNAS_APP = ['tipo', 'zona', 'cuenta_bancaria', 'temporada', 'temporada_fuente', 'temporada_lugares', 'temporada_lugares_en', ...NIN_FECHAS_APP];
async function guardarNineraSinPisar(antes, mios, armar){
  const sinGuardar = (motivo)=>{ toast('No se pudo guardar: '+motivo, 'bad'); return { resultado: 'error' }; };
  let fila = antes, releido = {};
  try {
    for(let intento=0; intento<4; intento++){
      const cambios = armar(fila);
      if(!Object.keys(cambios).length) return { resultado: 'ok', cambios, releido };
      let q = sb.from('ninieras').update(cambios).eq('id', antes.id);
      NIN_FECHAS_APP.forEach(c=>{
        if(fila[c]===undefined) return; // base sin la columna
        q = fila[c]===null ? q.is(c, null) : q.eq(c, fila[c]);
      });
      const { data, error } = await q.select('id');
      if(error) return sinGuardar(motivoError(error));
      if((data||[]).length) return { resultado: 'ok', cambios, releido };
      const { data: ahora, error: errLeer } = await sb.from('ninieras').select(NIN_COLUMNAS_APP.join(',')).eq('id', antes.id).maybeSingle();
      if(errLeer) return sinGuardar(motivoError(errLeer));
      if(!ahora) return sinGuardar('esta niñera ya no está en el sistema.');
      releido = Object.fromEntries(NIN_COLUMNAS_APP.map(c=>[c, ahora[c]]));
      const nueva = { ...fila, ...releido };
      const choques = mios.filter(c=>chocaConLaApp(c, fila, nueva, cambios));
      if(choques.length && !(await confirmarAccion(textoChoqueNinera(nueva, choques), 'Guardar lo mío'))) return { resultado: 'cancelado', releido };
      fila = nueva;
    }
  } catch(e){
    console.error('[Supabase] al guardar la niñera', e);
    return sinGuardar('revisá tu conexión.');
  }
  return sinGuardar('la ficha está cambiando en este momento. Probá de nuevo.');
}
function chocaConLaApp(campo, antes, ahora, cambios){
  // La temporada choca aunque queden las mismas quincenas: pudo cambiar los lugares, o decir que no va.
  if(campo==='temporada') return antes.temporada_actualizada_en !== ahora.temporada_actualizada_en;
  const texto = v => JSON.stringify(v==null || v.length===0 ? null : v);
  return texto(antes[campo]) !== texto(ahora[campo]) && texto(ahora[campo]) !== texto(cambios[campo]);
}
function textoChoqueNinera(n, campos){
  const cuentas = [].concat(n.cuenta_bancaria||[]).filter(Boolean).join(', ');
  const dice = {
    tipo: ['el tipo', n.tipo],
    zona: ['la zona', textoZonas(n.zona)],
    cuenta_bancaria: ['la cuenta bancaria', cuentas],
    temporada: ['la temporada', renglonesLugaresTemporada(n).join('. ') || 'toda la temporada en Montevideo'],
  };
  const lista = campos.map(c=>`${dice[c][0]} (ahora: ${dice[c][1] || 'vacío'})`).join(' y ');
  return `Mientras editabas, en la ficha de ${(n.nombre||'').split(' ')[0]} cambió ${lista}. Si guardás lo tuyo, ese cambio se pierde.`;
}
async function guardarEdicionNinera(id){
  const antes = ninEditAntes;
  if(!antes || antes.id !== id) return;
  // Celular obligatorio salvo traslados (27/10/2026): a las que no lo tienen de antes se les pide
  // acá, al editarlas. Vacío se guarda como null, igual que en el alta.
  const telefono = document.getElementById('ed-telefono').value.trim();
  const tipo = document.getElementById('ed-tipo').value;
  const problemaCel = problemaCelularNinera(telefono, tipo);
  if(problemaCel){ toast(problemaCel, 'bad'); document.getElementById('ed-telefono').focus(); return; }
  const form = leerFormularioNinera();
  const tocados = Object.keys(form).filter(c=>JSON.stringify(form[c]) !== JSON.stringify(antes.form[c]));
  // Temporada: se guarda (y se marca como actualizada) solo si el calendario estaba en pantalla
  // y se tocó -- abrir "Editar" para cambiar el teléfono no tiene que dar la temporada por revisada.
  const editorTemp = document.querySelector('[data-temp-guardar="ed-temp"]');
  const temporada = hayEditorTemporada('ed-temp') && editorTemp && editorTemp.dataset.tocado==='1'
    ? leerEditorTemporada('ed-temp', antes.fila.temporada) : null;
  // Con la app activa, la cuenta está atada al celular (el mail de la cuenta sale de él): si cambia,
  // la niñera ya no entra con el número nuevo hasta que le manden un link (26/10/2026).
  // Se compara el número normalizado: '098 000 001' y '098000001' son la misma cuenta.
  const cambioCelularConApp = !!(antes.fila.user_id && normalizarCelular(antes.fila.telefono) !== normalizarCelular(form.telefono));
  const mios = ['tipo', 'zona', 'cuenta_bancaria'].filter(c=>tocados.includes(c)).concat(temporada ? ['temporada'] : []);
  const guardado = await guardarNineraSinPisar(antes.fila, mios, fila=>{
    const cambios = Object.fromEntries(tocados.map(c=>[c, form[c]]));
    return temporada ? { ...cambios, ...cambiosDeTemporada({ ...fila, ...cambios }, temporada) } : cambios;
  });
  if(guardado.resultado==='cancelado'){
    const n = nineraPorId(id);
    if(n) Object.assign(n, guardado.releido); // al cerrar y volver a abrir, ya sale lo de ahora
    toast('No se guardó nada. Lo que escribiste sigue acá; si querés quedarte con el cambio nuevo, cerrá y volvé a abrir la ficha.', 'bad');
    return;
  }
  if(guardado.resultado!=='ok') return;
  const extraInputs = [...document.querySelectorAll('#ed-extra-fields [data-campo]')];
  const extra = {};
  extraInputs.forEach(el=>{ extra[el.dataset.campo] = el.value; });
  // Fecha de nacimiento: campo propio, no es parte del sistema de categorías genérico —
  // mismo criterio de "mandar null si se borró" que el resto.
  const fechaNac = document.getElementById('ed-fecha-nac').value;
  if(fechaNac) extra.fecha_nacimiento = fechaNac;
  else if(ninEditCandidataCache.fecha_nacimiento) extra.fecha_nacimiento = null;
  // Si queda una fecha de nacimiento real cargada, el texto viejo de "edad" ya no hace
  // falta -- se borra solo, así no quedan las dos cosas dando vueltas ni hay que acordarse
  // de sacarlo a mano.
  if(fechaNac && ninEditCandidataCache.edad) extra.edad = null;
  // campos que tenían dato al abrir la ficha (ver ninEditCandidataCache) y que se
  // borraron con el botón "−" durante esta edición: hay que mandarlos como null
  // explícitamente, si no Supabase nunca los toca y el dato viejo queda pegado en la base
  const clavesActuales = new Set(extraInputs.map(el=>el.dataset.campo));
  // La fecha de nacimiento no es una categoría (tiene su calendario, arriba): no se borra acá.
  FICHA_CAMPOS.forEach(f=>{
    if(!['nombre','apellido','telefono','zona','fecha_nacimiento'].includes(f.key) && ninEditCandidataCache[f.key] && !clavesActuales.has(f.key)){
      extra[f.key] = null;
    }
  });
  let errExtra = null; // si falla lo de la ficha de candidata, se avisa en vez de "Cambios guardados"
  if(Object.keys(extra).length){
    let candidataId = antes.fila.candidata_id; // la lista pudo recargarse sin ella (baja): no crear otra candidata
    if(!candidataId){
      const partes = (form.nombre||'').trim().split(' ');
      const { data:nuevaCand, error:e2 } = await sb.from('candidatas')
        .insert({ nombre: partes[0]||form.nombre, apellido: partes.slice(1).join(' ')||null, estado:'contratada', tipo: form.tipo, ...extra })
        .select().single();
      if(e2) errExtra = e2;
      else {
        const { error:e4 } = await sb.from('ninieras').update({candidata_id: nuevaCand.id}).eq('id', id);
        if(e4){
          errExtra = e4;
          // Suelta, la próxima vez que se guarde la ficha se creaba otra candidata igual (27/12/2026).
          await sb.from('candidatas').delete().eq('id', nuevaCand.id);
        }
      }
    } else {
      // Lo que vino corregido de la entrevista (notas_ficha) ya está en los campos que se
      // acaban de guardar: desde ahora la ficha es la verdad y las notas viejas se limpian.
      if(Object.keys(antes.fila.candidatas?.notas_ficha || {}).length) extra.notas_ficha = {};
      const { error:e3 } = await sb.from('candidatas').update(extra).eq('id', candidataId);
      if(e3) errExtra = e3;
    }
  }
  cerrarModal();
  // La copia de una niñera dada de baja ya no sirve: la próxima vez que se abra se lee de nuevo.
  if(nineraFueraDeLista && nineraFueraDeLista.id === id) nineraFueraDeLista = null;
  if(errExtra) toast('Se guardó lo básico, pero no las categorías extra: '+motivoError(errExtra), 'bad');
  else toast('Cambios guardados.');
  if(cambioCelularConApp) toast('Cambió el celular: va a necesitar un link nuevo para entrar (Invitar a la app).');
  const scrollN1 = guardarScrollMainarea();
  await cargarNinieras();
  restaurarScrollMainarea(scrollN1);
}
// El cartel dice qué se pierde (27/12/2026, Diego): con la ficha se va para siempre su cuenta de la app (lo hace la base,
// trigger ninieras_borrar_cuenta).
async function eliminarNinera(id){
  const n = nineraPorId(id);
  const seguir = await confirmarAccion(`¿Eliminar a ${n?.nombre || 'esta niñera'} para siempre?`, 'Eliminar para siempre', [
    'Se borra su ficha completa.',
    ...(n?.user_id ? ['También se borra para siempre su cuenta de la app: no va a poder entrar más.'] : []),
    'No se puede deshacer.',
  ]);
  if(!seguir) return;
  const { error } = await sb.from('ninieras').delete().eq('id', id);
  if(error){ toast('No se pudo eliminar: '+motivoError(error),'bad'); return; }
  toast('Niñera eliminada.');
  const scrollN2 = guardarScrollMainarea();
  await cargarNinieras();
  restaurarScrollMainarea(scrollN2);
}

/* ---- CV automático (01/11/2026, pendiente "CV automático en el sistema") ----
   La app dibuja el CV igual al de la plantilla de Canva y lo sube a ninieras-fotos/cv/; antes había
   que pedírselo a Claude en un chat con un mensaje armado y pasar por Canva.
   Medidas (sobre 1080×1920, de la plantilla y del CV de referencia): fondo img/cv/fondo-cv.png; nombre
   en League Spartan 800 a 97 px con las letras 6 px más juntas (así las mayúsculas miden 65 px de alto y
   el ancho queda como en Canva, que usa otra fuente), en mayúsculas, hasta dos renglones con 108 px de
   base a base, desde x=108 y 495 px de ancho; foto en un círculo de 378 px
   en (603, 64), recortada al centro o como se acomodó; datos en Arimo Bold (mide igual que Arial) a 74,5 px, 117 px de
   base a base, viñeta de 21 px centrada en x=82 y texto desde x=122 hasta x=1053, primera base en
   y=506. Las fuentes están en vendor/fuentes/ (licencia OFL): sin CDN, los renglones cortan igual en
   el iPhone, la compu y los tests.
   Al CV van solo el nombre, la foto y las líneas de CV_LINEAS: nunca teléfono, mail, zona,
   patologías ni nada de salud (lo ven las madres). */
const CV_LINEAS = [
  { key:'edad', label:'Edad' },
  { key:'estudios', label:'Estudios' },
  { key:'experiencia', label:'Experiencia' },
  { key:'panales', label:'Cambia pañales' },
  { key:'idiomas', label:'Idiomas' },
  { key:'certificaciones', label:'Certificaciones' },
  { key:'diferenciales', label:'Diferenciales' },
];
const CV_MEDIDAS = {
  ancho: 1080, alto: 1920,
  // espacio: lo que se juntan las letras a 97 px (se achica junto con la letra).
  nombre: { x: 108, base: 244, renglon: 108, ancho: 495, tam: 97, espacio: -6, tamMin: 50, color: '#757cbe' },
  foto: { x: 603, y: 64, d: 378 },
  // arriba: borde de la caja de datos; abajo: hasta dónde puede bajar la letra sin pisar la nube.
  datos: { arriba: 436, base: 506, puntoX: 82, punto: 10.75, subePunto: 22.5, textoX: 122, derecha: 1053, abajo: 1700, tam: 74.5, renglon: 117, tamMin: 60, color: '#df8386' },
};
const CV_FUENTE_NOMBRE = 'CV League Spartan';
const CV_FUENTE_DATOS = 'CV Arimo';

const limpiarLineaCv = t => String(t ?? '').replace(/\s+/g, ' ').trim();
/* Una respuesta sin contenido ("Ningún otro / No", "nada", "n/a", "sí") no va al CV en ninguna línea (Paulina,
   29/12/2026: salía impresa). El formulario junta la opción y el detalle con " / ": se saca solo la parte vacía
   ("Portugués / No" queda "Portugués"). Es vacía si empieza negando y no tiene ninguna otra palabra con contenido:
   "No tengo problema con perros" queda. Nunca se recorta un "No" de adelante: daría vuelta lo que dijo. */
const CV_NIEGA = /^(?:no|ni|ningun[oa]?s?|nada|sin|tampoco)$/;
const CV_RELLENO = new Set(('todavia aun por el la de hasta momento ahora gracias mas otro otra otros otras extra '
  + 'tengo tiene poseo cuento con he hecho hice hizo realice hay se aplica corresponde estudio estudia estudie trabajo trabaja hablo habla '
  + 'experiencia previa laboral formal idioma idiomas estudios curso cursos certificacion certificaciones certificado certificados titulo titulos datos respuesta').split(' '));
function sinContenidoCv(texto){
  const palabras = String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g) || [];
  if(!palabras.length) return /^[\s\-–—._,;:]*$/.test(texto); // "-"
  if(palabras.every(p => /^(?:si|na|x|otr[oa]s?)$/.test(p))) return true;
  return (CV_NIEGA.test(palabras[0]) || /^(?:todavia|aun|por|de|hasta)$/.test(palabras[0]))
    && palabras.some(p => CV_NIEGA.test(p)) && palabras.every(p => CV_NIEGA.test(p) || CV_RELLENO.has(p));
}
function contenidoCv(texto){
  const partes = String(texto ?? '').replace(/\b(?:n\/[ac]|s\/d)\b/gi, 'na').split(/\s*[/|\n]\s*/).filter(p => p.trim());
  const quedan = partes.filter(p => !sinContenidoCv(p));
  return limpiarLineaCv(quedan.length === partes.length ? texto : quedan.join(' / '));
}
function edadCalculadaCv(n){ return calcularEdad(datosFichaCandidata(n.candidatas).fecha_nacimiento); }

// Primera versión de las líneas, desde la ficha (lo corregido en la entrevista incluido). Es una
// sugerencia: las respuestas del formulario suelen ser largas y una admin las acorta antes de generar.
// Con fecha de nacimiento la edad no se guarda: se calcula sola al dibujar.
function precargaCv(n){
  const cd = datosFichaCandidata(n.candidatas);
  const si = t => /^s[ií](?![a-záéíóúñ])/i.test(limpiarLineaCv(t)); // no \b: no corta después de la í y 'Sí' no valía
  const certificaciones = [cd.primeros_auxilios, cd.capacitacion_extra].map(limpiarLineaCv)
    .filter(t => si(t) || (contenidoCv(t) && !/^no\b/i.test(t)))
    .map(t => si(t) && t.length <= 3 ? 'Hizo un curso de primeros auxilios' : t.replace(/\.$/, ''));
  const edadTexto = limpiarLineaCv(cd.edad);
  return {
    ...(edadCalculadaCv(n) === null ? { edad: /^\d+$/.test(edadTexto) ? `${edadTexto} años` : edadTexto } : {}),
    estudios: contenidoCv(cd.universidad),
    experiencia: contenidoCv(cd.experiencia),
    panales: si(cd.cambia_panales) ? 'Cambia pañales' : '',
    idiomas: contenidoCv(cd.idiomas),
    certificaciones: certificaciones.join('. '),
    diferenciales: '',
  };
}
// Lo que va al CV, en orden y sin las vacías: [{ key, label, texto }].
function itemsCv(n, datos){
  const edad = edadCalculadaCv(n);
  return CV_LINEAS.map(l => ({ ...l, texto: l.key === 'edad' && edad !== null ? `${edad} años` : contenidoCv(datos?.[l.key]) }))
    .filter(it => it.texto);
}

// Por qué el CV quedó viejo, o null. Con un CV de la app se compara con lo que se dibujó; con uno de
// Canva (solo cv_generado_en) lo único que se sabe es si cumplió años después.
function motivoCvViejo(n){
  const g = n.cv_generado_con;
  if(g && typeof g === 'object'){
    if(!n.cv_url) return null;
    if((g.nombre || '') !== (n.nombre || '')) return 'cambió el nombre';
    if((g.foto || null) !== (n.foto || null)) return 'cambió la foto';
    const lineas = itemsCv(n, n.cv_datos || {}).map(it => it.texto);
    if(JSON.stringify(lineas) === JSON.stringify(g.lineas || [])) return null;
    const edad = edadCalculadaCv(n);
    return edad !== null && !(g.lineas || []).includes(`${edad} años`) ? 'cumplió años' : 'cambiaron los datos';
  }
  const fn = n.candidatas?.fecha_nacimiento;
  const edad = calcularEdad(fn);
  if(!n.cv_generado_en || edad === null) return null;
  return calcularEdad(fn, n.cv_generado_en) < edad ? 'cumplió años' : null;
}

// Corta un texto en renglones de hasta anchoMax. Una palabra que sola no entra (un link, un nombre
// larguísimo) se corta por letras. medir(texto) devuelve el ancho con la letra que corresponda.
function partirEnRenglones(texto, anchoMax, medir){
  const renglones = [];
  let actual = '';
  for(const palabra of String(texto).split(/\s+/).filter(Boolean)){
    const junto = actual ? actual + ' ' + palabra : palabra;
    if(medir(junto) <= anchoMax){ actual = junto; continue; }
    if(actual) renglones.push(actual);
    actual = '';
    for(const letra of palabra){
      if(actual && medir(actual + letra) > anchoMax){ renglones.push(actual); actual = ''; }
      actual += letra;
    }
  }
  if(actual) renglones.push(actual);
  return renglones;
}
// Ancho del nombre con las letras juntadas (N.espacio entre cada par, proporcional a la letra).
function medirNombreCv(medir, texto, tam){
  const n = [...texto].length;
  return medir(texto, tam) + Math.max(0, n - 1) * CV_MEDIDAS.nombre.espacio * tam / CV_MEDIDAS.nombre.tam;
}
const bajarMedioPunto = tam => Math.round((tam - 0.5) * 10) / 10;
// El nombre en mayúsculas, en uno o dos renglones sin cortar palabras; si no entra a 88,2 px, se achica.
// medir(texto, tam) es el ancho con la letra del nombre.
function armarNombreCv(nombre, medir){
  const M = CV_MEDIDAS.nombre;
  const texto = limpiarLineaCv(nombre).toLocaleUpperCase('es');
  const palabras = texto.split(' ').filter(Boolean);
  for(let tam = M.tam; tam >= M.tamMin; tam = bajarMedioPunto(tam)){
    if(palabras.some(p => medir(p, tam) > M.ancho)) continue;
    const renglones = partirEnRenglones(texto, M.ancho, t => medir(t, tam));
    if(renglones.length <= 2) return { ok: true, tam, renglones };
  }
  return { ok: false };
}
// Los datos: con menos de 7 líneas la letra puede crecer (5 o 6: hasta +12%, 4 o menos: hasta +50%)
// para que ocupen la tarjeta, pero solo si entra y gana al menos un 5%: el CV de referencia tiene 6
// líneas que ya llenan la tarjeta a 74,5 px y así queda igual. Si no entran hasta abajo, se achica
// hasta 60 px. Si tampoco, siguen en otra página (Paulina, 29/12/2026: "no hay que cortar"): las menos
// posibles, con la letra más grande que entre en esa cantidad. La viñeta, la sangría y el interlineado
// siguen a la letra. medir(texto, tam) con la letra de los datos.
function armarDatosCv(items, medir){
  const M = CV_MEDIDAS.datos;
  const maximo = items.length >= 7 ? M.tam : items.length >= 5 ? M.tam * 1.12 : M.tam * 1.5;
  const grandes = [], normales = [];
  for(let t = Math.round(maximo * 10) / 10; t >= M.tam * 1.05; t = bajarMedioPunto(t)) grandes.push(t);
  for(let t = M.tam; t >= M.tamMin; t = bajarMedioPunto(t)) normales.push(t);
  const armar = tam => {
    const k = tam / M.tam;
    const textoX = M.puntoX + (M.textoX - M.puntoX) * k, base0 = M.arriba + (M.base - M.arriba) * k;
    // 0,21 de la letra: lo que baja una "p" o una "g" debajo de la base.
    const porPagina = Math.floor((M.abajo - 0.21 * tam - base0) / (M.renglon * k) + 1e-9) + 1;
    const partes = items.map(it => partirEnRenglones(it.texto, M.derecha - textoX, t => medir(t, tam)));
    const paginas = [[]];
    partes.forEach(p => p.forEach((texto, j) => {
      let pagina = paginas[paginas.length - 1];
      // Una línea larga no arranca en el último renglón de la página: quedaría cortada apenas empieza.
      if(pagina.length >= porPagina || (j === 0 && p.length > 1 && pagina.length === porPagina - 1)) paginas.push(pagina = []);
      pagina.push({ texto, base: base0 + pagina.length * M.renglon * k, punto: j === 0 });
    }));
    return { tam, k, textoX, paginas };
  };
  for(const tam of [...grandes, ...normales]){
    const a = armar(tam);
    if(a.paginas.length === 1) return a;
  }
  const minimo = armar(normales[normales.length - 1]).paginas.length;
  return normales.map(armar).find(a => a.paginas.length <= minimo);
}

// Fuentes y fondo se cargan una vez, la primera vez que se abre un CV (no en el arranque de la app).
let recursosCvPromesa = null;
function cargarImagenCv(src){
  return new Promise((ok, mal) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // la foto viene de Supabase: sin esto el lienzo queda "sucio" y no se puede exportar
    img.onload = () => ok(img);
    img.onerror = () => mal(new Error('No cargó la imagen'));
    img.src = src;
  });
}
function cargarRecursosCv(){
  if(!recursosCvPromesa){
    recursosCvPromesa = (async () => {
      const fuentes = [
        new FontFace(CV_FUENTE_NOMBRE, 'url(vendor/fuentes/league-spartan-latin.woff2)', { weight: '100 900' }),
        new FontFace(CV_FUENTE_DATOS, 'url(vendor/fuentes/arimo-bold-latin.woff2)', { weight: '700' }),
      ];
      await Promise.all(fuentes.map(f => f.load()));
      fuentes.forEach(f => document.fonts.add(f));
      return { fondo: await cargarImagenCv('img/cv/fondo-cv.png') };
    })();
    recursosCvPromesa.catch(() => { recursosCvPromesa = null; }); // la próxima vez se reintenta
  }
  return recursosCvPromesa;
}
const fotosCv = new Map(); // url -> promesa de la imagen (una falla se borra para reintentar)
function cargarFotoCv(url){
  if(!fotosCv.has(url)){
    const p = cargarImagenCv(url);
    p.catch(() => fotosCv.delete(url));
    fotosCv.set(url, p);
  }
  return fotosCv.get(url);
}

// Los lienzos de la segunda página en adelante. Se reusan en cada redibujo (el iPhone tiene un tope de memoria
// para lienzos), pero son de esa pantalla: compartidos, el CV de otra que terminaba tarde se dibujaba encima.
function lienzoExtraCv(canvas, i){
  canvas._extras ||= [];
  return canvas._extras[i] ||= Object.assign(document.createElement('canvas'), { width: CV_MEDIDAS.ancho, height: CV_MEDIDAS.alto });
}
// Dibuja el CV (la primera página en el lienzo de 1080×1920 que se le pasa) y dice si hay algo que impide generarlo:
// { problema: texto | null, lineas: [textos dibujados], lienzos: [uno por página] }. Todas las páginas llevan el
// nombre y la foto, así se sabe de quién es cada imagen. Dibuja igual aunque haya un problema, así la
// vista previa muestra qué pasa.
async function dibujarCv(canvas, n, datos){
  let recursos;
  try { recursos = await cargarRecursosCv(); }
  catch(e){ return { problema: 'No se pudieron cargar las letras o el fondo del CV. Revisá tu conexión y volvé a abrirlo.', lineas: [], lienzos: [canvas] }; }
  const fotoUrl = n.foto ? urlSegura(n.foto) : '';
  let foto = null;
  if(fotoUrl){ try { foto = await cargarFotoCv(fotoUrl); } catch(e){ foto = null; } }
  const ctx = canvas.getContext('2d');
  const nombre = armarNombreCv(n.nombre, (t, tam) => medirNombreCv(medirEnCv(ctx, CV_FUENTE_NOMBRE), t, tam));
  const items = itemsCv(n, datos);
  const bloque = armarDatosCv(items, medirEnCv(ctx, CV_FUENTE_DATOS));
  const lienzos = bloque.paginas.map((_, i) => i ? lienzoExtraCv(canvas, i - 1) : canvas);
  bloque.paginas.forEach((renglones, i) => dibujarPaginaCv(lienzos[i], { fondo: recursos.fondo, foto, encuadre: encuadreDeFoto(n, datos), nombre, bloque, renglones }));

  let problema = null;
  if(fotoUrl && !foto) problema = `No se pudo cargar la foto de ${n.nombre}. Revisá tu conexión o volvé a subirla desde Editar.`;
  else if(!nombre.ok) problema = 'El nombre no entra en dos renglones: acortalo desde Editar.';
  else if(!items.length) problema = 'Completá al menos una línea.';
  return { problema, lineas: items.map(it => it.texto), lienzos };
}

const medirEnCv = (ctx, familia) => (t, tam) => { ctx.font = `${familia === CV_FUENTE_NOMBRE ? 800 : 700} ${tam}px "${familia}"`; return ctx.measureText(t).width; };
function dibujarPaginaCv(canvas, { fondo, foto, encuadre, nombre, bloque, renglones }){
  const ctx = canvas.getContext('2d');
  const { ancho, alto, foto: F, nombre: N, datos: D } = CV_MEDIDAS;

  ctx.clearRect(0, 0, ancho, alto);
  ctx.drawImage(fondo, 0, 0, ancho, alto);
  if(foto){
    // "cover": llena el círculo y recorta lo que sobra: centrado, o como se acomodó a mano.
    const r = F.d / 2, esc = Math.max(F.d / foto.naturalWidth, F.d / foto.naturalHeight);
    const w = foto.naturalWidth * esc, h = foto.naturalHeight * esc;
    ctx.save();
    ctx.beginPath(); ctx.arc(F.x + r, F.y + r, r, 0, Math.PI * 2); ctx.clip();
    if(encuadre){
      const k = F.d / (encuadre.lado * foto.naturalWidth); // lado: parte del ancho de la foto que entra en el círculo
      ctx.drawImage(foto, F.x - encuadre.x * foto.naturalWidth * k, F.y - encuadre.y * foto.naturalHeight * k, foto.naturalWidth * k, foto.naturalHeight * k);
    } else ctx.drawImage(foto, F.x + r - w / 2, F.y + r - h / 2, w, h);
    ctx.restore();
  }
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  if(nombre.ok){
    ctx.fillStyle = N.color;
    const medir = medirEnCv(ctx, CV_FUENTE_NOMBRE), espacio = N.espacio * nombre.tam / N.tam;
    nombre.renglones.forEach((t, i) => {
      const base = N.base + i * N.renglon * nombre.tam / N.tam;
      // Letra por letra (no ctx.letterSpacing, que no todos los Safari tienen): cada una va donde termina
      // lo anterior medido entero, así se conserva el ajuste entre pares de letras, más el espacio.
      const letras = [...t];
      letras.forEach((letra, j) => {
        const x = N.x + medir(letras.slice(0, j).join(''), nombre.tam) + j * espacio;
        ctx.font = `800 ${nombre.tam}px "${CV_FUENTE_NOMBRE}"`;
        ctx.fillText(letra, x, base);
      });
    });
  }
  if(renglones.length){
    ctx.fillStyle = D.color;
    ctx.font = `700 ${bloque.tam}px "${CV_FUENTE_DATOS}"`;
    renglones.forEach(r => {
      if(r.punto){ ctx.beginPath(); ctx.arc(D.puntoX, r.base - D.subePunto * bloque.k, D.punto * bloque.k, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillText(r.texto, bloque.textoX, r.base);
    });
  }
}

/* Acomodar la foto dentro del círculo (29/12/2026): recortada al centro, a varias verticales les cortaba la
   cabeza y había que recortarla afuera y volver a subirla. Se mueve y se agranda con Cropper.js (MIT, vendor/),
   que se carga recién al tocar el botón. La foto no se toca: se guarda en cv_datos.encuadre { foto, x, y, lado },
   en partes del ancho y del alto, y solo vale para esa foto (con otra, vuelve al centro). */
let encuadreCv = null; // el de la pantalla abierta, o null: centrada
let recorteCv = null; // el Cropper abierto
function encuadreDeFoto(n, datos){
  const e = datos?.encuadre;
  return e && e.foto === n.foto && [e.x, e.y, e.lado].every(Number.isFinite) && e.lado > 0 ? e : null;
}
const PROPIOS_CV = {
  leer(){ return { encuadre: encuadreCv }; },
  // Con el recorte abierto se cierra: mostraría el de antes.
  poner(valores){ encuadreCv = valores.encuadre || null; cerrarEncuadreCv(); },
};
let cropperPromesa = null;
function cargarCropper(){
  if(!cropperPromesa){
    const poner = (tag, props) => new Promise((ok, mal) => {
      const el = Object.assign(document.createElement(tag), props, { onload: ok, onerror: () => { el.remove(); mal(new Error('No cargó Cropper')); } });
      document.head.appendChild(el);
    });
    cropperPromesa = Promise.all([
      poner('link', { rel: 'stylesheet', href: 'vendor/cropper-1.6.2.min.css' }),
      poner('script', { src: 'vendor/cropper-1.6.2.min.js' }),
    ]);
    cropperPromesa.catch(() => { cropperPromesa = null; }); // la próxima vez se reintenta
  }
  return cropperPromesa;
}
const CV_ZOOM_MAX = 4;
async function abrirEncuadreCv(id){
  const n = nineraPorId(id), caja = document.getElementById('cv-encuadre');
  if(!n || !caja) return;
  let foto;
  try { [foto] = await Promise.all([cargarFotoCv(urlSegura(n.foto)), cargarCropper()]); }
  catch(e){ toast('No se pudo abrir la foto. Revisá tu conexión y probá de nuevo.', 'bad'); return; }
  if(caja.offsetParent === null) return; // mientras cargaba se cerró la pantalla o la tapó la ficha: escondido, Cropper mide mal
  const ancho = foto.naturalWidth, alto = foto.naturalHeight;
  caja.innerHTML = `<div class="cv-recorte"><img alt="" src="${urlSegura(n.foto)}"></div>
    <div class="helper">Arrastrá la foto hasta que se vea bien la cara.</div>
    <label class="cv-zoom">Agrandar<input type="range" min="1" max="${CV_ZOOM_MAX}" step="0.01" value="1"></label>
    <div class="cv-listo-botones"><button type="button" class="btn ghost" onclick="centrarEncuadreCv()">Centrar</button>
      <button type="button" class="btn primary" onclick="cerrarEncuadreCv()">Listo</button></div>`;
  caja.closest('.cv-vista').classList.add('acomodando');
  const img = caja.querySelector('img'), zoom = caja.querySelector('input');
  const lado = () => c.getContainerData().width;
  const base = () => lado() / Math.min(ancho, alto); // la escala con la que la foto llena justo el círculo
  const leer = () => {
    const d = c.getCanvasData(), red = v => Math.round(v * 1e4) / 1e4;
    encuadreCv = { foto: n.foto, x: red(-d.left / d.width), y: red(-d.top / d.height), lado: red(lado() / d.width) };
    zoom.value = d.width / ancho / base();
  };
  const c = recorteCv = new Cropper(img, {
    viewMode: 3, dragMode: 'move', aspectRatio: 1, autoCropArea: 1, cropBoxMovable: false, cropBoxResizable: false, toggleDragModeOnDblclick: false,
    guides: false, center: false, highlight: false, background: false, modal: false,
    responsive: false, checkCrossOrigin: false, checkOrientation: false, // no se exporta desde acá: evita bajar la foto otra vez
    ready(){
      const e = encuadreDeFoto(n, { encuadre: encuadreCv });
      if(e){ const w = lado() / e.lado, h = w * alto / ancho; c.setCanvasData({ width: w, height: h, left: -e.x * w, top: -e.y * h }); }
      zoom.value = c.getCanvasData().width / ancho / base();
      caja.dataset.listo = '1';
    },
    zoom(ev){
      if(ev.detail.ratio > base() * CV_ZOOM_MAX * 1.001){ ev.preventDefault(); return; }
      if(ev.detail.originalEvent) setTimeout(() => { if(recorteCv === c){ leer(); avisarCambioFormulario(caja); } }); // pellizco o ruedita: el aviso llega antes de agrandar
    },
    cropend(){
      leer(); avisarCambioFormulario(caja);
      // Soltar el mouse fuera de la ventana cuenta como un toque en el fondo, que la cierra: ese toque no va.
      const frenar = ev => { if(!caja.contains(ev.target)) ev.stopPropagation(); };
      window.addEventListener('click', frenar, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', frenar, true), 100);
    },
  });
  zoom.oninput = () => { c.zoomTo(base() * Number(zoom.value)); leer(); };
}
function centrarEncuadreCv(){
  encuadreCv = null;
  avisarCambioFormulario(document.getElementById('cv-encuadre'));
  cerrarEncuadreCv();
}
function cerrarEncuadreCv(){
  recorteCv?.destroy(); recorteCv = null;
  const caja = document.getElementById('cv-encuadre');
  if(!caja) return;
  caja.innerHTML = htmlBotonEncuadreCv(caja.dataset.ninera);
  delete caja.dataset.listo;
  caja.closest('.cv-vista').classList.remove('acomodando');
  return redibujarCv(caja.dataset.ninera);
}
function htmlBotonEncuadreCv(id){
  return `<button type="button" class="btn ghost" onclick="conGuardado(this, ()=>abrirEncuadreCv(${argJs(id)}))">Acomodar la foto</button>`;
}

// Pantalla "CV de [nombre]": la vista previa arriba (al costado en la compu) y las líneas abajo.
function abrirCvNinera(id){
  const n = nineraPorId(id);
  if(!n){ toast('No se encontró la niñera.', 'bad'); return; }
  const datos = n.cv_datos || precargaCv(n);
  const edad = edadCalculadaCv(n);
  const motivo = motivoCvViejo(n);
  encuadreCv = encuadreDeFoto(n, datos);
  recorteCv?.destroy(); recorteCv = null; // se cerró la pantalla con el recorte abierto
  const campos = CV_LINEAS.map(l => {
    if(l.key === 'edad' && edad !== null) return `<div class="field"><label>Edad</label>
      <div class="cv-fija">${edad} años <span class="helper">(sale de la fecha de nacimiento)</span></div></div>`;
    return `<div class="field"><label for="cv-${l.key}">${escaparHtml(l.label)}</label>
      <textarea id="cv-${l.key}" rows="2" oninput="ajustarAltoCv(this);programarRedibujoCv(${argJs(id)})">${escaparHtml(contenidoCv(datos[l.key]))}</textarea></div>`;
  }).join('');
  abrirModal(`
    <h2 style="margin:0 0 6px;padding-right:44px;">CV de ${escaparHtml(n.nombre)}</h2>
    <div class="cv-cabeza"><div class="helper" style="margin-bottom:10px;">${n.cv_datos ? '' : 'Precargado con la ficha: revisalo. '}Una línea vacía o que solo diga "no" o "ninguno" no va al CV. Lo que no entra en una página sigue en otra.</div>
      <button type="button" class="btn ghost" id="cv-ver-ficha" aria-expanded="false" onclick="alternarFichaCv(${argJs(id)})">Ver su ficha</button></div>
    ${n.cv_url && motivo ? `<div class="warnbox cv-viejo" style="margin:0 0 10px;">${escaparHtml(`El CV quedó viejo (${motivo}): generalo de nuevo.`)}</div>` : ''}
    <div class="cv-pantalla">
      <div class="cv-vista">
        <canvas id="cv-lienzo" width="${CV_MEDIDAS.ancho}" height="${CV_MEDIDAS.alto}" role="img" aria-label="Vista previa del CV"></canvas>
        <div id="cv-paginas" hidden></div>
        <div id="cv-estado" class="helper" role="status"><span class="spinner dark"></span> Dibujando…</div>
        ${n.foto ? `<div id="cv-encuadre" data-ninera="${escaparHtml(id)}">${htmlBotonEncuadreCv(id)}</div>` : ''}
        <div id="cv-listo"></div>
      </div>
      <div class="cv-campos">
        ${campos}
        <div class="confirmbtns">
          <button class="btn primary" onclick="conGuardado(this, ()=>generarCv(${argJs(id)}))">Guardar y generar CV</button>
        </div>
      </div>
      <div id="cv-ficha" hidden></div>
    </div>`);
  protegerModal('cv:' + id, { propios: PROPIOS_CV });
  document.querySelectorAll('.cv-campos textarea').forEach(ajustarAltoCv);
  paginaCv = 0;
  pintarCvListo(id);
  return redibujarCv(id);
}
// La ficha sin salir del CV (29/12/2026): en la compu, al lado de los campos; en el celular, en su lugar. Es la
// misma pantalla: lo que se estaba escribiendo sigue ahí.
let scrollAntesDeFichaCv = 0;
function alternarFichaCv(id){
  const n = nineraPorId(id), ficha = document.getElementById('cv-ficha'), boton = document.getElementById('cv-ver-ficha');
  if(!n || !ficha || !boton) return;
  const box = ficha.closest('.confirmbox'), abrir = ficha.hidden;
  if(abrir){
    scrollAntesDeFichaCv = box.scrollTop;
    ficha.innerHTML = `<h3>Ficha de ${escaparHtml(n.nombre)}</h3><div class="fichadl">${htmlDatosNinera(n)}<div><b>Tipo</b>${escaparHtml(n.tipo||'Niñera')}</div><div><b>Notas</b>${escaparHtml(n.notas||'—')}</div></div>`;
  }
  ficha.hidden = !abrir;
  box.classList.toggle('cv-con-ficha', abrir);
  boton.textContent = abrir ? 'Cerrar la ficha' : 'Ver su ficha';
  boton.setAttribute('aria-expanded', String(abrir));
  document.querySelectorAll('.cv-campos textarea').forEach(ajustarAltoCv); // cambió el ancho
  if(ficha.previousElementSibling.offsetParent === null) box.scrollTop = 0; // celular: se ve desde arriba
  else if(!abrir) box.scrollTop = scrollAntesDeFichaCv;
}
// El cuadro crece con lo escrito: con dos renglones fijos no se leía lo que iba a salir en el CV.
function ajustarAltoCv(el){
  if(el.offsetParent === null) return; // tapado por la ficha: se ajusta al volver
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
}
window.addEventListener('resize', () => document.querySelectorAll('.cv-campos textarea').forEach(ajustarAltoCv)); // al girar el celular
// La vista previa muestra una página por vez, con "Anterior" y "Siguiente" si hay más de una.
let paginaCv = 0;
function pintarPaginasCv(lienzos){
  const primero = document.getElementById('cv-lienzo'), caja = document.getElementById('cv-paginas');
  if(!caja || lienzos[0] !== primero) return; // ya se abrió otra pantalla
  const total = lienzos.length;
  caja.closest('.cv-vista').classList.toggle('varias', total > 1);
  paginaCv = Math.min(paginaCv, total - 1);
  document.querySelectorAll('.cv-vista canvas').forEach(c => { if(!lienzos.includes(c)) c.remove(); });
  lienzos.forEach((c, i) => {
    if(i) lienzos[i - 1].after(c);
    c.hidden = i !== paginaCv;
    if(i){ c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Vista previa del CV, página ${i + 1}`); }
  });
  caja.hidden = total < 2;
  caja.innerHTML = total < 2 ? '' : `<button type="button" class="btn ghost" aria-label="Página anterior" ${paginaCv ? '' : 'disabled'} onclick="pasarPaginaCv(-1)">Anterior</button>
    <span>${paginaCv + 1} de ${total}</span>
    <button type="button" class="btn ghost" aria-label="Página siguiente" ${paginaCv < total - 1 ? '' : 'disabled'} onclick="pasarPaginaCv(1)">Siguiente</button>`;
}
function pasarPaginaCv(paso){
  paginaCv += paso;
  pintarPaginasCv([...document.querySelectorAll('.cv-vista canvas')]);
}
// Lo que se escribió en la pantalla, por clave (la edad solo si no hay fecha de nacimiento).
function leerDatosCv(n){
  const datos = {};
  CV_LINEAS.forEach(l => {
    const el = document.getElementById('cv-' + l.key);
    if(el) datos[l.key] = contenidoCv(el.value);
  });
  if(edadCalculadaCv(n) !== null) delete datos.edad;
  if(encuadreDeFoto(n, { encuadre: encuadreCv })) datos.encuadre = encuadreCv;
  return datos;
}
let redibujoCvTimer = null, redibujoCvVuelta = 0;
function programarRedibujoCv(id){
  clearTimeout(redibujoCvTimer);
  redibujoCvTimer = setTimeout(() => redibujarCv(id), 150);
}
async function redibujarCv(id){
  const n = nineraPorId(id), canvas = document.getElementById('cv-lienzo');
  if(!n || !canvas) return null;
  const vuelta = ++redibujoCvVuelta;
  const r = await dibujarCv(canvas, n, leerDatosCv(n));
  const estado = document.getElementById('cv-estado');
  // Si mientras tanto se escribió otra cosa o se cerró la pantalla, esta vuelta ya no cuenta.
  if(vuelta !== redibujoCvVuelta || !estado || canvas !== document.getElementById('cv-lienzo')) return r;
  estado.innerHTML = r.problema ? `<div class="warnbox" style="margin-top:8px;">${escaparHtml(r.problema)}</div>` : r.lienzos.length > 1 ? `Así va a quedar, en ${r.lienzos.length} páginas.` : 'Así va a quedar.';
  pintarPaginasCv(r.lienzos);
  return r;
}

// Sin la migración 20261104_cv_automatico (base sin las columnas nuevas): mismo error que Supabase.
const esFaltaColumnaCv = error => ['PGRST204', '42703'].includes(error?.code) && /cv_datos|cv_generado_con/.test(error?.message || '');
// Un archivo por página: "CV Ana.png", o "CV Ana 1.png" y "CV Ana 2.png".
function armarArchivosCv(blobs, nombre){
  const base = `CV ${limpiarLineaCv(nombre).replace(/[\\/:*?"<>|]/g, '')}`;
  return blobs.map((b, i) => new File([b], `${base}${blobs.length > 1 ? ` ${i + 1}` : ''}.png`, { type: 'image/png' }));
}
const archivosCv = new Map(); // id de la niñera -> { url, archivos } listos para compartir
// Los links de todas las páginas: la primera en cv_url, el resto en cv_generado_con.paginas (29/12/2026).
function urlsCv(n){
  if(!n?.cv_url) return [];
  const mas = n.cv_generado_con?.paginas;
  return [n.cv_url, ...(Array.isArray(mas) ? mas : [])];
}

async function generarCv(id){
  const n = nineraPorId(id), canvas = document.getElementById('cv-lienzo');
  if(!n || !canvas) return;
  const datos = leerDatosCv(n);
  ++redibujoCvVuelta; // un redibujo pendiente no pisa este
  const r = await dibujarCv(canvas, n, datos);
  pintarPaginasCv(r.lienzos); // el redibujo que quedó pendiente ya no las pone
  if(r.problema){
    const estado = document.getElementById('cv-estado');
    if(estado && canvas.isConnected) estado.innerHTML = `<div class="warnbox" style="margin-top:8px;">${escaparHtml(r.problema)}</div>`;
    toast(r.problema, 'bad');
    return;
  }
  let blobs = [];
  try { blobs = await Promise.all(r.lienzos.map(c => new Promise(ok => c.toBlob(ok, 'image/png')))); } catch(e){ blobs = []; }
  if(!blobs.length || blobs.some(b => !b)){ toast('No se pudo armar la imagen del CV. Probá de nuevo.', 'bad'); return; }
  // Nombre al azar (como las fotos): el link es público y no tiene que decir de quién es.
  const rutas = blobs.map(() => `cv/${crypto.randomUUID()}.png`);
  const bucket = sb.storage.from('ninieras-fotos');
  // Que ninguna imagen quede suelta en el bucket público si algo falla: no la usa ninguna ficha.
  const borrarSubidas = async () => { try { await bucket.remove(rutas); } catch(e){ /* nada más que hacer */ } };
  const subidas = await Promise.all(rutas.map((ruta, i) => bucket.upload(ruta, blobs[i], { contentType: 'image/png', upsert: false })
    .then(x => x.error, e => e)));
  const falla = subidas.find(Boolean);
  if(falla){
    if(subidas.some(x => !x)) await borrarSubidas();
    toast(`No se pudo subir el CV (${motivoError(falla)}). No se guardó nada.`, 'bad');
    return;
  }
  const [url, ...paginas] = rutas.map(ruta => bucket.getPublicUrl(ruta).data.publicUrl);
  const cambios = { cv_datos: datos, cv_url: url, cv_generado_en: todayISO(),
    cv_generado_con: { nombre: n.nombre, foto: n.foto || null, lineas: r.lineas, ...(paginas.length ? { paginas } : {}) } };
  let res;
  try { res = await sb.from('ninieras').update(cambios).eq('id', id).select('id'); }
  catch(e){ res = { error: e }; }
  if(res.error || !res.data?.length){
    await borrarSubidas();
    if(esFaltaColumnaCv(res.error)) toast('Falta actualizar la base para el CV nuevo: avisale a Diego. No se guardó nada.', 'bad');
    else if(res.error) toast(`No se pudo guardar el CV: ${motivoError(res.error)}. No se guardó nada.`, 'bad');
    else toast('No se encontró la niñera: puede que la hayan borrado. No se guardó nada.', 'bad');
    return;
  }
  const anteriores = urlsCv(n);
  Object.assign(n, cambios);
  archivosCv.set(id, { url, archivos: armarArchivosCv(blobs, n.nombre) });
  if(anteriores.length) await borrarCvAnterior(anteriores, id);
  filtrarNinieras();
  await abrirCvNinera(id); // la misma pantalla, ahora con "Compartir"
  toast('CV listo.');
}
// El CV anterior se borra para no dejar archivos sueltos, solo si es uno de la app (ninieras-fotos/cv/)
// y ninguna otra ficha lo usa. Si no se puede, solo se anota: el nuevo ya está guardado.
async function borrarCvAnterior(urls, id){
  const rutas = urls.filter(url => !ninierasItems.some(x => x.id !== id && urlsCv(x).includes(url)))
    .map(rutaEnFotosNinieras).filter(ruta => ruta && ruta.startsWith('cv/'));
  if(!rutas.length) return;
  try {
    const { error } = await sb.storage.from('ninieras-fotos').remove(rutas);
    if(error) console.warn('[CV] no se pudo borrar el anterior', error);
  } catch(e){ console.warn('[CV] no se pudo borrar el anterior', e); }
}

// Compartir: el iPhone solo deja abrir el menú de compartir en el mismo toque, sin esperas en el medio,
// así que el archivo se baja antes (al abrir la pantalla) y el botón lo usa ya listo.
function puedeCompartirArchivos(archivos){
  try { return !!(navigator.canShare && navigator.canShare({ files: archivos })); } catch(e){ return false; }
}
// urls: una por página (urlsCv). La primera dice si lo que ya se bajó es de este CV.
function prepararArchivosCv(id, urls, nombre){
  const listo = archivosCv.get(id);
  if(listo && listo.url === urls[0]) return Promise.resolve(listo.archivos);
  return Promise.all(urls.map(url => fetch(url).then(r => { if(!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })))
    .then(blobs => {
      const archivos = armarArchivosCv(blobs, nombre);
      archivosCv.set(id, { url: urls[0], archivos });
      return archivos;
    });
}
async function pintarCvListo(id){
  const n = nineraPorId(id), caja = document.getElementById('cv-listo');
  if(!n || !caja || !n.cv_url || motivoCvViejo(n)) return;
  const urls = urlsCv(n), url = urls[0];
  const fecha = n.cv_generado_en ? ` el ${fmtFechaCv(n.cv_generado_en)}` : '';
  caja.innerHTML = `<div class="cv-listo-caja">
      <div>${escaparHtml(`CV generado${fecha}.`)}</div>
      <div class="cv-listo-botones">
        <button type="button" class="btn primary" id="cv-compartir" disabled onclick="compartirCv(${argJs(id)})"><span class="spinner"></span> Preparando…</button>
        ${urls.map((u, i) => `<a class="btn ghost" href="${urlSegura(u)}" target="_blank" rel="noopener">${urls.length > 1 ? `Ver página ${i + 1}` : 'Ver el CV'}</a>`).join('')}
      </div>
    </div>`;
  let archivos = null;
  try { archivos = await prepararArchivosCv(id, urls, n.nombre); } catch(e){ archivos = null; }
  const btn = document.getElementById('cv-compartir');
  if(!btn || nineraPorId(id)?.cv_url !== url) return;
  if(!archivos){
    btn.outerHTML = `<div class="helper">No se pudo preparar el CV para compartir: abrilo con "${urls.length > 1 ? 'Ver página 1' : 'Ver el CV'}".</div>`;
    return;
  }
  btn.disabled = false;
  btn.textContent = puedeCompartirArchivos(archivos) ? 'Compartir' : 'Descargar';
}
function fmtFechaCv(iso){ const [a, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}/${a}`; }
function compartirCv(id){
  const n = nineraPorId(id), listo = archivosCv.get(id);
  if(!n || !listo || listo.url !== n.cv_url){ toast('El CV todavía se está preparando. Probá de nuevo en un momento.', 'bad'); return; }
  compartirArchivosCv(listo.archivos, `CV de ${n.nombre}`);
}
function compartirArchivosCv(archivos, titulo){
  if(puedeCompartirArchivos(archivos)){
    navigator.share({ files: archivos, title: titulo }).catch(e => {
      if(e?.name === 'AbortError') return; // cerró el menú de compartir
      descargarArchivosCv(archivos);
      toast('No se pudo abrir Compartir: se descargó.', 'bad');
    });
    return;
  }
  descargarArchivosCv(archivos);
}
function descargarArchivosCv(archivos){
  archivos.forEach(f => {
    const u = URL.createObjectURL(f);
    const a = document.createElement('a');
    a.href = u; a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  });
}


/* ============================================================
   Temporadas fuera de Montevideo/Canelones (Punta del Este y alrededores)
   ------------------------------------------------------------
   Muchas niñeras son de Pocitos/Carrasco pero pasan parte del verano en
   Punta. La zona sola no alcanza para saber dónde está cada una en cada
   momento del año, así que para los grupos de zona marcados como
   "fuera_de_montevideo" se guarda en qué quincenas está ahí:
     ninieras.temporada = { "<zona_grupo_id>": [0..23] }
   Quincena q = mes*2 + (0 primera, 1 segunda) -- q=0 es 1-15 de enero,
   q=1 es 16-31 de enero, ... q=23 es 16-31 de diciembre.
   Regla de búsqueda (decidida con Diego/Pau/Delfi):
   - Buscar una zona "fuera" en un período -> solo las que marcaron estar
     ahí en esas quincenas.
   - Buscar una zona de Montevideo/Canelones -> las que están en Punta en
     esas quincenas NO aparecen (no están en Pocitos si están en Punta).
   - Una niñera sin temporada cargada nunca se esconde: aparece igual,
     con el badge "Sin temporada", para no perder a nadie por falta de dato.
   La temporada "vence" cada 1 de setiembre (antes de que arranque el
   verano): si no se actualizó desde entonces vuelve el badge, y se puede
   confirmar con un toque que se repite lo del año pasado.
   ============================================================ */
const TEMP_MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Set','Oct','Nov','Dic'];
const TEMP_TODAS = Array.from({length:24}, (_,i)=>i);
let ninFiltroMeses = new Set(); // meses (0-11) elegidos en el filtro "Cuándo"
let ninTempAbierto = false;

function asegurarEstilosTemporada(){
  if(document.getElementById('estilos-temporada')) return;
  const st = document.createElement('style');
  st.id = 'estilos-temporada';
  st.textContent = `
.temp-meses{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:2px;margin:0 0 3px;}
.temp-meses button{border:none;background:none;padding:0;font-size:10.5px;color:var(--ink-soft);font-family:'Inter',sans-serif;cursor:pointer;text-align:left;}
.temp-meses span{font-size:10.5px;color:var(--ink-soft);}
.temp-strip{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));gap:2px;}
.temp-strip .tq{height:22px;border-radius:4px;background:var(--bg);border:1px solid var(--line);padding:0;cursor:pointer;}
.temp-strip .tq:nth-child(2n){margin-right:2px;}
.temp-strip .tq.on{background:var(--accent);border-color:var(--accent);}
.temp-strip.mini{pointer-events:none;margin-top:5px;max-width:260px;}
.temp-strip.mini .tq{height:6px;border-radius:2px;cursor:default;}
.temp-strip.mini .tq.foco{outline:1.5px solid var(--clay);outline-offset:1px;}
.temp-strip.propuesta .tq.on{background:var(--clay);border-color:var(--clay);}
.temp-row{padding:12px 0;border-bottom:1px solid var(--line);}
.temp-row:last-child{border-bottom:none;}
.temp-row-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:8px;}
.temp-acciones{display:flex;gap:6px;flex-wrap:wrap;align-items:center;}
.mes-chips{display:flex;gap:4px;flex-wrap:wrap;align-items:center;}
.mes-chip{border:1px solid var(--line);background:var(--paper);color:var(--ink-soft);border-radius:100px;padding:4px 10px;font-size:12px;font-family:'Inter',sans-serif;cursor:pointer;}
.mes-chip.on{background:var(--accent);border-color:var(--accent);color:#fff;}
@media (max-width:760px){ .temp-strip .tq{height:26px;} .temp-strip .tq:nth-child(2n){margin-right:1px;} }
`;
  document.head.appendChild(st);
}

/* ---- Lógica compartida ---- */
function gruposFueraDeZonaStr(zonaStr){
  const ids = new Set(zonasNormalizadas(zonaStr).map(z=>grupoDeZona(z)?.id).filter(Boolean));
  return (zonaGruposCache||[]).filter(g=>g.fuera_de_montevideo && ids.has(g.id));
}
function gruposFueraDeNinera(n){ return gruposFueraDeZonaStr(n.zona); }
// Qué calendarios se le muestran para editar: los de sus zonas de afuera, o si no tiene
// ninguna (vive en Montevideo/Canelones), todos los grupos de afuera -- para poder marcar
// que veranea allá.
function gruposParaEditor(n){
  const suyos = gruposFueraDeNinera(n);
  return suyos.length ? suyos : (zonaGruposCache||[]).filter(g=>g.fuera_de_montevideo);
}
// Si marcó alguna quincena en un grupo de afuera y su zona no incluye ninguna zona de ese
// grupo, se le agrega (Punta del Este si está en el grupo) -- si no, nunca aparecería al
// buscar esa zona. Mismo criterio que la página de la niñera y el alta desde Postulantes.
function zonaConTemporada(zonaStr, temporada){
  let zona = (zonaStr||'').trim();
  (zonaGruposCache||[]).filter(g=>g.fuera_de_montevideo).forEach(g=>{
    if(!quincenasDeGrupo(temporada, g.id).length) return;
    if(gruposFueraDeZonaStr(zona).some(x=>x.id===g.id)) return;
    zona = textoZonas([zona, g.nombre].filter(Boolean).join('/'));
  });
  return zona;
}
function grupoFueraDeZona(zonaKey){
  const g = grupoDeZona(zonaKey);
  return g && g.fuera_de_montevideo ? g : null;
}
function inicioTemporadaActual(ref=new Date()){
  // Setiembre (mes 8) arranca la temporada nueva -- de setiembre a agosto del año siguiente.
  const y = ref.getMonth()>=8 ? ref.getFullYear() : ref.getFullYear()-1;
  return new Date(y, 8, 1);
}
function temporadaCargada(n){ return !!n.temporada_actualizada_en; }
// Lugares de cada quincena (etapa 9, 31/10/2026): valen solo si no son nulos, se cargaron desde el 1/9
// (`temporada_lugares_en`) y los cargó ella en la app o el sistema al corregirlos. Lo de la temporada
// pasada, o una respuesta posterior por la página (fuente 'ninera'; 'formulario' es la postulación), no manda.
function lugaresTemporadaVigentes(n){
  const l = n && n.temporada_lugares;
  if(!l || typeof l !== 'object' || !n.temporada_lugares_en) return null;
  if(n.temporada_fuente!=='app' && n.temporada_fuente!=='sistema') return null;
  return new Date(n.temporada_lugares_en) >= inicioTemporadaActual() ? l : null;
}
// 'sin' (nunca se cargó) | 'vieja' (cargada antes del 1 de setiembre) | 'ok'
// Se pide a TODAS las niñeras, no solo a las que ya tienen una zona de afuera: una chica de
// Pocitos puede veranear en Punta y justamente eso es lo que se quiere saber. Confirmar que
// no va ("No va", ninguna quincena marcada) también cuenta como cargada.
function estadoTemporada(n){
  if(!temporadaCargada(n)) return 'sin';
  return new Date(n.temporada_actualizada_en) >= inicioTemporadaActual() ? 'ok' : 'vieja';
}
function quincenasDeGrupo(temporada, grupoId){
  const qs = (temporada||{})[grupoId];
  return Array.isArray(qs) ? qs.map(Number).filter(q=>Number.isInteger(q) && q>=0 && q<24) : [];
}
function quincenasDeMeses(meses){ return [...meses].flatMap(m=>[m*2, m*2+1]).sort((a,b)=>a-b); }
// true | false | null (no se sabe: sin temporada cargada)
function nineraPresenteEnZona(n, zonaKey, q){
  const grupo = grupoFueraDeZona(zonaKey);
  // 31/10/2026: una temporada de la anterior (estado 'vieja') se trata como sin cargar.
  if(estadoTemporada(n)!=='ok'){
    // Vive afuera (todas sus zonas son de afuera, por ejemplo solo Punta del Este): está ahí
    // todo el año aunque no haya cargado la temporada (21/10/2026; 17 niñeras así quedaban
    // fuera del filtro con meses). Si no, no se sabe (puede estar veraneando).
    if(grupo && soloZonasDeAfuera(n)) return true;
    return null;
  }
  if(grupo) return quincenasDeGrupo(n.temporada, grupo.id).includes(q);
  // Zona de Montevideo/Canelones: está, salvo que esa quincena esté en alguna zona de afuera
  // o, con lugares de la app, en un lugar que no sea Montevideo (La Paloma, Fuera del país, Otro).
  const lugares = lugaresTemporadaVigentes(n);
  if(lugares && lugares[String(q)]!=='montevideo' && lugares[String(q)]!==undefined) return false;
  return !gruposFueraDeNinera(n).some(g=>quincenasDeGrupo(n.temporada, g.id).includes(q));
}
function soloZonasDeAfuera(n){
  const zs = zonasNormalizadas(n.zona);
  return zs.length>0 && zs.every(z=>grupoFueraDeZona(claveZona(z)));
}
// Para el filtro: 'todo' | 'parte' | 'nada' | 'desconocido'
// zonaKeys: una clave o una lista (está si está en CUALQUIERA de esas zonas esa quincena).
function coberturaPeriodo(n, zonaKeys, qs){
  if(!qs.length) return 'todo';
  const keys = Array.isArray(zonaKeys) ? zonaKeys : [zonaKeys];
  if(!keys.length) return 'nada';
  let si = 0;
  for(const q of qs){
    const ps = keys.map(k=>nineraPresenteEnZona(n, k, q));
    if(ps.some(p=>p===null)) return 'desconocido';
    if(ps.some(Boolean)) si++;
  }
  return si===qs.length ? 'todo' : (si>0 ? 'parte' : 'nada');
}
/* ---- Editor: una tira de 24 quincenas por grupo de zona "fuera" ---- */
function htmlEditorTemporada(prefix, grupos, temporada, opts={}){
  if(!grupos.length) return '';
  return grupos.map(g=>{
    const qs = new Set(quincenasDeGrupo(temporada, g.id));
    return `
    <div class="temp-editor" data-prefix="${prefix}" data-grupo="${g.id}" style="margin-top:6px;">
      ${grupos.length>1 || opts.mostrarNombreGrupo ? `<div class="helper" style="margin:0 0 4px;">${escaparHtml(g.nombre)}</div>` : ''}
      <div class="temp-meses">${TEMP_MESES.map((m,i)=>`<button type="button" onclick="toggleMesTemporada(this, ${i})" title="Marcar o desmarcar ${TEMP_MESES_LARGO[i]} completo">${m}</button>`).join('')}</div>
      <div class="temp-strip${opts.propuesta?' propuesta':''}">${TEMP_TODAS.map(q=>`<button type="button" class="tq${qs.has(q)?' on':''}" data-q="${q}" onclick="toggleQuincena(this)" title="${q%2?'2da':'1ra'} quincena de ${TEMP_MESES_LARGO[q>>1]}" aria-label="${q%2?'2da':'1ra'} quincena de ${TEMP_MESES_LARGO[q>>1]}" aria-pressed="${qs.has(q)}"></button>`).join('')}</div>
      <div class="helper temp-resumen" style="margin:4px 0 0;">${textoQuincenas([...qs])}</div>
    </div>`;
  }).join('');
}
function htmlMiniTemporada(n, focoQs=[]){
  const grupos = gruposParaEditor(n);
  if(!grupos.length || estadoTemporada(n)!=='ok') return '';
  const foco = new Set(focoQs);
  const qs = new Set(grupos.flatMap(g=>quincenasDeGrupo(n.temporada, g.id)));
  return `<div class="temp-strip mini" aria-hidden="true">${TEMP_TODAS.map(q=>`<span class="tq${qs.has(q)?' on':''}${foco.has(q)?' foco':''}"></span>`).join('')}</div>`;
}
function refrescarResumenEditor(editor){
  const qs = [...editor.querySelectorAll('.tq.on')].map(b=>Number(b.dataset.q));
  const r = editor.querySelector('.temp-resumen');
  if(r) r.textContent = textoQuincenas(qs);
  const prefix = editor.dataset.prefix;
  const btn = document.querySelector(`[data-temp-guardar="${prefix}"]`);
  if(btn){ btn.style.display = ''; btn.dataset.tocado = '1'; }
  avisarCambioFormulario(editor);
}
function ponerEditorTemporada(prefix, temporada){
  document.querySelectorAll(`.temp-editor[data-prefix="${prefix}"]`).forEach(editor=>{
    const qs = new Set(quincenasDeGrupo(temporada, editor.dataset.grupo));
    editor.querySelectorAll('.tq').forEach(b=>{ const on = qs.has(Number(b.dataset.q)); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    refrescarResumenEditor(editor);
  });
}
function toggleQuincena(btn){
  btn.classList.toggle('on');
  btn.setAttribute('aria-pressed', btn.classList.contains('on'));
  refrescarResumenEditor(btn.closest('.temp-editor'));
}
function toggleMesTemporada(btn, mes){
  const editor = btn.closest('.temp-editor');
  const celdas = [editor.querySelector(`.tq[data-q="${mes*2}"]`), editor.querySelector(`.tq[data-q="${mes*2+1}"]`)];
  const prender = !celdas.every(c=>c.classList.contains('on'));
  celdas.forEach(c=>{ c.classList.toggle('on', prender); c.setAttribute('aria-pressed', prender); });
  refrescarResumenEditor(editor);
}
function setTodasQuincenas(prefix, prender){
  document.querySelectorAll(`.temp-editor[data-prefix="${prefix}"]`).forEach(editor=>{
    editor.querySelectorAll('.tq').forEach(c=>{ c.classList.toggle('on', prender); c.setAttribute('aria-pressed', prender); });
    refrescarResumenEditor(editor);
  });
}
function leerEditorTemporada(prefix, temporadaBase){
  // Arranca de lo que ya tenía (así no se pierden grupos que no se muestran en este editor)
  const out = {...(temporadaBase||{})};
  document.querySelectorAll(`.temp-editor[data-prefix="${prefix}"]`).forEach(editor=>{
    out[editor.dataset.grupo] = [...editor.querySelectorAll('.tq.on')].map(b=>Number(b.dataset.q)).sort((a,b)=>a-b);
  });
  return out;
}
function hayEditorTemporada(prefix){ return !!document.querySelector(`.temp-editor[data-prefix="${prefix}"]`); }

/* ---- Filtro "Cuándo" en la lista de niñeras ---- */
function htmlFiltroMeses(){
  return `<div class="mes-chips" id="filt-meses">${TEMP_MESES.map((m,i)=>`<button type="button" class="mes-chip${ninFiltroMeses.has(i)?' on':''}" aria-pressed="${ninFiltroMeses.has(i)}" onclick="toggleFiltroMes(${i})">${m}</button>`).join('')}${ninFiltroMeses.size?`<button type="button" class="smallbtn" style="margin-left:4px;" onclick="limpiarFiltroMeses()">Limpiar</button>`:''}</div>`;
}
function pintarFiltroMeses(){
  const wrap = document.getElementById('filt-meses-wrap');
  if(wrap) wrap.innerHTML = htmlFiltroMeses();
}
function toggleFiltroMes(i){
  ninFiltroMeses.has(i) ? ninFiltroMeses.delete(i) : ninFiltroMeses.add(i);
  pintarFiltroMeses();
  filtrarNinieras();
}
function limpiarFiltroMeses(){ ninFiltroMeses.clear(); pintarFiltroMeses(); filtrarNinieras(); }

/* ---- Badge en la fila de la lista ---- */
function badgeTemporada(n){
  // Con app se la pide la app: a las admins no se les muestra ningún aviso de ella (Diego, 31/10/2026).
  if(n.user_id) return '';
  const est = estadoTemporada(n);
  if(est==='sin') return `<span class="badge warn" style="font-size:10px;padding:2px 8px;">Sin temporada cargada</span>`;
  if(est==='vieja') return `<span class="badge warn" style="font-size:10px;padding:2px 8px;">Temporada sin actualizar</span>`;
  return '';
}

/* ---- Panel "Temporadas de verano" ----
   Lista a TODAS las niñeras activas. Por defecto muestra solo las que faltan (sin temporada o
   de la temporada anterior), que es lo que hay que resolver; "Ver todas" muestra el resto. */
let ninTempVerTodas = false;
let ninTempOmitidas = new Set(); // "Omitir por ahora" en Editar: no se vuelve a pedir en esta sesión
function toggleTemporadasPanel(){ ninTempAbierto = !ninTempAbierto; renderTemporadasPanel(); }
function toggleTemporadasVerTodas(){ ninTempVerTodas = !ninTempVerTodas; renderTemporadasPanel(); }
function renderTemporadasPanel(){
  const wrap = document.getElementById('nin-temporadas-wrap');
  if(!wrap) return;
  asegurarEstilosTemporada();
  if(!(zonaGruposCache||[]).some(g=>g.fuera_de_montevideo)){ pintarSiCambio(wrap, ''); return; }
  const faltan = ninierasItems.filter(n=>estadoTemporada(n)!=='ok');
  const alDia = ninierasItems.filter(n=>estadoTemporada(n)==='ok');
  const inicio = inicioTemporadaActual();
  // Las que tienen app se la pide la app: no cuentan entre las que hay que pedir (31/10/2026).
  const faltanPedir = faltan.filter(n=>!n.user_id);
  // Las que tienen app solo con "Ver todas" (para poder corregirlas), igual que el contador.
  const lista = ninTempVerTodas ? [...faltan, ...alDia] : faltanPedir;
  pintarSiCambio(wrap, `
    <div class="card" style="padding:14px 18px;margin-bottom:14px;${faltanPedir.length?'border-left:3px solid var(--warn);border-radius:0 12px 12px 0;':''}">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;cursor:pointer;" onclick="toggleTemporadasPanel()">
        <h2 style="margin:0;">Temporadas de verano</h2>
        <div class="helper" style="margin:0;">${faltanPedir.length ? `${faltanPedir.length} sin temporada, ` : ''}${alDia.length} al día ${ninTempAbierto?'(tocá para cerrar)':'(tocá para ver)'}</div>
      </div>
      ${ninTempAbierto ? `
        <div class="helper" style="margin:8px 0 8px;">En qué quincenas está cada una en Punta del Este (o la zona de afuera que corresponda). Lo que no esté marcado cuenta como que está en Montevideo o Canelones. Si no va nunca, guardalo vacío y el aviso se va igual. Se pide actualizar cada año desde el 1 de setiembre (esta temporada arrancó el ${inicio.toLocaleDateString('es-UY',{day:'numeric',month:'long',year:'numeric'})}).</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
          <button type="button" class="smallbtn" onclick="copiarMensajeDifusionTemporada()">Copiar mensaje para difusión</button>
          <button type="button" class="smallbtn" onclick="toggleTemporadasVerTodas()">${ninTempVerTodas?'Ver solo las que faltan':`Ver todas (${ninierasItems.length})`}</button>
        </div>
        ${lista.length ? lista.map(filaTemporadaPanel).join('') : '<div class="empty">Están todas al día.</div>'}
      ` : ''}
    </div>`);
}
function textoFuenteTemporada(n){
  if(!n.temporada_actualizada_en) return '';
  const f = new Date(n.temporada_actualizada_en).toLocaleDateString('es-UY',{day:'numeric',month:'short',year:'numeric'});
  const quien = n.temporada_fuente==='app' ? 'la cargó ella en la app' : n.temporada_fuente==='ninera' ? 'la cargó ella' : n.temporada_fuente==='formulario' ? 'del formulario de postulación' : 'cargada por ustedes';
  return `${f}, ${quien}`;
}
// Renglones de lugares de la app (31/10/2026): "En Punta del Este: ..." y uno por cada otro lugar. Vacío
// si no hay temporada al día o si es de la anterior. Escapa todo (el texto de "Otro" lo escribió ella).
function htmlLugaresTemporada(n, estilo='margin:2px 0 0;'){
  return renglonesLugaresTemporada(n).map(f=>`<div class="helper temp-lugar" style="${estilo}">${escaparHtml(f)}</div>`).join('');
}
function renglonesLugaresTemporada(n){
  if(estadoTemporada(n)!=='ok') return [];
  const lugares = lugaresTemporadaVigentes(n);
  const resumen = resumenLugaresTemporada(lugares);
  // Punta sale de `temporada` (sirve también para las que no cargaron lugares); el resto, de los lugares.
  const punta = new Set((zonaGruposCache||[]).filter(g=>g.fuera_de_montevideo).flatMap(g=>quincenasDeGrupo(n.temporada, g.id)));
  resumen.filter(r=>r.etiqueta==='Punta del Este').forEach(r=>r.quincenas.forEach(q=>punta.add(q)));
  const filas = [];
  if(punta.size) filas.push(`En Punta del Este: ${textoQuincenas([...punta].sort((a,b)=>a-b))}`);
  resumen.filter(r=>r.etiqueta!=='Punta del Este').forEach(r=>filas.push(`${r.etiqueta}: ${textoQuincenas(r.quincenas)}`));
  return filas;
}
// Sección "Temporada" de la ficha (31/10/2026): lo mismo que el panel, corto.
function htmlFichaTemporada(n){
  const alDia = estadoTemporada(n)==='ok';
  const cuerpo = alDia
    ? (htmlLugaresTemporada(n, 'margin:2px 0;') || `<div class="helper" style="margin:2px 0;">Toda la temporada en Montevideo.</div>`) + `<div class="helper" style="margin:2px 0;">${escaparHtml(textoFuenteTemporada(n))}</div>`
    : `<div class="helper" style="margin:2px 0;">Sin temporada cargada</div>`;
  return `<div id="vn-temporada" style="margin-top:18px;"><div style="font-weight:600;">Temporada</div>${cuerpo}</div>`;
}
// Cómo estaba cada niñera al pintar su calendario (por prefijo del editor): guardar se compara contra eso.
const ninTempPintada = new Map();
function filaTemporadaPanel(n){
  const prefix = 'tp-'+n.id;
  const grupos = gruposParaEditor(n);
  ninTempPintada.set(prefix, {...n});
  const est = estadoTemporada(n);
  const estadoTxt = est==='sin' ? 'Sin temporada'
    : est==='vieja' ? `Temporada anterior (${textoFuenteTemporada(n)})`
    : `Al día (${textoFuenteTemporada(n)})`;
  return `
    <div class="temp-row" id="temp-row-${n.id}">
      <div class="temp-row-head">
        <div>
          <div style="font-weight:600;">${escaparHtml(n.nombre)}</div>
          <div class="helper" style="margin:0;">${escaparHtml(textoZonasConBarrios(n.zona, n.barrios)||'zona s/d')}</div>
          <div class="helper" style="margin:2px 0 0;color:${est!=='ok'?'var(--warn)':'var(--ink-soft)'};">${estadoTxt}</div>
          ${htmlLugaresTemporada(n)}
          ${n.temporada_comentario ? `<div class="helper" style="margin:2px 0 0;">Comentario: ${escaparHtml(n.temporada_comentario)}</div>` : ''}
        </div>
        <div class="temp-acciones">
          ${est==='vieja' ? `<button type="button" class="smallbtn" onclick="conGuardado(this, ()=>repetirTemporadaAnterior(${argJs(n.id)}))">Repetir lo del año pasado</button>` : ''}
          ${n.user_id ? `<span class="helper temp-la-pide-la-app" style="margin:0;">Se la pide la app</span>` : `<button type="button" class="smallbtn" onclick="pedirTemporadaWhatsapp(${argJs(n.id)})">Pedirle por WhatsApp</button>`}
          <button type="button" class="smallbtn" onclick="setTodasQuincenas(${argJs(prefix)}, true)">Todo el año</button>
          <button type="button" class="smallbtn" onclick="setTodasQuincenas(${argJs(prefix)}, false)">No va</button>
        </div>
      </div>
      ${htmlEditorTemporada(prefix, grupos, n.temporada)}
      <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
        <button type="button" class="smallbtn" data-temp-guardar="${prefix}" style="display:${est==='ok'?'none':''};background:var(--accent);color:#fff;border-color:var(--accent);" onclick="conGuardado(this, ()=>guardarTemporadaPanel(${argJs(n.id)}))">${est==='ok'?'Guardar cambios':'Guardar temporada'}</button>
      </div>
    </div>`;
}
function cambiosDeTemporada(n, temporada){
  const cambios = {
    temporada,
    temporada_actualizada_en: new Date().toISOString(),
    temporada_fuente: 'sistema',
    temporada_propuesta: null, temporada_propuesta_en: null,
  };
  const zona = zonaConTemporada(n.zona, temporada);
  if(zona !== (n.zona||'').trim()) cambios.zona = zona;
  // Lugares de la app (31/10/2026). Con los vigentes se mezclan con lo que marcó la admin: lo que queda
  // en Punta va a 'punta', lo que estaba en 'punta' y ya no, a 'montevideo', el resto (Fuera del país,
  // La Paloma, Otro) no se toca; `temporada_lugares_en` no se manda (sigue siendo de cuando ella cargó).
  // Sin vigentes pero con lugares viejos, se borran los dos para que no vuelvan a valer. Si la fila no
  // trae la columna (base sin migrar) no se manda ninguna.
  const lugares = lugaresTemporadaVigentes(n);
  if(lugares){
    const enPunta = new Set((zonaGruposCache||[]).filter(g=>g.fuera_de_montevideo).flatMap(g=>quincenasDeGrupo(temporada, g.id)));
    const mezcla = {};
    for(let q=0; q<24; q++){
      const v = lugares[String(q)];
      mezcla[String(q)] = enPunta.has(q) ? 'punta' : (v==='punta' ? 'montevideo' : v);
    }
    cambios.temporada_lugares = mezcla;
  } else if(n.temporada_lugares!==undefined && n.temporada_lugares!==null){
    cambios.temporada_lugares = null;
    cambios.temporada_lugares_en = null;
  }
  return cambios;
}
// `prefix`: el calendario desde el que se guarda. Devuelve true si se guardó.
async function guardarTemporadaEnBase(id, prefix, temporada, extra={}){
  const n = nineraPorId(id);
  const antes = ninTempPintada.get(prefix) || {...n};
  const { resultado, cambios, releido } = await guardarNineraSinPisar(antes, ['temporada'], f=>({ ...cambiosDeTemporada(f, temporada), ...extra }));
  if(resultado==='error') return false;
  if(n) Object.assign(n, releido, cambios);
  if(resultado==='ok') return true;
  toast('No se guardó nada: quedó la temporada que ya estaba cargada.', 'bad');
  if(prefix==='paso-temp') cerrarModal();
  // Se repinta aunque el HTML sea el mismo: si no, quedaban marcadas las quincenas que no se guardaron.
  const wrap = document.getElementById('nin-temporadas-wrap');
  if(wrap) wrap._htmlPintado = null;
  refrescarTrasTemporada();
  return false;
}
async function guardarTemporadaPanel(id){
  const n = nineraPorId(id);
  if(!n) return;
  const temporada = leerEditorTemporada('tp-'+id, n.temporada);
  if(!(await guardarTemporadaEnBase(id, 'tp-'+id, temporada))) return;
  toast(`Temporada de ${n.nombre.split(' ')[0]} guardada.`);
  refrescarTrasTemporada();
}
async function repetirTemporadaAnterior(id, despues, prefix='tp-'+id){
  const n = nineraPorId(id);
  if(!n) return;
  // Mismas quincenas que ya tenía -- solo se renueva la fecha de actualización.
  if(!(await guardarTemporadaEnBase(id, prefix, (ninTempPintada.get(prefix) || n).temporada || {}, { temporada_fuente: n.temporada_fuente || 'sistema' }))) return;
  toast(`Listo: ${n.nombre.split(' ')[0]} repite las mismas fechas este año.`);
  refrescarTrasTemporada();
  if(typeof despues==='function') despues();
}
/* Mensaje único para mandar por difusión de WhatsApp: el link general pide el celular, así
   que sirve el mismo para todas. Texto escrito por Pau (30/09/2026). */
// La página de temporada vive en Cloudflare Pages (parentsbreak.pages.dev) para que las
// niñeras no vean la dirección de GitHub.
const TEMPORADA_URL = 'https://parentsbreak.pages.dev/temporada';
function linkTemporadaGeneral(){
  return TEMPORADA_URL;
}
function mensajeDifusionTemporada(){
  return `¡Hola! Les dejamos este formulario para que puedan establecer las fechas en las que estarán disponibles para trabajar en Punta del Este.\n\n${linkTemporadaGeneral()}\n\nGracias☺️`;
}
async function copiarMensajeDifusionTemporada(){
  try{ await navigator.clipboard.writeText(mensajeDifusionTemporada()); toast('Mensaje copiado. Pegalo en la lista de difusión de WhatsApp.'); }
  catch(e){ abrirModal(`<h2 style="margin:0 0 8px;">Mensaje para difusión</h2><div class="helper">Copialo y pegalo en la lista de difusión.</div><textarea style="width:100%;min-height:180px;">${escaparHtml(mensajeDifusionTemporada())}</textarea>`); }
}
/* Recordatorio anual (campanita, cada 1 de octubre): el mensaje listo para mandar por
   difusión, con el link. WhatsApp no deja abrir una lista de difusión directo desde un link,
   así que "Enviar por WhatsApp" abre WhatsApp con el texto y ahí se elige la lista. */
function abrirRecordatorioTemporada(){
  // Solo las que no tienen app: a las otras se la pide la app (31/10/2026).
  const faltan = (ninierasItems||[]).filter(n=>!n.user_id && estadoTemporada(n)!=='ok').length;
  abrirModal(`
    <h2 style="margin:0 0 6px;padding-right:44px;">Pedir la temporada de Punta</h2>
    <div class="helper" style="margin:0 0 12px;">Mandales este mensaje a las niñeras por la lista de difusión. Lo que carguen se guarda solo en su ficha.${faltan?` Hoy hay ${faltan} sin temporada al día.`:''}</div>
    <div style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px 14px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.5;">${escaparHtml(mensajeDifusionTemporada())}</div>
    <div class="confirmbtns" style="margin-top:16px;">
      <a class="btn ghost" style="text-decoration:none;text-align:center;" href="https://wa.me/?text=${encodeURIComponent(mensajeDifusionTemporada())}" target="_blank" rel="noopener">Enviar por WhatsApp</a>
      <button class="btn primary" onclick="copiarMensajeDifusionTemporada()">Copiar mensaje</button>
    </div>`);
}
/* Paso previo al abrir "Editar" de una niñera sin temporada: se pide primero, con la opción
   de omitirlo por ahora (no se vuelve a pedir en esta sesión). */
function abrirPasoTemporada(id){
  const n = nineraPorId(id);
  if(!n) return;
  asegurarEstilosTemporada();
  ninTempPintada.set('paso-temp', {...n});
  const est = estadoTemporada(n);
  abrirModal(`
    <h2 style="margin:0 0 4px;padding-right:32px;">Temporada de ${escaparHtml(n.nombre.split(' ')[0])}</h2>
    <div class="helper" style="margin:0 0 10px;">${est==='vieja'
      ? `Su temporada es del año pasado (${textoFuenteTemporada(n)}). ¿Sigue igual este verano?`
      : 'Todavía no sabemos si veranea afuera de Montevideo. Marcá las quincenas en que está en Punta del Este, o dejalo vacío si no va.'}</div>
    ${htmlEditorTemporada('paso-temp', gruposParaEditor(n), n.temporada)}
    <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
      ${est==='vieja' ? `<button type="button" class="smallbtn" onclick="conGuardado(this, ()=>repetirTemporadaAnterior(${argJs(id)}, ()=>editarNinera(${argJs(id)}), 'paso-temp'))">Repetir lo del año pasado</button>` : ''}
      <button type="button" class="smallbtn" onclick="setTodasQuincenas('paso-temp', true)">Todo el año</button>
      <button type="button" class="smallbtn" onclick="setTodasQuincenas('paso-temp', false)">No va</button>
      <button type="button" class="smallbtn" onclick="pedirTemporadaWhatsapp(${argJs(id)})">Pedirle por WhatsApp</button>
    </div>
    <div class="confirmbtns" style="margin-top:16px;">
      <button class="btn ghost" onclick="omitirPasoTemporada(${argJs(id)})">Omitir por ahora</button>
      <button class="btn primary" onclick="conGuardado(this, ()=>guardarPasoTemporada(${argJs(id)}))">Guardar y seguir</button>
    </div>`);
}
function omitirPasoTemporada(id){ ninTempOmitidas.add(id); editarNinera(id); }
async function guardarPasoTemporada(id){
  const n = nineraPorId(id);
  if(!n) return;
  const temporada = leerEditorTemporada('paso-temp', n.temporada);
  if(!(await guardarTemporadaEnBase(id, 'paso-temp', temporada))) return;
  toast(`Temporada de ${n.nombre.split(' ')[0]} guardada.`);
  refrescarTrasTemporada();
  editarNinera(id);
}
function refrescarTrasTemporada(){
  // Solo se repintan el panel y la lista (con su scroll), sin volver a pedir todo a la base.
  const scroll = guardarScrollMainarea();
  renderTemporadasPanel();
  filtrarNinieras();
  restaurarScrollMainarea(scroll);
}
/* Link personal para que la propia niñera cargue sus fechas desde el celular (sin tener que
   poner su número). Lo que manda se guarda directo como su temporada (función
   temporada-ninera). Borrador de texto, a revisar por Pau/Delfi. */
function linkTemporadaNinera(n){
  return `${TEMPORADA_URL}?t=${n.temporada_token}`;
}
function mensajeTemporadaPara(n){
  const primerNombre = (n.nombre||'').trim().split(' ')[0] || n.nombre;
  return `Hola ${primerNombre}! Te escribimos de Parents’ Break. Estamos armando la agenda de la temporada en Punta del Este y queremos saber en qué fechas vas a estar por allá. Nos marcás las quincenas acá? Es un minuto:\n\n${linkTemporadaNinera(n)}\n\nGracias!`;
}
function pedirTemporadaWhatsapp(id){
  const n = nineraPorId(id);
  if(!n) return;
  if(!n.temporada_token){ toast('Falta el link de esta niñera. Recargá la página e intentá de nuevo.', 'bad'); return; }
  const tel = formatearTelefonoWhatsApp(n.telefono);
  if(!tel){
    navigator.clipboard?.writeText(linkTemporadaNinera(n));
    toast('No tiene teléfono cargado. Copié el link para que se lo mandes por otro lado.');
    return;
  }
  window.open(`https://wa.me/${tel}?text=${encodeURIComponent(mensajeTemporadaPara(n))}`, '_blank');
}

/* ---- Carsitting desde la app (fase 1, etapa 10, 02/11/2026; decisiones 6.7) ----
   La niñera manda los datos y las 7 fotos desde la app (carsitting_datos con enviado_en; las del formulario de Google
   no lo tienen) y una admin lo revisa desde Hoy: "Aprobar" o "Pedir de nuevo" con un comentario. Se escribe con la
   condición de la revisión que tenía al abrir (regla de dos admins a la vez): el trigger carsitting_al_revisar de la base
   aprueba y le avisa, o le manda el comentario por el chat. Las fotos están en el bucket privado ninieras-privado: se
   abren con un link firmado. Con la base sin la migración (sin las columnas: 42703), nada de esto aparece. */
const ESTADOS_CARSITTING = { aprobado: 'Carsitting aprobado', pendiente: 'Carsitting pendiente' };
// "03/10", en Montevideo (es-UY no siempre pone el cero: se arma desde AAAA-MM-DD).
function fechaCortaCarsitting(iso){
  if(!iso) return '';
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_NEGOCIO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
  return `${f.slice(8, 10)}/${f.slice(5, 7)}`;
}
// La fila de la app de una niñera, o la del formulario (sin id en las viejas: por nombre). null si no hay; undefined si
// no se pudo leer.
function filaCarsittingDe(filas, n){
  return filas.find(r => r.enviado_en && r.ninera_id === n.id)
    || filas.find(r => !r.enviado_en && (r.ninera_id === n.id || normaliza(r.ninera_nombre || '') === normaliza(n.nombre || ''))) || null;
}
// "aprobado" (aprobado alguna vez: si actualizó, sigue aprobada mientras se revisa), "revisar", "rehacer", "formulario"
// (lo mandó por el formulario de Google) o "falta".
function estadoCarsitting(c){
  if(!c) return 'falta';
  if(!c.enviado_en) return 'formulario';
  if(c.aprobado_en) return 'aprobado';
  return c.revision === 'rehacer' ? 'rehacer' : 'revisar';
}
const TEXTO_ESTADO_CARSITTING = { aprobado: 'Aprobado', revisar: 'Para revisar', rehacer: 'Le pedimos que corrija algo', formulario: 'Por el formulario de Google', falta: 'No lo completó' };
async function verFotoCarsitting(ruta){
  const { data, error } = await sb.storage.from('ninieras-privado').createSignedUrl(ruta, 600);
  if(error || !data?.signedUrl){ toast('No se pudo abrir la foto'+(error?': '+motivoError(error):'.'), 'bad'); return; }
  window.open(data.signedUrl, '_blank', 'noopener');
}

// Panel plegable "Car sitting" de Niñeras: las activas que hacen traslados, en Completaron (aprobado, para revisar o
// por el formulario), Faltan (con app, sin completar o con algo para corregir) y Sin app ("Invitar a la app" abre su
// ficha, donde está el botón).
let ninCarsittingAbierto = false;
let ninCarsittingFilas = null; // null: sin leer o base sin migrar
async function cargarPanelCarsitting(){
  const { data, error } = await sb.from('carsitting_datos').select('id,ninera_id,ninera_nombre,enviado_en,revision,aprobado_en');
  ninCarsittingFilas = error ? null : (data || []);
  renderPanelCarsitting();
}
function toggleCarsittingPanel(){ ninCarsittingAbierto = !ninCarsittingAbierto; renderPanelCarsitting(); }
async function abrirInvitarCarsitting(id){
  await verNinera(id);
  document.getElementById('vn-app')?.scrollIntoView({ block: 'center' });
}
function renderPanelCarsitting(){
  const wrap = document.getElementById('nin-carsitting-wrap');
  if(!wrap) return;
  const traslados = ninierasItems.filter(n => n.tipo === 'Traslados' || n.tipo === 'Ambas');
  if(ninCarsittingFilas === null || !traslados.length){ pintarSiCambio(wrap, ''); return; }
  const conEstado = traslados.map(n => ({ n, est: estadoCarsitting(filaCarsittingDe(ninCarsittingFilas, n)) }));
  const sinApp = conEstado.filter(x => !x.n.user_id && x.est === 'falta');
  const completaron = conEstado.filter(x => ['aprobado', 'revisar', 'formulario'].includes(x.est));
  const faltan = conEstado.filter(x => x.n.user_id && ['falta', 'rehacer'].includes(x.est));
  const fila = ({ n, est }, boton = '') => `<div class="agendarow cs-fila" style="border-bottom:1px solid var(--line);">
      <div style="min-width:0;cursor:pointer;" onclick="verNinera(${argJs(n.id)})"><b>${escaparHtml(n.nombre)}</b>
        <div class="helper" style="margin:2px 0 0;">${escaparHtml(TEXTO_ESTADO_CARSITTING[est])}</div></div>
      ${boton}
    </div>`;
  const grupo = (titulo, lista, boton) => lista.length ? `<div class="helper" style="margin:12px 0 4px;font-weight:600;">${escaparHtml(`${titulo} (${lista.length})`)}</div>${lista.map(x => fila(x, boton ? boton(x) : '')).join('')}` : '';
  const pendientes = faltan.length + sinApp.length;
  pintarSiCambio(wrap, `<div class="card" id="nin-carsitting" style="padding:14px 18px;margin-bottom:14px;">
    <div style="display:flex;align-items:center;justify-content:space-between;cursor:pointer;" onclick="toggleCarsittingPanel()">
      <span style="font-size:13px;font-weight:600;color:var(--ink-soft);">Car sitting</span>
      <span class="helper" style="margin:0;">${escaparHtml(pendientes ? `Faltan ${pendientes}` : 'Todas completaron')} ${ninCarsittingAbierto ? 'ocultar ▲' : 'ver ▼'}</span>
    </div>
    ${ninCarsittingAbierto ? grupo('Completaron', completaron) + grupo('Faltan', faltan)
      + grupo('Sin app', sinApp, x => `<button class="smallbtn" onclick="abrirInvitarCarsitting(${argJs(x.n.id)})">Invitar a la app</button>`) : ''}
  </div>`);
}

// "Carsitting para revisar" en Hoy: lo que mandaron desde la app y espera una admin.
async function cargarCarsittingParaRevisar(){
  const box = document.getElementById('dash-carsitting');
  if(!box) return;
  const { data, error } = await sb.from('carsitting_datos').select('id,ninera_id,ninera_nombre,enviado_en,aprobado_en')
    .eq('revision', 'pendiente').not('enviado_en', 'is', null).order('enviado_en', { ascending: true });
  if(!document.getElementById('dash-carsitting')) return;
  if(error || !(data || []).length){ box.innerHTML = ''; return; }
  pintarSiCambio(box, `<div class="card cs-revisar-card">
    <h2 style="margin:0 0 6px;">Carsitting para revisar</h2>
    ${data.map(c => `<div class="agendarow cs-revisar-fila" style="border-bottom:1px solid var(--line);">
      <div style="min-width:0;"><b>${escaparHtml(c.ninera_nombre || 'Niñera')}</b>
        <div class="helper" style="margin:2px 0 0;">${escaparHtml(c.aprobado_en
          ? `Actualizó los datos del auto el ${fechaCortaCarsitting(c.enviado_en)} (sigue aprobada con los de antes)`
          : `Lo mandó el ${fechaCortaCarsitting(c.enviado_en)}`)}</div></div>
      <button class="smallbtn" onclick="conGuardado(this, ()=>abrirRevisarCarsitting(${argJs(c.id)}))">Revisar</button>
    </div>`).join('')}
  </div>`);
}
async function abrirRevisarCarsitting(id){
  const { data: c, error } = await sb.from('carsitting_datos').select('*').eq('id', id).maybeSingle();
  if(error || !c){ toast(error ? 'No se pudo abrir el carsitting: ' + motivoError(error) : 'No se encontró ese carsitting.', 'bad'); return; }
  const antes = c.aprobado_datos || null;
  const filasDatos = CAMPOS_CARSITTING.map(k => {
    const v = c[k.clave] || '';
    const previo = antes && (antes[k.clave] || '') !== v ? ` <span class="helper" style="margin:0;">${escaparHtml(`(antes: ${antes[k.clave] || 'vacío'})`)}</span>` : '';
    return `<div><b>${escaparHtml(k.etiqueta.replace(' (opcional)', ''))}</b>${escaparHtml(v || '—')}${previo}</div>`;
  }).join('');
  const fotos = c.fotos || {};
  abrirModal(`<h2>${escaparHtml(`Carsitting de ${c.ninera_nombre || 'la niñera'}`)}</h2>
    <div class="helper">${escaparHtml(c.aprobado_en ? `Actualizó los datos del auto el ${fechaCortaCarsitting(c.enviado_en)}. Sigue aprobada con los de antes hasta que lo revises.` : `Lo mandó el ${fechaCortaCarsitting(c.enviado_en)}.`)}</div>
    <div class="fichadl" style="margin-top:10px;">${filasDatos}</div>
    <div class="cs-fotos" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
      ${FOTOS_CARSITTING.map(([k, etiqueta]) => fotos[k] ? `<button type="button" class="smallbtn" onclick="verFotoCarsitting(${argJs(fotos[k])})">${escaparHtml(etiqueta)}</button>` : '').join('')}
    </div>
    <div id="cs-revisar-warn"></div>
    ${c.revision === 'pendiente' ? `<button class="btn primary" style="width:100%;margin-top:12px;" onclick="conGuardado(this, ()=>revisarCarsitting(${argJs(c.id)}, 'aprobado'))">Aprobar</button>
    <div class="field" style="margin-top:12px;"><label for="cs-comentario">Qué tiene que corregir</label>
      <textarea id="cs-comentario" rows="2" maxlength="500" placeholder="Le llega por el chat"></textarea></div>
    <button class="btn" style="width:100%;" onclick="conGuardado(this, ()=>revisarCarsitting(${argJs(c.id)}, 'rehacer'))">Pedir de nuevo</button>`
    : `<div class="warnbox">Ya se revisó: ${escaparHtml(TEXTO_ESTADO_CARSITTING[estadoCarsitting(c)] || '')}.</div>`}`);
}
async function revisarCarsitting(id, revision){
  const warn = document.getElementById('cs-revisar-warn');
  const aviso = html => { if(warn) warn.innerHTML = html; };
  const cambios = { revision, revisado_por: registradoPorUsuario() || null };
  if(revision === 'rehacer'){
    const comentario = (document.getElementById('cs-comentario')?.value || '').trim();
    if(!comentario){ aviso('<div class="warnbox">Escribí qué tiene que corregir: le llega por el chat.</div>'); return; }
    cambios.comentario = comentario;
  }
  const { data, error } = await sb.from('carsitting_datos').update(cambios).eq('id', id).eq('revision', 'pendiente').select('id');
  if(error){ aviso(/falta_comentario/.test(error.message || '') ? '<div class="warnbox">Escribí qué tiene que corregir: le llega por el chat.</div>' : errBox(error)); return; }
  if(!data || !data.length){ aviso('<div class="warnbox">No se cambió nada: alguien más ya lo revisó (o la niñera lo volvió a mandar). Cerrá para ver cómo quedó.</div>'); return; }
  cerrarModal();
  toast(revision === 'aprobado' ? 'Carsitting aprobado. Si tiene la app, le llega el aviso.' : 'Listo: le llega por el chat lo que tiene que corregir.');
  cargarCarsittingParaRevisar();
}

// "Asignar" un traslado a una niñera sin el carsitting aprobado: se avisa y se deja asignar (decisión 2 de Diego,
// 02/11/2026; el freno va en la etapa 11). Solo a las que tienen la app (orquestador, 02/11/2026): sin app no lo pueden
// completar, y el aviso saltaría en cada traslado. cajaId: dónde va el aviso; si mientras se lee se eligió otra, no
// pinta. Sin la base migrada o si una lectura falla, sin aviso.
async function pintarAvisoCarsitting(cajaId, nineraId, nombre){
  const caja = document.getElementById(cajaId);
  if(!caja) return;
  caja.dataset.ninera = nineraId || '';
  caja.innerHTML = '';
  if(!nineraId) return;
  const [cs, nin] = await Promise.all([
    sb.from('carsitting_datos').select('id').eq('ninera_id', nineraId).not('aprobado_en', 'is', null).limit(1),
    sb.from('ninieras').select('user_id').eq('id', nineraId).maybeSingle(),
  ]);
  const actual = document.getElementById(cajaId);
  if(cs.error || nin.error || !nin.data?.user_id || !actual || actual.dataset.ninera !== nineraId) return;
  if(!(cs.data || []).length) actual.innerHTML = `<div class="warnbox aviso-carsitting-asignar">${escaparHtml(`${nombre} no tiene el carsitting aprobado. La podés asignar igual.`)}</div>`;
}
