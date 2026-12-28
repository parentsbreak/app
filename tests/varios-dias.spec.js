// Varios sittings iguales de una vez (28/12/2026, pedido de Diego): en "+ Nueva solicitud", Puntual, se tildan los días
// que llevan el mismo horario y el botón dice cuántos crea. Cada día es su propio pedido y su propio registro.
// Datos inventados: Familia Prueba Dos cobra $400 y paga $260 por hora. Hoy es domingo 04/10/2026.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, verificarLimpio } = require('./support/app');
const { datosBase, ID } = require('./support/datos');

const escrituras = (e, tabla, metodo) => e.escrituras.filter(w => w.tabla === tabla && w.metodo === metodo);
const boton = page => page.locator('#agenda-nueva-guardar');
const toast = (page, texto) => page.locator('.toaststack .toast', { hasText: texto });
const RUIDO = { ignorar: [/status of [45]\d\d/, /Failed to load resource/, /falla simulada/] };
function conDireccion() {
  const d = datosBase();
  d.familias.find(f => f.id === ID.fDos).direccion = 'Calle Inventada 2';
  return d;
}
async function hora(page, prefijo, hhmm) {
  const [hh, mm] = hhmm.split(':');
  await page.selectOption(`#${prefijo}-hh`, hh);
  await page.selectOption(`#${prefijo}-mm`, mm);
}
// Lunes 5, miércoles 7 y viernes 9, de 9 a 11 (Ana tiene su fijo a la tarde).
async function armar(page, { ninera = null, dias = ['2026-10-07', '2026-10-09'] } = {}) {
  await irAModulo(page, 'agenda');
  await page.locator('button', { hasText: '+ Nueva solicitud' }).click();
  await page.fill('#agenda-familia', 'Familia Prueba Dos');
  await page.fill('#agenda-nueva-fecha', '2026-10-05');
  await hora(page, 'agenda-hora-inicio', '09:00');
  await hora(page, 'agenda-hora-fin', '11:00');
  for (const d of dias) await page.locator(`#agenda-dias [data-fecha="${d}"]`).click();
  if (ninera) {
    await page.fill('#agenda-ninera', ninera);
    await page.locator('#agenda-ninera-dropdown .autocomplete-item', { hasText: ninera }).click();
  }
}

test('con niñera: tres días de una vez, cada uno con su pedido, su niñera y su registro', async ({ page }) => {
  const e = await abrirApp(page, { datos: conDireccion() });
  await armar(page, { ninera: 'Ana Ficticia' });
  await expect(boton(page)).toHaveText('Crear 3 sittings: lun 5, mié 7 y vie 9');
  await expect(page.locator('#agenda-total-preview')).toHaveText('Total estimado: $800 (2 h), cada día');
  await expect(page.locator('#agenda-pago-preview')).toHaveText('Pago a la niñera: $520 (2 h), cada día');
  await boton(page).dblclick(); // doble toque: no se duplican
  await expect(toast(page, 'Ana Ficticia quedó asignada lun 5, mié 7 y vie 9')).toBeVisible();
  await expect(page.locator('#editmodal')).toHaveCount(0);
  const fechas = ['2026-10-05', '2026-10-07', '2026-10-09'];
  const regs = e.db.sittings_traslados.filter(r => r.notas === 'Asignado desde Agenda');
  expect(regs.map(r => r.fecha).sort()).toEqual(fechas);
  for (const r of regs) {
    expect(r).toMatchObject({ familia_id: ID.fDos, ninera_id: ID.nAna, hora_inicio: '09:00', hora_fin: '11:00', cobro_familia: 800, pago_ninera: 520 });
    expect(e.db.solicitudes.find(s => s.id === r.solicitud_id)).toMatchObject({ fecha: r.fecha, estado: 'confirmada' });
  }
  expect(escrituras(e, 'solicitudes', 'POST')).toHaveLength(1); // los tres juntos: entran todos o ninguno
  expect(escrituras(e, 'asignaciones', 'POST')).toEqual([]); // no queda un fijo
  verificarLimpio(e);
});

test('sin niñera: quedan los pedidos sin asignar', async ({ page }) => {
  const e = await abrirApp(page);
  await armar(page, { dias: ['2026-10-06'] });
  await boton(page).click();
  await expect(toast(page, 'Quedaron 2 pedidos sin niñera: lun 5 y mar 6.')).toBeVisible();
  const nuevas = e.db.solicitudes.filter(s => s.hora_inicio === '09:00');
  expect(nuevas.map(s => [s.fecha, s.estado, s.cobro_familia]).sort()).toEqual([['2026-10-05', 'sin_asignar', 800], ['2026-10-06', 'sin_asignar', 800]]);
  expect(escrituras(e, 'sittings_traslados', 'POST')).toEqual([]);
  verificarLimpio(e);
});

test('cambiar la fecha, destildar o pasar a Fijo: el botón siempre dice lo que va a crear', async ({ page }) => {
  await abrirApp(page);
  await armar(page);
  await page.fill('#agenda-nueva-fecha', '2026-10-06'); // el lunes queda afuera; miércoles y viernes siguen
  await expect(boton(page)).toHaveText('Crear 3 sittings: mar 6, mié 7 y vie 9');
  await page.fill('#agenda-nueva-fecha', '2026-10-05'); // hacia atrás: el martes era la fecha, no un día tildado
  await expect(boton(page)).toHaveText('Crear 3 sittings: lun 5, mié 7 y vie 9');
  await page.fill('#agenda-nueva-fecha', '2026-10-06');
  await page.selectOption('#agenda-tipo', 'traslado');
  await expect(boton(page)).toHaveText('Crear 3 traslados: mar 6, mié 7 y vie 9');
  await page.click('#agenda-modo-repetir-btn');
  await expect(boton(page)).toHaveText('Guardar solicitud');
  await expect(page.locator('#agenda-modo-ayuda')).toContainText('Todas las semanas');
  await page.click('#agenda-modo-puntual-btn');
  for (const d of ['2026-10-07', '2026-10-09']) await page.locator(`#agenda-dias [data-fecha="${d}"]`).click();
  await expect(boton(page)).toHaveText('Guardar solicitud');
  await expect(page.locator('#agenda-dias .diabtn').first()).toBeDisabled(); // el día elegido va siempre
});

test('si Ana está ocupada uno de los días, lo dice con la fecha; al cancelar no se crea ninguno', async ({ page }) => {
  const d = conDireccion();
  d.sittings_traslados.push({ ...d.sittings_traslados[0], id: 'a1000000-0000-4000-8000-000000000077', fecha: '2026-10-09', familia_id: ID.fUno, familia_nombre: 'Familia Prueba Uno', ninera_id: ID.nAna, ninera_nombre: 'Ana Ficticia', hora_inicio: '10:00:00', hora_fin: '12:00:00', cancelado: false, asignacion_id: null });
  const e = await abrirApp(page, { datos: d });
  await armar(page, { ninera: 'Ana Ficticia', dias: ['2026-10-09'] });
  await boton(page).click();
  await expect(page.locator('.confirmoverlay .confirmmsg')).toContainText('Ana Ficticia ya está comprometida con Familia Prueba Uno el viernes, 9 de octubre');
  await page.locator('#confirm-no').click();
  await expect(boton(page)).toBeEnabled();
  expect(escrituras(e, 'solicitudes', 'POST')).toEqual([]);
  verificarLimpio(e);
});

test('si no se pueden guardar: lo dice y no queda ninguno', async ({ page }) => {
  const e = await abrirApp(page, { datos: conDireccion() });
  await armar(page, { ninera: 'Ana Ficticia' });
  e.fallar = p => (p.tabla === 'solicitudes' && p.metodo === 'POST' ? { status: 500, message: 'falla simulada' } : undefined);
  await boton(page).click();
  await expect(page.locator('#agenda-nueva-warn .warnbox, #agenda-nueva-warn .errbox').first()).toBeVisible();
  await expect(boton(page)).toHaveText('Crear 3 sittings: lun 5, mié 7 y vie 9');
  expect(e.db.solicitudes.filter(s => s.hora_inicio === '09:00')).toEqual([]);
});

test('si falla la niñera de un día: los otros quedan, dice cuál falta y no se puede crear dos veces', async ({ page }) => {
  const e = await abrirApp(page, { datos: conDireccion() });
  await armar(page, { ninera: 'Ana Ficticia' });
  await page.fill('#agenda-pago-hora', '300'); // otro precio: queda tildado "Guardar como precio de Ana"
  await expect(page.locator('#agenda-guardar-precio')).toBeChecked();
  let n = 0;
  e.fallar = p => (p.tabla === 'solicitud_ninieras' && p.metodo === 'POST' && ++n === 2 ? { status: 500, message: 'falla simulada' } : undefined);
  await boton(page).click();
  const aviso = page.locator('#agenda-nueva-warn');
  await expect(aviso).toContainText('Con Ana Ficticia: lun 5 y vie 9. Guardados sin niñera: mié 7.');
  await expect(aviso).not.toContainText('falla simulada');
  await expect(toast(page, 'Precio de Ana Ficticia con esta familia guardado')).toBeVisible();
  await expect(boton(page)).toHaveCount(0);
  await page.locator('#editmodal button', { hasText: 'Cerrar' }).last().click();
  expect(e.db.solicitudes.filter(s => s.hora_inicio === '09:00').map(s => [s.fecha, s.estado]).sort()).toEqual([['2026-10-05', 'confirmada'], ['2026-10-07', 'sin_asignar'], ['2026-10-09', 'confirmada']]);
  expect(e.db.sittings_traslados.filter(r => r.notas === 'Asignado desde Agenda').map(r => r.fecha).sort()).toEqual(['2026-10-05', '2026-10-09']);
  verificarLimpio(e, RUIDO);
});

test('cerrar la ventana y abrir "Elegir niñeras" de otro pedido mientras guarda: se asignan los tres igual', async ({ page }) => {
  const e = await abrirApp(page, { datos: conDireccion() });
  await armar(page, { ninera: 'Ana Ficticia' });
  let soltar, llego;
  const llegoPrimero = new Promise(r => { llego = r; }), espera = new Promise(r => { soltar = r; });
  await page.route(/\/rest\/v1\/solicitud_ninieras/, async r => { if (r.request().method() === 'POST') { llego(); await espera; } return r.fallback(); });
  await boton(page).click();
  await llegoPrimero;
  await page.evaluate(() => { cerrarModal(); abrirModal('<input id="agenda-asignar-direccion" value=""><input id="agenda-asignar-pago" value="">'); });
  soltar();
  await expect(toast(page, 'Ana Ficticia quedó asignada lun 5, mié 7 y vie 9')).toBeVisible();
  await expect(page.locator('#editmodal #agenda-asignar-pago')).toBeVisible(); // la otra ventana queda
  expect(e.db.sittings_traslados.filter(r => r.notas === 'Asignado desde Agenda').map(r => r.pago_ninera)).toEqual([520, 520, 520]);
});

test('sin la dirección de la familia: la pide una vez y vale para todos los días', async ({ page }) => {
  const e = await abrirApp(page);
  await armar(page, { ninera: 'Ana Ficticia' });
  await boton(page).click();
  await expect(page.locator('#agenda-nueva-warn')).toContainText('Falta la dirección');
  await page.fill('#agenda-asignar-direccion', 'Calle Inventada 2');
  await boton(page).click();
  await expect(toast(page, 'Ana Ficticia quedó asignada')).toBeVisible();
  expect(e.db.solicitudes.filter(s => s.hora_inicio === '09:00' && s.estado === 'confirmada')).toHaveLength(3);
  expect(e.db.familias.find(f => f.id === ID.fDos).direccion).toBe('Calle Inventada 2');
});

test('375 px: los siete días entran en un renglón y se pueden tocar', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await abrirApp(page);
  await armar(page);
  const cajas = await page.locator('#agenda-dias .diabtn').evaluateAll(xs => xs.map(x => { const r = x.getBoundingClientRect(); return { y: Math.round(r.top), alto: r.height, der: r.right }; }));
  expect(cajas).toHaveLength(7);
  expect(new Set(cajas.map(c => c.y)).size).toBe(1);
  expect(Math.min(...cajas.map(c => c.alto))).toBeGreaterThanOrEqual(44);
  expect(Math.max(...cajas.map(c => c.der))).toBeLessThanOrEqual(375);
  await page.screenshot({ path: 'test-results/varios-dias-375.png' });
});
