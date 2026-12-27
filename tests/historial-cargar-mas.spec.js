// 27/12/2026: el historial de Sittings se trae de a 200. Los registros del mismo día no tenían un orden fijo
// entre tandas: en el corte uno podía salir dos veces y otro no salir nunca. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, verificarLimpio } = require('./support/app');
const { datosBase } = require('./support/datos');

const idDe = i => `7a000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
// 250 registros del mismo día: el corte de la tanda cae siempre entre registros con la misma fecha.
async function abrir(page) {
  const datos = datosBase();
  const base = datos.sittings_traslados[0];
  datos.sittings_traslados = Array.from({ length: 250 }, (_, i) => ({ ...base, id: idDe(i) }));
  const e = await abrirApp(page, { datos });
  await irAModulo(page, 'sittings');
  await expect.poll(() => cargados(page)).toHaveLength(200);
  return e;
}
const cargados = page => page.evaluate(() => sitHistItems.map(r => r.id));
const cargarMas = page => page.evaluate(() => cargarSitHistorialMas());

test('la segunda tanda no repite ni saltea registros del mismo día', async ({ page }) => {
  const e = await abrir(page);
  // La base puede devolver los empates en cualquier orden: entre una tanda y otra se dan vuelta.
  e.db.sittings_traslados.reverse();
  await cargarMas(page);
  const ids = await cargados(page);
  expect(ids).toHaveLength(250);
  expect(new Set(ids).size).toBe(250);
  verificarLimpio(e);
});

test('un registro nuevo entre las dos tandas no repite el del corte', async ({ page }) => {
  const e = await abrir(page);
  e.db.sittings_traslados.push({ ...e.db.sittings_traslados[0], id: '00000000-0000-4000-8000-000000000001' });
  await cargarMas(page);
  const ids = await cargados(page);
  expect(ids).toHaveLength(250);
  expect(new Set(ids).size).toBe(250);
  verificarLimpio(e);
});

test('si falla la segunda tanda, avisa, deja lo cargado y se puede reintentar', async ({ page }) => {
  const e = await abrir(page);
  const segunda = /sittings_traslados.*offset=200/;
  await page.route(segunda, r => r.fulfill({ status: 500, json: { code: 'XX000', message: 'se cayó' } }));
  await cargarMas(page);
  await expect(page.locator('.toaststack .toast.bad', { hasText: 'No se pudieron cargar los registros más antiguos' })).toBeVisible();
  expect(await cargados(page)).toHaveLength(200);
  await page.unroute(segunda);
  await cargarMas(page);
  expect(await cargados(page)).toHaveLength(250);
  verificarLimpio(e, { ignorar: [/status of 500/, /Failed to load resource/] });
});
