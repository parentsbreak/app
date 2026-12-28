// El panel cuando falla una lectura o cambia algo mientras se edita (28/12/2026): nunca una lista vacía, un cero o un
// "está todo registrado" que no es cierto, ni un pago que cambia de dueña. Datos inventados; hoy es domingo 04/10/2026.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio } = require('./support/app');
const { datosBase, datosEleccion, sitting, ID } = require('./support/datos');

const RUIDO = { ignorar: [/Failed to load resource|\[Supabase\]|\[pedidos en curso\]/] };
const escrituras = (e, tabla, metodo) => e.escrituras.filter(w => w.tabla === tabla && w.metodo === metodo);
const toast = page => page.locator('.toaststack .toast').last();
const modal = page => page.locator('#editmodal');
async function fallarLecturas(page, re) {
  let falla = true;
  await page.route(re, r => falla && r.request().method() === 'GET' ? r.fulfill({ status: 500, json: { message: 'falla simulada' } }) : r.fallback());
  return () => { falla = false; };
}
const MIE30 = 'a1000000-0000-4000-8000-000000000030';
// Un día del fijo de Ana (16 a 19, $1.140 y $750) que se confirmó solo y espera el cierre en Hoy.
function datosCierre(fila = {}) {
  const d = datosBase();
  d.app_config.push({ id: 'fijos_automaticos', valor: { activo: true, dias: 14 }, actualizado_at: '2026-10-04T06:00:00Z' });
  d.sittings_traslados = d.sittings_traslados.map(s => ({ ...s, estado: 'confirmado', generado_automatico: false, revisado_at: null }));
  d.sittings_traslados.push(sitting(MIE30, '2026-09-30', { asignacion_id: ID.aFijo, estado: 'confirmado', generado_automatico: true, revisado_at: null, registrado_por: 'Automático', ...fila }));
  d.asignaciones_pausas = [];
  return d;
}

for (const [que, re] of [['los fijos', /\/rest\/v1\/asignaciones\?/], ['los registros', /\/rest\/v1\/sittings_traslados\?.*fecha=lte/]]) {
  test(`Agenda: si fallan ${que}, lo dice y se puede probar de nuevo`, async ({ page }) => {
    const e = await abrirApp(page);
    const arreglar = await fallarLecturas(page, re);
    await irAModulo(page, 'agenda');
    const grilla = page.locator('#agenda-grid-wrap');
    await expect(grilla.locator('.warnbox')).toBeVisible();
    await expect(grilla).not.toContainText('Sin pedidos');
    arreglar();
    await grilla.getByRole('button', { name: 'Probar de nuevo' }).click();
    await expect(grilla).toContainText('Familia Prueba');
    verificarLimpio(e, RUIDO);
  });
}

for (const [que, re] of [['los fijos', /\/rest\/v1\/asignaciones\?/], ['los sittings', /\/rest\/v1\/sittings_traslados\?/]]) {
  test(`Familias: si fallan ${que}, no muestra la lista a medias`, async ({ page }) => {
    const e = await abrirApp(page);
    const arreglar = await fallarLecturas(page, re);
    await irAModulo(page, 'familias');
    const lista = page.locator('#familiaslist');
    await expect(lista.locator('.warnbox')).toBeVisible();
    arreglar();
    await lista.getByRole('button', { name: 'Probar de nuevo' }).click();
    await expect(lista).toContainText('Familia Prueba Uno');
    verificarLimpio(e, RUIDO);
  });
}

test('Hoy: si falla la lectura, los números dicen "?" y no 0, y "Sin registrar" no dice que está todo', async ({ page }) => {
  const e = await abrirApp(page);
  await irAModulo(page, 'agenda');
  const arreglar = await fallarLecturas(page, /\/rest\/v1\/(ninieras|sittings_traslados|solicitudes)\?/);
  await page.evaluate(() => setModulo(null));
  await expect(page.locator('#statrow .statnum').nth(1)).toHaveText('?');
  await expect(page.locator('#statrow .statnum').nth(2)).toHaveText('2');
  await expect(page.locator('#dash-pend-num')).toHaveText('?');
  await expect(page.locator('#finmesChartWrap')).toContainText('No se pudo leer');
  await expect(page.locator('#agenda .warnbox')).toBeVisible();
  await expect(page.locator('#agenda')).not.toContainText('ya tiene niñera confirmada');
  arreglar();
  await page.evaluate(() => loadDashboardData());
  await expect(page.locator('#finmesChart')).toBeVisible();
  await expect(page.locator('#dash-pend-num')).toHaveText(/^\d+$/);
  await page.evaluate(() => { dashPendientesHoy = null; });
  await page.locator('.pendbanner').click();
  await expect(page.locator('#modcontent')).toContainText('No se pudo leer qué falta registrar');
  await expect(page.locator('#modcontent')).not.toContainText('Está todo registrado');
  verificarLimpio(e, RUIDO);
});

test('después de cambiar un fijo: si no se pueden leer los fijos, no ofrece borrar los días cambiados a mano', async ({ page }) => {
  const d = datosCierre();
  d.sittings_traslados.push(sitting('a1000000-0000-4000-8000-000000000205', '2026-10-05', { asignacion_id: ID.aFijo, estado: 'previsto', generado_automatico: false }));
  const e = await abrirApp(page, { datos: d });
  await fallarLecturas(page, /\/rest\/v1\/asignaciones\?/);
  await page.evaluate(id => revisarPrevistosEditadosFueraDelFijo([id]), ID.aFijo);
  await expect(toast(page)).toContainText('no se pudo revisar si quedaron días cambiados a mano');
  await expect(modal(page)).toHaveCount(0);
  verificarLimpio(e, RUIDO);
});

test('ficha: si fallan los incidentes, no dice "ninguno registrado"', async ({ page }) => {
  const e = await abrirApp(page);
  await irAModulo(page, 'familias');
  await fallarLecturas(page, /\/rest\/v1\/incidentes\?/);
  await page.evaluate(id => verFamilia(id), ID.fUno);
  await expect(modal(page)).toContainText('Incidentes: no se pudieron leer');
  await expect(modal(page)).not.toContainText('ninguno registrado');
  verificarLimpio(e, RUIDO);
});

test('"Fue otra": si otra admin lo marcó pagado con la ventana abierta, no cambia la niñera', async ({ page }) => {
  const e = await abrirApp(page, { datos: datosCierre() });
  await page.locator('.autoconf-card button', { hasText: 'Fue otra' }).click();
  await page.locator('#autoconf-ninera').fill('Carla Ejemplo');
  await modal(page).locator('.autocomplete-item', { hasText: 'Carla Ejemplo' }).click();
  e.db.sittings_traslados.find(s => s.id === MIE30).pagado = true;
  await modal(page).locator('button', { hasText: 'Guardar' }).click();
  await expect(page.locator('#autoconf-warn')).toContainText('alguien lo marcó como pagado');
  expect(e.db.sittings_traslados.find(s => s.id === MIE30).ninera_nombre).toBe('Ana Ficticia');
  verificarLimpio(e);
});

test('"Otra hora" con variantes: se recalcula el precio y las variantes se vuelven a aplicar', async ({ page }) => {
  const aplicadas = [{ id: 'libre', nombre: 'La llevó a la casa', cobro: { modo: 'sumar', valor: 200 }, pago: { modo: 'sumar', valor: 100 } }];
  const e = await abrirApp(page, { datos: datosCierre({ cobro_familia: 1340, pago_ninera: 850, precio_variantes: { base: { cobro: 1140, pago: 750 }, aplicadas } }) });
  await page.locator('.autoconf-card button', { hasText: 'Otra hora' }).click();
  await page.selectOption('#autoconf-hf-hh', '20');
  // 4 h a $380 y $250, más $200 y $100.
  await expect(page.locator('#autoconf-precio')).toHaveText('Queda: cobro $1.720 · pago $1.100, con sus variantes.');
  await modal(page).locator('button', { hasText: 'Guardar' }).click();
  await expect(modal(page)).toHaveCount(0);
  const [cambio] = escrituras(e, 'sittings_traslados', 'PATCH');
  expect(cambio.cuerpo).toMatchObject({ cobro_familia: 1720, pago_ninera: 1100, precio_variantes: { base: { cobro: 1520, pago: 1000 }, aplicadas } });
  verificarLimpio(e);
});

for (const [que, escrito, esperado] of [
  ['sin tocar el precio, queda igual con sus variantes', null, { cobro_familia: 700, pago_ninera: 500 }],
  ['con otro cobro escrito, vale ese total y sin variantes', '800', { cobro_familia: 800, pago_ninera: 500, precio_variantes: null }],
]) {
  test(`Agenda, un traslado fijo con variantes: ${que}`, async ({ page }) => {
    const aplicadas = [{ id: 'v', nombre: 'Extra', cobro: { modo: 'sumar', valor: 200 }, pago: { modo: 'sumar', valor: 100 } }];
    const d = datosCierre();
    d.asignaciones.find(a => a.id === ID.aFijo).tipo = 'traslado';
    d.sittings_traslados = [sitting('a1000000-0000-4000-8000-000000000205', '2026-10-05', { tipo: 'traslado', asignacion_id: ID.aFijo, estado: 'previsto', generado_automatico: true,
      cobro_familia: 700, pago_ninera: 500, precio_variantes: { base: { cobro: 500, pago: 400 }, aplicadas } })];
    const e = await abrirApp(page, { datos: d });
    await irAModulo(page, 'agenda');
    await page.evaluate(() => abrirModalSolicitud(agendaSolicitudes.find(s => s._previsto).id));
    await expect(page.locator('#agenda-fija-cobro')).toHaveValue('700');
    if (escrito) await page.locator('#agenda-fija-cobro').fill(escrito);
    await modal(page).locator('button', { hasText: 'Guardar el cambio de este día' }).click();
    await expect(modal(page)).toHaveCount(0);
    const { cobro_familia, pago_ninera, precio_variantes } = escrituras(e, 'sittings_traslados', 'PATCH')[0].cuerpo;
    expect({ cobro_familia, pago_ninera, ...(precio_variantes === undefined ? {} : { precio_variantes }) }).toEqual(esperado);
    verificarLimpio(e);
  });
}

test('"+ Nueva solicitud" con niñera y sin tarifa: pide el pago antes de crear el pedido', async ({ page }) => {
  const d = datosBase();
  Object.assign(d.familias.find(f => f.id === ID.fUno), { cobro_hora: null, pago_hora: null });
  const e = await abrirApp(page, { datos: d });
  await irAModulo(page, 'agenda');
  await page.evaluate(() => { abrirModalNuevaSolicitud(); });
  await page.locator('#agenda-familia').fill('Familia Prueba Uno');
  await page.locator('#agenda-nueva-fecha').fill('2026-10-08');
  await page.locator('#agenda-ninera').fill('Ana Ficticia');
  await page.evaluate(() => { setHoraSelect('agenda-hora-inicio', '10:00'); setHoraSelect('agenda-hora-fin', '12:00'); });
  await esperarQuieta(page);
  await page.evaluate(() => guardarSolicitud());
  await expect(page.locator('#agenda-nueva-warn')).toContainText('Falta el pago a la niñera');
  expect(escrituras(e, 'solicitudes', 'POST')).toEqual([]);
  verificarLimpio(e);
});

test('"Asignar" sin precio ofrecido: el pago arranca vacío y no se guarda en $0 sin querer', async ({ page }) => {
  const d = datosEleccion();
  d.solicitud_ninieras.find(x => x.id === ID.snPendLola).precio_hora = null;
  const e = await abrirApp(page, { datos: d });
  await page.evaluate(([s, sn]) => abrirAsignarPedido(s, sn), [ID.sPendiente, ID.snPendLola]);
  await expect(page.locator('#agenda-asignar-pago')).toHaveValue('');
  await page.locator('#pedido-asignar-btn').click();
  await expect(page.locator('#agenda-asignar-warn')).toContainText('Falta el pago a la niñera');
  expect(e.escrituras.filter(w => w.tabla === 'solicitudes')).toEqual([]);
  await page.locator('#agenda-asignar-pago').fill('0');
  await page.locator('#pedido-asignar-btn').click();
  await expect.poll(() => escrituras(e, 'solicitudes', 'PATCH').length).toBe(1);
  await esperarQuieta(page);
  verificarLimpio(e);
});

test('fijo nuevo desde la ficha: el nombre de una niñera inactiva avisa y no guarda', async ({ page }) => {
  const d = datosBase();
  d.ninieras.find(n => n.id === ID.nBruno).activa = false;
  const e = await abrirApp(page, { datos: d });
  await irAModulo(page, 'familias');
  await page.evaluate(id => verFamilia(id), ID.fDos);
  await page.locator(`#asig-nombre-${ID.fDos}`).fill('bruno inventado');
  await page.evaluate(id => { document.querySelector(`#asig-dias-${id} .daybtn`).classList.add('selected'); setHoraSelect('asig-horaini-' + id, '16:00'); setHoraSelect('asig-horafin-' + id, '19:00'); }, ID.fDos);
  await page.evaluate(id => addAsignacion(id), ID.fDos);
  await expect(toast(page)).toContainText('está inactiva');
  expect(escrituras(e, 'asignaciones', 'POST')).toEqual([]);
  verificarLimpio(e);
});

test('Utilización: un sitting cancelado no cuenta como actividad', async ({ page }) => {
  const d = datosBase();
  d.sittings_traslados = [sitting('70000000-0000-4000-8000-000000000091', '2026-10-01', { cancelado: true, cobro_familia: 0, pago_ninera: 0 })];
  const e = await abrirApp(page, { datos: d });
  await irAModulo(page, 'ninieras');
  await expect(page.locator('#nin-utilizacion-wrap')).toContainText('3 sin actividad');
  verificarLimpio(e);
});

test('sin celular cargado, el botón de WhatsApp deja elegir el contacto', async ({ page }) => {
  await abrirApp(page);
  expect(await page.evaluate(() => waLink('', 'Hola & chau'))).toBe('https://wa.me/?text=Hola%20%26%20chau');
});

test('planilla: un texto que Excel tomaría como fórmula sale como texto, y los números quedan', async ({ page }) => {
  await abrirApp(page);
  expect(await page.evaluate(() => ['=1+1', '+Calle "A"', '@x', '-50', -50, 'Casa', null].map(celdaCSV)))
    .toEqual(['"\'=1+1"', '"\'+Calle ""A"""', '"\'@x"', '"-50"', '"-50"', '"Casa"', '""']);
});

for (const ancho of [390, 1280]) {
  test(`un aviso con una ventana abierta se ve encima y no tapa sus botones (${ancho} px)`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 700 });
    const e = await abrirApp(page);
    await irAModulo(page, 'familias');
    await page.evaluate(() => { abrirModalNuevaFamilia(); toast('No se pudo guardar: probá de nuevo.', 'bad'); });
    await expect(page.locator('.confirmoverlay.show')).toBeVisible();
    await page.waitForTimeout(300); // la animación de entrada del aviso
    const r = await page.evaluate(() => {
      const b = document.querySelector('.toast').getBoundingClientRect();
      return { arriba: b.top < innerHeight / 2, encima: !!document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('.toast'), rol: document.querySelector('.toaststack').getAttribute('role') };
    });
    expect(r).toEqual({ arriba: true, encima: true, rol: 'status' });
    verificarLimpio(e);
  });
}
