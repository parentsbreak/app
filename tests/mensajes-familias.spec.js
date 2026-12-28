// Los mensajes de las familias en el panel (28/12/2026): Hoy, la campanita, el push y la ficha. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, verificarLimpio } = require('./support/app');
const { ID } = require('./support/datos');

const RUIDO = { ignorar: [/Failed to load resource|\[Supabase\]/] };
const m = (id, cambios = {}) => ({ id, familia_id: ID.fUno, de: 'familia', autor: 'Lucía', texto: `Texto ${id}`, creado_en: '2026-10-04T14:00:00Z', leido_admin_en: null, leido_familia_en: null, familias: { nombre: 'Familia Prueba Uno' }, ...cambios });
const abrir = (page, filas, opciones = {}) => abrirApp(page, { ...opciones, datos: { familia_mensajes: filas, familia_cuentas: [], ...opciones.datos } });
const hoy = page => page.locator('#dash-chat-familias');
const globos = page => page.locator('#fammsj-hilo .chatf-msg');

test('en Hoy se ve quién escribió; al abrirla se lee, se marca y sale de Hoy', async ({ page }) => {
  const e = await abrir(page, [m('m1'), m('m2', { texto: 'Hola <i>x</i>', creado_en: '2026-10-04T14:05:00Z' }), m('m0', { de: 'admin', autor: 'Paula Prueba', texto: 'Anterior', creado_en: '2026-10-03T14:00:00Z' })]);
  await expect(hoy(page)).toContainText('Lucía: Hola <i>x</i>');
  await expect(hoy(page).locator('.chat-hoy-cant')).toHaveText('2');
  await hoy(page).getByRole('button').click();
  await expect(page.locator('#fammsj-titulo')).toHaveText('Mensajes con Familia Prueba Uno');
  await expect(globos(page)).toHaveCount(3);
  await expect(globos(page).first()).toContainText('Anterior');
  await expect(hoy(page)).toBeEmpty();
  expect(e.db.familia_mensajes.filter(x => x.de === 'familia').every(x => x.leido_admin_en)).toBe(true);
  verificarLimpio(e);
});

test('contesta: manda solo familia, autor y texto, y doble toque es uno', async ({ page }) => {
  const e = await abrir(page, [m('m1')]);
  await hoy(page).getByRole('button').click();
  await page.locator('#fammsj-texto').fill('  Va Ana  ');
  await page.locator('#editmodal').getByRole('button', { name: 'Enviar' }).dblclick();
  await expect(globos(page)).toHaveCount(2);
  const altas = e.escrituras.filter(w => w.tabla === 'familia_mensajes' && w.metodo === 'POST');
  expect(altas).toHaveLength(1);
  expect([].concat(altas[0].cuerpo)[0]).toEqual({ familia_id: ID.fUno, autor: expect.any(String), texto: 'Va Ana' });
  verificarLimpio(e);
});

test('si no se manda, avisa y lo escrito vuelve; cerrada la conversación, queda guardado', async ({ page }) => {
  const e = await abrir(page, [m('m1')]);
  await hoy(page).getByRole('button').click();
  e.fallar = p => p.tabla === 'familia_mensajes' && p.metodo === 'POST' ? { status: 500, message: 'boom' } : undefined;
  await page.locator('#fammsj-texto').fill('Va Ana');
  await page.locator('#editmodal').getByRole('button', { name: 'Enviar' }).click();
  await expect(page.locator('.toast.bad')).toContainText('No se pudo enviar el mensaje');
  await expect(page.locator('#fammsj-texto')).toHaveValue('Va Ana');
  await expect(globos(page)).toHaveCount(1);
  await page.evaluate(id => { cerrarModal(); return abrirMensajesFamilia(id); }, ID.fUno);
  await expect(page.locator('#fammsj-texto')).toHaveValue('Va Ana');
  verificarLimpio(e, RUIDO);
});

test('uno que llega con la conversación abierta se suma sin tocar lo que se escribe', async ({ page }) => {
  const e = await abrir(page, [m('m1')]);
  await hoy(page).getByRole('button').click();
  await expect(globos(page)).toHaveCount(1);
  await page.locator('#fammsj-texto').fill('A medio');
  await page.evaluate(f => { sumarMensajesFam(mensajesFamAbiertos, [f]); sumarMensajesFam(mensajesFamAbiertos, [f]); }, m('m2', { creado_en: '2026-10-04T14:09:00Z' }));
  await expect(globos(page)).toHaveCount(2);
  await expect(page.locator('#fammsj-texto')).toHaveValue('A medio');
  verificarLimpio(e);
});

test('si la relectura al volver falla queda lo que estaba; si no carga al abrir, Reintentar anda', async ({ page }) => {
  const e = await abrir(page, [m('m1')]);
  await hoy(page).getByRole('button').click();
  await expect(globos(page)).toHaveCount(1);
  const ruta = '**/rest/v1/familia_mensajes*';
  await page.route(ruta, r => r.fulfill({ status: 400, json: { code: 'XX000', message: 'boom' } }));
  await page.evaluate(() => cargarMensajesFam(mensajesFamAbiertos));
  await expect(globos(page)).toHaveCount(1);
  await page.evaluate(id => abrirMensajesFamilia(id), ID.fUno);
  await expect(page.locator('#fammsj-hilo')).toContainText('No se pudieron leer los mensajes');
  await page.unroute(ruta);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(globos(page)).toHaveCount(1);
  verificarLimpio(e, RUIDO);
});

test('la campanita y el push abren la conversación; uno ya leído no aparece', async ({ page }) => {
  const aviso = (id, mensaje) => ({ id, clave: id, para_ninera_id: null, para_admin: 'todas', tipo: 'chat_familia', titulo: 'Familia Prueba Uno', cuerpo: `Lucía: ${mensaje}`, url: `?ir=familias&mensajes=${ID.fUno}`,
    datos: { mensaje_id: mensaje, familia_id: ID.fUno }, creado_en: '2026-10-04T14:00:00Z', leido_en: null });
  const e = await abrir(page, [m('m1'), m('m2', { leido_admin_en: '2026-10-04T14:01:00Z' })], { ruta: `/?ir=familias&mensajes=${ID.fUno}`, datos: { avisos: [aviso('a1', 'm1'), aviso('a2', 'm2')] } });
  await expect(globos(page)).toHaveCount(2);
  const items = await page.evaluate(async () => (await itemsAvisosAdmin(await sb.from('avisos').select('*'))).map(i => [i.destino, i.abrirMensajes]));
  expect(items.length).toBeLessThanOrEqual(1);
  verificarLimpio(e);
});

test('la ficha ofrece los mensajes solo si la familia ya entra a la app', async ({ page }) => {
  const cuenta = { id: 'c1', familia_id: ID.fUno, nombre: 'Lucía', celular: '59899000001', activa: true, user_id: 'u1' };
  const e = await abrir(page, [], { datos: { familia_cuentas: [cuenta, { ...cuenta, id: 'c2', familia_id: ID.fDos, user_id: null }] } });
  await irAModulo(page, 'familias');
  await page.evaluate(id => abrirFichaCuandoCargue('familia', id), ID.fDos);
  await expect(page.locator('#editmodal h2').first()).toBeVisible();
  await expect(page.locator('#fam-app')).toContainText('Sin invitar');
  await expect(page.getByRole('button', { name: 'Mensajes de la app' })).toHaveCount(0);
  await page.evaluate(id => verFamilia(id), ID.fUno);
  await page.getByRole('button', { name: 'Mensajes de la app' }).click();
  await expect(page.locator('#fammsj-hilo')).toContainText('Todavía no hay mensajes');
  verificarLimpio(e);
});

test('con la base sin la tabla, Hoy anda igual', async ({ page }) => {
  const e = await abrir(page, [], { tablasSinMigrar: ['familia_mensajes'] });
  await expect(page.locator('#dash-chat')).toBeAttached();
  await expect(hoy(page)).toBeEmpty();
  verificarLimpio(e, RUIDO);
});

for (const [caso, subs, texto] of [['con los avisos', [{ id: 's1', user_id: 'u-madre' }], 'Le llega un aviso al celular'], ['sin los avisos', [], 'No tiene los avisos activados']]) test(`dice si a la familia le llega: ${caso}`, async ({ page }) => {
  const e = await abrir(page, [m('m1')], { datos: { familia_cuentas: [{ id: 'c1', familia_id: ID.fUno, activa: true, user_id: 'u-madre' }], push_subscriptions: subs } });
  await hoy(page).getByRole('button').click();
  await expect(page.locator('#fammsj-avisos')).toContainText(texto);
  verificarLimpio(e);
});
