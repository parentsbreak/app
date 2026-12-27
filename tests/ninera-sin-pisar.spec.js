// 27/12/2026: la niñera cambia su cuenta, zona, tipo o temporada desde su app mientras una admin tiene su
// ficha abierta en el panel. Guardar en el panel manda solo lo que cambió la admin, y si las dos tocaron lo
// mismo pregunta antes de pisar. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio } = require('./support/app');
const { datosBase, ID } = require('./support/datos');

const CUENTA_NUEVA = 'BROU 0001234567';
const DESPUES = '2026-10-04T18:30:00.123456+00:00';
const carla = e => e.db.ninieras.find(n => n.id === ID.nCarla);
const parches = e => e.escrituras.filter(w => w.tabla === 'ninieras' && w.metodo === 'PATCH');
const cuerpo = w => (typeof w.cuerpo === 'string' ? JSON.parse(w.cuerpo) : w.cuerpo);
const toasts = page => page.locator('.toaststack .toast');
const pregunta = page => page.locator('.confirmoverlay .confirmmsg', { hasText: 'Mientras editabas' });
const guardar = page => page.locator('#editmodal').getByRole('button', { name: 'Guardar', exact: true }).click();
// Lo que hace la app de la niñera en la base (ninera_guardar_perfil / ninera_guardar_temporada).
const cambiaPerfil = (e, campos) => Object.assign(carla(e), campos, { perfil_actualizado_en: DESPUES });
const cambiaTemporada = (e, campos) => Object.assign(carla(e), campos, { temporada_actualizada_en: DESPUES, temporada_fuente: 'app' });

async function abrirEditar(page, retocar = () => {}) {
  const datos = datosBase();
  retocar(datos.ninieras.find(n => n.id === ID.nCarla));
  const e = await abrirApp(page, { datos });
  await irAModulo(page, 'ninieras');
  await page.evaluate(id => editarNinera(id), ID.nCarla);
  await expect(page.locator('#ed-notas')).toBeVisible();
  return e;
}
async function abrirPanel(page) {
  const e = await abrirApp(page, { datos: datosBase() });
  await irAModulo(page, 'ninieras');
  await page.evaluate(() => { ninTempAbierto = true; ninTempVerTodas = true; renderTemporadasPanel(); });
  return e;
}
const fila = page => page.locator(`#temp-row-${ID.nCarla}`);

test('ella cambió la cuenta y la zona; la admin edita las notas: quedan los dos cambios, sin preguntar', async ({ page }) => {
  const e = await abrirEditar(page);
  cambiaPerfil(e, { cuenta_bancaria: [CUENTA_NUEVA], zona: 'Pocitos', tipo: 'Niñera' });
  await page.fill('#ed-notas', 'Nota de la admin');
  await guardar(page);
  await expect(toasts(page).filter({ hasText: 'Cambios guardados.' })).toBeVisible();
  expect(carla(e)).toMatchObject({ cuenta_bancaria: [CUENTA_NUEVA], zona: 'Pocitos', tipo: 'Niñera', notas: 'Nota de la admin' });
  expect(cuerpo(parches(e).at(-1))).toEqual({ notas: 'Nota de la admin' });
  verificarLimpio(e);
});

test('las dos cambiaron el tipo: pregunta con lo de ahora; Cancelar no guarda nada y no pierde lo escrito', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const e = await abrirEditar(page);
  cambiaPerfil(e, { tipo: 'Traslados', cuenta_bancaria: [CUENTA_NUEVA] });
  await page.selectOption('#ed-tipo', 'Niñera');
  await page.fill('#ed-notas', 'Nota de la admin');
  await guardar(page);
  await expect(pregunta(page)).toContainText('cambió el tipo (ahora: Traslados)');
  await expect(pregunta(page)).not.toContainText('cuenta');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator('#confirm-no').click();
  await expect(toasts(page).filter({ hasText: 'No se guardó nada' })).toBeVisible();
  expect(carla(e)).toMatchObject({ tipo: 'Traslados', cuenta_bancaria: [CUENTA_NUEVA], notas: null });
  await expect(page.locator('#ed-notas')).toHaveValue('Nota de la admin');
  // Vuelve a guardar y ahora sí elige lo suyo: la cuenta de ella sigue intacta.
  await guardar(page);
  await page.locator('#confirm-si').click();
  await expect(toasts(page).filter({ hasText: 'Cambios guardados.' })).toBeVisible();
  expect(carla(e)).toMatchObject({ tipo: 'Niñera', cuenta_bancaria: [CUENTA_NUEVA], notas: 'Nota de la admin' });
  verificarLimpio(e);
});

test('las dos dejaron el mismo valor: no hay nada que preguntar', async ({ page }) => {
  const e = await abrirEditar(page);
  cambiaPerfil(e, { tipo: 'Niñera' });
  await page.selectOption('#ed-tipo', 'Niñera');
  await guardar(page);
  await expect(toasts(page).filter({ hasText: 'Cambios guardados.' })).toBeVisible();
  verificarLimpio(e);
});

test('la cuenta que cambió ella se ve en la pregunta como texto', async ({ page }) => {
  const e = await abrirEditar(page, n => { n.cuenta_bancaria = ['0001111111']; });
  cambiaPerfil(e, { cuenta_bancaria: ['<img src=x onerror=window.__xss=1> 123'] });
  await page.locator('#ed-cb-filas .cb-numero').first().fill('0002222222');
  await guardar(page);
  await expect(pregunta(page)).toContainText('la cuenta bancaria (ahora: <img src=x');
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  verificarLimpio(e);
});

test('Editar: tocar la temporada conserva los lugares que ella marcó', async ({ page }) => {
  const e = await abrirEditar(page);
  await page.locator('.temp-editor[data-prefix="ed-temp"] .tq[data-q="0"]').click();
  await guardar(page);
  await expect(toasts(page).filter({ hasText: 'Cambios guardados.' })).toBeVisible();
  const n = carla(e);
  expect(n.temporada).toEqual({ [ID.zPunta]: [0] });
  expect(n.temporada_lugares).toMatchObject({ 0: 'punta', 4: 'fuera_pais', 5: { otro: 'Rocha' } });
  expect(n.zona).toContain('Punta del Este');
  verificarLimpio(e);
});

test('panel de temporadas: ella la cargó recién; pregunta, y Cancelar deja y muestra la suya', async ({ page }) => {
  const e = await abrirPanel(page);
  cambiaTemporada(e, { temporada: { [ID.zPunta]: [2] }, zona: 'Pocitos/Carrasco/Punta del Este' });
  await fila(page).locator('.tq[data-q="0"]').click();
  await fila(page).getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(pregunta(page)).toContainText('la temporada (ahora: En Punta del Este:');
  await page.locator('#confirm-no').click();
  await expect(toasts(page).filter({ hasText: 'No se guardó nada' })).toBeVisible();
  expect(carla(e).temporada).toEqual({ [ID.zPunta]: [2] });
  await expect(fila(page).locator('.tq.on')).toHaveCount(1);
  await expect(fila(page).locator('.tq[data-q="2"]')).toHaveClass(/on/);
  verificarLimpio(e);
});

test('panel de temporadas: cambió la zona en su perfil; se guarda la temporada sin pisarla', async ({ page }) => {
  const e = await abrirPanel(page);
  cambiaPerfil(e, { zona: 'Pocitos' });
  await fila(page).locator('.tq[data-q="0"]').click();
  await fila(page).getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(toasts(page).filter({ hasText: 'Temporada de Carla guardada.' })).toBeVisible();
  expect(carla(e).temporada).toEqual({ [ID.zPunta]: [0] });
  expect(carla(e).zona).toBe('Pocitos/Punta del Este');
  verificarLimpio(e);
});

test('si falla la relectura, avisa, no guarda y deja la ficha abierta', async ({ page }) => {
  const e = await abrirEditar(page);
  cambiaPerfil(e, { cuenta_bancaria: [CUENTA_NUEVA] });
  await page.fill('#ed-notas', 'Nota de la admin');
  await page.route(/\/rest\/v1\/ninieras\?select=tipo/, r => r.fulfill({ status: 500, json: { code: 'XX000', message: 'se cayó' } }));
  await guardar(page);
  await expect(toasts(page).filter({ hasText: 'No se pudo guardar: probá de nuevo y avisale a Diego si sigue pasando' })).toBeVisible();
  await expect(page.locator('#ed-notas')).toHaveValue('Nota de la admin');
  expect(carla(e)).toMatchObject({ cuenta_bancaria: [CUENTA_NUEVA], notas: null });
  verificarLimpio(e, { ignorar: [/status of 500/, /Failed to load resource/] });
});

test('sin conexión y doble toque: un solo intento, avisa y no se pierde lo escrito', async ({ page }) => {
  const e = await abrirEditar(page);
  await page.fill('#ed-notas', 'Nota de la admin');
  e.fallar = ({ tabla }) => tabla === 'ninieras' ? 'red' : undefined;
  await page.locator('#editmodal').getByRole('button', { name: 'Guardar', exact: true }).dblclick();
  await expect(toasts(page).filter({ hasText: 'No se pudo guardar' })).toHaveCount(1);
  await expect(page.locator('#ed-notas')).toHaveValue('Nota de la admin');
  e.fallar = null;
  await guardar(page);
  await expect(toasts(page).filter({ hasText: 'Cambios guardados.' })).toBeVisible();
  expect(parches(e)).toHaveLength(1);
  verificarLimpio(e, { ignorar: [/ERR_FAILED/, /Failed to fetch/, /\[Supabase\] al guardar/] });
});

test('aceptar un celular nuevo y después guardar la temporada: el celular no vuelve atrás en pantalla', async ({ page }) => {
  const datos = datosBase();
  Object.assign(datos.ninieras.find(n => n.id === ID.nCarla), { telefono_pendiente: '098000099', telefono_pendiente_en: DESPUES });
  const e = await abrirApp(page, { datos });
  await irAModulo(page, 'ninieras');
  await page.evaluate(() => { ninTempAbierto = true; ninTempVerTodas = true; renderTemporadasPanel(); });
  await page.evaluate(id => resolverCambioTelefono(id, true), ID.nCarla);
  cambiaPerfil(e, { zona: 'Pocitos' });
  await fila(page).locator('.tq[data-q="0"]').click();
  await fila(page).getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(toasts(page).filter({ hasText: 'Temporada de Carla guardada.' })).toBeVisible();
  expect(await page.evaluate(id => { const n = nineraPorId(id); return [n.telefono, n.telefono_pendiente]; }, ID.nCarla)).toEqual(['098000099', null]);
  verificarLimpio(e);
});

test('panel de temporadas: si ella guardó lo mismo que ya tenía, Cancelar igual desmarca lo de la admin', async ({ page }) => {
  const e = await abrirPanel(page);
  carla(e).temporada_actualizada_en = '2026-09-20T18:00:00+00:00'; // mismo día: la fila se pinta igual
  await fila(page).locator('.tq[data-q="0"]').click();
  await fila(page).getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(pregunta(page)).toBeVisible();
  await page.locator('#confirm-no').click();
  await expect(fila(page).locator('.tq.on')).toHaveCount(0);
  verificarLimpio(e);
});

// Un borrador escrito antes de que ella cambiara sus datos: se deja a medio editar, se recarga y se recupera.
async function conBorradorViejo(page, escribir, cambiosDeElla) {
  const e = await abrirEditar(page);
  await escribir();
  page.on('dialog', d => d.accept());
  await page.reload();
  await esperarQuieta(page);
  cambiaPerfil(e, cambiosDeElla);
  await irAModulo(page, 'ninieras');
  await page.evaluate(id => editarNinera(id), ID.nCarla);
  await page.locator('#modal-borrador-aviso').getByRole('button', { name: 'Recuperar' }).click();
  return e;
}
const preguntaBorrador = page => page.locator('.confirmoverlay .confirmmsg', { hasText: 'Después de que escribiste eso' });
const zonasMarcadas = page => page.evaluate(() => leerZonasChecklist('ed'));

test('recuperar un borrador viejo trae la nota y deja el tipo y la zona que cambió ella', async ({ page }) => {
  const e = await conBorradorViejo(page, () => page.fill('#ed-notas', 'Nota a medio escribir'), { tipo: 'Traslados', zona: 'Pocitos' });
  await expect(page.locator('#ed-notas')).toHaveValue('Nota a medio escribir');
  await expect(page.locator('#ed-tipo')).toHaveValue('Traslados');
  expect(await zonasMarcadas(page)).toBe('Pocitos');
  await expect(preguntaBorrador(page)).toHaveCount(0);
  await guardar(page);
  await expect(toasts(page).filter({ hasText: 'Cambios guardados.' })).toBeVisible();
  expect(carla(e)).toMatchObject({ tipo: 'Traslados', zona: 'Pocitos', notas: 'Nota a medio escribir' });
  verificarLimpio(e);
});

for (const [boton, tipo] of [['Cancelar', 'Traslados'], ['Poner lo mío', 'Niñera']]) {
  test(`recuperar un borrador con el mismo dato cambiado por las dos: pregunta, "${boton}" deja ${tipo}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await conBorradorViejo(page, async () => {
      await page.selectOption('#ed-tipo', 'Niñera');
      await page.fill('#ed-notas', 'Nota a medio escribir');
    }, { tipo: 'Traslados' });
    await expect(preguntaBorrador(page)).toContainText('cambió Tipo (ahora: Traslados)');
    await page.locator('.confirmoverlay:not(#editmodal)').getByRole('button', { name: boton }).click();
    await expect(page.locator('#ed-notas')).toHaveValue('Nota a medio escribir');
    await expect(page.locator('#ed-tipo')).toHaveValue(tipo);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    verificarLimpio(e);
  });
}

test('escribir antes de tocar "Recuperar" no se confunde con un cambio de ella', async ({ page }) => {
  const e = await abrirEditar(page);
  await page.fill('#ed-notas', 'Nota a medio escribir');
  page.on('dialog', d => d.accept());
  await page.reload();
  await esperarQuieta(page);
  await irAModulo(page, 'ninieras');
  await page.evaluate(id => editarNinera(id), ID.nCarla);
  await page.fill('#ed-notas', 'Otra');
  await page.fill('#ed-nombre', 'Carla Corregida');
  await page.locator('#modal-borrador-aviso').getByRole('button', { name: 'Recuperar' }).click();
  await expect(page.locator('#ed-notas')).toHaveValue('Nota a medio escribir');
  await expect(page.locator('#ed-nombre')).toHaveValue('Carla Corregida'); // no estaba en el borrador: queda
  await expect(preguntaBorrador(page)).toHaveCount(0);
  verificarLimpio(e);
});

test('si se queda con lo de ella y no había nada más, el aviso no dice que recuperó algo', async ({ page }) => {
  const e = await conBorradorViejo(page, () => page.selectOption('#ed-tipo', 'Niñera'), { tipo: 'Traslados' });
  await expect(preguntaBorrador(page)).toBeVisible();
  await page.locator('#confirm-no').click();
  await expect(toasts(page).filter({ hasText: 'No había nada más para recuperar' })).toBeVisible();
  await expect(page.locator('#ed-tipo')).toHaveValue('Traslados');
  verificarLimpio(e);
});
