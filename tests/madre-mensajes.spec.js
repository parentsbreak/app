// App de madres: los mensajes con el equipo (28/12/2026). Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirAppFamilia, verificarLimpio } = require('./support/app');

const RUIDO = { ignorar: [/Failed to load resource|\[familia_/] };
const equipo = (n, texto, cambios = {}) => ({ id: `e${n}`, de: 'admin', mio: false, autor: 'Admin Inventada', texto, creado_en: `2026-10-04T14:0${n}:00Z`, leido: false, ...cambios });
const fila = page => page.getByRole('button', { name: /Mensajes con el equipo/ });
const globos = page => page.locator('#msjs .m');
const escribir = async (page, texto) => { await page.locator('#msj-texto').fill(texto); await page.getByRole('button', { name: 'Enviar' }).click(); };

test('ve lo nuevo desde el inicio, lo lee y contesta', async ({ page }) => {
  const e = await abrirAppFamilia(page, { mensajes: [equipo(1, 'Hola <b>Lucía</b>', { leido: true, creado_en: '2026-10-03T23:30:00Z' }), equipo(2, '¿Todo bien?\nAvisanos')] });
  await expect(fila(page)).toContainText('1 mensaje nuevo');
  await fila(page).click();
  await expect(page.locator('#msjs .dia')).toHaveText(['Sábado 3 de octubre', 'Hoy']);
  await expect(globos(page).first()).toContainText('Hola <b>Lucía</b>');
  await expect(globos(page).nth(1)).toContainText('11:02');
  await expect.poll(() => e.mensajesFamilia.every(m => m.leido)).toBe(true);
  await escribir(page, '  Sí, gracias  ');
  await expect(globos(page)).toHaveCount(3);
  await expect(globos(page).nth(2)).toHaveClass(/yo/);
  await expect(page.locator('#msj-texto')).toHaveValue('');
  expect(e.mensajesFamilia[2].texto).toBe('Sí, gracias');
  await page.goBack();
  await expect(fila(page)).toContainText('Paulina, Delfina y Fede');
  verificarLimpio(e);
});

test('lo que contesta el equipo aparece solo, sin tocar lo que está escribiendo', async ({ page }) => {
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  await expect(page.locator('#msjs')).toContainText('Escribinos lo que necesites');
  await page.locator('#msj-texto').fill('A medio escr');
  e.mensajesFamilia.push(equipo(3, 'Ya va Ana', { creado_en: '2026-10-04T15:00:05Z' }));
  await expect(globos(page)).toHaveCount(1, { timeout: 15000 });
  await expect(page.locator('#voz')).toHaveText('Admin Inventada: Ya va Ana');
  await expect(page.locator('#msj-texto')).toHaveValue('A medio escr');
  await page.goBack();
  await fila(page).click();
  await expect(page.locator('#msj-texto')).toHaveValue('A medio escr'); // sigue ahí al volver
  verificarLimpio(e);
});

test('si se corta, lo escrito vuelve y reintentar no lo duplica', async ({ page }) => {
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  const ids = [];
  const real = e.rpc.familia_enviar_mensaje;
  // Se guardó, pero la respuesta se perdió.
  e.rpc.familia_enviar_mensaje = a => { ids.push(a.p_id); const r = real(a); if (ids.length === 1) throw Object.assign(new Error('x'), { rpc: { status: 500, code: 'XX000', message: 'boom' } }); return r; };
  await escribir(page, 'Hola');
  await expect(page.locator('#msj-error')).toContainText('No se mandó. Revisá tu conexión');
  await expect(page.locator('#msj-texto')).toHaveValue('Hola');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(globos(page)).toHaveCount(1);
  await expect(page.locator('#msj-error')).toBeEmpty();
  expect(ids[1]).toBe(ids[0]);
  expect(e.mensajesFamilia).toHaveLength(1);
  verificarLimpio(e, RUIDO);
});

const falla = () => { throw Object.assign(new Error('x'), { rpc: { status: 500, code: 'XX000', message: 'boom' } }); };
test('si la lectura falla y ella manda igual, lo que ya había escrito el equipo se ve', async ({ page }) => {
  const e = await abrirAppFamilia(page, { mensajes: [equipo(1, 'Te contesto', { creado_en: '2026-10-04T12:00:00Z' })] });
  const leer = e.rpc.familia_mensajes_leer;
  e.rpc.familia_mensajes_leer = falla;
  await fila(page).click();
  await expect(page.locator('#msjs')).toContainText('No pudimos cargar');
  e.rpc.familia_mensajes_leer = leer;
  await escribir(page, 'Hola');
  await expect(globos(page)).toHaveCount(2);
  await expect(globos(page).first()).toContainText('Te contesto');
  verificarLimpio(e, RUIDO);
});

test('uno que figuraba sin mandar y había llegado: la próxima lectura lo muestra y limpia el cuadro', async ({ page }) => {
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  const real = e.rpc.familia_enviar_mensaje;
  e.rpc.familia_enviar_mensaje = a => { real(a); falla(); };
  await escribir(page, 'Hola');
  await expect(page.locator('#msj-error')).toContainText('No se mandó');
  await expect(globos(page)).toHaveCount(1, { timeout: 15000 });
  await expect(page.locator('#msj-error')).toBeEmpty();
  await expect(page.locator('#msj-texto')).toHaveValue('');
  verificarLimpio(e, RUIDO);
});

test('si una lectura lo trae antes que la respuesta, lo que está escribiendo queda entero', async ({ page }) => {
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  const real = e.rpc.familia_enviar_mensaje;
  let soltar;
  e.rpc.familia_enviar_mensaje = async a => { const r = real(a); await new Promise(ok => { soltar = ok; }); return r; };
  await escribir(page, 'Si');
  await expect.poll(() => e.mensajesFamilia.length).toBe(1);
  await page.locator('#msj-texto').fill('Siempre llega tarde');
  await page.evaluate(() => leerMensajesFamilia());
  await expect(globos(page)).toHaveCount(1);
  await expect(page.locator('#msj-texto')).toHaveValue('Siempre llega tarde');
  soltar();
  await expect(page.getByRole('button', { name: 'Enviar' })).toBeEnabled();
  await expect(globos(page)).toHaveCount(1);
  await expect(page.locator('#msj-texto')).toHaveValue('Siempre llega tarde');
  verificarLimpio(e);
});

for (const anda of [true, false]) test(`sale y vuelve mientras se manda uno, que ${anda ? 'llega' : 'falla'}: el segundo espera y no se pierde ninguno`, async ({ page }) => {
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  const real = e.rpc.familia_enviar_mensaje;
  let soltar;
  e.rpc.familia_enviar_mensaje = async a => { await new Promise(ok => { soltar = ok; }); return anda ? real(a) : falla(); };
  await escribir(page, 'Primero');
  await expect.poll(() => !!soltar).toBe(true);
  await page.getByRole('button', { name: 'Volver' }).click();
  await fila(page).click();
  await escribir(page, 'Segundo');
  await expect(page.locator('#msj-error')).toContainText('Todavía se está mandando el anterior');
  await expect(page.locator('#msj-texto')).toHaveValue('Segundo');
  e.rpc.familia_enviar_mensaje = real;
  soltar();
  await expect(page.locator('#msj-texto')).toHaveValue(anda ? 'Segundo' : 'Primero\nSegundo');
  if (anda) await expect(page.locator('#msj-error')).toBeEmpty();
  else await expect(page.locator('#msj-error')).toContainText('No se mandó');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect.poll(() => e.mensajesFamilia.map(m => m.texto)).toEqual(anda ? ['Primero', 'Segundo'] : ['Primero\nSegundo']);
  verificarLimpio(e, RUIDO);
});

test('durante un reintento, una lectura que trae el mensaje no recorta lo que está escribiendo', async ({ page }) => {
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  const real = e.rpc.familia_enviar_mensaje, leer = e.rpc.familia_mensajes_leer;
  e.rpc.familia_mensajes_leer = () => [];
  e.rpc.familia_enviar_mensaje = a => { real(a); falla(); };
  await escribir(page, 'Si');
  await expect(page.locator('#msj-error')).toContainText('No se mandó');
  let soltar;
  e.rpc.familia_enviar_mensaje = async a => { await new Promise(ok => { soltar = ok; }); return real(a); };
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect.poll(() => !!soltar).toBe(true);
  await page.locator('#msj-texto').fill('Si\npuede ser a las 5');
  e.rpc.familia_mensajes_leer = leer;
  await page.evaluate(() => leerMensajesFamilia());
  await expect(globos(page)).toHaveCount(1);
  await expect(page.locator('#msj-texto')).toHaveValue('Si\npuede ser a las 5');
  soltar();
  await expect(page.getByRole('button', { name: 'Enviar' })).toBeEnabled();
  await expect(page.locator('#msj-texto')).toHaveValue('Si\npuede ser a las 5');
  verificarLimpio(e, RUIDO);
});

test('si falla el conteo al abrir la app, los mensajes se ofrecen igual', async ({ page }) => {
  const e = await abrirAppFamilia(page, { mensajes: [equipo(1, 'Hola')], fallar: p => p.tabla === 'rpc/familia_mensajes_sin_leer' ? { status: 500, message: 'boom' } : undefined });
  await fila(page).click();
  await expect(globos(page)).toHaveCount(1);
  verificarLimpio(e, RUIDO);
});

test('una respuesta rápida va al cuadro, y con varios renglones se sigue viendo lo último', async ({ page }) => {
  const e = await abrirAppFamilia(page, { mensajes: Array.from({ length: 9 }, (_, n) => equipo(n, `Uno ${'palabra '.repeat(20)}`)) });
  await fila(page).click();
  await expect(globos(page)).toHaveCount(9);
  await page.getByRole('button', { name: 'Cambió el horario' }).click();
  await expect(page.locator('#msj-texto')).toHaveValue('Cambió el horario');
  expect(e.mensajesFamilia).toHaveLength(9);
  await page.locator('#msj-texto').fill('a\nb\nc\nd');
  expect(await page.evaluate(() => document.querySelector('.escribir').getBoundingClientRect().top - document.querySelector('#msjs .m:last-child').getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0);
  verificarLimpio(e);
});

test('doble toque manda uno solo, y vacío no manda nada', async ({ page }) => {
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  await escribir(page, '   ');
  await page.locator('#msj-texto').fill('Hola');
  await page.getByRole('button', { name: 'Enviar' }).dblclick();
  await expect(globos(page)).toHaveCount(1);
  expect(e.mensajesFamilia).toHaveLength(1);
  verificarLimpio(e);
});

test('si no carga, avisa y deja reintentar', async ({ page }) => {
  const e = await abrirAppFamilia(page, { mensajes: [equipo(1, 'Hola')] });
  const leer = e.rpc.familia_mensajes_leer;
  e.rpc.familia_mensajes_leer = () => { throw Object.assign(new Error('x'), { rpc: { status: 500, code: 'XX000', message: 'boom' } }); };
  await fila(page).click();
  await expect(page.locator('#msjs')).toContainText('No pudimos cargar los mensajes. Revisá tu conexión');
  e.rpc.familia_mensajes_leer = leer;
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(globos(page)).toHaveCount(1);
  verificarLimpio(e, RUIDO);
});

test('dada de baja con la conversación abierta: se lo dice', async ({ page }) => {
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  e.familiaActiva = false;
  await escribir(page, 'Hola');
  await expect(page.locator('h1')).toHaveText('Tu cuenta no está activa');
  verificarLimpio(e, RUIDO);
});

test('desde un pedido se le escribe al equipo', async ({ page }) => {
  const e = await abrirAppFamilia(page, { familia: { pedidos: [{ id: 'p', tipo: 'puntual', fecha: '2026-10-17', dias: null, hora_inicio: '20:00', hora_fin: '23:00', estado: 'buscando' }] } });
  await page.getByRole('button', { name: /17 de octubre/ }).click();
  await page.getByRole('button', { name: 'Escribirle al equipo' }).click();
  await expect(page.locator('#msj-texto')).toBeVisible();
  verificarLimpio(e);
});

test('con la base sin los mensajes, no se ofrecen y lo demás anda', async ({ page }) => {
  const e = await abrirAppFamilia(page, { baseSinMigrar: 'mensajes' });
  await expect(page.getByRole('button', { name: 'Pedir una niñera' })).toBeVisible();
  await expect(fila(page)).toHaveCount(0);
  verificarLimpio(e, RUIDO);
});

test('al cerrar sesión no queda nada de la conversación', async ({ page }) => {
  const e = await abrirAppFamilia(page, { mensajes: [equipo(1, 'Hola')] });
  await fila(page).click();
  await expect(globos(page)).toHaveCount(1);
  await page.locator('#msj-texto').fill('Privado');
  await page.goBack();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.locator('#entrar-celular')).toBeVisible();
  expect(await page.evaluate(() => [mensajesFamilia, textoMensajeFamilia, sinLeerFamilia])).toEqual([[], '', 0]);
  verificarLimpio(e);
});

for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1280, 800]]) test(`a ${w}px entra todo y el cuadro queda abajo`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  const e = await abrirAppFamilia(page, { mensajes: Array.from({ length: 9 }, (_, n) => equipo(n, n % 2 ? 'Corto' : `Uno largo ${'palabra '.repeat(20)}${'x'.repeat(60)}`)) });
  await fila(page).click();
  await expect(globos(page)).toHaveCount(9);
  await expect(globos(page).last()).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Enviar' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  verificarLimpio(e);
});
