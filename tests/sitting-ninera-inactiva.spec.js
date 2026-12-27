// 27/12/2026: editar un registro de una niñera que ya no está activa lo guardaba sin su ninera_id (el
// formulario conoce solo a las activas): dejaba de contar en su ficha y en su historial. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, verificarLimpio } = require('./support/app');
const { datosBase, ID } = require('./support/datos');

const SIT = '70000000-0000-4000-8000-000000000003'; // 28/09, Ana, Familia Prueba Uno
const registro = e => e.db.sittings_traslados.find(s => s.id === SIT);
const guardar = page => page.locator('#editmodal button', { hasText: 'Guardar cambios' }).click();

async function abrir(page, preparar = () => {}) {
  const datos = datosBase();
  datos.ninieras.find(n => n.id === ID.nAna).activa = false;
  preparar(datos);
  const e = await abrirApp(page, { datos });
  await irAModulo(page, 'sittings');
  await page.evaluate(id => abrirModalSitForm(id), SIT);
  await expect(page.locator('#sit-ninera')).toHaveValue('Ana Ficticia');
  return e;
}

test('cambiar una nota conserva la niñera', async ({ page }) => {
  const e = await abrir(page);
  await page.fill('#sit-notas', 'Nota nueva');
  await guardar(page);
  await expect(page.locator('#editmodal.show')).toHaveCount(0);
  expect(registro(e)).toMatchObject({ ninera_id: ID.nAna, ninera_nombre: 'Ana Ficticia', notas: 'Nota nueva', pago_ninera: 750 });
  verificarLimpio(e);
});

test('borrar el nombre y volver a escribirlo no ofrece crearla de nuevo; con una activa del mismo nombre queda la del registro', async ({ page }) => {
  const e = await abrir(page, d => d.ninieras.push({ ...d.ninieras[0], id: '60000000-0000-4000-8000-0000000000ff', activa: true }));
  await page.fill('#sit-ninera', 'Bruno Inventado');
  await page.fill('#sit-ninera', 'Ana Ficticia');
  await expect(page.locator('#editmodal')).not.toContainText('+ Crear niñera');
  expect(await page.evaluate(() => sitNineraSel.id)).toBe(ID.nAna);
  verificarLimpio(e);
});

test('cambiarla por una activa guarda la activa, y un registro nuevo no arrastra a la de baja', async ({ page }) => {
  const e = await abrir(page);
  await page.fill('#sit-ninera', 'Carla Ejemplo');
  await guardar(page);
  await expect(page.locator('#editmodal.show')).toHaveCount(0);
  expect(registro(e)).toMatchObject({ ninera_id: ID.nCarla, ninera_nombre: 'Carla Ejemplo' });
  await page.evaluate(() => abrirModalSitForm());
  await expect(page.locator('#sit-ninera')).toBeVisible();
  expect(await page.evaluate(() => findNinera('Ana Ficticia'))).toBeNull();
  verificarLimpio(e);
});
