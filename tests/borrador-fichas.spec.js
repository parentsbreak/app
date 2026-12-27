// 27/12/2026: el borrador de una ficha guardaba solo los campos comunes. Si la página se recargaba a medio
// editar, las cuentas, los hijos, la temporada, la foto y las categorías extra se perdían sin aviso.
// Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio } = require('./support/app');
const { datosBase, ID } = require('./support/datos');

const FOTO = 'https://ejemplo.invalid/ficticia.jpg';
const toasts = page => page.locator('.toaststack .toast');
const guardar = page => page.locator('#editmodal').getByRole('button', { name: 'Guardar', exact: true }).click();
const recuperar = page => page.locator('#modal-borrador-aviso').getByRole('button', { name: 'Recuperar' }).click();
const quincena = (page, q) => page.locator(`.temp-editor[data-prefix="ed-temp"] .tq[data-q="${q}"]`);
const carla = e => e.db.ninieras.find(n => n.id === ID.nCarla);
const SIN_FOTO = { ignorar: [/ERR_|Failed to load resource/] }; // la imagen ficticia no existe

function datos() {
  const d = datosBase();
  Object.assign(d.ninieras.find(n => n.id === ID.nCarla), { candidata_id: ID.cIntake, cuenta_bancaria: ['BROU 0001111111', 'Itaú 0002222222'] });
  Object.assign(d.candidatas.find(c => c.id === ID.cIntake), { estado: 'contratada', cocina: 'Sí', idiomas: 'Inglés' });
  Object.assign(d.familias.find(f => f.id === ID.fUno), { cuenta_bancaria: ['BROU 0003333333'] });
  return d;
}
async function abrir(page, modulo, fn, id) {
  const e = await abrirApp(page, { datos: datos() });
  page.on('dialog', d => d.accept());
  await irAModulo(page, modulo);
  await page.evaluate(([f, i]) => window.eval(f)(i), [fn, id]);
  await expect(page.locator('#editmodal.show')).toBeVisible();
  return e;
}
async function recargarYAbrir(page, modulo, fn, id) {
  await page.reload();
  await esperarQuieta(page);
  await irAModulo(page, modulo);
  await page.evaluate(([f, i]) => window.eval(f)(i), [fn, id]);
}
const abrirCarla = page => abrir(page, 'ninieras', 'editarNinera', ID.nCarla);
const recargarCarla = page => recargarYAbrir(page, 'ninieras', 'editarNinera', ID.nCarla);

test('ficha de la niñera: recuperar trae cuentas, temporada, foto y categorías extra, y se guardan', async ({ page }) => {
  const e = await abrirCarla(page);
  await page.locator('#ed-cb-filas .cb-numero').first().fill('0009999999');
  await quincena(page, 0).click();
  await page.evaluate(url => ponerFotoNinera(url), FOTO);
  await page.evaluate(() => agregarCampoExtraNinera('disponibilidad'));
  await page.locator('[data-campo="disponibilidad"]').fill('Tardes <b>y</b> "noches"');
  await page.locator('.field:has(> [data-campo="idiomas"])').getByRole('button', { name: 'Quitar esta categoría' }).click();
  await recargarCarla(page);
  await expect(page.locator('[data-campo="idiomas"]')).toHaveCount(1); // la ficha, como está en la base
  await recuperar(page);
  await expect(page.locator('#ed-cb-filas .cb-numero')).toHaveCount(2);
  await expect(page.locator('#ed-cb-filas .cb-numero').first()).toHaveValue('0009999999');
  await expect(quincena(page, 0)).toHaveClass(/on/);
  await expect(page.locator('#ed-foto-preview img')).toHaveAttribute('src', FOTO);
  await expect(page.locator('[data-campo="disponibilidad"]')).toHaveValue('Tardes <b>y</b> "noches"');
  await expect(page.locator('[data-campo="idiomas"]')).toHaveCount(0);
  await expect(page.locator('[data-campo="cocina"]')).toHaveValue('Sí');
  await guardar(page);
  await expect(toasts(page).filter({ hasText: 'Cambios guardados.' })).toBeVisible();
  expect(carla(e)).toMatchObject({ cuenta_bancaria: ['BROU 0009999999', 'Itaú 0002222222'], foto: FOTO, temporada: { [ID.zPunta]: [0] } });
  expect(e.db.candidatas.find(c => c.id === ID.cIntake)).toMatchObject({ disponibilidad: 'Tardes <b>y</b> "noches"', idiomas: null, cocina: 'Sí' });
  verificarLimpio(e, SIN_FOTO);
});

test('un segundo corte después de recuperar no pierde nada', async ({ page }) => {
  const e = await abrirCarla(page);
  await quincena(page, 0).click();
  await recargarCarla(page);
  await recuperar(page);
  await expect(quincena(page, 0)).toHaveClass(/on/);
  await recargarCarla(page);
  await recuperar(page);
  await expect(quincena(page, 0)).toHaveClass(/on/);
  verificarLimpio(e);
});

test('la cuenta la cambiaron las dos: pregunta con la de ahora', async ({ page }) => {
  const e = await abrirCarla(page);
  await page.locator('#ed-cb-filas .cb-numero').first().fill('0009999999');
  await page.reload();
  await esperarQuieta(page);
  Object.assign(carla(e), { cuenta_bancaria: ['BROU 0008888888'], perfil_actualizado_en: '2026-10-04T18:30:00+00:00' });
  await irAModulo(page, 'ninieras');
  await page.evaluate(id => editarNinera(id), ID.nCarla);
  await recuperar(page);
  await expect(page.locator('.confirmmsg', { hasText: 'Cuenta bancaria (ahora: BROU 0008888888)' })).toBeVisible();
  await page.locator('#confirm-no').click();
  await expect(page.locator('#ed-cb-filas .cb-numero')).toHaveCount(1);
  await expect(page.locator('#ed-cb-filas .cb-numero')).toHaveValue('0008888888');
  verificarLimpio(e);
});

test('lo que se cambia con un botón también pregunta antes de cerrar', async ({ page }) => {
  const e = await abrirCarla(page);
  await quincena(page, 0).click();
  await page.locator('#editmodal .modal-close').click();
  await expect(page.locator('.confirmmsg', { hasText: 'Tenés cambios sin guardar' })).toBeVisible();
  verificarLimpio(e);
});

test('abrir y cerrar sin tocar nada no pregunta ni deja borrador', async ({ page }) => {
  const e = await abrirCarla(page);
  await page.locator('#editmodal .modal-close').click();
  await expect(page.locator('#editmodal.show')).toHaveCount(0);
  await page.evaluate(id => editarNinera(id), ID.nCarla);
  await expect(page.locator('#modal-borrador-aviso')).toHaveCount(0);
  verificarLimpio(e);
});

test('una foto que termina de subir con otra ficha abierta no queda en esa otra', async ({ page }) => {
  const e = await abrirCarla(page);
  let soltar;
  const espera = new Promise(r => { soltar = r; });
  await page.route(/\/storage\/v1\/object\/ninieras-fotos\//, async r => { await espera; await r.fallback(); });
  const subiendo = page.waitForRequest(/\/storage\/v1\/object\/ninieras-fotos\//);
  await page.setInputFiles('#ed-foto-input', { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('ficticia') });
  await subiendo;
  await page.evaluate(id => { cerrarModal(); ninTempOmitidas.add(id); editarNinera(id); }, ID.nAna);
  await expect(page.locator('#ed-nombre')).toHaveValue('Ana Ficticia');
  const subida = page.waitForResponse(/\/storage\/v1\/object\/ninieras-fotos\//);
  soltar();
  await subida;
  await page.waitForFunction(() => new Promise(r => setTimeout(() => r(true), 50)));
  await expect(page.locator('#ed-foto-preview')).toHaveText('sin foto');
  expect(await page.evaluate(() => ninFotoUrlPendiente)).toBeNull();
  verificarLimpio(e);
});

test('ficha de la familia: recuperar trae los hijos y las cuentas (390 px)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const e = await abrir(page, 'familias', 'editarFamilia', ID.fUno);
  await page.locator('#editmodal').getByRole('button', { name: '+ Agregar hijo' }).click();
  await page.locator('.hf-nombre').last().fill('Hija Dos');
  await page.locator('.hf-edad-declarada').last().fill('4');
  await page.locator('#ed-fam-cb-filas .cb-numero').first().fill('0004444444');
  await recargarYAbrir(page, 'familias', 'editarFamilia', ID.fUno);
  await recuperar(page);
  expect(await page.evaluate(() => leerHijosFamilia('ed-fam'))).toMatchObject([{ nombre: 'Lola Ficticia', edad_declarada: 3, edad_declarada_en: '2026-09-01' }, { nombre: 'Nico Ficticio', fecha_nacimiento: '2021-06-15' }, { nombre: 'Hija Dos', edad_declarada: 4 }]);
  expect(await page.evaluate(() => leerCuentasBancarias('ed-fam'))).toEqual(['BROU 0004444444']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator('#ed-fam-hijos-list .hijofamilia-summary').first().click();
  await page.locator('#ed-fam-hijos-list').getByRole('button', { name: 'Quitar' }).first().click();
  await page.locator('#confirm-si').click();
  await expect(page.locator('.hijofamilia-row')).toHaveCount(2);
  verificarLimpio(e);
});

test('abrir otro modal encima apenas se escribió no vacía el borrador', async ({ page }) => {
  const e = await abrirCarla(page);
  // Sin esperar los 400 ms del borrador: el otro modal reemplaza la ficha enseguida.
  await page.evaluate(() => {
    const notas = document.getElementById('ed-notas');
    notas.value = 'Nota a medio escribir';
    notas.dispatchEvent(new Event('input', { bubbles: true }));
    abrirModalGruposZona('ed');
  });
  await page.waitForFunction(() => new Promise(r => setTimeout(() => r(true), 600)));
  await page.evaluate(id => editarNinera(id), ID.nCarla);
  await recuperar(page);
  await expect(page.locator('#ed-notas')).toHaveValue('Nota a medio escribir');
  expect(await page.evaluate(() => leerCuentasBancarias('ed'))).toEqual(['BROU 0001111111', 'Itaú 0002222222']);
  await expect(page.locator('#ed-extra-fields [data-campo]')).toHaveCount(await page.evaluate(() => FICHA_CAMPOS.filter(f => !['nombre', 'apellido', 'telefono', 'zona', 'fecha_nacimiento'].includes(f.key) && ninEditCandidataCache[f.key]).length));
  await expect(page.locator('[data-campo="idiomas"]')).toHaveValue('Inglés');
  verificarLimpio(e);
});

test('familia: una nota recuperada no pisa el hijo que cargó la otra admin; si las dos cambiaron los hijos, pregunta', async ({ page }) => {
  const e = await abrir(page, 'familias', 'editarFamilia', ID.fUno);
  await page.fill('#ed-fam-notas', 'Nota a medio escribir');
  await page.reload();
  await esperarQuieta(page);
  await irAModulo(page, 'familias');
  const conHijoNuevo = nombre => page.evaluate(([id, n]) => {
    const f = familiasItems.find(x => x.id === id);
    f.hijos = [...f.hijos, { nombre: n, fecha_nacimiento: '2022-02-02', colegio: null }];
    editarFamilia(id);
  }, [ID.fUno, nombre]);
  await conHijoNuevo('Hijo Tres');
  await recuperar(page);
  await expect(page.locator('#ed-fam-notas')).toHaveValue('Nota a medio escribir');
  await expect(page.locator('.hijofamilia-row')).toHaveCount(3);
  await page.locator('.hf-colegio').first().evaluate(el => { el.value = 'Colegio Ficticio'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await conHijoNuevo('Hija Cuatro');
  await recuperar(page);
  await expect(page.locator('.confirmmsg', { hasText: 'Hijos (ahora: Lola Ficticia' })).toContainText('Hija Cuatro');
  await page.locator('#confirm-no').click();
  await expect(page.locator('.hijofamilia-row')).toHaveCount(4);
  verificarLimpio(e);
});

test('"No va" sobre una temporada sin cargar también se recupera', async ({ page }) => {
  const datosAna = async () => { await page.evaluate(id => { ninTempOmitidas.add(id); editarNinera(id); }, ID.nAna); await expect(page.locator('#ed-notas')).toBeVisible(); };
  const e = await abrirApp(page, { datos: datos() });
  page.on('dialog', d => d.accept());
  await irAModulo(page, 'ninieras');
  await datosAna();
  await page.locator('#editmodal').getByRole('button', { name: 'No va' }).click();
  await page.reload();
  await esperarQuieta(page);
  await irAModulo(page, 'ninieras');
  await datosAna();
  await recuperar(page);
  await guardar(page);
  await expect(toasts(page).filter({ hasText: 'Cambios guardados.' })).toBeVisible();
  expect(e.db.ninieras.find(n => n.id === ID.nAna)).toMatchObject({ temporada: { [ID.zPunta]: [] }, temporada_fuente: 'sistema' });
  verificarLimpio(e);
});
