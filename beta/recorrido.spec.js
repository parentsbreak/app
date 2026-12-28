// El recorrido de un pedido con la base de verdad: la admin lo manda, la niñera lo recibe en su app y contesta, la admin
// la asigna y ella ve los datos. El simulador de tests/ copia las reglas de la base a mano; acá corren las reales.
const { test, expect } = require('@playwright/test');
const { exigir, entrar, CUENTAS, CLAVE_CUENTAS } = require('./datos');
const { ID } = require('../tests/support/datos');
const beta = require('../.beta/beta.json');

const leer = ruta => exigir(beta, `/rest/v1/${ruta}`);

async function abrirPanel(navegador) {
  const sesion = await entrar(beta, CUENTAS.admin);
  const contexto = await navegador.newContext();
  // supabase-js guarda la sesión con el principio de la dirección: 127.0.0.1 es "127".
  await contexto.addInitScript(s => localStorage.setItem('sb-127-auth-token', s), JSON.stringify(sesion));
  const page = await contexto.newPage();
  await page.goto('/');
  await expect(page.locator('#app .spinner')).toHaveCount(0);
  return page;
}
async function abrirNinera(navegador, cuenta) {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  await contexto.addInitScript(() => {
    delete window.PushManager;
    Object.defineProperty(navigator, 'standalone', { value: true });
  });
  const page = await contexto.newPage();
  await page.goto('/ninera/');
  await page.locator('#login-celular').fill(cuenta.celular);
  await page.locator('#login-pass').fill(CLAVE_CUENTAS);
  await page.locator('#login-btn').click();
  await expect(page.locator('#login-btn')).toHaveCount(0);
  return page;
}

test('un pedido de punta a punta: mandar, "Puedo", asignar y ver los datos', async ({ browser }) => {
  const panel = await abrirPanel(browser);
  await panel.evaluate(() => setModulo('agenda'));
  await panel.evaluate(id => abrirModalAsignar(id), ID.sPractica);
  await panel.locator(`#editmodal .pedido-tilde[data-id="${ID.nPractica}"]`).check();
  await panel.locator(`#pedido-precio-${ID.nPractica}`).fill('260');
  await panel.locator('#pedido-enviar').click();
  await expect(panel.locator('.toaststack .toast', { hasText: 'Enviado a 1' })).toBeVisible();

  // El modal del pedido queda abierto: la respuesta tiene que aparecer sola (Realtime).
  await panel.evaluate(id => abrirSolicitudDeLink(id), ID.sPractica);
  await expect(panel.locator('#editmodal')).toContainText('Sin responder');

  const ninera = await abrirNinera(browser, CUENTAS.practica);
  await expect(ninera.locator('#pedidos-por-responder')).toContainText('Precio por hora: $260');
  await expect(ninera.locator('#app')).not.toContainText('Calle Inventada');
  await ninera.getByRole('button', { name: 'Puedo', exact: true }).click();
  await expect(ninera.locator('#pedidos-esperando')).toBeVisible();
  await expect(panel.locator('#editmodal')).not.toContainText('Sin responder');

  const hoy = await abrirPanel(browser);
  await hoy.locator(`#dash-pedidos .pedido-curso[data-solicitud="${ID.sPractica}"]`).getByRole('button', { name: /^Asignar/ }).click();
  await hoy.locator('#editmodal').getByRole('button', { name: /^Asignar/ }).click();
  await expect.poll(async () => (await leer(`solicitudes?id=eq.${ID.sPractica}&select=estado`))[0].estado).toBe('confirmada');
  const [{ fecha }] = await leer(`solicitudes?id=eq.${ID.sPractica}&select=fecha`);
  // Tres horas: la familia paga su tarifa y la niñera, lo que se le ofreció.
  await expect.poll(() => leer(`sittings_traslados?solicitud_id=eq.${ID.sPractica}&select=fecha,ninera_id,cobro_familia,pago_ninera`))
    .toEqual([{ fecha, ninera_id: ID.nPractica, cobro_familia: 1140, pago_ninera: 780 }]);

  await ninera.reload();
  await ninera.getByRole('button', { name: 'Ver los datos' }).click();
  await expect(ninera.locator('#modal-ninera')).toContainText('Calle Inventada 1');
  await expect(ninera.locator('#modal-ninera')).not.toContainText('1.140');
  await expect.poll(async () => (await leer(`solicitud_ninieras?solicitud_id=eq.${ID.sPractica}&select=visto_en`))[0].visto_en).not.toBeNull();
});

test('una madre entra a su app con el celular, pide y cancela, y una niñera con el suyo no', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto('/familia/');
  const entrar = async celular => {
    await page.locator('#entrar-celular').fill(celular);
    await page.locator('#entrar-pass').fill(CLAVE_CUENTAS);
    await page.locator('#entrar-btn').click();
  };
  await entrar(CUENTAS.practica.celular);
  await expect(page.locator('#cuenta-error')).toContainText('no coinciden');
  await entrar(CUENTAS.madreUno.celular);
  await expect(page.getByRole('button', { name: 'Pedir una niñera' })).toBeVisible();
  expect((await leer(`familia_cuentas?user_id=eq.${CUENTAS.madreUno.id}&select=app_activada_en`))[0].app_activada_en).not.toBeNull();
  // Pide un sitting: entra a la Agenda como solicitud sin asignar, y cancelarlo la cancela.
  await page.getByRole('button', { name: 'Pedir una niñera' }).click();
  await page.locator('#tipo-puntual').click();
  await page.locator('.cal button:not([disabled])').nth(6).click();
  while (await page.getByRole('button', { name: 'Seguir', exact: true }).count()) await page.getByRole('button', { name: 'Seguir', exact: true }).click();
  await page.getByRole('button', { name: 'Enviar pedido' }).click();
  await expect(page.locator('.pasos')).toBeVisible();
  const suyos = () => leer(`pedidos_familia?familia_id=eq.${ID.fUno}&select=tipo,solicitudes(estado,familia_nombre,notas)`);
  expect(await suyos()).toEqual([{ tipo: 'puntual', solicitudes: { estado: 'sin_asignar', familia_nombre: 'Familia Prueba Uno', notas: expect.stringContaining('Pedido por la app.') } }]);
  await page.getByRole('button', { name: 'Cancelar el pedido' }).click();
  await page.getByRole('button', { name: 'Sí, cancelarlo' }).click();
  await expect(page.getByRole('button', { name: 'Pedir una niñera' })).toBeVisible();
  expect((await suyos())[0].solicitudes.estado).toBe('cancelada');
  // Le escribe al equipo, la admin lo recibe en vivo y contesta, y la respuesta le aparece sola.
  const panel = await abrirPanel(browser);
  await panel.evaluate(id => abrirMensajesFamilia(id), ID.fUno);
  await expect(panel.locator('#fammsj-hilo')).toContainText('Todavía no hay mensajes');
  await page.getByRole('button', { name: /Mensajes con el equipo/ }).click();
  await page.locator('#msj-texto').fill('Hola equipo');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(panel.locator('#fammsj-hilo')).toContainText('Hola equipo', { timeout: 15000 });
  await panel.locator('#fammsj-texto').fill('Hola familia');
  await panel.locator('#editmodal').getByRole('button', { name: 'Enviar' }).click();
  await expect(page.locator('#msjs')).toContainText('Hola familia', { timeout: 20000 });
  await expect.poll(async () => (await leer(`familia_mensajes?familia_id=eq.${ID.fUno}&select=leido_admin_en,leido_familia_en,de&order=creado_en`)).map(m => !!(m.de === 'admin' ? m.leido_familia_en : m.leido_admin_en))).toEqual([true, true]);
});

test('un error de la app queda anotado sin datos personales y avisa solo a desarrollo', async ({ browser }) => {
  const panel = await abrirPanel(browser);
  await panel.evaluate(() => sb.from('familias').insert({ nombre: 'Familia Rota', telefono: '099123456', zona_que_no_existe: 1 }));
  await expect.poll(async () => (await leer('errores_app?select=puerta,tipo,veces')).length).toBeGreaterThan(0);
  const errores = JSON.stringify(await leer('errores_app?select=*'));
  expect(errores).not.toContain('099123456');
  const avisos = await leer('avisos?tipo=eq.errores&select=para_admin,para_ninera_id');
  expect(avisos.length).toBeGreaterThan(0);
  expect([...new Set(avisos.map(a => a.para_admin))]).toEqual([CUENTAS.desarrollo.email]);
});
