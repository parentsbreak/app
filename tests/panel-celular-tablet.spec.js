// El panel en celular (375 px) y en tablet (768 y 1024 px): nada se corta, se pisa ni se sale del margen
// (26/12/2026). Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio } = require('./support/app');

const tam = (width, height) => ({ viewport: { width, height } });
// Elementos con texto o campos que terminan más a la derecha que `contenedor` (menos su margen).
const seSalen = (page, contenedor) => page.evaluate(sel => {
  const c = document.querySelector(sel), b = c.getBoundingClientRect();
  const tope = b.right - parseFloat(getComputedStyle(c).paddingRight) + 1;
  return [...c.querySelectorAll('input, select, button, a, span, b, label')]
    .filter(e => e.offsetParent && !e.classList.contains('modalclose') && e.getBoundingClientRect().right > tope && getComputedStyle(e).position !== 'absolute')
    .map(e => `${e.tagName} ${e.id || e.textContent.trim().slice(0, 30)}`);
}, contenedor);

test.describe('tablet vertical, 768 px', () => {
  test.use(tam(768, 1024));

  test('Agenda: los siete días en lista, con el cobro y el pago enteros', async ({ page }) => {
    const e = await abrirApp(page);
    await irAModulo(page, 'agenda');
    await expect(page.locator('#modcontent')).toContainText('Cobro');
    const montos = page.locator('#modcontent span', { hasText: /^(Cobro|Pago) / });
    expect(await montos.count()).toBeGreaterThan(0);
    expect(await montos.evaluateAll(xs => xs.filter(x => x.getClientRects().length > 1 || x.scrollWidth > x.parentElement.clientWidth).length)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    verificarLimpio(e);
  });

  for (const modulo of ['rrhh', 'ninieras', 'familias']) {
    test(`${modulo}: el nombre entra en un renglón`, async ({ page }) => {
      const e = await abrirApp(page);
      await irAModulo(page, modulo);
      const nombres = page.locator('.person-row .name');
      await expect(nombres.first()).toBeVisible();
      expect(await nombres.evaluateAll(xs => xs.filter(x => x.offsetHeight > 30).map(x => x.textContent.trim()))).toEqual([]);
      verificarLimpio(e);
    });
  }
});

test('compu, 1280 px: la Agenda sigue en columnas', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await abrirApp(page);
  await irAModulo(page, 'agenda');
  expect(await page.evaluate(() => agendaEnLista())).toBe(false);
  await expect(page.locator('#modcontent [style*="repeat(7"]')).toBeVisible();
});

test.describe('celular, 375 px', () => {
  test.use(tam(375, 667));

  test('el menú cerrado no deja sombra en el borde; abierto sí', async ({ page }) => {
    await abrirApp(page);
    const sombra = () => page.locator('.sidebar').evaluate(x => getComputedStyle(x).boxShadow);
    expect(await sombra()).toBe('none');
    await page.locator('.sidebar').evaluate(x => x.classList.add('open'));
    expect(await sombra()).not.toBe('none');
  });

  test('Entrevista y "Pegar WhatsApp": los campos miden 16 px (si no, el iPhone hace zoom)', async ({ page }) => {
    await abrirApp(page);
    await irAModulo(page, 'rrhh');
    await page.evaluate(async () => { await agendarDesdeIntake(0); });
    await esperarQuieta(page);
    const chicos = sel => page.locator(sel).evaluateAll(xs => xs.filter(x => x.offsetParent && parseFloat(getComputedStyle(x).fontSize) < 16).map(x => x.id));
    expect(await page.locator('.fichadl-row textarea').count()).toBeGreaterThan(0);
    expect(await chicos('#modcontent textarea, #modcontent input:not([type=checkbox]), #modcontent select')).toEqual([]);
    await irAModulo(page, 'agenda');
    await page.getByRole('button', { name: 'Pegar WhatsApp' }).click();
    await expect(page.locator('#pedido-texto')).toBeVisible();
    expect(await chicos('#pedido-texto')).toEqual([]);
  });

  test('Intermediaciones: los campos de la niñera del evento no se salen', async ({ page }) => {
    await abrirApp(page);
    await irAModulo(page, 'intermediaciones');
    await page.evaluate(() => abrirFormInterEvento());
    await expect(page.locator('#inter-evento-filas input').first()).toBeVisible();
    expect(await seSalen(page, '#editmodal .confirmbox')).toEqual([]);
  });

  test('"Pedir la temporada de Punta": el link entra en el recuadro', async ({ page }) => {
    await abrirApp(page);
    await irAModulo(page, 'ninieras');
    await page.evaluate(() => abrirRecordatorioTemporada());
    const caja = page.locator('#editmodal div[style*="pre-wrap"]');
    await expect(caja).toBeVisible();
    expect(await caja.evaluate(x => x.scrollWidth <= x.clientWidth)).toBe(true);
  });

  test('Juguetes: los filtros usan todo el ancho', async ({ page }) => {
    await abrirApp(page);
    await irAModulo(page, 'juguetes');
    const ancho = await page.locator('#jug-filt-texto').evaluate(x => x.offsetWidth);
    expect(ancho).toBeGreaterThan(280);
  });
});
