// Borrador de la entrevista en la base (21/10/2026, tabla borradores): además del borrador del
// dispositivo, una copia en la base cada 5 segundos como mucho y al salir de cada campo, para
// seguir desde otro dispositivo. Sin la tabla, o si la base falla, todo sigue con el del
// dispositivo y sin avisos. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio } = require('./support/app');
const { ID, datosBase } = require('./support/datos');

const USUARIA = '00000000-0000-4000-8000-000000000001'; // la de la sesión de los tests
const CLAVE = 'entrevista:' + ID.cIntake;
async function agendar(page) {
  await irAModulo(page, 'rrhh');
  await page.evaluate(async () => { await agendarDesdeIntake(0); });
  await esperarQuieta(page);
}
const subidas = e => e.escrituras.filter(w => w.tabla === 'borradores' && w.metodo === 'POST');
const borrados = e => e.escrituras.filter(w => w.tabla === 'borradores' && w.metodo === 'DELETE');
const aviso = page => page.locator('#entrevista-borrador-aviso');

test('al salir de un campo, la copia en la base va enseguida, con la usuaria y la candidata', async ({ page }) => {
  const e = await abrirApp(page);
  await agendar(page);
  await page.fill('#f-notas', 'Muy buena impresión');
  await page.locator('#f-notas').blur();
  await expect.poll(() => subidas(e).at(-1)?.cuerpo.datos.campos['f-notas']).toBe('Muy buena impresión');
  const w = subidas(e).at(-1);
  expect(w.cuerpo).toMatchObject({ usuaria: USUARIA, clave: CLAVE });
  expect(w.cuerpo.datos.nombre).toBe('Lucía Muestra');
  expect(w.cuerpo.datos.campos['f-notas']).toBe('Muy buena impresión');
  expect(w.params.on_conflict).toBe('usuaria,clave');
  verificarLimpio(e);
});

test('mientras escribe, la primera copia va enseguida y después una cada 5 segundos como mucho (no una por tecla)', async ({ page }) => {
  const e = await abrirApp(page);
  await agendar(page);
  await page.locator('#f-notas').pressSequentially('Escribe sin parar', { delay: 20 }); // 17 teclas
  await page.waitForTimeout(1000);
  expect(subidas(e).length).toBe(1);
  await expect.poll(() => subidas(e).length, { timeout: 8000 }).toBe(2);
  expect(subidas(e).at(-1).cuerpo.datos.campos['f-notas']).toBe('Escribe sin parar');
  await page.waitForTimeout(1000);
  expect(subidas(e).length).toBe(2);
  verificarLimpio(e);
});

test('desde otro dispositivo (sin nada guardado ahí): ofrece el borrador de la base y lo pone', async ({ page, browser }) => {
  const e = await abrirApp(page);
  await agendar(page);
  await page.fill('#f-telefono', '099123456');
  await page.fill('#f-notas', 'Seguimos en el celular');
  await page.locator('#f-notas').blur();
  // Se espera la copia que ya lleva las notas: la primera sale enseguida al escribir el teléfono, sin
  // ellas, y con la máquina cargada la del blur puede tardar (01/11/2026, fallaba en el CI de la etapa 6).
  await expect.poll(() => subidas(e).at(-1)?.cuerpo.datos.campos['f-notas']).toBe('Seguimos en el celular');
  const fila ={ id: 'b2000000-0000-4000-8000-000000000001', ...subidas(e).at(-1).cuerpo };
  // El otro dispositivo: otro navegador, sin localStorage.
  const otro = await browser.newContext();
  const p2 = await otro.newPage();
  const e2 = await abrirApp(p2, { datos: { borradores: [fila] } });
  await agendar(p2);
  await expect(aviso(p2)).toContainText('Tenés un borrador de la entrevista de Lucía Muestra');
  await aviso(p2).getByRole('button', { name: 'Seguir' }).click();
  await expect(p2.locator('#f-telefono')).toHaveValue('099123456');
  await expect(p2.locator('#f-notas')).toHaveValue('Seguimos en el celular');
  verificarLimpio(e2);
  await otro.close();
  verificarLimpio(e);
});

test('si el del dispositivo es más nuevo que el de la base, se queda el del dispositivo', async ({ page }) => {
  const viejo = { id: 'b2000000-0000-4000-8000-000000000002', usuaria: USUARIA, clave: CLAVE, actualizado_at: '2026-10-01T12:00:00Z',
    datos: { nombre: 'Lucía Muestra', estado: { candidataId: ID.cIntake }, campos: { 'f-notas': 'Versión vieja de la base' }, zonas: {} } };
  const e = await abrirApp(page, { datos: { borradores: [viejo] } });
  await agendar(page);
  await page.fill('#f-notas', 'Versión nueva del dispositivo');
  await page.waitForTimeout(600);
  await irAModulo(page, 'agenda');
  await irAModulo(page, 'rrhh');
  await aviso(page).getByRole('button', { name: 'Seguir' }).click();
  await expect(page.locator('#f-notas')).toHaveValue('Versión nueva del dispositivo');
  verificarLimpio(e);
});

test('guardar a medias borra también la copia de la base', async ({ page }) => {
  const e = await abrirApp(page);
  await agendar(page);
  await page.fill('#f-notas', 'Algo');
  await page.locator('#f-notas').blur();
  await expect.poll(() => subidas(e).length).toBeGreaterThan(0);
  await page.locator('#btnGuardarEnCurso').click();
  await expect(page.locator('.toaststack')).toContainText('Entrevista guardada a medias');
  await expect.poll(() => borrados(e).length).toBeGreaterThan(0);
  expect(borrados(e)[0].params).toMatchObject({ usuaria: `eq.${USUARIA}`, clave: `eq.${CLAVE}` });
  expect(e.db.borradores.filter(f => f.clave === CLAVE)).toHaveLength(0);
  verificarLimpio(e);
});

test('base sin la tabla: sigue con el del dispositivo, sin errores ni más intentos', async ({ page }) => {
  const e = await abrirApp(page, { baseSinMigrar: true });
  await agendar(page);
  await page.fill('#f-notas', 'Sin tabla');
  await page.locator('#f-notas').blur();
  await page.fill('#f-telefono', '099');
  await page.locator('#f-telefono').blur();
  await page.waitForTimeout(600);
  expect(subidas(e)).toHaveLength(0); // el simulador contesta 404 antes de anotar la escritura
  await irAModulo(page, 'agenda');
  await irAModulo(page, 'rrhh');
  await aviso(page).getByRole('button', { name: 'Seguir' }).click();
  await expect(page.locator('#f-notas')).toHaveValue('Sin tabla');
  verificarLimpio(e, { ignorar: [/status of 404|status of 400/] });
});

test('si la base falla al copiar, no avisa nada y el borrador del dispositivo sigue', async ({ page }) => {
  const e = await abrirApp(page);
  e.fallar = ({ tabla }) => (tabla === 'borradores' ? { status: 500, message: 'falla simulada' } : undefined);
  await agendar(page);
  await page.fill('#f-notas', 'Con la base caída');
  await page.locator('#f-notas').blur();
  await expect.poll(() => e.fallidas || 0).toBeGreaterThan(0);
  await expect(page.locator('.toaststack .toast')).toHaveCount(0);
  await irAModulo(page, 'agenda');
  await irAModulo(page, 'rrhh');
  await aviso(page).getByRole('button', { name: 'Seguir' }).click();
  await expect(page.locator('#f-notas')).toHaveValue('Con la base caída');
  verificarLimpio(e, { ignorar: [/status of 500/] });
});

// 26/12/2026: la copia en la base se arma cuando le toca subir (hasta 5 segundos después). Si en el
// medio se abría otra candidata, se guardaba el formulario de una con la clave de la otra.
test.describe('cambiar de candidata mientras se escribe', () => {
  const OTRA = '00000000-0000-4000-8000-0000000c0a02';
  const abrirCandidata = (page, id) => page.evaluate(async x => { await agendarDesdeIntake(intakeItems.findIndex(c => c.id === x)); }, id);
  async function dosCandidatas(page) {
    const d = datosBase();
    d.candidatas.push({ ...d.candidatas[0], id: OTRA, nombre: 'Paula', apellido: 'Otra', telefono: '097000002' });
    const e = await abrirApp(page, { datos: d });
    await irAModulo(page, 'rrhh');
    await esperarQuieta(page);
    await abrirCandidata(page, ID.cIntake);
    await esperarQuieta(page);
    return e;
  }

  test('lo último escrito sube con su candidata y la otra no recibe nada', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.fill('#f-notas', 'Notas de Lucía');
    await expect.poll(() => subidas(e).length).toBe(1);
    await page.locator('#f-notas').pressSequentially(' y algo más'); // esta copia queda esperando los 5 segundos
    await abrirCandidata(page, OTRA);
    await expect(page.locator('#f-nombre')).toHaveValue('Paula Otra');
    await page.waitForTimeout(6000);
    expect(subidas(e).map(w => w.cuerpo.clave)).toEqual(subidas(e).map(() => CLAVE));
    expect(subidas(e).map(w => w.cuerpo.datos.nombre)).toEqual(subidas(e).map(() => 'Lucía Muestra'));
    expect(subidas(e).at(-1).cuerpo.datos.campos['f-notas']).toBe('Notas de Lucía y algo más');
    await expect(aviso(page)).toHaveCount(0);
    // Y al volver, lo de Lucía está entero.
    await abrirCandidata(page, ID.cIntake);
    await aviso(page).getByRole('button', { name: 'Seguir' }).click();
    await expect(page.locator('#f-notas')).toHaveValue('Notas de Lucía y algo más');
    await expect(page.locator('#f-nombre')).toHaveValue('Lucía Muestra');
    verificarLimpio(e);
  });

  test('un evento del formulario viejo mientras se dibuja el nuevo no crea un borrador de la otra', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.fill('#f-notas', 'Notas de Lucía');
    await page.evaluate(async x => {
      const viejo = document.getElementById('f-notas');
      const dibujar = renderEntrevista;
      renderEntrevista = async body => { // lo que hace el navegador al sacar el campo que tenía el foco
        viejo.dispatchEvent(new Event('change', { bubbles: true }));
        viejo.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        return dibujar(body);
      };
      await agendarDesdeIntake(intakeItems.findIndex(c => c.id === x));
    }, OTRA);
    await page.waitForTimeout(1000);
    await expect(aviso(page)).toHaveCount(0);
    expect(subidas(e).filter(w => w.cuerpo.clave !== CLAVE)).toHaveLength(0);
    expect(await page.evaluate(x => leerBorrador('entrevista:' + x), OTRA)).toBeNull();
    verificarLimpio(e);
  });

  test('tocar "Seguir" enseguida de escribir una entrevista de cero no pisa lo escrito', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.fill('#f-notas', 'Notas de Lucía');
    await page.waitForTimeout(600);
    await page.evaluate(async () => { dejarEntrevistaEnPantalla(); await limpiarForm(); });
    await expect(aviso(page)).toBeVisible();
    await page.evaluate(() => {
      const campo = document.getElementById('f-nombre');
      campo.value = 'Nueva Inventada';
      campo.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#entrevista-borrador-aviso .btn.primary').click();
    });
    await expect(page.locator('#f-notas')).toHaveValue('Notas de Lucía');
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => leerBorrador('entrevista:nueva')?.nombre)).toBe('Nueva Inventada');
    verificarLimpio(e);
  });

  for (const falla of [false, true]) {
    test(`abrir otra mientras se guarda a medias: cada una con lo suyo${falla ? ' (falla el guardado)' : ''}`, async ({ page }) => {
      const e = await dosCandidatas(page);
      await page.fill('#f-notas', 'Notas de Lucía');
      e.demoraEscrituras = 1200;
      if (falla) e.fallar = ({ tabla, metodo }) => (tabla === 'entrevistas' && metodo !== 'GET' ? { status: 500, message: 'falla simulada' } : undefined);
      await page.locator('#btnGuardarEnCurso').click();
      await abrirCandidata(page, OTRA);
      await expect(page.locator('#f-nombre')).toHaveValue('Paula Otra');
      await page.fill('#f-notas', 'Notas de Paula');
      if (!falla) await expect(page.locator('.toaststack')).toContainText('Entrevista guardada a medias');
      const filas = e.escrituras.filter(w => w.tabla === 'entrevistas' && w.metodo === 'POST').map(w => [].concat(w.cuerpo)[0]);
      if (!falla) expect(filas.map(f => [f.candidata_id, f.notas])).toEqual([[ID.cIntake, 'Notas de Lucía']]);
      const contacto = e.escrituras.filter(w => w.tabla === 'candidatas' && w.metodo === 'PATCH');
      expect(contacto).toHaveLength(1);
      expect(contacto[0].cuerpo.telefono).not.toBe('097000002');
      expect(await page.evaluate(() => [entrevistaState.candidataId, entrevistaState.entrevistaId ?? null, document.getElementById('warnArea').textContent])).toEqual([OTRA, null, '']);
      await page.waitForTimeout(600);
      expect(await page.evaluate(x => leerBorrador('entrevista:' + x)?.campos['f-notas'], OTRA)).toBe('Notas de Paula');
      expect(await page.evaluate(x => leerBorrador('entrevista:' + x)?.campos['f-notas'] ?? null, ID.cIntake)).toBe(falla ? 'Notas de Lucía' : null);
      if (!falla) verificarLimpio(e);
    });
  }

  test('abrir otra mientras se guarda la entrevista completa: no se vacía la que se abrió', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.evaluate(() => COMPETENCIAS.forEach(c => document.querySelector(`[data-score="${c.key}:4"]`).click()));
    await page.fill('#f-notas', 'Notas de Lucía');
    e.demoraEscrituras = 1200;
    await page.locator('#btnGuardar').click();
    await abrirCandidata(page, OTRA);
    await page.fill('#f-notas', 'Notas de Paula');
    await expect(page.locator('.toaststack')).toContainText('Candidata guardada');
    const fila = [].concat(e.escrituras.find(w => w.tabla === 'entrevistas' && w.metodo === 'POST').cuerpo)[0];
    expect(fila).toMatchObject({ candidata_id: ID.cIntake, notas: 'Notas de Lucía', total: 4 });
    await expect(page.locator('#f-nombre')).toHaveValue('Paula Otra');
    await expect(page.locator('#f-notas')).toHaveValue('Notas de Paula');
    verificarLimpio(e);
  });

  test('lo que se escribe mientras guarda a medias sigue en su borrador', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.fill('#f-notas', 'Primera parte');
    e.demoraEscrituras = 1000;
    await page.locator('#btnGuardarEnCurso').click();
    await page.fill('#f-notas', 'Primera parte y segunda');
    await expect(page.locator('.toaststack')).toContainText('Entrevista guardada a medias');
    await page.waitForTimeout(600);
    expect(await page.evaluate(x => leerBorrador('entrevista:' + x)?.campos['f-notas'], ID.cIntake)).toBe('Primera parte y segunda');
    expect(await page.evaluate(() => hayCambiosSinGuardar())).toBe(true);
    verificarLimpio(e);
  });

  const pestana = (page, tab) => page.locator(`[data-rrhhtab="${tab}"]`).click();
  const filasDe = (e, tabla, metodo) => e.escrituras.filter(w => w.tabla === tabla && w.metodo === metodo);

  test('entrevista de cero: cambiar de pestaña y volver mientras guarda no duplica nada', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.evaluate(() => limpiarForm());
    await page.fill('#f-nombre', 'Nueva Inventada');
    await page.fill('#f-notas', 'Notas de cero');
    e.demoraEscrituras = 1000;
    await page.locator('#btnGuardarEnCurso').click();
    await pestana(page, 'guardadas');
    await pestana(page, 'entrevista');
    await expect(page.locator('#rrhh-body')).toContainText('Terminando de guardar la entrevista');
    await expect(page.locator('#f-nombre')).toHaveValue('');
    await expect(aviso(page)).toHaveCount(0);
    expect(filasDe(e, 'candidatas', 'POST')).toHaveLength(1);
    expect(filasDe(e, 'entrevistas', 'POST')).toHaveLength(1);
    expect(await page.evaluate(() => [entrevistaState.candidataId ?? null, entrevistaState.entrevistaId ?? null, hayCambiosSinGuardar()])).toEqual([null, null, false]);
    verificarLimpio(e);
  });

  test('reabrir la misma candidata mientras guarda sigue en la misma fila', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.fill('#f-notas', 'Primera');
    e.demoraEscrituras = 800;
    await page.locator('#btnGuardarEnCurso').click();
    await pestana(page, 'intake');
    await abrirCandidata(page, ID.cIntake);
    await expect(page.locator('#f-notas')).toHaveValue('Primera');
    await page.fill('#f-notas', 'Primera y segunda');
    await page.locator('#btnGuardarEnCurso').click();
    await expect.poll(() => filasDe(e, 'entrevistas', 'PATCH').length).toBe(1);
    expect(filasDe(e, 'entrevistas', 'POST')).toHaveLength(1);
    verificarLimpio(e);
  });

  test('escribir mientras guarda y cambiar de pestaña: lo nuevo queda en el borrador, con la misma fila', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.fill('#f-notas', 'Primera');
    e.demoraEscrituras = 1000;
    await page.locator('#btnGuardarEnCurso').click();
    await page.fill('#f-notas', 'Primera y segunda');
    await pestana(page, 'guardadas');
    await expect(page.locator('.toaststack')).toContainText('Entrevista guardada a medias');
    await pestana(page, 'entrevista');
    await aviso(page).getByRole('button', { name: 'Seguir' }).click();
    await expect(page.locator('#f-notas')).toHaveValue('Primera y segunda');
    await page.locator('#btnGuardarEnCurso').click();
    await expect.poll(() => filasDe(e, 'entrevistas', 'PATCH').length).toBe(1);
    expect(filasDe(e, 'entrevistas', 'PATCH')[0].cuerpo.notas).toBe('Primera y segunda');
    expect(filasDe(e, 'entrevistas', 'POST')).toHaveLength(1);
    verificarLimpio(e);
  });

  test('si falla después de cambiar de pestaña, avisa de quién es y el borrador sigue', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.fill('#f-notas', 'Notas de Lucía');
    e.demoraEscrituras = 800;
    e.fallar = ({ tabla, metodo }) => (tabla === 'candidatas' && metodo === 'PATCH' ? { status: 500, message: 'falla simulada' } : undefined);
    await page.locator('#btnGuardarEnCurso').click();
    await pestana(page, 'guardadas');
    await expect(page.locator('.toaststack')).toContainText('No se guardó la entrevista de Lucía Muestra');
    await pestana(page, 'entrevista');
    await aviso(page).getByRole('button', { name: 'Seguir' }).click();
    await expect(page.locator('#f-notas')).toHaveValue('Notas de Lucía');
  });

  test('de cero: si falla la entrevista con la candidata ya creada, se retoma sin crear otra', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.evaluate(() => limpiarForm());
    await page.fill('#f-nombre', 'Nueva Inventada');
    await page.fill('#f-notas', 'Notas de cero');
    e.demoraEscrituras = 700;
    e.fallar = ({ tabla, metodo }) => (tabla === 'entrevistas' && metodo === 'POST' ? { status: 500, message: 'falla simulada' } : undefined);
    await page.locator('#btnGuardarEnCurso').click();
    await pestana(page, 'guardadas');
    await expect(page.locator('.toaststack')).toContainText('No se guardó la entrevista de Nueva Inventada');
    e.fallar = null;
    await pestana(page, 'entrevista');
    await aviso(page).getByRole('button', { name: 'Seguir' }).click();
    await expect(page.locator('#f-notas')).toHaveValue('Notas de cero');
    await page.locator('#btnGuardarEnCurso').click();
    await expect.poll(() => filasDe(e, 'entrevistas', 'POST').length).toBe(1);
    expect(filasDe(e, 'candidatas', 'POST')).toHaveLength(1);
  });

  test('de cero: lo escrito mientras se guarda la segunda parte no se pierde al cambiar de pestaña', async ({ page }) => {
    const e = await dosCandidatas(page);
    await page.evaluate(() => limpiarForm());
    await page.fill('#f-nombre', 'Nueva Inventada');
    e.demoraEscrituras = 1200;
    await page.locator('#btnGuardarEnCurso').click();
    await expect.poll(() => page.evaluate(() => !!entrevistaState.candidataId)).toBe(true);
    await page.fill('#f-notas', 'Escrito al final');
    await pestana(page, 'guardadas');
    await expect(page.locator('.toaststack')).toContainText('Entrevista guardada a medias');
    await pestana(page, 'entrevista');
    await aviso(page).getByRole('button', { name: 'Seguir' }).click();
    await expect(page.locator('#f-notas')).toHaveValue('Escrito al final');
    await page.locator('#btnGuardarEnCurso').click();
    await expect.poll(() => filasDe(e, 'entrevistas', 'PATCH').length).toBe(1);
    expect(filasDe(e, 'candidatas', 'POST')).toHaveLength(1);
    verificarLimpio(e);
  });
});
