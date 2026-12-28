/* ================= FAMILIAS ================= */
let familiasItems = [];
let famBusqueda = '';
let famFiltroZonas = new Set(); // claveZona() de las zonas marcadas en el filtro
function toggleFiltroZonaFam(k, marcada){
  if(k===null) famFiltroZonas.clear();
  else if(marcada) famFiltroZonas.add(k); else famFiltroZonas.delete(k);
  const w = document.getElementById('fam-zonas-filtro');
  if(w) w.innerHTML = htmlFiltroZonas(famFiltroZonas, 'toggleFiltroZonaFam');
  renderFamiliasList();
}
let famDetalleAbierta = null;
function renderFamilias(body){
  body.innerHTML = `
    <div id="fam-riesgo-wrap"></div>
    <div id="fam-zonasnuevas-wrap"></div>
    <div class="card" style="padding:14px 18px;"><div class="grid2">
      <div class="field" style="margin:0;"><label>Buscar familia</label><input type="text" id="fam-buscar" autocomplete="off" placeholder="Nombre..." value="${escaparHtml(famBusqueda)}" oninput="famBusqueda=this.value;renderFamiliasList();"></div>
      <div class="field" style="margin:0;"><button class="btn primary" style="width:100%;margin-top:22px;" onclick="abrirModalNuevaFamilia()">+ Agregar familia</button></div>
    </div>
    <div class="field" style="margin:12px 0 0;"><label>Zonas</label><div id="fam-zonas-filtro">${htmlFiltroZonas(famFiltroZonas, 'toggleFiltroZonaFam')}</div></div>
    </div>
    <div id="familiaslist"></div>
  `;
  famDetalleAbierta = null;
  cargarFamilias();
}
function abrirModalNuevaFamilia(){
  abrirModal(`
    <h2 style="margin:0 0 6px;">Nueva familia</h2>
    <div class="helper" style="margin-bottom:14px;">El precio es por familia: cuánto le cobramos por hora y cuánto le pagamos a la niñera. El margen se calcula solo.</div>
    <div class="grid3">
      <div class="field"><label>Nombre de la familia</label><input type="text" id="fam-nombre"></div>
      <div class="field"><label>Teléfono</label><input type="tel" id="fam-telefono"></div>
    </div>
    ${checklistZonas('fam', '', 'Zona')}
    <div class="grid3">
      <div class="field"><label>Cobro a familia ($/h)</label><input type="number" id="fam-cobro"></div>
      <div class="field"><label>Pago a niñera ($/h)</label><input type="number" id="fam-pago"></div>
    </div>
    <div class="grid2">
      <div class="field"><label>Dirección</label><input type="text" id="fam-direccion" placeholder="Para sugerir origen en traslados"></div>
    </div>
    ${htmlHijosFamilia('fam', [])}
    ${htmlCuentasBancarias('fam', [])}
    ${baseTieneTerminos() ? `<label class="chk" style="margin:4px 0 0;"><input type="checkbox" id="fam-terminos-nueva" ${terminosTildadosAlAlta()?'checked':''} onchange="onFamTerminosNuevaChange()"> Aceptó términos y condiciones</label>
    <div class="field" id="fam-terminos-nueva-fecha-wrap" style="margin:6px 0 10px;display:${terminosTildadosAlAlta()?'':'none'};"><label>Fecha en que los aceptó</label><input type="date" id="fam-terminos-nueva-fecha" value="${todayISO()}"></div>` : ''}
    ${htmlSoloConocidas('fam-solo-conocidas', false)}
    <div class="field"><label>Notas</label><textarea id="fam-notas"></textarea></div>
    <div class="confirmbtns">
      <button class="btn ghost" onclick="cerrarModal()">Cancelar</button>
      <button class="btn primary" onclick="conGuardado(this, ()=>addFamilia())">Agregar familia</button>
    </div>`);
  protegerModal('familia:nueva');
}
/* "No acepta niñeras nuevas" (fase 1, etapa 5, 02/11/2026): familias.solo_conocidas. "Elegir niñeras" les
   ofrece a esa familia solo niñeras que ya fueron a su casa (las demás quedan ocultas con el aviso). La
   columna es de la migración de los pedidos: con la base sin migrar la casilla se muestra igual, pero el
   guardado la saca y avisa (esFaltaColumnaSoloConocidas), como leerFamiliasConTerminos con los términos. */
function htmlSoloConocidas(id, marcada){
  return `<label class="chk" style="margin:4px 0 10px;"><input type="checkbox" id="${id}" ${marcada?'checked':''}> No acepta niñeras nuevas</label>
    <div class="helper" style="margin:-6px 0 10px;">Al elegir niñeras para esta familia se muestran solo las que ya fueron a su casa.</div>`;
}
function esFaltaColumnaSoloConocidas(error){ return !!error && /solo_conocidas/.test(error.message||''); }
const AVISO_FALTA_SOLO_CONOCIDAS = 'Se guardó lo demás. Falta actualizar la base y "No acepta niñeras nuevas" no se guardó. Avisale a Diego.';
// Términos y condiciones al dar de alta (20/10/2026): la casilla solo aparece si la base ya
// tiene la columna (con la base sin migrar, familias no la trae).
function baseTieneTerminos(){
  return !familiasSinTerminos && (!familiasItems.length || familiasItems.some(f=>'terminos_aceptados_el' in f));
}
function onFamTerminosNuevaChange(){
  document.getElementById('fam-terminos-nueva-fecha-wrap').style.display = document.getElementById('fam-terminos-nueva').checked ? '' : 'none';
}
async function addFamilia(){
  const nombre = document.getElementById('fam-nombre').value.trim();
  if(!nombre){ toast('Falta el nombre de la familia.','bad'); return; }
  const aceptoTerminos = !!document.getElementById('fam-terminos-nueva')?.checked;
  const terminosDesde = aceptoTerminos ? document.getElementById('fam-terminos-nueva-fecha').value : null;
  if(aceptoTerminos && !terminosDesde){ toast('Poné la fecha en que aceptó los términos.', 'bad'); return; }
  if(!(await confirmarNombreNuevo(nombre, familiasItems, 'familia'))) return;
  const fam = { nombre, zona:leerZonasChecklist('fam'), telefono:document.getElementById('fam-telefono').value,
    cobro_hora:document.getElementById('fam-cobro').value||null, pago_hora:document.getElementById('fam-pago').value||null,
    direccion:document.getElementById('fam-direccion').value,
    cuenta_bancaria:leerCuentasBancarias('fam'), notas:document.getElementById('fam-notas').value };
  if(aceptoTerminos) fam.terminos_aceptados_el = terminosDesde; // sin marcar no se manda: anda con la base sin migrar
  const soloConocidas = !!document.getElementById('fam-solo-conocidas')?.checked;
  if(soloConocidas) fam.solo_conocidas = true; // igual: sin marcar no se manda
  let { data, error } = await sb.from('familias').insert(fam).select().single();
  let sinSoloConocidas = false;
  if(error && soloConocidas && esFaltaColumnaSoloConocidas(error)){
    delete fam.solo_conocidas;
    sinSoloConocidas = true;
    ({ data, error } = await sb.from('familias').insert(fam).select().single());
  }
  if(error){ toast('No se pudo guardar: '+motivoError(error),'bad'); return; }
  const hijos = leerHijosFamilia('fam');
  if(hijos.length){
    const { error: e2 } = await sb.from('hijos_familia').insert(hijos.map((h,i)=>({...h, familia_id:data.id, orden:i})));
    if(e2){ cerrarModal(); toast('Familia guardada, pero no los hijos: '+motivoError(e2)+(sinSoloConocidas?' Tampoco se guardó "No acepta niñeras nuevas": falta actualizar la base.':''), 'bad'); cargarFamilias(); return; }
  }
  cerrarModal();
  if(sinSoloConocidas) toast(AVISO_FALTA_SOLO_CONOCIDAS.replace('Se guardó lo demás','Se guardó la familia'), 'bad');
  else toast('Familia agregada.');
  cargarFamilias();
}
let famResenaPorNinera = {};
let famHistorialPorFamilia = {};
let famUltimaActividad = {};
let famPausas = []; // pausas de los fijos (vacaciones), solo con los fijos automáticos activados
const FAM_RIESGO_SEMANAS = 6;      // sin sittings hace más de esto = "en riesgo"
const FAM_RIESGO_SNOOZE_DIAS = 30; // al marcar "ya la contacté", no volver a avisar por este tiempo
let famRiesgoAbierto = false;      // arranca cerrado — antes mostraba todas de una, "cartel inmenso"
async function cargarFamilias(){
  await esperarConfigFijos(); // fijos automáticos: saber si hay que sacar los previstos
  // Las zonas se esperan: el filtro, el panel de "barrios sin zona" y el selector de Editar las usan.
  if(!zonaGruposCache) await cargarZonaGrupos();
  const cont = document.getElementById('familiaslist');
  if(!cont) return; // se puede llamar desde otra pantalla (ej. al quitar una asignación fija desde Agenda) — sin esto, rompía ahí.
  cont.innerHTML = '<div class="empty"><span class="spinner dark"></span> Cargando…</div>';
  const necesitaNinieras = !ninierasItems.length;
  const [{data:familias, error: e1}, {data:asignaciones, error: e2}, {data:sittings, error: e3}, {data:resenas}, ninierasRes, pausas] = await Promise.all([
    sb.from('familias').select('*, hijos_familia(*)').order('nombre'),
    sb.from('asignaciones').select('*'),
    leerTodasLasFilas(()=>sinPrevistos(sb.from('sittings_traslados').select('familia_nombre,ninera_nombre,fecha')).order('id')),
    sb.from('resenas_ninieras').select('ninera_nombre,puntuacion'),
    necesitaNinieras ? sb.from('ninieras').select('id,nombre').eq('activa', true) : Promise.resolve({data:null}), // con el id: el fijo guarda ninera_id (auditoría 21/10/2026)
    cargarPausasFijos(),
  ]);
  // También los fijos y los sittings (28/12/2026): sin ellos ninguna familia tenía fijos y todas parecían inactivas.
  const error = e1 || e2 || e3;
  if(error){ cont.innerHTML = errBox(error) + '<button class="btn" onclick="cargarFamilias()">Probar de nuevo</button>'; return; }
  famPausas = pausas || [];
  if(necesitaNinieras && ninierasRes?.data) ninierasItems = ninierasRes.data;
  famResenaPorNinera = {};
  (resenas||[]).forEach(r=>{
    if(r.puntuacion==null) return;
    const k = normaliza(r.ninera_nombre||'');
    if(!k) return;
    if(!famResenaPorNinera[k]) famResenaPorNinera[k] = {suma:0, cant:0};
    famResenaPorNinera[k].suma += Number(r.puntuacion);
    famResenaPorNinera[k].cant += 1;
  });
  famHistorialPorFamilia = {};
  famUltimaActividad = {};
  (sittings||[]).forEach(s=>{
    const kf = normaliza(s.familia_nombre||'');
    const kn = s.ninera_nombre;
    if(kf && kn){
      if(!famHistorialPorFamilia[kf]) famHistorialPorFamilia[kf] = {};
      famHistorialPorFamilia[kf][kn] = (famHistorialPorFamilia[kf][kn]||0) + 1;
    }
    if(kf && s.fecha && (!famUltimaActividad[kf] || s.fecha > famUltimaActividad[kf])) famUltimaActividad[kf] = s.fecha;
  });
  familiasItems = familias.map(f => ({...f, hijos: (f.hijos_familia||[]).slice().sort((a,b)=>a.orden-b.orden), asignaciones: (asignaciones||[]).filter(a=>a.familia_id===f.id)}));
  renderZonasNuevasPanel();
  const wZonas = document.getElementById('fam-zonas-filtro');
  if(wZonas) wZonas.innerHTML = htmlFiltroZonas(famFiltroZonas, 'toggleFiltroZonaFam');
  await cargarConteoIncidentesFamilias();
  renderFamiliasList();
  renderFamiliasEnRiesgo();
  if(famDetalleAbierta){
    if(familiasItems.some(f=>f.id===famDetalleAbierta)) verFamilia(famDetalleAbierta);
    else { famDetalleAbierta = null; cerrarModal(); }
  }
}
function semanasDesde(fechaStr){
  const ms = Date.now() - new Date(fechaStr+'T00:00:00').getTime();
  return Math.floor(ms / (7*24*3600*1000));
}
/* Borrador de mensaje — todavía no es el texto final acordado con Pau/Delfi
   (pendiente #10), así que se puede editar antes de copiarlo. */
function mensajeRiesgoPara(f){
  const primerNombre = (f.nombre||'').trim().split(' ')[0] || f.nombre;
  return `¡Hola ${primerNombre}! Somos de Parents’ Break 💛 Hace un tiempo que no coordinamos ningún sitting con ustedes y queríamos saber cómo están. Si necesitan una niñera o un traslado, contanos y lo vemos. Como agradecimiento por seguir confiando en nosotras, tenemos un 5% de descuento para el próximo servicio. ¡Esperamos su mensaje!`;
}
function toggleFamRiesgo(){ famRiesgoAbierto = !famRiesgoAbierto; renderFamiliasEnRiesgo(); }
function renderFamiliasEnRiesgo(){
  const wrap = document.getElementById('fam-riesgo-wrap');
  if(!wrap) return;
  const enRiesgo = familiasItems.filter(f=>{
    const ultima = famUltimaActividad[normaliza(f.nombre)];
    if(!ultima) return false; // nunca tuvo un sitting registrado — no es que "se enfrió", nunca arrancó
    if(semanasDesde(ultima) < FAM_RIESGO_SEMANAS) return false;
    if(f.contactada_riesgo_en){
      const diasDesdeContacto = Math.floor((Date.now() - new Date(f.contactada_riesgo_en+'T00:00:00').getTime())/(24*3600*1000));
      if(diasDesdeContacto < FAM_RIESGO_SNOOZE_DIAS) return false;
    }
    return true;
  }).sort((a,b)=> famUltimaActividad[normaliza(a.nombre)].localeCompare(famUltimaActividad[normaliza(b.nombre)]));

  if(!enRiesgo.length){ wrap.innerHTML = ''; return; }

  wrap.innerHTML = `
    <div class="card" style="padding:14px 18px;border-left:3px solid var(--clay);margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;cursor:pointer;" onclick="toggleFamRiesgo()">
        <h2 style="margin:0;">Familias en riesgo</h2>
        <div class="helper" style="margin:0;">${enRiesgo.length} sin pedir hace ${FAM_RIESGO_SEMANAS}+ semanas · ${famRiesgoAbierto?'tocá para cerrar ▲':'tocá para ver ▼'}</div>
      </div>
      ${famRiesgoAbierto ? `
      <div class="helper" style="margin:12px 0 12px;">El texto es un borrador — revisalo y ajustalo a tu gusto antes de mandarlo.</div>
      ${enRiesgo.map(f=>{
        const semanas = semanasDesde(famUltimaActividad[normaliza(f.nombre)]);
        return `
        <div class="agendarow" style="border-bottom:1px solid var(--line);align-items:flex-start;flex-wrap:wrap;">
          <div style="flex:1;min-width:220px;">
            <div style="font-weight:600;">${escaparHtml(f.nombre)}</div>
            <div class="helper" style="margin:2px 0 8px;">Hace ${semanas} semana${semanas===1?'':'s'} sin sittings</div>
            <textarea readonly style="width:100%;min-height:70px;font-size:12.5px;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px;" id="fam-riesgo-msj-${f.id}">${escaparHtml(mensajeRiesgoPara(f))}</textarea>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;min-width:150px;">
            ${f.telefono
              ? `<button class="btn primary" style="padding:6px 10px;font-size:12.5px;" onclick="enviarWhatsappRiesgo(${argJs(f.id)})">Enviar por WhatsApp</button>`
              : `<div class="helper" style="margin:0;color:var(--clay-text);">Sin teléfono cargado</div>`}
            <button class="smallbtn" onclick="copiarMensajeRiesgo(${argJs(f.id)})">Copiar mensaje</button>
            <button class="smallbtn" onclick="conGuardado(this, ()=>marcarContactadaRiesgo(${argJs(f.id)}))">Ya la contacté</button>
          </div>
        </div>`;
      }).join('')}` : ''}
    </div>`;
}
/* Uruguay: números locales vienen como "099123456" o "99123456" — wa.me
   necesita el formato internacional completo, sin 0 inicial ni espacios. */
function formatearTelefonoWhatsApp(tel){
  let d = (tel||'').replace(/\D/g,'');
  if(!d) return null;
  if(d.startsWith('598')) return d;
  if(d.startsWith('0')) d = d.slice(1);
  return '598'+d;
}
function enviarWhatsappRiesgo(id){
  const f = familiasItems.find(x=>x.id===id);
  if(!f) return;
  const tel = formatearTelefonoWhatsApp(f.telefono);
  if(!tel){ toast('Esta familia no tiene teléfono cargado — agregalo en su ficha primero.', 'bad'); return; }
  const ta = document.getElementById('fam-riesgo-msj-'+id);
  const texto = ta ? ta.value : mensajeRiesgoPara(f);
  window.open(`https://wa.me/${tel}?text=${encodeURIComponent(texto)}`, '_blank');
}
async function copiarMensajeRiesgo(id){
  const ta = document.getElementById('fam-riesgo-msj-'+id);
  if(!ta) return;
  try{
    await navigator.clipboard.writeText(ta.value);
    toast('Mensaje copiado — pegalo en WhatsApp.');
  }catch(e){
    toast('No se pudo copiar automático — seleccioná el texto a mano.', 'bad');
  }
}
async function marcarContactadaRiesgo(id){
  const { error } = await sb.from('familias').update({contactada_riesgo_en: todayISO()}).eq('id', id);
  if(error){ toast('No se pudo guardar: '+motivoError(error), 'bad'); return; }
  const f = familiasItems.find(x=>x.id===id);
  if(f) f.contactada_riesgo_en = todayISO();
  toast('Anotado — no la vamos a mostrar como urgente por un tiempo.');
  renderFamiliasEnRiesgo();
}
let famIncidentesCount = {};
async function cargarConteoIncidentesFamilias(){
  const { data } = await sb.from('incidentes').select('familia_id,familia_nombre').not('familia_nombre','is',null);
  famIncidentesCount = {};
  (data||[]).forEach(i=>{
    const key = normaliza(i.familia_nombre||'');
    if(!key) return;
    famIncidentesCount[key] = (famIncidentesCount[key]||0) + 1;
  });
}
function renderFamiliasList(){
  const cont = document.getElementById('familiaslist');
  if(!cont) return;
  if(!familiasItems.length){ cont.innerHTML='<div class="empty">Todavía no hay familias cargadas.</div>'; return; }
  const q = normaliza(famBusqueda);
  const filtradas = familiasItems.filter(f=>{
    const matchNombre = !q || normaliza(f.nombre).includes(q);
    const matchZona = coincideFiltroZonas(f.zona, famFiltroZonas);
    return matchNombre && matchZona;
  });
  const countMsg = `<div class="helper" style="margin:0 0 8px;">${filtradas.length} de ${familiasItems.length} familias</div>`;
  if(!filtradas.length){ cont.innerHTML = countMsg + '<div class="empty">Ninguna familia coincide con la búsqueda.</div>'; return; }
  cont.innerHTML = countMsg + '<div class="person-list">' + filtradas.map(f=>{
    const margenFam = (Number(f.cobro_hora)||0) - (Number(f.pago_hora)||0);
    const tieneTarifa = f.cobro_hora || f.pago_hora;
    const badge = tieneTarifa
      ? `<span class="badge ${margenFam>=0?'good':'bad'}" style="font-size:10px;padding:2px 8px;">$${f.cobro_hora||0}/h</span>`
      : `<span class="badge warn" style="font-size:10px;padding:2px 8px;">Sin tarifa</span>`;
    return `
    <div class="person-row">
      <div class="av">${escaparHtml((f.nombre||'?').charAt(0).toUpperCase())}</div>
      <div class="info">
        <div class="name">${escaparHtml(f.nombre)}</div>
        <div class="meta">${escaparHtml(f.zona||'zona s/d')}${escaparHtml((() => { const r = resumenHijosFamilia(f.hijos); return r ? ' · niños: '+r : (f.ninos ? ' · niños: '+f.ninos : ''); })())}</div>
      </div>
      <div class="badge-slot">
        ${badge}
        ${famIncidentesCount[normaliza(f.nombre)] ? `<span class="badge bad" style="font-size:10px;padding:2px 8px;">${famIncidentesCount[normaliza(f.nombre)]} incidente${famIncidentesCount[normaliza(f.nombre)]===1?'':'s'}</span>` : ''}
      </div>
      <div class="rowbtns">
        <button class="smallbtn" onclick="verFamilia(${argJs(f.id)})">Ver ficha</button>
        <button class="smallbtn" onclick="editarFamilia(${argJs(f.id)})">Editar</button>
        <button class="pcard-delete" style="position:static;box-shadow:none;" onclick="conGuardado(this, ()=>eliminarFamilia(${argJs(f.id)}))" title="Eliminar familia" aria-label="Eliminar familia">${ICONS.trash}</button>
      </div>
    </div>`;
  }).join('') + '</div>';
}
function fmtFechaPausa(iso){ return new Date(iso+'T12:00:00').toLocaleDateString('es-UY',{day:'2-digit',month:'2-digit'}); }
function verFamilia(id){
  const f = familiasItems.find(x=>x.id===id);
  if(!f) return;
  famDetalleAbierta = id;
  const margenFam = (Number(f.cobro_hora)||0) - (Number(f.pago_hora)||0);
  const precioHtml = (f.cobro_hora||f.pago_hora) ? `<div class="precio-fam"><span>Cobro: <b>$${f.cobro_hora||0}/h</b></span><span>Pago: <b>$${f.pago_hora||0}/h</b></span><span class="${margenFam>=0?'margenpos':'margenneg'}">Margen: <b>$${margenFam}/h</b></span></div>` : '<div class="helper" style="color:var(--clay-text);">Sin precio cargado — editá la familia para ponerlo.</div>';
  // Fijos vigentes arriba; los que ya terminaron (cambio de niñera, fin del fijo) quedan
  // abajo como historial, editables por si la fecha estaba mal cargada.
  const hoyFam = todayISO();
  const filaAsig = a=>{
    const dias = (a.dias||[]).join(' ');
    const horario = a.hora_inicio ? `${a.hora_inicio.slice(0,5)}${a.hora_fin?'–'+a.hora_fin.slice(0,5):''}` : '—';
    const terminado = asignacionTerminada(a, hoyFam);
    // Pausas (vacaciones) de este fijo que todavía no terminaron: se ven y se quitan acá
    // también, no solo desde la Agenda (06/10/2026).
    const pausasHtml = famPausas.filter(p=>p.asignacion_id===a.id && p.hasta >= hoyFam).map(p=>`<div class="helper fam-pausa" style="margin:2px 0 0;">Pausado del ${fmtFechaPausa(p.desde)} al ${fmtFechaPausa(p.hasta)}${p.motivo?' · '+escaparHtml(p.motivo):''} <button class="smallbtn" onclick="conGuardado(this, ()=>quitarPausaFijo(${argJs(p.id)}))">Quitar pausa</button></div>`).join('');
    return `<tr><td>${escaparHtml(a.ninera_nombre)}</td><td>${tipoAsignacion(a)==='traslado'?'Traslado':'Sitting'} · ${dias||'—'} · ${horario}${tipoAsignacion(a)==='traslado' && a.cobro_traslado!=null ? ` · $${Number(a.cobro_traslado).toLocaleString('es-UY')} / $${Number(a.pago_traslado||0).toLocaleString('es-UY')}` : ''}<div class="helper" style="margin:2px 0 0;">${textoVigencia(a)}</div>${pausasHtml}</td><td><div class="tablecell-btns"><button class="smallbtn" onclick="abrirModalVigenciaAsignacion(${argJs(a.id)})">${tipoAsignacion(a)==='traslado' && 'cobro_traslado' in a ? 'Vigencia y precio' : 'Vigencia'}</button>${terminado || !fijosAutomaticosActivos ? '' : `<button class="smallbtn" onclick="abrirModalPausarFijo(${argJs(a.id)})">Pausar</button>`}${terminado ? '' : `<button class="smallbtn danger" onclick="abrirModalTerminarFijo(${argJs(a.id)})">Terminar</button>`}</div></td></tr>`;
  };
  const ordenAsig = (x,y)=>(y.vigente_desde||'').localeCompare(x.vigente_desde||'');
  const asigRows = (f.asignaciones||[]).filter(a=>!asignacionTerminada(a, hoyFam)).sort(ordenAsig).map(filaAsig).join('');
  const asigTerminadas = (f.asignaciones||[]).filter(a=>asignacionTerminada(a, hoyFam)).sort(ordenAsig);
  const historialFam = famHistorialPorFamilia[normaliza(f.nombre)] || {};
  const historialNombres = Object.keys(historialFam);
  const historialHtml = historialNombres.length ? `
    <div style="margin-top:14px;">
      <div class="card-section-title">Niñeras que trabajaron con esta familia</div>
      ${historialNombres.map(nn=>{
        const cant = historialFam[nn];
        const res = famResenaPorNinera[normaliza(nn)];
        const promedio = res ? (res.suma/res.cant).toFixed(1) : null;
        const colorProm = promedio===null ? 'var(--ink-soft)' : (Number(promedio)>=4 ? 'var(--good)' : Number(promedio)>=3 ? '#7A5A16' : 'var(--clay-text)');
        return `<div class="agendarow" style="border-bottom:1px solid var(--line);">
          <div>${escaparHtml(nn)} <span style="color:var(--ink-soft);font-size:12px;">· ${cant} ${cant===1?'sitting/traslado':'sittings/traslados'}</span></div>
          <div style="font-weight:600;color:${colorProm};">${promedio!==null ? '★ '+promedio+'/5 ('+res.cant+')' : 'Sin reseñas'}</div>
        </div>`;
      }).join('')}
    </div>` : '';
  abrirModal(`
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:6px;padding-right:44px;">
      <h2 style="margin:0;flex:1 1 200px;min-width:0;">${escaparHtml(f.nombre)}</h2>
      <div style="display:flex;gap:6px;">
        <button class="smallbtn" onclick="abrirModalIncidente(${argJs({familia_id:f.id, familia_nombre:f.nombre})})">+ Registrar incidente</button>
        <button class="btn primary" style="padding:7px 14px;font-size:12.5px;" onclick="editarFamilia(${argJs(f.id)})">Editar</button>
      </div>
    </div>
    <div class="helper">${escaparHtml(f.zona||'zona s/d')} ${escaparHtml(f.telefono?'· '+f.telefono:'')}</div>
    ${precioHtml}
    <div id="fam-precios-nin" data-familia="${escaparHtml(f.id)}" style="margin:10px 0 14px;"></div>
    ${'terminos_aceptados_el' in f ? htmlTerminosFamilia(f) : ''}
    ${f.solo_conocidas?`<div class="helper"><b>No acepta niñeras nuevas.</b> Al elegir niñeras se muestran solo las que ya fueron a su casa.</div>`:''}
    ${f.frecuencia_cobro?`<div class="helper">Frecuencia de cobro: ${escaparHtml(f.frecuencia_cobro)}</div>`:''}
    ${f.direccion?`<div class="helper">Dirección: ${escaparHtml(f.direccion)}</div>`:''}
    ${textoHijosFamilia(f.hijos) ? `<div class="helper">Niños:<br>${textoHijosFamilia(f.hijos)}</div>` : (f.ninos ? `<div class="helper">Niños: ${escaparHtml(f.ninos)}</div>` : '')}
    ${f.cuenta_bancaria && f.cuenta_bancaria.length ? `<div class="helper">Cuenta: ${escaparHtml(textoCuentasBancarias(f.cuenta_bancaria))}</div>` : ''}
    ${f.notas?`<div class="helper">${escaparHtml(f.notas)}</div>`:''}
    ${historialHtml}
    <div id="fam-app" data-familia="${escaparHtml(f.id)}" style="margin-top:14px;"></div>
    <div id="fam-saldo" style="margin-top:14px;"></div>
    <div id="fam-variantes" style="margin-top:14px;"></div>
    <div id="fam-fichas" data-familia="${escaparHtml(f.id)}" style="margin-top:14px;"></div>
    <div id="fam-dijeron" data-familia="${escaparHtml(f.id)}" style="margin-top:14px;"></div>
    <div id="fam-incidentes" style="margin-top:14px;"></div>
    <div class="card-section-title">Niñeras asignadas</div>
    <div class="tablewrap"><table class="asigtable"><thead><tr><th>Niñera asignada</th><th>Días y horario</th><th></th></tr></thead>
      <tbody>${asigRows || '<tr><td colspan="3" style="color:var(--ink-soft);">Sin niñeras asignadas todavía.</td></tr>'}</tbody></table></div>
    ${asigTerminadas.length ? `<div class="helper" style="margin:10px 0 4px;">Fijos que ya terminaron</div>
    <div class="tablewrap"><table class="asigtable"><tbody>${asigTerminadas.map(filaAsig).join('')}</tbody></table></div>` : ''}
    <div class="grid3" style="margin-top:14px;">
      <div class="field" style="position:relative;"><label>Niñera</label>
        <input type="text" id="asig-nombre-${f.id}" autocomplete="off">
        <div id="asig-nombre-${f.id}-dropdown" class="autocomplete-dropdown" style="display:none;"></div>
      </div>
      <div class="field"><label>Hora inicio</label>${selectHora('asig-horaini-'+f.id)}</div>
      <div class="field"><label>Hora fin</label>${selectHora('asig-horafin-'+f.id)}</div>
    </div>
    <label class="chk" style="margin:-4px 0 10px;"><input type="checkbox" id="asig-cruza-${f.id}"> Termina al día siguiente</label>
    <div class="grid3">
      <div class="field"><label>Tipo</label><select id="asig-tipo-${f.id}"><option value="sitting">Sitting</option><option value="traslado">Traslado</option></select></div>
      <div class="field"><label>Desde</label><input type="date" id="asig-desde-${f.id}" value="${hoyFam}"></div>
    </div>
    <div class="grid2">
      <div class="field"><label>Cobro por traslado (solo traslados)</label><div class="moneyfield"><input type="number" id="asig-cobro-${f.id}"></div></div>
      <div class="field"><label>Pago a la niñera por traslado</label><div class="moneyfield"><input type="number" id="asig-pago-${f.id}"></div></div>
    </div>
    <div class="field"><label>Días</label>
      <div class="dayrow" id="asig-dias-${f.id}">
        ${['L','M','X','J','V','S','D'].map(d=>`<button type="button" class="daybtn" onclick="this.classList.toggle('selected')">${d}</button>`).join('')}
      </div>
    </div>
    <button class="smallbtn" onclick="conGuardado(this, ()=>addAsignacion(${argJs(f.id)}))">+ Asignar niñera</button>`);
  // Buscador de la app, no la lista nativa: en el iPhone "pia" no encontraba "Pía" (25/10/2026).
  attachAutocomplete('asig-nombre-'+f.id, 'asig-nombre-'+f.id+'-dropdown', ()=>ninierasItems, ()=>{}, {sinCoincidencias:''});
  renderIncidentesEnFicha('fam-incidentes', 'familia', f.id, f.nombre);
  pintarSaldoEnFicha('fam-saldo', 'familia', f.id, f.nombre);
  pintarVariantesEnFicha(f.id);
  pintarPreciosNineraEnFicha(f.id);
  pintarLoQueDijeronNinieras(f.id); // etapa 7 (pedidos.js)
  pintarFichasFamilia(f.id); // etapa 8
  pintarAppFamilia(f.id);
}
/* ---- Mensajes con una familia (app de madres, 28/12/2026) ----
   Una conversación por familia, en su propio modal: se abre desde Hoy, la campanita, el push o su ficha. La admin escribe
   directo en familia_mensajes (la base deja solo de 'admin'); lo de la madre llega por Realtime. Sin la tabla (base sin
   migrar) no se muestra nada. Los estilos y la hora son los del chat de las niñeras (ninieras.js). */
let mensajesFamSinMigrar = null; // null: todavía no se sabe
let canalMensajesFamHoy = null;
let mensajesFamAbiertos = null;  // { familiaId, filas } de la conversación a la vista

/* ---- La app de una familia en su ficha (28/12/2026) ----
   Los adultos que entran (familia_cuentas): sumarlos, mandarles el link, corregirlos y cortarles el acceso. El link lo crea la
   base (crear_invitacion_familia) y nunca sale solo: la admin lo copia o abre WhatsApp. Sin la tabla no se muestra nada. */
// Apagado hasta que salga la app de madres (28/12/2026): puede faltar meses y nadie tiene que invitar antes. Para abrirla, en true.
// Con alguien ya sumado se muestra igual, para poder cortarle el acceso.
let APP_FAMILIAS_ABIERTA = false;
let adultosFicha = [];
let adultoEnEdicion = null; // { familiaId, id, nombre, celular } del formulario a la vista

// Pura. c: el adulto, con su última invitación y si tiene los avisos prendidos.
function estadoAdultoFamilia(c){
  if(!c.activa) return { texto: 'No puede entrar', linkVigente: false };
  if(c.user_id) return { texto: `${c.app_activada_en ? `Entra desde el ${fechaCortaApp(c.app_activada_en)}` : 'Creó su cuenta'}${c.avisos == null ? '' : c.avisos ? ', con avisos' : ', sin avisos'}`, linkVigente: false };
  const i = c.invitacion;
  if(!i || i.usada_en || i.reemplazada_en) return { texto: 'Sin invitar', linkVigente: false };
  if(Date.parse(i.vence_en) <= Date.now()) return { texto: `Link vencido el ${fechaCortaApp(i.vence_en)}`, linkVigente: false };
  return { texto: `Link creado el ${fechaCortaApp(i.creada_en)}, vence el ${fechaCortaApp(i.vence_en)}`, linkVigente: true };
}
async function pintarAppFamilia(familiaId){
  const { data, error } = await sb.from('familia_cuentas').select('id,nombre,celular,activa,user_id,app_activada_en,familia_invitaciones(creada_en,vence_en,usada_en,reemplazada_en)')
    .eq('familia_id', familiaId).order('creada_en');
  const caja = () => { const c = document.getElementById('fam-app'); return c?.dataset.familia === familiaId ? c : null; };
  if(!caja()) return;
  if(!APP_FAMILIAS_ABIERTA && !error && !data.length){ caja().innerHTML = ''; return; }
  const titulo = '<div class="card-section-title">App de la familia</div>';
  if(error){
    if(!esFaltaTabla(error)) caja().innerHTML = `${titulo}<div class="helper">No se pudo leer quién entra a la app. <button class="btn ghost" style="min-height:44px;" onclick="pintarAppFamilia(${argJs(familiaId)})">Reintentar</button></div>`;
    return;
  }
  const conCuenta = data.filter(c=>c.activa && c.user_id).map(c=>c.user_id);
  const push = conCuenta.length ? await sb.from('push_subscriptions').select('user_id').in('user_id', conCuenta) : { data: [] };
  if(!caja()) return;
  adultosFicha = data.map(c=>({ ...c, invitacion: (c.familia_invitaciones || []).slice().sort((a,b)=>Date.parse(b.creada_en) - Date.parse(a.creada_en))[0] || null, avisos: push.error ? null : push.data.some(p=>p.user_id === c.user_id) }));
  caja().innerHTML = `${titulo}
    ${adultosFicha.map(c=>{
      const e = estadoAdultoFamilia(c);
      const boton = (texto, al)=>`<button class="smallbtn" style="min-height:44px;" onclick="${al}">${texto}</button>`;
      return `<div class="adulto-app" style="padding:8px 0;border-bottom:1px solid var(--line);">
        <div style="overflow-wrap:anywhere;"><b>${escaparHtml(c.nombre)}</b>, ${escaparHtml('0'+c.celular.slice(3))}</div>
        <div class="helper" style="margin:2px 0 6px;">${escaparHtml(e.texto)}</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${c.activa ? boton(c.user_id ? 'Link para cambiar la contraseña' : e.linkVigente ? 'Mandar otro link' : 'Invitar a la app', `conGuardado(this, ()=>invitarAdultoFamilia(${argJs(c.id)}))`) : ''}
          ${boton('Corregir', `abrirAdultoFamilia(${argJs(familiaId)}, ${argJs(c.id)})`)}
          ${c.activa && c.user_id ? boton('Cortar el acceso', `conGuardado(this, ()=>cambiarAccesoAdulto(${argJs(c.id)}, false))`) : ''}
          ${c.activa ? '' : boton('Volver a darle acceso', `conGuardado(this, ()=>cambiarAccesoAdulto(${argJs(c.id)}, true))`)}
          ${c.activa && c.user_id ? '' : boton('Quitar', `conGuardado(this, ()=>quitarAdultoFamilia(${argJs(c.id)}))`)}
        </div>
      </div>`;
    }).join('') || '<div class="helper">Todavía no entra nadie. Sumá a la madre, al padre o a quien pida la niñera.</div>'}
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;">
      <button class="btn ghost" style="min-height:44px;" onclick="abrirAdultoFamilia(${argJs(familiaId)})">+ Sumar a alguien</button>
      ${conCuenta.length && !mensajesFamSinMigrar ? `<button class="btn ghost" style="min-height:44px;" onclick="abrirMensajesFamilia(${argJs(familiaId)})">Mensajes de la app</button>` : ''}
    </div>`;
}
function abrirAdultoFamilia(familiaId, id = null){
  const c = id ? adultosFicha.find(x=>x.id===id) : null;
  if(id && !c){ pintarAppFamilia(familiaId); return; }
  cerrarAdultoFamilia();
  // El primero, con el celular de la ficha si es uno solo y uruguayo.
  const deLaFicha = normalizarCelular(familiasItems.find(f=>f.id===familiaId)?.telefono);
  const celular = c ? c.celular : (adultosFicha.length ? null : deLaFicha);
  adultoEnEdicion = { familiaId, id, nombre: c?.nombre || '', celular: c?.celular || '', tieneCuenta: !!c?.user_id };
  const overlay = document.createElement('div');
  overlay.className = 'confirmoverlay';
  overlay.id = 'adulto-overlay';
  overlay.innerHTML = `<div class="confirmbox" role="dialog" aria-label="Quién entra a la app">
    <h2 style="margin:0 0 12px;">${c ? 'Corregir los datos' : 'Sumar a alguien'}</h2>
    <div class="field"><label for="adulto-nombre">Nombre</label><input type="text" id="adulto-nombre" maxlength="80" autocomplete="off" value="${escaparHtml(c?.nombre || '')}"></div>
    <div class="field"><label for="adulto-celular">Celular</label><input type="tel" id="adulto-celular" autocomplete="off" placeholder="099 123 456" value="${celular ? escaparHtml('0'+celular.slice(3)) : ''}">
      <div class="helper" style="margin:4px 0 0;">Con este número entra a la app.${c?.user_id ? ' Si lo cambiás, su cuenta se borra y hay que mandarle un link nuevo.' : ''}</div></div>
    <div id="adulto-warn" role="alert"></div>
    <div class="confirmbtns" style="margin-top:14px;"><button class="btn ghost" onclick="cerrarAdultoFamilia()">Cancelar</button>
      <button class="btn primary" onclick="conGuardado(this, ()=>guardarAdultoFamilia())">Guardar</button></div>
  </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(()=>overlay.classList.add('show'));
}
function cerrarAdultoFamilia(){
  adultoEnEdicion = null;
  const o = document.getElementById('adulto-overlay');
  if(!o) return;
  o.classList.remove('show');
  o.id = '';
  setTimeout(()=>o.remove(), 180);
}
async function guardarAdultoFamilia(){
  const ui = adultoEnEdicion, aviso = t=>{ if(ui === adultoEnEdicion) document.getElementById('adulto-warn').innerHTML = `<div class="warnbox">${escaparHtml(t)}</div>`; else toast(t, 'bad'); };
  if(!ui) return;
  const nombre = document.getElementById('adulto-nombre').value.trim().replace(/\s+/g, ' ');
  const celular = normalizarCelular(document.getElementById('adulto-celular').value);
  if(!nombre) return aviso('Poné el nombre.');
  if(!celular) return aviso('Poné un celular uruguayo, por ejemplo 099 123 456.');
  if(ui.tieneCuenta && celular !== ui.celular && !(await confirmarAccion('Si cambiás el celular, su cuenta se borra y deja de entrar hasta que le mandes un link nuevo. ¿Cambiarlo?', 'Cambiar el celular'))) return;
  // Con lo que tenía al abrir: si otra admin lo cambió, no se pisa.
  let cambio = ui.id && sb.from('familia_cuentas').update({ nombre, celular }).eq('id', ui.id).eq('nombre', ui.nombre).eq('celular', ui.celular);
  // Si creó su cuenta mientras tanto, cambiar el celular se la borraría sin haberlo avisado.
  if(ui.id && !ui.tieneCuenta && celular !== ui.celular) cambio = cambio.is('user_id', null);
  const { data, error } = ui.id
    ? await cambio.select('id')
    : await sb.from('familia_cuentas').insert({ familia_id: ui.familiaId, nombre, celular }).select('id');
  if(error?.code === '23505'){
    const { data: otra } = await sb.from('familia_cuentas').select('nombre,familias(nombre)').eq('celular', celular).maybeSingle();
    return aviso(otra ? `Ese celular ya es el de ${otra.nombre}, en ${otra.familias?.nombre || 'otra familia'}. Cada celular entra a una sola familia.` : 'Ese celular ya está cargado en una familia.');
  }
  if(error) return aviso('No se pudo guardar: '+motivoError(error));
  if(!data.length){ aviso('Alguien más lo cambió recién. Cerrá y volvé a abrirlo.'); pintarAppFamilia(ui.familiaId); return; }
  if(ui === adultoEnEdicion) cerrarAdultoFamilia();
  toast(ui.id ? 'Datos guardados.' : 'Listo. Ahora mandale el link.');
  await pintarAppFamilia(ui.familiaId);
}
async function invitarAdultoFamilia(id){
  const c = adultosFicha.find(x=>x.id===id), familiaId = document.getElementById('fam-app')?.dataset.familia;
  if(!c) return;
  if(estadoAdultoFamilia(c).linkVigente && !(await confirmarAccion('Ya tiene un link vigente, que deja de servir si creás otro. ¿Crear otro?', 'Crear otro link'))) return;
  const { data, error, status } = await sb.rpc('crear_invitacion_familia', { p_cuenta_id: id });
  const fila = Array.isArray(data) ? data[0] : data;
  if(error || !fila?.token){ toast('No se pudo crear el link: '+motivoInvitacion(error, status), 'bad'); return; }
  const link = `${new URL('familia/', location.href).href}?i=${encodeURIComponent(fila.token)}`, nombre = c.nombre.split(' ')[0];
  invitacionAppMensaje = fila.es_reset
    ? `¡Hola ${nombre}! Con este link podés crear una contraseña nueva para la app de Parents' Break:\n${link}\n${valeInvitacion(fila.vence_en)}`
    : `¡Hola ${nombre}! Ahora también podés pedir niñera y escribirnos desde la app de Parents' Break. Entrá acá para crear tu contraseña:\n${link}\n${valeInvitacion(fila.vence_en)} Si preferís, por WhatsApp seguimos igual que siempre.`;
  mostrarInvitacionApp(fila.es_reset, nombre, c.celular);
  await pintarAppFamilia(familiaId);
}
async function cambiarAccesoAdulto(id, activa){
  const c = adultosFicha.find(x=>x.id===id), familiaId = document.getElementById('fam-app')?.dataset.familia;
  if(!c || (!activa && !(await confirmarAccion(`¿Cortarle el acceso a ${c.nombre}? No va a poder entrar a la app ni recibir avisos. Se lo podés volver a dar.`, 'Cortar el acceso')))) return;
  const { data, error } = await sb.from('familia_cuentas').update({ activa }).eq('id', id).eq('activa', !activa).select('id');
  if(error){ toast('No se pudo guardar: '+motivoError(error), 'bad'); return; }
  toast(!data.length ? 'Alguien más ya lo había cambiado.' : activa ? 'Ya puede entrar de nuevo.' : 'Acceso cortado.', data.length ? undefined : 'bad');
  await pintarAppFamilia(familiaId);
}
async function quitarAdultoFamilia(id){
  const c = adultosFicha.find(x=>x.id===id), familiaId = document.getElementById('fam-app')?.dataset.familia;
  if(!c || !(await confirmarAccion(c.user_id ? `¿Quitar a ${c.nombre} de la app? Su cuenta se borra para siempre. Los mensajes y pedidos que hizo quedan.` : `¿Quitar a ${c.nombre} de la app?${c.invitacion ? ' El link que le mandaste deja de servir.' : ''}`, 'Quitar'))) return;
  // Con el estado que se vio: si justo creó su cuenta, no se borra sin avisar.
  const borrado = sb.from('familia_cuentas').delete().eq('id', id).eq('activa', c.activa);
  const { data, error } = await (c.user_id ? borrado : borrado.is('user_id', null)).select('id');
  if(error){ toast('No se pudo quitar: '+motivoError(error), 'bad'); return; }
  toast(data.length ? 'Listo, ya no está en la app.' : 'No se quitó: cambió recién. Mirá cómo quedó.', data.length ? undefined : 'bad');
  await pintarAppFamilia(familiaId);
}
async function abrirMensajesFamilia(familiaId){
  asegurarEstilosChat();
  abrirModal(`<h2 style="margin:0 44px 10px 0;" id="fammsj-titulo">Mensajes</h2>
    <div id="fammsj-hilo" class="chatf-hilo" aria-live="polite"><div class="helper">Cargando…</div></div>
    <div class="chatf-escribir">
      <textarea id="fammsj-texto" rows="2" maxlength="2000" oninput="guardarBorradorMensajeFam(${argJs(familiaId)}, this)" placeholder="Escribile a la familia" aria-label="Escribile a la familia"></textarea>
      <button class="btn primary" onclick="conGuardado(this, ()=>enviarMensajeFam(${argJs(familiaId)}))">Enviar</button>
    </div>
    <div class="helper" id="fammsj-avisos" style="margin-top:8px;">Lo ve cuando abre la app. Si es urgente, WhatsApp.</div>`);
  const conversacion = mensajesFamAbiertos = { familiaId, filas: [] };
  document.getElementById('fammsj-texto').value = leerBorrador('mensajefam:'+familiaId)?.texto || '';
  // El canal antes que la lectura: lo que llegue mientras carga no se pierde (se suma por id).
  const canal = sb.channel(`mensajes-familia-${familiaId}-${modalToken}`)
    .on('postgres_changes', { event:'INSERT', schema:'public', table:'familia_mensajes', filter:`familia_id=eq.${familiaId}` }, p=>{
      if(p?.new) sumarMensajesFam(conversacion, [p.new]);
    }).subscribe();
  alCerrarModal(()=>{
    if(mensajesFamAbiertos === conversacion) mensajesFamAbiertos = null;
    sb.removeChannel(canal).catch(e=>console.error('[mensajes] al quitar el canal', e));
  });
  await Promise.all([cargarMensajesFam(conversacion), decirSiLeLleganAvisosFam(conversacion)]);
}
// Si algún adulto tiene los avisos prendidos en su celular. Si no se puede saber, queda el texto de siempre.
async function decirSiLeLleganAvisosFam(conversacion){
  const cuentas = await sb.from('familia_cuentas').select('user_id').eq('familia_id', conversacion.familiaId).eq('activa', true).not('user_id', 'is', null);
  if(cuentas.error || !cuentas.data.length) return;
  const { data, error } = await sb.from('push_subscriptions').select('id').in('user_id', cuentas.data.map(c=>c.user_id)).limit(1);
  if(error || mensajesFamAbiertos !== conversacion) return;
  document.getElementById('fammsj-avisos').textContent = data.length ? 'Le llega un aviso al celular. Si es urgente, WhatsApp.' : 'No tiene los avisos activados: lo ve cuando abre la app. Si es urgente, WhatsApp.';
}
async function cargarMensajesFam(conversacion){
  const [mensajes, familia] = await Promise.all([
    sb.from('familia_mensajes').select('id,de,autor,texto,creado_en,leido_admin_en').eq('familia_id', conversacion.familiaId).order('creado_en', { ascending:false }).limit(200),
    sb.from('familias').select('nombre').eq('id', conversacion.familiaId).maybeSingle(),
  ]);
  if(mensajesFamAbiertos !== conversacion) return;
  if(familia.data) document.getElementById('fammsj-titulo').textContent = 'Mensajes con '+familia.data.nombre;
  if(mensajes.error){
    if(conversacion.leidos) return; // releía al volver al panel: queda lo que ya estaba a la vista
    document.getElementById('fammsj-hilo').innerHTML = `<div class="helper">No se pudieron leer los mensajes: ${escaparHtml(motivoError(mensajes.error))}. <button class="btn ghost" style="min-height:44px;" onclick="cargarMensajesFam(mensajesFamAbiertos)">Reintentar</button></div>`;
    return;
  }
  conversacion.leidos = true; // recién ahora se ven: antes no se marca nada
  sumarMensajesFam(conversacion, mensajes.data, true);
}
function sumarMensajesFam(conversacion, filas, bajar = false){
  const hilo = document.getElementById('fammsj-hilo');
  if(mensajesFamAbiertos !== conversacion || !hilo) return;
  const hay = new Set(conversacion.filas.map(m=>m.id));
  conversacion.filas = [...conversacion.filas, ...filas.filter(m=>!hay.has(m.id))].sort((a,b)=>Date.parse(a.creado_en)-Date.parse(b.creado_en));
  if(!conversacion.leidos) return;
  const abajo = hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 60;
  pintarSiCambio(hilo, conversacion.filas.map(m=>`<div class="chatf-msg ${m.de==='familia' ? 'ella' : 'equipo'}"><span class="chatf-autor">${escaparHtml(m.autor)}</span><span class="chatf-texto">${escaparHtml(m.texto)}</span><span class="chatf-hora">${escaparHtml(momentoChatFicha(m.creado_en))}</span></div>`).join('')
    || '<div class="helper">Todavía no hay mensajes.</div>');
  if(bajar || abajo) hilo.scrollTop = hilo.scrollHeight;
  marcarMensajesFamLeidos(conversacion);
}
// Hasta el último a la vista. Con el panel en segundo plano no los vio nadie: se marcan al volver.
async function marcarMensajesFamLeidos(conversacion){
  const faltan = conversacion.filas.filter(m=>m.de==='familia' && !m.leido_admin_en);
  if(!faltan.length || document.visibilityState !== 'visible') return;
  const ahora = new Date().toISOString();
  faltan.forEach(m=>{ m.leido_admin_en = ahora; });
  const { error } = await sb.from('familia_mensajes').update({ leido_admin_en: ahora })
    .eq('familia_id', conversacion.familiaId).eq('de', 'familia').is('leido_admin_en', null).lte('creado_en', faltan.at(-1).creado_en);
  if(error){ faltan.forEach(m=>{ m.leido_admin_en = null; }); return; } // sigue en Hoy y en la campanita
  cargarNotificaciones();
  cargarMensajesFamiliasHoy();
}
// Al volver al panel se lee de nuevo: con la pantalla apagada, Realtime pudo perder algo.
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState === 'visible' && mensajesFamAbiertos?.leidos) cargarMensajesFam(mensajesFamAbiertos); });
function guardarBorradorMensajeFam(id, campo){
  campo.style.height = 'auto'; // crece con lo que se escribe, hasta el tope del CSS
  campo.style.height = `${campo.scrollHeight + campo.offsetHeight - campo.clientHeight}px`;
  if(!campo.value.trim()){ borrarBorrador('mensajefam:'+id); return; }
  programarBorrador('mensajefam:'+id, ()=>({ texto: campo.value }));
}
// El cuadro se vacía al mandar; si falla, el texto vuelve adelante de lo que se haya escrito mientras tanto.
async function enviarMensajeFam(id){
  const conversacion = mensajesFamAbiertos, campo = document.getElementById('fammsj-texto');
  const texto = campo.value.trim();
  if(!texto){ campo.focus(); return; }
  campo.value = '';
  campo.style.height = '';
  borrarBorrador('mensajefam:'+id);
  const { data, error } = await sb.from('familia_mensajes').insert({ familia_id: id, autor: nombreUsuario(), texto }).select('id,de,autor,texto,creado_en,leido_admin_en').single();
  if(!error){
    if(mensajesFamAbiertos === conversacion) sumarMensajesFam(conversacion, [data], true);
    else toast('Mensaje enviado.');
    return;
  }
  toast('No se pudo enviar el mensaje: '+motivoError(error), 'bad');
  guardarBorradoresPendientes();
  const abierto = mensajesFamAbiertos?.familiaId === id ? document.getElementById('fammsj-texto') : null;
  const despues = (abierto ? abierto.value : leerBorrador('mensajefam:'+id)?.texto) || '';
  const junto = despues.trim() ? `${texto}\n${despues}` : texto;
  if(abierto) abierto.value = junto;
  escribirBorrador('mensajefam:'+id, { texto: junto });
}

// En Hoy: una fila por familia con mensajes que ninguna admin leyó, la que escribió última arriba.
async function cargarMensajesFamiliasHoy(){
  if(!document.getElementById('dash-chat-familias') || mensajesFamSinMigrar) return;
  const { data, error } = await sb.from('familia_mensajes').select('familia_id,autor,texto,creado_en,familias(nombre)')
    .eq('de', 'familia').is('leido_admin_en', null).order('creado_en', { ascending:false }).limit(500);
  const caja = document.getElementById('dash-chat-familias');
  if(error){ if(esFaltaTabla(error)) mensajesFamSinMigrar = true; return; } // quedan los de antes; la campanita también avisa
  mensajesFamSinMigrar = false;
  // En vivo, también si otra admin los lee. Su propio canal, recién cuando se sabe que la tabla está: con una que no
  // existe, un canal no se une.
  if(!canalMensajesFamHoy){
    let espera = null;
    canalMensajesFamHoy = sb.channel('mensajes-familias-hoy').on('postgres_changes', { event:'*', schema:'public', table:'familia_mensajes' }, ()=>{
      clearTimeout(espera);
      espera = setTimeout(()=>{ cargarMensajesFamiliasHoy(); cargarNotificaciones(); }, 600);
    }).subscribe();
  }
  if(!caja) return;
  const grupos = new Map();
  data.forEach(m=>{ const g = grupos.get(m.familia_id); if(g) g.cant++; else grupos.set(m.familia_id, { ...m, cant: 1 }); });
  if(!grupos.size){ pintarSiCambio(caja, ''); return; }
  asegurarEstilosChat();
  pintarSiCambio(caja, `<div class="card chat-hoy-card"><h2 style="margin:0 0 6px;">Mensajes de familias</h2>
    ${[...grupos.values()].map(g=>`<button type="button" class="chat-hoy-fila" onclick="abrirMensajesFamilia(${argJs(g.familia_id)})">
      <span class="chat-hoy-cuerpo"><b>${escaparHtml(g.familias?.nombre || 'Familia')}</b><span class="chat-hoy-ultimo">${escaparHtml(recortarMensajeHoy(`${g.autor}: ${g.texto}`))}</span></span>
      <span class="chat-hoy-cant" aria-label="${g.cant} sin leer">${g.cant}</span>
    </button>`).join('')}</div>`);
}
/* "Fichas de la familia" (fase 1, etapa 8, 02/11/2026; decisiones 6.5): las que completaron las niñeras con los padres
   en la app, la última arriba y las dos anteriores plegadas. Son de cada sitting: no pisan nada de esta ficha.
   "Copiar para la próxima niñera" copia la última como texto para WhatsApp (textoFichaFamilia, comun.js), sin las
   casillas (son de lo que revisó la niñera de ese día). Sin la tabla (base sin migrar), sin la sección. */
let fichasFamiliaCargadas = new Map(); // id de la ficha -> datos, para copiarla
async function pintarFichasFamilia(familiaId){
  const { data: fichas, error } = await sb.from('fichas_familia').select('id,datos,actualizada_en,ninera_id')
    .eq('familia_id', familiaId).order('actualizada_en', { ascending: false }).limit(3);
  if(error && esFaltaTabla(error)) return;
  let nombres = new Map();
  const ids = [...new Set((fichas || []).map(x => x.ninera_id).filter(Boolean))];
  if(!error && ids.length){
    const r = await sb.from('ninieras').select('id,nombre').in('id', ids);
    if(!r.error) nombres = new Map((r.data || []).map(n => [n.id, n.nombre]));
  }
  const cont = document.getElementById('fam-fichas');
  if(!cont || cont.dataset.familia !== familiaId) return;
  const titulo = '<div class="card-section-title" style="margin:0 0 4px;">Fichas de la familia</div>';
  if(error){ cont.innerHTML = `${titulo}<div class="warnbox">No se pudieron leer las fichas de la familia.</div>`; return; }
  const conDatos = (fichas || []).filter(x => lineasFichaFamilia(x.datos).length);
  if(!conDatos.length){ cont.innerHTML = ''; return; }
  conDatos.forEach(x => fichasFamiliaCargadas.set(x.id, x.datos));
  const fecha = iso => new Intl.DateTimeFormat('es-UY', { timeZone: ZONA_NEGOCIO, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
  const una = x => `<div class="helper" style="margin:2px 0 6px;">${escaparHtml(`La completó ${nombres.get(x.ninera_id) || 'una niñera'} el ${fecha(x.actualizada_en)}.`)}</div>
    ${lineasFichaFamilia(x.datos).map(l => `<div class="ficha-familia-linea" style="margin:0 0 4px;white-space:pre-wrap;overflow-wrap:anywhere;"><b>${escaparHtml(l.etiqueta)}:</b> ${escaparHtml(l.valor)}</div>`).join('')}`;
  const [ultima, ...anteriores] = conDatos;
  cont.innerHTML = `${titulo}
    <div class="ficha-familia">${una(ultima)}</div>
    <button class="smallbtn" style="margin:6px 0;" onclick="copiarFichaFamilia(${argJs(ultima.id)})">Copiar para la próxima niñera</button>
    ${anteriores.map(x => `<details class="ficha-familia-anterior" style="margin-top:6px;"><summary>${escaparHtml(`Anterior, del ${fecha(x.actualizada_en)}`)}</summary>${una(x)}</details>`).join('')}`;
}
function copiarFichaFamilia(fichaId){
  const datos = fichasFamiliaCargadas.get(fichaId);
  if(datos) copiarAlPortapapeles(textoFichaFamilia(datos), 'Ficha copiada. Pegala en WhatsApp.');
}
/* Términos y condiciones (20/10/2026): la admin marca que la familia los aceptó y desde qué
   fecha. Desde ese día (nunca antes del 01/12/2026), las horas de cada sitting se le cobran
   redondeadas (horasSitting, core.js).
   Con la base sin migrar la columna no viene y la casilla no se muestra. */
function htmlTerminosFamilia(f){
  const desde = f.terminos_aceptados_el;
  return `<div id="fam-terminos" data-guardado="${escaparHtml(desde||'')}" style="margin:10px 0;">
    <label class="chk" style="margin:0;"><input type="checkbox" id="fam-terminos-chk" ${desde?'checked':''} onchange="onFamTerminosChange()"> Aceptó términos y condiciones</label>
    <div class="field" id="fam-terminos-fecha-wrap" style="margin:6px 0 0;display:${desde?'':'none'};"><label>Fecha en que los aceptó</label><input type="date" id="fam-terminos-fecha" value="${escaparHtml(desde||todayISO())}" onchange="onFamTerminosChange()"></div>
    <div class="helper" style="margin:4px 0 0;">${textoReglaTerminos(desde)}</div>
    <button class="smallbtn" id="fam-terminos-guardar" style="display:none;margin-top:6px;" onclick="conGuardado(this, ()=>guardarTerminosFamilia(${argJs(f.id)}))">Guardar</button>
  </div>`;
}
// Qué le cambia a la familia (04/11/2026): desde que los aceptó, pero nunca antes del 01/12/2026.
function textoReglaTerminos(desde){
  const rige = desde && desde > INICIO_REDONDEO_COBRO ? desde : INICIO_REDONDEO_COBRO;
  const rigeTxt = new Date(rige+'T12:00:00').toLocaleDateString('es-UY',{day:'2-digit',month:'2-digit',year:'numeric'});
  return `${desde ? `Desde el ${rigeTxt}` : `Si los aceptó, desde esa fecha (nunca antes del ${rigeTxt})`}, las horas de cada sitting se le cobran así: si pasan hasta 15 minutos de la hora o de la media hora, exacto; desde el minuto 16, la media hora entera. Por ejemplo, 3 h 15 se cobran 3 h 15 y 3 h 20 se cobran 3 h 30. A la niñera se le paga la hora real.`;
}
function valorTerminosFamilia(){
  if(!document.getElementById('fam-terminos-chk')?.checked) return null;
  return document.getElementById('fam-terminos-fecha')?.value || '';
}
function onFamTerminosChange(){
  const box = document.getElementById('fam-terminos');
  if(!box) return;
  const valor = valorTerminosFamilia();
  document.getElementById('fam-terminos-fecha-wrap').style.display = valor===null ? 'none' : '';
  document.getElementById('fam-terminos-guardar').style.display = valor === (box.dataset.guardado || null) ? 'none' : '';
}
async function guardarTerminosFamilia(id){
  const valor = valorTerminosFamilia();
  if(valor===''){ toast('Poné la fecha en que aceptó los términos.', 'bad'); return; }
  const { error } = await sb.from('familias').update({terminos_aceptados_el: valor}).eq('id', id);
  if(error){ toast('No se pudo guardar: '+motivoError(error), 'bad'); return; }
  const f = familiasItems.find(x=>x.id===id);
  if(f) f.terminos_aceptados_el = valor;
  // Cambia lo que se le cobra: los previstos de sus fijos y el sitting de hoy se recalculan.
  await sincronizarPrevistosFijos();
  await alinearHoyFijosDeFamilia(id);
  toast(valor ? 'Listo: aceptó los términos. Sus sittings se cobran redondeados a la media hora.' : 'Listo: se sacó la marca de los términos.');
  if(f && famDetalleAbierta===id && document.getElementById('fam-terminos')) verFamilia(id);
}
// Tarifa o términos nuevos: el sitting de hoy de sus fijos, si lo cargó el proceso y nadie lo
// tocó (06/10/2026, alinearRegistroDeHoy en agenda.js).
async function alinearHoyFijosDeFamilia(id){
  const { data: fijosFam } = await sb.from('asignaciones').select('*').eq('familia_id', id);
  for(const a of (fijosFam||[]).filter(a=>tipoAsignacion(a)==='sitting')) await alinearRegistroDeHoy(a.id, a, null, {noCancelar:true});
}
function editarFamilia(id){
  const f = familiasItems.find(x=>x.id===id);
  if(!f) return;
  registrarRenderizadorZona('ed-fam', ()=>editarFamilia(id));
  abrirModal(`
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:18px;">
      <div style="width:46px;height:46px;border-radius:50%;background:var(--accent-soft);color:var(--accent);font-family:'Baloo 2',sans-serif;font-weight:600;font-size:16px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${escaparHtml((f.nombre||'?').charAt(0).toUpperCase())}</div>
      <h2 style="margin:0;">Editar a ${escaparHtml(f.nombre)}</h2>
    </div>
    <div class="grid2">
      <div class="field"><label>Nombre</label><input type="text" id="ed-fam-nombre" value="${escaparHtml(f.nombre)}"></div>
      <div class="field"><label>Teléfono</label><input type="tel" id="ed-fam-telefono" value="${escaparHtml(f.telefono)}"></div>
      <div class="field"><label>Cobro a familia ($/h)</label><input type="number" id="ed-fam-cobro" value="${f.cobro_hora??''}"></div>
      <div class="field"><label>Pago a niñera ($/h)</label><input type="number" id="ed-fam-pago" value="${f.pago_hora??''}"></div>
      <div class="field"><label>Dirección</label><input type="text" id="ed-fam-direccion" value="${escaparHtml(f.direccion)}"></div>
      <div class="field"><label>Frecuencia de cobro</label><select id="ed-fam-frecuencia">
        <option value="diario" ${f.frecuencia_cobro==='diario'?'selected':''}>Diario (puntual)</option>
        <option value="semanal" ${f.frecuencia_cobro==='semanal'?'selected':''}>Semanal</option>
        <option value="mensual" ${(f.frecuencia_cobro||'mensual')==='mensual'?'selected':''}>Mensual</option>
      </select></div>
    </div>
    ${htmlHijosFamilia('ed-fam', f.hijos)}
    ${htmlCuentasBancarias('ed-fam', f.cuenta_bancaria)}
    ${checklistZonas('ed-fam', f.zona)}
    ${htmlSoloConocidas('ed-fam-solo-conocidas', !!f.solo_conocidas)}
    <div class="field"><label>Notas</label><textarea id="ed-fam-notas">${escaparHtml(f.notas)}</textarea></div>
    <div class="confirmbtns">
      <button class="btn ghost" onclick="cerrarModal()">Cancelar</button>
      <button class="btn primary" onclick="conGuardado(this, ()=>guardarEdicionFamilia(${argJs(id)}))">Guardar</button>
    </div>`);
  protegerModal('familia:'+id, { conAlAbrir: true }); // borrador y aviso antes de cerrar con cambios (21/10/2026)
}
async function guardarEdicionFamilia(id){
  const cambios = {
    nombre: document.getElementById('ed-fam-nombre').value,
    zona: leerZonasChecklist('ed-fam'),
    telefono: document.getElementById('ed-fam-telefono').value,
    cobro_hora: document.getElementById('ed-fam-cobro').value||null,
    pago_hora: document.getElementById('ed-fam-pago').value||null,
    direccion: document.getElementById('ed-fam-direccion').value,
    cuenta_bancaria: leerCuentasBancarias('ed-fam'),
    frecuencia_cobro: document.getElementById('ed-fam-frecuencia').value,
    notas: document.getElementById('ed-fam-notas').value,
  };
  // Solo se manda "No acepta niñeras nuevas" si cambió: un guardado común no depende de la migración.
  const antesSolo = !!familiasItems.find(x=>x.id===id)?.solo_conocidas;
  const ahoraSolo = !!document.getElementById('ed-fam-solo-conocidas')?.checked;
  if(ahoraSolo !== antesSolo) cambios.solo_conocidas = ahoraSolo;
  let { error } = await sb.from('familias').update(cambios).eq('id', id);
  let sinSoloConocidas = false;
  if(error && 'solo_conocidas' in cambios && esFaltaColumnaSoloConocidas(error)){
    delete cambios.solo_conocidas;
    sinSoloConocidas = true;
    ({ error } = await sb.from('familias').update(cambios).eq('id', id));
  }
  if(error){ toast('No se pudo guardar: '+motivoError(error),'bad'); return; }
  // Hijos: se reemplaza la lista entera, porque el formulario siempre manda la lista completa.
  // Primero se cargan los nuevos y recién después se borran los de antes: si algo falla a
  // mitad de camino nunca se pierden los hijos (antes se borraba primero sin mirar el error).
  const hijos = leerHijosFamilia('ed-fam');
  const { data: previos, error: e0 } = await sb.from('hijos_familia').select('id').eq('familia_id', id);
  let errHijos = e0;
  if(!errHijos && hijos.length){
    const { error: e2 } = await sb.from('hijos_familia').insert(hijos.map((h,i)=>({...h, familia_id:id, orden:i})));
    errHijos = e2;
  }
  if(!errHijos && (previos||[]).length){
    const { error: e3 } = await sb.from('hijos_familia').delete().in('id', previos.map(h=>h.id));
    errHijos = e3;
  }
  cerrarModal();
  // Fijos automáticos: con tarifa o nombre nuevos se recalculan los previstos que nadie tocó.
  await sincronizarPrevistosFijos();
  // Tarifa nueva: también el sitting de hoy de sus fijos.
  const antes = familiasItems.find(x=>x.id===id);
  if(antes && (String(antes.cobro_hora ?? '') !== String(cambios.cobro_hora ?? '') || String(antes.pago_hora ?? '') !== String(cambios.pago_hora ?? ''))){
    await alinearHoyFijosDeFamilia(id);
  }
  if(errHijos) toast('Se guardó lo demás, pero no los hijos: '+motivoError(errHijos)+(sinSoloConocidas?' Tampoco "No acepta niñeras nuevas": falta actualizar la base.':''), 'bad');
  else if(sinSoloConocidas) toast(AVISO_FALTA_SOLO_CONOCIDAS, 'bad');
  else toast('Cambios guardados.');
  const scrollF1 = guardarScrollMainarea();
  await cargarFamilias();
  restaurarScrollMainarea(scrollF1);
}
async function addAsignacion(famId){
  const nombre = document.getElementById('asig-nombre-'+famId).value.trim();
  if(!nombre){ toast('Falta el nombre de la niñera.','bad'); return; }
  const dias = Array.from(document.querySelectorAll(`#asig-dias-${famId} .daybtn.selected`)).map(b=>b.textContent);
  // Mismos controles que al crear un fijo desde Sittings o la Agenda (05/10/2026): antes se
  // podía guardar sin días (un fijo que nunca aparece), con la hora de fin antes que la de
  // inicio, y sin el aviso de que la niñera ya tiene otro fijo en ese horario.
  const hi = leerHora('asig-horaini-'+famId), hf = leerHora('asig-horafin-'+famId);
  const tipoNuevo = document.getElementById('asig-tipo-'+famId)?.value || 'sitting';
  const precio = tipoNuevo==='traslado' ? { cobro_traslado: Number(document.getElementById('asig-cobro-'+famId)?.value)||null, pago_traslado: Number(document.getElementById('asig-pago-'+famId)?.value)||null } : {};
  const problema = problemaFijoNuevo({ dias, hora_inicio: hi, tipo: tipoNuevo, ...precio });
  if(problema){ toast(problema,'bad'); return; }
  const cruza = document.getElementById('asig-cruza-'+famId).checked;
  if(!cruza && hi && hf && hf <= hi){ toast('La hora de fin tiene que ser después de la de inicio (o marcá "Termina al día siguiente").','bad'); return; }
  if(cruceMedianocheMalMarcado(hi, hf, cruza)){ toast(AVISO_CRUCE_MEDIANOCHE,'bad'); return; }
  if(!(await avisarSiFijoDuplicado({ familia_id: famId, ninera_nombre: nombre, dias, vigente_desde: document.getElementById('asig-desde-'+famId)?.value || todayISO() }))) return;
  const choque = await chequearFijoNuevoContraTodo(nombre, dias, hi||null, hf||null);
  if(!(await avisarSiDobleReserva(choque, nombre, 'Asignar igual'))) return;
  let ninera = (ninierasItems||[]).find(n=>normaliza(n.nombre)===normaliza(nombre));
  // Escrita a mano y fuera de la lista de activas (28/12/2026): si es una inactiva, el fijo quedaba sin vínculo con su ficha.
  if(!ninera){
    const { data: inactivas, error: eIn } = await sb.from('ninieras').select('id,nombre').eq('activa', false);
    if(eIn){ toast('No se pudo agregar: '+motivoError(eIn),'bad'); return; }
    if((inactivas||[]).some(n=>normaliza(n.nombre)===normaliza(nombre))){ toast(`${nombre} está inactiva. Activala de nuevo en Niñeras, abajo de todo, y después armá el fijo.`, 'bad'); return; }
  }
  const asig = { familia_id:famId, ninera_nombre:nombre, ninera_id: ninera?.id || null, dias,
    hora_inicio:leerHora('asig-horaini-'+famId)||null, hora_fin:leerHora('asig-horafin-'+famId)||null,
    tipo: tipoNuevo, ...precio,
    vigente_desde: document.getElementById('asig-desde-'+famId)?.value || todayISO() };
  const { error } = await escribirAsignacion(p=>sb.from('asignaciones').insert(p), asig);
  if(error){ toast('No se pudo agregar: '+motivoError(error),'bad'); return; }
  await sincronizarPrevistosFijos();
  toast('Niñera asignada.');
  cargarFamilias();
}
async function eliminarFamilia(id){
  // La base borra con la familia lo que tenga en la app (28/12/2026). Si no se pudo leer, se avisa igual.
  const enLaApp = await Promise.all(['familia_cuentas', 'familia_mensajes', 'pedidos_familia'].map(t=>sb.from(t).select('id', { count:'exact', head:true }).eq('familia_id', id)));
  const avisar = enLaApp.some(r=>r.error ? r.status !== 404 : r.count);
  if(!(await confirmarAccion(`¿Eliminar esta familia? No se puede deshacer.${avisar ? ' También se borra lo que tenga en la app: su acceso, sus mensajes y sus pedidos. Lo que ya está en la Agenda queda.' : ''}`))) return;
  const { error } = await sb.from('familias').delete().eq('id', id);
  if(error){ toast('No se pudo eliminar: '+motivoError(error),'bad'); return; }
  if(famDetalleAbierta===id){ famDetalleAbierta=null; cerrarModal(); }
  const scrollF2 = guardarScrollMainarea();
  await cargarFamilias();
  restaurarScrollMainarea(scrollF2);
}


/* ================= VARIANTES DE PRECIO (23/10/2026) =================
   Los casos especiales de una familia ("la llevó a la casa", "no se hizo: se cobra igual y a la
   niñera se le paga un monto fijo") dejan de ser notas y montos cambiados a mano. Al registrar (y en el
   Cierre de los fijos de Hoy) hay un ajuste libre siempre a mano y, con un toque, se guarda como
   botón de esa familia. Las variantes se ven, editan y borran en la ficha; pueden ser solo de
   un fijo y programarse para aplicarse solas desde una fecha y en ciertos días (la carga de
   previstos de la base). Cuáles se aplicaron queda en sittings_traslados.precio_variantes, con
   la base, copiadas tal cual (no cambian si después se edita o se borra la variante). La cuenta
   la hace aplicarVariantes (core.js). Pensado para que la app de niñeras use lo mismo. Con la
   base sin migrar no se muestra nada y todo sigue como antes. */
let variantesPrecioDisponible = true;
async function cargarVariantesFamilia(familiaId){
  if(!variantesPrecioDisponible || !familiaId) return [];
  const { data, error } = await sb.from('variantes_precio').select('*').eq('familia_id', familiaId).order('created_at').order('id');
  if(error){
    if(esFaltaTabla(error)) variantesPrecioDisponible = false;
    else toast('No se pudieron leer las variantes de precio: '+motivoError(error), 'bad');
    return [];
  }
  return data||[];
}
// La fila de la tabla como se guarda en un registro: { id, nombre, motivo, cobro, pago }.
function aplicadaDeVariante(v){
  const efecto = (modo, valor) => modo ? { modo, valor: Number(valor)||0 } : null;
  return { id: v.id, nombre: v.nombre, motivo: v.motivo || null, cobro: efecto(v.cobro_modo, v.cobro_valor), pago: efecto(v.pago_modo, v.pago_valor) };
}
// "Familia +$450 · Niñera +$250", "Niñera: total $180", "Familia −50%".
function textoEfectoVariante(a){
  const plata = n => Math.abs(Number(n)||0).toLocaleString('es-UY', {maximumFractionDigits:2});
  const lado = (e, quien) => {
    if(!e || !e.modo) return '';
    const v = Number(e.valor)||0;
    if(e.modo==='total') return `${quien}: total $${plata(v)}`;
    if(e.modo==='porcentaje') return `${quien} ${v<0 ? '−' : '+'}${plata(v)}%`;
    return `${quien} ${v<0 ? '−' : '+'}$${plata(v)}`;
  };
  return [lado(a.cobro, 'Familia'), lado(a.pago, 'Niñera')].filter(Boolean).join(' · ');
}
// Nombres de las variantes de un registro, para mostrarlos (Por cobrar / Por pagar, PDF).
function nombresVariantes(precioVariantes){
  return (precioVariantes?.aplicadas||[]).map(a=>a.nombre).filter(Boolean).join(' + ');
}
// Un solo motivo para el registro: el de las variantes; si son distintos, 'otro'.
function motivoDeVariantes(aplicadas){
  const motivos = [...new Set((aplicadas||[]).map(a=>a.motivo).filter(Boolean))];
  return motivos.length > 1 ? 'otro' : (motivos[0] || null);
}

/* ---- Botones de variantes + ajuste libre: uno por prefijo ('sit' en el registro, 'cierre' en
   el Cierre de los fijos). El que lo usa da la base (cobro y pago sin variantes) y se entera
   de cada cambio para actualizar lo suyo (margen, etc.). ---- */
const variantesUI = {};
async function prepararVariantesPrecio(prefijo, { familiaId, tipo, asignacionId=null, aplicadas=null, base, alCambiar=null }){
  const box = document.getElementById(prefijo+'-variantes');
  if(!box) return;
  const anterior = variantesUI[prefijo];
  // Si se vuelve a preparar en el mismo formulario (cambió el tipo o la familia), lo ya
  // marcado que sigue valiendo se conserva.
  const yaElegidas = aplicadas ?? (anterior && anterior.familiaId===familiaId ? anterior.elegidas : []);
  const libreAnterior = aplicadas ? (aplicadas.find(a=>a.libre) || null) : (anterior?.libre || null);
  const ui = { familiaId, tipo, asignacionId, base, alCambiar, lista: [], chips: [], elegidas: [], libre: libreAnterior, libreAbierto: !!libreAnterior, inactivo: true };
  variantesUI[prefijo] = ui;
  const lista = familiaId ? await cargarVariantesFamilia(familiaId) : [];
  if(variantesUI[prefijo] !== ui) return; // se volvió a preparar mientras tanto
  if(!variantesPrecioDisponible || !familiaId || !document.getElementById(prefijo+'-variantes')){
    box.innerHTML = '';
    alCambiar?.();
    return;
  }
  ui.inactivo = false;
  ui.lista = lista;
  const aplica = v => v.activa && (v.aplica_a==='ambos' || v.aplica_a===tipo) && (!v.asignacion_id || v.asignacion_id===asignacionId);
  // Las guardadas en el registro van como se aplicaron (aunque la variante se haya editado o
  // borrado); las demás, las de esta familia que aplican a este tipo y a este fijo.
  const guardadas = (yaElegidas||[]).filter(a=>!a.libre);
  const idsGuardadas = new Set(guardadas.map(a=>a.id).filter(Boolean));
  ui.chips = [
    ...guardadas.map(a=>({ aplicada: a, elegida: true })),
    ...lista.filter(v=>aplica(v) && !idsGuardadas.has(v.id)).map(v=>({ aplicada: aplicadaDeVariante(v), elegida: false })),
  ];
  pintarVariantesPrecio(prefijo);
}
function pintarVariantesPrecio(prefijo){
  const ui = variantesUI[prefijo], box = document.getElementById(prefijo+'-variantes');
  if(!ui || ui.inactivo || !box) return;
  const motivoOpts = sel => `<option value="">Elegí el motivo…</option>${MOTIVOS_PRECIO.map(([v, t])=>`<option value="${v}"${sel===v ? ' selected' : ''}>${t}</option>`).join('')}`;
  const l = ui.libre || {};
  box.innerHTML = `<div class="variantes-box">
    <div class="variantes-titulo">Variantes y ajustes <span class="helper" style="margin:0;">de esta familia</span></div>
    ${ui.chips.length ? `<div class="variantes-chips">${ui.chips.map((c, k)=>`<button type="button" class="variante-chip${c.elegida ? ' on' : ''}" aria-pressed="${c.elegida}" onclick="tocarVariantePrecio(${argJs(prefijo)}, ${k})">
        <b>${escaparHtml(c.aplicada.nombre)}</b><span>${escaparHtml(textoEfectoVariante(c.aplicada))}</span></button>`).join('')}</div>`
      : '<div class="helper" style="margin:2px 0 6px;">Todavía no tiene variantes. Hacé un ajuste y guardalo como botón.</div>'}
    ${ui.libreAbierto ? `<div class="variante-libre">
      <div class="grid2">
        <div class="field"><label for="${prefijo}-libre-cobro">A la familia (+ o −)</label><input type="number" id="${prefijo}-libre-cobro" value="${l.cobro?.valor ?? ''}" placeholder="ej. 500" oninput="cambioAjusteLibre(${argJs(prefijo)})"></div>
        <div class="field"><label for="${prefijo}-libre-pago">A la niñera (+ o −)</label><input type="number" id="${prefijo}-libre-pago" value="${l.pago?.valor ?? ''}" placeholder="ej. 300" oninput="cambioAjusteLibre(${argJs(prefijo)})"></div>
      </div>
      <div class="grid2">
        <div class="field"><label for="${prefijo}-libre-texto">Por qué</label><input type="text" id="${prefijo}-libre-texto" maxlength="60" value="${escaparHtml(l.nombre && l.nombre!=='Ajuste' ? l.nombre : '')}" placeholder="ej. La llevó a la casa" oninput="cambioAjusteLibre(${argJs(prefijo)})"></div>
        <div class="field"><label for="${prefijo}-libre-motivo">Motivo</label><select id="${prefijo}-libre-motivo" onchange="cambioAjusteLibre(${argJs(prefijo)})">${motivoOpts(l.motivo || '')}</select></div>
      </div>
      <div class="variante-libre-btns">
        <button type="button" class="smallbtn" onclick="conGuardado(this, ()=>guardarAjusteComoBoton(${argJs(prefijo)}))">Guardar como botón</button>
        <button type="button" class="smallbtn" onclick="quitarAjusteLibre(${argJs(prefijo)})">Quitar ajuste</button>
      </div>
    </div>` : `<button type="button" class="smallbtn variante-libre-abrir" onclick="abrirAjusteLibre(${argJs(prefijo)})">+ Ajuste libre</button>`}
    <div class="helper variantes-resumen" style="margin:6px 0 0;"></div>
  </div>`;
  actualizarResumenVariantes(prefijo);
}
function tocarVariantePrecio(prefijo, k){
  const ui = variantesUI[prefijo];
  if(!ui?.chips[k]) return;
  ui.chips[k].elegida = !ui.chips[k].elegida;
  const chip = document.querySelectorAll(`#${prefijo}-variantes .variante-chip`)[k];
  if(chip){ chip.classList.toggle('on', ui.chips[k].elegida); chip.setAttribute('aria-pressed', String(ui.chips[k].elegida)); }
  actualizarResumenVariantes(prefijo);
}
function abrirAjusteLibre(prefijo){
  const ui = variantesUI[prefijo];
  if(!ui) return;
  ui.libreAbierto = true;
  pintarVariantesPrecio(prefijo);
  document.getElementById(prefijo+'-libre-cobro')?.focus();
}
function quitarAjusteLibre(prefijo){
  const ui = variantesUI[prefijo];
  if(!ui) return;
  ui.libre = null; ui.libreAbierto = false;
  pintarVariantesPrecio(prefijo);
}
// El ajuste libre tal como está escrito (o null si no suma ni resta nada).
function leerAjusteLibre(prefijo){
  const ui = variantesUI[prefijo];
  if(!ui?.libreAbierto) return ui?.libre || null;
  const val = id => { const t = document.getElementById(prefijo+'-libre-'+id)?.value; return t==='' || t==null ? null : Number(t); };
  const cobro = val('cobro'), pago = val('pago');
  const texto = (document.getElementById(prefijo+'-libre-texto')?.value || '').trim();
  const motivo = document.getElementById(prefijo+'-libre-motivo')?.value || null;
  if(!cobro && !pago) return null;
  return { id: null, libre: true, nombre: texto || 'Ajuste', motivo,
    cobro: cobro ? { modo: 'sumar', valor: cobro } : null, pago: pago ? { modo: 'sumar', valor: pago } : null };
}
function cambioAjusteLibre(prefijo){
  const ui = variantesUI[prefijo];
  if(!ui) return;
  ui.libre = leerAjusteLibre(prefijo);
  actualizarResumenVariantes(prefijo);
}
// Lo que se aplica: los botones marcados, en el orden de la lista, y el ajuste libre al final.
// error: el ajuste libre sin motivo. inactivo: sin variantes en la base (no se manda nada).
function leerVariantesPrecio(prefijo){
  const ui = variantesUI[prefijo];
  if(!ui || ui.inactivo) return { inactivo: true, aplicadas: null };
  const libre = leerAjusteLibre(prefijo);
  if(libre && !libre.motivo) return { error: 'Elegí el motivo del ajuste: descuento, extra, se cobra sin servicio u otro.' };
  const aplicadas = [...ui.chips.filter(c=>c.elegida).map(c=>c.aplicada), ...(libre ? [libre] : [])];
  return { aplicadas: aplicadas.length ? aplicadas : null, motivo: motivoDeVariantes(aplicadas) };
}
// Cobro y pago con lo elegido, sobre la base que da el formulario (null si no hay nada elegido).
function precioConVariantesUI(prefijo){
  const ui = variantesUI[prefijo];
  if(!ui || ui.inactivo) return null;
  const libre = leerAjusteLibre(prefijo);
  const aplicadas = [...ui.chips.filter(c=>c.elegida).map(c=>c.aplicada), ...(libre ? [libre] : [])];
  if(!aplicadas.length) return null;
  const b = ui.base ? ui.base() : { cobro: 0, pago: 0 };
  return aplicarVariantes(b.cobro, b.pago, aplicadas);
}
// avisar = false cuando lo llama quien ya actualiza lo suyo (calcSitMargen).
function actualizarResumenVariantes(prefijo, avisar=true){
  const ui = variantesUI[prefijo];
  const el = document.querySelector(`#${prefijo}-variantes .variantes-resumen`);
  const p = precioConVariantesUI(prefijo);
  if(el) el.innerHTML = p ? `Con los ajustes: <b>cobro $${p.cobro.toLocaleString('es-UY')} · pago $${p.pago.toLocaleString('es-UY')}</b>. Se guarda esto.` : '';
  if(avisar) ui?.alCambiar?.();
}
// "Guardar como botón": el ajuste libre pasa a ser una variante de la familia (sumar lo escrito,
// para este tipo de servicio) y queda marcado como botón.
async function guardarAjusteComoBoton(prefijo){
  const ui = variantesUI[prefijo];
  if(!ui || ui.inactivo) return;
  const libre = leerAjusteLibre(prefijo);
  if(!libre){ toast('Escribí cuánto suma o resta a la familia o a la niñera.', 'bad'); return; }
  if(libre.nombre==='Ajuste'){ toast('Escribí por qué (es el nombre del botón).', 'bad'); document.getElementById(prefijo+'-libre-texto')?.focus(); return; }
  if(!libre.motivo){ toast('Elegí el motivo del ajuste.', 'bad'); return; }
  const fila = { familia_id: ui.familiaId, nombre: libre.nombre, aplica_a: ui.tipo==='traslado' ? 'traslado' : 'sitting', asignacion_id: null,
    cobro_modo: libre.cobro ? 'sumar' : null, cobro_valor: libre.cobro ? libre.cobro.valor : null,
    pago_modo: libre.pago ? 'sumar' : null, pago_valor: libre.pago ? libre.pago.valor : null,
    motivo: libre.motivo, auto_desde: null, auto_hasta: null, auto_dias: null, activa: true, creado_por: registradoPorUsuario() || null };
  const { data, error } = await sb.from('variantes_precio').insert(fila).select().single();
  if(error){ toast('No se pudo guardar el botón: '+motivoError(error), 'bad'); return; }
  ui.lista.push(data);
  ui.chips.push({ aplicada: aplicadaDeVariante(data), elegida: true });
  ui.libre = null; ui.libreAbierto = false;
  pintarVariantesPrecio(prefijo);
  toast('Guardado como botón de esta familia.');
}

/* ---- En la ficha de la familia: la lista, nueva / editar / borrar. El formulario va en una
   capa encima de la ficha, para no perderla (como el saldo a favor). ---- */
async function pintarVariantesEnFicha(familiaId){
  const cont = document.getElementById('fam-variantes');
  if(!cont) return;
  const lista = await cargarVariantesFamilia(familiaId);
  if(!variantesPrecioDisponible || !document.getElementById('fam-variantes')){ cont.innerHTML = ''; return; }
  const f = familiasItems.find(x=>x.id===familiaId);
  const fijo = id => (f?.asignaciones||[]).find(a=>a.id===id);
  const fmtF = iso => iso ? `${iso.slice(8,10)}/${iso.slice(5,7)}` : '';
  const aplica = { ambos: 'Sittings y traslados', sitting: 'Sittings', traslado: 'Traslados' };
  cont.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;">
      <div class="card-section-title" style="margin:0;">Variantes de precio</div>
      <button class="smallbtn" style="min-height:36px;" onclick="abrirModalVariantePrecio(${argJs(familiaId)}, null)">+ Nueva variante</button>
    </div>
    ${lista.length ? lista.map(v=>{
      const a = fijo(v.asignacion_id);
      const deFijo = a ? ` · solo el fijo de ${escaparHtml(a.ninera_nombre)}` : '';
      const dias = (v.auto_dias||[]).map(d=>DIAS_CORTO[d]||d).join(' ');
      const programada = v.auto_desde ? `<div class="helper" style="margin:2px 0 0;">Se aplica sola desde el ${fmtF(v.auto_desde)}${v.auto_hasta ? ' hasta el '+fmtF(v.auto_hasta) : ''}${dias ? ', los '+dias : ''}</div>` : '';
      return `<div class="agendarow variante-ficha" style="border-bottom:1px solid var(--line);flex-wrap:wrap;">
        <div style="flex:1;min-width:0;">
          <div style="font-weight:600;">${escaparHtml(v.nombre)}${v.activa ? '' : ' <span class="badge warn">Pausada</span>'}</div>
          <div class="helper" style="margin:2px 0 0;">${escaparHtml(textoEfectoVariante(aplicadaDeVariante(v)))} · ${aplica[v.aplica_a] || ''}${deFijo}</div>
          ${programada}
        </div>
        <div style="display:flex;gap:6px;">
          <button class="smallbtn" style="min-height:36px;" onclick="abrirModalVariantePrecio(${argJs(familiaId)}, ${argJs(v.id)})">Editar</button>
          <button class="smallbtn danger" style="min-height:36px;" onclick="conGuardado(this, ()=>eliminarVariantePrecio(${argJs(familiaId)}, ${argJs(v.id)}))">Borrar</button>
        </div>
      </div>`;
    }).join('') : '<div class="helper" style="margin:4px 0;">Sin variantes. Se crean acá o con "Guardar como botón" al registrar.</div>'}`;
}
async function abrirModalVariantePrecio(familiaId, id){
  const lista = await cargarVariantesFamilia(familiaId);
  const v = id ? lista.find(x=>x.id===id) : null;
  if(id && !v){ toast('Esa variante ya no existe.', 'bad'); pintarVariantesEnFicha(familiaId); return; }
  const f = familiasItems.find(x=>x.id===familiaId);
  const fijos = (f?.asignaciones||[]).filter(a=>!asignacionTerminada(a, todayISO()));
  const modoOpts = sel => `<option value="">No cambia</option>${MODOS_VARIANTE.map(([m, t])=>`<option value="${m}"${sel===m ? ' selected' : ''}>${t}</option>`).join('')}`;
  const overlay = document.createElement('div');
  overlay.className = 'confirmoverlay';
  overlay.id = 'variante-overlay';
  overlay.innerHTML = `
    <div class="confirmbox wide" role="dialog" aria-label="Variante de precio">
      <h2 style="margin:0 0 4px;">${v ? 'Editar variante' : 'Nueva variante'}</h2>
      <div class="helper" style="margin:0 0 12px;">${escaparHtml(f?.nombre || '')} · aparece como botón al registrar.</div>
      <div class="field"><label for="var-nombre">Nombre</label><input type="text" id="var-nombre" maxlength="60" value="${escaparHtml(v?.nombre || '')}" placeholder="ej. La llevó a la casa"></div>
      <div class="grid2">
        <div class="field"><label for="var-aplica">Para</label><select id="var-aplica">
          ${[['ambos','Sittings y traslados'],['sitting','Sittings'],['traslado','Traslados']].map(([k, t])=>`<option value="${k}"${(v?.aplica_a||'ambos')===k ? ' selected' : ''}>${t}</option>`).join('')}
        </select></div>
        <div class="field"><label for="var-motivo">Motivo</label><select id="var-motivo"><option value="">Sin motivo</option>${MOTIVOS_PRECIO.map(([k, t])=>`<option value="${k}"${v?.motivo===k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      </div>
      <div class="grid2">
        <div class="field"><label for="var-cobro-modo">A la familia</label><select id="var-cobro-modo">${modoOpts(v?.cobro_modo || '')}</select>
          <input type="number" id="var-cobro-valor" style="margin-top:6px;" value="${v?.cobro_valor ?? ''}" placeholder="Monto o %"></div>
        <div class="field"><label for="var-pago-modo">A la niñera</label><select id="var-pago-modo">${modoOpts(v?.pago_modo || '')}</select>
          <input type="number" id="var-pago-valor" style="margin-top:6px;" value="${v?.pago_valor ?? ''}" placeholder="Monto o %"></div>
      </div>
      <div class="helper" style="margin:-4px 0 10px;">Sumar o restar (ej. 500 o −200), total fijo (reemplaza el precio) o porcentaje (−50 = la mitad).</div>
      <div class="field"><label for="var-fijo">Solo para un fijo (opcional)</label><select id="var-fijo" onchange="pintarDiasVariante()">
        <option value="">Para cualquier sitting o traslado de la familia</option>
        ${fijos.map(a=>`<option value="${escaparHtml(a.id)}" data-dias="${escaparHtml((a.dias||[]).join(','))}"${v?.asignacion_id===a.id ? ' selected' : ''}>${escaparHtml(a.ninera_nombre)} · ${tipoAsignacion(a)==='traslado' ? 'Traslado' : 'Sitting'} · ${escaparHtml((a.dias||[]).join(' '))}${a.hora_inicio ? ' · '+escaparHtml(a.hora_inicio.slice(0,5)) : ''}</option>`).join('')}
      </select></div>
      <div id="var-programa-box">
        <label class="chk" style="margin:0 0 8px;"><input type="checkbox" id="var-programar"${v?.auto_desde ? ' checked' : ''} onchange="pintarDiasVariante()"> Que se aplique sola a ese fijo desde una fecha</label>
        <div id="var-programa" style="display:none;">
          <div class="grid2">
            <div class="field"><label for="var-desde">Desde</label><input type="date" id="var-desde" value="${v?.auto_desde || ''}"></div>
            <div class="field"><label for="var-hasta">Hasta (opcional)</label><input type="date" id="var-hasta" value="${v?.auto_hasta || ''}"></div>
          </div>
          <div class="field"><label>Qué días</label><div class="dayrow" id="var-dias" data-elegidos="${escaparHtml((v?.auto_dias||[]).join(','))}"></div>
          <div class="helper" style="margin:4px 0 0;">Sin días marcados: todos los días del fijo.</div></div>
        </div>
      </div>
      <div id="variante-warn"></div>
      <div class="confirmbtns">
        <button class="btn ghost" id="variante-cancelar">Cancelar</button>
        <button class="btn primary" id="variante-guardar" onclick="conGuardado(this, ()=>guardarVariantePrecio(${argJs(familiaId)}, ${argJs(id)}))">Guardar</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(()=>overlay.classList.add('show'));
  overlay.querySelector('#variante-cancelar').addEventListener('click', cerrarModalVariantePrecio);
  pintarDiasVariante();
}
// Los días de la programación son los del fijo elegido; arrancan sin marcar (= todos).
function pintarDiasVariante(){
  const sel = document.getElementById('var-fijo'), box = document.getElementById('var-programa-box');
  if(!sel || !box) return;
  const opcion = sel.selectedOptions[0];
  box.style.display = sel.value ? '' : 'none';
  const programar = !!sel.value && document.getElementById('var-programar').checked;
  document.getElementById('var-programa').style.display = programar ? '' : 'none';
  const dias = document.getElementById('var-dias');
  const elegidos = new Set([...dias.querySelectorAll('.daybtn.selected')].map(b=>b.dataset.dia).concat((dias.dataset.elegidos||'').split(',').filter(Boolean)));
  dias.dataset.elegidos = '';
  dias.innerHTML = (opcion?.dataset.dias||'').split(',').filter(Boolean).map(d=>`<button type="button" class="daybtn${elegidos.has(d) ? ' selected' : ''}" data-dia="${escaparHtml(d)}" onclick="this.classList.toggle('selected')">${escaparHtml(DIAS_CORTO[d]||d)}</button>`).join('');
}
function cerrarModalVariantePrecio(){
  const o = document.getElementById('variante-overlay');
  if(!o) return;
  o.classList.remove('show');
  o.id = '';
  setTimeout(()=>o.remove(), 180);
}
async function guardarVariantePrecio(familiaId, id){
  const warn = document.getElementById('variante-warn');
  const val = k => document.getElementById(k)?.value ?? '';
  const nombre = val('var-nombre').trim();
  if(!nombre){ warn.innerHTML = '<div class="warnbox">Ponele un nombre: es lo que dice el botón.</div>'; return; }
  const lado = k => {
    const modo = val(`var-${k}-modo`), txt = val(`var-${k}-valor`);
    if(!modo) return { modo: null, valor: null };
    if(txt==='' || !isFinite(Number(txt))) return { error: `Poné el monto o el porcentaje ${k==='cobro' ? 'de la familia' : 'de la niñera'}.` };
    if(modo==='total' && Number(txt) < 0) return { error: 'Un total fijo no puede ser negativo.' };
    return { modo, valor: Number(txt) };
  };
  const cobro = lado('cobro'), pago = lado('pago');
  if(cobro.error || pago.error){ warn.innerHTML = `<div class="warnbox">${escaparHtml(cobro.error || pago.error)}</div>`; return; }
  if(!cobro.modo && !pago.modo){ warn.innerHTML = '<div class="warnbox">Decí qué le cambia al cobro o al pago (o a los dos).</div>'; return; }
  const asignacionId = val('var-fijo') || null;
  const programar = !!asignacionId && document.getElementById('var-programar').checked;
  const desde = programar ? val('var-desde') : '', hasta = programar ? val('var-hasta') : '';
  if(programar && !desde){ warn.innerHTML = '<div class="warnbox">Elegí desde qué fecha se aplica sola.</div>'; return; }
  if(hasta && hasta < desde){ warn.innerHTML = '<div class="warnbox">El "hasta" tiene que ser después del "desde".</div>'; return; }
  const dias = programar ? [...document.querySelectorAll('#var-dias .daybtn.selected')].map(b=>b.dataset.dia) : [];
  const fila = { familia_id: familiaId, nombre, aplica_a: val('var-aplica') || 'ambos', motivo: val('var-motivo') || null, asignacion_id: asignacionId,
    cobro_modo: cobro.modo, cobro_valor: cobro.valor, pago_modo: pago.modo, pago_valor: pago.valor,
    auto_desde: desde || null, auto_hasta: hasta || null, auto_dias: dias.length ? dias : null };
  const antes = id ? (await cargarVariantesFamilia(familiaId)).find(x=>x.id===id) : null;
  const { error } = id
    ? await sb.from('variantes_precio').update({ ...fila, updated_at: new Date().toISOString() }).eq('id', id)
    : await sb.from('variantes_precio').insert({ ...fila, activa: true, creado_por: registradoPorUsuario() || null });
  if(error){ warn.innerHTML = errBox(error); return; }
  cerrarModalVariantePrecio();
  toast(id ? 'Variante actualizada.' : 'Variante guardada.');
  await pintarVariantesEnFicha(familiaId);
  // Programada (o lo era): los previstos de ese fijo se recalculan ya, sin esperar a la noche.
  if(fila.auto_desde || antes?.auto_desde) await sincronizarPrevistosFijos();
}
async function eliminarVariantePrecio(familiaId, id){
  const v = (await cargarVariantesFamilia(familiaId)).find(x=>x.id===id);
  if(!v) return;
  if(!(await confirmarAccion(`¿Borrar la variante "${v.nombre}"? Los registros donde ya se usó la conservan.`, 'Borrar'))) return;
  const { error } = await sb.from('variantes_precio').delete().eq('id', id);
  if(error){ toast('No se pudo borrar: '+motivoError(error), 'bad'); return; }
  toast('Variante borrada.');
  await pintarVariantesEnFicha(familiaId);
  if(v.auto_desde) await sincronizarPrevistosFijos();
}
// Cuando un fijo cambia "desde una fecha" (otra niñera u otro horario) se crea otro: sus
// variantes lo siguen. Sin la tabla, no hace nada.
async function moverVariantesAlFijoNuevo(viejoId, nuevoId){
  if(!variantesPrecioDisponible || !viejoId || !nuevoId) return;
  const { error } = await sb.from('variantes_precio').update({ asignacion_id: nuevoId, updated_at: new Date().toISOString() }).eq('asignacion_id', viejoId);
  if(error && !esFaltaTabla(error)) toast('El fijo cambió, pero sus variantes de precio quedaron en el anterior: revisalas en la ficha de la familia.', 'bad');
}

/* ---- Precio por niñera, en la ficha de la familia (01/11/2026, docs/precio-ninera-familia.md) ----
   Lo que cobra cada niñera por hora con esta familia cuando no es la tarifa (regla 2: cantidad de
   chicos, antigüedad, fuera de Montevideo). Lo usan el registro, la Agenda y los fijos
   (precioHoraNinera, core.js). Agregar precarga el pago de su último sitting con esta familia; editar
   y borrar van con la condición de actualizado_en (lo pone un trigger en cada cambio), como todo lo
   que dos admins pueden cambiar a la vez. El formulario va en una capa encima de la ficha, como el de
   las variantes. Sin la tabla (base sin migrar) no se muestra; si la lectura falla se dice, nunca la
   lista vacía: se creería que todas cobran la tarifa. */
let preciosFichaFamilia = { familiaId: null, filas: null }; // lo último que pintó la sección
let precioNinUi = null;        // el formulario abierto
let canalPreciosFicha = null;  // Realtime de la sección mientras la ficha está abierta
const ESTILO_FILA_PRECIO_NIN = 'width:100%;text-align:left;background:none;border:none;border-bottom:1px solid var(--line);font-family:inherit;color:inherit;cursor:pointer;';
async function pintarPreciosNineraEnFicha(familiaId){
  if(!document.getElementById('fam-precios-nin') || !preciosNineraDisponible) return;
  const { data, error } = await sb.from('precios_ninera_familia').select('id,ninera_id,pago_hora,nota,actualizado_en,ninieras(nombre)').eq('familia_id', familiaId);
  if(error && esFaltaTabla(error)) preciosNineraDisponible = false;
  // La ficha pudo cerrarse, repintarse o pasar a otra familia mientras se leía.
  const cont = document.getElementById('fam-precios-nin');
  if(!cont || cont.dataset.familia !== familiaId) return;
  if(!preciosNineraDisponible){ cont.innerHTML = ''; return; }
  const titulo = '<div class="card-section-title" style="margin:0;">Precio por niñera</div>';
  if(error){
    preciosFichaFamilia = { familiaId, filas: null };
    pintarSiCambio(cont, `${titulo}<div class="warnbox" style="margin-top:6px;">No se pudieron leer los precios por niñera.</div>
      <button class="smallbtn" style="min-height:36px;margin-top:8px;" onclick="pintarPreciosNineraEnFicha(${argJs(familiaId)})">Reintentar</button>`);
    return;
  }
  const filas = (data||[]).map(p=>({ ...p, nombre: p.ninieras?.nombre || 'Niñera sin nombre' })).sort((a, b)=>a.nombre.localeCompare(b.nombre, 'es'));
  preciosFichaFamilia = { familiaId, filas };
  const f = familiasItems.find(x=>x.id===familiaId);
  const tarifa = Number(f?.pago_hora) > 0 ? `$${Number(f.pago_hora).toLocaleString('es-UY')}/h (tarifa de la familia)` : 'sin tarifa cargada';
  pintarSiCambio(cont, `
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;">
      ${titulo}
      <button class="smallbtn" style="min-height:36px;" onclick="abrirModalPrecioNinera(${argJs(familiaId)}, null)">+ Agregar</button>
    </div>
    ${filas.map(p=>`<button type="button" class="agendarow precio-nin-fila" style="${ESTILO_FILA_PRECIO_NIN}" onclick="abrirModalPrecioNinera(${argJs(familiaId)}, ${argJs(p.id)})">
      ${htmlRenglonPrecioNinera(p.nombre, p)}<span class="helper" style="margin:0;">Cambiar</span></button>`).join('')}
    <div class="helper" style="margin:6px 0 0;">${filas.length ? 'Las demás niñeras' : 'Todas las niñeras'}: ${tarifa}</div>`);
  // El canal se abre con la primera lectura buena (sin la tabla no hay a qué suscribirse) y se suelta al
  // cerrar la ficha (alCerrarModal, core.js). El Realtime del módulo espera a que se cierre la ficha;
  // este repinta solo la sección, también con el formulario abierto encima (que no se toca). Sin filtro
  // por familia: un DELETE no la trae, y la sección se vuelve a leer en una consulta chica.
  if(!canalPreciosFicha){
    let espera = null;
    const canal = sb.channel(`precios-ficha-${familiaId}-${Date.now()}`)
      .on('postgres_changes', { event:'*', schema:'public', table:'precios_ninera_familia' }, ()=>{
        clearTimeout(espera);
        espera = setTimeout(()=>{ if(canalPreciosFicha === canal) pintarPreciosNineraEnFicha(familiaId); }, 300);
      });
    canalPreciosFicha = canal;
    canal.subscribe();
    alCerrarModal(cerrarCanalPreciosFicha);
  }
}
function cerrarCanalPreciosFicha(){
  const canal = canalPreciosFicha;
  canalPreciosFicha = null;
  if(canal) sb.removeChannel(canal).catch(e=>console.error('[precios] al quitar el canal', e));
}
function abrirModalPrecioNinera(familiaId, id){
  const f = familiasItems.find(x=>x.id===familiaId);
  const p = id ? (preciosFichaFamilia.familiaId===familiaId && preciosFichaFamilia.filas || []).find(x=>x.id===id) : null;
  if(id && !p){ toast('Ese precio ya no existe.', 'bad'); pintarPreciosNineraEnFicha(familiaId); return; }
  precioNinUi = { familiaId, id: p?.id || null, antes: p?.actualizado_en || null, nineraId: p?.ninera_id || null, nineraNombre: p?.nombre || '',
    ninieras: [], lectura: 0, pagoTocado: false, notaTocada: false };
  const ui = precioNinUi;
  const overlay = document.createElement('div');
  overlay.className = 'confirmoverlay';
  overlay.id = 'precio-nin-overlay';
  overlay.innerHTML = `
    <div class="confirmbox" role="dialog" aria-label="Precio por niñera">
      <h2 style="margin:0 0 4px;">${p ? 'Cambiar el precio' : 'Precio de una niñera'}</h2>
      <div class="helper" style="margin:0 0 12px;">${escaparHtml(f?.nombre || '')} · lo que cobra esa niñera por hora con esta familia.</div>
      ${p ? `<div class="field"><label>Niñera</label><div style="font-weight:600;overflow-wrap:anywhere;">${escaparHtml(p.nombre)}</div></div>`
        : `<div class="field" style="position:relative;"><label for="pnf-ninera">Niñera</label><input type="text" id="pnf-ninera" autocomplete="off" placeholder="Buscar por nombre">
          <div id="pnf-ninera-dropdown" class="autocomplete-dropdown" style="display:none;"></div></div>`}
      <div id="pnf-ya-tiene" class="helper" style="display:none;margin:-6px 0 10px;">Ya tiene un precio con esta familia: lo estás cambiando.</div>
      <div class="field"><label for="pnf-pago">Pago por hora</label>
        <div class="moneyfield por-hora"><input type="number" id="pnf-pago" inputmode="decimal" value="${escaparHtml(p ? p.pago_hora : '')}" oninput="if(precioNinUi) precioNinUi.pagoTocado = true"></div>
        <div id="pnf-origen" class="helper" style="margin:4px 0 0;"></div></div>
      <div class="field"><label for="pnf-nota">Nota (opcional)</label><input type="text" id="pnf-nota" maxlength="200" placeholder="ej. 3 chicos" value="${escaparHtml(p?.nota || '')}" oninput="if(precioNinUi) precioNinUi.notaTocada = true"></div>
      <div id="pnf-warn"></div>
      <div class="confirmbtns" style="flex-wrap:wrap;">
        <button class="btn ghost" id="pnf-cancelar">Cancelar</button>
        <button class="btn danger" id="pnf-borrar" style="${p ? '' : 'display:none;'}" onclick="conGuardado(this, ()=>eliminarPrecioNineraFicha())">Borrar</button>
        <button class="btn primary" id="pnf-guardar" onclick="conGuardado(this, ()=>guardarPrecioNineraFicha())">Guardar</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(()=>overlay.classList.add('show'));
  overlay.querySelector('#pnf-cancelar').addEventListener('click', cerrarModalPrecioNinera);
  if(p) return;
  // Buscador de la app (sin tildes en el iPhone, 25/10/2026), solo con las activas que hacen sittings.
  // Sin el aviso de "sin coincidencias": mientras carga la lista lo diría de cualquier nombre.
  attachAutocomplete('pnf-ninera', 'pnf-ninera-dropdown', ()=>ui.ninieras, elegirNineraPrecio, {sinCoincidencias:''});
  sb.from('ninieras').select('id,nombre,tipo').eq('activa', true).order('nombre').then(({ data, error })=>{
    if(ui !== precioNinUi) return;
    if(error){ document.getElementById('pnf-warn').innerHTML = '<div class="warnbox">No se pudo leer la lista de niñeras. Cerrá y probá de nuevo.</div>'; return; }
    ui.ninieras = (data||[]).filter(n=>nineraHaceTipo(n, 'sitting'));
    // Lo que se escribió mientras cargaba: con el campo enfocado, como si se tipeara de nuevo (muestra
    // la lista y, escrito entero, la elige).
    const input = document.getElementById('pnf-ninera');
    if(input && input.value && document.activeElement === input) input.dispatchEvent(new Event('input'));
    else elegirNineraPrecio(null);
  });
}
function cerrarModalPrecioNinera(){
  precioNinUi = null;
  const o = document.getElementById('precio-nin-overlay');
  if(!o) return;
  o.classList.remove('show');
  o.id = '';
  setTimeout(()=>o.remove(), 180);
}
// Elegida de la lista o escrita entera (sin tildes ni mayúsculas). Si ya tiene precio con esta familia,
// el formulario pasa a cambiar esa fila (ahorra volver a la lista); si no, es un alta con el pago precargado.
function elegirNineraPrecio(elegida){
  const ui = precioNinUi;
  const input = document.getElementById('pnf-ninera');
  if(!ui || !input) return;
  const escrito = normaliza(input.value.trim());
  const n = elegida || (escrito ? ui.ninieras.find(x=>normaliza(x.nombre)===escrito) : null) || null;
  if((n?.id || null) === ui.nineraId) return;
  const lectura = ++ui.lectura; // lo que llegue tarde de la niñera anterior no pisa nada
  const eraCambio = !!ui.id;
  const existente = n ? (preciosFichaFamilia.filas || []).find(p=>p.ninera_id===n.id) : null;
  Object.assign(ui, { nineraId: n?.id || null, nineraNombre: n?.nombre || '', id: existente?.id || null, antes: existente?.actualizado_en || null });
  document.getElementById('pnf-ya-tiene').style.display = existente ? '' : 'none';
  document.getElementById('pnf-borrar').style.display = existente ? '' : 'none';
  document.getElementById('pnf-origen').textContent = '';
  const pago = document.getElementById('pnf-pago'), nota = document.getElementById('pnf-nota');
  if(existente){
    pago.value = existente.pago_hora;
    nota.value = existente.nota || '';
    ui.pagoTocado = ui.notaTocada = false;
    return;
  }
  // Vuelve a ser un alta: lo que vino de la fila que se estaba cambiando no queda.
  if(eraCambio){ if(!ui.pagoTocado) pago.value = ''; if(!ui.notaTocada) nota.value = ''; }
  if(n) precargarPagoPrecioNinera(ui, lectura);
}
// El pago por hora de su último sitting con esta familia (sin previstos, cancelados ni futuros; de los
// últimos 5, el primero con horario y pago), sin variantes y sin centavos; si no hubo, la tarifa.
async function precargarPagoPrecioNinera(ui, lectura){
  const { data, error } = await sinPrevistos(sb.from('sittings_traslados').select('fecha,hora_inicio,hora_fin,termina_dia_siguiente,pago_ninera,precio_variantes'))
    .eq('familia_id', ui.familiaId).eq('ninera_id', ui.nineraId).eq('tipo', 'sitting').eq('cancelado', false).lte('fecha', todayISO())
    .order('fecha', { ascending: false }).order('hora_inicio', { ascending: false }).limit(5);
  if(ui !== precioNinUi || lectura !== ui.lectura || ui.pagoTocado) return;
  // Las variantes (un extra de ese día) se le sumaron al pago: cuenta la base, como al registrar.
  const porHora = s=>{
    const horas = horasSitting(s.hora_inicio, s.hora_fin, s.termina_dia_siguiente, null, s.fecha);
    const pago = Number(s.precio_variantes?.base?.pago ?? s.pago_ninera);
    return horas && pago > 0 ? redondearPago(pago / horas.real) : 0;
  };
  const ultimo = (data || []).find(s=>porHora(s) > 0);
  const f = familiasItems.find(x=>x.id===ui.familiaId);
  const pago = document.getElementById('pnf-pago'), origen = document.getElementById('pnf-origen');
  if(ultimo){
    pago.value = porHora(ultimo);
    origen.textContent = `Lo que cobró por hora en su último sitting con esta familia (${ultimo.fecha.slice(8,10)}/${ultimo.fecha.slice(5,7)}).`;
    return;
  }
  const sinSitting = error ? 'No se pudo leer su último sitting con esta familia' : 'No tuvo sittings con esta familia';
  if(Number(f?.pago_hora) > 0){
    pago.value = redondearPago(Number(f.pago_hora));
    origen.textContent = `${sinSitting}: va la tarifa de la familia.`;
  } else origen.textContent = `${sinSitting} y la familia no tiene tarifa cargada.`;
}
async function guardarPrecioNineraFicha(){
  const ui = precioNinUi;
  if(!ui) return;
  const warn = document.getElementById('pnf-warn');
  const aviso = t=>{ warn.innerHTML = `<div class="warnbox">${escaparHtml(t)}</div>`; };
  if(!ui.nineraId) return aviso('Elegí la niñera de la lista.');
  const txt = document.getElementById('pnf-pago').value.trim();
  if(txt==='' || !isFinite(Number(txt))) return aviso('Poné el pago por hora.');
  const pago = redondearPago(Number(txt)); // sin centavos, como todo monto tipeado a mano
  if(pago <= 0) return aviso('El pago por hora tiene que ser más que $0.');
  if(pago >= 100000) return aviso('El pago por hora tiene que ser menor que $100.000.');
  const nota = document.getElementById('pnf-nota').value.trim();
  if([...nota].length > 200) return aviso('La nota puede tener hasta 200 letras.');
  const cambios = { pago_hora: pago, nota: nota || null };
  const { data, error } = ui.id
    ? await sb.from('precios_ninera_familia').update(cambios).eq('id', ui.id).eq('actualizado_en', ui.antes).select('id')
    : await sb.from('precios_ninera_familia').insert({ familia_id: ui.familiaId, ninera_id: ui.nineraId, ...cambios, creado_por: registradoPorUsuario() || null });
  const hecho = ui.id ? 'Precio cambiado' : 'Precio guardado';
  // Cerró el formulario mientras se guardaba: si el precio se guardó, los previstos se recalculan igual
  // (solo se saltea lo de pantalla).
  if(ui !== precioNinUi){ if(!error && (!ui.id || (data || []).length)) await terminarPrecioNinera(ui, hecho, { enPantalla: false }); return; }
  if(error?.code === '23505') return conflictoPrecioNinera(ui, 'Otra admin le cargó un precio a esta niñera recién. Abrilo de nuevo para verlo.');
  if(error){ warn.innerHTML = errBox(error); return; }
  if(ui.id && !(data || []).length) return conflictoPrecioNinera(ui, 'Otra admin cambió este precio. Volvé a abrirlo.');
  await terminarPrecioNinera(ui, hecho);
}
async function eliminarPrecioNineraFicha(){
  const ui = precioNinUi;
  if(!ui || !ui.id) return;
  if(!(await confirmarAccion(`¿Borrar el precio de ${ui.nineraNombre} con esta familia?`, 'Borrar el precio'))) return;
  if(ui !== precioNinUi) return;
  const { data, error } = await sb.from('precios_ninera_familia').delete().eq('id', ui.id).eq('actualizado_en', ui.antes).select('id');
  if(ui !== precioNinUi){ if(!error && (data || []).length) await terminarPrecioNinera(ui, 'Precio borrado', { enPantalla: false }); return; }
  if(error){ document.getElementById('pnf-warn').innerHTML = errBox(error); return; }
  if(!(data || []).length) return conflictoPrecioNinera(ui, 'Otra admin cambió este precio. Volvé a abrirlo.');
  await terminarPrecioNinera(ui, 'Precio borrado');
}
// Otra admin llegó antes: no se guarda nada y la lista muestra lo que hay.
function conflictoPrecioNinera(ui, texto){
  cerrarModalPrecioNinera();
  toast(texto, 'bad');
  pintarPreciosNineraEnFicha(ui.familiaId);
}
// Los días previstos de su fijo con esta familia (si tiene) se recalculan ya, como al registrar. Un solo
// aviso: el rojo si no se pudo ver el fijo. enPantalla false: el formulario ya se cerró (Cancelar durante
// el guardado) y lo que haya abierto ahora no se toca; el Realtime de la ficha repinta la lista.
async function terminarPrecioNinera(ui, hecho, { enPantalla = true } = {}){
  if(enPantalla) cerrarModalPrecioNinera();
  const [previstosOk] = await Promise.all([
    recalcularPrevistosDelPar(ui.familiaId, ui.nineraId),
    enPantalla ? pintarPreciosNineraEnFicha(ui.familiaId) : null,
  ]);
  if(previstosOk) toast(hecho + '.');
  else toast(`${hecho}; si ${ui.nineraNombre} tiene un fijo con esta familia, sus próximos días se actualizan esta noche.`, 'bad');
}
