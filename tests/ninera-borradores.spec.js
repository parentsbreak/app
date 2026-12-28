// App de niñeras (27/12/2026): lo escrito sin enviar en el cierre, la ficha de la familia y carsitting. Salir de la
// pantalla o cerrar la app lo perdía. Queda en el celular solo lo que cambió, por cuenta, hasta enviar, cerrar sesión o
// 3 días. Ana tiene un sitting hoy, domingo 04/10/2026, de 18:00 a 22:00. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirAppNinera, verificarLimpio } = require('./support/app');
const { ID, datosBase } = require('./support/datos');

const RUIDO = { ignorar: [/status of [45]\d\d/, /Failed to load resource|ERR_FAILED|Failed to fetch/, /\[el día\]/] };
const SID = '70000000-0000-4000-8000-000000000005';
const CIERRE = `#sitting/${SID}/cierre`, FICHA = `#sitting/${SID}/ficha`;
async function abrir(page, { ninera = ID.nAna, datos = datosBase(), ruta, hora = '17:00' } = {}) {
  datos.ninieras.filter(n => [ID.nAna, ID.nBruno].includes(n.id)).forEach(n => Object.assign(n, { zona: 'Pocitos', perfil_app_en: '2026-10-02T15:00:00+00:00' }));
  datos.fichas_familia = [{ id: '90000000-0000-4000-8000-0000000000f1', familia_id: ID.fUno, sitting_id: '70000000-0000-4000-8000-0000000000f1', ninera_id: ID.nCarla,
    datos: { direccion: 'Calle Falsa 123', alergias: 'Maní' }, creada_en: '2026-09-20T22:00:00Z', actualizada_en: '2026-09-20T22:00:00Z' }];
  await page.addInitScript(() => { delete window.PushManager; });
  return abrirAppNinera(page, { datos, ninera, ahora: `2026-10-04T${hora}:00-03:00`, ruta: `/ninera/${ruta}` });
}
const ir = (page, ruta) => page.evaluate(r => irA(r), ruta);
const volver = async page => { await page.getByRole('button', { name: 'Volver' }).click(); await expect(page.locator('#inicio-dia')).toBeAttached(); };
const parte = (page, titulo) => page.locator('.ficha-parte summary', { hasText: titulo });
const aviso = page => page.locator('#aviso-borrador');
const claves = page => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ninera-borrador:')));
const rpcs = (e, nombre) => e.escrituras.filter(w => w.tabla === `rpc/${nombre}`).map(w => w.cuerpo);

test('el cierre: al salir y volver, y al recargar, está lo escrito; una falla lo deja; enviado, se borra', async ({ page }) => {
  const e = await abrir(page, { ruta: CIERRE, hora: '22:30' });
  await expect(page.locator('#cierre-hora')).toHaveValue('22:00');
  await expect(aviso(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Se extendió el sitting' }).click();
  await page.locator('input[name="cierre-gasto"][value="si"]').check();
  await page.fill('#cierre-gasto-monto', '250');
  await page.fill('#cierre-jugaron', 'Legos <b>');
  await page.locator('input[name="cierre-estrellas"][value="4"]').check();
  const estaTodo = async () => {
    await expect(aviso(page)).toHaveText('Quedó lo que habías escrito. Todavía no se envió.');
    await expect(page.locator('#cierre-hora')).toHaveValue('22:30');
    await expect(page.locator('#cierre-diferencia')).toHaveText('30 min más de lo previsto (22:00).');
    await expect(page.locator('#cierre-gasto-monto')).toBeVisible();
    await expect(page.locator('#cierre-gasto-monto')).toHaveValue('250');
    await expect(page.locator('#cierre-jugaron')).toHaveValue('Legos <b>');
    await expect(page.locator('input[name="cierre-estrellas"][value="4"]')).toBeChecked();
  };
  await volver(page);
  await ir(page, CIERRE);
  await estaTodo();
  await page.reload();
  await estaTodo();
  await page.locator('input[name="cierre-gasto"][value="no"]').check();
  e.fallar = ({ tabla }) => tabla === 'rpc/ninera_cerrar_sitting' ? { status: 500, message: 'se cayó' } : null;
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.locator('#cierre-error')).not.toBeEmpty();
  expect(await claves(page)).toHaveLength(1);
  e.fallar = null;
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
  expect(rpcs(e, 'ninera_cerrar_sitting').at(-1)).toMatchObject({ p_hora_fin: '22:30', p_calificacion: 4, p_jugaron: 'Legos <b>', p_gasto_monto: null });
  expect(await claves(page)).toEqual([]);
  verificarLimpio(e, RUIDO);
});

test('la ficha: vuelve solo lo que tocó; lo demás sale de la base; borrar lo escrito borra el borrador', async ({ page }) => {
  const e = await abrir(page, { ruta: FICHA });
  await parte(page, 'La casa').click();
  await page.fill('#ficha-otros', 'Un perro, Toby');
  await page.locator('#ficha-c_botiquin').check();
  await volver(page);
  e.db.fichas_familia[0].datos.alergias = 'Maní y nueces';
  await ir(page, FICHA);
  await expect(page.locator('#ficha-otros')).toBeVisible(); // la parte con lo que quedó sin guardar se abre sola
  await expect(page.locator('#ficha-otros')).toHaveValue('Un perro, Toby');
  await expect(page.locator('#ficha-c_botiquin')).toBeChecked();
  await expect(page.locator('#ficha-alergias')).toHaveValue('Maní y nueces');
  await page.fill('#ficha-otros', '');
  await page.locator('#ficha-c_botiquin').uncheck();
  expect(await claves(page)).toEqual([]);
  await page.fill('#ficha-otros', 'Dos');
  await page.getByRole('button', { name: 'Está todo bien, guardar' }).click();
  await expect(page.getByText('¡Gracias! La ficha quedó guardada.')).toBeVisible();
  expect(await claves(page)).toEqual([]);
  verificarLimpio(e);
});

test('la ficha, los chicos uno por uno: vuelven como los había escrito', async ({ page }) => {
  const e = await abrir(page, { ruta: FICHA });
  await page.getByRole('button', { name: 'Uno más' }).click();
  await page.fill('#chico-nombre-0', 'Juana');
  await page.fill('#chico-edad-0', '4');
  await page.fill('#chico-nombre-1', 'Felipe');
  await page.fill('#chico-edad-1', '10');
  await page.locator('#chico-unidad-1').selectOption('meses');
  await volver(page);
  await ir(page, FICHA);
  await expect(aviso(page)).toHaveCount(1);
  await expect(page.locator('.ficha-chico')).toHaveCount(2);
  await expect(page.locator('#chico-nombre-1')).toHaveValue('Felipe');
  await expect(page.locator('#chico-unidad-1')).toHaveValue('meses');
  await expect(page.locator('#ficha-chicos')).toHaveValue('Juana, 4 años\nFelipe, 10 meses');
  await expect(page.locator('#ficha-alergias')).toHaveValue('Maní');
  verificarLimpio(e);
});

test('cerrado el sitting, el borrador de la ficha se borra: en el celular no quedan datos de la familia', async ({ page }) => {
  const e = await abrir(page, { ruta: FICHA, hora: '22:30' });
  await parte(page, 'La casa').click();
  await page.fill('#ficha-otros', 'Un perro');
  expect(await claves(page)).toHaveLength(1);
  await ir(page, CIERRE);
  // Antes de enviar le avisa que la ficha quedó sin guardar, con el camino para volver.
  await page.locator('#cierre-ficha').getByRole('button', { name: 'Ir a la ficha' }).click();
  await expect(page.locator('#ficha-otros')).toHaveValue('Un perro');
  await ir(page, CIERRE);
  await page.locator('input[name="cierre-gasto"][value="no"]').check();
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
  expect(await claves(page)).toEqual([]);
  verificarLimpio(e);
});

test('cerrado desde otro celular: al volver al inicio el borrador de la ficha se va', async ({ page }) => {
  const e = await abrir(page, { ruta: FICHA });
  await parte(page, 'La casa').click();
  await page.fill('#ficha-otros', 'Un perro');
  (e.db.sitting_cierres = e.db.sitting_cierres || []).push({ sitting_id: SID, ninera_id: ID.nAna, hora_fin: '22:00', cerrado_en: '2026-10-04T17:00:00-03:00', creado_en: '2026-10-04T17:00:00-03:00' });
  await volver(page);
  await expect.poll(() => claves(page)).toEqual([]);
  verificarLimpio(e);
});

test('a los 3 días, o si es de otra cuenta, no vuelve; cerrar sesión lo borra', async ({ page }) => {
  const e = await abrir(page, { ruta: FICHA });
  await parte(page, 'La casa').click();
  await page.fill('#ficha-otros', 'Dos');
  const [clave] = await claves(page);
  expect(clave).toContain(ID.nAna);
  await volver(page); // antes de cambiar el guardado: ya no se escribe más
  await page.evaluate(k => {
    const b = JSON.parse(localStorage.getItem(k));
    localStorage.setItem(k.replace(/:[^:]+:ficha/, ':otra-cuenta:ficha'), JSON.stringify(b));
    localStorage.setItem(k, JSON.stringify({ ...b, guardado: b.guardado - 4 * 864e5 }));
  }, clave);
  await ir(page, FICHA);
  await expect(page.locator('#ficha-direccion')).toHaveValue('Calle Falsa 123');
  await expect(page.locator('#ficha-otros')).toHaveValue('');
  await expect(aviso(page)).toHaveCount(0);
  // El vencido se borra solo al abrir la app; el de la otra cuenta, que no venció, sigue hasta cerrar sesión.
  await page.evaluate(k => localStorage.setItem(k, JSON.stringify({ guardado: Date.now() - 4 * 864e5, campos: { 'ficha-otros': 'Dos' } })), clave);
  await page.reload();
  await expect(page.locator('#ficha-direccion')).toHaveValue('Calle Falsa 123');
  expect(await claves(page)).toEqual([expect.stringContaining('otra-cuenta')]);
  await page.evaluate(() => cerrarSesionNinera());
  await expect(page).toHaveURL(/#login/);
  expect(await claves(page)).toEqual([]);
  verificarLimpio(e);
});

test('se guardó pero la respuesta no llegó: al volver no dice que falta enviarlo', async ({ page }) => {
  const e = await abrir(page, { ruta: FICHA });
  await parte(page, 'La casa').click();
  await page.fill('#ficha-otros', 'Dos');
  await volver(page);
  e.db.fichas_familia[0].datos.otros = 'Dos';
  await ir(page, FICHA);
  await expect(page.locator('#ficha-otros')).toHaveValue('Dos');
  await expect(aviso(page)).toHaveCount(0);
  expect(await claves(page)).toEqual([]);
  verificarLimpio(e);
});

test('carsitting: los datos del auto vuelven al salir y volver', async ({ page }) => {
  const e = await abrir(page, { ninera: ID.nBruno, ruta: '#carsitting' });
  const campo = page.locator('.pantalla-carsitting input[type="text"]').first();
  await campo.fill('Auto inventado');
  await volver(page);
  await ir(page, '#carsitting');
  await expect(campo).toHaveValue('Auto inventado');
  await expect(aviso(page)).toBeVisible();
  verificarLimpio(e);
});
