// App de niñeras (28/12/2026): lo que apareció al recorrerla entera antes de empezar a usarla. La app que quedó abierta
// desde ayer, el sitting que pasa la medianoche, uno cancelado mientras mira, el doble toque en "Puedo", internet colgada,
// y lo escrito que no se pierde (temporada, primer ingreso, cobro, mensajes). Contra el simulador, datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirAppNinera, deslizar, verificarLimpio } = require('./support/app');
const { rpcDiaNinera } = require('./support/rpc-dia');
const { rpcNinera, errorRpc } = require('./support/rpc-ninera');
const { ID, datosBase } = require('./support/datos');

const RUIDO = { ignorar: [/status of [45]\d\d/, /Failed to load resource|ERR_FAILED|Failed to fetch/, /^\[|\] \[|\[(el día|pedidos|responder_pedido|ninera_mis_sittings|cambios|perfil|temporada|chat|invitación|contraseña)/] };
const SID = '70000000-0000-4000-8000-000000000005'; // Ana, domingo 04/10, 18:00 a 22:00, Pocitos
const tarjeta = page => page.locator(`#inicio-dia .dia-hoy[data-sitting="${SID}"]`);
const aviso = page => page.locator('.toaststack .toast').last();
const volverALaApp = page => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
const rpcs = (e, nombre) => e.escrituras.filter(w => w.tabla === `rpc/${nombre}`).map(w => w.cuerpo);

function conPerfil(datos = datosBase()) {
  Object.assign(datos.ninieras.find(n => n.id === ID.nAna), { zona: 'Pocitos', perfil_app_en: '2026-10-02T15:00:00+00:00' });
  return datos;
}
async function abrir(page, { ahora = '2026-10-04T12:00', datos = conPerfil(), ...opciones } = {}) {
  // La familia ya tiene ficha: sin una, "Ya llegué" la abre sola (ninera-ficha.spec.js).
  datos.fichas_familia = datos.fichas_familia || [{ id: '90000000-0000-4000-8000-0000000000f1', familia_id: ID.fUno, sitting_id: null, ninera_id: ID.nCarla,
    datos: { alergias: 'No tiene' }, creada_en: '2026-09-20T22:00:00Z', actualizada_en: '2026-09-20T22:00:00Z' }];
  await page.addInitScript(() => { delete window.PushManager; });
  const e = await abrirAppNinera(page, { ...opciones, datos, ahora: `${ahora}:00-03:00` });
  if (!opciones.ruta && opciones.sesion !== false && datos.ninieras.find(n => n.id === ID.nAna).perfil_app_en) await expect(page.locator('#inicio-dia[data-cargada]')).toBeAttached();
  return e;
}
// Pasa el tiempo en el celular y en la base.
async function pasaElTiempo(page, e, ahora) {
  const iso = `${ahora}:00-03:00`;
  Object.assign(e.rpc, rpcNinera(e.db, ID.nAna, iso), rpcDiaNinera(e.db, ID.nAna, iso));
  await page.clock.setFixedTime(new Date(iso));
}
function dosPedidos(d) {
  [['2026-10-04', 0], ['2026-10-06', 1]].forEach(([fecha, i]) => {
    d.solicitudes.push({ id: `82000000-0000-4000-8000-00000000000${i}`, familia_id: ID.fUno, familia_nombre: 'Familia Prueba Uno', tipo: 'sitting', zona: 'Pocitos', fecha, hora_inicio: '20:00:00', hora_fin: '23:00:00', termina_dia_siguiente: false, estado: 'pendiente_confirmar', responder_hasta: '2026-10-04T18:30:00Z', enviado_app_en: '2026-10-04T14:50:00Z', created_at: '2026-10-04T14:00:00Z' });
    d.solicitud_ninieras.push({ id: `83000000-0000-4000-8000-00000000000${i}`, solicitud_id: `82000000-0000-4000-8000-00000000000${i}`, ninera_id: ID.nAna, ninera_nombre: 'Ana Ficticia', estado: 'invitada', origen: 'app', precio_hora: 250, enviado_en: '2026-10-04T14:50:00Z', created_at: '2026-10-04T14:50:00Z' });
  });
  return d;
}

test.describe('el inicio al día', () => {
  test('la app quedó abierta desde ayer: al volver, la fecha, "Hoy" y la tarjeta del sitting', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-03T23:00' });
    await expect(page.locator('.fecha-hoy')).toHaveText('Sábado 3 de octubre');
    await expect(page.locator('.sittings-dia').first()).toHaveText('Mañana');
    await pasaElTiempo(page, e, '2026-10-04T17:00');
    await volverALaApp(page);
    await expect(page.locator('.fecha-hoy')).toHaveText('Domingo 4 de octubre');
    await expect(page.locator('.sittings-dia').first()).toHaveText('Hoy');
    await expect(tarjeta(page)).toBeVisible();
    verificarLimpio(e);
  });

  test('con una hoja abierta no se pinta encima; al cerrarla, sí', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-03T23:00' });
    await page.locator('.sitting-tarjeta').first().click();
    await pasaElTiempo(page, e, '2026-10-04T17:00');
    await volverALaApp(page);
    await expect(page.locator('#modal-ninera')).toBeVisible();
    await expect(page.locator('.fecha-hoy')).toHaveText('Sábado 3 de octubre');
    await page.locator('#modal-ninera .modal-close').click();
    await volverALaApp(page);
    await expect(page.locator('.fecha-hoy')).toHaveText('Domingo 4 de octubre');
    verificarLimpio(e);
  });

  test('lo cancelaron mientras estaba en otra app: al volver ya no está', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-04T17:00' });
    await expect(tarjeta(page)).toBeVisible();
    e.db.sittings_traslados.find(s => s.id === SID).cancelado = true;
    await volverALaApp(page);
    await expect(tarjeta(page)).toHaveCount(0);
    await expect(page.locator('.sitting-tarjeta', { hasText: '18:00' })).toHaveCount(0);
    verificarLimpio(e);
  });

  test('lo cancelaron y desliza igual: lo dice y la tarjeta se va', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-04T18:05' });
    e.db.sittings_traslados.find(s => s.id === SID).cancelado = true;
    await deslizar(tarjeta(page).getByRole('button', { name: 'Ya llegué' }));
    await expect(aviso(page)).toHaveText('Este sitting ya no está en tu día. Si algo no está bien, escríbenos por el chat.');
    await expect(tarjeta(page)).toHaveCount(0);
    verificarLimpio(e, RUIDO);
  });

  test('al volver sin conexión, lo que estaba sigue y no aparece ningún error', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-04T17:00' });
    const antes = await page.locator('main').innerText();
    e.fallar = () => 'red';
    await volverALaApp(page);
    await page.waitForTimeout(300);
    expect(await page.locator('main').innerText()).toBe(antes);
    verificarLimpio(e, { ignorar: [/./] });
  });

  test('una respuesta vieja que llega tarde no deshace lo que marcó', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-04T17:00' });
    await page.evaluate(() => {
      const real = sbn.rpc.bind(sbn);
      let primera = true;
      sbn.rpc = (n, p) => {
        if (n !== 'ninera_mi_dia' || !primera) return real(n, p);
        primera = false;
        return real(n, p).then(r => new Promise(ok => { window.soltar = () => ok(r); }));
      };
    });
    await volverALaApp(page);
    await page.waitForFunction(() => window.soltar);
    await deslizar(tarjeta(page).getByRole('button', { name: 'Estoy saliendo' }));
    await expect(tarjeta(page).getByRole('button', { name: 'Ya llegué' })).toBeVisible();
    await page.evaluate(() => window.soltar());
    await page.waitForTimeout(100);
    await expect(tarjeta(page).getByRole('button', { name: 'Ya llegué' })).toBeVisible();
    verificarLimpio(e);
  });
});

test.describe('el sitting que pasa la medianoche', () => {
  const nocturno = () => {
    const d = conPerfil();
    Object.assign(d.sittings_traslados.find(s => s.id === SID), { hora_inicio: '22:00:00', hora_fin: '02:00:00', termina_dia_siguiente: true });
    return d;
  };
  test('a las 00:30 sigue siendo el sitting de ahora: cómo llegar, los teléfonos y lo de cada edad', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-05T00:30', datos: nocturno() });
    await expect(tarjeta(page).locator('h2')).toHaveText('22:00 a 02:00');
    await expect(tarjeta(page).locator('.dia-donde')).toContainText('Empezó ayer. Sitting en Pocitos, con ');
    await expect(tarjeta(page).getByRole('button', { name: 'Cómo llegar' })).toBeVisible();
    // Ya tiene su tarjeta: no se repite en la lista de abajo.
    await expect(page.locator('#proximos-sittings-lista .sittings-dia[data-fecha="2026-10-04"]')).toHaveCount(0);
    await deslizar(tarjeta(page).getByRole('button', { name: 'Ya llegué' }));
    await expect(tarjeta(page).locator('.desliza-texto')).toHaveText('Desliza al irte');
    await tarjeta(page).getByRole('button', { name: 'Para este sitting' }).click();
    await expect(page.locator('a[href="tel:911"]')).toBeVisible();
    await expect(page.locator('.para-sitting-bloque').first()).toBeVisible();
    verificarLimpio(e);
  });
  test('base sin la migración: a las 00:30 igual están los teléfonos de emergencia', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-05T00:30', datos: nocturno(), baseSinMigrar: 'medianoche' });
    await tarjeta(page).getByRole('button', { name: 'Para este sitting' }).click();
    await expect(page.locator('h1')).toHaveText('Para este sitting');
    await expect(page.locator('a[href="tel:911"]')).toBeVisible();
    await expect(page.locator('.pantalla-para-sitting')).not.toContainText('Cargando');
    verificarLimpio(e);
  });
  test('a la mañana siguiente ya es de ayer y se cierra', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-05T09:00', datos: nocturno() });
    await expect(tarjeta(page).locator('h2')).toHaveText('Ayer, 22:00 a 02:00');
    await expect(tarjeta(page).getByRole('button', { name: 'Para este sitting' })).toHaveCount(0);
    await expect(tarjeta(page).locator('.desliza-texto')).toHaveText('Desliza para cerrar');
    verificarLimpio(e);
  });
});

test.describe('con internet mala', () => {
  test('"Para este sitting" que no termina de cargar: los teléfonos y "Volver" están desde el principio', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-04T18:05' });
    await page.evaluate(() => { const real = sbn.rpc.bind(sbn); sbn.rpc = (n, p) => n === 'ninera_mis_sittings' ? new Promise(() => {}) : real(n, p); });
    await tarjeta(page).getByRole('button', { name: 'Para este sitting' }).click();
    await expect(page.locator('a[href="tel:911"]')).toBeVisible();
    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(page.locator('h1')).toContainText('Hola');
    verificarLimpio(e);
  });

  test('la ficha que no termina de cargar deja volver, y no aparece encima de otra pantalla', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-04T18:05' });
    await page.evaluate(() => { const real = sbn.rpc.bind(sbn); sbn.rpc = (n, p) => n === 'ninera_ficha_familia' ? new Promise(ok => { window.soltar = () => real(n, p).then(ok); }) : real(n, p); });
    await tarjeta(page).getByRole('button', { name: 'Ficha de la familia' }).click();
    await page.waitForFunction(() => window.soltar);
    await page.getByRole('button', { name: 'Volver' }).click();
    await page.evaluate(() => window.soltar());
    await page.waitForTimeout(100);
    await expect(page.locator('h1')).toContainText('Hola');
    verificarLimpio(e);
  });

  test('el cierre con gasto que se guardó pero la respuesta se cortó: al reintentar, "¡Gracias!"', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-04T22:05', ruta: `/ninera/#sitting/${SID}/cierre` });
    await page.locator('input[name="cierre-gasto"][value="si"]').check();
    await page.locator('#cierre-gasto-monto').fill('1.200');
    await page.locator('#cierre-gasto-concepto').fill('Taxi');
    await page.locator('#cierre-gasto-foto').setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64') });
    const real = e.rpc.ninera_cerrar_sitting;
    e.rpc.ninera_cerrar_sitting = p => { real(p); throw errorRpc('corte', { status: 503 }); };
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.locator('#cierre-error')).toContainText('Revisa tu conexión');
    e.rpc.ninera_cerrar_sitting = real;
    e.fallar = ({ tabla }) => tabla.startsWith('/storage/') ? { status: 403, json: { statusCode: '403', message: 'new row violates row-level security policy' } } : null;
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
    expect(e.db.sitting_cierres).toHaveLength(1);
    expect(e.db.sitting_cierres[0].gasto_monto).toBe(1200);
    verificarLimpio(e, { ignorar: [/./] });
  });
});

test.describe('los pedidos', () => {
  test('un doble toque en "Puedo" no acepta también el que sigue', async ({ page }) => {
    const e = await abrir(page, { datos: dosPedidos(conPerfil()) });
    const puedo = page.locator('#pedidos-por-responder').getByRole('button', { name: 'Puedo', exact: true });
    await expect(puedo).toHaveCount(2);
    // La pausa no vence sola: con la máquina cargada, el segundo toque podía llegar tarde.
    await page.evaluate(() => { window.avisarCambioBajoElDedo = () => { cambioBajoElDedo = 1; }; });
    await puedo.first().click();
    await expect(puedo).toHaveCount(1);
    // El segundo toque, en el mismo punto, cae en el del pedido que sigue.
    // Se busca y se toca en el mismo momento: la lectura que sigue vuelve a pintar la lista.
    await page.evaluate(() => document.querySelector('#pedidos-por-responder .btn.primary').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: ultimoToqueNinera.x, clientY: ultimoToqueNinera.y })));
    await page.waitForTimeout(100);
    expect(rpcs(e, 'responder_pedido')).toHaveLength(1);
    await page.evaluate(() => { cambioBajoElDedo = 0; });
    await puedo.click();
    await expect.poll(() => rpcs(e, 'responder_pedido').length).toBe(2);
    verificarLimpio(e);
  });

  for (const falla of [false, true]) {
    test(`"No puedo" con internet lenta: no le saca el chat donde está escribiendo${falla ? ', y si falla lo dice' : ''}`, async ({ page }) => {
      const e = await abrir(page, { datos: dosPedidos(conPerfil()) });
      await page.getByRole('button', { name: 'No puedo' }).first().click();
      await page.locator('input[name="motivo"][value="lejos"]').check();
      await page.evaluate(() => { const real = sbn.rpc.bind(sbn); sbn.rpc = (n, p) => n === 'responder_pedido' ? new Promise(ok => { window.soltar = () => real(n, p).then(ok); }) : real(n, p); });
      await page.getByRole('button', { name: 'Enviar' }).click();
      await page.waitForFunction(() => window.soltar);
      await page.getByRole('button', { name: 'Volver' }).click();
      await page.evaluate(() => irA('#chat'));
      await page.locator('#chat-texto').fill('Hola, una pregunta');
      if (falla) e.fallar = ({ tabla }) => tabla === 'rpc/responder_pedido' ? 'red' : null;
      await page.evaluate(() => window.soltar());
      await expect(aviso(page)).toHaveText(falla ? 'No pudimos enviar tu respuesta. Revisa tu conexión a internet y vuelve a intentar.' : 'Listo, le avisamos al equipo que no puedes.');
      await expect(page.locator('#chat-texto')).toHaveValue('Hola, una pregunta');
      verificarLimpio(e, RUIDO);
    });
  }

  test('"Ver los datos" sin conexión: dice que es la conexión y la tarjeta queda', async ({ page }) => {
    const d = dosPedidos(conPerfil());
    Object.assign(d.solicitud_ninieras.at(-1), { estado: 'confirmada', seleccionada_en: '2026-10-04T14:55:00Z' });
    d.solicitudes.at(-1).estado = 'confirmada';
    const e = await abrir(page, { datos: d });
    e.fallar = ({ tabla }) => tabla === 'rpc/ninera_mis_sittings' ? 'red' : null;
    await page.getByRole('button', { name: 'Ver los datos' }).click();
    await expect(aviso(page)).toContainText('Revisa tu conexión');
    await expect(page.locator('#modal-ninera')).toHaveCount(0);
    await expect(page.locator('#pedidos-seleccionada')).toBeVisible();
    expect(rpcs(e, 'ninera_marcar_pedido_visto')).toHaveLength(0);
    verificarLimpio(e, RUIDO);
  });
});

test.describe('lo escrito no se pierde', () => {
  test('temporada: lo marcado sigue si un aviso abre otra pantalla', async ({ page }) => {
    const e = await abrir(page);
    await page.evaluate(() => irA('#temporada'));
    await page.getByRole('button', { name: 'Todo el verano en Punta' }).click();
    const punta = page.locator('.temp-fila .temp-op[aria-pressed="true"]', { hasText: 'Punta del Este' });
    await expect(punta).toHaveCount(5);
    await page.evaluate(() => { location.hash = '#chat'; });
    await expect(page.locator('#chat-texto')).toBeVisible();
    await page.evaluate(() => irA('#temporada'));
    await expect(punta).toHaveCount(5);
    await expect(page.locator('#aviso-borrador')).toBeVisible();
    verificarLimpio(e);
  });

  test('primer ingreso: servicios, zonas y la cuenta a medio cargar vuelven después de recargar', async ({ page }) => {
    const datos = datosBase();
    Object.assign(datos.ninieras.find(n => n.id === ID.nAna), { cuenta_bancaria: null });
    const e = await abrir(page, { datos });
    await expect(page.locator('h1')).toHaveText('Completa esto una sola vez');
    await page.locator('.radio', { hasText: 'Ambos' }).locator('input').check();
    await page.locator('.perfil-zona[value="Pocitos"]').check();
    await page.locator('.cuenta-banco').selectOption('BROU');
    await page.getByRole('button', { name: 'Pesos' }).click();
    await page.locator('.cuenta-numero').fill('0001234567');
    await page.getByRole('button', { name: 'Agregar otra cuenta' }).click();
    await page.locator('.cuenta-banco').nth(1).selectOption({ label: 'Otro' });
    await page.locator('.cuenta-otro').nth(1).fill('Banco Inventado');
    await page.reload();
    await expect(page.locator('#aviso-borrador')).toBeVisible();
    await expect(page.locator('.radio', { hasText: 'Ambos' }).locator('input')).toBeChecked();
    await expect(page.locator('.perfil-zona[value="Pocitos"]')).toBeChecked();
    await expect(page.locator('.cuenta-banco').first()).toHaveValue('BROU');
    await expect(page.locator('.cuenta-moneda[aria-pressed="true"]')).toHaveText(['Pesos']);
    await expect(page.locator('.cuenta-numero').first()).toHaveValue('0001234567');
    await expect(page.locator('.cuenta-otro').nth(1)).toHaveValue('Banco Inventado');
    await page.getByRole('button', { name: 'Quitar' }).nth(1).click();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('h1')).toContainText('Hola');
    expect(rpcs(e, 'ninera_guardar_perfil')[0].p_cuenta).toEqual(['BROU 0001234567 pesos']);
    expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ninera-borrador:')))).toEqual([]);
    verificarLimpio(e);
  });

  test('una foto que no sirve se puede quitar y el resto se guarda', async ({ page }) => {
    const e = await abrir(page, { datos: datosBase() });
    await page.locator('.perfil-zona[value="Pocitos"]').check();
    await page.locator('#perfil-foto').setInputFiles({ name: 'foto.heic', mimeType: 'image/heic', buffer: Buffer.from('no es una foto') });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText('La foto tiene que ser JPG o PNG.');
    await page.getByRole('button', { name: 'Quitar: tu foto' }).click();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('h1')).toContainText('Hola');
    verificarLimpio(e);
  });

  test('una foto demasiado pesada lo dice, no habla de la conexión', async ({ page }) => {
    const e = await abrir(page);
    await page.evaluate(() => irA('#perfil/foto'));
    await page.locator('#perfil-foto').setInputFiles({ name: 'f.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('ilegible') });
    e.fallar = ({ tabla }) => tabla.startsWith('/storage/') ? { status: 413, json: { statusCode: '413', message: 'The object exceeded the maximum allowed size' } } : null;
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText('Esa foto es muy pesada. Prueba con otra.');
    verificarLimpio(e, { ignorar: [/./] });
  });

  test('mensajes: lo que escribía sigue al volver de otra pestaña; al enviarlo se va', async ({ page }) => {
    const e = await abrir(page, { ruta: '/ninera/#chat' });
    await page.locator('#chat-texto').fill('Llego 5 min antes');
    await page.evaluate(() => irA('#inicio'));
    await page.evaluate(() => irA('#chat'));
    await expect(page.locator('#chat-texto')).toHaveValue('Llego 5 min antes');
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.locator('#chat-hilo')).toContainText('Llego 5 min antes');
    await page.evaluate(() => irA('#chat'));
    await expect(page.locator('#chat-texto')).toHaveValue('');
    verificarLimpio(e);
  });
});

test.describe('lo que encontró la revisión', () => {
  test('cobro: si el equipo corrigió la cuenta, el borrador viejo no la pisa', async ({ page }) => {
    const d = conPerfil();
    const ana = d.ninieras.find(n => n.id === ID.nAna);
    ana.cuenta_bancaria = ['BROU 0001111111 pesos'];
    const e = await abrir(page, { datos: d });
    await page.evaluate(() => irA('#perfil/cobro'));
    await page.getByRole('button', { name: 'Agregar otra cuenta' }).click();
    await page.locator('.cuenta-numero').nth(1).fill('0003333333');
    e.db.ninieras.find(n => n.id === ID.nAna).cuenta_bancaria = ['BROU 0002222222 pesos'];
    await page.reload();
    await expect(page.locator('#inicio-dia[data-cargada]')).toBeAttached();
    await page.evaluate(() => irA('#perfil/cobro'));
    await expect(page.locator('.cuenta-numero')).toHaveCount(1);
    await expect(page.locator('.cuenta-numero')).toHaveValue('0002222222');
    await expect(page.locator('#aviso-borrador')).toHaveCount(0);
    verificarLimpio(e);
  });

  test('un mensaje enviado con internet lenta no vuelve al cuadro', async ({ page }) => {
    const e = await abrir(page, { ruta: '/ninera/#chat' });
    await page.evaluate(() => { const real = sbn.rpc.bind(sbn); sbn.rpc = (n, p) => n === 'ninera_enviar_mensaje' ? new Promise(ok => { window.soltar = () => real(n, p).then(ok); }) : real(n, p); });
    await page.locator('#chat-texto').fill('Llego tarde');
    await page.getByRole('button', { name: 'Enviar' }).click();
    await page.waitForFunction(() => window.soltar);
    await page.evaluate(() => irA('#inicio'));
    await page.evaluate(() => irA('#chat'));
    await page.evaluate(() => window.soltar());
    await expect(page.locator('#chat-texto')).toHaveValue('');
    expect(await page.evaluate(() => localStorage.getItem(claveBorradorNinera('chat')))).toBeNull();
    verificarLimpio(e);
  });

  test('a medianoche sin señal, la tarjeta del sitting en curso queda', async ({ page }) => {
    const d = conPerfil();
    Object.assign(d.sittings_traslados.find(s => s.id === SID), { hora_inicio: '22:00:00', hora_fin: '02:00:00', termina_dia_siguiente: true });
    const e = await abrir(page, { ahora: '2026-10-04T23:50', datos: d });
    e.fallar = () => 'red';
    await pasaElTiempo(page, e, '2026-10-05T00:01');
    await volverALaApp(page);
    await expect(tarjeta(page).locator('.dia-donde')).toContainText('Empezó ayer.');
    await expect(tarjeta(page).getByRole('button', { name: 'Para este sitting' })).toBeVisible();
    verificarLimpio(e, { ignorar: [/./] });
  });

  test('cerró sin gasto y se cortó: si después agrega uno, le dice que no se sumó', async ({ page }) => {
    const e = await abrir(page, { ahora: '2026-10-04T22:05', ruta: `/ninera/#sitting/${SID}/cierre` });
    await page.locator('input[name="cierre-gasto"][value="no"]').check();
    const real = e.rpc.ninera_cerrar_sitting;
    e.rpc.ninera_cerrar_sitting = p => { real(p); throw errorRpc('corte', { status: 503 }); };
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.locator('#cierre-error')).toContainText('Revisa tu conexión');
    e.rpc.ninera_cerrar_sitting = real;
    e.fallar = ({ tabla }) => tabla.startsWith('/storage/') ? { status: 403, json: { statusCode: '403', message: 'row-level security' } } : null;
    await page.locator('input[name="cierre-gasto"][value="si"]').check();
    await page.locator('#cierre-gasto-monto').fill('200');
    await page.locator('#cierre-gasto-concepto').fill('Taxi');
    await page.locator('#cierre-gasto-foto').setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: Buffer.from('x') });
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(aviso(page)).toHaveText('El cierre ya estaba registrado. El gasto no se sumó: escríbenos por el chat.');
    await expect(page.locator('h1')).toHaveText('¡Gracias, Ana!');
    verificarLimpio(e, { ignorar: [/./] });
  });
});

test.describe('entrar', () => {
  test('con las cookies bloqueadas lo explica, no queda en "Cargando…"', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }));
    const e = await abrirAppNinera(page, { sesion: false });
    await expect(page.locator('#pantalla-error')).toContainText('Tu navegador tiene bloqueadas las cookies.');
    verificarLimpio(e, { ignorar: [/insecure/] });
  });

  test('la cuenta se creó pero la respuesta se cortó: al reintentar la manda a entrar, no dice que venció', async ({ page }) => {
    let guardada = false;
    const e = await abrirAppNinera(page, { sesion: false, consulta: '?i=token-inventado', funciones: { 'ninera-cuenta': c => {
      if (!c.password) return { status: 200, json: { nombre: 'Ana', es_reset: false } };
      if (guardada) return { status: 410, json: { error: 'vencido' } };
      guardada = true;
      return { status: 502, json: {} };
    } } });
    await page.fill('#inv-pass', 'clave-inventada'); await page.fill('#inv-pass2', 'clave-inventada');
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.locator('#inv-error')).not.toBeEmpty();
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.locator('.mensaje')).toHaveText('Puede que tu contraseña ya haya quedado guardada. Prueba entrar con tu celular y esa contraseña.');
    await page.getByRole('button', { name: 'Entrar con mi celular' }).click();
    await expect(page.locator('#login-celular')).toBeVisible();
    verificarLimpio(e, RUIDO);
  });

  test('una contraseña que Supabase no acepta por larga se avisa antes de mandarla', async ({ page }) => {
    const larga = 'ñ'.repeat(40);
    const e = await abrirAppNinera(page, { sesion: false, consulta: '?i=token-inventado', funciones: { 'ninera-cuenta': () => ({ status: 200, json: { nombre: 'Ana', es_reset: false } }) } });
    await page.fill('#inv-pass', larga); await page.fill('#inv-pass2', larga);
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.locator('#inv-error')).toHaveText('La contraseña es muy larga. Prueba con una más corta.');
    verificarLimpio(e);
  });
});

test('montoEscritoNinera: el punto de miles y los centavos', async ({ page }) => {
  await abrir(page);
  expect(await page.evaluate(() => ['1200', '1.200', '1,200', '$ 1.200', '1.200,50', '350,5', '12.50', '', 'mil', '-5'].map(montoEscritoNinera).map(n => Number.isNaN(n) ? null : n)))
    .toEqual([1200, 1200, 1200, 1200, 1200.5, 350.5, 12.5, null, null, null]);
});
