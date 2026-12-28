// App de madres (28/12/2026): "Mi familia". Lo que tiene que saber la niñera (contactos, salud, rutina) lo carga ella y la niñera
// lo ve en la ficha de su sitting (20270103_mi_familia). La dirección, los chicos y quién entra los corrige el equipo.

// Los mismos campos que completa la niñera (GRUPOS_FICHA_FAMILIA, js/comun.js), menos los que lleva el equipo.
const GRUPOS_MI_FAMILIA = GRUPOS_FICHA_FAMILIA.filter(([titulo]) => !['La casa', 'Los chicos'].includes(titulo));
const CLAVE_BORRADOR_FICHA = 'pb-familia-ficha';
let fichaFamilia = null; // lo último que dio familia_ficha()

/* ---- Lo que cambió y no guardó: { clave: { antes, ahora } }. En sessionStorage: aguanta recargar, y como habla de la salud
   de los chicos no queda en el celular al cerrar la app. ---- */
function leerBorradorFicha(){
  try{
    const b = JSON.parse(sessionStorage.getItem(CLAVE_BORRADOR_FICHA));
    return b?.de === sesionFamilia?.user?.id && b?.cambios || {};
  }catch(e){ return {}; }
}
function guardarBorradorFicha(cambios){
  try{
    if(Object.keys(cambios).length) sessionStorage.setItem(CLAVE_BORRADOR_FICHA, JSON.stringify({ de: sesionFamilia.user.id, cambios }));
    else sessionStorage.removeItem(CLAVE_BORRADOR_FICHA);
  }catch(e){ console.warn('[borrador de la ficha]', e); }
}
function escribirFicha(clave, valor){
  const cambios = leerBorradorFicha(), antes = cambios[clave]?.antes ?? fichaFamilia.datos[clave] ?? '';
  if(valor.trim() === antes) delete cambios[clave];
  else cambios[clave] = { antes, ahora: valor };
  guardarBorradorFicha(cambios);
}
function olvidarFichaFamilia(){ fichaFamilia = null; }

async function traerFichaFamilia(){
  const { data, error } = await rpcFamilia('familia_ficha');
  if(data) fichaFamilia = data;
  return { data, error };
}

/* ---- La pantalla ---- */
function pantallaMiFamilia(){
  if(fichaFamilia) pintarFamilia(htmlMiFamilia());
  else mostrarCargaFamilia();
  actualizarMiFamilia();
}
async function actualizarMiFamilia(){
  const antes = fichaFamilia && htmlMiFamilia();
  const { data, error } = await traerFichaFamilia();
  if(!sesionFamilia || history.state?.vista !== 'mifamilia') return;
  if(data){ if(htmlMiFamilia() !== antes) pintarFamilia(htmlMiFamilia()); return; }
  if(!error){ pantallaFamiliaInactiva(); return; }
  if(!antes) pintarFallaFicha();
}
function pintarFallaFicha(){
  pintarMensajeFamilia('No pudimos abrir Mi familia', TEXTO_SIN_CONEXION_FAMILIA, `<button type="button" class="b primary" onclick="pintarVistaFamilia()">Reintentar</button>
    <button type="button" class="b bor" onclick="alInicioFamilia()">Volver al inicio</button>`);
}
function detalleGrupoFicha([, campos], borrador){
  if(campos.some(c => borrador[c.clave])) return 'Tenés cambios sin guardar';
  const hechos = campos.filter(c => fichaFamilia.datos[c.clave]).length;
  return !hechos ? 'Sin completar' : hechos === campos.length ? 'Completo' : `${hechos} de ${campos.length} datos`;
}
const ICONO_GRUPO_FICHA = { Contactos: 'tel', Salud: 'corazon' };
function htmlMiFamilia(){
  const borrador = leerBorradorFicha(), { direccion, adultos } = fichaFamilia;
  return `<header class="arriba"><button type="button" class="red" onclick="volverFamilia()" aria-label="Volver">${icoFamilia('atras')}</button></header>
  <main class="col mifamilia"><h1 class="preg">Mi familia</h1>
    <h2>Lo que tiene que saber la niñera</h2>
    <p class="sub">Lo ve solo la que va a tu casa, hasta que termina el sitting, y nuestro equipo.</p>
    ${GRUPOS_MI_FAMILIA.map((g, i) => filaFamilia(icoFamilia(ICONO_GRUPO_FICHA[g[0]] || 'reloj'), g[0], detalleGrupoFicha(g, borrador), `irFamilia('ficha', { grupo: ${i} })`)).join('')}
    <h2>Los chicos</h2>
    ${datosFamilia.chicos.map(c => filaFamilia(caraFamilia(c.nombre), c.nombre || 'Sin nombre', c.edad == null ? '' : c.edad === 0 ? 'Menos de 1 año' : `${c.edad} ${c.edad === 1 ? 'año' : 'años'}`)).join('') || '<p class="sub">Todavía no los tenemos anotados.</p>'}
    <h2>La casa</h2>
    ${filaFamilia(icoFamilia('casa'), direccion || 'Todavía no tenemos tu dirección', '')}
    <h2>Quién puede entrar a la app</h2>
    ${filaFamilia(icoFamilia('familia'), listaFamilia(adultos.map(a => a.yo ? 'Vos' : a.nombre)), '')}
    <p class="nota">¿Cambió algo de los chicos, la casa o quién entra? Escribinos y lo corregimos.</p>
    ${hayMensajesFamilia ? `<button type="button" class="b bor escribirle" onclick="irFamilia('mensajes')">Escribirle al equipo</button>` : ''}
  </main>`;
}

/* ---- Completar un grupo ---- */
async function pantallaFicha(avisos = {}){
  if(!fichaFamilia){
    mostrarCargaFamilia();
    const { error } = await traerFichaFamilia();
    if(!sesionFamilia || history.state?.vista !== 'ficha') return;
    if(!fichaFamilia){ if(error) pintarFallaFicha(); else pantallaFamiliaInactiva(); return; }
  }
  const [titulo, campos] = GRUPOS_MI_FAMILIA[history.state.grupo] || GRUPOS_MI_FAMILIA[0], borrador = leerBorradorFicha();
  const campo = c => {
    const valor = escaparHtml(borrador[c.clave]?.ahora ?? fichaFamilia.datos[c.clave] ?? ''), id = `ficha-${c.clave}`;
    const comun = `id="${id}" class="campo" maxlength="${LARGO_MAXIMO_FICHA}" autocomplete="off" placeholder="${escaparHtml(c.ayuda || '')}" oninput="escribirFicha(${argJs(c.clave)}, this.value)"`;
    return `<label for="${id}">${escaparHtml(c.etiqueta)}</label>
      ${c.largo ? `<textarea ${comun} rows="3">${valor}</textarea>` : `<input type="${c.tel ? 'tel' : 'text'}" ${comun} value="${valor}">`}
      ${avisos[c.clave] != null ? `<p class="sub ahora-dice">${escaparHtml(avisos[c.clave] ? `Ahora dice: ${avisos[c.clave]}` : 'Lo borraron recién.')}</p>` : ''}`;
  };
  pintarFamilia(`<header class="arriba"><button type="button" class="red" onclick="volverFamilia()" aria-label="Volver">${icoFamilia('atras')}</button></header>
  <main class="col pasopedir"><h1 class="preg">${escaparHtml(titulo)}</h1>
    <form onsubmit="event.preventDefault(); conGuardado(document.getElementById('ficha-guardar'), ()=>guardarFicha())">
      ${campos.map(campo).join('')}
      <p id="ficha-error" class="error" role="alert"></p>
      <button type="submit" id="ficha-guardar" class="b primary escribirle">Guardar</button>
    </form>
  </main>`);
}
async function guardarFicha(){
  const [, campos] = GRUPOS_MI_FAMILIA[history.state.grupo] || GRUPOS_MI_FAMILIA[0], paso = history.state.n;
  const borrador = leerBorradorFicha(), claves = campos.map(c => c.clave).filter(k => borrador[k]);
  if(!claves.length){ volverFamilia(); return; }
  const mandado = Object.fromEntries(claves.map(k => [k, borrador[k].ahora])), antes = Object.fromEntries(claves.map(k => [k, borrador[k].antes]));
  const { data, error } = await rpcFamilia('familia_guardar_ficha', { p_cambios: mandado, p_antes: antes });
  const sigueAca = () => history.state?.vista === 'ficha' && history.state.n === paso;
  if(!sesionFamilia) return;
  if(error?.message === 'no_autorizada'){ pantallaFamiliaInactiva(); return; }
  if(error?.message === 'cambio'){ await mostrarCambioDelOtro(claves, sigueAca); return; }
  if(error){ fallaFicha(`No se guardó. ${error.message === 'largo' ? 'Algún dato es demasiado largo.' : TEXTO_SIN_CONEXION_FAMILIA}`, sigueAca); return; }
  fichaFamilia.datos = data;
  // Lo que siguió escribiendo mientras se guardaba no se pierde.
  const quedan = leerBorradorFicha();
  claves.forEach(k => { if(quedan[k]?.ahora === mandado[k]) delete quedan[k]; else if(quedan[k]) quedan[k].antes = data[k] || ''; });
  guardarBorradorFicha(quedan);
  toast('Guardado. La niñera lo va a ver.');
  if(sigueAca() && !claves.some(k => quedan[k])) volverFamilia();
}
function fallaFicha(texto, sigueAca){
  if(sigueAca()) document.getElementById('ficha-error').textContent = texto;
  else toast(texto, 'bad');
}
// El otro adulto lo cambió mientras ella escribía: se le muestra lo que dice ahora, con lo suyo sin tocar, y decide.
async function mostrarCambioDelOtro(claves, sigueAca){
  const { data } = await traerFichaFamilia();
  if(!data){ fallaFicha(`No se guardó. ${TEXTO_SIN_CONEXION_FAMILIA}`, sigueAca); return; }
  const borrador = leerBorradorFicha(), avisos = {};
  claves.forEach(k => {
    const ahora = data.datos[k] || '';
    if(borrador[k] && borrador[k].antes !== ahora){ avisos[k] = ahora; borrador[k].antes = ahora; }
  });
  guardarBorradorFicha(borrador);
  if(sigueAca()) await pantallaFicha(avisos);
  fallaFicha('No se guardó: alguien de tu familia cambió algo recién. Mirá cómo quedó y volvé a guardar.', sigueAca);
}
