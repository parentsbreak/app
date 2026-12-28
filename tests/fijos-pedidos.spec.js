// "Piden un fijo" (27/12/2026): los fijos que piden las madres desde su app, arriba de la Agenda. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, verificarLimpio } = require('./support/app');
const { ID, datosBase } = require('./support/datos');

const RUIDO = { ignorar: [/Failed to load resource|\[Supabase\]/] };
const P = 'e1000000-0000-4000-8000-000000000009';
const caja = page => page.locator('#agenda-fijos-pedidos');
const boton = (page, texto) => caja(page).getByRole('button', { name: texto });
const pedido = cambios => ({ id: P, familia_id: ID.fUno, tipo: 'fijo', fecha: '2026-10-07', dias: ['X', 'L'], hora_inicio: '16:00:00', hora_fin: '19:00:00', chicos: ['h1'], preferidas: [ID.nCarla],
  nota: 'Con <b>merienda</b>', creado_en: '2026-10-01T12:00:00Z', resuelto_en: null, cancelado_en: null, familias: { nombre: 'Familia Prueba Uno' }, ...cambios });
async function abrir(page, filas = [pedido()], { sinLeer = false, datosExtra = {}, ...opciones } = {}) {
  const hijos = [...datosBase().hijos_familia, { id: 'h1', familia_id: ID.fUno, nombre: 'Juana' }];
  const e = await abrirApp(page, { datos: { pedidos_familia: filas, hijos_familia: hijos, ...datosExtra }, ...opciones });
  if (sinLeer) await page.route('**/rest/v1/pedidos_familia*', r => r.fulfill({ status: 500, json: { code: 'XX000', message: 'boom' } }));
  await irAModulo(page, 'agenda');
  return e;
}

test('muestra lo que pidió la madre, y nada de lo resuelto, cancelado o de un día', async ({ page }) => {
  const e = await abrir(page, [pedido(), pedido({ id: 'p2', resuelto_en: '2026-10-02T00:00:00Z', nota: 'resuelto' }), pedido({ id: 'p3', cancelado_en: '2026-10-02T00:00:00Z', nota: 'cancelado' }), pedido({ id: 'p4', tipo: 'puntual', nota: 'puntual' })]);
  await expect(caja(page).locator('.pedido-curso')).toHaveCount(1);
  for (const t of ['Familia Prueba Uno', 'de 16:00 a 19:00, a partir del miércoles', 'Chicos: Juana', 'Prefiere: Carla Ejemplo', 'Dice: Con <b>merienda</b>']) await expect(caja(page)).toContainText(t);
  verificarLimpio(e);
});

test('sin pedidos, o con la base sin la tabla, no aparece', async ({ page }) => {
  const e = await abrir(page, [], { tablasSinMigrar: ['pedidos_familia'] });
  await expect(page.locator('#agenda-grid-wrap .spinner')).toHaveCount(0);
  await expect(caja(page)).toBeEmpty();
  verificarLimpio(e, RUIDO);
});

test('"Armar el fijo" abre el formulario con lo pedido, y al guardar queda resuelto solo', async ({ page }) => {
  const e = await abrir(page);
  await boton(page, 'Armar el fijo').click();
  await expect(page.locator('#agenda-familia')).toHaveValue('Familia Prueba Uno');
  await expect(page.locator('#agenda-repetir-ninera')).toHaveValue('Carla Ejemplo');
  await expect(page.locator('#agenda-repetir-desde')).toHaveValue('2026-10-07');
  await page.locator('#agenda-nueva-guardar').click();
  for (let i = 0; i < 3 && await page.getByRole('button', { name: 'Crear igual' }).isVisible().catch(() => false); i++) await page.getByRole('button', { name: 'Crear igual' }).click();
  await expect(caja(page)).toBeEmpty();
  const alta = [].concat(e.escrituras.find(w => w.tabla === 'asignaciones' && w.metodo === 'POST').cuerpo)[0];
  expect(alta).toMatchObject({ familia_id: ID.fUno, hora_inicio: '16:00', hora_fin: '19:00', vigente_desde: '2026-10-07' });
  expect([...alta.dias].sort()).toEqual(['L', 'X']);
  expect(e.db.pedidos_familia[0].resuelto_en).not.toBeNull();
  verificarLimpio(e);
});

test('una solicitud nueva cualquiera no marca resuelto el pedido', async ({ page }) => {
  const e = await abrir(page);
  await boton(page, 'Armar el fijo').click();
  await page.evaluate(() => { cerrarModal(); abrirModalNuevaSolicitud(); });
  expect(await page.evaluate(() => fijoPedidoArmando)).toBeNull();
  verificarLimpio(e);
});

test('"Ya está resuelto" pregunta antes; si falla no finge, y si ya no estaba lo dice', async ({ page }) => {
  const e = await abrir(page);
  const resolver = async () => { await boton(page, 'Ya está resuelto').click(); await page.locator('.confirmoverlay.show #confirm-si').click(); await expect(page.locator('.confirmoverlay')).toHaveCount(0); };
  e.fallar = p => p.tabla === 'pedidos_familia' && p.metodo === 'PATCH' ? { status: 500, message: 'x' } : undefined;
  await resolver();
  await expect(page.locator('.toast.bad').last()).toContainText('No se pudo marcar como resuelto');
  await expect(caja(page).locator('.pedido-curso')).toHaveCount(1);
  e.fallar = null;
  e.db.pedidos_familia[0].cancelado_en = '2026-10-04T00:00:00Z';
  await resolver();
  await expect(page.locator('.toast.bad').last()).toContainText('lo canceló la familia');
  await expect(caja(page)).toBeEmpty();
  verificarLimpio(e, RUIDO);
});

test('si no se puede leer, avisa y deja reintentar sin frenar la Agenda', async ({ page }) => {
  const e = await abrir(page, [pedido()], { sinLeer: true });
  await expect(caja(page)).toContainText('No se pudieron leer', { timeout: 15000 });
  await page.unroute('**/rest/v1/pedidos_familia*');
  await boton(page, 'Reintentar').click();
  await expect(caja(page)).toContainText('Familia Prueba Uno');
  verificarLimpio(e, RUIDO);
});

const altas = e => e.escrituras.filter(w => w.tabla === 'asignaciones' && w.metodo === 'POST');

test('con dos familias que se llaman igual, el fijo es de la que lo pidió', async ({ page }) => {
  const otra = { ...datosBase().familias.find(f => f.id === ID.fUno), id: 'f1000000-0000-4000-8000-000000000099' };
  const e = await abrir(page, [pedido({ familia_id: otra.id, preferidas: [ID.nCarla] })], { datosExtra: { familias: [...datosBase().familias, otra] } });
  await boton(page, 'Armar el fijo').click();
  await page.locator('#agenda-nueva-guardar').click();
  await expect(caja(page)).toBeEmpty();
  expect([].concat(altas(e)[0].cuerpo)[0].familia_id).toBe(otra.id);
  verificarLimpio(e);
});

test('si la madre lo canceló con el formulario abierto, pregunta antes de crear el fijo', async ({ page }) => {
  const e = await abrir(page);
  await boton(page, 'Armar el fijo').click();
  e.db.pedidos_familia[0].cancelado_en = '2026-10-04T00:00:00Z';
  await page.locator('#agenda-nueva-guardar').click();
  await expect(page.locator('.confirmmsg')).toContainText('Este pedido ya no está');
  await page.locator('.confirmoverlay.show #confirm-no').click();
  await expect(page.locator('.confirmmsg')).toHaveCount(0);
  expect(altas(e)).toHaveLength(0);
  verificarLimpio(e);
});

test('con la red lenta, "Ya está resuelto" no se puede tocar dos veces', async ({ page }) => {
  const e = await abrir(page);
  e.demoraEscrituras = 800;
  await boton(page, 'Ya está resuelto').click();
  await page.locator('.confirmoverlay.show #confirm-si').click();
  await expect(boton(page, 'Ya está resuelto')).toBeDisabled();
  await expect(caja(page)).toBeEmpty();
  expect(e.escrituras.filter(w => w.tabla === 'pedidos_familia')).toHaveLength(1);
  verificarLimpio(e);
});
