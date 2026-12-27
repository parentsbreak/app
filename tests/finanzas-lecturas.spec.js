// Finanzas con una lectura que falla (26/12/2026): nunca un total o un período equivocado sin aviso. Antes, si
// fallaban los sittings de los gastos extra, esos gastos desaparecían de Por cobrar y Por pagar. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio } = require('./support/app');
const { datosBase } = require('./support/datos');

const RUIDO = { ignorar: [/Failed to load resource|\[Supabase\]/] };
const cobrar = page => page.locator('#fin-porcobrar-wrap');
const pagar = page => page.locator('#fin-porpagar-wrap');

function datosConGasto(extra = {}) {
  const d = datosBase();
  const s = d.sittings_traslados.find(x => x.fecha < '2026-10-04' && x.familia_id);
  d.gastos_extra = [{ id: '90000000-0000-4000-8000-000000000001', sitting_id: s.id, concepto: 'Taxi inventado', monto: 777, pagado_por: 'ninera',
    cobrado: false, reintegrado: false, absorbe_pb: false, comprobante: 'x.jpg', ...extra }];
  return d;
}
// Hace fallar las lecturas que cumplan `re` hasta que se llame a la función que devuelve.
async function fallarLecturas(page, re) {
  let falla = true;
  await page.route(re, r => falla && r.request().method() === 'GET' ? r.fulfill({ status: 500, json: { message: 'falla simulada' } }) : r.fallback());
  return () => { falla = false; };
}

for (const [que, re] of [
  ['los sittings de los gastos extra', /\/rest\/v1\/sittings_traslados\?.*[?&]id=in/],
  ['los gastos extra', /\/rest\/v1\/gastos_extra\?.*pagado_por=/],
  ['las familias', /\/rest\/v1\/familias\?/],
  ['las niñeras', /\/rest\/v1\/ninieras\?/],
  ['los saldos a favor', /\/rest\/v1\/ajustes_saldo\?/],
  ['las colocaciones', /\/rest\/v1\/intermediaciones_enrique\?.*cobrado=eq.false/],
  ['los eventos', /\/rest\/v1\/intermediaciones_eventos\?.*cobrado=eq.false/],
  ['los fijos', /\/rest\/v1\/asignaciones\?/],
]) {
  test(`si fallan ${que}: error y Reintentar en las dos listas, sin totales; al reintentar vuelven completas`, async ({ page }) => {
    const e = await abrirApp(page, { datos: datosConGasto() });
    const arreglar = await fallarLecturas(page, re);
    await irAModulo(page, 'finanzas');
    for (const lista of [cobrar(page), pagar(page)]) {
      await expect(lista).toContainText('probá de nuevo y avisale a Diego si sigue pasando');
      await expect(lista).not.toContainText('$');
    }
    arreglar();
    await cobrar(page).locator('button', { hasText: 'Reintentar' }).click();
    await expect(cobrar(page)).toContainText('gastos $777');
    await expect(pagar(page)).toContainText('gastos $777');
    await esperarQuieta(page);
    verificarLimpio(e, RUIDO);
  });
}

test('si fallan los fijos, el resumen del mes tampoco muestra cifras', async ({ page }) => {
  const e = await abrirApp(page);
  await fallarLecturas(page, /\/rest\/v1\/asignaciones\?/);
  await irAModulo(page, 'finanzas');
  await expect(page.locator('#fin-movs')).toContainText('probá de nuevo y avisale a Diego si sigue pasando');
  await expect(page.locator('#fin-resultado')).toHaveCount(0);
  verificarLimpio(e, RUIDO);
});

test('si fallan los gastos que absorbe Parents Break, el resultado avisa que puede ser menor', async ({ page }) => {
  const d = datosBase();
  const s = d.sittings_traslados.find(x => x.fecha.startsWith('2026-10') && x.fecha <= '2026-10-04');
  const e = await abrirApp(page, { datos: { ...d, gastos_extra: datosConGasto({ sitting_id: s.id, absorbe_pb: true }).gastos_extra } });
  const arreglar = await fallarLecturas(page, /\/rest\/v1\/gastos_extra\?.*absorbe_pb=/);
  await irAModulo(page, 'finanzas');
  const aviso = page.locator('#fin-absorbidos-error');
  await expect(aviso).toContainText('El resultado puede ser menor.');
  arreglar();
  await aviso.locator('button', { hasText: 'Reintentar' }).click();
  await expect(aviso).toHaveCount(0);
  await expect(page.locator('.fin-resultado')).toContainText('gastos extra que absorbe Parents Break $777');
  verificarLimpio(e, RUIDO);
});
