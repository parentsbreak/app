// 27/12/2026: fallas chicas que estaban en Pendientes. El celular aceptado de una niñera con app, "Ya fue N veces"
// con más de 1.000 registros, el puntito de la Agenda al asignar desde Hoy, el mes del margen en Finanzas y la
// candidata suelta al guardar la ficha. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio } = require('./support/app');
const { datosBase, datosEleccion, sitting, ID } = require('./support/datos');

const toasts = page => page.locator('.toaststack .toast');

test('aceptar el celular nuevo de una niñera con app: avisa que necesita otro link y refresca la fila App; sin app, no', async ({ page }) => {
  const d = datosBase();
  for (const [id, telefono_pendiente, user_id] of [[ID.nAna, '098000098', ID.uNinera], [ID.nBruno, '098000097', null]])
    Object.assign(d.ninieras.find(n => n.id === id), { telefono_pendiente, telefono_pendiente_en: '2026-10-03T12:00:00Z', user_id });
  const e = await abrirApp(page, { datos: d });
  await irAModulo(page, 'ninieras');
  const aviso = toasts(page).filter({ hasText: 'va a necesitar un link nuevo' });
  await page.evaluate(id => resolverCambioTelefono(id, true), ID.nBruno);
  await expect(toasts(page).filter({ hasText: 'Celular actualizado.' })).toBeVisible();
  await expect(aviso).toHaveCount(0);
  await page.evaluate(id => abrirFichaNineraCuandoCargue(id), ID.nAna);
  await expect(page.locator('#vn-app')).not.toHaveText('Cargando…');
  const lectura = page.waitForRequest(/ninera_invitaciones/);
  await page.locator('#cambio-tel-box button', { hasText: 'Aceptar' }).click();
  await expect(aviso).toBeVisible();
  await lectura;
  verificarLimpio(e);
});

test('"Ya fue N veces" cuenta todo, también con más de 1.000 registros de esas familias', async ({ page }) => {
  const d = datosBase();
  d.sittings_traslados = Array.from({ length: 1203 }, (_, i) => sitting(`71000000-0000-4000-8000-${String(i).padStart(12, '0')}`, '2026-05-04', {}));
  const e = await abrirApp(page, { datos: d });
  // El simulador no corta solo: acá, como la base, 1.000 filas como mucho por pedido.
  await page.route(/sittings_traslados\?select=ninera_id%2Cninera_nombre%2Cfamilia_id/, async r => {
    const p = new URL(r.request().url()).searchParams, desde = Number(p.get('offset') || 0);
    const filas = e.db.sittings_traslados.slice(desde, desde + 1000).map(x => ({ ninera_id: x.ninera_id, ninera_nombre: x.ninera_nombre, familia_id: x.familia_id, familia_nombre: x.familia_nombre }));
    await r.fulfill({ json: filas, headers: { 'access-control-allow-origin': '*' } });
  });
  const h = await page.evaluate(f => historialPedidosEnCurso([{ id: 'x', familia_id: f, familia_nombre: 'Familia Prueba Uno' }]), ID.fUno);
  expect(h.x.porId[ID.nAna]).toBe(1203);
  verificarLimpio(e);
});

test('asignar desde Hoy: el puntito de la Agenda se va cuando no queda nada sin asignar', async ({ page }) => {
  const d = datosEleccion();
  d.solicitudes = d.solicitudes.filter(s => s.id === ID.sPendiente);
  const e = await abrirApp(page, { datos: d });
  const punto = page.locator('#agenda-navdot .navdot');
  await expect(punto).toHaveCount(1);
  await page.evaluate(([s, sn]) => abrirAsignarPedido(s, sn), [ID.sPendiente, ID.snPendLola]);
  await page.locator('#pedido-asignar-btn').click();
  await expect(page.locator('#editmodal .mensaje-madre')).toBeVisible();
  await expect(punto).toHaveCount(0);
  verificarLimpio(e);
});

test('Finanzas: al cambiar de mes, el subtítulo del margen también cambia', async ({ page }) => {
  const e = await abrirApp(page);
  await irAModulo(page, 'finanzas');
  const mes = page.locator('#fin-margen-mes'), arriba = page.locator('#fin-mes-label');
  const antes = await mes.textContent();
  await page.getByRole('button', { name: 'Mes anterior' }).first().click();
  await expect(mes).not.toHaveText(antes);
  expect(await mes.textContent()).toBe(await arriba.textContent());
  await esperarQuieta(page);
  verificarLimpio(e);
});

test('si no se pudo unir la ficha con su candidata nueva, no queda suelta (guardar de nuevo la duplicaba)', async ({ page }) => {
  const d = datosBase();
  const ana = d.ninieras.find(n => n.id === ID.nAna);
  Object.assign(ana, { candidata_id: null, user_id: ID.uNinera }); // con app no pide la temporada antes de editar
  const e = await abrirApp(page, { datos: d });
  await irAModulo(page, 'ninieras');
  const antes = e.db.candidatas.length;
  await page.evaluate(id => editarNinera(id), ID.nAna);
  await page.fill('#ed-fecha-nac', '2000-01-01');
  e.fallar = ({ tabla, metodo, cuerpo }) => tabla === 'ninieras' && metodo === 'PATCH' && cuerpo.candidata_id ? { status: 500, message: 'se cayó' } : null;
  await page.locator('#editmodal').getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(toasts(page).filter({ hasText: 'pero no las categorías extra' })).toBeVisible();
  expect(e.db.candidatas).toHaveLength(antes);
  verificarLimpio(e, { ignorar: [/status of 500|Failed to load resource/] });
});
