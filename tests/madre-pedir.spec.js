// App de madres (familia/, 27/12/2026): el inicio, "Pedir una niñera" y un pedido sin confirmar. Hoy es domingo 04/10/2026, 12:00.
const { test, expect } = require('@playwright/test');
const { abrirAppFamilia, verificarLimpio, bajosParaElDedo } = require('./support/app');
const { CHICOS, CONOCIDAS } = require('./support/rpc-familia');

const PEDIR = 'rpc/familia_pedir', CANCELAR = 'rpc/familia_cancelar_pedido', INICIO = 'rpc/familia_inicio';
const de = (e, tabla) => e.escrituras.filter(w => w.tabla === tabla).map(w => w.cuerpo);
const RED = { ignorar: [/Failed to load resource/, /Failed to fetch/, /familia_/] };
const boton = (page, name, exact = true) => page.getByRole('button', { name, exact });
const seguir = page => boton(page, 'Seguir').click();
const enviar = page => boton(page, 'Enviar pedido').click();
const pregunta = (page, name) => expect(page.getByRole('heading', { name, level: 1 })).toBeFocused();
const inicio = page => expect(boton(page, 'Pedir una niñera')).toBeVisible();
const PEDIDO = { id: 'e1000000-0000-4000-8000-000000000001', tipo: 'puntual', fecha: '2026-10-10', dias: null, hora_inicio: '20:00', hora_fin: '01:00', origen: null, destino: null, estado: 'recibido' };
const sitting = (n, cambios) => ({ id: `f1000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`, tipo: 'sitting', fecha: '2026-10-04', hora_inicio: '18:00', hora_fin: '22:00', ninera: 'Ana', fijo: false, ...cambios });
// Hasta "¿Está bien así?" con un sitting del sábado 10.
async function hastaRevisar(page) {
  await boton(page, 'Pedir una niñera').click();
  await page.locator('#tipo-puntual').click();
  await boton(page, 'sábado 10 de octubre').click();
  for (let i = 0; i < 4; i++) await seguir(page);
  await pregunta(page, '¿Está bien así?');
}

test.describe('app de madres: el inicio', () => {
  test('sin nada: saluda, invita a pedir y no ofrece repetir', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await inicio(page);
    await expect(page.locator('main')).toContainText('Todavía no hay nada.');
    await expect(page.locator('.rep')).toHaveCount(0);
    verificarLimpio(e);
  });

  test('lo de hoy, lo que viene en orden y los pedidos abiertos', async ({ page }) => {
    const e = await abrirAppFamilia(page, { familia: { pedidos: [{ ...PEDIDO, estado: 'buscando' }, { ...PEDIDO, id: 'x2', tipo: 'fijo', dias: ['S', 'L'], fecha: '2026-10-20' }],
      proximos: [sitting(1), sitting(2, { fecha: '2026-10-05', ninera: 'Martina' }), sitting(3, { fecha: '2026-10-12', ninera: null }), sitting(4, { fecha: '2026-10-13', tipo: 'traslado', hora_fin: null })] } });
    await expect(page.locator('.casa')).toContainText('Hoy a las 18:00 va Ana.');
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toHaveText([/Va Ana\s*18:00 a 22:00/, /Mañana\s*18:00 a 22:00\. Va Martina/, /Sábado 10 de octubre\s*Estamos buscando/,
      /Lunes 12 de octubre\s*18:00 a 22:00\. Falta definir quién va/, /Martes 13 de octubre\s*A las 18:00\. Traslado con Ana/, /Todos los lunes y sábados\s*Recibimos/]);
    verificarLimpio(e);
  });

  test('uno de hoy que ya terminó dice "Fue"; el de anoche que sigue dice "Va"', async ({ page }) => {
    const e = await abrirAppFamilia(page, { familia: { proximos: [sitting(1, { fecha: '2026-10-03', hora_inicio: '22:00', hora_fin: '13:00' }), sitting(2, { hora_inicio: '08:00', hora_fin: '11:30', ninera: 'Martina' })] } });
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toHaveText([/Va Ana/, /Fue Martina/]);
    verificarLimpio(e);
  });

  test('con muchos muestra seis y "Ver todo"', async ({ page }) => {
    const e = await abrirAppFamilia(page, { familia: { proximos: Array.from({ length: 9 }, (_, n) => sitting(n, { fecha: `2026-10-${10 + n}` })) } });
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toHaveCount(6);
    await boton(page, 'Ver todo (9)').click();
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toHaveCount(9);
    verificarLimpio(e);
  });

  test('un nombre con código no se ejecuta', async ({ page }) => {
    const mal = '<img src=x onerror="window.mal=1">';
    const e = await abrirAppFamilia(page, { familia: { proximos: [sitting(1, { ninera: mal })], chicos: [{ id: CHICOS[0].id, nombre: mal, edad: null }, CHICOS[1]], conocidas: [{ ...CONOCIDAS[0], nombre: mal }],
      pedidos: [{ ...PEDIDO, tipo: 'traslado', origen: mal, destino: mal, hora_fin: null }] } });
    await page.locator('.fila', { hasText: 'Sábado 10' }).click();
    await expect(page.locator('main')).toContainText('Desde <img');
    await page.goBack();
    await hastaRevisar(page);
    expect(await page.evaluate(() => window.mal)).toBeUndefined();
    verificarLimpio(e);
  });

  test('base sin la migración: dice que llega pronto', async ({ page }) => {
    const e = await abrirAppFamilia(page, { baseSinMigrar: true });
    await expect(page.getByText('Muy pronto')).toBeVisible();
    await expect(boton(page, 'Pedir una niñera')).toHaveCount(0);
    verificarLimpio(e, RED);
  });

  test('sin conexión: lo dice y deja reintentar', async ({ page }) => {
    const e = await abrirAppFamilia(page, { fallar: p => p.tabla === INICIO ? 'red' : undefined });
    await expect(boton(page, 'Reintentar')).toBeVisible();
    e.fallar = null;
    await boton(page, 'Reintentar').click();
    await inicio(page);
    verificarLimpio(e, RED);
  });

  test('al volver a la app se actualiza, y nunca mientras está pidiendo', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    const volver = () => page.evaluate(() => { datosFamiliaEn = 0; document.dispatchEvent(new Event('visibilitychange')); });
    e.familia.proximos = [sitting(1)];
    await volver();
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toContainText('Va Ana');
    await boton(page, 'Pedir una niñera').click();
    const antes = e.escrituras.length;
    await volver();
    await pregunta(page, '¿Qué necesitás?');
    expect(e.escrituras.length).toBe(antes);
    verificarLimpio(e);
  });
});

test.describe('app de madres: pedir', () => {
  test('una vez: del tipo al pedido enviado, y volver lleva al inicio', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await boton(page, 'Pedir una niñera').click();
    await pregunta(page, '¿Qué necesitás?');
    await page.locator('#tipo-puntual').click();
    await pregunta(page, '¿Qué día?');
    await expect(boton(page, 'Seguir')).toBeDisabled();
    await expect(page.locator('#dia-2026-10-03')).toBeDisabled();
    await boton(page, 'sábado 10 de octubre').click();
    await expect(boton(page, 'sábado 10 de octubre')).toBeFocused();
    await seguir(page);
    await pregunta(page, '¿De qué hora a qué hora?');
    await expect(page.locator('main')).toContainText('Son 4 h. Termina al día siguiente.');
    await boton(page, 'Hasta, media hora después').click();
    await expect(page.locator('main')).toContainText('Son 4 h 30.');
    await seguir(page);
    await pregunta(page, '¿Con quién se queda?');
    await page.locator('.gran', { hasText: 'Tomás' }).click();
    await seguir(page);
    await pregunta(page, '¿Quién te gustaría?');
    await page.locator('.gran', { hasText: 'Martina' }).click();
    await page.locator('.gran', { hasText: 'Ana' }).click();
    await expect(page.locator('.tilde')).toHaveText(['2', '1']);
    await seguir(page);
    await pregunta(page, '¿Está bien así?');
    await expect(page.locator('main')).toContainText('Martina y Ana');
    await page.getByLabel('¿Algo más?').fill('Cenan antes');
    await enviar(page);
    await expect(page.getByRole('heading', { name: 'Sábado 10 de octubre' })).toBeVisible();
    await expect(page.locator('main')).toContainText('Hasta entonces no está confirmado.');
    expect(de(e, PEDIR)).toEqual([{ p_id: expect.stringMatching(/^[0-9a-f-]{36}$/), p_pedido: { tipo: 'puntual', fecha: '2026-10-10', hora_inicio: '20:00', hora_fin: '00:30', chicos: [CHICOS[0].id],
      preferidas: [CONOCIDAS[1].id, CONOCIDAS[0].id], nota: 'Cenan antes' } }]);
    await page.goBack();
    await inicio(page);
    await expect(page.locator('.rep')).toHaveCount(0); // sin borrador
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toContainText('Recibimos tu pedido');
    verificarLimpio(e);
  });

  test('todas las semanas: propone el primer día que viene, y se puede cambiar', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await boton(page, 'Pedir una niñera').click();
    await page.locator('#tipo-fijo').click();
    await expect(boton(page, 'Seguir')).toBeDisabled();
    await boton(page, 'miércoles').click();
    await expect(page.locator('.cuenta')).toHaveText('Miércoles 7 de octubre');
    await boton(page, 'lunes').click();
    await expect(page.locator('.cuenta')).toHaveText('Lunes 5 de octubre');
    await boton(page, 'lunes 12 de octubre').click();
    await boton(page, 'viernes').click();
    await expect(page.locator('.cuenta')).toHaveText('Lunes 12 de octubre'); // eligió ella: no se pisa
    for (let i = 0; i < 4; i++) await seguir(page);
    await expect(page.locator('main')).toContainText('Todos los lunes, miércoles y viernes');
    await enviar(page);
    await expect(page.locator('main')).toContainText('para armarlo');
    expect(de(e, PEDIR)[0].p_pedido).toMatchObject({ tipo: 'fijo', fecha: '2026-10-12', dias: ['X', 'L', 'V'], hora_inicio: '16:00', hora_fin: '19:00' });
    verificarLimpio(e);
  });

  test('un traslado: pide de dónde a dónde', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await boton(page, 'Pedir una niñera').click();
    await page.locator('#tipo-traslado').click();
    await boton(page, 'lunes 5 de octubre').click();
    await seguir(page);
    await page.getByLabel('Desde').fill('El colegio');
    await expect(boton(page, 'Seguir')).toBeDisabled();
    await page.locator('#viaje-destino').fill('Casa');
    await page.locator('#ini-hora').fill('12:20'); // una hora que no cae en la media
    await seguir(page);
    await pregunta(page, '¿Quiénes viajan?');
    await seguir(page);
    await seguir(page);
    await expect(page.locator('main')).toContainText('Desde El colegio hasta Casa');
    await enviar(page);
    await expect(page.locator('main')).toContainText('Desde El colegio hasta Casa, a las 12:20');
    expect(de(e, PEDIR)[0].p_pedido).toMatchObject({ tipo: 'traslado', hora_inicio: '12:20', origen: 'El colegio', destino: 'Casa' });
    expect(de(e, PEDIR)[0].p_pedido).not.toHaveProperty('hora_fin');
    verificarLimpio(e);
  });

  test('un solo chico y ninguna conocida: no pregunta lo que ya sabe', async ({ page }) => {
    const e = await abrirAppFamilia(page, { familia: { chicos: [CHICOS[0]], conocidas: [] } });
    await boton(page, 'Pedir una niñera').click();
    await page.locator('#tipo-puntual').click();
    await boton(page, 'sábado 10 de octubre').click();
    await seguir(page);
    await seguir(page);
    await pregunta(page, '¿Está bien así?');
    await enviar(page);
    await expect(page.locator('.pasos')).toBeVisible();
    expect(de(e, PEDIR)[0].p_pedido).toMatchObject({ chicos: [CHICOS[0].id], preferidas: [] });
    verificarLimpio(e);
  });

  test('repetir el último: solo pregunta el día', async ({ page }) => {
    const e = await abrirAppFamilia(page, { familia: { ultimo: { fecha: '2026-09-26', hora_inicio: '20:00', hora_fin: '00:30', ninera: 'Ana', ninera_id: CONOCIDAS[0].id } } });
    await expect(page.locator('.rep')).toContainText('Sábado, 20:00 a 00:30, con Ana');
    await page.locator('.rep').click();
    await pregunta(page, '¿Qué día?');
    await boton(page, 'sábado 10 de octubre').click();
    await seguir(page);
    await pregunta(page, '¿Está bien así?');
    await expect(page.locator('main')).toContainText('20:00 a 00:30');
    verificarLimpio(e);
  });

  test('"Cambiar" vuelve a la pregunta y de ahí a revisar', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    await page.locator('.fila', { hasText: 'Sábado 10' }).click();
    await boton(page, 'viernes 9 de octubre').click();
    await seguir(page);
    await pregunta(page, '¿Está bien así?');
    await expect(page.locator('main')).toContainText('Viernes 9 de octubre');
    verificarLimpio(e);
  });

  test('hoy a una hora que ya pasó: lo dice y no deja seguir', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await boton(page, 'Pedir una niñera').click();
    await page.locator('#tipo-puntual').click();
    await boton(page, 'domingo 4 de octubre').click();
    await seguir(page);
    await page.locator('#ini-hora').fill('11:00');
    await expect(page.locator('main')).toContainText('Esa hora ya pasó.');
    await expect(boton(page, 'Seguir')).toBeDisabled();
    await page.locator('#ini-hora').fill('19:00');
    await expect(boton(page, 'Seguir')).toBeEnabled();
    await page.locator('#fin-hora').fill('19:00');
    await expect(page.locator('main')).toContainText('Elegí a qué hora termina.');
    await expect(boton(page, 'Seguir')).toBeDisabled();
    verificarLimpio(e);
  });

  test('las horas: adelantar "Desde" nunca deja un sitting de 23 horas', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await boton(page, 'Pedir una niñera').click();
    await page.locator('#tipo-puntual').click();
    await boton(page, 'sábado 10 de octubre').click();
    await seguir(page);
    for (let i = 0; i < 10; i++) await boton(page, 'Desde, media hora después').click();
    await expect(page.locator('main')).toContainText('Son 1 h.');
    await boton(page, 'Hasta, media hora antes').click();
    await expect(page.locator('main')).toContainText('Son 1 h.');
    verificarLimpio(e);
  });

  test('recargar a mitad deja donde estaba; cerrar guarda lo elegido para seguir', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    await page.getByLabel('¿Algo más?').fill('Con la perra adentro');
    await page.reload();
    await expect(page.getByLabel('¿Algo más?')).toHaveValue('Con la perra adentro');
    await boton(page, 'Cerrar').click();
    await expect(page.locator('.rep')).toContainText('Seguir con el pedido que dejaste');
    await expect(page.locator('.rep')).toContainText('Sábado 10 de octubre');
    await page.locator('.rep').click();
    await expect(page.getByLabel('¿Algo más?')).toHaveValue('Con la perra adentro');
    verificarLimpio(e);
  });

  test('cerrar sesión borra lo que quedó a medias', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    await boton(page, 'Cerrar').click();
    await boton(page, 'Cerrar sesión').click();
    await expect(page.getByLabel('Tu celular')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('pb-familia-pedido'))).toBeNull();
    verificarLimpio(e);
  });

  test('el borrador de otra cuenta, roto o que ya llegó no aparece', async ({ page }) => {
    const e = await abrirAppFamilia(page, { familia: { pedidos: [PEDIDO] } });
    for (const guardado of ['{roto', JSON.stringify({ de: 'otra', f: { tipo: 'puntual' } }), JSON.stringify({ de: 'X', f: { id: PEDIDO.id, tipo: 'puntual', chicos: [], preferidas: [] } })]) {
      await page.evaluate(g => localStorage.setItem('pb-familia-pedido', g.replace('"X"', JSON.stringify(sesionFamilia.user.id))), guardado);
      await page.reload();
      await inicio(page);
      await expect(page.locator('.rep')).toHaveCount(0);
    }
    verificarLimpio(e, { ignorar: [/borrador del pedido/] });
  });
});

test.describe('app de madres: lo que encontró la revisión', () => {
  const seCorta = e => { // la base lo guarda, pero la respuesta no llega
    const real = e.rpc.familia_pedir;
    e.rpc.familia_pedir = a => { real(a); throw Object.assign(new Error('x'), { rpc: { status: 504, message: 'timeout' } }); };
    return () => { e.rpc.familia_pedir = real; };
  };

  test('llegó sin que nos enteráramos: al cerrar no ofrece seguirlo', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    seCorta(e);
    await enviar(page);
    await expect(page.locator('#pedido-error')).toContainText('No pudimos enviar');
    await boton(page, 'Cerrar').click();
    await page.reload();
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toContainText('Recibimos tu pedido');
    await expect(page.locator('.rep')).toHaveCount(0);
    verificarLimpio(e, RED);
  });

  test('reenviar uno que se canceló crea otro de verdad', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    const volver = seCorta(e);
    await enviar(page);
    await expect(page.locator('#pedido-error')).toContainText('No pudimos enviar');
    volver();
    const viejo = e.familia.pedidos[0].id;
    e.rpc.familia_cancelar_pedido({ p_id: viejo });
    await enviar(page);
    await expect(page.locator('.pasos')).toBeVisible();
    expect(e.familia.pedidos).toHaveLength(1);
    expect(e.familia.pedidos[0].id).not.toBe(viejo);
    verificarLimpio(e, RED);
  });

  test('ya confirmado y con un cambio: dice que el cambio no entró', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    const volver = seCorta(e);
    await enviar(page);
    await expect(page.locator('#pedido-error')).toContainText('No pudimos enviar');
    volver();
    e.familia.pedidos = []; // el equipo lo confirmó
    await page.getByLabel('¿Algo más?').fill('Un cambio');
    await enviar(page);
    await expect(page.locator('.nota')).toContainText('sin tu último cambio');
    await expect(page.locator('.toast')).toHaveCount(0);
    verificarLimpio(e, RED);
  });

  test('mientras se envía no se puede salir ni cambiar nada, tampoco con el gesto de volver', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    e.demoraEscrituras = 1200;
    await enviar(page);
    expect(await page.evaluate(() => document.getElementById('app').inert)).toBe(true);
    await page.evaluate(() => history.back());
    await page.waitForTimeout(300);
    await expect(page.locator('h1')).toHaveText('¿Está bien así?');
    await expect(page.locator('.pasos')).toBeVisible();
    expect(await page.evaluate(() => document.getElementById('app').inert)).toBe(false);
    expect(de(e, PEDIR)).toHaveLength(1);
    await page.goBack();
    await inicio(page);
    verificarLimpio(e);
  });

  test('si nadie contesta, deja de esperar, avisa y reintentar no duplica', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    await page.evaluate(() => { ESPERA_ENVIO_PEDIDO = 200; });
    e.demoraEscrituras = 700;
    await enviar(page);
    await expect(page.locator('#pedido-error')).toContainText('No pudimos enviar tu pedido.');
    await page.evaluate(() => { ESPERA_ENVIO_PEDIDO = 20000; });
    await enviar(page);
    await expect(page.locator('.pasos')).toBeVisible();
    expect(e.familia.pedidos).toHaveLength(1);
    verificarLimpio(e, RED);
  });

  test('se vence la sesión: lo dice y no pierde lo escrito', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    await page.getByLabel('¿Algo más?').fill('Con la perra adentro');
    await page.evaluate(() => sbf.auth.signOut({ scope: 'local' })); // no pasa por "Cerrar sesión"
    await expect(page.getByLabel('Tu celular')).toBeVisible();
    await expect(page.locator('.toast')).toContainText('Se venció tu sesión.');
    expect(await page.evaluate(() => localStorage.getItem('pb-familia-pedido'))).toContain('Con la perra adentro');
    verificarLimpio(e);
  });

  test('seguir uno a medias retoma en la pregunta que faltaba', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await boton(page, 'Pedir una niñera').click();
    await page.locator('#tipo-puntual').click();
    await boton(page, 'sábado 10 de octubre').click();
    await seguir(page);
    await boton(page, 'Cerrar').click();
    await page.locator('.rep').click();
    await pregunta(page, '¿De qué hora a qué hora?');
    verificarLimpio(e);
  });

  test('abrir "Pedir" y cerrar no pisa el que quedó a medias ni inventa otro', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    const abrirYCerrar = async () => { await boton(page, 'Pedir una niñera').click(); await boton(page, 'Cerrar').click(); await inicio(page); };
    await abrirYCerrar();
    await expect(page.locator('.rep')).toHaveCount(0);
    await hastaRevisar(page);
    await boton(page, 'Cerrar').click();
    await abrirYCerrar();
    await expect(page.locator('.rep')).toContainText('Sábado 10 de octubre');
    verificarLimpio(e);
  });

  test('cambiar de "Todas las semanas" a "Una vez" no deja un día que no eligió', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await boton(page, 'Pedir una niñera').click();
    await page.locator('#tipo-fijo').click();
    await boton(page, 'lunes').click();
    await page.goBack();
    await page.locator('#tipo-puntual').click();
    await expect(boton(page, 'Seguir')).toBeDisabled();
    verificarLimpio(e);
  });

  test('la hora escrita con el teclado queda como se escribió, y los botones la acomodan', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await boton(page, 'Pedir una niñera').click();
    await page.locator('#tipo-puntual').click();
    await boton(page, 'sábado 10 de octubre').click();
    await seguir(page);
    await page.evaluate(() => { window.campo = document.getElementById('ini-hora'); });
    await page.locator('#ini-hora').fill('19:30');
    expect(await page.evaluate(() => window.campo.isConnected)).toBe(true);
    await expect(page.locator('#ini-num')).toHaveText('19:30');
    await expect(page.locator('#voz')).toContainText('Son 4 h 30.');
    await page.locator('#fin-hora').fill('19:45');
    await boton(page, 'Hasta, media hora después').click();
    await expect(page.locator('#fin-num')).toHaveText('20:30');
    await page.locator('#fin-hora').fill('15:30');
    await boton(page, 'Hasta, media hora antes').click();
    await expect(page.locator('#fin-num')).toHaveText('15:00');
    verificarLimpio(e);
  });

  test('pasó la hora con la pantalla abierta: al enviar lo dice', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    await page.clock.setFixedTime(new Date('2026-10-11T00:30:00-03:00'));
    await enviar(page);
    await expect(page.locator('main')).toContainText('Esa hora ya pasó.');
    expect(de(e, PEDIR)).toEqual([]);
    await page.reload();
    await expect(page.locator('main')).toContainText('Falta el día');
    verificarLimpio(e);
  });

  test('el error de envío se ve en un celular chico, sin quedar tapado', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    const e = await abrirAppFamilia(page, { fallar: p => p.tabla === PEDIR ? 'red' : undefined });
    await hastaRevisar(page);
    await enviar(page);
    await expect(page.locator('#pedido-error')).toContainText('No pudimos');
    expect(await page.evaluate(() => { const c = document.getElementById('pedido-error').getBoundingClientRect(); return document.elementFromPoint(c.x + 20, c.y + c.height / 2).id; })).toBe('pedido-error');
    verificarLimpio(e, RED);
  });

  test('"Ver más días" llega hasta el tope y no pierde el foco', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await boton(page, 'Pedir una niñera').click();
    await page.locator('#tipo-puntual').click();
    while (await boton(page, 'Ver más días').count()) await boton(page, 'Ver más días').click();
    expect(await page.evaluate(() => document.activeElement.id)).toMatch(/^dia-2027-/);
    verificarLimpio(e);
  });

  test('cancelar con la cuenta dada de baja o un pedido que ya no está: no echa la culpa a la conexión', async ({ page }) => {
    const e = await abrirAppFamilia(page, { familia: { pedidos: [PEDIDO] } });
    await page.locator('.fila:not(.fila-mensajes *, .tu-casa *)').click();
    e.familia.pedidos = [];
    await boton(page, 'Cancelar el pedido').click();
    await boton(page, 'Sí, cancelarlo').click();
    await expect(page.locator('.nota')).toContainText('Ese pedido ya no está.');
    verificarLimpio(e, RED);
  });

  test('una hora que pasó con la app abierta cambia "Va" por "Fue"', async ({ page }) => {
    const e = await abrirAppFamilia(page, { familia: { proximos: [sitting(1, { hora_inicio: '13:00', hora_fin: '15:00' })] } });
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toContainText('Va Ana');
    await page.clock.setFixedTime(new Date('2026-10-04T16:00:00-03:00'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toContainText('Fue Ana');
    verificarLimpio(e);
  });
});

test.describe('app de madres: enviar y cancelar', () => {
  test('doble toque: un solo pedido', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    e.demoraEscrituras = 300;
    await page.evaluate(() => { const b = document.getElementById('pedido-seguir'); b.click(); b.click(); });
    await expect(page.locator('.pasos')).toBeVisible();
    expect(de(e, PEDIR)).toHaveLength(1);
    verificarLimpio(e);
  });

  test('sin conexión: avisa, no pierde nada y reintenta con el mismo id', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    e.fallar = p => p.tabla === PEDIR ? 'red' : undefined;
    await enviar(page);
    await expect(page.locator('#pedido-error')).toContainText('No pudimos enviar tu pedido. Revisá tu conexión');
    e.fallar = null;
    await enviar(page);
    await expect(page.locator('.pasos')).toBeVisible();
    const envios = de(e, PEDIR);
    expect(new Set(envios.map(x => x.p_id)).size).toBe(1);
    expect(e.familia.pedidos).toHaveLength(1);
    verificarLimpio(e, RED);
  });

  test('había llegado y no nos enteramos: si cambió algo, no finge que el cambio se guardó', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    const real = e.rpc.familia_pedir;
    e.rpc.familia_pedir = a => { real(a); throw Object.assign(new Error('x'), { rpc: { status: 504, message: 'timeout' } }); };
    await enviar(page);
    await expect(page.locator('#pedido-error')).toContainText('No pudimos enviar tu pedido');
    await page.getByLabel('¿Algo más?').fill('Un cambio');
    await enviar(page);
    await expect(page.locator('.nota')).toContainText('sin tu último cambio');
    expect(e.familia.pedidos).toHaveLength(1);
    verificarLimpio(e, RED);
  });

  for (const [codigo, texto] of [['demasiados', 'muchos pedidos hoy'], ['ninera', 'ya no está'], ['fecha', 'ya no se puede pedir'], ['algo_nuevo', 'Escribinos por WhatsApp']]) {
    test(`la base dice "${codigo}": se explica en palabras simples`, async ({ page }) => {
      const e = await abrirAppFamilia(page, { fallar: p => p.tabla === PEDIR ? { status: 400, code: 'P0001', message: codigo } : undefined });
      await hastaRevisar(page);
      await enviar(page);
      await expect(page.locator('#pedido-error')).toContainText(texto);
      if (codigo.includes('_')) await expect(page.locator('#pedido-error')).not.toContainText(codigo);
      await expect(boton(page, 'Enviar pedido')).toBeEnabled();
      verificarLimpio(e, RED);
    });
  }

  test('la dieron de baja mientras pedía: lo dice', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await hastaRevisar(page);
    e.familiaActiva = false;
    await enviar(page);
    await expect(page.getByText('Tu cuenta no está activa')).toBeVisible();
    verificarLimpio(e, RED);
  });

  test('cancelar: pregunta, se puede arrepentir y sale del inicio', async ({ page }) => {
    const e = await abrirAppFamilia(page, { familia: { pedidos: [PEDIDO] } });
    await page.locator('.fila:not(.fila-mensajes *, .tu-casa *)').click();
    await boton(page, 'Cancelar el pedido').click();
    await boton(page, 'Dejarlo como está').click();
    expect(de(e, CANCELAR)).toEqual([]);
    await boton(page, 'Cancelar el pedido').click();
    await boton(page, 'Sí, cancelarlo').click();
    await expect(page.locator('.toast')).toHaveText('Pedido cancelado.');
    await inicio(page);
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toHaveCount(0);
    expect(de(e, CANCELAR)).toEqual([{ p_id: PEDIDO.id }]);
    verificarLimpio(e);
  });

  test('cancelar uno que se confirmó en el medio, o sin conexión: nunca un éxito falso', async ({ page }) => {
    let falla = 'red';
    const e = await abrirAppFamilia(page, { familia: { pedidos: [PEDIDO] }, fallar: p => p.tabla === CANCELAR ? falla : undefined });
    await page.locator('.fila:not(.fila-mensajes *, .tu-casa *)').click();
    await boton(page, 'Cancelar el pedido').click();
    await boton(page, 'Sí, cancelarlo').click();
    await expect(page.locator('.toast.bad').last()).toContainText('No pudimos cancelarlo.');
    falla = { status: 400, code: 'P0001', message: 'ya_confirmado' };
    Object.assign(e.familia, { pedidos: [], proximos: [sitting(1, { fecha: '2026-10-10' })] });
    await boton(page, 'Sí, cancelarlo').click();
    await expect(page.locator('.nota')).toContainText('ya está confirmado');
    await expect(page.locator('.fila:not(.fila-mensajes *, .tu-casa *)')).toContainText('Va Ana');
    verificarLimpio(e, RED);
  });

  test('uno que canceló el equipo lo dice y no deja cancelarlo', async ({ page }) => {
    const e = await abrirAppFamilia(page, { familia: { pedidos: [{ ...PEDIDO, estado: 'cancelado' }] } });
    await page.locator('.fila:not(.fila-mensajes *, .tu-casa *)').click();
    await expect(page.locator('main')).toContainText('Este pedido se canceló.');
    await expect(boton(page, 'Cancelar el pedido')).toHaveCount(0);
    verificarLimpio(e);
  });
});

test('en todos los tamaños no se corta nada y todo se toca con el dedo', async ({ page }) => {
  const familia = { pedidos: [PEDIDO], proximos: [sitting(1)], ultimo: { fecha: '2026-09-26', hora_inicio: '20:00', hora_fin: '00:30', ninera: 'Ana', ninera_id: CONOCIDAS[0].id },
    conocidas: [CONOCIDAS[0], { ...CONOCIDAS[1], nombre: 'Maximilianaconunnombrelarguísimo' }] };
  const e = await abrirAppFamilia(page, { familia });
  const revisar = async donde => {
    for (const [width, height] of [[320, 568], [375, 667], [768, 1024], [1280, 800]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${donde} a ${width}`).toBeLessThanOrEqual(0);
      expect(await bajosParaElDedo(page.locator('#app')), `${donde} a ${width}`).toEqual([]);
    }
  };
  await revisar('inicio');
  await boton(page, 'Pedir una niñera').click();
  await revisar('tipo');
  await page.locator('#tipo-fijo').click();
  await boton(page, 'lunes').click();
  await revisar('días');
  for (const donde of ['hora', 'chicos', 'quién', 'revisar']) { await seguir(page); await revisar(donde); }
  await enviar(page);
  await expect(page.locator('.pasos')).toBeVisible();
  await revisar('pedido');
  verificarLimpio(e);
});
