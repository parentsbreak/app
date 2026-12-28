// App de madres: "Mi familia" (28/12/2026). Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, abrirAppFamilia, irAModulo, verificarLimpio } = require('./support/app');
const { ID } = require('./support/datos');

const RUIDO = { ignorar: [/Failed to load resource|\[familia_|\[Supabase\]/] };
const boton = (page, name) => page.getByRole('button', { name });
async function abrir(page, opciones = {}) {
  const e = await abrirAppFamilia(page, opciones);
  await boton(page, /^Mi familia/).click();
  await expect(page.locator('h1')).toHaveText('Mi familia');
  return e;
}
const guardar = page => boton(page, 'Guardar').click();

test('muestra los chicos, la casa y quién entra; carga la salud y queda', async ({ page }) => {
  const e = await abrir(page);
  for (const t of ['Juana', '3 años', 'Calle Inventada 1234', 'Vos y Martín']) await expect(page.locator('main')).toContainText(t);
  await expect(boton(page, /^Salud/)).toContainText('Sin completar');
  await boton(page, /^Salud/).click();
  await page.getByLabel(/^Alergias/).fill('  Maní <b>  ');
  await guardar(page);
  await expect(page.locator('h1')).toHaveText('Mi familia');
  await expect(page.locator('.toast')).toContainText('La niñera lo va a ver');
  await expect(boton(page, /^Salud/)).toContainText('1 de 3 datos');
  expect(e.fichaFamilia.datos).toEqual({ alergias: 'Maní <b>' });
  await boton(page, /^Salud/).click();
  await expect(page.getByLabel(/^Alergias/)).toHaveValue('Maní <b>');
  await page.goBack();
  await page.goBack();
  await expect(boton(page, 'Pedir una niñera')).toBeVisible();
  verificarLimpio(e);
});

test('manda solo lo que cambió, y sin cambios no manda nada', async ({ page }) => {
  const e = await abrir(page, { ficha: { datos: { alergias: 'Maní', salud: 'Bien' } } });
  const mandados = [], real = e.rpc.familia_guardar_ficha;
  e.rpc.familia_guardar_ficha = a => { mandados.push(a); return real(a); };
  await boton(page, /^Salud/).click();
  await page.getByLabel(/^Alergias/).fill('Otra');
  await page.getByLabel(/^Alergias/).fill('Maní');
  await guardar(page);
  await boton(page, /^Salud/).click();
  await page.getByLabel(/^Problemas de salud/).fill('');
  await page.evaluate(() => { const b = document.getElementById('ficha-guardar'); b.click(); b.click(); });
  await expect(boton(page, /^Salud/)).toContainText('1 de 3 datos');
  expect(mandados).toEqual([{ p_cambios: { salud: '' }, p_antes: { salud: 'Bien' } }]);
  verificarLimpio(e);
});

test('si se corta no se pierde lo escrito, ni al volver ni al recargar', async ({ page }) => {
  const e = await abrir(page);
  e.fallar = ({ tabla }) => tabla === 'rpc/familia_guardar_ficha' && 'red';
  await boton(page, /^Contactos/).click();
  await page.getByLabel('Mutualista o prestador de salud').fill('Mutualista Inventada');
  await guardar(page);
  await expect(page.locator('#ficha-error')).toContainText('No se guardó. Revisá tu conexión');
  await page.goBack();
  await expect(boton(page, /^Contactos/)).toContainText('cambios sin guardar');
  await boton(page, /^Contactos/).click();
  await page.reload();
  await expect(page.getByLabel('Mutualista o prestador de salud')).toHaveValue('Mutualista Inventada');
  e.fallar = null;
  await guardar(page);
  await expect(boton(page, /^Contactos/)).toContainText('1 de 5 datos');
  expect(await page.evaluate(() => sessionStorage.getItem('pb-familia-ficha'))).toBeNull();
  verificarLimpio(e, RUIDO);
});

test('si el otro adulto lo cambió, lo muestra y no lo pisa sin que ella lo vea', async ({ page }) => {
  const e = await abrir(page, { ficha: { datos: { alergias: 'Maní' } } });
  await boton(page, /^Salud/).click();
  e.fichaFamilia.datos.alergias = 'Maní y nueces';
  await page.getByLabel(/^Alergias/).fill('Ninguna');
  await guardar(page);
  await expect(page.locator('#ficha-error')).toContainText('alguien de tu familia cambió algo');
  await expect(page.locator('main')).toContainText('Ahora dice: Maní y nueces');
  await expect(page.getByLabel(/^Alergias/)).toHaveValue('Ninguna');
  expect(e.fichaFamilia.datos.alergias).toBe('Maní y nueces');
  await guardar(page);
  await expect(page.locator('h1')).toHaveText('Mi familia');
  expect(e.fichaFamilia.datos.alergias).toBe('Ninguna');
  verificarLimpio(e, RUIDO);
});

test('si no se pudo leer, Reintentar; dada de baja, afuera; al cerrar sesión no queda nada', async ({ page }) => {
  const e = await abrirAppFamilia(page);
  e.fallar = ({ tabla }) => tabla === 'rpc/familia_ficha' && { status: 500, message: 'boom' };
  await boton(page, /^Mi familia/).click();
  await expect(page.locator('h1')).toHaveText('No pudimos abrir Mi familia');
  await expect(page.locator('body')).not.toContainText('boom');
  e.fallar = null;
  await boton(page, 'Reintentar').click();
  await boton(page, /^Salud/).click();
  await page.getByLabel(/^Alergias/).fill('Maní');
  e.familiaActiva = false;
  await guardar(page);
  await boton(page, 'Cerrar sesión').click();
  await expect(boton(page, 'Entrar')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('pb-familia-ficha'))).toBeNull();
  verificarLimpio(e, RUIDO);
});

for (const [ancho, alto] of [[375, 667], [390, 844], [768, 1024], [1280, 900]]) test(`entra en la pantalla: ${ancho}`, async ({ page }) => {
  await page.setViewportSize({ width: ancho, height: alto });
  const largo = 'Inventada'.repeat(20);
  const e = await abrir(page, { ficha: { direccion: largo, datos: { alergias: largo, retira: largo }, adultos: [{ nombre: 'Lucía', yo: true, entro: true }] } });
  const entra = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(await entra()).toBe(true);
  for (const g of [/^Contactos/, /^Salud/, /^Rutina/]) {
    await boton(page, g).click();
    await expect(boton(page, 'Guardar')).toBeVisible();
    expect(await entra()).toBe(true);
    const chicos = await page.locator('main input, main textarea, main button').evaluateAll(l => l.filter(x => x.getBoundingClientRect().height < 44).length);
    expect(chicos).toBe(0);
    await page.goBack();
  }
  verificarLimpio(e);
});

test('en el panel se ve lo que cargó la familia y se copia; si no se pudo leer lo dice', async ({ page }) => {
  const e = await abrirApp(page, { datos: { fichas_familia: [], familia_fichas: [{ familia_id: ID.fUno, datos: { alergias: 'Maní <b>', salud: '' }, actualizada_en: '2026-10-03T15:00:00Z' }] } });
  await irAModulo(page, 'familias');
  await page.evaluate(id => abrirFichaCuandoCargue('familia', id), ID.fUno);
  const caja = page.locator('#fam-fichas');
  await expect(caja).toContainText('La cargó la familia en su app. Último cambio, el 03/10/2026.');
  await expect(caja).toContainText('Maní <b>');
  await expect(caja.getByRole('button', { name: 'Copiar para la próxima niñera' })).toHaveCount(1);
  await page.route('**/rest/v1/familia_fichas*', r => r.fulfill({ status: 400, json: { code: 'XX000', message: 'boom' } }));
  await page.evaluate(id => pintarFichasFamilia(id), ID.fUno);
  await expect(caja).toContainText('No se pudo leer lo que cargó la familia');
  verificarLimpio(e, RUIDO);
});
