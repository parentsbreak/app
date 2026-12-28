// El panel en el celular (28/12/2026): Sittings en fichas que entran enteras, botones que se pueden tocar y Hoy con lo
// que hay que resolver a la vista. Datos inventados; hoy es domingo 04/10/2026.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio } = require('./support/app');

const bajos = (page, sel) => page.locator(sel).evaluateAll(xs => xs.filter(x => x.offsetParent && x.getBoundingClientRect().height < (x.classList.contains('mes-chip') ? 38 : 40)).map(x => `${x.className} "${x.textContent.trim().slice(0, 20)}"`));
const afuera = (page, sel) => page.locator(sel).evaluateAll(xs => xs.filter(x => x.offsetParent && (x.getBoundingClientRect().right > innerWidth || x.getBoundingClientRect().left < 0)).map(x => x.textContent.trim().slice(0, 30)));

for (const ancho of [375, 390, 768, 1024]) {
  test(`Sittings a ${ancho} px: familia, niñera, montos y botones, todo a la vista`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    const e = await abrirApp(page);
    await irAModulo(page, 'sittings');
    await page.evaluate(async () => { sitMes = '2026-09'; await cargarSitLista(); });
    await esperarQuieta(page);
    for (const lista of ['#sit-list-wrap', '#sithist-lista']) {
      const fila = page.locator(`${lista} .fichas tbody tr`, { hasText: 'Familia Prueba Dos' }).first();
      await expect(fila).toContainText('Bruno Inventado');
      await expect(fila).toContainText('$450');
      expect(await afuera(page, `${lista} .fichas td, ${lista} .fichas button`)).toEqual([]);
      expect(await page.locator(`${lista} .tablewrap`).evaluate(x => x.scrollWidth <= x.clientWidth)).toBe(true);
    }
    await page.locator('#sit-list-wrap .fichas tbody tr').first().getByRole('button', { name: 'Editar' }).click();
    await expect(page.locator('#editmodal')).toContainText('Editar registro');
    verificarLimpio(e);
  });
}

test('compu: Sittings sigue siendo una tabla', async ({ page }) => {
  await abrirApp(page);
  await irAModulo(page, 'sittings');
  await expect(page.locator('#sithist-lista .fichas thead')).toBeVisible();
  expect(await page.locator('#sithist-lista .fichas tbody tr').first().evaluate(x => getComputedStyle(x).display)).toBe('table-row');
});

test.describe('390 px', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const modulo of ['hoy', 'agenda', 'rrhh', 'ninieras', 'familias', 'sittings', 'finanzas', 'marketing']) {
    test(`${modulo}: los botones se pueden tocar`, async ({ page }) => {
      const e = await abrirApp(page);
      if (modulo !== 'hoy') await irAModulo(page, modulo);
      expect(await bajos(page, '#modcontent .smallbtn, #modcontent .pillbtn, #modcontent .mes-chip, #modcontent .pcard-delete, #modcontent .mesnav button')).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      verificarLimpio(e);
    });
  }

  test('Hoy: los números en un renglón y "Sin registrar" en la primera pantalla; el gráfico, al final', async ({ page }) => {
    const e = await abrirApp(page);
    const y = sel => page.locator(sel).first().evaluate(x => x.getBoundingClientRect().top);
    const tops = await page.locator('.statcard').evaluateAll(xs => xs.map(x => Math.round(x.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    expect(await y('.pendbanner')).toBeLessThan(400);
    expect(await y('.dash-grafico')).toBeGreaterThan(await y('#agenda'));
    verificarLimpio(e);
  });

  test('Agenda: un sitting cargado dice qué niñera va', async ({ page }) => {
    const e = await abrirApp(page);
    await irAModulo(page, 'agenda');
    const fila = page.locator('#agenda-grid-wrap [onclick*="reg:"]', { hasText: '18:00' }).first();
    await expect(fila).toContainText('Ana');
    await expect(fila).toContainText('Pocitos');
    verificarLimpio(e);
  });

  test('eliminar una familia está lejos de "Editar"', async ({ page }) => {
    await abrirApp(page);
    await irAModulo(page, 'familias');
    const fila = page.locator('.person-row').first();
    const tacho = await fila.locator('.pcard-delete').boundingBox(), editar = await fila.getByRole('button', { name: 'Editar', exact: true }).boundingBox();
    expect(tacho.y + tacho.height).toBeLessThanOrEqual(editar.y);
  });

  test('Hoy: si un número no se pudo leer, lo dice', async ({ page }) => {
    await abrirApp(page);
    await irAModulo(page, 'agenda');
    await page.route(/\/rest\/v1\/ninieras\?/, r => r.fulfill({ status: 500, json: { message: 'falla simulada' } }));
    await page.evaluate(() => setModulo(null));
    await expect(page.locator('#trend-ninieras')).toBeVisible();
    await expect(page.locator('#trend-ninieras')).toHaveText('No se pudo leer');
    await expect(page.locator('#trend-familias')).toBeHidden();
  });
});

test.describe('375 px', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('Niñeras: los botones de cada fila entran en un renglón', async ({ page }) => {
    await abrirApp(page);
    await irAModulo(page, 'ninieras');
    const botones = page.locator('.person-row', { hasText: 'Dar de baja' }).first().locator('.rowbtns .smallbtn');
    expect(await botones.count()).toBeGreaterThan(2);
    expect(new Set(await botones.evaluateAll(xs => xs.map(x => Math.round(x.getBoundingClientRect().top)))).size).toBe(1);
  });

  test('ficha de la familia: el nombre no se parte en pedacitos', async ({ page }) => {
    const datos = structuredClone(require('./support/datos').datosBase());
    datos.familias[0].nombre = 'Familia Inventada Larreta';
    await abrirApp(page, { datos });
    await irAModulo(page, 'familias');
    await page.evaluate(id => verFamilia(id), datos.familias[0].id);
    const alto = await page.locator('#editmodal h2').first().evaluate(x => x.getBoundingClientRect().height / parseFloat(getComputedStyle(x).fontSize));
    expect(alto).toBeLessThan(3);
  });
});
