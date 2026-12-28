// App de niñeras (28/12/2026): lo que se repite en todas las pantallas. La cabecera fija con la flecha, "Ver" en las
// contraseñas, un solo aviso sin internet, lo que falta marcado en su lugar y lo escondido de verdad escondido.
// Contra el simulador, datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirAppNinera, verificarLimpio } = require('./support/app');
const { ID, datosBase } = require('./support/datos');

const RUIDO = { ignorar: [/status of [45]\d\d/, /Failed to load resource|ERR_FAILED|Failed to fetch/, /^\[|\] \[|\[(el día|pedidos|ninera_mis_sittings|cambios|guía|temporada|carsitting)/] };
const SID = '70000000-0000-4000-8000-000000000005';
async function abrir(page, { ahora = '2026-10-04T12:00', datos = datosBase(), ...opciones } = {}) {
  await page.addInitScript(() => { delete window.PushManager; });
  Object.assign(datos.ninieras.find(n => n.id === ID.nAna), { zona: 'Pocitos', perfil_app_en: '2026-10-02T15:00:00+00:00' });
  const e = await abrirAppNinera(page, { ...opciones, datos, ahora: `${ahora}:00-03:00` });
  if (opciones.sesion !== false) await expect(page.locator('#inicio-dia[data-cargada]')).toBeAttached();
  return e;
}
const ir = (page, codigo) => page.evaluate(codigo);
const aLaVista = (page, sel) => page.locator(sel).evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });

test('la flecha queda a la vista al final de una pantalla larga y vuelve de un toque', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  const e = await abrir(page);
  await ir(page, 'pantallaTemporadaNinera()');
  await expect(page.locator('h1')).toHaveText('¿Dónde vas a estar esta temporada?');
  await page.evaluate(() => window.scrollTo(0, 99999));
  expect(await aLaVista(page, '.arriba-volver')).toBe(true);
  expect(await aLaVista(page, '.pie-fijo .btn')).toBe(true);
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(page.locator('main.pantalla-inicio')).toBeVisible();
  verificarLimpio(e);
});

test('temporada: dice cuántas van marcadas mientras marca', async ({ page }) => {
  const e = await abrir(page);
  await ir(page, 'pantallaTemporadaNinera()');
  const cuenta = page.locator('#temporada-cuenta');
  await expect(cuenta).toHaveText('0 de 8 quincenas marcadas');
  await page.locator('.temp-fila').first().getByRole('button', { name: 'Montevideo' }).click();
  await expect(cuenta).toHaveText('1 de 8 quincenas marcadas');
  // "Otro" cuenta recién con el lugar escrito: sin eso no se puede guardar.
  const segunda = page.locator('.temp-fila').nth(1);
  await segunda.getByRole('button', { name: 'Otro' }).click();
  await expect(cuenta).toHaveText('1 de 8 quincenas marcadas');
  await segunda.getByLabel('¿Dónde?').fill('Lugar Inventado');
  await expect(cuenta).toHaveText('2 de 8 quincenas marcadas');
  for (const fila of await page.locator('.temp-filas').first().locator('.temp-fila').all()) await fila.getByRole('button', { name: 'Montevideo' }).click();
  await expect(cuenta).toHaveText('✓ Marcaste todo el verano');
  verificarLimpio(e);
});

test('la contraseña se puede ver y volver a ocultar sin perder lo escrito', async ({ page }) => {
  const e = await abrir(page, { sesion: false });
  const campo = page.getByLabel('Contraseña');
  await campo.fill('clave-inventada');
  await expect(campo).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Ver lo escrito' }).click();
  await expect(campo).toHaveAttribute('type', 'text');
  await expect(campo).toHaveValue('clave-inventada');
  await page.getByRole('button', { name: 'Ocultar lo escrito' }).click();
  await expect(campo).toHaveAttribute('type', 'password');
  verificarLimpio(e);
});

test('sin internet: un solo aviso con un solo "Reintentar", y al volver la señal se arma todo', async ({ page }) => {
  const e = await abrir(page);
  e.fallar = () => 'red';
  await ir(page, 'renderInicio()');
  const inicio = page.locator('main.pantalla-inicio');
  await expect(page.locator('#inicio-sin-conexion')).toBeVisible();
  await expect(inicio.getByRole('button', { name: 'Reintentar' })).toHaveCount(1);
  await expect(inicio.locator('.falla-inicio:visible')).toHaveCount(0);
  e.fallar = null;
  await inicio.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.locator('#inicio-sin-conexion')).toBeHidden();
  await expect(page.locator('.sitting-tarjeta').first()).toBeVisible();
  verificarLimpio(e, RUIDO);
});

test('si falla una sola parte del inicio, se ve su aviso y lo demás', async ({ page }) => {
  const e = await abrir(page);
  e.fallar = p => (p.tabla === 'rpc/ninera_mis_pedidos' ? 'red' : undefined);
  await ir(page, 'renderInicio()');
  await expect(page.locator('#pedidos-lista .falla-inicio')).toBeVisible();
  await expect(page.locator('#inicio-sin-conexion')).toBeHidden();
  await expect(page.locator('.sitting-tarjeta').first()).toBeVisible();
  verificarLimpio(e, RUIDO);
});

test('si fallan dos partes del inicio, un solo aviso y lo que sí cargó se sigue viendo', async ({ page }) => {
  const e = await abrir(page);
  e.fallar = p => (['rpc/ninera_mi_dia', 'rpc/ninera_mis_pedidos'].includes(p.tabla) ? 'red' : undefined);
  await ir(page, 'renderInicio()');
  await expect(page.locator('#inicio-sin-conexion')).toContainText('No pudimos cargar todo.');
  await expect(page.locator('.falla-inicio:visible')).toHaveCount(0);
  await expect(page.locator('.sitting-tarjeta').first()).toBeVisible();
  verificarLimpio(e, RUIDO);
});

test('adentro de la casa: "Necesito ayuda" con los teléfonos y el chat del equipo', async ({ page }) => {
  const e = await abrir(page, { ahora: '2026-10-04T20:30' });
  const ayuda = page.locator('.dia-atajo', { hasText: 'Necesito ayuda' });
  await expect(ayuda).toHaveCount(0);
  await ir(page, `diaNinera[0].eventos = [...(diaNinera[0].eventos || []), { tipo: 'entre', en: '2026-10-04T23:05:00Z' }]; pintarTarjetasDia()`);
  await ayuda.click();
  const hoja = page.locator('#modal-ninera');
  await expect(hoja.locator('.modal-titulo')).toHaveText('Necesito ayuda');
  await expect(hoja.getByRole('link', { name: 'Llamar al 911' })).toHaveAttribute('href', 'tel:911');
  await page.waitForFunction(() => !cambioBajoElDedo); // la pausa del doble toque
  await hoja.getByRole('button', { name: 'Escribirle al equipo' }).click();
  await expect(page.locator('h1')).toHaveText("Equipo de Parents' Break");
  verificarLimpio(e, RUIDO);
});

test('cierre: lo que falta se marca y se lleva a la vista; al contestar, la marca se va', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  const e = await abrir(page, { ahora: '2026-10-04T22:05' });
  await ir(page, `pantallaCierreSitting('${SID}')`);
  await page.getByRole('button', { name: 'Enviar' }).click();
  const pregunta = page.locator('[data-falta]');
  await expect(pregunta).toHaveCount(1);
  await expect(pregunta).toContainText('¿Hubo algún gasto extra?');
  await expect(pregunta).toHaveAttribute('data-falta', 'Responde si hubo algún gasto extra.');
  expect(await aLaVista(page, '[data-falta]')).toBe(true);
  await page.getByRole('radio', { name: 'No', exact: true }).check();
  await expect(page.locator('[data-falta]')).toHaveCount(0);
  verificarLimpio(e);
});

test('"Quitar" de una foto aparece recién con una foto elegida', async ({ page }) => {
  const e = await abrir(page);
  await ir(page, "irA('#perfil/foto')");
  await expect(page.getByRole('button', { name: 'Elegir foto: tu foto' })).toBeVisible();
  await expect(page.locator('.foto-actual .avatar')).toHaveText('AF');
  await expect(page.locator('.quitar-foto')).toBeHidden();
  await page.setInputFiles('#perfil-foto', { name: 'yo.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64') });
  await expect(page.locator('.quitar-foto')).toBeVisible();
  verificarLimpio(e);
});

test('guía: cada lección dice cuál es y cuántas hay; desde un sitting, no', async ({ page }) => {
  const e = await abrir(page);
  await ir(page, "pantallaLeccionGuia('protocolos', 'pr2')");
  await expect(page.locator('.guia-repaso-paso')).toHaveText(/^Lección 2 de \d+$/);
  await ir(page, `pantallaLeccionGuia('protocolos', 'pr2', { sittingId: '${SID}' })`);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.guia-repaso-paso')).toHaveCount(0);
  verificarLimpio(e);
});

test('ninguna pantalla se corre al costado ni deja botones chicos, a 375 px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const e = await abrir(page, { ahora: '2026-10-04T18:05' });
  for (const codigo of ['renderInicio()', 'pantallaTemporadaNinera()', 'pantallaInstalar()', 'pantallaAvisosBloqueados()', `pantallaFichaFamilia('${SID}')`, `pantallaCierreSitting('${SID}')`,
    `pantallaParaSitting('${SID}')`, "irA('#perfil')", "irA('#perfil/zonas')", "irA('#perfil/cobro')", "pantallaJuegoGuia('tateti')", 'pantallaGuiaNinera()']) {
    await page.evaluate(c => Promise.resolve(eval(c)), codigo);
    await page.waitForTimeout(80);
    const m = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth,
      chicos: [...document.querySelectorAll('button, a')].filter(b => b.checkVisibility() && b.getBoundingClientRect().height < 43.5).map(b => b.textContent.trim()) }));
    expect(m, codigo).toEqual({ ancho: 375, chicos: [] });
  }
  verificarLimpio(e);
});

test('inicio: próximos sittings, pedidos y después lo de completar; de muchos sittings se ven tres y el resto a un toque', async ({ page }) => {
  const datos = datosBase();
  const modelo = datos.sittings_traslados.find(s => s.id === SID);
  for (let i = 1; i <= 6; i++) datos.sittings_traslados.push({ ...modelo, id: `71000000-0000-4000-8000-00000000000${i}`, fecha: `2026-10-0${3 + i}`, hora_inicio: '09:00:00', hora_fin: '11:00:00' });
  const e = await abrir(page, { datos });
  const orden = await page.evaluate(() => ['proximos-sittings', 'inicio-pedidos', 'inicio-guia', 'inicio-carsitting', 'inicio-temporada'].map(id => [...document.querySelectorAll('main > *')].findIndex(x => x.id === id)));
  expect(orden).toEqual([...orden].sort((a, b) => a - b));
  expect(orden[0]).toBeGreaterThan(-1);
  await expect(page.locator('.sitting-tarjeta')).toHaveCount(3);
  await page.getByRole('button', { name: /^Ver los \d+ próximos$/ }).click();
  expect(await page.locator('.sitting-tarjeta').count()).toBeGreaterThan(5);
  // Un día de la semana que no estaba a la vista también se encuentra.
  await ir(page, 'renderInicio()');
  await expect(page.locator('.sitting-tarjeta')).toHaveCount(3);
  await page.locator('.semana button:not([disabled])').last().click();
  expect(await page.locator('.sitting-tarjeta').count()).toBeGreaterThan(5);
  verificarLimpio(e);
});
