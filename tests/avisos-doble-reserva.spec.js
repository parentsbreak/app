// 27/12/2026: los avisos de doble reserva y de familia ya cubierta. Avisaban de más (registros cancelados,
// días pausados, el día de un fijo que hizo una reemplazante, el fijo que sale del registro recién guardado) y
// de menos (otra niñera en la madrugada siguiente, o si la base no contestaba). Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, verificarLimpio } = require('./support/app');
const { datosBase, ID } = require('./support/datos');

const LUNES = '2026-10-05'; // Ana tiene el fijo de Familia Prueba Uno de 16 a 19 (lunes y miércoles)
const registro = campos => ({ ...datosBase().sittings_traslados[0], id: '7b000000-0000-4000-8000-000000000001', fecha: LUNES, asignacion_id: null, cancelado: false, ...campos });
async function abrir(page, preparar = () => {}) {
  const datos = datosBase();
  datos.sittings_traslados = [];
  preparar(datos);
  return abrirApp(page, { datos });
}
const dobleReserva = page => page.evaluate(f => chequearDobleReservaDB('Ana Ficticia', f, '16:00', '19:00'), LUNES);
const cubierta = (page, hi, hf) => page.evaluate(([fam, f, i, h]) => chequearFamiliaYaCubierta(fam, f, i, h, 'Ana Ficticia', null), [ID.fDos, LUNES, hi, hf]);
const pregunta = page => page.locator('.confirmoverlay .confirmmsg');

test('sin registro ese día, el fijo choca (como siempre)', async ({ page }) => {
  const e = await abrir(page);
  expect((await dobleReserva(page)).familia_nombre).toBe('Familia Prueba Uno');
  verificarLimpio(e);
});
for (const [caso, campos] of [
  ['el día del fijo está cancelado', { asignacion_id: ID.aFijo, cancelado: true }],
  ['ese día lo hizo una reemplazante', { asignacion_id: ID.aFijo, ninera_id: ID.nCarla, ninera_nombre: 'Carla Ejemplo' }],
]) test(`${caso}: no choca`, async ({ page }) => {
  const e = await abrir(page, d => d.sittings_traslados.push(registro(campos)));
  expect(await dobleReserva(page)).toBeNull();
  verificarLimpio(e);
});
test('el registro del fijo quedó sin horario: vale el del fijo', async ({ page }) => {
  const e = await abrir(page, d => d.sittings_traslados.push(registro({ asignacion_id: ID.aFijo, hora_inicio: null, hora_fin: null })));
  expect((await dobleReserva(page)).familia_nombre).toBe('Familia Prueba Uno');
  verificarLimpio(e);
});
test('un sitting suelto cancelado no choca; sin cancelar, sí', async ({ page }) => {
  const e = await abrir(page, d => {
    d.asignaciones = [];
    d.sittings_traslados.push(registro({ cancelado: true, hora_inicio: '16:00:00', hora_fin: '19:00:00' }));
  });
  expect(await dobleReserva(page)).toBeNull();
  e.db.sittings_traslados[0].cancelado = false;
  expect((await dobleReserva(page)).familia_nombre).toBe('Familia Prueba Uno');
  verificarLimpio(e);
});
test('un día pausado del fijo no choca', async ({ page }) => {
  const e = await abrir(page, d => { d.asignaciones_pausas = [{ id: '7c000000-0000-4000-8000-000000000001', asignacion_id: ID.aFijo, desde: LUNES, hasta: LUNES, motivo: null }]; });
  await page.evaluate(async () => { await esperarConfigFijos(); fijosAutomaticosActivos = true; });
  expect(await dobleReserva(page)).toBeNull();
  verificarLimpio(e);
});

test('familia ya cubierta: ve a otra niñera del día anterior que pasa la medianoche, y no a una cancelada', async ({ page }) => {
  const e = await abrir(page, d => d.sittings_traslados.push(registro({
    fecha: '2026-10-04', familia_id: ID.fDos, familia_nombre: 'Familia Prueba Dos', ninera_id: ID.nCarla, ninera_nombre: 'Carla Ejemplo',
    hora_inicio: '22:00:00', hora_fin: '03:00:00', termina_dia_siguiente: true })));
  expect(await cubierta(page, '01:00', '05:00')).toMatchObject({ ninera_nombre: 'Carla Ejemplo', fecha: '2026-10-04' });
  expect(await cubierta(page, '10:00', '12:00')).toBeNull();
  page.evaluate(async ([f, dia]) => avisarSiFamiliaYaCubierta(await chequearFamiliaYaCubierta(f, dia, '01:00', '05:00', 'Ana Ficticia', null), 'Familia Prueba Dos', 'Sí, van dos'), [ID.fDos, LUNES]);
  await expect(pregunta(page)).toContainText('(el del domingo, 4 de octubre) con Carla Ejemplo');
  await page.locator('#confirm-no').click();
  e.db.sittings_traslados[0].cancelado = true;
  expect(await cubierta(page, '01:00', '05:00')).toBeNull();
  verificarLimpio(e);
});

test('si la base no contesta, pregunta en vez de callarse', async ({ page }) => {
  const e = await abrir(page, d => { d.asignaciones = []; });
  await page.route(/\/rest\/v1\/sittings_traslados\?select=(fecha|id)/, r => r.fulfill({ status: 500, json: { code: 'XX000', message: 'se cayó' } }));
  expect(await dobleReserva(page)).toEqual({ sinLeer: true });
  expect(await cubierta(page, '16:00', '19:00')).toEqual({ sinLeer: true });
  expect(await page.evaluate(() => chequearFijoNuevoContraTodo('Ana Ficticia', ['L'], '16:00', '19:00'))).toEqual({ sinLeer: true });
  page.evaluate(() => avisarSiDobleReserva({ fecha: '2026-10-05', sinLeer: true }, 'Ana Ficticia', 'Asignar igual'));
  await expect(pregunta(page)).toHaveText('No se pudo revisar si Ana Ficticia ya está comprometida en ese horario. ¿Seguir igual?');
  await page.locator('#confirm-no').click();
  verificarLimpio(e, { ignorar: [/status of 500|Failed to load resource/] });
});

test('"es fijo" en un sitting nuevo no choca con el registro recién guardado', async ({ page }) => {
  const e = await abrir(page, d => { d.asignaciones = []; });
  await irAModulo(page, 'sittings');
  await page.locator('button[onclick^="abrirModalSitForm"]').first().click();
  await expect(page.locator('#sit-familia')).toBeVisible();
  await page.fill('#sit-familia', 'Familia Prueba Uno');
  await page.fill('#sit-ninera', 'Ana Ficticia');
  await page.fill('#sit-fecha', LUNES);
  await page.evaluate(() => { setHoraSelect('sit-horaini', '16:00'); setHoraSelect('sit-horafin', '19:00'); actualizarCobroPagoPorHorario(); });
  await page.locator('#sit-esfijo').check();
  await page.locator('#sit-fijo-dias .daybtn[data-dia="L"]').click();
  await page.locator('#editmodal button', { hasText: 'Guardar registro' }).click();
  await expect(page.locator('.toaststack .toast', { hasText: 'Registro guardado y asignación fija creada.' })).toBeVisible();
  expect(e.db.asignaciones).toHaveLength(1);
  verificarLimpio(e);
});
