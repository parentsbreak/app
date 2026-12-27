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
    const propio = new TypeError('de un archivo'); propio.stack = 'TypeError\n    at f (http://localhost/js/agenda.js?v=1a2b3c4d:77:5)';
    Promise.reject(propio);
  });
  await expect.poll(() => e.erroresRegistrados.map(x => x.p_mensaje).sort().join(' | ')).toMatch(/already been declared.*de un archivo.*no es una función/);
  expect(e.erroresRegistrados.every(x => x.p_tipo === 'pantalla')).toBe(true);
  expect(e.erroresRegistrados.some(x => /^\/js\/comun\.js:\d+$/.test(x.p_donde))).toBe(true);
  await expect.poll(() => e.erroresRegistrados.map(x => x.p_donde)).toContain('/js/agenda.js:77');
});

test('no se anota lo esperado: sin conexión, lo que la pantalla ya explica, sesión vencida, topes, extensiones', async ({ page }) => {
  const e = await abrirApp(page);
  for (const falla of ['red', { status: 400, code: 'P0001', message: 'ya_cerrado' }, { status: 401, code: 'PGRST301', message: 'JWT expired' },
    { status: 406, code: 'PGRST116', message: 'The result contains 0 rows' }, { status: 429, message: 'tope' }]) {
    e.fallar = ({ tabla }) => tabla === 'familias' && falla;
    await leer(page, 'sb', 'familias');
  }
  await page.evaluate(() => {
    Promise.reject(new Error('Failed to fetch'));
    window.dispatchEvent(new ErrorEvent('error', { filename: 'chrome-extension://abc/x.js', lineno: 1, message: 'ajeno' }));
  });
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

test('no salen nombres: ni el del archivo que se sube ni el dato citado en el mensaje', async ({ page }) => {
  const e = await abrirApp(page);
  await page.route('**/storage/v1/object/**', r => r.fulfill({ status: 400, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"message":"muy grande"}' }));
  await page.evaluate(async () => {
    await sb.storage.from('ninieras-fotos').upload('ninera-1-Ana_Ficticia.jpg', new Blob(['x']));
    await registrarError('pantalla', 'x', null, `Unexpected token 'A', "Ana "Fic" Ficticia"... is not valid JSON`);
    await registrarError('base', 'x', null, 'invalid input value for enum estado: "Ana Ficticia"');
    await registrarError('base', 'x', null, 'null value in column "nombre" violates');
  });
  await expect.poll(() => e.erroresRegistrados.length).toBe(4);
  expect(JSON.stringify(e.erroresRegistrados)).not.toContain('Ficticia');
  expect(e.erroresRegistrados.map(x => x.p_donde)).toContain('POST object/ninieras-fotos');
  expect(e.erroresRegistrados.map(x => x.p_mensaje)).toContain('null value in column "nombre" violates');
});

// Recién publicada: comun.js viejo en la caché del celular (10 minutos en GitHub Pages) con el resto nuevo.
for (const [puerta, abrir] of [['panel', abrirApp], ['app de niñeras', abrirAppNinera]]) {
  test(`${puerta}: con el comun.js anterior en caché abre igual`, async ({ page }) => {
    await page.route('**/js/comun.js*', async r => {
      const resp = await r.fetch();
      const viejo = (await resp.text()).replace('async function fetchConRegistro(', 'async function yaNoEsta1(').replace('function iniciarRegistroErrores(', 'function yaNoEsta2(');
      await r.fulfill({ response: resp, body: viejo });
    });
    const e = await abrir(page);
    await expect(page.locator('#app')).not.toContainText('Cargando');
    verificarLimpio(e);
  });
}

test('la campanita del panel no muestra los avisos de errores', async ({ page }) => {
  const aviso = (id, tipo, titulo) => ({ id, clave: id, tipo, titulo, cuerpo: 'x', url: './', datos: {}, para_admin: 'prueba@ejemplo.test', para_ninera_id: null, creado_en: '2026-10-04T14:00:00Z' });
  const datos = require('./support/datos').datosBase();
  datos.avisos.push(aviso('94000000-0000-4000-8000-0000000000e1', 'errores', 'Error en el panel'), aviso('94000000-0000-4000-8000-0000000000e2', 'pedidos', 'Una puede'));
  const e = await abrirApp(page, { datos });
  const titulos = await page.evaluate(async () => { await cargarNotificaciones(); return JSON.stringify(notifItems); });
  expect(titulos).toContain('Una puede');
  expect(titulos).not.toContain('Error en el panel');
  verificarLimpio(e);
});
