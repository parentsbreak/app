// App de madres (28/12/2026): los avisos al celular. Son optativos: una fila en el inicio hasta que los active. Los manda
// enviar-avisos cuando el equipo escribe o cuando se confirma un pedido (20270102_avisos_familia).

const FAMILIA_URL_BASE = new URL('./', location.href).href;
const CLAVE_AVISOS_FAMILIA = 'pb-familia-avisos'; // qué suscripción de este celular quedó guardada, y de qué cuenta
// Qué falta para que le lleguen: 'activar', 'instalar' (en el iPhone solo andan desde la pantalla de inicio), 'bloqueados',
// o vacío (ya andan, o este navegador no puede y no se ofrece nada).
let faltaAvisosFamilia = '';

function esIPhoneFamilia(){ return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); }
function esInstaladaFamilia(){ return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
function marcaAvisosFamilia(sub){ return `${sesionFamilia.user.id}|${sub.endpoint}`; }
// La suscripción de esta puerta, nunca la del panel ni la de niñeras.
async function suscripcionFamilia(){
  const reg = await navigator.serviceWorker.getRegistration(FAMILIA_URL_BASE);
  return reg?.scope === FAMILIA_URL_BASE ? reg.pushManager.getSubscription() : null;
}
async function mirarAvisosFamilia(){
  faltaAvisosFamilia = await (async () => {
    if(esIPhoneFamilia() && !esInstaladaFamilia()) return 'instalar';
    if(!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return '';
    if(Notification.permission === 'denied') return 'bloqueados';
    if(Notification.permission !== 'granted') return 'activar';
    try{
      const sub = await suscripcionFamilia();
      return sub && localStorage.getItem(CLAVE_AVISOS_FAMILIA) === marcaAvisosFamilia(sub) ? '' : 'activar';
    }catch(e){ return 'activar'; }
  })();
}
function htmlFilaAvisosFamilia(){
  if(!faltaAvisosFamilia) return '';
  return filaFamilia(icoFamilia('campana'), 'Recibir avisos en el celular', 'Cuando te escribimos o se confirma un pedido', "irFamilia('avisos')");
}

function pantallaAvisosFamilia(){
  const pasos = lista => `<ol class="pasos-lista">${lista.map(p => `<li>${p}</li>`).join('')}</ol>`;
  const como = {
    activar: `<p>Te avisamos cuando te escribimos y cuando se confirma un pedido. Nada más.</p>
      <button type="button" class="b primary" onclick="conGuardado(this, ()=>activarAvisosFamilia())">Activar avisos</button>`,
    instalar: `<p>En el iPhone los avisos llegan solo si la app está en tu pantalla de inicio. Es una vez sola:</p>
      ${pasos(['Abrí esta página en Safari.', 'Tocá Compartir, el cuadrado con la flecha.', 'Elegí "Agregar a inicio".', 'Abrí Parents’ Break desde el ícono y entrá con tu celular y tu contraseña.', 'Volvé a tocar "Recibir avisos en el celular".'])}
      <button type="button" class="b bor" onclick="copiarAlPortapapeles(${argJs(FAMILIA_URL_BASE)}, 'Link copiado.')">Copiar el link</button>`,
    bloqueados: `<p>Están bloqueados en este celular. Se activan desde sus ajustes:</p>
      ${pasos([esIPhoneFamilia() ? 'Abrí Ajustes y entrá en Notificaciones.' : 'Mantené apretado el ícono de la app y entrá en Información.', esIPhoneFamilia() ? 'Elegí Parents’ Break.' : 'Elegí Notificaciones.', 'Permití las notificaciones.'])}
      <button type="button" class="b primary" onclick="conGuardado(this, ()=>activarAvisosFamilia())">Ya los activé</button>`,
  }[faltaAvisosFamilia] || '<p>Ya están activados en este celular.</p>';
  pintarFamilia(`<header class="arriba"><button type="button" class="red" onclick="volverFamilia()" aria-label="Volver">${icoFamilia('atras')}</button></header>
  <main class="col"><h1 class="preg">Avisos en el celular</h1>${como}<p id="avisos-error" class="error" role="alert"></p></main>`);
}

async function activarAvisosFamilia(){
  const fallo = texto => { const caja = document.getElementById('avisos-error'); if(caja) caja.textContent = texto; else toast(texto, 'bad'); };
  fallo('');
  let permiso = 'default';
  try{ permiso = await Notification.requestPermission(); }catch(e){ console.error('[avisos]', e); }
  if(permiso !== 'granted'){
    if(faltaAvisosFamilia === 'activar' && Notification.permission === 'denied'){
      faltaAvisosFamilia = 'bloqueados';
      if(history.state?.vista === 'avisos') pantallaAvisosFamilia();
    }else fallo('Los avisos siguen apagados.');
    return;
  }
  let sub = null;
  try{
    const reg = await registroAvisosFamilia();
    sub = await reg.pushManager.getSubscription()
      || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) });
    const { endpoint, keys } = sub.toJSON();
    const { error } = await sbf.from('push_subscriptions').upsert({ usuario: sesionFamilia.user.email, endpoint, p256dh: keys.p256dh, auth_key: keys.auth, user_id: sesionFamilia.user.id }, { onConflict: 'endpoint' });
    if(error) throw error;
    localStorage.setItem(CLAVE_AVISOS_FAMILIA, marcaAvisosFamilia(sub));
  }catch(e){
    console.error('[avisos]', e);
    // Pudo quedar guardada a nombre de otra cuenta que usó este celular: la próxima vez se pide una nueva.
    try{ await sub?.unsubscribe(); }catch(e2){ console.error('[avisos]', e2); }
    fallo(`No pudimos activarlos. ${TEXTO_SIN_CONEXION_FAMILIA}`);
    return;
  }
  faltaAvisosFamilia = '';
  toast('Avisos activados.');
  if(history.state?.vista === 'avisos') alInicioFamilia();
}
// serviceWorker.ready no sirve: si el de familia/ todavía no está, da el del panel, que cubre todo el sitio.
async function registroAvisosFamilia(){
  const reg = await navigator.serviceWorker.register('sw.js');
  const sw = reg.installing || reg.waiting;
  if(!reg.active && sw) await new Promise(listo => {
    const tope = setTimeout(listo, 10000);
    sw.addEventListener('statechange', () => { if(sw.state === 'activated'){ clearTimeout(tope); listo(); } });
  });
  return reg;
}
// Antes de cerrar sesión (después, la base no la deja borrar la fila). Nada de esto frena el cierre: si la fila queda, la
// suscripción ya no existe y enviar-avisos la borra.
async function quitarAvisosFamilia(){
  try{
    localStorage.removeItem(CLAVE_AVISOS_FAMILIA);
    const sub = 'serviceWorker' in navigator && 'PushManager' in window ? await suscripcionFamilia() : null;
    if(!sub) return;
    const { error } = await sbf.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    if(error) console.error('[avisos]', error);
    await sub.unsubscribe();
  }catch(e){ console.error('[avisos]', e); }
}
