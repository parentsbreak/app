// App de niñeras: de tú, con color y una sola cosa para hacer por vez.
{
const TXT = [
  ['Hoy a las 18:00', 'Pocitos, hasta las 22:00. Vas a cuidar a Juana (3) y Tomás (6).', 'Desliza al salir'],
  ['Vas en camino', 'Te esperan a las 18:00 en Avenida Inventada 1234, apartamento 5.', 'Desliza al entrar'],
  ['Ya estás adentro', 'Juana y Tomás están contigo. Los padres vuelven a las 22:00.', 'Desliza al terminar'],
  ['¡Terminaste!', 'Cuéntanos cómo te fue. Son tres preguntas.', ''],
];
const DIAS = [['Dom', 27], ['Lun', 28], ['Mar', 29], ['Mié', 30], ['Jue', 31], ['Vie', 1], ['Sáb', 2]];
const SIT = { 27: ['18:00 a 22:00', 'Pocitos, familia de Lucía P.'], 29: ['16:00 a 19:00', 'Carrasco, familia de Inés M.'], 2: ['20:00 a 01:00', 'Punta Carretas, familia de Clara R.'] };
const LEC = [
  ['Quién puede retirar al chico', 'El chico se entrega solo a sus padres o a quien ellos te hayan avisado antes, con nombre.'],
  ['Si viene otra persona', 'Si no estaba avisada, aunque diga que es familiar, no lo entregues.'],
  ['Llamá a los padres', 'Esperá a que te lo confirmen ellos.'],
];
const OPS = ['Se lo entregás, es familia', 'Llamás a los padres y esperás que te confirmen', 'Le pedís el documento y se lo das'];
const ZONAS = ['Pocitos', 'Punta Carretas', 'Carrasco', 'Malvín', 'Cordón', 'Parque Batlle', 'Punta del Este'];

const pedido = (p, i) => `<article class="ped"><div class="dia">${p.d}<span class="num">${p.n}</span>${p.m}</div>
  <div><h3>${p.h}</h3><p>${p.z}, ${p.c}</p><p class="plata">$${p.p} por hora</p></div>
  ${p.r ? `<p class="dijo nuevo">${p.r === 'si' ? 'Dijiste que puedes. Te avisamos si te eligen.' : 'Dijiste que no puedes. Gracias por avisar.'}</p>`
    : `<div class="dos"><button type="button" class="b bor" data-h="no" data-v="${i}">No puedo</button><button type="button" class="b" data-h="si" data-v="${i}">Puedo</button></div>`}</article>`;

const inicio = { html: a => {
  const p = hoy.paso, fin = a.s.contado, t = fin ? ['Hasta el martes', 'Tu próximo sitting es a las 16:00 en Carrasco.'] : [TXT[p][0], TXT[p][1].replace('22:00', hoy.fin), TXT[p][2]];
  return `<section class="ahora"><div class="col"><div class="saludo"><span>Hola, Ana</span><button type="button" class="red toca" data-h="avisos" aria-label="Avisos">${ico('campana')}</button></div>
    <h1>${t[0]}</h1><p>${t[1]}</p></div>${escena()}
    ${fin ? '' : `<div class="pie"><div class="col">${p === 3 ? '<button type="button" class="b inv" data-ir="cierre">Contar cómo fue</button>'
      : `<button type="button" class="desl" aria-label="${['Estoy saliendo', 'Ya entré', 'Llegaron los padres'][p]}"><b>${ico('va')}</b><span style="line-height:56px">${t[2]}</span></button>
      <div class="accs">${p === 2 ? `<button type="button" class="toca" data-ir="cSit">${ico('msj')}Lucía</button>` : `<button type="button" class="toca" data-h="llegar">${ico('mapa')}Cómo llegar</button>`}<button type="button" class="toca" data-ir="casa">${ico('hoja')}La casa</button><button type="button" class="toca" data-h="paso">${ico('ayuda')}${p === 2 ? 'Necesito ayuda' : 'Algo pasó'}</button></div>`}</div></div>`}</section>
  <div class="col"><h2>${a.s.peds.some(x => !x.r) ? '¿Puedes estos días?' : 'Tus respuestas'}</h2>${a.s.peds.map(pedido).join('')}
    <h2>Tu semana</h2><div class="sem">${DIAS.map(([d, n]) => `<button type="button" class="toca ${SIT[n] ? 'hay' : ''}" data-h="dia" data-v="${n}" aria-pressed="${a.s.dia === n}">${d}<span class="num">${n}</span><u></u></button>`).join('')}</div>
    ${SIT[a.s.dia] ? `<button type="button" class="fila" data-ir="casa"><span><b>${SIT[a.s.dia][0]}</b><small>${SIT[a.s.dia][1]}</small></span>${ico('va', 'va')}</button>` : '<p class="sub" style="padding:14px 0">Ese día lo tienes libre.</p>'}</div>`; },
  lista: (a, el) => { const b = el.querySelector('.desl'); if(b) deslizador(b, () => avanzar(a)); } };

function avanzar(a){
  if(hoy.paso > 2) return;
  hoy.paso++;
  // La escena se mueve desde donde estaba: primero se pinta en el lugar de antes.
  const antes = hoy.paso - 1; a.pintar(); a.actual.scrollTop = 0;
  const va = a.actual.querySelector('.escena .va'), x = [52, 190, 254, 254];
  if(va && !quieto()) va.animate([{ transform: `translateX(${x[antes]}px)` }, { transform: `translateX(${x[hoy.paso]}px)` }], { duration: 900, easing: 'cubic-bezier(.45,0,.2,1)' });
  a.aviso(['El equipo ya sabe que saliste.', 'Anotamos que entraste a las 17:52.', 'Anotamos la hora: 22:05.'][antes]);
  hoy.ayuda = '';
  alOtro(a);
}

const casa = { sola: 1, html: () => `${arriba('La casa de Lucía')}<div class="col det"><div class="alerta"><h2>Alergias</h2><p>Juana es alérgica al maní. El antialérgico está arriba de la heladera.</p></div>
  <div><h2>Los chicos</h2><div class="fila">${cara('Juana', 56)}<span><b>Juana, 3 años</b><small>Duerme a las 20:30, con su conejo.</small></span></div><div class="fila">${cara('Tomas', 56)}<span><b>Tomás, 6 años</b><small>Duerme a las 21:15. Puede leer un rato.</small></span></div></div>
  <div><h2>Comida</h2><p>Hay pasta lista en la heladera. Nada con frutos secos.</p></div><div><h2>Para entrar</h2><p>Avenida Inventada 1234, apartamento 5. Toca el timbre dos veces.</p></div>
  <button type="button" class="b cla" data-ir="hist">Repasar la guía de esta edad</button></div>` };

const guia = { html: a => `<div class="col titulo"><h1>Guía</h1></div><div class="col">
  <button type="button" class="urg toca" data-h="urgencia">${ico('tel')}<span><span class="num">Es una emergencia</span>A quién llamar y en qué orden</span></button>
  <h2>¿Con quién estás hoy?</h2><div class="edades">${[['Bebés', '3 a 12 meses', '#FBE3E4', 'Martina'], ['1 a 3 años', 'Toddlers', '#E7E8F8', 'Juana'], ['3 a 5 años', 'Preescolares', '#FBEBD3', 'Tomas'], ['6 a 9 años', 'Escolares', '#DFEFE4', 'Sofia']].map(([t, s, c], i) =>
    `<button type="button" class="toca" style="background:${c}" data-ir="hist"><svg viewBox="0 0 80 100" aria-hidden="true">${persona(40, 100, .75 + i * .2, ['#DF8386', '#757CBB', '#D9964A', '#5E9A75'][i])}</svg><span class="num">${t}</span>${s}</button>`).join('')}</div>
  <h2>Para ir tranquila</h2>${fila(ico('hoja'), 'Protocolos', '7 lecciones, 4 minutos', 'data-ir="hist"', a.s.leida ? '<span class="ok" style="flex:none">✓ Leída</span>' : ico('va', 'va'))}${fila(ico('corazon'), 'RCP y primeros auxilios', 'Para repasar lo del curso', 'data-ir="hist"')}</div>` };

const hist = { sola: 1, html: a => { const i = a.s.pag, q = i === LEC.length, r = a.s.resp;
  return `<div class="hist" style="background:${['#565DA6', '#8B4A6E', '#3F6E8C', '#3B4184'][i]}"><div class="col" style="width:100%"><div class="rayas">${[0, 1, 2, 3].map(n => `<i class="${n <= i ? 'l' : ''}"></i>`).join('')}</div>
    <div class="saludo" style="margin-top:8px"><span>Protocolos</span><button type="button" class="red toca" data-h="cerrarHist" aria-label="Cerrar" style="font-size:24px;text-align:center">✕</button></div></div>
    <div class="col texto">${q ? `<h1 style="font-size:28px">Llega el tío a buscarlo y la familia no te avisó.</h1>${OPS.map((o, n) => `<button type="button" class="op toca ${r != null && n === 1 ? 'si' : ''} ${r === n && n !== 1 ? 'no' : ''}" data-h="resp" data-v="${n}">${o}</button>`).join('')}${r != null ? '<p class="nuevo" style="font-size:17px">Solo se entrega a quien la familia avisó antes. Ante la duda, llamás a los padres.</p>' : ''}`
      : `<h1>${LEC[i][0]}</h1><p>${LEC[i][1]}</p>`}</div>
    <div class="col" style="width:100%"><div class="dos" style="grid-template-columns:auto 1fr">${i ? '<button type="button" class="b" style="background:rgba(0,0,0,.2)" data-h="pag" data-v="-1">Atrás</button>' : '<span></span>'}
      <button type="button" class="b inv" data-h="${q ? 'cerrarHist' : 'pag'}" data-v="1" ${q && r == null ? 'disabled' : ''}>${q ? 'Listo' : 'Seguir'}</button></div></div></div>`; } };

const perfil = { html: a => `<div class="col" style="padding-top:20px"><div class="cred">${cara('Ana', 68)}<div><h1>Ana Ficticia</h1><p>Con Parents' Break desde marzo de 2025</p></div></div>
  <h2>Tu trabajo</h2>${fila(ico('corazon'), 'Qué haces', 'Sittings y traslados', 'data-h="nada"')}${fila(ico('mapa'), 'Dónde trabajas', a.s.zonas.join(', ') || 'Elige al menos una zona', 'data-h="zonas"')}${fila(ico('banco'), 'Dónde te pagamos', 'Banco Ficticio, termina en 4567', 'data-h="nada"')}
  <h2>Tus papeles</h2>${fila(ico('guia'), 'Guía', 'Firmada hasta setiembre de 2027', 'data-tab="guia"', '<span class="ok" style="flex:none">✓ Al día</span>')}${fila(ico('auto'), 'Tu auto', 'Aprobado para traslados', 'data-h="nada"', '<span class="ok" style="flex:none">✓ Al día</span>')}
  <h2>Tu cuenta</h2>${fila(ico('campana'), 'Avisos', 'Activados', 'data-h="nada"')}${fila(ico('candado'), 'Cambiar contraseña', '', 'data-h="nada"')}</div>` };

const cierre = { sola: 1, html: a => { const c = a.s.c; return `${arriba('¿Cómo te fue?')}<div class="col"><h2 style="margin-top:8px">¿A qué hora terminaste?</h2><div class="hora" style="border:0;padding:0;grid-template-columns:auto 1fr auto"><button type="button" class="mm toca" data-h="hora" data-v="-5" aria-label="5 minutos menos">−</button><span class="num" style="width:auto;font-size:54px" aria-live="polite">${hhmm(c.h)}</span><button type="button" class="mm toca" data-h="hora" data-v="5" aria-label="5 minutos más">+</button></div>
  <h2>¿Volverías a esta casa?</h2><div class="chips">${['Sí', 'Tal vez', 'No'].map(v => `<button type="button" class="chip" data-h="vol" data-v="${v}" aria-pressed="${c.v === v}">${v}</button>`).join('')}</div>
  <h2>¿Pasó algo que haya que saber?</h2><textarea id="cierre-nota" class="campo" rows="3" style="padding:14px 18px;border-radius:22px;display:block" aria-label="Qué pasó" placeholder="Si no pasó nada, déjalo vacío">${esc(c.n)}</textarea>
  <div class="sig"><button type="button" class="b" data-h="listo" ${c.v ? '' : 'disabled'}>Enviar</button></div></div>`; },
  lista: (a, el) => el.querySelector('textarea').addEventListener('input', e => { a.s.c.n = e.target.value; }) };
const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const resp = r => (a, i) => { a.s.peds[i].r = r; a.pintar(); };

new App('nin', {
  tabs: [{ id: 'inicio', nom: 'Inicio', ico: 'casa' }, { id: 'msjs', nom: 'Mensajes', ico: 'msj', num: sinLeer }, { id: 'guia', nom: 'Guía', ico: 'guia' }, { id: 'perfil', nom: 'Perfil', ico: 'yo' }],
  pantallas: { inicio, casa, guia, hist, perfil, cierre, msjs: listaChats(), cSit: pantChat('sitting', ['Todo bien', 'Ya cenaron', 'Ya se durmieron']), cEq: pantChat('equipo', ['Tengo una duda', '¿Me llaman?', '¡Gracias!']) },
  estado: { dia: 27, pag: 0, resp: null, zonas: ['Pocitos', 'Carrasco'], c: { h: 22 * 60 + 5, v: '', n: '' }, nuevos: { sitting: 0, equipo: 1 },
    peds: [{ d: 'Mié', n: 30, m: 'dic', h: '19:00 a 23:00', z: 'Malvín', c: '1 chico (2 años)', p: 250 }, { d: 'Dom', n: 3, m: 'ene', h: '10:00 a 14:00', z: 'Cordón', c: '2 chicos (4 y 7)', p: 260 }],
    msjs: [{ t: 'Hola Ana, ¿te queda bien el sitting de hoy?', h: '10:00' }, { t: 'Sí, ahí voy a estar.', yo: 1, h: '10:15' }, { t: 'Genial. Lucía dejó pasta lista para la cena.', h: '10:16' }] },
  acciones: { ...accChat, si: resp('si'), no: resp('no'), dia: (a, v) => { a.s.dia = +v; a.pintar(); }, nada: a => a.aviso('Esta parte no está en la maqueta.'),
    avisos: a => a.abrir(`<h2>Avisos</h2>${fila(ico('cal'), 'Tienes dos pedidos nuevos', 'Hace 20 minutos', 'data-cerrar', '')}${fila(ico('campana'), 'Hoy tienes un sitting a las 18:00', 'Ayer, 18:00', 'data-cerrar', '')}`),
    llegar: a => a.abrir('<h2>Cómo llegar</h2><p class="sub">Avenida Inventada 1234, apartamento 5</p><div class="lista"><button type="button" class="b" data-h="nada2">Google Maps</button><button type="button" class="b cla" data-h="nada2">Waze</button><button type="button" class="b cla" data-h="nada2">Mapas</button></div>'),
    nada2: a => { a.cerrar(); a.aviso('Acá se abre el mapa del celular.'); },
    paso: a => { const d = hoy.paso === 2; a.abrir(`<h2>${d ? '¿Qué necesitas?' : '¿Qué pasó?'}</h2><p class="sub">${d ? 'Les avisamos al equipo y a Lucía' : 'Le avisamos al equipo'} al instante.</p><div class="lista">${d ? '<button type="button" class="b" style="background:#A8393F" data-h="urgencia">Es una emergencia</button>' : ''}${(d ? ['Un chico se siente mal', 'Un chico se golpeó', 'Necesito que me llamen'] : ['Voy a llegar tarde', 'Estoy afuera y no me abren', 'No encuentro la casa']).map(t => `<button type="button" class="b cla" data-h="${t.includes('tarde') ? 'tarde' : t.includes('afuera') ? 'puerta' : 'avise'}" data-v="${t}">${t}</button>`).join('')}</div>`); },
    tarde: a => { a.cerrar(); a.abrir(`<h2>¿Cuánto más o menos?</h2><div class="lista">${[10, 20, 30].map(n => `<button type="button" class="b cla" data-h="tardeOk" data-v="${n}">${n} minutos</button>`).join('')}</div>`); },
    tardeOk: a => { a.cerrar(); a.aviso('Listo, el equipo ya lo sabe.'); },
    puerta: a => { a.cerrar(); a.aviso('Listo, el equipo ya lo sabe.'); },
    avise: (a, v) => { a.cerrar(); const d = hoy.paso === 2; a.aviso(`Listo, el equipo ${d ? 'y Lucía ya lo saben' : 'ya lo sabe'}.`); if(d){ hoy.ayuda = v; alOtro(a, `Ana avisó: ${v[0].toLowerCase() + v.slice(1)}.`); } },
    urgencia: a => a.abrir('<h2>Peligro de vida</h2><p>No respira, no responde, convulsiona, sangra mucho o le cuesta respirar.</p><div class="lista"><button type="button" class="b" style="background:#A8393F" data-h="llama" data-v="al 911">Primero, el 911</button><button type="button" class="b cla" data-h="llama" data-v="a la familia">Enseguida, la familia</button><button type="button" class="b cla" data-h="llama" data-v="a Parents\' Break">Después, Parents\' Break</button></div>'),
    llama: (a, v) => { a.cerrar(); a.aviso(`Acá se llama ${v}. En la maqueta no llama.`); },
    pag: (a, v) => { a.s.pag = Math.max(0, a.s.pag + +v); a.pintar(); }, resp: (a, v) => { if(a.s.resp == null){ a.s.resp = +v; a.pintar(); } },
    cerrarHist: a => { if(a.s.resp != null) a.s.leida = 1; a.volver(); a.s.pag = 0; a.s.resp = null; },
    zonas: a => a.abrir(`<h2>¿Dónde trabajas?</h2><p class="sub">Te llegan pedidos de estas zonas.</p><div class="chips" style="margin:18px 0 22px">${ZONAS.map(z => `<button type="button" class="chip" data-h="zona" data-v="${z}" aria-pressed="${a.s.zonas.includes(z)}">${z}</button>`).join('')}</div><button type="button" class="b" data-h="zonasOk">Guardar</button>`),
    zona: (a, v, b) => { const z = a.s.zonas, i = z.indexOf(v); if(i < 0) z.push(v); else z.splice(i, 1); b.setAttribute('aria-pressed', i < 0); a.hoja.querySelector('.b').disabled = !z.length; },
    zonasOk: a => { a.cerrar(); a.pintar(); a.aviso('Zonas guardadas.'); },
    hora: (a, v) => { a.s.c.h += +v; a.pintar(); }, vol: (a, v) => { a.s.c.v = v; a.pintar(); },
    listo: a => { a.s.contado = 1; a.volver(); a.aviso('Gracias. Ya lo recibió el equipo.'); } },
});
}
