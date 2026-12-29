// App de niñeras (fase 1, etapa 7, 02/11/2026): el día del sitting y el cierre (decisiones.md 6.4, textos.md 5).
// En el inicio, una tarjeta por sitting de hoy (desde 3 horas antes) o de ayer sin cerrar, con lo que toca según
// la hora y lo que ya marcó: "Estoy saliendo", "Voy a llegar tarde", "Ya llegué", "Estoy afuera y no me abren",
// "No encuentro la casa" y "Ya me voy", que abre el cierre (#sitting/<id>/cierre, el link de los
// avisos de fin). Los fijos solo tienen "Ya llegué" (opcional) y el cierre (4.10). El cierre se manda una vez:
// la hora real (con la diferencia con lo previsto, sin montos), el gasto con la foto del comprobante, los
// comentarios y cómo le fue con la familia. La base guarda (ninera_mi_dia, ninera_marcar_evento,
// ninera_cerrar_sitting) y avisa al equipo; el registro y la plata los revisa una admin en el panel. Textos en "tú".
// Traslados (etapa 11b, 03/11/2026, decisiones.md 6.10): la misma tarjeta con "Estoy saliendo", "Voy a llegar
// tarde", "No están los chicos", "Ya los busqué" y "Ya los dejé" (que abre el cierre); un fijo, solo "Ya los busqué"
// / "Ya los dejé". El cierre de un traslado no tiene hora (es un viaje): el gasto (peajes o estacionamiento) y los
// comentarios (ninera_cerrar_traslado).
// Rediseño (27/12/2026, docs/estado-diciembre-2026.md, PR 2): la tarjeta muestra el recorrido y UN botón grande con lo
// que toca ahora; los problemas (tarde, no me abren, no encuentro la casa, no están los chicos) y lo que se olvidó de
// marcar van en "Algo pasó", una hoja que sube desde abajo. Qué se ofrece lo decide pasosDiaNinera (pura).

// Las que siguen siendo "de hoy" aunque empezaron ayer: el sitting que pasó la medianoche, hasta 3 horas después de la
// hora prevista de fin (los padres se pueden atrasar). Sin hora de fin, hasta las 6 de la mañana. (28/12/2026: a las 00:00
// se iban los teléfonos de emergencia, los chicos y "Cómo llegar".)
function sigueDeAyerNinera(s, ahora = Date.now()){
  if(s.fecha !== sumarDiasISO(todayISO(), -1)) return false;
  return ahora < Math.max(finPrevistoDiaNinera(s) ?? momentoDiaNinera(todayISO(), '03:00'), hastaExtendidoDia(s)) + 3 * 3600000;
}

// Hasta cuándo ve los datos de la familia: hasta que lo cierra o 3 horas después del fin, o de la hora hasta la que se extendió (sin hora, hasta las 6). El mismo corte
// que sitting_a_la_vista en la base (28/12/2026): pasado eso, la ficha no se ofrece ni se puede guardar.
function sittingALaVistaNinera(s, ahora = Date.now()){
  return !s.cerrado_en && ahora < Math.max(finPrevistoDiaNinera(s) ?? momentoDiaNinera(sumarDiasISO(s.fecha, 1), '03:00'), hastaExtendidoDia(s)) + 3 * 3600000;
}

// Las filas de la última lectura de ninera_mi_dia (la tarjeta y el cierre las buscan por id).
let diaNinera = [];
// Base sin la migración de la etapa 7 (la RPC da 404 PGRST202): ni tarjeta ni cierre.
let diaNineraSinMigrar = false;
// La foto del comprobante elegida en el cierre (se achica y se sube al enviar).
let comprobanteCierreElegido = null;

// La tarjeta aparece 3 horas antes del inicio: antes, el sitting está solo en "Próximos sittings".
const VENTANA_TARJETA_DIA_MS = 3 * 3600000;
const DEMORAS_DIA = [[10, '10 min'], [20, '20 min'], [30, '30 min o más']];
const FALLA_GUARDAR_DIA = 'No pudimos guardarlo. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_CARGAR_DIA = 'No pudimos cargar tu sitting de hoy. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_SUBIR_COMPROBANTE = 'No pudimos subir la foto del comprobante. Revisa tu conexión a internet y vuelve a intentar.';

/* ---- Horas (Montevideo es UTC-3 todo el año: la zona del celular no mueve nada) ---- */
function momentoDiaNinera(fecha, hora){ return Date.parse(`${fecha}T${String(hora).slice(0, 5)}:00-03:00`); }
function inicioDiaNinera(s){ return s.hora_inicio ? momentoDiaNinera(s.fecha, s.hora_inicio) : null; }
function finPrevistoDiaNinera(s){
  return s.hora_fin ? momentoDiaNinera(s.termina_dia_siguiente ? sumarDiasISO(s.fecha, 1) : s.fecha, s.hora_fin) : null;
}
// Hasta cuándo dijo que se extiende (0: no se extendió), y a qué hora termina entonces (null: sin hora de fin).
function hastaExtendidoDia(s){ return Date.parse(eventoDiaNinera(s, 'extiende')?.hasta) || 0; }
// Ya está en la casa: marcó "Ya llegué" o, si se lo salteó (en un fijo es opcional), dijo que se extiende.
function llegoDiaNinera(s){ return eventoDiaNinera(s, 'entre') || eventoDiaNinera(s, 'extiende'); }
function finDiaNinera(s){ return Math.max(finPrevistoDiaNinera(s) || 0, hastaExtendidoDia(s)) || null; }
// "HH:MM" de un momento, en Montevideo.
function horaMvdNinera(ms){
  return new Intl.DateTimeFormat('es-UY', { timeZone: 'America/Montevideo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
}
function eventoDiaNinera(s, tipo){ return (s.eventos || []).find(e => e.tipo === tipo) || null; }
// "1 h", "45 min", "1 h 15 min".
function duracionDiaNinera(min){
  const h = Math.floor(min / 60), m = min % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
}

// La lectura de la base. null con la base sin migrar (o sin ficha); un error de red tira.
// Al volver a la app se lee sola: si mientras tanto marcó algo, una respuesta vieja no pisa la nueva.
let lecturaDiaNinera = 0;
async function cargarDiaNinera(){
  const lectura = ++lecturaDiaNinera;
  const { data, error } = await sbn.rpc('ninera_mi_dia');
  if(lectura !== lecturaDiaNinera && !error) return diaNinera;
  if(error){
    if(error.code === 'PGRST202'){ diaNineraSinMigrar = true; diaNinera = []; return null; }
    throw error;
  }
  diaNineraSinMigrar = false;
  diaNinera = Array.isArray(data) ? data : [];
  // Lo que quedó sin guardar de una ficha se va con el sitting (cerrado desde otro celular, o ya pasó).
  borrarBorradoresNinera({ que: 'ficha:', salvo: diaNinera.filter(s => sittingALaVistaNinera(s)).map(s => s.id) });
  return diaNinera;
}

// Las que van en el inicio: sin cerrar, de ayer (quedó abierto) o de hoy desde 3 horas antes.
function sittingsVisiblesDiaNinera(filas, ahora = Date.now()){
  const hoy = todayISO();
  return (filas || []).filter(s => !s.cerrado_en
    && (s.fecha < hoy || !s.hora_inicio || ahora >= inicioDiaNinera(s) - VENTANA_TARJETA_DIA_MS));
}

/* ---- La tarjeta del inicio ---- */

// Se pide sin esperar al resto del inicio. Sin migrar no aparece nada; si la lectura falla, lo dice con
// "Reintentar" (puede haber un sitting en curso).
// silencioso: al volver a la app, sin tocar lo que ya está a la vista si falla o si no cambió nada.
async function cargarTarjetaDia({ silencioso = false } = {}){
  const cont = document.getElementById('inicio-dia');
  if(!cont || diaNineraSinMigrar) return;
  // Un inicio recién pintado está vacío: no se refresca hasta que llegue la lectura.
  if(!cont.firstChild) htmlTarjetasDia = null;
  try{
    await cargarDiaNinera();
  }catch(err){
    console.error('[el día] al leer', err);
    if(silencioso) return refrescarTarjetasDia(); // sin conexión, igual cambia con la hora
    const actual = document.getElementById('inicio-dia');
    htmlTarjetasDia = null;
    if(actual) actual.innerHTML = `<section class="tarjeta-dia falla-inicio">
      <p class="vacio">${escaparHtml(FALLA_CARGAR_DIA)}</p>
      <button type="button" class="btn ghost ancho" onclick="cargarTarjetaDia()">Reintentar</button>
    </section>`;
    return;
  }finally{
    // Marca de que la carga terminó (con tarjeta o sin ella): los tests esperan esto.
    document.getElementById('inicio-dia')?.setAttribute('data-cargada', '1');
  }
  if(silencioso && htmlTarjetasDia !== null){ refrescarTarjetasDia(); return pintarProximoNinera(); }
  pintarTarjetasDia();
}

// Lo último que se pintó: refrescarTarjetasDia solo toca la pantalla si cambió algo. null: no hay tarjetas propias a la
// vista (todavía carga, o quedó el aviso de que no se pudo leer).
let htmlTarjetasDia = null;

function htmlDeTarjetasDia(){ return sittingsVisiblesDiaNinera(diaNinera).map(s => htmlTarjetaDia(s)).join(''); }
function pintarTarjetasDia(){
  const cont = document.getElementById('inicio-dia');
  if(!cont) return;
  const antes = Object.fromEntries([...cont.querySelectorAll('.dia-hoy')].map(t => [t.dataset.sitting, t.querySelector('.escena-va')?.dataset.lugar]));
  htmlTarjetasDia = htmlDeTarjetasDia();
  cont.innerHTML = htmlTarjetasDia;
  moverEscenasDia(cont, antes);
  pintarProximoNinera();
}
// Con un solo botón, la hora manda: si entró y dejó la app abierta (o la vuelve a abrir), "Ya me voy" tiene
// que aparecer solo. Se arma de nuevo con lo que ya se leyó, sin ir a la base. También la llama "Próximos sittings"
// (inicio.js) cuando llega: de ahí salen los chicos y las direcciones de "Cómo llegar". Con un guardado en curso no se
// toca (el botón perdería la ruedita y aceptaría otro toque): la próxima vuelta lo pone al día.
function refrescarTarjetasDia(){
  const cont = document.getElementById('inicio-dia');
  if(!cont || htmlTarjetasDia === null || arrastreNinera || cont.querySelector('[data-guardando]')) return;
  if(htmlDeTarjetasDia() === htmlTarjetasDia) return;
  const errores = [...cont.querySelectorAll('.dia-error')].filter(x => x.textContent).map(x => [x.id, x.textContent]);
  const abiertos = [...cont.querySelectorAll('.como-llegar:not([hidden])')].map(x => x.id);
  pintarTarjetasDia();
  avisarCambioBajoElDedo();
  abiertos.forEach(id => alternarComoLlegarNinera(id)); // recién pintados, están cerrados
  errores.forEach(([id, texto]) => { const el = document.getElementById(id); if(el) el.textContent = texto; });
}
setInterval(refrescarTarjetasDia, 30000);

// Los botones que puede ofrecer el día: [tipo de evento o acción, texto].
const ACCIONES_DIA = {
  saliendo: 'Estoy saliendo', entre: 'Ya llegué', padres: 'Ya me voy',
  busque: 'Ya los busqué', deje: 'Ya los dejé', cerrar: 'Cerrar el traslado',
  tarde: 'Voy a llegar tarde', no_abren: 'Estoy afuera y no me abren', no_encuentro: 'No encuentro la casa', no_estan: 'No están los chicos',
};

// Qué toca ahora, según la hora y lo que ya marcó. pasos: el recorrido ({ texto, estado: 'hecho' | 'ahora' | '', hora });
// principal: la acción del botón grande (null: ya entró y todavía no empezó, no hay nada para tocar); problemas y
// olvidos: lo de "Algo pasó". Un olvido es un paso de más adelante que ya puede marcar aunque se haya salteado el
// anterior: nunca queda trabada por no haber tocado "Estoy saliendo". Un fijo no tiene "Estoy saliendo" ni problemas (4.10).
function pasosDiaNinera(s, ahora = Date.now()){
  const inicio = inicioDiaNinera(s), fin = finDiaNinera(s);
  const empezo = s.fecha < todayISO() || inicio == null || ahora >= inicio;
  const termino = fin != null && ahora >= fin;
  const marco = tipo => eventoDiaNinera(s, tipo);
  const paso = (tipo, hecho, falta, accion) => {
    const e = tipo && marco(tipo);
    return { texto: e ? hecho : falta, estado: e ? 'hecho' : principal === accion ? 'ahora' : '', hora: e ? horaMvdNinera(Date.parse(e.en)) : '' };
  };
  const salir = !s.es_fijo && !marco('saliendo') && !empezo;
  let principal, problemas = [], olvidos = [];
  if(s.tipo === 'traslado'){
    const busque = marco('busque'), deje = marco('deje');
    principal = deje ? 'cerrar' : busque ? 'deje' : salir ? 'saliendo' : 'busque';
    if(!busque && !deje){
      if(!s.es_fijo) problemas = ['tarde', 'no_estan'].filter(t => t === 'tarde' || !marco(t));
      olvidos = [salir && 'busque', empezo && 'deje'].filter(Boolean);
    }
    return { principal, problemas, olvidos, pasos: [
      ...(s.es_fijo ? [] : [paso('saliendo', 'Salí', 'Salir', 'saliendo')]),
      paso('busque', 'Los busqué', 'Buscarlos', 'busque'), paso('deje', 'Los dejé', 'Dejarlos', 'deje')] };
  }
  const entre = llegoDiaNinera(s);
  principal = entre ? (empezo ? 'padres' : null) : termino ? 'padres' : salir ? 'saliendo' : 'entre';
  if(!entre){
    if(!s.es_fijo) problemas = ['tarde', 'no_abren', 'no_encuentro'].filter(t => t === 'tarde' || !marco(t));
    olvidos = [principal !== 'entre' && 'entre', empezo && !termino && 'padres'].filter(Boolean);
  }
  return { principal, problemas, olvidos, pasos: [
    ...(s.es_fijo ? [] : [paso('saliendo', 'Salí', 'Salir', 'saliendo')]),
    paso('entre', 'Llegué', 'Llegar', 'entre'), paso(null, '', 'Irme', 'padres')] };
}

function htmlAccionDia(s, accion, clase){
  const id = argJs(s.id);
  const hacer = accion === 'padres' || accion === 'cerrar' ? `cerrarModalNinera(); pantallaCierreSitting(${id})`
    : accion === 'tarde' ? `abrirDemoraDia(${id})`
    : `conGuardado(this, ()=>marcarEventoDia(${id}, '${accion}'))`;
  return `<button type="button" class="btn ${clase} ancho" onclick="${hacer}">${ACCIONES_DIA[accion]}</button>`;
}

function htmlRecorridoDia(pasos){
  return `<ol class="recorrido" aria-label="Recorrido">${pasos.map((p, i) => `<li class="paso${p.estado ? ` ${p.estado}` : ''}"${p.estado === 'ahora' ? ' aria-current="step"' : ''}>
      <span class="paso-marca">${p.estado === 'hecho' ? '✓' : i + 1}</span><span class="paso-texto">${p.texto}</span>${p.hora ? `<span class="paso-hora">${p.hora}</span>` : ''}
    </li>`).join('')}</ol>`;
}

// "Sitting en Pocitos, con 2 chicos (3 y 10 años). Familia de Carolina A." Los chicos vienen de "Próximos sittings"
// (ninera_mis_sittings, que no trae lo de ayer): si todavía no llegó, se suman al llegar.
function htmlDondeDia(s){
  const negrita = t => `<b>${escaparHtml(t)}</b>`;
  const traslado = s.tipo === 'traslado';
  const que = traslado ? 'Traslado' : 'Sitting';
  // La inicial no queda sola en otro renglón.
  const familia = s.madre ? textoFamiliaNinera(s.madre).replace(/ (?=\S+$)/, '\u00a0') : '';
  const donde = !s.zona ? '' : !traslado ? ` en ${negrita(s.zona)}`
    : s.destino_zona ? ` de ${negrita(s.zona)} a ${negrita(s.destino_zona)}` : ` desde ${negrita(s.zona)}`;
  const chicos = sittingsNineraCargados.find(x => x.id === s.id)?.chicos;
  return `${que}${donde}${chicos ? `, con ${escaparHtml(chicos)}` : ''}.${familia ? ` ${escaparHtml(familia)}.` : ''}`.replace(/\.\.$/, '.');
}

function htmlTarjetaDia(s, ahora = Date.now()){
  const traslado = s.tipo === 'traslado';
  const { principal, problemas, olvidos, pasos } = pasosDiaNinera(s, ahora);
  const cuando = !s.hora_inicio ? 'Sin horario' : traslado ? `A las ${horaCortaNinera(s.hora_inicio)}`
    : s.hora_fin ? `${horaCortaNinera(s.hora_inicio)} a ${horaCortaNinera(s.hora_fin)}` : `Desde las ${horaCortaNinera(s.hora_inicio)}`;
  const ayer = s.fecha < todayISO() && !sigueDeAyerNinera(s, ahora);
  // Lo que ya avisó, mientras no haya llegado.
  const llego = ['entre', 'extiende', 'busque', 'deje'].some(t => eventoDiaNinera(s, t));
  const tarde = eventoDiaNinera(s, 'tarde');
  const avisado = llego ? [] : [
    tarde && `Avisaste que llegas ${tarde.minutos === 30 ? '30 min o más' : `${tarde.minutos} min`} tarde.`,
    eventoDiaNinera(s, 'no_abren') && 'Avisaste que no te abren.',
    eventoDiaNinera(s, 'no_encuentro') && 'Avisaste que no encuentras la casa.',
    eventoDiaNinera(s, 'no_estan') && 'Avisaste que no están los chicos.',
  ].filter(Boolean);
  const entro = llegoDiaNinera(s);
  const hasta = hastaExtendidoDia(s);
  const direccion = !traslado && principal !== 'padres' && !entro && sittingsNineraCargados.find(x => x.id === s.id)?.direccion;
  const atajos = (direccion ? htmlAtajoDia(ICONO_LLEGAR_DIA, 'Cómo llegar', `abrirComoLlegarNinera(${argJs(s.id)})`) : '')
    + (traslado ? '' : (sittingALaVistaNinera(s, ahora) ? htmlBotonFichaDia(s) : '') + htmlBotonParaSittingDia(s))
    + (problemas.length || olvidos.length ? htmlAtajoDia(ICONO_ALGO_DIA, 'Algo pasó', `abrirAlgoPasoDia(${argJs(s.id)})`, ' aria-haspopup="dialog"') : '')
    + (!traslado && principal === 'padres' && sittingALaVistaNinera(s, ahora) ? htmlAtajoDia(ICONO_EXTIENDE_DIA, 'Se extiende', `abrirExtenderDia(${argJs(s.id)})`, ' aria-haspopup="dialog"') : '')
    // Con los chicos a cargo (en la casa o en el auto), los teléfonos a un toque.
    + ((entro || eventoDiaNinera(s, 'busque')) && !eventoDiaNinera(s, 'deje') ? htmlAtajoDia(ICONO_AYUDA_DIA, 'Necesito ayuda', 'abrirUrgenciaGuia({ conChat: true })', ' aria-haspopup="dialog"') : '');
  const horario = ayer ? `Ayer, ${cuando.charAt(0).toLowerCase()}${cuando.slice(1)}` : cuando;
  const titulo = ayer ? '' : tituloDiaNinera(s, ahora);
  return `<section class="dia-hoy" data-sitting="${escaparHtml(s.id)}">
    <h2 class="dia-cuando">${escaparHtml(titulo || horario)}</h2>
    <p class="dia-donde">${titulo ? `<span class="dia-horario">${escaparHtml(horario)}.</span> ` : ''}${s.hora_fin && s.termina_dia_siguiente && !traslado && s.fecha === todayISO() ? 'Termina al día siguiente. ' : ''}${s.fecha < todayISO() && !ayer ? 'Empezó ayer. ' : ''}${htmlDondeDia(s)}</p>
    ${htmlEscenaDia(s)}
    <div class="dia-pie">
      ${htmlRecorridoDia(pasos)}
      ${avisado.map(l => `<p class="dia-estado">${escaparHtml(l)} Le avisamos al equipo.</p>`).join('')}
      ${hasta > ahora ? `<p class="dia-estado">Se extiende hasta las ${horaMvdNinera(hasta)}, más o menos. Le avisamos al equipo.</p>` : ''}
      <div class="dia-botones">${principal ? htmlDeslizaDia(s, principal, ayer) : '<p class="helper">Cuando te vayas, lo marcas desde aquí.</p>'}</div>
      ${traslado ? `<div class="dia-llegar">${htmlComoLlegarDia(s)}</div>` : ''}
      <p class="error-form dia-error" id="dia-error-${escaparHtml(s.id)}" role="alert"></p>
      ${atajos ? `<div class="dia-atajos">${atajos}</div>` : ''}
    </div>
  </section>`;
}

// Lo que está pasando, en grande; antes de salir, el horario.
function tituloDiaNinera(s, ahora = Date.now()){
  const marco = tipo => eventoDiaNinera(s, tipo);
  if(marco('deje')) return 'Ya los dejaste';
  if(marco('busque')) return 'Los chicos van contigo';
  if(s.tipo !== 'traslado' && finDiaNinera(s) && ahora >= finDiaNinera(s)) return '¿Ya te fuiste o se extiende?';
  if(llegoDiaNinera(s)) return 'Ya llegaste';
  return marco('saliendo') ? 'Vas en camino' : '';
}

const ICONO_LLEGAR_DIA = '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>';
const ICONO_AYUDA_DIA = '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>';
const ICONO_EXTIENDE_DIA = '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>';
const ICONO_ALGO_DIA = '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4M12 17v.01"/>';

// El botón grande se desliza (maqueta aprobada por Diego, 27/12/2026): un toque sin querer no avisa nada. El nombre para el
// lector de pantalla es la acción de siempre. El gesto está en base.js.
const DESLIZA_DIA = { saliendo: 'Desliza al salir', entre: 'Desliza al llegar', padres: 'Desliza al irte',
  busque: 'Desliza al buscarlos', deje: 'Desliza al dejarlos', cerrar: 'Desliza para cerrar' };
function htmlDeslizaDia(s, accion, ayer){
  return htmlAccionDia(s, accion, 'primary').replace('class="btn primary ancho"', `class="desliza" aria-label="${ACCIONES_DIA[accion]}"`)
    .replace(`>${ACCIONES_DIA[accion]}<`, `><span class="desliza-perilla">${iconoNinera('<path d="m9 5 7 7-7 7"/>')}</span><span class="desliza-texto">${DESLIZA_DIA[ayer && accion === 'padres' ? 'cerrar' : accion]}</span><`);
}

/* ---- El dibujo de hoy ----
   La niñera va hasta la casa a medida que marca; al entrar se prende la ventana. En un traslado, el auto va del origen al
   destino. Es decoración: lo mismo lo dicen el título y el recorrido. */
function lugarEscenaDia(s){
  const marco = tipo => eventoDiaNinera(s, tipo);
  if(s.tipo === 'traslado') return marco('deje') ? 262 : marco('busque') ? 176 : marco('saliendo') ? 92 : 40;
  return llegoDiaNinera(s) ? 254 : marco('saliendo') ? 176 : 52;
}
const personaDia = (x, y, escala, color) => `<g transform="translate(${x} ${y}) scale(${escala})"><path d="M-17 0C-19-30-9-42 0-42S19-30 17 0Z" fill="${color}"/><circle cy="-57" r="13" fill="${color}"/></g>`;
function htmlEscenaDia(s){
  const traslado = s.tipo === 'traslado', adentro = !!llegoDiaNinera(s);
  const auto = '<g transform="translate(-34 112)"><path d="M4 30c0-9 5-13 13-14l10-13c2-2 4-3 7-3h17c4 0 6 1 8 4l8 12c7 1 9 4 9 10v6c0 3-2 5-5 5H9c-3 0-5-2-5-7Z" fill="#F2A5A7"/><path d="M26 15l7-9h8v9zM46 6h7l6 9H46z" fill="#4A5196"/><g fill="#312F45"><circle cx="22" cy="37" r="7"/><circle cx="59" cy="37" r="7"/></g></g>';
  return `<svg class="escena" viewBox="0 0 390 176" aria-hidden="true" focusable="false">
    <circle cx="66" cy="42" r="19" fill="#F6C9A9"/>
    <path d="M-4000 138H0C50 112 104 118 150 128s88 2 116-6 90-8 124 4h4000v50H-4000Z" fill="#4A5196"/>
    <g fill="#434A8E"><circle cx="130" cy="98" r="23"/><circle cx="154" cy="107" r="17"/><path d="M127 112h7v34h-7z"/></g>
    <path d="M232 74 300 24l68 50v76H232Z" fill="#F3EFF8"/><path d="M300 24 368 74v76h-34V50Z" fill="#DAD6EA"/>
    <path d="M220 80 300 20l80 60-8 9-72-54-72 54Z" fill="#DF8386"/>
    <rect x="286" y="80" width="66" height="50" rx="8" fill="${adentro ? '#FFD59A' : '#8E93CB'}"/>
    ${adentro ? personaDia(308, 130, .62, '#B8555A') + personaDia(332, 130, .42, '#565DA6') : '<path d="M317.5 80v50" stroke="#F3EFF8" stroke-width="3"/>'}
    <path d="M246 150v-42a14 14 0 0 1 28 0v42Z" fill="#B8555A"/><circle cx="268" cy="126" r="2.3" fill="#F9E2DF"/>
    <path d="M-4000 148h8390v29H-4000Z" fill="#3B4184"/>
    ${adentro ? '' : `<g class="escena-va" data-lugar="${lugarEscenaDia(s)}" style="transform:translateX(${lugarEscenaDia(s)}px)">${traslado ? auto : personaDia(0, 156, .84, '#F2A5A7')}</g>`}
  </svg>`;
}
// Al volver a pintar la tarjeta, el dibujo sale de donde estaba y va hasta el lugar nuevo.
function moverEscenasDia(cont, antes){
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  cont.querySelectorAll('.dia-hoy').forEach(t => {
    const va = t.querySelector('.escena-va'), desde = antes[t.dataset.sitting];
    if(va && desde && desde !== va.dataset.lugar) va.animate([{ transform: `translateX(${desde}px)` }, { transform: `translateX(${va.dataset.lugar}px)` }], { duration: 900, easing: 'cubic-bezier(.45,0,.2,1)' });
  });
}

// Un acceso chico debajo del botón grande (la ficha, ficha.js; "Para este sitting", para-sitting.js; "Algo pasó").
function htmlAtajoDia(trazos, titulo, onclick, extra = ''){
  return `<button type="button" class="dia-atajo" onclick="${onclick}"${extra}>${iconoNinera(trazos)}<span class="dia-atajo-titulo">${titulo}</span></button>`;
}

// "Cómo llegar" en la tarjeta del traslado (03/11/2026, Diego): las direcciones salen del registro confirmado que ya
// trae ninera_mis_sittings ("Próximos sittings", inicio.js), sin sumar nada a ninera_mi_dia. Antes de "Ya los
// busqué", al origen; después, al destino; ya los dejó, nada.
function htmlComoLlegarDia(s){
  const r = sittingsNineraCargados.find(x => x.id === s.id);
  if(!r || eventoDiaNinera(s, 'deje')) return '';
  const busque = eventoDiaNinera(s, 'busque');
  const lugar = busque ? r.destino : r.origen;
  if(!lugar) return '';
  return htmlComoLlegarNinera(lugar, busque ? 'Cómo llegar al destino' : 'Cómo llegar al origen', `llegar-${s.id}`, 'ghost');
}

/* ---- "Algo pasó": la hoja desde abajo ---- */

function abrirAlgoPasoDia(id){
  const s = diaNinera.find(x => x.id === id);
  if(!s) return;
  const { problemas, olvidos } = pasosDiaNinera(s);
  abrirModalNinera(`<h2 class="modal-titulo">Algo pasó</h2>
    ${problemas.length ? `<p class="helper">Le avisamos al equipo al instante.</p>
    <div class="hoja-opciones">${problemas.map(a => htmlAccionDia(s, a, 'ghost')).join('')}</div>` : ''}
    ${olvidos.length ? `<p class="helper hoja-olvidos">Si te olvidaste de marcar un paso:</p>
    <div class="hoja-opciones">${olvidos.map(a => htmlAccionDia(s, a, 'ghost')).join('')}</div>` : ''}
    <p class="error-form" id="dia-error-hoja" role="alert"></p>`, { hoja: true });
}

// "Voy a llegar tarde": la demora, un toque (textos.md 5).
function abrirDemoraDia(id){
  abrirModalNinera(`<h2 class="modal-titulo">¿Cuánta demora aproximada tienes?</h2>
    <p class="helper">Le avisamos al equipo.</p>
    <div class="hoja-opciones">${DEMORAS_DIA.map(([min, texto]) => `<button type="button" class="btn ghost ancho" onclick="conGuardado(this, ()=>marcarEventoDia(${argJs(id)}, 'tarde', ${min}))">${escaparHtml(texto)}</button>`).join('')}</div>
    <p class="error-form" id="dia-error-hoja" role="alert"></p>`, { hoja: true });
}

/* ---- "¿Ya te fuiste o se extiende?" (Paulina, 28/12/2026: los sittings se pueden extender) ----
   El aviso de la hora de fin abre #sitting/<id>/fin. "Se extiende" pide cuánto más, aproximado: el equipo se entera, la
   dirección y los teléfonos siguen a la vista y a esa hora se le pregunta otra vez. La hora real sale del cierre. */
const EXTENSIONES_DIA = [[30, '30 minutos más'], [60, '1 hora más'], [120, '2 horas más']];

// La misma cuenta que ninera_extender_sitting: desde ahora o el fin previsto (lo que sea más tarde), a los 5 minutos de arriba.
function horaSiExtiende(s, minutos, ahora = Date.now()){
  return Math.ceil(Math.max(ahora, finPrevistoDiaNinera(s) || 0) / 300000) * 300000 + minutos * 60000;
}
function htmlExtenderDia(s){
  return `<div class="hoja-opciones">${EXTENSIONES_DIA.map(([min, texto]) => `<button type="button" class="btn ghost ancho" onclick="conGuardado(this, ()=>extenderSittingDia(${argJs(s.id)}, ${min}))">${texto}, hasta las ${horaMvdNinera(horaSiExtiende(s, min))}</button>`).join('')}</div>`;
}
function abrirExtenderDia(id){
  const s = diaNinera.find(x => x.id === id);
  if(!s) return;
  abrirModalNinera(`<h2 class="modal-titulo">¿Cuánto más te quedas?</h2>
    <p class="helper">Elige un horario aproximado. Le avisamos al equipo y a esa hora te preguntamos de nuevo.</p>
    ${htmlExtenderDia(s)}
    <p class="error-form" id="dia-error-hoja" role="alert"></p>`, { hoja: true });
}
async function pantallaFinSitting(id){
  const s = await abrirSittingDeRuta(id);
  if(!s) return;
  // Un traslado, uno ya cerrado o con los datos vencidos no se extiende: el cierre.
  if(s.tipo === 'traslado' || !sittingALaVistaNinera(s)) return pantallaCierreSitting(id);
  marcarRuta(`#sitting/${id}/fin`);
  const fin = finDiaNinera(s);
  pintar(`<main class="pantalla pantalla-cierre">
    ${htmlArribaNinera('¿Ya te fuiste?', 'renderInicio()')}
    <p>${escaparHtml(`Tu sitting${s.zona ? ` en ${s.zona}` : ''}${fin ? ` era hasta las ${horaMvdNinera(fin)}` : ''}.`)}</p>
    <button type="button" class="btn primary ancho" onclick="pantallaCierreSitting(${argJs(id)})">Sí, ya me fui</button>
    <h2 class="fin-extiende">Todavía no, se extiende</h2>
    <p class="helper">Elige un horario aproximado. Le avisamos al equipo y a esa hora te preguntamos de nuevo.</p>
    ${htmlExtenderDia(s)}
    <p class="error-form" id="dia-error-hoja" role="alert"></p>
  </main>`);
}
async function extenderSittingDia(id, minutos){
  const vigente = tomarTurnoNinera();
  const aviso = document.getElementById('dia-error-hoja');
  const enHoja = !!aviso?.closest('#modal-ninera');
  let hasta;
  try{
    const { data, error } = await sbn.rpc('ninera_extender_sitting', { p_sitting_id: id, p_minutos: minutos });
    if(error) throw error;
    hasta = data;
  }catch(err){
    console.error('[el día] al extender', err);
    avisarFallaGuardadoNinera(() => vigente() && !!aviso?.isConnected, aviso, mensajeErrorDia(err));
    return;
  }
  avisarCambioBajoElDedo();
  if(enHoja && aviso.isConnected) cerrarModalNinera();
  toast(`Listo, hasta las ${horaMvdNinera(Date.parse(hasta))}. Le avisamos al equipo.`);
  if(!vigente()) return; // se fue a otra pantalla mientras guardaba
  await (rutaActual() === '#inicio' ? cargarTarjetaDia() : renderInicio());
  avisarCambioBajoElDedo();
}

// que: 'sitting' o 'traslado' (el texto de los avisos).
function mensajeErrorDia(err, que = 'sitting'){
  const motivo = err?.message || '';
  if(/no_autorizada/.test(motivo)) return CUENTA_NO_ACTIVA;
  if(/no_empezo/.test(motivo)) return `Este ${que} todavía no empezó.`;
  if(/muy_largo/.test(motivo)) return 'Es mucho más de lo previsto. Escríbenos por el chat y lo vemos.';
  if(/ya_paso/.test(motivo)) return 'Ya pasaron más de 3 horas del final. Si sigues ahí, escríbenos por el chat.';
  if(/ya_cerrado/.test(motivo)) return `Este ${que} ya está cerrado.`;
  if(/ya_revisado/.test(motivo)) return `El equipo ya revisó este ${que}. Si algo no está bien, escríbenos por el chat.`;
  if(/no_existe/.test(motivo)) return `Este ${que} ya no está en tu día. Si algo no está bien, escríbenos por el chat.`;
  return FALLA_GUARDAR_DIA;
}
function queDiaNinera(s){ return s && s.tipo === 'traslado' ? 'traslado' : 'sitting'; }

// Un toque del día. El aviso de error no se borra al empezar (como en la guía: si la pantalla se mueve, un
// segundo toque cae en otro botón); con éxito se vuelve a pintar la tarjeta. Desde "Algo pasó", el aviso sale en la
// hoja, que queda abierta para reintentar. "Ya los dejé" (traslados) abre el cierre enseguida: un paso menos.
async function marcarEventoDia(id, tipo, minutos){
  const hoja = document.getElementById('dia-error-hoja');
  try{
    const { error } = await sbn.rpc('ninera_marcar_evento', tipo === 'tarde'
      ? { p_sitting_id: id, p_tipo: tipo, p_minutos: minutos } : { p_sitting_id: id, p_tipo: tipo });
    if(error) throw error;
  }catch(err){
    console.error('[el día] al marcar', err);
    // Se busca recién ahora: pudo cerrar la hoja mientras guardaba, o la tarjeta se volvió a pintar, y tiene que
    // enterarse igual de que el equipo no está avisado.
    const texto = mensajeErrorDia(err, queDiaNinera(diaNinera.find(x => x.id === id)));
    // Lo cancelaron o ya está cerrado: lo que se ve es viejo, se vuelve a leer (28/12/2026).
    if(/no_existe|ya_cerrado|ya_revisado/.test(err?.message || '')){
      if(hoja && hoja.isConnected) cerrarModalNinera();
      toast(texto, 'bad');
      return refrescarInicioNinera({ aunqueGuarde: true });
    }
    const aviso = hoja && hoja.isConnected ? hoja : document.getElementById(`dia-error-${id}`);
    if(aviso) aviso.textContent = texto; else toast(texto, 'bad');
    return;
  }
  avisarCambioBajoElDedo();
  if(hoja && hoja.isConnected) cerrarModalNinera();
  if(tipo === 'deje'){
    // Con internet lenta pudo irse al chat mientras guardaba: el cierre le sacaba la pantalla con lo escrito.
    if(rutaActual() !== '#inicio') return toast('Listo. Cuando puedas, cierra el traslado desde Inicio.');
    return pantallaCierreSitting(id);
  }
  await cargarTarjetaDia();
  avisarCambioBajoElDedo();
  if(tipo === 'entre') await proponerFichaAlLlegar(id);
}

/* ---- El cierre (#sitting/<id>/cierre) ---- */

// La ruta #sitting/<id>/cierre (el link de los avisos de fin y "Ya me voy"), desde la etapa 8
// #sitting/<id>/ficha (la ficha de la familia, ficha.js), desde la 12 #sitting/<id>/guia ("Para este sitting") y
// #sitting/<id>/fin ("¿Ya te fuiste?", el link de los avisos de fin desde el 28/12/2026).
function abrirRutaSittingNinera(hash){
  const m = /^#sitting\/([0-9a-f-]{36})\/(cierre|ficha|guia|fin)$/.exec(hash || '');
  if(!m) return renderInicio();
  if(m[2] === 'guia') return pantallaParaSitting(m[1]);
  if(m[2] === 'fin') return pantallaFinSitting(m[1]);
  return m[2] === 'ficha' ? pantallaFichaFamilia(m[1]) : pantallaCierreSitting(m[1]);
}

// La hora con que arranca el cierre: la de fin prevista si ya llegó (o falta menos de 15 minutos); si no, o
// si no tiene hora de fin, la de ahora.
// Uno de ayer sin hora de fin: no la sabemos, la pone ella (28/12/2026: la de ahora sumaba toda la mañana).
function horaInicialCierre(s, ahora = Date.now()){
  if(!s.hora_fin && s.fecha < todayISO() && !sigueDeAyerNinera(s, ahora)) return '';
  // Se extendió: la de ahora (se está yendo) o, si lo cierra después, hasta la que dijo.
  const hasta = hastaExtendidoDia(s);
  if(hasta) return horaMvdNinera(Math.min(ahora, hasta));
  const fin = finPrevistoDiaNinera(s);
  return fin != null && ahora >= fin - 15 * 60000 ? horaCortaNinera(s.hora_fin) : horaMvdNinera(ahora);
}

// El sitting de la ruta, recién leído. null (y ya avisó) si no se pudo leer, ya no está en su día o se fue a otra pantalla.
async function abrirSittingDeRuta(id){
  const vigente = tomarTurnoNinera();
  let s;
  try{
    await cargarDiaNinera();
    s = diaNinera.find(x => x.id === id);
  }catch(err){
    console.error('[el día] al abrir el cierre', err);
    if(!vigente()) return null;
    toast(FALLA_CARGAR_DIA, 'bad');
    if(rutaActual() !== '#inicio') await renderInicio();
    return null;
  }
  if(!vigente()) return null;
  if(diaNineraSinMigrar || !s){
    toast('Este sitting ya no está para cerrar. Si algo no está bien, escríbenos por el chat.', 'bad');
    await renderInicio();
    return null;
  }
  return s;
}

async function pantallaCierreSitting(id){
  const s = await abrirSittingDeRuta(id);
  if(!s) return;
  marcarRuta(`#sitting/${id}/cierre`);
  if(s.cerrado_en){ borrarBorradorNinera(`cierre:${id}`); return pantallaGraciasCierre(); }
  comprobanteCierreElegido = null;
  if(s.tipo === 'traslado') return pantallaCierreTraslado(s);
  const radios = (nombre, opciones, onchange = '') => opciones.map(([valor, texto]) =>
    `<label class="radio"><input type="radio" name="${nombre}" value="${escaparHtml(valor)}"${onchange ? ` onchange="${onchange}"` : ''}> ${escaparHtml(texto)}</label>`).join('');
  pintar(`<main class="pantalla pantalla-cierre">
    ${htmlArribaNinera('¿Cómo te fue?', 'renderInicio()')}
    <p class="helper">${escaparHtml(s.fecha < todayISO() ? 'Sitting de ayer' : 'Sitting de hoy')}${s.hora_inicio ? `, desde las ${escaparHtml(horaCortaNinera(s.hora_inicio))}` : ''}${s.zona ? `, en ${escaparHtml(s.zona)}` : ''}.</p>
    <div class="field">
      <label for="cierre-hora">¿Hasta qué hora estuviste?</label>
      <div class="cierre-hora">
        <button type="button" aria-label="5 minutos menos" onclick="moverHoraCierre(-5)">−</button>
        <input type="time" id="cierre-hora" value="${escaparHtml(horaInicialCierre(s))}" oninput="pintarDiferenciaCierre(${argJs(id)})">
        <button type="button" aria-label="5 minutos más" onclick="moverHoraCierre(5)">+</button>
      </div>
      <p class="aviso-info" id="cierre-diferencia" aria-live="polite"></p>
    </div>
    ${borradorVigenteNinera(claveBorradorNinera(`ficha:${id}`)) ? `<div class="aviso-info" id="cierre-ficha">Te quedó la ficha de la familia sin guardar. Si envías esto primero, se pierde.
      <button type="button" class="link-boton" onclick="pantallaFichaFamilia(${argJs(id)})">Ir a la ficha</button></div>` : ''}
    <button type="button" class="btn ghost ancho" onclick="horaAhoraCierre()">Se extendió el sitting</button>
    ${htmlGastoCierre('¿Hubo algún gasto extra?')}
    <div class="field">
      <label for="cierre-comentarios">Comentarios extras</label>
      <textarea id="cierre-comentarios" rows="3" maxlength="2000"></textarea>
      <p class="helper">Llegan al instante al equipo.</p>
    </div>
    <fieldset class="grupo cierre-estrellas">
      <legend>¿Cómo te fue con la familia?</legend>
      ${[1, 2, 3, 4, 5].map(n => `<label class="radio estrella" aria-label="${n} de 5"><input type="radio" name="cierre-estrellas" value="${n}"> ${'★'.repeat(n)}</label>`).join('')}
    </fieldset>
    <fieldset class="grupo">
      <legend>¿Te gustaría volver a esa casa?</legend>
      <div class="cierre-opciones">${radios('cierre-volver', [['si', 'Sí'], ['otros', 'Prefiero otros perfiles']])}</div>
    </fieldset>
    <div class="field">
      <label for="cierre-jugaron">¿A qué jugaron?</label>
      <textarea id="cierre-jugaron" rows="2" maxlength="2000"></textarea>
      <p class="helper">Deja feedback de juguetes si corresponde.</p>
    </div>
    <div class="field">
      <label for="cierre-equipo">Comentarios para el equipo</label>
      <textarea id="cierre-equipo" rows="2" maxlength="2000"></textarea>
      <p class="helper">No lo ve la familia.</p>
    </div>
    <p class="error-form" id="cierre-error" role="alert"></p>
    <button type="button" class="btn primary ancho" onclick="conGuardado(this, ()=>enviarCierreSitting(${argJs(id)}))">Enviar</button>
  </main>`);
  cuidarLoEscritoNinera(`cierre:${id}`, mostrarGastoCierre);
  pintarDiferenciaCierre(id);
}

// El gasto del cierre (sitting o traslado): "¿Hubo...?" Sí / No y, con Sí, monto, en qué y la foto.
function htmlGastoCierre(pregunta, ejemplo = ''){
  return `<fieldset class="grupo">
      <legend>${escaparHtml(pregunta)}</legend>
      <div class="cierre-opciones">${[['no', 'No'], ['si', 'Sí']].map(([valor, texto]) => `<label class="radio"><input type="radio" name="cierre-gasto" value="${valor}" onchange="mostrarGastoCierre()"> ${texto}</label>`).join('')}</div>
      <div id="cierre-gasto-datos" hidden>
        <div class="field">
          <label for="cierre-gasto-monto">Monto</label>
          <input type="text" id="cierre-gasto-monto" inputmode="decimal" maxlength="12" autocomplete="off">
        </div>
        <div class="field">
          <label for="cierre-gasto-concepto">¿En qué?</label>
          <input type="text" id="cierre-gasto-concepto" maxlength="120" autocomplete="off"${ejemplo ? ` placeholder="${escaparHtml(ejemplo)}"` : ''}>
        </div>
        <div class="field">
          <label for="cierre-gasto-foto">Foto del comprobante</label>
          ${htmlElegirFoto({ id: 'cierre-gasto-foto', que: 'foto del comprobante', alElegir: 'elegirComprobanteCierre' })}
        </div>
        <p class="helper">Te lo reintegramos junto al pago.</p>
      </div>
    </fieldset>`;
}

// El cierre de un traslado (decisiones.md 6.10): sin hora (es un viaje), el gasto y los comentarios.
function pantallaCierreTraslado(s){
  const id = argJs(s.id);
  const ruta = s.zona && s.destino_zona ? `, de ${s.zona} a ${s.destino_zona}` : s.zona ? `, desde ${s.zona}` : '';
  pintar(`<main class="pantalla pantalla-cierre">
    ${htmlArribaNinera('Cierre del traslado', 'renderInicio()')}
    <p class="helper">${escaparHtml(`${s.fecha < todayISO() ? 'Traslado de ayer' : 'Traslado de hoy'}${s.hora_inicio ? `, a las ${horaCortaNinera(s.hora_inicio)}` : ''}${ruta}.`)}</p>
    ${htmlGastoCierre('¿Pagaste peajes, estacionamiento u otro gasto?', 'Peaje, estacionamiento')}
    <div class="field">
      <label for="cierre-comentarios">Comentarios extras</label>
      <textarea id="cierre-comentarios" rows="3" maxlength="2000"></textarea>
      <p class="helper">Llegan al instante al equipo.</p>
    </div>
    <p class="error-form" id="cierre-error" role="alert"></p>
    <button type="button" class="btn primary ancho" onclick="conGuardado(this, ()=>enviarCierreTraslado(${id}))">Enviar</button>
  </main>`);
  cuidarLoEscritoNinera(`cierre:${s.id}`, mostrarGastoCierre);
}

// La hora elegida y si pasó la medianoche: antes (o igual) que el inicio es del día siguiente.
function horaElegidaCierre(s){
  const hora = (document.getElementById('cierre-hora')?.value || '').slice(0, 5);
  if(!/^\d{2}:\d{2}$/.test(hora)) return null;
  const diaSiguiente = !!s.hora_inicio && hora <= horaCortaNinera(s.hora_inicio);
  return { hora, diaSiguiente };
}

// "30 min más de lo previsto (19:00)." Sin montos (textos.md 5).
function textoDiferenciaCierre(s, elegida){
  if(!elegida) return '';
  const partes = [];
  const fin = finPrevistoDiaNinera(s);
  if(fin != null){
    const real = momentoDiaNinera(elegida.diaSiguiente ? sumarDiasISO(s.fecha, 1) : s.fecha, elegida.hora);
    const dif = Math.round((real - fin) / 60000);
    const previsto = horaCortaNinera(s.hora_fin);
    partes.push(dif === 0 ? `Igual a lo previsto (${previsto}).`
      : `${duracionDiaNinera(Math.abs(dif))} ${dif > 0 ? 'más' : 'menos'} de lo previsto (${previsto}).`);
  }
  if(elegida.diaSiguiente) partes.push('Terminó al día siguiente.');
  return partes.join(' ');
}
function pintarDiferenciaCierre(id){
  const s = diaNinera.find(x => x.id === id);
  const caja = document.getElementById('cierre-diferencia');
  if(s && caja) caja.textContent = textoDiferenciaCierre(s, horaElegidaCierre(s));
}
// "Se extendió el sitting": la hora de ahora.
function horaAhoraCierre(){ ponerHoraCierre(horaMvdNinera(Date.now())); }
// − y +: cinco minutos por toque. Pasa la medianoche sola.
function moverHoraCierre(minutos){
  const [h, m] = (document.getElementById('cierre-hora')?.value || horaMvdNinera(Date.now())).split(':').map(Number);
  const total = (h * 60 + m + minutos + 1440) % 1440;
  ponerHoraCierre(`${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`);
}
function ponerHoraCierre(hora){
  const input = document.getElementById('cierre-hora');
  if(!input) return;
  input.value = hora;
  input.dispatchEvent(new Event('input', { bubbles: true })); // como si la hubiera escrito: la diferencia y lo guardado
}
function mostrarGastoCierre(){
  const marcado = document.querySelector('input[name="cierre-gasto"]:checked');
  const datos = document.getElementById('cierre-gasto-datos');
  if(datos) datos.hidden = !(marcado && marcado.value === 'si');
}
function elegirComprobanteCierre(input){
  comprobanteCierreElegido = (input.files && input.files[0]) || null;
}

function mensajeErrorCierre(err, s){
  const motivo = err?.message || '';
  if(/hora_invalida/.test(motivo)) return s.hora_inicio ? `Revisa la hora: tiene que ser después de las ${horaCortaNinera(s.hora_inicio)}.` : 'Revisa la hora.';
  if(/hora_futura/.test(motivo)) return 'Esa hora todavía no llegó. Pon la hora en que te fuiste.';
  if(/falta_comprobante/.test(motivo)) return 'Saca una foto del comprobante.';
  if(/gasto_sin_concepto/.test(motivo)) return 'Escribe en qué fue el gasto.';
  if(/gasto_invalido/.test(motivo)) return 'Revisa el monto del gasto.';
  if(/texto_largo/.test(motivo)) return 'Uno de los textos es muy largo. Acórtalo un poco.';
  return mensajeErrorDia(err, queDiaNinera(s));
}

// "1.200" es mil doscientos, "1.200,50" y "350,5" llevan centavos (28/12/2026: el punto de miles se leía como decimal).
function montoEscritoNinera(texto){
  const t = String(texto || '').replace(/[$\s]/g, '');
  if(/^\d{1,3}([.,]\d{3})+$/.test(t)) return Number(t.replace(/[.,]/g, ''));
  if(!/^\d[\d.,]*$/.test(t)) return NaN;
  const decimales = t.match(/[.,](\d{1,2})$/);
  return Number(decimales ? `${t.slice(0, decimales.index).replace(/[.,]/g, '')}.${decimales[1]}` : t);
}

// El gasto del cierre: lo que falta en la pantalla y, si hubo, la foto subida a comprobantes/ninieras/<su id>/<id>.jpg
// (la base arma la misma ruta). null (con el aviso escrito) si falta algo o falló la subida; si no, { monto, concepto }
// (null los dos sin gasto).
let gastoCierreMandado = ''; // el último que salió con un cierre
async function gastoCierreSubido(id, aviso, falta = 'Responde si hubo algún gasto extra.'){
  const gasto = document.querySelector('input[name="cierre-gasto"]:checked');
  if(!gasto){ aviso.textContent = falta; marcarFaltaNinera(document.querySelector('input[name="cierre-gasto"]'), falta); return null; }
  if(gasto.value !== 'si') return { monto: null, concepto: null };
  const monto = montoEscritoNinera(document.getElementById('cierre-gasto-monto').value);
  const concepto = (document.getElementById('cierre-gasto-concepto').value || '').replace(/\s+/g, ' ').trim();
  if(!(monto > 0)){ aviso.textContent = 'Pon el monto del gasto.'; marcarFaltaNinera(document.getElementById('cierre-gasto-monto'), aviso.textContent); return null; }
  if(!concepto){ aviso.textContent = 'Escribe en qué fue el gasto.'; marcarFaltaNinera(document.getElementById('cierre-gasto-concepto'), aviso.textContent); return null; }
  if(!comprobanteCierreElegido){ aviso.textContent = 'Saca una foto del comprobante.'; marcarFaltaNinera(document.getElementById('cierre-gasto-foto'), aviso.textContent); return null; }
  const archivo = await achicarFoto(comprobanteCierreElegido, 1600, 0.8);
  if(!/^image\/(jpeg|png|webp)$/.test(archivo.type || '')){ aviso.textContent = FOTO_TIPO_INVALIDO; return null; }
  try{
    const { error } = await sbn.storage.from('comprobantes').upload(`ninieras/${nineraIdSesion}/${id}.jpg`, archivo, { upsert: true, contentType: archivo.type });
    if(error) throw error;
  }catch(err){
    console.error('[el día] al subir el comprobante', err);
    // Si el cierre de antes sí se guardó y la respuesta se cortó, la base ya no deja subir la foto (28/12/2026: quedaba
    // trabada en este error). Se sigue: ninera_cerrar_* contesta bien si ya estaba cerrado.
    let filas = null;
    try{ filas = await cargarDiaNinera(); }catch(e){ /* sigue sin conexión */ }
    const fila = filas && filas.find(x => x.id === id);
    if(!filas || (fila && !fila.cerrado_en)){ aviso.textContent = textoFallaSubidaNinera(err, FALLA_SUBIR_COMPROBANTE); return null; }
    // La base se queda con el primer cierre: si aquel no llevaba este gasto, no puede creer que se sumó.
    if(gastoCierreMandado !== `${id}|${monto}|${concepto}`) toast('El cierre ya estaba registrado. El gasto no se sumó: escríbenos por el chat.', 'bad');
  }
  gastoCierreMandado = `${id}|${monto}|${concepto}`;
  return { monto, concepto };
}

// Enviar: primero lo que falta en la pantalla, después la foto (si hubo gasto) y al final la base. Si algo
// falla, lo escrito queda en pantalla para volver a tocar "Enviar".
async function enviarCierreSitting(id){
  const aviso = document.getElementById('cierre-error');
  const s = diaNinera.find(x => x.id === id);
  if(!aviso || !s) return;
  const elegida = horaElegidaCierre(s);
  if(!elegida){ aviso.textContent = 'Pon la hora en que te fuiste.'; marcarFaltaNinera(document.getElementById('cierre-hora'), aviso.textContent); return; }
  const vigente = tomarTurnoNinera();
  const gasto = await gastoCierreSubido(id, aviso);
  if(!gasto){ if(!vigente()) toast(aviso.textContent, 'bad'); return; }
  const { monto, concepto } = gasto;
  const valor = nombre => document.querySelector(`input[name="${nombre}"]:checked`)?.value || null;
  const texto = idCampo => (document.getElementById(idCampo)?.value || '').trim() || null;
  const estrellas = valor('cierre-estrellas'), volver = valor('cierre-volver');
  try{
    const { error } = await sbn.rpc('ninera_cerrar_sitting', {
      p_sitting_id: id, p_hora_fin: elegida.hora, p_dia_siguiente: elegida.diaSiguiente,
      p_comentarios: texto('cierre-comentarios'), p_calificacion: estrellas ? Number(estrellas) : null,
      p_volveria: volver === 'si' ? true : volver === 'otros' ? false : null,
      p_jugaron: texto('cierre-jugaron'), p_comentario_equipo: texto('cierre-equipo'),
      p_gasto_monto: monto, p_gasto_concepto: monto != null ? concepto : null,
    });
    if(error) throw error;
  }catch(err){
    console.error('[el día] al cerrar', err);
    avisarFallaGuardadoNinera(vigente, aviso, mensajeErrorCierre(err, s));
    return;
  }
  borrarBorradorNinera(`cierre:${id}`);
  borrarBorradorNinera(`ficha:${id}`); // terminado el sitting, ni en el celular quedan datos de la familia
  await terminarGuardadoNinera(vigente, '¡Gracias! El cierre ya quedó registrado.', '#inicio', () => {
    comprobanteCierreElegido = null;
    pantallaGraciasCierre();
  });
}

// Enviar el cierre del traslado: como el del sitting, sin hora.
async function enviarCierreTraslado(id){
  const aviso = document.getElementById('cierre-error');
  const s = diaNinera.find(x => x.id === id);
  if(!aviso || !s) return;
  const vigente = tomarTurnoNinera();
  const gasto = await gastoCierreSubido(id, aviso, 'Responde si pagaste algún gasto.');
  if(!gasto){ if(!vigente()) toast(aviso.textContent, 'bad'); return; }
  try{
    const { error } = await sbn.rpc('ninera_cerrar_traslado', {
      p_sitting_id: id, p_comentarios: (document.getElementById('cierre-comentarios')?.value || '').trim() || null,
      p_gasto_monto: gasto.monto, p_gasto_concepto: gasto.monto != null ? gasto.concepto : null,
    });
    if(error) throw error;
  }catch(err){
    console.error('[el día] al cerrar el traslado', err);
    avisarFallaGuardadoNinera(vigente, aviso, mensajeErrorCierre(err, s));
    return;
  }
  borrarBorradorNinera(`cierre:${id}`);
  await terminarGuardadoNinera(vigente, '¡Gracias! El cierre ya quedó registrado.', '#inicio', () => {
    comprobanteCierreElegido = null;
    pantallaGraciasCierre();
  });
}

function pantallaGraciasCierre(){
  const nombre = primerNombreNinera();
  pintar(`<main class="pantalla pantalla-cierre">
    ${htmlArribaNinera(nombre ? `¡Gracias, ${nombre}!` : '¡Gracias!')}
    <p class="mensaje" role="status">Ya quedó registrado.</p>
    <button type="button" class="btn primary ancho" onclick="renderInicio()">Volver al inicio</button>
  </main>`);
}
