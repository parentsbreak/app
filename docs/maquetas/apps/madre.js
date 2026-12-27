// App de madres: de vos, blanca, letra grande y una pregunta por pantalla.
{
const NOM = { Ana: 'Ana', Sofia: 'Sofía', Martina: 'Martina' };
// Las niñeras que puede preferir: primero las que ya fueron a su casa. cv: lo que ve al tocarla.
const PERF = {
  Ana: { e: '24 años', v: 'Fue 6 veces a tu casa', cv: [['Estudia', 'Magisterio, tercer año'], ['Experiencia', 'Chicos de 1 a 9 años'], ['Primeros auxilios', 'Curso de RCP hecho'], ['Le gusta', 'Cocinar con ellos y los juegos de mesa']] },
  Martina: { e: '26 años', v: 'Fue 2 veces a tu casa', cv: [['Trabaja', 'Maestra de inicial'], ['Experiencia', 'Bebés y preescolares'], ['Primeros auxilios', 'Curso de RCP hecho'], ['Idiomas', 'Inglés']] },
  Sofia: { e: '22 años', v: 'Todavía no fue a tu casa', cv: [['Estudia', 'Psicomotricidad'], ['Experiencia', 'Cuidó a dos hermanos de 3 y 6 durante un año'], ['Primeros auxilios', 'Curso de RCP hecho'], ['Le gusta', 'Leer cuentos y jugar al aire libre']] },
};
const DS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], MS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const dia = n => new Date(2026, 11, 21 + n, 12); // n = 0 es el lunes 21/12
const dTxt = n => { const d = dia(n); return `${DS[d.getDay()]} ${d.getDate()} de ${MS[d.getMonth()]}`; };
const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const dur = m => `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`;
const nuevo = () => ({ p: 0, tipo: '', n: null, dias: [], ini: 20 * 60, fin: 24 * 60, desde: '', hasta: '', recibe: '', chicos: ['Juana', 'Tomas'], con: [], nota: '' });
const may = t => t[0].toUpperCase() + t.slice(1);

const inicio = { html: a => { const p = hoy.paso;
  return `<section class="casa">${abrazo()}<div class="col"><h1>Hola, Lucía</h1><p class="sub">${p < 3 ? 'Hoy a las 18:00 va Ana.' : 'Hoy fue Ana.'}</p><button type="button" class="b" data-h="pedir">Pedir una niñera</button>
    <button type="button" class="rep toca" data-h="repetir">Repetir el último pedido<small>Sábado, 20:00 a 00:30, con Ana</small></button></div></section>
  <div class="col"><h2>Hoy</h2><div class="hoy">${cara('Ana', 58)}<div><h3>${p === 3 ? 'Fue Ana' : 'Va Ana'}</h3><p class="sub">18:00 a ${p === 3 ? '22:05' : hoy.fin}</p></div></div>
    ${hoy.ayuda && p < 3 ? `<p class="nota nuevo" style="margin-top:16px">${ico('ayuda')}<span><b>Ana avisó: ${hoy.ayuda[0].toLowerCase() + hoy.ayuda.slice(1)}</b>El equipo ya lo sabe y se está ocupando.</span></p>` : ''}
    ${p < 3 ? `<div class="dos" style="margin-top:18px"><button type="button" class="b cla" data-ir="cSit">Escribirle</button><button type="button" class="b cla" data-h="tarde">Llego más tarde</button></div>` : ''}
    ${p === 3 && !a.s.nota ? '<button type="button" class="b cla" style="margin-top:18px" data-h="calificar">Contar cómo les fue</button>' : ''}
    <h2>El traslado</h2><div class="hoy">${cara('Martina', 58)}<div><h3>Ya llegaron a casa</h3><p class="sub">A las 12:52, con Martina</p></div><div class="paso dosp">${['Los buscó, 12:31', 'Llegaron, 12:52'].map(t => `<span class="l">${t}</span>`).join('')}</div></div>
    <h2>Lo que viene</h2>${a.s.enviado ? fila(ico('cal'), cuando(a.s.enviado), 'Te contestamos antes de las 18:00', 'data-ir="estado"') : ''}
    ${a.s.elegida ? fila(cara(a.s.elegida, 56), 'Sábado 9 de enero', `Elegiste a ${NOM[a.s.elegida]}. Falta que el equipo confirme.`, 'data-ir="elegir"') : `<button type="button" class="nota toca" data-ir="elegir">${ico('cal')}<span><b>Sábado 9 de enero</b>Ya sabemos quiénes pueden ir. Elegí una.</span>${ico('va', 'va')}</button>`}
    ${fila(ico('papel'), 'Resumen de diciembre', 'Ya lo podés ver', 'data-ir="cuenta"')}</div>`; } };

const CORTO = { Lu: 'lunes', Ma: 'martes', Mi: 'miércoles', Ju: 'jueves', Vi: 'viernes', 'Sá': 'sábado', Do: 'domingo' };
const PASOS = { '': ['tipo'], puntual: ['tipo', 'dia', 'hora', 'chicos', 'quien', 'revisar'], fijo: ['tipo', 'dias', 'hora', 'chicos', 'quien', 'revisar'], traslado: ['tipo', 'dia', 'viaje', 'chicos', 'quien', 'revisar'] };
const lista = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0] || '';
const cuando = f => f.tipo === 'fijo' ? `Todos los ${lista(f.dias.map(d => CORTO[d]))}` : may(dTxt(f.n));
const chico = n => n === 'Tomas' ? 'Tomás' : n;
const op = (h, v, on, i, t, s, tilde) => `<button type="button" class="gran toca" data-h="${h}" data-v="${v}" aria-pressed="${on}">${i}<span>${t}${s ? `<small>${s}</small>` : ''}</span>${tilde ? '<span class="tilde" style="flex:none">✓</span>' : ''}</button>`;
const hora = (t, id, m) => `<div class="hora"><b>${t}</b><button type="button" class="mm toca" data-h="${id}" data-v="-30" aria-label="${t}, media hora antes">−</button><span class="num">${hhmm(m)}</span><button type="button" class="mm toca" data-h="${id}" data-v="30" aria-label="${t}, media hora después">+</button></div>`;
const lugar = (id, t, ej, v) => `<label for="p-${id}" style="display:block;font-weight:600;margin:18px 0 8px">${t}</label><input id="p-${id}" data-campo="${id}" class="campo" style="border-radius:18px" autocomplete="off" placeholder="${ej}" value="${esc(v)}">`;
const CAL = f => `<div class="cal">${Object.keys(CORTO).map(d => `<em>${d}</em>`).join('')}${Array.from({ length: 28 }, (_, n) => `<button type="button" class="toca" data-h="dia" data-v="${n}" ${n < 6 ? 'disabled' : ''} aria-label="${dTxt(n)}" aria-pressed="${f.n === n}">${dia(n).getDate()}</button>`).join('')}</div>`;
const PREG = {
  tipo: f => ['¿Qué necesitás?', op('tipo', 'puntual', f.tipo === 'puntual', ico('cal'), 'Una vez', 'Una salida, una reunión, un cumpleaños') + op('tipo', 'fijo', f.tipo === 'fijo', ico('repetir'), 'Todas las semanas', 'Los mismos días y horarios') + op('tipo', 'traslado', f.tipo === 'traslado', ico('auto'), 'Un traslado', 'Llevarlos o ir a buscarlos'), null],
  dia: f => ['¿Qué día?', CAL(f) + `<p style="margin-top:18px;min-height:27px;font-weight:600">${f.n != null ? may(dTxt(f.n)) : '<span class="sub" style="font-weight:400">Diciembre y enero</span>'}</p>`, f.n != null],
  dias: f => ['¿Qué días?', `<div class="chips sem7">${Object.keys(CORTO).map(d => `<button type="button" class="chip" data-h="diaF" data-v="${d}" aria-label="${CORTO[d]}" aria-pressed="${f.dias.includes(d)}">${d}</button>`).join('')}</div><h2>¿Desde cuándo?</h2>${CAL(f)}`, f.dias.length && f.n != null],
  hora: f => ['¿De qué hora a qué hora?', hora('Desde', 'ini', f.ini) + hora('Hasta', 'fin', f.fin) + `<p style="margin-top:18px" aria-live="polite"><b>Son ${dur(f.fin - f.ini)}.</b> ${f.fin >= 1440 ? 'Termina al día siguiente. ' : ''}Es aproximado: si se alarga, avisás ese día.</p>`, true],
  viaje: f => ['¿De dónde a dónde?', hora('Sale', 'ini', f.ini) + lugar('desde', 'Desde', 'Por ejemplo: el colegio', f.desde) + lugar('hasta', 'Hasta', 'Por ejemplo: casa', f.hasta) + lugar('recibe', '¿Quién los recibe?', 'Por ejemplo: la abuela', f.recibe), !!(f.desde.trim() && f.hasta.trim())],
  chicos: f => [f.tipo === 'traslado' ? '¿Quiénes viajan?' : '¿Con quién se queda?', ['Juana', 'Tomas'].map(n => op('chico', n, f.chicos.includes(n), cara(n, 58), chico(n), n === 'Juana' ? '3 años' : '6 años', 1)).join(''), f.chicos.length > 0],
  quien: f => ['¿Quién te gustaría?', `<p style="margin:-8px 0 18px">Las que ya fueron a tu casa. Marcalas en orden: si no pueden, te mostramos quiénes sí.</p>${Object.entries(PERF).filter(([n]) => n !== 'Sofia').map(([n, p]) => { const i = f.con.indexOf(n); return `<div class="quien ${i >= 0 ? 'on' : ''}"><button type="button" class="toca" data-h="cv" data-v="${n}">${cara(n, 54)}<span><b>${NOM[n]}</b><small>${p.v}</small><u>Ver su CV</u></span></button><button type="button" class="tilde toca" data-h="con" data-v="${n}" aria-pressed="${i >= 0}" aria-label="Me gustaría ${NOM[n]}">${i >= 0 ? i + 1 : '+'}</button></div>`; }).join('')}`, true],
  revisar: f => { const r = (i, t, s, p) => fila(ico(i), t, s, `data-h="paso" data-v="${p}"`, '<span class="link" style="flex:none">Cambiar</span>'), k = PASOS[f.tipo], P = x => k.indexOf(x);
    return ['¿Está bien así?', r('cal', cuando(f), f.tipo === 'fijo' ? `Desde el ${dTxt(f.n)}` : '', 1) + (f.tipo === 'traslado' ? r('auto', `De ${esc(f.desde)} a ${esc(f.hasta)}`, `Sale a las ${hhmm(f.ini)}${f.recibe ? `. Recibe: ${esc(f.recibe)}` : ''}`, 2) : r('reloj', `${hhmm(f.ini)} a ${hhmm(f.fin)}`, dur(f.fin - f.ini), 2))
      + r('familia', lista(f.chicos.map(chico)), '', P('chicos')) + r('corazon', f.con.length ? lista(f.con.map(n => NOM[n])) : 'Cualquier niñera', f.con.length > 1 ? 'En ese orden, en lo posible' : f.con.length ? 'En lo posible' : '', P('quien'))
      + `<h2>¿Algo más?</h2><textarea id="pedir-nota" data-campo="nota" class="campo" rows="2" style="display:block;border-radius:18px;padding:14px 18px" aria-label="Comentario" placeholder="Por ejemplo: cenan antes">${esc(f.nota)}</textarea>`, true]; },
};
const pedir = { sola: 1, html: a => { const f = a.s.f, ks = PASOS[f.tipo], k = ks[f.p], [q, c, ok] = PREG[k](f), t = Math.max(ks.length, 6);
  return `<div class="arriba"><button type="button" class="red toca" data-h="atras" aria-label="Volver">${ico('atras')}</button><div class="avz" style="flex:1" role="img" aria-label="Paso ${f.p + 1} de ${t}"><i style="transform:scaleX(${(f.p + 1) / t})"></i></div><button type="button" class="red toca" data-volver aria-label="Cerrar" style="font-size:24px;text-align:center">✕</button></div>
    <div class="col"><h1 class="preg">${q}</h1>${c}${ok === null ? '' : `<div class="sig"><button type="button" class="b" data-h="${k === 'revisar' ? 'enviar' : 'seguir'}" ${ok ? '' : 'disabled'}>${k === 'revisar' ? 'Enviar pedido' : 'Seguir'}</button></div>`}</div>`; },
  lista: (a, el) => el.querySelectorAll('[data-campo]').forEach(i => i.addEventListener('input', () => { const f = a.s.f; f[i.dataset.campo] = i.value; if(PASOS[f.tipo][f.p] === 'viaje') el.querySelector('.sig .b').disabled = !PREG.viaje(f)[2]; })) };

const listo = { sola: 1, html: a => `<div class="col fin">${abrazo('')}<h1>Le decimos a ${NOM[a.s.elegida]}</h1><p>Cuando el equipo lo confirme te llega un aviso.</p><button type="button" class="b" data-tab="inicio">Volver al inicio</button></div>` };
const estado = { sola: 1, html: a => { const f = a.s.enviado; return `${arriba('Tu pedido')}<div class="col"><p class="preg" style="font-family:'Baloo 2';line-height:1.1;margin-top:10px">${cuando(f)}</p><p>${f.tipo === 'traslado' ? `De ${esc(f.desde)} a ${esc(f.hasta)}, a las ${hhmm(f.ini)}` : `${hhmm(f.ini)} a ${hhmm(f.fin)}`}</p><div class="hoy"><div class="paso tres">${['Recibido', 'Buscando', 'Confirmado'].map((t, i) => `<span class="${i < 1 ? 'l' : ''}">${t}</span>`).join('')}</div></div>
  <p style="margin:24px 0">Te contestamos antes de las 18:00. Hasta entonces no está confirmado.</p><button type="button" class="b" style="margin-bottom:12px" data-ir="cEq">Escribirle al equipo</button><button type="button" class="b bor" data-h="cancelar">Cancelar el pedido</button></div>`; } };
const cv = n => `<dl class="cv">${PERF[n].cv.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>`;
const elegir = { sola: 1, html: a => `${arriba('Sábado 9 de enero')}<div class="col"><p style="margin-bottom:18px">De 20:00 a 01:00. ${a.s.elegida ? `Elegiste a ${NOM[a.s.elegida]}. Falta que el equipo confirme.` : 'Estas dos pueden ir. ¿Quién te gusta?'}</p>
  ${[['Martina', 'La habías pedido. Fue 2 veces'], ['Sofia', PERF.Sofia.v]].map(([n, v]) => `<div class="quien ${a.s.elegida === n ? 'on' : ''}"><button type="button" class="toca" data-h="ver" data-v="${n}">${cara(n, 60)}<span><b>${NOM[n]}</b><small>${v}</small><u>Ver su CV${a.s.elegida ? '' : ' y elegirla'}</u></span></button>${a.s.elegida === n ? '<span class="tilde" style="flex:none;background:var(--main);color:#fff;display:grid;place-items:center">✓</span>' : ''}</div>`).join('')}
  <button type="button" class="b bor" style="margin-top:8px" data-ir="cEq">Hablarlo con el equipo</button></div>` };
const proximos = { html: a => `<div class="col titulo"><h1>Próximos</h1></div><div class="col">${fila(cara('Ana', 60), 'Hoy, 18:00 a ' + hoy.fin, 'Va Ana', 'data-tab="inicio"')}${fila(cara('Martina', 60), 'Martes 29, 16:00 a 19:00', 'Va Martina, todos los martes', 'data-h="nada"')}${fila(cara('Martina', 60), 'Martes 5, 16:00 a 19:00', 'Va Martina, todos los martes', 'data-h="nada"')}${fila(ico('cal'), 'Sábado 9, 20:00 a 01:00', a.s.elegida ? `Falta confirmar a ${NOM[a.s.elegida]}` : 'Elegí quién va', 'data-ir="elegir"')}${a.s.enviado ? fila(ico('cal'), cuando(a.s.enviado), 'Recibimos tu pedido', 'data-ir="estado"') : ''}
  <button type="button" class="b" style="margin-top:24px" data-h="pedir">Pedir niñera</button></div>` };
const familia = { html: a => `<div class="col titulo"><h1>Mi familia</h1></div><div class="col">${fila(cara('Juana', 64), 'Juana, 3 años', esc(a.s.juana), 'data-h="juana"')}${fila(cara('Tomas', 64), 'Tomás, 6 años', 'Sin alergias', 'data-h="nada"')}
  <h2>La casa</h2>${fila(ico('mapa'), 'Avenida Inventada 1234', 'Apartamento 5, timbre dos veces', 'data-h="nada"')}${fila(ico('hoja'), 'Lo que tiene que saber la niñera', 'Comidas, sueño, rutinas', 'data-h="nada"')}${fila(ico('tel'), 'En una emergencia', 'Llamar a vos, después a Martín', 'data-h="nada"')}
  <h2>Tu cuenta</h2>${fila(ico('papel'), 'Resúmenes', 'Diciembre ya está', 'data-ir="cuenta"')}${fila(ico('yo'), 'Quién puede entrar', 'Vos y Martín', 'data-h="nada"')}</div>` };
const cuenta = { sola: 1, html: a => `${arriba('Diciembre')}<div class="col"><p class="num total">$5.400</p><p class="sub">3 sittings, 13 h 30</p><div style="margin:14px 0 22px">${[['Viernes 4', '4 h con Ana', '1.600'], ['Sábado 12', '5 h con Martina', '2.000'], ['Sábado 19', '4 h 30 con Ana', '1.800']].map(([d, s, m]) => `<div class="fila"><span><b>${d}</b><small>${s}</small></span><b>$${m}</b></div>`).join('')}</div>
  <div class="nota" style="margin-bottom:14px"><span><b>Para transferir</b>Banco Ficticio, 0001234567</span></div><button type="button" class="b" data-h="copiar">Copiar número de cuenta</button><button type="button" class="b bor" style="margin-top:12px" data-h="nada">Ver el detalle en PDF</button></div>` };

const manda = d => a => { a.s.f.p += d; a.pintar(); a.actual.scrollTop = 0; a.foco(); };
const estrellas = n => `<h2>¿Cómo les fue con Ana?</h2><p class="sub">Lo lee el equipo de Parents' Break.</p><div class="estr">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= n ? 'l' : ''}" data-h="est" data-v="${i}" aria-label="${i} de 5">★</button>`).join('')}</div><button type="button" class="b" data-h="estOk" ${n ? '' : 'disabled'}>Enviar</button>`;

new App('mad', {
  tabs: [{ id: 'inicio', nom: 'Inicio', ico: 'casa' }, { id: 'proximos', nom: 'Próximos', ico: 'cal' }, { id: 'msjs', nom: 'Mensajes', ico: 'msj', num: sinLeer }, { id: 'familia', nom: 'Mi familia', ico: 'familia' }],
  pantallas: { inicio, pedir, listo, estado, elegir, proximos, familia, cuenta, msjs: listaChats(), cSit: pantChat('sitting', ['¿Cómo va todo?', '¿Ya cenaron?', '¡Gracias!']), cEq: pantChat('equipo', ['Cambió el horario', 'Quiero cancelar', '¡Gracias!']) },
  estado: { f: nuevo(), nuevos: { sitting: 1, equipo: 0 }, juana: 'Alérgica al maní', msjs: [{ t: 'Hola, ¿Ana puede quedarse media hora más hoy?', yo: 1, h: '12:40' }, { t: 'Hola Lucía. Sí, ya lo hablamos con ella.', h: '12:46' }] },
  acciones: { ...accChat, nada: a => a.aviso('Esta parte no está en la maqueta.'),
    pedir: a => { a.s.f = nuevo(); a.ir('pedir'); }, repetir: a => { a.s.f = { ...nuevo(), p: 1, tipo: 'puntual', fin: 24 * 60 + 30, con: ['Ana'], rep: 1 }; a.ir('pedir'); },
    tipo: (a, v) => { a.s.f.tipo = v; if(v === 'traslado') a.s.f.ini = 17 * 60; if(v === 'fijo'){ a.s.f.ini = 16 * 60; a.s.f.fin = 19 * 60; } a.pintar(); setTimeout(() => { if(a.tope.n === 'pedir' && a.s.f.p === 0) manda(1)(a); }, 180); },
    seguir: a => { if(a.tope.n !== 'pedir' || a.s.f.p >= PASOS[a.s.f.tipo].length - 1) return; if(a.s.f.rep && a.s.f.p === 1) a.s.f.p = 4; manda(1)(a); }, atras: a => a.s.f.p === 0 || (a.s.f.rep && a.s.f.p === 1) ? a.volver() : manda(-1)(a),
    paso: (a, v) => { a.s.f.rep = 0; a.s.f.p = +v; a.pintar(); a.actual.scrollTop = 0; }, dia: (a, v) => { a.s.f.n = +v; a.pintar(); },
    ini: (a, v) => { const f = a.s.f, d = f.fin - f.ini, i = f.ini + +v; if(i < 6 * 60 || i > 23 * 60) return; f.ini = i; f.fin = Math.max(f.fin, i + 60); if(d === 60) f.fin = i + 60; a.pintar(); },
    fin: (a, v) => { const f = a.s.f, x = f.fin + +v; if(x - f.ini < 60 || x > 32 * 60) return; f.fin = x; a.pintar(); },
    chico: (a, v) => { const c = a.s.f.chicos, i = c.indexOf(v); if(i < 0) c.push(v); else c.splice(i, 1); a.pintar(); }, con: (a, v) => { const c = a.s.f.con, i = c.indexOf(v); if(i < 0) c.push(v); else c.splice(i, 1); a.cerrar(); a.pintar(); },
    diaF: (a, v) => { const o = Object.keys(CORTO), d = a.s.f.dias, i = d.indexOf(v); if(i < 0) d.push(v); else d.splice(i, 1); d.sort((x, y) => o.indexOf(x) - o.indexOf(y)); a.pintar(); },
    cv: (a, v) => a.abrir(`<div class="hoy" style="margin-bottom:8px">${cara(v, 64)}<div><h2>${NOM[v]}</h2><p class="sub">${PERF[v].e}. ${PERF[v].v}.</p></div></div>${cv(v)}<button type="button" class="b" data-h="con" data-v="${v}">${a.s.f.con.includes(v) ? 'Quitar de mis preferidas' : 'Me gustaría que vaya'}</button>`),
    ver: (a, v) => a.abrir(`<div class="hoy" style="margin-bottom:8px">${cara(v, 64)}<div><h2>${NOM[v]}</h2><p class="sub">${PERF[v].e}. ${PERF[v].v}.</p></div></div>${cv(v)}${a.s.elegida ? '' : `<button type="button" class="b" data-h="elijoSi" data-v="${v}">Elegir a ${NOM[v]}</button>`}`),
    tarde: a => a.abrir(`<h2>¿A qué hora llegás?</h2><p class="sub">Le avisamos a Ana y al equipo.</p><div class="lista">${['22:15', '22:30', '23:00', '23:30'].map(h => `<button type="button" class="b cla" data-h="tardeOk" data-v="${h}">${h}</button>`).join('')}</div>`),
    tardeOk: (a, v) => { hoy.fin = v; a.cerrar(); a.pintar(); a.aviso('Listo, Ana ya lo sabe.'); alOtro(a, `Lucía llega a las ${v}.`); },
    enviar: a => { const f = a.s.f; f.txt = cuando(f); a.s.enviado = f; a.s.msjs.push({ t: '¡Hola Lucía! Ya vimos tu pedido. Le preguntamos a quienes pueden y te escribimos por acá.', h: ahora(), n: 1 }); a.pila = [{ n: 'inicio' }, { n: 'cEq' }]; a.mostrar('entra'); a.foco(); },
    elijoSi: (a, v) => { a.cerrar(); a.s.elegida = v; a.pila = [{ n: 'inicio' }, { n: 'listo' }]; a.mostrar('entra'); a.foco(); },
    cancelar: a => a.abrir('<h2>¿Cancelar el pedido?</h2><p>Todavía no hay nadie confirmado, así que no molesta a nadie.</p><div class="lista"><button type="button" class="b" data-h="cancelarSi">Cancelar el pedido</button><button type="button" class="b bor" data-cerrar>Dejarlo como está</button></div>'),
    cancelarSi: a => { a.cerrar(); a.s.enviado = null; a.pila = [{ n: 'inicio' }]; a.mostrar('vuelve'); a.aviso('Pedido cancelado.'); },
    juana: a => a.abrir(`<h2>Juana, 3 años</h2><form data-envia="juanaOk"><label for="j-alergia" style="display:block;font-weight:600;margin:14px 0 8px">Alergias</label><input id="j-alergia" name="t" class="campo" style="border-radius:18px" value="${esc(a.s.juana)}"><button class="b" style="margin-top:16px">Guardar</button></form>`),
    juanaOk: (a, f) => { a.s.juana = f.t.value.trim() || 'Sin alergias'; a.cerrar(); a.pintar(); a.aviso('Guardado. La niñera lo va a ver.'); },
    calificar: a => a.abrir(estrellas(0)), est: (a, v) => { a.s.est = +v; a.hoja.innerHTML = '<div class="agarre"></div>' + estrellas(+v); a.hoja.querySelector(`[data-v="${v}"]`).focus(); },
    estOk: a => { a.s.nota = a.s.est; a.cerrar(); a.pintar(); a.aviso('Gracias por contarnos.'); },
    copiar: async a => { try { await navigator.clipboard.writeText('0001234567'); a.aviso('Copiado.'); } catch(e){ a.aviso('No se pudo copiar. El número es 0001234567.'); } } },
});
}
