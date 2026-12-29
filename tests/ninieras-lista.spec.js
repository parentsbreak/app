// Lista de Niñeras (21/10/2026, pedidos de Paulina y Delfina en un video):
// - ordenada por la fecha de la entrevista, de la más nueva a la más vieja; las de antes de la
//   app, sin entrevista, al final;
// - en cada fila, cuántos sittings y traslados viene haciendo (sin cancelados ni previstos);
// - "Editar niñera" con una sola "Fecha de nacimiento" (estaba el calendario y además el texto).
// Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, verificarLimpio } = require('./support/app');
const { datosBase, sitting, ID } = require('./support/datos');

const C = n => `41000000-0000-4000-8000-00000000000${n}`;
function datos() {
  const d = datosBase();
  const cand = (n, nombre, extra = {}) => ({ ...d.candidatas[0], id: C(n), nombre, apellido: null, estado: 'contratada', ...extra });
  d.candidatas.push(cand(1, 'Ana'), cand(2, 'Bruno'), cand(3, 'Carla', { fecha_nacimiento: '2005-07-05' }));
  d.ninieras.find(n => n.id === ID.nAna).candidata_id = C(1);
  d.ninieras.find(n => n.id === ID.nBruno).candidata_id = C(2);
  d.ninieras.find(n => n.id === ID.nCarla).candidata_id = C(3);
  // Una cuarta, de antes de la app: sin candidata ni entrevista.
  d.ninieras.push({ ...d.ninieras[0], id: '30000000-0000-4000-8000-000000000009', nombre: 'Dora Antigua', candidata_id: null, telefono: '098000009', temporada_token: '60000000-0000-4000-8000-000000000009' });
  d.entrevistas = [
    { id: '42000000-0000-4000-8000-000000000001', candidata_id: C(1), fecha: '2026-03-10', estado: 'completa', created_at: '2026-03-10T12:00:00Z' },
    { id: '42000000-0000-4000-8000-000000000002', candidata_id: C(2), fecha: '2026-09-20', estado: 'completa', created_at: '2026-09-20T12:00:00Z' },
    { id: '42000000-0000-4000-8000-000000000003', candidata_id: C(3), fecha: '2026-06-01', estado: 'completa', created_at: '2026-06-01T12:00:00Z' },
    // Una a medias más nueva de Ana no le cambia la fecha: cuenta la completa.
    { id: '42000000-0000-4000-8000-000000000004', candidata_id: C(1), fecha: '2026-10-01', estado: 'en_curso', created_at: '2026-10-01T12:00:00Z' },
  ];
  // Trabajos: Bruno hace un traslado; Carla tiene uno cancelado (no cuenta).
  d.sittings_traslados.push(
    sitting('71000000-0000-4000-8000-000000000001', '2026-10-02', { ninera_id: ID.nBruno, ninera_nombre: 'Bruno Inventado', tipo: 'traslado', hora_fin: null }),
    sitting('71000000-0000-4000-8000-000000000002', '2026-10-02', { ninera_id: ID.nCarla, ninera_nombre: 'Carla Ejemplo', cancelado: true }),
  );
  return d;
}
const nombres = page => page.locator('#ninierasgrid .person-row .name').allInnerTexts();
const fila = (page, nombre) => page.locator('#ninierasgrid .person-row', { hasText: nombre });

test('ordenada por la fecha de la entrevista, de la más nueva a la más vieja; sin entrevista, al final', async ({ page }) => {
  const e = await abrirApp(page, { datos: datos() });
  await irAModulo(page, 'ninieras');
  expect(await nombres(page)).toEqual(['Bruno Inventado', 'Carla Ejemplo', 'Ana Ficticia', 'Dora Antigua']);
  // Filtrando, mantiene el mismo orden.
  await page.selectOption('#filt-tipo', 'Niñera');
  expect(await nombres(page)).toEqual(['Ana Ficticia', 'Dora Antigua']);
  verificarLimpio(e);
});

test('cada fila dice cuántos sittings y traslados viene haciendo (sin cancelados)', async ({ page }) => {
  const d = datos();
  // El previsto de mañana de Ana (datos.js, etapa 2) solo existe con los fijos automáticos
  // prendidos, como en producción: con la marca, la lista no lo cuenta.
  d.app_config = [...d.app_config, { id: 'fijos_automaticos', valor: { activo: true, dias: 14 }, actualizado_at: '2026-10-04T06:00:00Z' }];
  const e = await abrirApp(page, { datos: d });
  await irAModulo(page, 'ninieras');
  const deAna = d.sittings_traslados.filter(r => r.ninera_id === ID.nAna && !r.cancelado && r.estado !== 'previsto' && r.tipo === 'sitting').length;
  expect(deAna).toBeGreaterThan(1);
  await expect(fila(page, 'Ana Ficticia').locator('.nin-trabajos')).toHaveText(`${deAna} sittings`);
  const deBruno = d.sittings_traslados.filter(r => r.ninera_id === ID.nBruno && !r.cancelado && r.tipo === 'traslado').length;
  await expect(fila(page, 'Bruno Inventado').locator('.nin-trabajos')).toContainText(`${deBruno} traslado`);
  await expect(fila(page, 'Carla Ejemplo').locator('.nin-trabajos')).toHaveText('Sin sittings todavía');
  verificarLimpio(e);
});

test('si no se pueden leer las entrevistas, la lista sale igual, por nombre', async ({ page }) => {
  const e = await abrirApp(page, { datos: datos() });
  await page.route(/\/rest\/v1\/entrevistas/, r => r.fulfill({ status: 500, json: { message: 'falla simulada' } }));
  await irAModulo(page, 'ninieras');
  expect(await nombres(page)).toEqual(['Ana Ficticia', 'Bruno Inventado', 'Carla Ejemplo', 'Dora Antigua']);
  verificarLimpio(e, { ignorar: [/status of 500/] });
});

test('"Editar niñera": una sola "Fecha de nacimiento" (el calendario), y se guarda', async ({ page }) => {
  const e = await abrirApp(page, { datos: datos() });
  await irAModulo(page, 'ninieras');
  await page.evaluate(id => { ninTempOmitidas.add(id); editarNinera(id); }, ID.nCarla);
  const modal = page.locator('#editmodal');
  await expect(modal.locator('label', { hasText: /^Fecha de nacimiento$/ })).toHaveCount(1);
  await expect(modal.locator('#ed-fecha-nac')).toHaveValue('2005-07-05');
  await expect(modal.locator('[data-campo="fecha_nacimiento"]')).toHaveCount(0);
  await modal.locator('#ed-fecha-nac').fill('2005-07-06');
  await modal.getByRole('button', { name: /^Guardar/ }).last().click();
  await expect(modal).toHaveCount(0);
  const w = e.escrituras.filter(x => x.tabla === 'candidatas' && x.metodo === 'PATCH').at(-1);
  expect(w.cuerpo).toMatchObject({ fecha_nacimiento: '2005-07-06' });
  verificarLimpio(e);
});

// La edad debajo de la fecha (Delfina, 29/12/2026). Hoy es 04/10/2026.
test('"Editar niñera": la edad sale debajo de la fecha de nacimiento y cambia con ella', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const e = await abrirApp(page, { datos: datos() });
  await irAModulo(page, 'ninieras');
  await page.evaluate(id => { ninTempOmitidas.add(id); editarNinera(id); }, ID.nCarla);
  const edad = page.locator('#ed-edad'), fecha = page.locator('#ed-fecha-nac');
  await expect(edad).toHaveText('21 años');
  await fecha.fill('2003-10-04'); // cumple hoy
  await expect(edad).toHaveText('23 años');
  await fecha.fill('2003-10-05'); // cumple mañana
  await expect(edad).toHaveText('22 años');
  await edad.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/edad-ficha-390.png' });
  for (const rara of ['0002-10-05', '2030-01-01', '']) { // el año a medio escribir, una fecha futura, sin fecha
    await fecha.fill(rara);
    await expect(edad).toHaveText('');
  }
  verificarLimpio(e);
});

test('celular de 390 px: las filas entran en la pantalla', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const e = await abrirApp(page, { datos: datos() });
  await irAModulo(page, 'ninieras');
  await expect(fila(page, 'Ana Ficticia').locator('.nin-trabajos')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  verificarLimpio(e);
});

// Diego, 27/12/2026: eliminar borra también la cuenta de la app; el cartel lo tiene que decir bien claro.
test('eliminar una niñera: cartel importante, y sin confirmar no se borra nada', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const d = datos();
  Object.assign(d.ninieras.find(n => n.id === ID.nAna), { user_id: '40000000-0000-4000-8000-000000000001' });
  const e = await abrirApp(page, { datos: d });
  await irAModulo(page, 'ninieras');
  const eliminar = nombre => fila(page, nombre).getByRole('button', { name: /^Eliminar/ }).click();
  const cartel = page.locator('.confirmimportante');
  await eliminar('Ana Ficticia');
  await expect(cartel.locator('h2')).toHaveText('¿Eliminar a Ana Ficticia para siempre?');
  await expect(cartel).toContainText('También se borra para siempre su cuenta de la app: no va a poder entrar más.');
  await expect(cartel).toContainText('No se puede deshacer.');
  await expect(page.locator('.confirmoverlay')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: 'test-results/eliminar-ninera-390.png' });
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(cartel).toHaveCount(0);
  expect(e.escrituras.filter(w => w.metodo === 'DELETE')).toEqual([]);
  // Sin cuenta, no habla de la cuenta.
  await eliminar('Bruno Inventado');
  await expect(cartel).toContainText('Se borra su ficha completa.');
  await expect(cartel).not.toContainText('cuenta');
  await page.getByRole('button', { name: 'Eliminar para siempre' }).click();
  await expect(fila(page, 'Bruno Inventado')).toHaveCount(0);
  expect(e.escrituras.filter(w => w.metodo === 'DELETE').map(w => w.tabla)).toEqual(['ninieras']);
  verificarLimpio(e);
});

// Dar de baja (27/12/2026): sale de las listas sin perder la ficha, y se puede volver atrás.
test.describe('dar de baja', () => {
  const baja = (page, nombre) => fila(page, nombre).getByRole('button', { name: 'Dar de baja' }).click();
  const cartel = page => page.locator('.confirmoverlay .confirmmsg');
  const cambios = e => e.escrituras.filter(w => w.tabla === 'ninieras' && w.metodo === 'PATCH').map(w => w.cuerpo);
  const toasts = page => page.locator('.toaststack .toast');

  test('avisa lo que tiene por delante, la pasa a Inactivas y se vuelve a activar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const d = datos();
    d.asignaciones = [
      { ...d.asignaciones[0], id: '51000000-0000-4000-8000-000000000001', ninera_id: ID.nAna, ninera_nombre: 'Ana Ficticia', vigente_desde: '2026-09-01', vigente_hasta: null },
      { ...d.asignaciones[0], id: '51000000-0000-4000-8000-000000000002', ninera_id: ID.nAna, ninera_nombre: 'Ana Ficticia', vigente_desde: '2026-08-01', vigente_hasta: '2026-08-31' },
    ];
    d.sittings_traslados = [ // el día de su fijo se cuenta con el fijo; el reemplazo en el fijo de otra y el suelto, aparte
      sitting('72000000-0000-4000-8000-000000000001', '2026-10-12', { asignacion_id: d.asignaciones[0].id }),
      sitting('72000000-0000-4000-8000-000000000002', '2026-10-13', { asignacion_id: '51000000-0000-4000-8000-0000000000ff' }),
      sitting('72000000-0000-4000-8000-000000000003', '2026-10-14'),
      sitting('72000000-0000-4000-8000-000000000004', '2026-10-15', { cancelado: true }),
    ];
    const e = await abrirApp(page, { datos: d });
    await irAModulo(page, 'ninieras');
    await expect(page.locator('#nin-inactivas')).toHaveCount(0);
    await baja(page, 'Ana Ficticia');
    await expect(cartel(page)).toContainText('¿Dar de baja a Ana Ficticia?');
    await expect(cartel(page)).toContainText('tiene 1 fijo y 2 sittings o traslados por delante');
    await expect(page.locator('.confirmoverlay')).toHaveCSS('opacity', '1');
    await page.screenshot({ path: 'test-results/dar-de-baja-390.png' });
    await page.getByRole('button', { name: 'Cancelar' }).click();
    expect(cambios(e)).toEqual([]);

    await baja(page, 'Ana Ficticia');
    await page.locator('#confirm-si').last().click();
    await expect(toasts(page).last()).toHaveText('Ana Ficticia quedó de baja. Está al final de la lista, en Inactivas.');
    expect(cambios(e)).toEqual([{ activa: false }]);
    await expect(page.locator('#ninierasgrid .person-row', { hasText: 'Ana Ficticia' }).getByRole('button', { name: 'Ver ficha' })).toHaveCount(0);
    await page.locator('#nin-inactivas summary').click();
    await expect(page.locator('#nin-inactivas')).toContainText('Ana Ficticia');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.locator('#nin-inactivas').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/inactivas-390.png' });

    await page.locator('#nin-inactivas').getByRole('button', { name: 'Volver a activar' }).click();
    await expect(toasts(page).last()).toHaveText('Ana Ficticia está activa de nuevo.');
    await expect(fila(page, 'Ana Ficticia').getByRole('button', { name: 'Ver ficha' })).toBeVisible();
    expect(cambios(e)).toEqual([{ activa: false }, { activa: true }]);
    verificarLimpio(e);
  });

  test('buscando su nombre aparece aunque esté inactiva', async ({ page }) => {
    const d = datos();
    d.ninieras.find(n => n.id === ID.nAna).activa = false;
    const e = await abrirApp(page, { datos: d });
    await irAModulo(page, 'ninieras');
    await expect(page.locator('#nin-inactivas')).toHaveJSProperty('open', false);
    await page.fill('#filt-nombre', 'ana fic');
    await expect(page.locator('#nin-inactivas .name')).toBeVisible();
    await expect(page.locator('#ninierasgrid')).toContainText('Ninguna niñera coincide');
    await page.fill('#filt-nombre', ''); // al limpiar la búsqueda vuelve a quedar plegado
    await expect(page.locator('#nin-inactivas')).toHaveJSProperty('open', false);
    await page.locator('#nin-inactivas summary').click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: 'test-results/inactivas-1280.png' });
    verificarLimpio(e);
  });

  test('si la base falla, si no se pudo revisar la agenda y si otra admin la cambió: nunca un éxito falso', async ({ page }) => {
    const e = await abrirApp(page, { datos: datos() });
    await irAModulo(page, 'ninieras');
    e.fallar = ({ tabla, metodo }) => tabla === 'ninieras' && metodo === 'PATCH' ? { message: 'falla simulada' } : undefined;
    await page.route(/\/rest\/v1\/asignaciones\?select=id&/, r => r.fulfill({ status: 500, json: { message: 'falla simulada' } }));
    await baja(page, 'Bruno Inventado');
    await expect(cartel(page)).toContainText('No se pudo revisar si tiene fijos o sittings por delante');
    await page.locator('#confirm-si').click();
    await expect(toasts(page).last()).toContainText('No se pudo dar de baja: ');
    await expect(fila(page, 'Bruno Inventado')).toBeVisible();
    e.fallar = null;
    await expect(page.locator('.confirmoverlay')).toHaveCount(0);
    await baja(page, 'Bruno Inventado');
    e.db.ninieras.find(n => n.id === ID.nBruno).activa = false; // la dio de baja otra admin mientras miraba el cartel
    await page.locator('#confirm-si').click();
    await expect(toasts(page).last()).toContainText('alguien más la cambió recién');
    await expect(page.locator('#nin-inactivas summary')).toHaveText('Inactivas (1)');
    verificarLimpio(e, { ignorar: [/Failed to load resource/] });
  });
});
