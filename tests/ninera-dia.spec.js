// App de niñeras (fase 1, etapa 7, 02/11/2026): el día del sitting y el cierre. La tarjeta del inicio (desde 3 horas
// antes, lo que toca según la hora y lo marcado, fijos con solo "Ya llegué"), "Voy a llegar tarde",
// "Ya me voy" y el cierre (#sitting/<id>/cierre): la hora real con la diferencia, "Se extendió el sitting", el gasto con
// la foto del comprobante, comentarios y calificación, "¡Gracias, Ana!". Fallas, doble toque, base sin migrar,
// escape, sin montos y 390 px. Contra el simulador (tests/support/rpc-dia.js, la misma regla que la base).
// Ana tiene un sitting hoy, domingo 04/10/2026, de 18:00 a 22:00 en lo de Familia Prueba Uno (Pocitos). Datos
// inventados.
const { test, expect } = require('@playwright/test');
const { bajosParaElDedo, deslizar, abrirAppNinera, verificarLimpio } = require('./support/app');
const { errorRpc } = require('./support/rpc-ninera');
const { ID, datosBase } = require('./support/datos');

const RUIDO = { ignorar: [/status of [45]\d\d/, /Failed to load resource|ERR_FAILED|Failed to fetch/, /\[el día\]/] };
const SID = '70000000-0000-4000-8000-000000000005';
const PLATA = /\$\d/;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const FALLA_GUARDAR = 'No pudimos guardarlo. Revisa tu conexión a internet y vuelve a intentar.';

// Ana con el perfil completo y sin PushManager (si no, salen las pantallas de la primera vez y de los avisos).
// hora: la hora de Montevideo del domingo 04/10 (o 'AAAA-MM-DDTHH:MM' para otro día).
async function abrir(page, { hora = '17:00', datos = datosBase(), ...opciones } = {}) {
  Object.assign(datos.ninieras.find(n => n.id === ID.nAna), { zona: 'Pocitos', perfil_app_en: '2026-10-02T15:00:00+00:00' });
  // La familia ya tiene ficha: sin una, "Ya llegué" la abre sola (ninera-ficha.spec.js).
  datos.fichas_familia = datos.fichas_familia || [{ id: '90000000-0000-4000-8000-0000000000f1', familia_id: ID.fUno, sitting_id: null, ninera_id: ID.nCarla,
    datos: { alergias: 'No tiene' }, creada_en: '2026-09-20T22:00:00Z', actualizada_en: '2026-09-20T22:00:00Z' }];
  await page.addInitScript(() => { delete window.PushManager; });
  const ahora = `${hora.includes('T') ? hora : `2026-10-04T${hora}`}:00-03:00`;
  const e = await abrirAppNinera(page, { ...opciones, datos, ahora });
  if (!opciones.ruta) await expect(page.locator('#inicio-dia[data-cargada]')).toBeAttached();
  return e;
}
const tarjeta = page => page.locator(`#inicio-dia .dia-hoy[data-sitting="${SID}"]`);
const botones = page => tarjeta(page).locator('.dia-botones button');
// El botón grande dice "Desliza al..." y se llama, para el lector de pantalla, como la acción.
const verAcciones = (page, nombres) => expect.poll(() => botones(page).evaluateAll(bs => bs.map(b => b.getAttribute('aria-label')))).toEqual(nombres);
const rpcs = (e, nombre) => e.escrituras.filter(w => w.tabla === `rpc/${nombre}`).map(w => w.cuerpo);
const avisosAdmin = e => (e.db.avisos || []).filter(a => a.para_admin && a.clave.startsWith('admin:sitting:')).map(a => a.titulo);
// "Algo pasó" abre la hoja con los problemas y lo que se olvidó de marcar.
const hoja = page => page.locator('#modal-ninera');
// La pausa del doble toque en el mismo punto (base.js): quien mira la pantalla antes de volver a tocar ya la dejó pasar.
const pasoLaPausa = page => page.waitForFunction(() => !cambioBajoElDedo);
async function algoPaso(page, opcion) {
  await pasoLaPausa(page);
  await tarjeta(page).getByRole('button', { name: 'Algo pasó' }).click();
  await expect(hoja(page).locator('h2')).toHaveText('Algo pasó');
  if (opcion) await pasoLaPausa(page);
  if (opcion) await hoja(page).getByRole('button', { name: opcion }).click();
}
const opcionesHoja = page => hoja(page).locator('.hoja-opciones button');
const cerrarHoja = page => hoja(page).getByRole('button', { name: 'Cerrar' }).click();
// El recorrido: "✓ Salí 17:20", "2 Llegar (ahora)".
const recorrido = page => tarjeta(page).locator('.recorrido .paso').evaluateAll(ps => ps.map(p =>
  [...p.children].map(x => x.textContent).join(' ') + (p.getAttribute('aria-current') === 'step' ? ' (ahora)' : '')));
async function abrirCierre(page) {
  await pasoLaPausa(page);
  // Antes de la hora de fin y sin "Ya llegué", está en "Algo pasó".
  if (await tarjeta(page).getByRole('button', { name: 'Ya me voy' }).count()) await deslizar(botones(page));
  else await algoPaso(page, 'Ya me voy');
  await expect(page.locator('h1')).toHaveText('¿Cómo te fue?');
}

test.describe('la tarjeta del día', () => {
  test('antes de las 3 horas previas no hay tarjeta; el sitting sigue en "Próximos sittings"', async ({ page }) => {
    const e = await abrir(page, { hora: '14:59' });
    await expect(page.locator('#inicio-dia .dia-hoy')).toHaveCount(0);
    await expect(page.locator('#proximos-sittings-lista')).toContainText('18:00');
    expect(e.lecturasRpc.map(w => w.tabla)).toContain('rpc/ninera_mi_dia');
    verificarLimpio(e);
  });

  test('desde 3 horas antes: el horario, la zona, la madre y los botones de antes de llegar', async ({ page }) => {
    const e = await abrir(page, { hora: '15:00' });
    await expect(tarjeta(page).locator('h2')).toHaveText('18:00 a 22:00');
    await expect(tarjeta(page).locator('.dia-donde')).toHaveText('Sitting en Pocitos, con 2 chicos (3 y 5 años). Familia U.');
    expect(await recorrido(page)).toEqual(['1 Salir (ahora)', '2 Llegar', '3 Irme']);
    // Un solo botón grande; lo demás, en "Algo pasó" (también "Ya llegué", si se olvidó de "Estoy saliendo").
    await verAcciones(page, ['Estoy saliendo']);
    await expect(botones(page)).toHaveClass(/desliza/);
    await algoPaso(page);
    await expect(opcionesHoja(page)).toHaveText(['Voy a llegar tarde', 'Estoy afuera y no me abren', 'No encuentro la casa', 'Ya llegué']);
    await expect.poll(() => bajosParaElDedo(page, '#modal-ninera button')).toEqual([]); // la hoja entra agrandándose
    await cerrarHoja(page);
    // La tarjeta va arriba de todo, antes de los pedidos y los sittings.
    const orden = await page.evaluate(() => [...document.querySelectorAll('main [id]')].map(x => x.id).filter(Boolean));
    expect(orden.indexOf('inicio-dia')).toBeLessThan(orden.indexOf('proximos-sittings'));
    verificarLimpio(e);
  });

  test('"Estoy saliendo": cuerpo exacto, la hora en la tarjeta y sin aviso al equipo', async ({ page }) => {
    const e = await abrir(page, { hora: '17:20' });
    await deslizar(tarjeta(page).getByRole('button', { name: 'Estoy saliendo' }));
    await verAcciones(page, ['Ya llegué']);
    expect(await recorrido(page)).toEqual(['✓ Salí 17:20', '2 Llegar (ahora)', '3 Irme']);
    expect(rpcs(e, 'ninera_marcar_evento')).toEqual([{ p_sitting_id: SID, p_tipo: 'saliendo' }]);
    expect(avisosAdmin(e)).toEqual([]);
    verificarLimpio(e);
  });

  test('"Voy a llegar tarde": la demora en un toque, el aviso al equipo y se puede cambiar', async ({ page }) => {
    const e = await abrir(page, { hora: '17:50' });
    await algoPaso(page, 'Voy a llegar tarde');
    await expect(page.locator('#modal-ninera h2')).toHaveText('¿Cuánta demora aproximada tienes?');
    await expect(page.locator('#modal-ninera .helper')).toHaveText('Le avisamos al equipo.');
    await expect(page.locator('#modal-ninera button.btn')).toHaveText(['10 min', '20 min', '30 min o más']);
    await page.locator('#modal-ninera').getByRole('button', { name: '20 min' }).click();
    await expect(page.locator('#modal-ninera')).toHaveCount(0);
    await expect(tarjeta(page).locator('.dia-estado')).toHaveText(['Avisaste que llegas 20 min tarde. Le avisamos al equipo.']);
    expect(rpcs(e, 'ninera_marcar_evento')).toEqual([{ p_sitting_id: SID, p_tipo: 'tarde', p_minutos: 20 }]);
    expect(avisosAdmin(e)).toEqual(['Ana Ficticia va a llegar 20 min tarde']);
    await algoPaso(page, 'Voy a llegar tarde');
    await page.locator('#modal-ninera').getByRole('button', { name: '30 min o más' }).click();
    await expect(tarjeta(page).locator('.dia-estado')).toHaveText(['Avisaste que llegas 30 min o más tarde. Le avisamos al equipo.']);
    expect(avisosAdmin(e)).toEqual(['Ana Ficticia va a llegar 20 min tarde', 'Ana Ficticia va a llegar 30 min o más tarde']);
    verificarLimpio(e);
  });

  test('"Estoy afuera y no me abren" y "No encuentro la casa": avisan y quedan escritos', async ({ page }) => {
    const e = await abrir(page, { hora: '18:05' });
    await algoPaso(page, 'Estoy afuera y no me abren');
    await expect(hoja(page)).toHaveCount(0);
    await expect(tarjeta(page).locator('.dia-estado')).toHaveText(['Avisaste que no te abren. Le avisamos al equipo.']);
    await algoPaso(page, 'No encuentro la casa');
    await expect(tarjeta(page).locator('.dia-estado')).toHaveText(['Avisaste que no te abren. Le avisamos al equipo.', 'Avisaste que no encuentras la casa. Le avisamos al equipo.']);
    expect(avisosAdmin(e)).toEqual(['Ana Ficticia está afuera y no le abren', 'Ana Ficticia no encuentra la casa']);
    // Lo que ya avisó no se vuelve a ofrecer.
    await algoPaso(page);
    await expect(opcionesHoja(page)).toHaveText(['Voy a llegar tarde', 'Ya me voy']);
    verificarLimpio(e);
  });

  test('ya empezó: sin "Estoy saliendo"; "Ya llegué" deja solo "Ya me voy"', async ({ page }) => {
    const e = await abrir(page, { hora: '18:10' });
    await verAcciones(page, ['Ya llegué']);
    await algoPaso(page);
    await expect(opcionesHoja(page)).toHaveText(['Voy a llegar tarde', 'Estoy afuera y no me abren', 'No encuentro la casa', 'Ya me voy']);
    await cerrarHoja(page);
    await deslizar(tarjeta(page).getByRole('button', { name: 'Ya llegué' }));
    await verAcciones(page, ['Ya me voy']);
    await expect(botones(page)).toHaveClass(/desliza/);
    expect(await recorrido(page)).toEqual(['1 Salir', '✓ Llegué 18:10', '3 Irme (ahora)']);
    await expect(tarjeta(page).getByRole('button', { name: 'Algo pasó' })).toHaveCount(0);
    expect(rpcs(e, 'ninera_marcar_evento')).toEqual([{ p_sitting_id: SID, p_tipo: 'entre' }]);
    verificarLimpio(e);
  });

  test('un fijo: solo "Ya llegué" y, ya empezado, "Ya me voy" (decisiones 4.10)', async ({ page }) => {
    const d = datosBase();
    Object.assign(d.sittings_traslados.find(s => s.id === SID), { asignacion_id: ID.aFijo });
    const e = await abrir(page, { hora: '17:00', datos: d });
    await verAcciones(page, ['Ya llegué']);
    expect(await recorrido(page)).toEqual(['1 Llegar (ahora)', '2 Irme']);
    await expect(tarjeta(page).getByRole('button', { name: 'Algo pasó' })).toHaveCount(0);
    // Ya empezado: "Ya llegué" es opcional, así que también puede cerrar.
    const d2 = datosBase();
    Object.assign(d2.sittings_traslados.find(s => s.id === SID), { asignacion_id: ID.aFijo });
    const e2 = await abrir(page, { hora: '18:10', datos: d2 });
    await verAcciones(page, ['Ya llegué']);
    await algoPaso(page);
    await expect(opcionesHoja(page)).toHaveText(['Ya me voy']);
    await opcionesHoja(page).click();
    await expect(page.locator('h1')).toHaveText('¿Cómo te fue?');
    await expect(hoja(page)).toHaveCount(0);
    verificarLimpio(e);
    verificarLimpio(e2);
  });

  test('entró antes de la hora: no hay nada para tocar y, al empezar, "Ya me voy" aparece solo', async ({ page }) => {
    const e = await abrir(page, { hora: '17:50' });
    await algoPaso(page, 'Ya llegué');
    await expect(hoja(page)).toHaveCount(0);
    await expect(botones(page)).toHaveCount(0);
    await expect(tarjeta(page).locator('.dia-botones')).toHaveText('Cuando te vayas, lo marcas desde aquí.');
    expect(rpcs(e, 'ninera_marcar_evento')).toEqual([{ p_sitting_id: SID, p_tipo: 'entre' }]);
    // Vuelve a la app a las 18:05, sin conexión: con lo que ya tiene alcanza.
    e.fallar = () => 'red';
    await page.evaluate(() => { const d = Date.parse('2026-10-04T18:05:00-03:00'); Date.now = () => d; document.dispatchEvent(new Event('visibilitychange')); });
    await verAcciones(page, ['Ya me voy']);
    verificarLimpio(e, { ignorar: [/./] });
  });

  test('pasada la hora de fin sin "Ya llegué": cerrar es lo que toca, y "Ya llegué" sigue en "Algo pasó"', async ({ page }) => {
    const e = await abrir(page, { hora: '22:30' });
    await verAcciones(page, ['Ya me voy']);
    await algoPaso(page);
    await expect(opcionesHoja(page)).toHaveText(['Voy a llegar tarde', 'Estoy afuera y no me abren', 'No encuentro la casa', 'Ya llegué']);
    verificarLimpio(e);
  });

  test('si falla un aviso desde "Algo pasó", la hoja queda abierta con el error y se reintenta', async ({ page }) => {
    const e = await abrir(page, { hora: '18:05' });
    e.fallar = ({ tabla }) => tabla === 'rpc/ninera_marcar_evento' ? 'red' : null;
    await algoPaso(page, 'No encuentro la casa');
    await expect(hoja(page).locator('.error-form')).toHaveText(FALLA_GUARDAR);
    e.fallar = null;
    await hoja(page).getByRole('button', { name: 'No encuentro la casa' }).click();
    await expect(hoja(page)).toHaveCount(0);
    await expect(tarjeta(page).locator('.dia-estado')).toHaveText(['Avisaste que no encuentras la casa. Le avisamos al equipo.']);
    verificarLimpio(e, RUIDO);
  });

  test('dos toques en el mismo punto no marcan el paso siguiente, ni lo primero que aparece en "Algo pasó"', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrir(page, { hora: '17:00' });
    await pasoLaPausa(page);
    const centro = async l => { const c = await l.boundingBox(); return [c.x + c.width / 2, c.y + c.height / 2]; };
    let p = await centro(botones(page));
    await deslizar(botones(page));
    await verAcciones(page, ['Ya llegué']);
    await page.mouse.click(...p);
    await page.waitForTimeout(300);
    expect(rpcs(e, 'ninera_marcar_evento')).toEqual([{ p_sitting_id: SID, p_tipo: 'saliendo' }]);
    // La hoja sube justo debajo del dedo (con otra tarjeta arriba, "Algo pasó" queda a la altura de sus opciones).
    await page.evaluate(() => { document.getElementById('inicio-avisos').style.height = '300px'; });
    await pasoLaPausa(page);
    p = await centro(tarjeta(page).getByRole('button', { name: 'Algo pasó' }));
    await page.mouse.click(...p);
    await expect(hoja(page).locator('h2')).toHaveText('Algo pasó');
    await page.waitForTimeout(250);
    await page.mouse.click(...p);
    await page.waitForTimeout(300);
    await expect(hoja(page).locator('h2')).toHaveText('Algo pasó');
    expect(rpcs(e, 'ninera_marcar_evento')).toHaveLength(1);
    // En otro punto responde enseguida, y pasada la pausa el mismo punto también.
    await pasoLaPausa(page);
    await cerrarHoja(page);
    await deslizar(botones(page));
    await expect(botones(page)).toHaveCount(0);
    expect(rpcs(e, 'ninera_marcar_evento')).toHaveLength(2);
    verificarLimpio(e);
  });

  test('cierra la hoja mientras guarda y falla: el error sale en la tarjeta', async ({ page }) => {
    const e = await abrir(page, { hora: '18:05' });
    e.demoraEscrituras = 700;
    e.rpc.ninera_marcar_evento = () => { throw errorRpc('falla simulada'); };
    await algoPaso(page, 'Estoy afuera y no me abren');
    await cerrarHoja(page);
    await expect(tarjeta(page).locator('.dia-error')).toHaveText(FALLA_GUARDAR);
    // El aviso sigue aunque la tarjeta se rearme por la hora.
    await page.evaluate(() => { const d = Date.parse('2026-10-04T22:05:00-03:00'); Date.now = () => d; refrescarTarjetasDia(); });
    await verAcciones(page, ['Ya me voy']);
    await expect(tarjeta(page).locator('.dia-error')).toHaveText(FALLA_GUARDAR);
    verificarLimpio(e, RUIDO);
  });

  test('durante un guardado la tarjeta no se rearma', async ({ page }) => {
    const e = await abrir(page, { hora: '17:50' });
    e.demoraEscrituras = 600;
    await deslizar(botones(page));
    await page.evaluate(() => { const d = Date.parse('2026-10-04T18:05:00-03:00'); Date.now = () => d; refrescarTarjetasDia(); });
    await expect(botones(page)).toHaveAttribute('aria-busy', 'true');
    await verAcciones(page, ['Ya llegué']);
    expect(rpcs(e, 'ninera_marcar_evento')).toHaveLength(1);
    verificarLimpio(e);
  });

  test('cruza la medianoche: lo dice; con la madre cargada por su nombre, "Familia de Carolina P."', async ({ page }) => {
    const d = datosBase();
    Object.assign(d.sittings_traslados.find(s => s.id === SID), { hora_fin: '02:00:00', termina_dia_siguiente: true });
    d.familias.find(f => f.id === ID.fUno).nombre = 'Carolina Prueba';
    const e = await abrir(page, { hora: '17:00', datos: d });
    await expect(tarjeta(page).locator('h2')).toHaveText('18:00 a 02:00');
    await expect(tarjeta(page).locator('.dia-donde')).toHaveText('Termina al día siguiente. Sitting en Pocitos, con 2 chicos (3 y 5 años). Familia de Carolina P.');
    verificarLimpio(e);
  });

  test('el de ayer sin cerrar: "Sitting de ayer" con "Ya me voy"; cerrado o revisado ya no está', async ({ page }) => {
    const e = await abrir(page, { hora: '2026-10-05T09:00' });
    await expect(tarjeta(page).locator('.dia-donde')).toHaveText('Sitting en Pocitos. Familia U.');
    await expect(tarjeta(page).locator('h2')).toHaveText('Ayer, 18:00 a 22:00');
    await verAcciones(page, ['Ya me voy']);
    verificarLimpio(e);
  });

  test('si marcar falla, el aviso queda en la tarjeta; doble toque: una sola vez', async ({ page }) => {
    const e = await abrir(page, { hora: '18:10' });
    e.fallar = ({ tabla }) => tabla === 'rpc/ninera_marcar_evento' ? 'red' : null;
    await deslizar(tarjeta(page).getByRole('button', { name: 'Ya llegué' }));
    await expect(tarjeta(page).locator('.dia-error')).toHaveText(FALLA_GUARDAR);
    e.fallar = null;
    e.demoraEscrituras = 400;
    const boton = tarjeta(page).getByRole('button', { name: 'Ya llegué' });
    await deslizar(boton);
    await deslizar(boton).catch(() => {});
    await expect(tarjeta(page).locator('.paso.hecho')).toHaveText(/Llegué\s*18:10/);
    expect(rpcs(e, 'ninera_marcar_evento')).toEqual([{ p_sitting_id: SID, p_tipo: 'entre' }]);
    verificarLimpio(e, RUIDO);
  });

  test('el botón grande se desliza: un toque o quedarse a mitad de camino no avisa; con dos toques, pregunta', async ({ page }) => {
    const e = await abrir(page, { hora: '17:00' });
    const boton = tarjeta(page).getByRole('button', { name: 'Estoy saliendo' });
    await expect(boton).toHaveText('Desliza al salir');
    await deslizar(boton, 0.5);
    await expect(boton.locator('.desliza-perilla')).not.toHaveAttribute('style', /translate/);
    await boton.click();
    await page.waitForTimeout(300);
    await expect(page.locator('#modal-ninera')).toHaveCount(0);
    expect(rpcs(e, 'ninera_marcar_evento')).toEqual([]);
    await boton.click();
    await expect(hoja(page).locator('h2')).toHaveText('¿Lo marcamos?');
    expect(rpcs(e, 'ninera_marcar_evento')).toEqual([]);
    await page.waitForTimeout(700);
    await hoja(page).getByRole('button', { name: 'Estoy saliendo' }).click();
    await verAcciones(page, ['Ya llegué']);
    await expect(tarjeta(page).locator('h2')).toHaveText('Vas en camino');
    expect(rpcs(e, 'ninera_marcar_evento')).toEqual([{ p_sitting_id: SID, p_tipo: 'saliendo' }]);
    verificarLimpio(e);
  });

  test('con el dedo, dos toques en puntas distintas: la pregunta queda abierta; si cambió lo que toca, lo dice', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    const e = await abrir(page, { hora: '17:00' });
    const boton = tarjeta(page).getByRole('button', { name: 'Estoy saliendo' });
    await boton.tap({ position: { x: 40, y: 28 } });
    await page.waitForTimeout(400);
    await boton.tap({ position: { x: 280, y: 28 } });
    await page.waitForTimeout(900);
    await expect(hoja(page).locator('h2')).toHaveText('¿Lo marcamos?');
    // Con la hoja abierta la tarjeta se pintó de nuevo: igual se marca.
    await page.evaluate(() => pintarTarjetasDia());
    await hoja(page).getByRole('button', { name: 'Estoy saliendo' }).tap();
    await verAcciones(page, ['Ya llegué']);
    expect(rpcs(e, 'ninera_marcar_evento')).toHaveLength(1);
    // Un lector de pantalla puede mandar solo el click: pregunta directo. Y si el botón ya no está, no se calla.
    await page.waitForTimeout(700);
    await page.evaluate(() => document.querySelector('.desliza').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })));
    await expect(hoja(page).locator('h2')).toHaveText('¿Lo marcamos?');
    await page.evaluate(() => document.querySelector('.desliza').remove());
    await page.waitForTimeout(700);
    await hoja(page).getByRole('button', { name: 'Ya llegué' }).tap();
    await expect(page.locator('.toaststack')).toContainText('No se marcó');
    expect(rpcs(e, 'ninera_marcar_evento')).toHaveLength(1);
    verificarLimpio(e);
    await ctx.close();
  });

  test('el botón grande con el teclado: Enter avisa', async ({ page }) => {
    const e = await abrir(page, { hora: '17:00' });
    await tarjeta(page).getByRole('button', { name: 'Estoy saliendo' }).press('Enter');
    await verAcciones(page, ['Ya llegué']);
    expect(rpcs(e, 'ninera_marcar_evento')).toHaveLength(1);
    verificarLimpio(e);
  });

  test('si la tarjeta se actualiza sola mientras desliza, no le saca el botón de abajo del dedo', async ({ page }) => {
    const e = await abrir(page, { hora: '17:00' });
    const boton = tarjeta(page).getByRole('button', { name: 'Estoy saliendo' }), c = await boton.boundingBox();
    await page.mouse.move(c.x + 28, c.y + 28);
    await page.mouse.down();
    await page.mouse.move(c.x + 120, c.y + 28);
    await page.evaluate(() => { htmlTarjetasDia = 'viejo'; refrescarTarjetasDia(); });
    await page.mouse.move(c.x + c.width - 10, c.y + 28);
    await page.mouse.up();
    await verAcciones(page, ['Ya llegué']);
    verificarLimpio(e);
  });

  test('ya cerrado desde otro celular: lo dice', async ({ page }) => {
    const e = await abrir(page, { hora: '18:10' });
    e.rpc.ninera_marcar_evento = () => { throw errorRpc('ya_cerrado'); };
    await deslizar(tarjeta(page).getByRole('button', { name: 'Ya llegué' }));
    await expect(page.locator('.toaststack .toast').last()).toHaveText('Este sitting ya está cerrado.');
    verificarLimpio(e, RUIDO);
  });

  test('la lectura falla: lo dice con "Reintentar" y el resto del inicio sigue', async ({ page }) => {
    await page.addInitScript(() => { delete window.PushManager; });
    const d = datosBase();
    Object.assign(d.ninieras.find(n => n.id === ID.nAna), { zona: 'Pocitos', perfil_app_en: '2026-10-02T15:00:00+00:00' });
    let fallar = true;
    const e = await abrirAppNinera(page, { datos: d, ahora: '2026-10-04T17:00:00-03:00' });
    e.fallar = ({ tabla }) => fallar && tabla === 'rpc/ninera_mi_dia' ? 'red' : null;
    await page.evaluate(() => cargarTarjetaDia());
    await expect(page.locator('#inicio-dia')).toContainText('No pudimos cargar tu sitting de hoy.');
    await expect(page.locator('#proximos-sittings-lista')).toContainText('18:00');
    fallar = false;
    await page.locator('#inicio-dia').getByRole('button', { name: 'Reintentar' }).click();
    await expect(tarjeta(page)).toBeVisible();
    verificarLimpio(e, RUIDO);
  });
});

test.describe('el cierre', () => {
  test('a la hora prevista: la hora precargada, la diferencia y "Se extendió el sitting"', async ({ page }) => {
    const e = await abrir(page, { hora: '22:30' });
    await abrirCierre(page);
    expect(page.url()).toContain(`#sitting/${SID}/cierre`);
    await expect(page.locator('#cierre-hora')).toHaveValue('22:00');
    await expect(page.locator('#cierre-diferencia')).toHaveText('Igual a lo previsto (22:00).');
    await page.locator('#cierre-hora').fill('21:45');
    await expect(page.locator('#cierre-diferencia')).toHaveText('15 min menos de lo previsto (22:00).');
    await page.getByRole('button', { name: 'Se extendió el sitting' }).click();
    await expect(page.locator('#cierre-hora')).toHaveValue('22:30');
    await expect(page.locator('#cierre-diferencia')).toHaveText('30 min más de lo previsto (22:00).');
    verificarLimpio(e);
  });

  test('antes de la hora de fin arranca con la de ahora', async ({ page }) => {
    const e = await abrir(page, { hora: '20:10' });
    await abrirCierre(page);
    await expect(page.locator('#cierre-hora')).toHaveValue('20:10');
    await expect(page.locator('#cierre-diferencia')).toHaveText('1 h 50 min menos de lo previsto (22:00).');
    verificarLimpio(e);
  });

  test('la hora con − y +: cinco minutos por toque, también al pasar la medianoche, y actualiza la diferencia', async ({ page }) => {
    const e = await abrir(page, { hora: '22:30' });
    await abrirCierre(page);
    await expect(page.locator('#cierre-hora')).toHaveValue('22:00');
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '5 minutos más' }).click();
    await expect(page.locator('#cierre-hora')).toHaveValue('22:15');
    await expect(page.locator('#cierre-diferencia')).toContainText('15 min');
    await page.getByRole('button', { name: '5 minutos menos' }).click();
    await expect(page.locator('#cierre-hora')).toHaveValue('22:10');
    await page.fill('#cierre-hora', '23:58');
    await page.getByRole('button', { name: '5 minutos más' }).click();
    await expect(page.locator('#cierre-hora')).toHaveValue('00:03');
    await page.getByRole('button', { name: '5 minutos menos' }).click();
    await expect(page.locator('#cierre-hora')).toHaveValue('23:58');
    verificarLimpio(e);
  });

  test('sin gasto: lo que falta, el cuerpo exacto, "¡Gracias, Ana!" y los avisos al equipo', async ({ page }) => {
    const e = await abrir(page, { hora: '22:30' });
    await abrirCierre(page);
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.locator('#cierre-error')).toHaveText('Responde si hubo algún gasto extra.');
    expect(rpcs(e, 'ninera_cerrar_sitting')).toEqual([]);
    await page.locator('input[name="cierre-gasto"][value="no"]').check();
    await page.locator('#cierre-comentarios').fill('  El más chico tuvo fiebre, avisé a la madre.  ');
    await page.locator('input[name="cierre-estrellas"][value="4"]').check();
    // Se pintan hasta la elegida.
    await expect.poll(() => page.locator('.estrella').evaluateAll(xs => { const c = xs.map(x => getComputedStyle(x, '::before').color); return c.map(y => y === c[0]); })).toEqual([true, true, true, true, false]);
    await page.locator('input[name="cierre-volver"][value="otros"]').check();
    await page.locator('#cierre-jugaron').fill('Legos y cartas');
    await page.locator('#cierre-equipo').fill('La casa no tenía luz en el baño');
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
    await expect(page.locator('.mensaje')).toHaveText('Ya quedó registrado.');
    expect(rpcs(e, 'ninera_cerrar_sitting')).toEqual([{
      p_sitting_id: SID, p_hora_fin: '22:00', p_dia_siguiente: false, p_comentarios: 'El más chico tuvo fiebre, avisé a la madre.',
      p_calificacion: 4, p_volveria: false, p_jugaron: 'Legos y cartas', p_comentario_equipo: 'La casa no tenía luz en el baño',
      p_gasto_monto: null, p_gasto_concepto: null,
    }]);
    expect(avisosAdmin(e)).toEqual(['Ana Ficticia terminó en Familia Prueba Uno a las 22:00', 'Ana Ficticia dejó un comentario del sitting con Familia Prueba Uno']);
    // Ya cerrado: en el inicio no hay tarjeta.
    await page.getByRole('button', { name: 'Volver al inicio' }).click();
    await expect(page.locator('#inicio-dia[data-cargada]')).toBeAttached();
    await expect(page.locator('#inicio-dia .dia-hoy')).toHaveCount(0);
    verificarLimpio(e);
  });

  test('con gasto: monto, en qué y la foto son obligatorios; sube a su ruta y manda el gasto', async ({ page }) => {
    const e = await abrir(page, { hora: '22:30' });
    await abrirCierre(page);
    await expect(page.locator('#cierre-gasto-datos')).toBeHidden();
    await page.locator('input[name="cierre-gasto"][value="si"]').check();
    await expect(page.locator('#cierre-gasto-datos')).toBeVisible();
    await expect(page.locator('#cierre-gasto-datos .helper')).toHaveText('Te lo reintegramos junto al pago.');
    const enviar = () => page.getByRole('button', { name: 'Enviar' }).click();
    await enviar();
    await expect(page.locator('#cierre-error')).toHaveText('Pon el monto del gasto.');
    await page.locator('#cierre-gasto-monto').fill('350');
    await enviar();
    await expect(page.locator('#cierre-error')).toHaveText('Escribe en qué fue el gasto.');
    await page.locator('#cierre-gasto-concepto').fill('  Taxi   de vuelta ');
    await enviar();
    await expect(page.locator('#cierre-error')).toHaveText('Saca una foto del comprobante.');
    expect(rpcs(e, 'ninera_cerrar_sitting')).toEqual([]);
    await page.setInputFiles('#cierre-gasto-foto', { name: 'ticket.png', mimeType: 'image/png', buffer: PNG });
    await enviar();
    await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
    const subidas = e.escrituras.filter(w => w.tabla.startsWith('/storage/v1/object/comprobantes/')).map(w => w.tabla);
    expect(subidas).toEqual([`/storage/v1/object/comprobantes/ninieras/${ID.nAna}/${SID}.jpg`]);
    expect(rpcs(e, 'ninera_cerrar_sitting')[0]).toMatchObject({ p_gasto_monto: 350, p_gasto_concepto: 'Taxi de vuelta', p_calificacion: null, p_volveria: null });
    expect(e.db.sitting_cierres).toEqual([expect.objectContaining({ sitting_id: SID, gasto_monto: 350, gasto_concepto: 'Taxi de vuelta',
      gasto_comprobante: `ninieras/${ID.nAna}/${SID}.jpg`, gasto_id: null })]);
    // El cierre no toca la plata del registro ni crea un gasto extra: eso lo decide la admin.
    expect(e.escrituras.filter(w => ['sittings_traslados', 'gastos_extra'].includes(w.tabla))).toEqual([]);
    expect(avisosAdmin(e)).toContain('Ana Ficticia cargó un gasto de $350');
    verificarLimpio(e);
  });

  test('si la foto no sube, no cierra y lo escrito queda; reintentar con doble toque cierra una vez', async ({ page }) => {
    const e = await abrir(page, { hora: '22:30' });
    await abrirCierre(page);
    await page.locator('input[name="cierre-gasto"][value="si"]').check();
    await page.locator('#cierre-gasto-monto').fill('120');
    await page.locator('#cierre-gasto-concepto').fill('Farmacia');
    await page.setInputFiles('#cierre-gasto-foto', { name: 'ticket.png', mimeType: 'image/png', buffer: PNG });
    e.fallar = ({ tabla }) => tabla.startsWith('/storage/v1/object/comprobantes/') ? 'red' : null;
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.locator('#cierre-error')).toHaveText('No pudimos subir la foto del comprobante. Revisa tu conexión a internet y vuelve a intentar.');
    expect(rpcs(e, 'ninera_cerrar_sitting')).toEqual([]);
    await expect(page.locator('#cierre-gasto-concepto')).toHaveValue('Farmacia');
    e.fallar = null;
    e.demoraEscrituras = 400;
    const boton = page.getByRole('button', { name: 'Enviar' });
    await boton.click();
    await boton.click({ force: true }).catch(() => {});
    await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
    expect(rpcs(e, 'ninera_cerrar_sitting')).toHaveLength(1);
    verificarLimpio(e, RUIDO);
  });

  test('si la base falla, lo dice y lo escrito queda; los errores de la base, en simple', async ({ page }) => {
    const e = await abrir(page, { hora: '22:30' });
    await abrirCierre(page);
    await page.locator('input[name="cierre-gasto"][value="no"]').check();
    await page.locator('#cierre-comentarios').fill('Todo bien');
    const casos = [
      ['red', FALLA_GUARDAR],
      [errorRpc('hora_futura'), 'Esa hora todavía no llegó. Pon la hora en que te fuiste.'],
      [errorRpc('hora_invalida'), 'Revisa la hora: tiene que ser después de las 18:00.'],
      [errorRpc('ya_revisado'), 'El equipo ya revisó este sitting. Si algo no está bien, escríbenos por el chat.'],
      [errorRpc('no_autorizada'), 'Tu cuenta no está activa. Escríbenos por WhatsApp.'],
    ];
    for (const [falla, texto] of casos) {
      if (falla === 'red') e.fallar = ({ tabla }) => tabla === 'rpc/ninera_cerrar_sitting' ? 'red' : null;
      else { e.fallar = null; e.rpc.ninera_cerrar_sitting = () => { throw falla; }; }
      await page.getByRole('button', { name: 'Enviar' }).click();
      await expect(page.locator('#cierre-error')).toHaveText(texto);
      await expect(page.locator('#cierre-comentarios')).toHaveValue('Todo bien');
    }
    verificarLimpio(e, RUIDO);
  });

  test('pasada la medianoche: "Terminó al día siguiente" y se manda con la marca', async ({ page }) => {
    const e = await abrir(page, { hora: '2026-10-05T00:30' });
    await expect(tarjeta(page).locator('.dia-donde')).toHaveText('18:00 a 22:00. Empezó ayer. Sitting en Pocitos, con 2 chicos (3 y 5 años). Familia U.');
    await expect(tarjeta(page).locator('h2')).toHaveText('¿Ya te fuiste o se extiende?');
    await abrirCierre(page);
    await page.locator('#cierre-hora').fill('00:15');
    await expect(page.locator('#cierre-diferencia')).toHaveText('2 h 15 min más de lo previsto (22:00). Terminó al día siguiente.');
    await page.locator('input[name="cierre-gasto"][value="no"]').check();
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
    expect(rpcs(e, 'ninera_cerrar_sitting')[0]).toMatchObject({ p_hora_fin: '00:15', p_dia_siguiente: true });
    verificarLimpio(e);
  });

  test('el link del aviso (#sitting/<id>/cierre) abre el cierre después de entrar; uno cerrado dice "Gracias"', async ({ page }) => {
    const e = await abrir(page, { hora: '22:05', ruta: `/ninera/#sitting/${SID}/cierre` });
    await expect(page.locator('h1')).toHaveText('¿Cómo te fue?');
    await page.locator('input[name="cierre-gasto"][value="no"]').check();
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
    await page.evaluate(id => irA(`#sitting/${id}/cierre`), SID);
    await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
    verificarLimpio(e);
  });

  test('un link a un sitting que no es suyo (o que no existe): avisa y va al inicio', async ({ page }) => {
    const e = await abrir(page, { hora: '22:05', ruta: '/ninera/#sitting/70000000-0000-4000-8000-0000000000ff/cierre' });
    await expect(page.locator('.toaststack .toast').last()).toHaveText('Este sitting ya no está para cerrar. Si algo no está bien, escríbenos por el chat.');
    await expect(page.locator('h1')).toHaveText('¡Hola, Ana!');
    verificarLimpio(e);
  });
});

test.describe('lo demás', () => {
  test('base sin la migración del día: ni tarjeta ni cierre, y el resto anda', async ({ page }) => {
    const e = await abrir(page, { hora: '22:30', baseSinMigrar: 'etapa7' });
    await expect(page.locator('#inicio-dia .dia-hoy')).toHaveCount(0);
    await expect(page.locator('#proximos-sittings-lista')).toContainText('18:00');
    await page.evaluate(id => irA(`#sitting/${id}/cierre`), SID);
    await expect(page.locator('h1')).toHaveText('¡Hola, Ana!');
    verificarLimpio(e, RUIDO);
  });

  test('escape: la zona y la madre con HTML no ejecutan nada', async ({ page }) => {
    const d = datosBase();
    Object.assign(d.familias.find(f => f.id === ID.fUno), { nombre: '<img src=x onerror="window.__xss=1">', zona: '"><script>window.__xss=1</script>' });
    const e = await abrir(page, { hora: '18:30', datos: d });
    await expect(tarjeta(page)).toBeVisible();
    await abrirCierre(page);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    verificarLimpio(e);
  });

  test('nunca un monto en la tarjeta ni en el cierre', async ({ page }) => {
    const e = await abrir(page, { hora: '22:30' });
    expect(await tarjeta(page).innerText()).not.toMatch(PLATA);
    await abrirCierre(page);
    await page.locator('input[name="cierre-gasto"][value="si"]').check();
    expect(await page.locator('main').innerText()).not.toMatch(PLATA);
    expect(await page.locator('main').innerText()).not.toMatch(/cobro|tarifa|total/i);
    verificarLimpio(e);
  });

  test('390 px: la tarjeta y el cierre sin scroll de costado', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrir(page, { hora: '18:10' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.screenshot({ path: test.info().outputPath('dia-tarjeta-390.png'), fullPage: true });
    await abrirCierre(page);
    await page.locator('input[name="cierre-gasto"][value="si"]').check();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.screenshot({ path: test.info().outputPath('dia-cierre-390.png'), fullPage: true });
    verificarLimpio(e);
  });
});

// "Se extiende" (Paulina, 28/12/2026): a la hora de fin se pregunta si ya se fue; si no, los datos siguen a la vista.
test.describe('"Se extiende"', () => {
  const conEntre = (extra = []) => { const d = datosBase(); d.sitting_eventos = [{ id: 'e7entre', sitting_id: SID, ninera_id: ID.nAna, tipo: 'entre', minutos: null, creado_en: '2026-10-04T21:00:00.000Z' }, ...extra]; return d; };
  const extendido = hasta => ({ id: 'e7ext', sitting_id: SID, ninera_id: ID.nAna, tipo: 'extiende', minutos: null, hasta, creado_en: '2026-10-05T01:00:00.000Z' });
  const boton = (page, texto) => page.locator('.hoja-opciones').getByRole('button', { name: texto });

  test('el aviso de la hora de fin pregunta: "Sí, ya me fui" va al cierre', async ({ page }) => {
    const e = await abrir(page, { hora: '22:00', datos: conEntre(), ruta: `/ninera/#sitting/${SID}/fin` });
    await expect(page.locator('h1')).toHaveText('¿Ya te fuiste?');
    await expect(page.locator('main')).toContainText('Tu sitting en Pocitos era hasta las 22:00.');
    await page.getByRole('button', { name: 'Sí, ya me fui' }).click();
    await expect(page.locator('h1')).toHaveText('¿Cómo te fue?');
    await expect(page.locator('#cierre-hora')).toHaveValue('22:00');
    expect(rpcs(e, 'ninera_extender_sitting')).toEqual([]);
    verificarLimpio(e);
  });

  test('"Todavía no": cuánto más, el equipo se entera y vuelve al inicio con hasta cuándo; doble toque, una vez', async ({ page }) => {
    const e = await abrir(page, { hora: '22:02', datos: conEntre(), ruta: `/ninera/#sitting/${SID}/fin` });
    await expect(page.locator('.hoja-opciones button')).toHaveText(['30 minutos más, hasta las 22:35', '1 hora más, hasta las 23:05', '2 horas más, hasta las 00:05']);
    e.demoraEscrituras = 300;
    await boton(page, '1 hora más').dblclick();
    await expect(tarjeta(page).locator('.dia-estado')).toHaveText('Se extiende hasta las 23:05, más o menos. Le avisamos al equipo.');
    await expect(tarjeta(page).locator('h2')).toHaveText('Ya llegaste');
    expect(rpcs(e, 'ninera_extender_sitting')).toEqual([{ p_sitting_id: SID, p_minutos: 60 }]);
    expect(avisosAdmin(e)).toEqual(['Ana Ficticia se queda hasta las 23:05']);
    verificarLimpio(e);
  });

  test('desde la tarjeta, después de "Ya llegué"; antes de llegar no se ofrece', async ({ page }) => {
    const e = await abrir(page, { hora: '21:30', datos: conEntre() });
    await expect(tarjeta(page).locator('h2')).toHaveText('Ya llegaste');
    await tarjeta(page).getByRole('button', { name: 'Se extiende' }).click();
    await expect(hoja(page).locator('h2')).toHaveText('¿Cuánto más te quedas?');
    // Todavía no terminó: cuenta desde las 22:00.
    await boton(page, '30 minutos más, hasta las 22:30').click();
    await expect(hoja(page).locator('h2')).toHaveCount(0);
    await expect(tarjeta(page).locator('.dia-estado')).toContainText('Se extiende hasta las 22:30');
    verificarLimpio(e);
  });

  test('sin haber marcado "Ya llegué" (en un fijo es opcional): a la hora de fin también, y la tarjeta no vuelve para atrás', async ({ page }) => {
    const e = await abrir(page, { hora: '22:05' });
    await expect(tarjeta(page).locator('h2')).toHaveText('¿Ya te fuiste o se extiende?');
    await tarjeta(page).getByRole('button', { name: 'Se extiende' }).click();
    await boton(page, '1 hora más').click();
    await expect(tarjeta(page).locator('.dia-estado')).toContainText('Se extiende hasta las 23:05');
    await verAcciones(page, ['Ya me voy']);
    await expect(tarjeta(page).locator('h2')).toHaveText('Ya llegaste');
    await expect(tarjeta(page).getByRole('button', { name: 'Necesito ayuda' })).toBeVisible();
    verificarLimpio(e);
  });

  test('antes de llegar, la tarjeta no ofrece extender', async ({ page }) => {
    const e = await abrir(page, { hora: '18:30' });
    await expect(tarjeta(page).getByRole('button', { name: 'Se extiende' })).toHaveCount(0);
    verificarLimpio(e);
  });

  test('a la hora de fin la tarjeta también pregunta', async ({ page }) => {
    const e = await abrir(page, { hora: '22:10', datos: conEntre() });
    await expect(tarjeta(page).locator('h2')).toHaveText('¿Ya te fuiste o se extiende?');
    verificarLimpio(e);
  });

  test('extendido, pasadas las 3 horas del fin previsto siguen la dirección, la ficha y extender; al irse, la hora de ahora', async ({ page }) => {
    // Era hasta las 22:00, se extendió hasta las 00:30: a la 01:30 (3 h 30 después del fin previsto) sigue.
    const e = await abrir(page, { hora: '2026-10-05T01:30', datos: conEntre([extendido('2026-10-05T03:30:00.000Z')]) });
    await expect(tarjeta(page).getByRole('button', { name: /Ficha/ })).toBeVisible();
    await expect(tarjeta(page).getByRole('button', { name: 'Se extiende' })).toBeVisible();
    expect(await page.evaluate(id => sittingsNineraCargados.find(s => s.id === id)?.direccion || null, SID)).toBeTruthy();
    await abrirCierre(page);
    await expect(page.locator('#cierre-hora')).toHaveValue('00:30');
    await expect(page.locator('#cierre-diferencia')).toHaveText('2 h 30 min más de lo previsto (22:00). Terminó al día siguiente.');
    verificarLimpio(e);
  });

  test('sin extender, a la 01:30 ya no: el link del aviso va derecho al cierre', async ({ page }) => {
    const e = await abrir(page, { hora: '2026-10-05T01:30', datos: conEntre(), ruta: `/ninera/#sitting/${SID}/fin` });
    await expect(page.locator('h1')).toHaveText('¿Cómo te fue?');
    verificarLimpio(e);
  });

  test('cerrado o ajeno: el link no ofrece extender', async ({ page }) => {
    const d = conEntre();
    d.sitting_cierres = [{ sitting_id: SID, ninera_id: ID.nAna, hora_fin: '22:00:00', creado_en: '2026-10-05T01:00:00.000Z' }];
    const e = await abrir(page, { hora: '22:10', datos: d, ruta: `/ninera/#sitting/${SID}/fin` });
    await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
    await page.evaluate(() => irA('#sitting/70000000-0000-4000-8000-0000000000ff/fin'));
    await expect(page.locator('h1')).toContainText('Hola');
    verificarLimpio(e);
  });

  test('si falla, lo dice y deja reintentar, en la pantalla y en la hoja', async ({ page }) => {
    const e = await abrir(page, { hora: '22:00', datos: conEntre(), ruta: `/ninera/#sitting/${SID}/fin` });
    e.fallar = ({ tabla }) => tabla === 'rpc/ninera_extender_sitting' ? 'red' : null;
    await boton(page, '30 minutos más').click();
    await expect(page.locator('#dia-error-hoja')).toHaveText(FALLA_GUARDAR);
    await page.evaluate(() => renderInicio());
    await tarjeta(page).getByRole('button', { name: 'Se extiende' }).click();
    await boton(page, '30 minutos más').click();
    await expect(hoja(page).locator('#dia-error-hoja')).toHaveText(FALLA_GUARDAR);
    e.fallar = null;
    e.rpc.ninera_extender_sitting = () => { throw errorRpc('ya_paso'); };
    await boton(page, '30 minutos más').click();
    await expect(hoja(page).locator('#dia-error-hoja')).toHaveText('Ya pasaron más de 3 horas del final. Si sigues ahí, escríbenos por el chat.');
    verificarLimpio(e, RUIDO);
  });

  test('375 px: nada se sale y todo se toca cómodo', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    const e = await abrir(page, { hora: '22:00', datos: conEntre(), ruta: `/ninera/#sitting/${SID}/fin` });
    await expect(page.locator('h1')).toHaveText('¿Ya te fuiste?');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    expect(await bajosParaElDedo(page, 'main button')).toEqual([]);
    await page.evaluate(() => renderInicio());
    await expect(tarjeta(page).getByRole('button', { name: 'Se extiende' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    verificarLimpio(e);
  });
});
