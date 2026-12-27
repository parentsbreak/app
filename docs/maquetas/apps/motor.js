// Motor chico de la maqueta: pantallas apiladas, pestañas, hoja que se arrastra y avisos.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const apps = {};
// Lo que comparten las dos apps: el sitting de hoy. 0 falta salir, 1 en camino, 2 adentro, 3 terminó.
const hoy = { paso: 0, fin: '22:00', ayuda: '',
  chat: [{ de: 'mad', t: 'Hola Ana, dejé pasta lista en la heladera.', h: '17:02' }, { de: 'nin', t: 'Genial, gracias. Nos vemos a las 18.', h: '17:05' }] };
const RELOJ = ['17:10', '17:24', '20:40', '22:05'];
const ahora = () => RELOJ[hoy.paso];
// Algo cambió en una app y la otra lo muestra al instante.
const alOtro = (a, aviso) => { const o = apps[a.id === 'nin' ? 'mad' : 'nin']; if(!o) return; o.pintar(); if(aviso) o.aviso(aviso); };

class App {
  constructor(id, { tabs, pantallas, acciones, estado }){
    this.id = id; this.tabs = tabs; this.pantallas = pantallas; this.acc = acciones; this.s = estado;
    this.pila = [{ n: tabs[0].id }]; this.scroll = {};
    this.el = document.querySelector(`.app[data-app=${id}]`);
    this.el.innerHTML = `<nav class="barra" aria-label="Secciones"></nav><div class="velo" data-cerrar></div>
      <div class="hoja" role="dialog" aria-modal="true" tabindex="-1"></div><div class="aviso" role="status"></div>`;
    this.barra = this.el.querySelector('.barra'); this.velo = this.el.querySelector('.velo');
    this.hoja = this.el.querySelector('.hoja'); this.avisoEl = this.el.querySelector('.aviso');
    this.el.addEventListener('click', e => this.click(e));
    this.el.addEventListener('submit', e => { e.preventDefault(); this.acc[e.target.dataset.envia]?.(this, e.target); });
    this.el.addEventListener('keydown', e => { if(e.key === 'Escape') this.cerrar(); if(e.key === 'Tab') this.atrapar(e); });
    this.arrastrarHoja();
    apps[id] = this;
    this.mostrar('nada');
  }
  get tope(){ return this.pila[this.pila.length - 1]; }
  crear(){
    const p = this.pantallas[this.tope.n], d = document.createElement('div');
    d.className = 'pant' + (p.sola ? ' sola' : '') + (p.clase ? ' ' + p.clase : '');
    d.dataset.n = this.tope.n; d.innerHTML = p.html(this, this.tope.p || {});
    return d;
  }
  pintarBarra(){
    const raiz = this.pila[0].n;
    this.barra.innerHTML = this.tabs.map(t => { const n = t.num?.(this.s);
      return `<button type="button" data-tab="${t.id}" ${t.id === raiz ? 'aria-current="page"' : ''}>${ico(t.ico)}${t.nom}${n ? `<i>${n}</i>` : ''}</button>`; }).join('');
    this.barra.hidden = !!this.pantallas[this.tope.n].sola;
  }
  // como: 'entra' (desde la derecha), 'vuelve', 'cambia' (pestaña) o 'nada'.
  mostrar(como){
    const vieja = this.actual, nueva = this.crear();
    this.actual = nueva; this.el.prepend(nueva);
    if(vieja) nueva.after(vieja);
    if(como === 'vuelve' || como === 'cambia') nueva.scrollTop = this.scroll[this.tope.n] || 0;
    this.pintarBarra(); this.pantallas[this.tope.n].lista?.(this, nueva);
    if(!vieja) return;
    vieja.inert = true;
    if(como === 'nada' || quieto()){ vieja.remove(); return; }
    const op = { duration: como === 'cambia' ? 180 : 380, easing: como === 'cambia' ? 'ease' : 'cubic-bezier(.32,.72,0,1)', fill: 'both' };
    let fin;
    if(como === 'entra'){ nueva.style.zIndex = 2; fin = nueva.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], op); vieja.animate([{ transform: 'none' }, { transform: 'translateX(-24%)' }], op); }
    else if(como === 'vuelve'){ vieja.style.zIndex = 2; fin = vieja.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], op); nueva.animate([{ transform: 'translateX(-24%)' }, { transform: 'none' }], op).finished.then(a => a.cancel()); }
    else fin = nueva.animate([{ opacity: 0 }, { opacity: 1 }], op), nueva.style.zIndex = 1;
    fin.finished.then(a => { vieja.remove(); nueva.style.zIndex = ''; if(como !== 'vuelve') a.cancel(); }).catch(() => vieja.remove());
  }
  guardarScroll(){ this.scroll[this.tope.n] = this.actual.scrollTop; }
  ir(n, p){ this.guardarScroll(); this.cerrar(); this.avisoEl.classList.remove('on'); this.pila.push({ n, p }); this.mostrar('entra'); this.foco(); }
  volver(){ if(this.pila.length < 2) return; this.pila.pop(); this.mostrar('vuelve'); this.foco(); }
  tab(n){ this.cerrar(); if(this.pila[0].n === n && this.pila.length === 1){ this.actual.scrollTo({ top: 0, behavior: quieto() ? 'auto' : 'smooth' }); return; }
    this.guardarScroll(); this.pila = [{ n }]; this.mostrar('cambia'); }
  foco(){ const h = this.actual.querySelector('h1'); if(h){ h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); } }
  // Vuelve a pintar la pantalla de ahora sin moverla.
  pintar(){
    const escrito = [...this.actual.querySelectorAll('.escribir input')].map(i => i.value), y = this.actual.scrollTop, f = document.activeElement, sel = this.actual.contains(f) && f.dataset ? Object.entries(f.dataset).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('') : '';
    this.actual.innerHTML = this.pantallas[this.tope.n].html(this, this.tope.p || {});
    this.actual.scrollTop = y; this.pintarBarra(); this.pantallas[this.tope.n].lista?.(this, this.actual);
    this.actual.querySelectorAll('.escribir input').forEach((i, n) => { i.value = escrito[n] || ''; });
    if(sel) this.actual.querySelector(sel)?.focus({ preventScroll: true });
  }
  abrir(html){
    this.avisoEl.classList.remove('on');
    this.antes = document.activeElement;
    this.hoja.innerHTML = '<div class="agarre"></div>' + html; this.hoja.style.transform = ''; this.hoja.scrollTop = 0;
    this.actual.inert = this.barra.inert = true;
    this.velo.classList.add('on'); this.hoja.classList.add('on');
    this.hoja.setAttribute('aria-label', this.hoja.querySelector('h2')?.textContent || ''); this.hoja.focus({ preventScroll: true });
  }
  cerrar(){
    if(!this.hoja.classList.contains('on')) return;
    this.hoja.style.transform = ''; this.hoja.classList.remove('on'); this.velo.classList.remove('on');
    this.actual.inert = this.barra.inert = false; this.antes?.isConnected && this.antes.focus({ preventScroll: true });
  }
  atrapar(e){
    if(!this.hoja.classList.contains('on')) return;
    const f = [...this.hoja.querySelectorAll('button:not([disabled]),input,textarea')]; if(!f.length) return;
    if(e.shiftKey && (document.activeElement === f[0] || document.activeElement === this.hoja)){ e.preventDefault(); f.at(-1).focus(); }
    else if(!e.shiftKey && document.activeElement === f.at(-1)){ e.preventDefault(); f[0].focus(); }
  }
  arrastrarHoja(){
    let y0 = null, d = 0, t0 = 0;
    this.hoja.addEventListener('pointerdown', e => { if(!e.target.closest('.agarre')) return; y0 = e.clientY; d = 0; t0 = e.timeStamp; this.hoja.classList.add('arr'); e.target.setPointerCapture(e.pointerId); });
    this.hoja.addEventListener('pointermove', e => { if(y0 === null) return; d = e.clientY - y0; if(d < 0) d /= 8; this.hoja.style.transform = `translateY(${d}px)`; });
    const soltar = e => { if(y0 === null) return; y0 = null; this.hoja.classList.remove('arr'); this.hoja.offsetWidth;
      if(d > 110 || (d > 20 && d / (e.timeStamp - t0) > .5)) this.cerrar(); else this.hoja.style.transform = ''; };
    this.hoja.addEventListener('pointerup', soltar); this.hoja.addEventListener('pointercancel', soltar);
  }
  aviso(t){ this.avisoEl.textContent = t; this.avisoEl.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => this.avisoEl.classList.remove('on'), 3200); }
  click(e){
    const b = e.target.closest('[data-ir],[data-tab],[data-volver],[data-cerrar],[data-h]'); if(!b || b.closest('[inert]')) return;
    const { ir, tab, volver, cerrar, h, v } = b.dataset;
    if(ir) this.ir(ir, { v }); else if(tab) this.tab(tab); else if(volver !== undefined) this.volver(); else if(cerrar !== undefined) this.cerrar(); else this.acc[h]?.(this, v, b);
  }
}

// Botón que se desliza: evita avisar por error con un toque. Con teclado o lector de pantalla, se activa como cualquiera.
function deslizador(b, listo){
  const k = b.querySelector('b'), t = b.querySelector('span'); let x0 = null, x = 0, mov = false;
  const max = () => b.clientWidth - 56, pon = v => { k.style.transform = `translateX(${v}px)`; t.style.opacity = 1 - v / max() * 1.4; };
  b.addEventListener('pointerdown', e => { x0 = e.clientX; x = 0; mov = false; b.classList.add('arr'); b.setPointerCapture(e.pointerId); });
  b.addEventListener('pointermove', e => { if(x0 === null) return; x = Math.max(0, Math.min(max(), e.clientX - x0)); if(x > 4) mov = true; pon(x); });
  const fin = () => { if(x0 === null) return; x0 = null; b.classList.remove('arr'); b.offsetWidth;
    if(x > max() * .72){ pon(max()); setTimeout(listo, 200); return; }
    if(!mov && !quieto()){ pon(46); setTimeout(() => pon(0), 230); } else pon(0); };
  b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', () => { x = 0; mov = true; fin(); });
  b.addEventListener('click', e => { if(e.detail === 0) listo(); });
}
const arriba = t => `<div class="arriba"><button type="button" class="red toca" data-volver aria-label="Volver">${ico('atras')}</button><h1>${t}</h1></div>`;
const fila = (i, t, s, at, fin = ico('va', 'va')) => `<button type="button" class="fila" ${at}>${i}<span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${fin}</button>`;

// Dos chats: con el equipo (siempre abierto) y el del sitting, entre la madre y la niñera (abre una hora antes y se cierra cuando ella marca el final).
const sitting = a => ({ titulo: a.id === 'nin' ? 'Lucía' : 'Ana', cierra: hoy.paso === 3 ? 'Se cerró a las 22:05, queda para leer' : a.id === 'nin' ? 'Se cierra cuando marcas el final' : 'Se cierra cuando termina el sitting' });
const globos = (l, yo) => l.map(m => { const n = m.n; delete m.n; return `<div class="m ${yo(m) ? 'yo' : ''} ${n ? 'nuevo' : ''}">${esc(m.t)}<small>${m.h}</small></div>`; }).join('');
const pantChat = (cual, rapidas) => ({ sola: 1, clase: 'chat', html: a => { const s = cual === 'sitting', x = sitting(a);
    return `${arriba(s ? x.titulo : a.id === 'mad' ? 'Paulina, Delfina y Fede' : "Equipo de Parents' Break")}${s ? `<p class="col sub dato">${x.cierra}. El equipo también lo puede leer.</p>` : ''}
    <div class="col msjs" aria-live="polite">${s ? globos(hoy.chat, m => m.de === a.id) : (a.s.enviado ? `<button type="button" class="nota toca" data-ir="estado">${ico('cal')}<span><b>Tu pedido: ${a.s.enviado.txt}</b>Te contestamos antes de las 18:00</span>${ico('va', 'va')}</button>` : '') + globos(a.s.msjs, m => m.yo)}</div>
    ${s && hoy.paso === 3 ? `<div class="escribir"><div class="col"><button type="button" class="b" data-ir="cEq">Escribirle al equipo</button></div></div>` : `<div class="escribir"><div class="col"><div class="rap">${rapidas.map(r => `<button type="button" class="toca" data-h="rapida" data-v="${r}">${r}</button>`).join('')}</div>
    <form data-envia="mandar"><input id="msj-${a.id}-${cual}" name="t" autocomplete="off" aria-label="Mensaje" placeholder="Mensaje"><button class="env toca" aria-label="Enviar">${ico('enviar')}</button></form></div></div>`}`; },
  lista: (a, el) => { a.s.nuevos[cual] = 0; el.scrollTop = el.scrollHeight; } });
const listaChats = () => ({ html: a => { const x = sitting(a), u = l => esc(l.at(-1).t), n = k => a.s.nuevos[k] ? `<i class="punto">${a.s.nuevos[k]}</i>` : ico('va', 'va');
  return `<div class="col titulo"><h1>Mensajes</h1></div><div class="col">${fila(a.id === 'nin' ? '<span class="logo" style="background:#FCEBEA;color:#8E363C">L</span>' : cara('Ana', 60), x.titulo + ', por el sitting de hoy', u(hoy.chat), 'data-ir="cSit"', n('sitting'))}
  ${fila('<span class="logo"><img src="logo-simbolo.png" alt="" height="38"></span>', a.id === 'mad' ? 'Paulina, Delfina y Fede' : "Equipo de Parents' Break", u(a.s.msjs), 'data-ir="cEq"', n('equipo'))}</div>`; } });
const sinLeer = s => s.nuevos.sitting + s.nuevos.equipo;
function decir(a, t){
  if(a.tope.n === 'cSit'){ hoy.chat.push({ de: a.id, t, h: ahora(), n: 1 }); const o = apps[a.id === 'nin' ? 'mad' : 'nin'];
    if(o){ hoy.chat.at(-1).n = 0; if(o.tope.n !== 'cSit') o.s.nuevos.sitting++; o.pintar(); hoy.chat.at(-1).n = 1; } }
  else a.s.msjs.push({ t, yo: 1, h: ahora(), n: 1 });
  a.pintar();
}
const accChat = { rapida: decir, mandar: (a, f) => { const t = f.t.value.trim(); if(!t) return; f.t.value = ''; decir(a, t); a.el.querySelector('.escribir input').focus({ preventScroll: true }); } };
document.querySelector('.cambio').addEventListener('click', e => {
  const v = e.target.closest('button')?.dataset.ver; if(!v) return;
  document.querySelector('.mesa').dataset.ver = v;
  document.querySelectorAll('.cambio button').forEach(b => b.setAttribute('aria-pressed', b.dataset.ver === v));
});
