// Fijo desde la Agenda con una familia que no está cargada (26/12/2026): la base pide la familia, y antes
// salía su error en inglés. Ahora se crea ahí mismo, sin perder lo cargado. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, verificarLimpio } = require('./support/app');
const { ID } = require('./support/datos');

const RUIDO = { ignorar: [/Failed to load resource|\[Supabase\]/] };
const NUEVA = 'Familia Nueva Tres';
const posts = (e, tabla) => e.escrituras.filter(w => w.tabla === tabla && w.metodo === 'POST');
const crearBtn = page => page.locator('#agenda-familia-create button');
const ficha = page => page.locator('#agenda-familia-nueva');
const guardar = page => page.locator('#agenda-nueva-guardar');

async function hora(page, prefijo, hhmm) {
  const [hh, mm] = hhmm.split(':');
  await page.selectOption(`#${prefijo}-hh`, hh);
  await page.selectOption(`#${prefijo}-mm`, mm);
}
async function fijoACargar(page, familia = NUEVA) {
  await irAModulo(page, 'agenda');
  await page.locator('button', { hasText: '+ Nueva solicitud' }).first().click();
  await page.locator('#agenda-modo-repetir-btn').click();
  await page.fill('#agenda-familia', familia);
  await page.fill('#agenda-repetir-ninera', 'Carla Ejemplo');
  await page.locator('#agenda-repetir-dias .daybtn[data-dia="V"]').click();
  await hora(page, 'agenda-rep-hi', '10:00');
  await hora(page, 'agenda-rep-hf', '12:00');
}

test('al guardar avisa, abre la ficha, y con la familia creada el fijo se guarda con lo ya cargado', async ({ page }) => {
  const e = await abrirApp(page);
  await fijoACargar(page);
  await guardar(page).click();
  await expect(page.locator('#agenda-nueva-warn')).toContainText(`"${NUEVA}" no está cargada en Familias. Creala arriba y volvé a guardar.`);
  await expect(ficha(page)).toContainText('Familia nueva');
  expect(e.escrituras).toEqual([]);
  await page.fill('#agendafam-telefono', '099000123');
  await page.fill('#agendafam-cobro', '400');
  await ficha(page).locator('button', { hasText: 'Crear familia' }).dblclick(); // doble toque: una sola
  await expect(ficha(page)).toBeEmpty();
  await expect(page.locator('#agenda-nueva-warn')).toBeEmpty();
  await expect(page.locator('#agenda-repetir-ninera')).toHaveValue('Carla Ejemplo');
  expect(posts(e, 'familias')).toHaveLength(1);
  await guardar(page).click();
  await expect(page.locator('#editmodal')).toHaveCount(0);
  const fam = e.db.familias.find(f => f.nombre === NUEVA);
  expect(fam).toMatchObject({ telefono: '099000123', cobro_hora: 400 });
  expect([].concat(posts(e, 'asignaciones')[0].cuerpo)).toEqual([expect.objectContaining({ familia_id: fam.id, dias: ['V'], hora_inicio: '10:00', hora_fin: '12:00' })]);
  verificarLimpio(e);
});

// El caso real del 25/12/2026: todos los días y cruzando la medianoche. La base calcula las horas de cada
// día (supabase/pruebas/fijos_automaticos_bordes.sql, caso 7).
test('un fijo de todos los días de 20:00 a 03:00 con familia nueva se guarda', async ({ page }) => {
  const e = await abrirApp(page);
  await fijoACargar(page);
  for (const d of ['L', 'M', 'X', 'J', 'S', 'D']) await page.locator(`#agenda-repetir-dias .daybtn[data-dia="${d}"]`).click();
  await hora(page, 'agenda-rep-hi', '20:00');
  await hora(page, 'agenda-rep-hf', '03:00');
  await crearBtn(page).click();
  await page.fill('#agendafam-cobro', '400');
  await ficha(page).locator('button', { hasText: 'Crear familia' }).click();
  await expect(ficha(page)).toBeEmpty();
  await guardar(page).click();
  await expect(page.locator('#editmodal')).toHaveCount(0);
  const fila = [].concat(posts(e, 'asignaciones')[0].cuerpo)[0];
  expect(fila).toMatchObject({ hora_inicio: '20:00', hora_fin: '03:00' });
  expect([...fila.dias].sort()).toEqual(['D', 'J', 'L', 'M', 'S', 'V', 'X']);
  verificarLimpio(e);
});

test('el botón sale solo en un fijo y con una familia que no existe', async ({ page }) => {
  const e = await abrirApp(page);
  await fijoACargar(page);
  await expect(crearBtn(page)).toHaveText(`+ Familia nueva "${NUEVA}"`);
  await crearBtn(page).click();
  await expect(crearBtn(page)).toHaveCount(0);
  await page.locator('#agenda-modo-puntual-btn').click(); // puntual: la nueva entra solo con el nombre, como siempre
  await expect(ficha(page)).toBeEmpty();
  await expect(crearBtn(page)).toHaveCount(0);
  await page.locator('#agenda-modo-repetir-btn').click();
  await crearBtn(page).click();
  await page.fill('#agenda-familia', 'familia prueba uno');
  await expect(ficha(page)).toBeEmpty();
  await expect(crearBtn(page)).toHaveCount(0);
  verificarLimpio(e);
});

test('un nombre parecido a una familia cargada: el aviso la nombra', async ({ page }) => {
  const e = await abrirApp(page);
  await fijoACargar(page, 'Familia Prueva Uno');
  await guardar(page).click();
  await expect(page.locator('#agenda-nueva-warn')).toContainText('Si es "Familia Prueba Uno", elegila arriba.');
  expect(e.escrituras).toEqual([]);
  verificarLimpio(e);
});

test('si la base no deja crear la familia, lo dice, no se pierde nada y no se crea el fijo', async ({ page }) => {
  const e = await abrirApp(page);
  await fijoACargar(page);
  await crearBtn(page).click();
  e.fallar = ({ tabla }) => tabla === 'familias' ? { message: 'falla simulada' } : undefined;
  await ficha(page).locator('button', { hasText: 'Crear familia' }).click();
  await expect(page.locator('#agendafam-warn')).toContainText('falla simulada');
  await expect(page.locator('#agenda-repetir-ninera')).toHaveValue('Carla Ejemplo');
  expect(e.escrituras).toEqual([]);
  verificarLimpio(e, RUIDO);
});

test('si no se pudieron leer las familias, no ofrece crear una que quizás ya existe', async ({ page }) => {
  const e = await abrirApp(page);
  await page.route(/\/rest\/v1\/familias\?/, r => r.request().method() === 'GET' ? r.fulfill({ status: 500, json: { message: 'falla simulada' } }) : r.fallback());
  await fijoACargar(page, 'Familia Prueba Uno');
  await expect(crearBtn(page)).toHaveCount(0);
  await guardar(page).click();
  await expect(page.locator('#agenda-nueva-warn')).toContainText('No se pudieron leer las familias');
  expect(e.escrituras).toEqual([]);
  verificarLimpio(e, RUIDO);
});

test('una familia cargada, escrita con espacios: se reconoce y el fijo se guarda', async ({ page }) => {
  const e = await abrirApp(page);
  await fijoACargar(page, ' familia prueba uno ');
  await expect(crearBtn(page)).toHaveCount(0);
  await guardar(page).click();
  await expect(page.locator('#editmodal')).toHaveCount(0);
  expect([].concat(posts(e, 'asignaciones')[0].cuerpo)[0].familia_id).toBe(ID.fUno);
  expect(posts(e, 'familias')).toEqual([]);
  verificarLimpio(e);
});

test('con las familias todavía leyéndose no ofrece crear, y al guardar espera y la reconoce', async ({ page }) => {
  const e = await abrirApp(page);
  let soltar; const espera = new Promise(r => { soltar = r; });
  await page.route(/\/rest\/v1\/familias\?/, async r => { await espera; await r.fallback(); });
  await page.evaluate(() => { setModulo('agenda'); });
  await page.locator('button', { hasText: '+ Nueva solicitud' }).first().click();
  await page.locator('#agenda-modo-repetir-btn').click();
  await page.fill('#agenda-familia', 'Familia Prueba Uno');
  await expect(crearBtn(page)).toHaveCount(0);
  await page.fill('#agenda-repetir-ninera', 'Carla Ejemplo');
  await page.locator('#agenda-repetir-dias .daybtn[data-dia="V"]').click();
  await hora(page, 'agenda-rep-hi', '10:00');
  await hora(page, 'agenda-rep-hf', '12:00');
  await guardar(page).click();
  soltar();
  await expect(page.locator('#editmodal')).toHaveCount(0);
  expect(posts(e, 'asignaciones')).toHaveLength(1);
  expect(posts(e, 'familias')).toEqual([]);
  verificarLimpio(e);
});

test('si otra admin la creó mientras tanto, queda elegida y no se repite', async ({ page }) => {
  const e = await abrirApp(page);
  await fijoACargar(page);
  await crearBtn(page).click();
  e.db.familias.push({ ...e.db.familias[0], id: '20000000-0000-4000-8000-000000000077', nombre: NUEVA });
  await ficha(page).locator('button', { hasText: 'Crear familia' }).click();
  await expect(page.locator('.toaststack')).toContainText('ya estaba cargada');
  await expect(ficha(page)).toBeEmpty();
  expect(posts(e, 'familias')).toEqual([]);
  await guardar(page).click();
  await expect(page.locator('#editmodal')).toHaveCount(0);
  expect([].concat(posts(e, 'asignaciones')[0].cuerpo)[0].familia_id).toBe('20000000-0000-4000-8000-000000000077');
  verificarLimpio(e);
});

test('cerrar la ventana mientras se crea la familia: sin error, y dice que el fijo no se guardó', async ({ page }) => {
  const e = await abrirApp(page);
  await fijoACargar(page);
  await crearBtn(page).click();
  e.demoraEscrituras = 600;
  // La espera va antes del toque: en el CI el pedido salía antes de empezar a esperarlo (27/12/2026).
  const pedido = page.waitForRequest(r => r.method() === 'POST' && r.url().includes('/familias'));
  await ficha(page).locator('button', { hasText: 'Crear familia' }).click();
  await pedido;
  await page.evaluate(() => cerrarModal());
  await expect(page.locator('.toaststack')).toContainText('El fijo no se guardó');
  await expect(page.locator('.toaststack')).not.toContainText('error inesperado');
  verificarLimpio(e);
});

test('cancelar y volver a crear mientras se guarda: una sola familia', async ({ page }) => {
  const e = await abrirApp(page);
  await fijoACargar(page);
  await crearBtn(page).click();
  e.demoraEscrituras = 1200;
  // La espera va antes del toque: en el CI el pedido salía antes de empezar a esperarlo (27/12/2026).
  const pedido = page.waitForRequest(r => r.method() === 'POST' && r.url().includes('/familias'));
  await ficha(page).locator('button', { hasText: 'Crear familia' }).click();
  await pedido;
  await ficha(page).locator('button', { hasText: 'Cancelar' }).click();
  await crearBtn(page).click();
  await ficha(page).locator('button', { hasText: 'Crear familia' }).click();
  await expect(page.locator('.toaststack')).toContainText('Familia creada');
  await expect(ficha(page)).toBeEmpty();
  expect(posts(e, 'familias')).toHaveLength(1);
  verificarLimpio(e);
});

test('un nombre tramposo no ejecuta nada', async ({ page }) => {
  const e = await abrirApp(page);
  await fijoACargar(page, `X'"><img src=x onerror="window.__xss=1">`);
  await guardar(page).click();
  await expect(ficha(page)).toContainText('Familia nueva');
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  verificarLimpio(e);
});

test('390 px: la ficha entra en la pantalla', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const e = await abrirApp(page);
  await fijoACargar(page);
  await crearBtn(page).click();
  await expect(ficha(page).locator('button', { hasText: 'Crear familia' })).toBeVisible();
  expect(await page.evaluate(() => { const b = document.querySelector('#editmodal .confirmbox'); return b.scrollWidth - b.clientWidth; })).toBeLessThanOrEqual(0);
  if (process.env.CAPTURAS) await page.screenshot({ path: process.env.CAPTURAS + '/fijo-familia-nueva-390.png' });
  verificarLimpio(e);
});

test('registro de un sitting marcado como fijo sin la familia cargada: se guarda el registro y el aviso es claro', async ({ page }) => {
  const e = await abrirApp(page);
  await irAModulo(page, 'sittings');
  await page.locator('button[onclick^="abrirModalSitForm"]').first().click();
  await page.fill('#sit-familia', NUEVA);
  await page.fill('#sit-ninera', 'Carla Ejemplo');
  await page.evaluate(() => { onSitFamiliaInput(); onSitNineraInput(); });
  await page.fill('#sit-fecha', '2026-10-02');
  await hora(page, 'sit-horaini', '16:00');
  await hora(page, 'sit-horafin', '19:00');
  await page.check('#sit-esfijo');
  await page.locator('#sit-fijo-dias .daybtn[data-dia="V"]').click();
  await page.locator('#editmodal button', { hasText: 'Guardar registro' }).click();
  await expect(page.locator('.toaststack')).toContainText(`"${NUEVA}" no está cargada en Familias`);
  expect(posts(e, 'sittings_traslados')).toHaveLength(1);
  expect(posts(e, 'asignaciones')).toHaveLength(0);
  verificarLimpio(e);
});
