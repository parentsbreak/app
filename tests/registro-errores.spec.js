// Registro de errores (27/12/2026): lo que falla en el celular de una usuaria queda anotado en la base.
// La regla de la base (quién puede, datos tachados, topes, aviso) está en supabase/pruebas/registro_errores.sql.
const { test, expect } = require('@playwright/test');
const { abrirApp, abrirAppNinera, verificarLimpio } = require('./support/app');

const leer = (page, cliente, tabla) => page.evaluate(([c, t]) => (c === 'sb' ? sb : sbn).from(t).insert({ nombre: 'Prueba' }).then(r => r.error?.message), [cliente, tabla]);
const conConsolaRoja = { ignorar: [/Failed to load resource|consola:|excepción:/] };

test('un rechazo de la base se anota una vez, y la app recibe el mismo error de siempre', async ({ page }) => {
  const e = await abrirApp(page);
  e.fallar = ({ tabla }) => tabla === 'familias' && { status: 400, code: '23502', message: 'null value in column "x"' };
  expect(await leer(page, 'sb', 'familias')).toBe('null value in column "x"');
  await leer(page, 'sb', 'familias');
  await expect.poll(() => e.erroresRegistrados.length).toBe(1);
  await page.waitForTimeout(200);
  expect(e.erroresRegistrados).toEqual([{ p_puerta: 'panel', p_tipo: 'base', p_donde: 'POST familias', p_codigo: '23502',
    p_mensaje: 'null value in column "x"', p_pantalla: 'hoy', p_dispositivo: expect.stringContaining('Mozilla') }]);
  verificarLimpio(e, conConsolaRoja);
});

test('un error de JavaScript y una promesa sin atrapar se anotan con el archivo', async ({ page }) => {
  const e = await abrirApp(page);
  await page.evaluate(() => {
    const s = document.createElement('script'); s.src = 'js/comun.js?falla'; // vuelve a declarar constantes: error real de un archivo
    document.head.appendChild(s);
    Promise.reject(new TypeError('no es una función'));
  });
  await expect.poll(() => e.erroresRegistrados.map(x => x.p_mensaje).sort().join(' | ')).toMatch(/already been declared.*no es una función/);
  expect(e.erroresRegistrados.every(x => x.p_tipo === 'pantalla')).toBe(true);
  expect(e.erroresRegistrados.some(x => /^\/js\/comun\.js:\d+$/.test(x.p_donde))).toBe(true);
});

test('no se anota lo esperado: sin conexión, reglas que explica la base, sesión vencida', async ({ page }) => {
  const e = await abrirApp(page);
  for (const falla of ['red', { status: 400, code: 'P0001', message: 'ya_cerrado' }, { status: 401, code: 'PGRST301', message: 'JWT expired' }]) {
    e.fallar = ({ tabla }) => tabla === 'familias' && falla;
    await leer(page, 'sb', 'familias');
  }
  await page.evaluate(() => { Promise.reject(new Error('Failed to fetch')); });
  await page.waitForTimeout(300);
  expect(e.erroresRegistrados).toEqual([]);
});

test('base sin migrar: no se nota y no entra en un loop', async ({ page }) => {
  const e = await abrirApp(page);
  e.registroCaido = true;
  e.fallar = ({ tabla }) => tabla === 'familias' && { status: 500, message: 'se cayó' };
  await leer(page, 'sb', 'familias');
  await page.waitForTimeout(300);
  expect(e.erroresRegistrados).toHaveLength(1);
  await expect(page.locator('.toast')).toHaveCount(0);
});

test('como mucho veinte por carga', async ({ page }) => {
  const e = await abrirApp(page);
  await page.evaluate(async () => { for (let i = 0; i < 40; i++) await registrarError('pantalla', 'x', null, 'falla ' + i); });
  expect(e.erroresRegistrados).toHaveLength(20);
});

test('app de niñeras: anota con su puerta y su pantalla, sin ids', async ({ page }) => {
  const e = await abrirAppNinera(page);
  await page.evaluate(() => { history.replaceState(null, '', '#pedido/abc-123'); return registrarError('pantalla', '/ninera/js/x.js:1', null, 'algo'); });
  expect(e.erroresRegistrados.at(-1)).toMatchObject({ p_puerta: 'ninera', p_pantalla: '#pedido' });
  verificarLimpio(e, conConsolaRoja);
});

test('sin sesión no se manda nada', async ({ page }) => {
  const e = await abrirApp(page, { sesion: false });
  await page.evaluate(() => registrarError('pantalla', 'x', null, 'falla'));
  expect(e.erroresRegistrados).toEqual([]);
});

test('la campanita del panel no muestra los avisos de errores', async ({ page }) => {
  const e = await abrirApp(page);
  const pedido = page.waitForRequest(r => r.url().includes('/rest/v1/avisos?'));
  await page.evaluate(() => { cargarNotificaciones(); });
  expect(new URL((await pedido).url()).searchParams.get('tipo')).toBe('neq.errores');
  verificarLimpio(e);
});
