// App de niñeras, rediseño PR 1 (23/11/2026): el esqueleto. La barra fija abajo (Inicio, Mensajes, Guía,
// Perfil), la campanita de avisos en el inicio, los contadores en vivo, el Perfil nuevo (que junta "Mi perfil" y
// "Mi cuenta") y el borde del iPhone (safe-area). Maqueta: docs/maquetas/app-ninera.html. Todo contra el simulador
// (tests/support/app.js): hoy es el domingo 04/10/2026 a las 12:00 de Montevideo.
const { test, expect } = require('@playwright/test');
const { abrirAppNinera, verificarLimpio } = require('./support/app');
const { CONTENIDO } = require('./support/rpc-guia');
const { ID, datosBase } = require('./support/datos');

// El notch simulado (abrirAppNinera con notch: true): 47 px arriba y 34 px abajo, como un iPhone 15.
const NOTCH_ARRIBA = 47;

// Ana con el perfil completo y sin PushManager (desde la etapa 9 los avisos son obligatorios: sin esto saldría su
// pantalla; un celular que no puede recibirlos pasa de largo), como en ninera-chat.spec.js.
async function abrir(page, opciones = {}) {
  const datos = opciones.datos || datosBase();
  (datos.ninieras || []).forEach(n => { if (n.id === ID.nAna) Object.assign(n, { zona: 'Pocitos', perfil_app_en: '2026-10-02T15:00:00+00:00' }); });
  if (!opciones.conPush) await page.addInitScript(() => { delete window.PushManager; });
  return abrirAppNinera(page, { ...opciones, datos });
}

// Dónde empieza lo primero que se lee o se toca de la pantalla (el color del inicio sí llega hasta el borde).
function arribaDeLaPantalla(page) {
  return page.evaluate(() => {
    const raiz = document.querySelector('#app > main, #app > .pantallacarga');
    const primero = Array.from(raiz.querySelectorAll('h1,h2,p,button,a,img,svg')).find(el => el.getBoundingClientRect().height > 0);
    return primero.getBoundingClientRect().top;
  });
}

test.describe('el borde de arriba del iPhone (safe-area)', () => {
  test('con notch, lo primero de cada pantalla empieza debajo de la hora y la batería', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrir(page, { notch: true });
    await expect(page.locator('h1')).toContainText('Hola');
    const pantallas = [
      ['inicio', null],
      ['chat', () => irA('#chat')],
      ['avisos', () => irA('#mis-avisos')],
      ['guía', () => irA('#guia')],
      ['perfil', () => irA('#perfil')],
      ['instalar', () => pantallaInstalar()],
      ['activar avisos', () => pantallaAvisos()],
      ['cuenta inactiva', () => pantallaCuentaInactiva()],
      ['login', () => pantallaLogin()],
    ];
    for (const [nombre, abrirla] of pantallas) {
      if (abrirla) await page.evaluate(abrirla);
      await expect(page.locator('#app > main')).toBeVisible();
      await expect.poll(() => arribaDeLaPantalla(page), { message: nombre }).toBeGreaterThanOrEqual(NOTCH_ARRIBA);
    }
    verificarLimpio(e);
  });

  test('con notch, al bajar lo que se desplaza no se ve debajo de la hora: una franja del color del bloque lo tapa', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 520 });
    const e = await abrir(page, { notch: true });
    await expect(page.locator('#proximos-sittings .sitting-tarjeta').first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 200));
    // Lo que está a 20 px de arriba (debajo de la hora) es la franja, no el contenido de la pantalla.
    const arriba = await page.evaluate(() => {
      const el = document.elementFromPoint(100, 20);
      return { esDeLaApp: !!el.closest('#app'), fondo: getComputedStyle(el).backgroundColor, alto: el.getBoundingClientRect().height };
    });
    expect(arriba.esDeLaApp).toBe(false);
    expect(arriba.alto).toBe(NOTCH_ARRIBA);
    expect(arriba.fondo).toBe(await page.evaluate(() => getComputedStyle(document.querySelector('.bloque-hoy')).backgroundColor)); // en blanco parecía cortado
    verificarLimpio(e);
  });

  test('sin notch (la compu, un Android), el inicio arranca arriba como siempre', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrir(page);
    await expect(page.locator('h1')).toContainText('Hola');
    expect(await arribaDeLaPantalla(page)).toBeLessThan(NOTCH_ARRIBA);
    verificarLimpio(e);
  });
});

const barra = page => page.locator('#barra-ninera');
const pestana = (page, nombre) => page.locator(`#barra-ninera .tab[data-tab="${nombre}"]`);
// Todo leído y los dos repasos obligatorios aprobados: solo le falta firmar.
const OBLIGATORIAS = CONTENIDO.modulos.filter(m => m.obligatorio).flatMap(m => m.lecciones.map(l => l.id));
function guiaParaFirmar(datos) {
  datos.guia_firmas = [];
  datos.guia_progreso = OBLIGATORIAS.map(id => ({ ninera_id: ID.nAna, leccion_id: id, version: '2026.10', leido_en: '2026-10-03T12:00:00.000Z' }));
  datos.guia_repasos = CONTENIDO.modulos.filter(m => m.obligatorio).map(m => ({ ninera_id: ID.nAna, modulo_id: m.id, version: '2026.10', aprobado_en: '2026-10-03T12:00:00.000Z' }));
  return datos;
}

test.describe('la barra de abajo', () => {
  test('en Inicio, Mensajes, Guía, Perfil y Avisos, con la pestaña de cada una marcada', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrir(page);
    await expect(barra(page)).toBeVisible();
    for (const [hash, tab] of [['#inicio', 'inicio'], ['#chat', 'mensajes'], ['#guia', 'guia'], ['#perfil', 'perfil'], ['#mis-avisos', 'inicio']]) {
      await page.evaluate(h => irA(h), hash);
      await expect(barra(page), hash).toBeVisible();
      await expect(page.locator('#barra-ninera .tab[aria-current="page"]'), hash).toHaveAttribute('data-tab', tab);
      await expect(page.locator('#barra-ninera .tab[aria-current="page"]'), hash).toHaveCount(1);
    }
    // Las cuatro, con su nombre y sin emojis (íconos de línea).
    await expect(page.locator('#barra-ninera .tab-texto')).toHaveText(['Inicio', 'Mensajes', 'Guía', 'Perfil']);
    await expect(page.locator('#barra-ninera .tab svg')).toHaveCount(4);
    verificarLimpio(e);
  });

  test('las pestañas llevan a su pantalla; el chat ya no tiene "Volver"', async ({ page }) => {
    const e = await abrir(page);
    await pestana(page, 'mensajes').click();
    await expect(page.locator('h1')).toHaveText("Equipo de Parents' Break");
    await expect(page).toHaveURL(/#chat$/);
    await expect(page.getByRole('button', { name: 'Volver' })).toHaveCount(0);
    await pestana(page, 'guia').click();
    await expect(page.locator('h1')).toHaveText('Guía');
    await expect(page).toHaveURL(/#guia$/);
    await pestana(page, 'perfil').click();
    await expect(page).toHaveURL(/#perfil$/);
    await pestana(page, 'inicio').click();
    await expect(page.locator('h1')).toHaveText('¡Hola, Ana!');
    await expect(page).toHaveURL(/#inicio$/);
    verificarLimpio(e);
  });

  // Con la barra a la vista se puede tocar otra pestaña mientras la primera todavía carga: gana la última que tocó, y
  // la que termina después no le pisa la pantalla (26/12/2026).
  for (const [lenta, rpc] of [['Perfil', 'ninera_mi_perfil'], ['Guía', 'ninera_estado_guia']]) {
    for (const [ultima, titulo] of [['Mensajes', "Equipo de Parents' Break"], ['Inicio', '¡Hola, Ana!'], [lenta === 'Perfil' ? 'Guía' : 'Perfil', lenta === 'Perfil' ? 'Guía' : 'Perfil']]) {
      test(`tocar ${lenta} y enseguida ${ultima}: queda ${ultima} aunque ${lenta} termine de cargar después`, async ({ page }) => {
        const e = await abrir(page);
        await expect(page.locator('#inicio-guia')).toHaveAttribute('data-cargada', '1');
        // Solo la primera lectura de la pestaña lenta queda esperando hasta que el test la suelte.
        let soltar;
        const espera = new Promise(r => { soltar = r; });
        let pedidas = 0;
        await page.route(`**/rest/v1/rpc/${rpc}`, async ruta => { if (++pedidas === 1) await espera; await ruta.fallback(); });
        await page.locator('#barra-ninera').getByRole('button', { name: lenta }).click();
        await expect.poll(() => pedidas).toBe(1);
        await page.locator('#barra-ninera').getByRole('button', { name: ultima }).click();
        await expect(page.locator('h1')).toHaveText(titulo);
        const respuesta = page.waitForResponse(r => r.url().includes(rpc));
        soltar();
        await respuesta;
        await page.waitForTimeout(300);
        await expect(page.locator('h1')).toHaveText(titulo);
        await expect(page.locator('#barra-ninera [aria-current="page"]')).toContainText(ultima);
        verificarLimpio(e);
      });
    }
  }

  test('tocar "Marcar" en la temporada y enseguida Perfil: queda Perfil aunque la temporada termine de cargar después', async ({ page }) => {
    const e = await abrir(page);
    await expect(page.locator('#inicio-temporada')).toHaveAttribute('data-cargada', '1');
    let soltar;
    const espera = new Promise(r => { soltar = r; });
    let pedidas = 0;
    await page.route('**/rest/v1/rpc/ninera_mi_temporada', async ruta => { pedidas++; await espera; await ruta.fallback(); });
    await page.locator('#inicio-temporada').getByRole('button').click();
    await expect.poll(() => pedidas).toBe(1);
    await page.locator('#barra-ninera').getByRole('button', { name: 'Perfil' }).click();
    await expect(page.locator('.perfil-grupo').first()).toBeVisible();
    const respuesta = page.waitForResponse(r => r.url().includes('ninera_mi_temporada'));
    soltar();
    await respuesta;
    await page.waitForTimeout(300);
    await expect(page.locator('h1')).toHaveText('Perfil');
    verificarLimpio(e);
  });

  // 26/12/2026: con internet lenta, guardar, tocar "Volver" y escribir en el chat: al terminar de guardar, la app volvía
  // sola al Perfil (o a "¡Gracias!") y borraba lo escrito.
  const guardados = [
    ['Zonas', 'ninera_guardar_perfil', () => irA('#perfil/zonas'), '#perfil-guardar', '¡Listo! Tu perfil quedó guardado.'],
    ['la ficha de la familia', 'ninera_guardar_ficha_familia', id => irA(`#sitting/${id}/ficha`), '.pantalla-ficha .btn.primary', '¡Gracias! La ficha quedó guardada.'],
  ];
  for (const [nombre, rpc, abrirForm, botonGuardar, listo] of guardados) {
    for (const falla of [false, true]) {
      test(`guardar ${nombre} con internet lenta y ponerse a escribir en el chat: ${falla ? 'si falla, avisa' : 'avisa que guardó'} y no se pierde lo escrito`, async ({ page }) => {
        const e = await abrir(page);
        const id = e.db.sittings_traslados.find(s => s.ninera_id === ID.nAna && s.fecha === '2026-10-04').id;
        if (falla) e.fallar = p => (p.tabla === `rpc/${rpc}` ? { status: 500, message: 'falla simulada' } : undefined);
        let soltar;
        const espera = new Promise(r => { soltar = r; });
        let pedidas = 0;
        await page.route(`**/rest/v1/rpc/${rpc}`, async ruta => { pedidas++; await espera; await ruta.fallback(); });
        await page.evaluate(abrirForm, id);
        await page.locator(botonGuardar).click();
        await expect.poll(() => pedidas).toBe(1);
        await page.getByRole('button', { name: 'Volver', exact: true }).click();
        await pestana(page, 'mensajes').click();
        await page.locator('#chat-texto').fill('Hola, llego en 10');
        soltar();
        await expect(page.locator('.toaststack .toast').last()).toContainText(falla ? 'No pudimos' : listo);
        await page.waitForTimeout(300);
        await expect(page.locator('#chat-texto')).toHaveValue('Hola, llego en 10');
        await expect(page).toHaveURL(/#chat$/);
      });
    }
  }

  test('guardar Zonas con internet lenta y volver al Perfil: al terminar, el Perfil muestra lo nuevo', async ({ page }) => {
    const e = await abrir(page);
    let soltar;
    const espera = new Promise(r => { soltar = r; });
    await page.route('**/rest/v1/rpc/ninera_guardar_perfil', async ruta => { await espera; await ruta.fallback(); });
    await page.evaluate(() => irA('#perfil/zonas'));
    await page.locator('.perfil-zona[value="Carrasco"]').check();
    await page.locator('#perfil-guardar').click();
    await page.getByRole('button', { name: 'Volver', exact: true }).click();
    const fila = page.locator('.fila-perfil', { hasText: 'Zonas' });
    await expect(fila).not.toContainText('Carrasco');
    soltar();
    await expect(fila).toContainText('Carrasco');
    verificarLimpio(e);
  });

  test('la Guía abre desde arriba aunque se venga de más abajo en el Perfil', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    const e = await abrir(page);
    await pestana(page, 'perfil').click();
    await expect(page.locator('.perfil-grupo').last()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 9999));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
    await pestana(page, 'guia').click();
    await expect(page.locator('.guia-modulo').first()).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    verificarLimpio(e);
  });

  test('la Guía con internet lenta: "Cargando…" enseguida, con su pestaña marcada', async ({ page }) => {
    const e = await abrir(page);
    await expect(page.locator('#inicio-guia')).toHaveAttribute('data-cargada', '1');
    let soltar;
    const espera = new Promise(r => { soltar = r; });
    await page.route('**/rest/v1/rpc/ninera_estado_guia', async ruta => { await espera; await ruta.fallback(); });
    await pestana(page, 'guia').click();
    await expect(page.locator('h1')).toHaveText('Guía');
    await expect(page.locator('#app')).toContainText('Cargando…');
    await expect(pestana(page, 'guia')).toHaveAttribute('aria-current', 'page');
    soltar();
    await expect(page.locator('.guia-modulo').first()).toBeVisible();
    verificarLimpio(e);
  });

  test('sin barra en el login, instalar, activar los avisos, cuenta inactiva, la temporada, el carsitting y la firma', async ({ page }) => {
    const e = await abrir(page, { datos: guiaParaFirmar(datosBase()) });
    await expect(barra(page)).toBeVisible();
    for (const [nombre, abrirla] of [
      ['temporada', () => irA('#temporada')],
      ['carsitting', () => irA('#carsitting')],
      ['firma', () => pantallaFirmaGuia()],
      ['instalar', () => pantallaInstalar()],
      ['activar los avisos', () => pantallaAvisos()],
      ['cuenta inactiva', () => pantallaCuentaInactiva()],
      ['login', () => pantallaLogin()],
    ]) {
      await page.evaluate(() => irA('#inicio'));
      await expect(barra(page), nombre).toBeVisible();
      await page.evaluate(abrirla);
      await expect(page.locator('#app > main'), nombre).toBeVisible();
      await expect(barra(page), nombre).toBeHidden();
      expect(await page.evaluate(() => document.body.classList.contains('con-barra')), nombre).toBe(false);
    }
    await expect(page.locator('h1')).toHaveText('Entra a tu cuenta');
    verificarLimpio(e);
  });

  test('el perfil de la primera vez no tiene barra; al terminarlo, el inicio sí', async ({ page }) => {
    await page.addInitScript(() => { delete window.PushManager; });
    const e = await abrirAppNinera(page);
    await expect(page.locator('h1')).toHaveText('Completa esto una sola vez');
    await expect(barra(page)).toBeHidden();
    await page.getByRole('radio', { name: 'Sittings', exact: true }).check();
    await page.getByRole('checkbox', { name: 'Pocitos', exact: true }).check();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('h1')).toHaveText('¡Hola, Ana!');
    await expect(barra(page)).toBeVisible();
    verificarLimpio(e);
  });

  test('en el chat, escribir esconde la barra y salir del cuadro la vuelve a mostrar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrir(page);
    await pestana(page, 'mensajes').click();
    await expect(page.locator('#chat-hilo .chat-msg').first()).toBeVisible();
    await expect(barra(page)).toBeVisible();
    // El cuadro de escribir queda entero arriba de la barra.
    const cuadro = await page.locator('#chat-texto').boundingBox();
    const deLaBarra = await barra(page).boundingBox();
    expect(cuadro.y + cuadro.height).toBeLessThanOrEqual(deLaBarra.y);
    await page.locator('#chat-texto').focus();
    await expect(barra(page)).toBeHidden();
    await page.locator('#chat-texto').blur();
    await expect(barra(page)).toBeVisible();
    verificarLimpio(e);
  });

  test('sin la migración del chat: sin Mensajes ni campanita; sin la de la guía: sin Guía; Perfil siempre', async ({ page }) => {
    const e = await abrir(page, { baseSinMigrar: 'etapa3' });
    await expect(page.locator('h1')).toHaveText('¡Hola, Ana!');
    await expect(pestana(page, 'mensajes')).toBeHidden();
    await expect(page.locator('#inicio-campanita')).toHaveCount(0);
    await expect(pestana(page, 'inicio')).toBeVisible();
    await expect(pestana(page, 'perfil')).toBeVisible();
    verificarLimpio(e, { ignorar: [/status of 404/] });
  });

  test('sin la migración de la guía: sin la pestaña Guía', async ({ page }) => {
    const e = await abrir(page, { baseSinMigrar: 'etapa4' });
    await expect(page.locator('#inicio-guia[data-cargada]')).toBeAttached();
    await expect(pestana(page, 'guia')).toBeHidden();
    await expect(pestana(page, 'mensajes')).toBeVisible();
    await expect(pestana(page, 'perfil')).toBeVisible();
    verificarLimpio(e, { ignorar: [/status of 404/] });
  });

  test('el detalle de un sitting tapa la barra y el toast queda arriba de ella', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrir(page, { notch: true });
    await expect(barra(page)).toBeVisible();
    const deLaBarra = await barra(page).boundingBox();
    await page.evaluate(() => toast('Prueba de aviso'));
    const delToast = await page.locator('.toast', { hasText: 'Prueba de aviso' }).boundingBox();
    expect(delToast.y + delToast.height).toBeLessThanOrEqual(deLaBarra.y);
    await page.evaluate(() => abrirModalNinera('<p>Detalle</p>'));
    const encima = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y).closest('#modal-ninera'),
      { x: deLaBarra.x + deLaBarra.width / 2, y: deLaBarra.y + deLaBarra.height / 2 });
    expect(encima).toBe(true);
    verificarLimpio(e);
  });

  test('con notch y una pantalla larga, lo último del inicio se ve entero arriba de la barra', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 520 });
    const e = await abrir(page, { notch: true });
    await expect(page.locator('#proximos-sittings-lista .sitting-tarjeta').first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const { ultimo, barraArriba, barraAbajo, alto } = await page.evaluate(() => {
      const todos = Array.from(document.querySelectorAll('#app main *')).filter(el => el.getBoundingClientRect().height > 0);
      const b = document.getElementById('barra-ninera').getBoundingClientRect();
      return { ultimo: Math.max(...todos.map(el => el.getBoundingClientRect().bottom)), barraArriba: b.top, barraAbajo: b.bottom, alto: innerHeight };
    });
    expect(ultimo).toBeLessThanOrEqual(barraArriba);
    // La barra llega hasta abajo de todo y deja los 34 px de la rayita del iPhone adentro.
    expect(barraAbajo).toBe(alto);
    expect(await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('barra-ninera')).paddingBottom))).toBeGreaterThanOrEqual(34);
    verificarLimpio(e);
  });
});

test.describe('la cabecera del inicio', () => {
  test('"¡Hola, Ana!", la fecha de hoy y la campanita a la derecha; sin el pie ni los botones de antes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrir(page);
    await expect(page.locator('h1')).toHaveText('¡Hola, Ana!');
    await expect(page.locator('.fecha-hoy')).toHaveText('Domingo 4 de octubre');
    const campanita = page.locator('#inicio-campanita');
    await expect(campanita).toBeVisible();
    await expect(campanita).toHaveAttribute('aria-label', /Avisos/);
    const c = await campanita.boundingBox();
    const t = await page.locator('h1').boundingBox();
    expect(c.x).toBeGreaterThan(t.x + t.width);
    expect(c.x + c.width).toBeGreaterThan(390 - 16 - 1);
    for (const nombre of ['Mi perfil', 'La guía', 'Mi cuenta']) await expect(page.getByRole('button', { name: nombre, exact: true })).toHaveCount(0);
    await expect(page.locator('#inicio-accesos, .pie')).toHaveCount(0);
    await campanita.click();
    await expect(page.locator('h1')).toHaveText('Avisos');
    verificarLimpio(e);
  });
});

// Un mensaje nuevo del equipo para Ana, como lo deja la base, y un aviso nuevo para ella.
const mensajeNuevo = (n, extra = {}) => ({ id: `93000000-0000-4000-8000-00000000090${n}`, ninera_id: ID.nAna, de: 'admin', autor: 'Lucía Prueba',
  texto: `Mensaje ${n}`, creado_en: '2026-10-04T15:05:00+00:00', leido_ninera_en: null, leido_admin_en: null, ...extra });
const avisoNuevo = (n, extra = {}) => ({ id: `94000000-0000-4000-8000-00000000090${n}`, clave: `prueba:${n}`, para_ninera_id: ID.nAna, para_admin: null,
  tipo: 'pedido', titulo: 'Tienes un pedido nuevo', cuerpo: 'Martes 06/10 a las 18:00.', url: '#inicio', creado_en: '2026-10-04T15:05:00+00:00', leido_en: null, ...extra });
const numeroMensajes = page => page.locator('#barra-ninera [data-tab="mensajes"] .tab-numero');
const puntito = page => page.locator('#inicio-campanita .campanita-punto');
function canalesContadores(page) {
  return page.evaluate(() => sbn.getChannels().filter(c => c.topic === 'realtime:contadores-ninera' && c.state === 'joined').length);
}
// Todo leído: ni número ni puntito al entrar.
function todoLeido(datos) {
  datos.chat_mensajes.forEach(m => { m.leido_ninera_en = m.leido_ninera_en || '2026-10-04T14:00:00+00:00'; });
  datos.avisos.forEach(a => { a.leido_en = '2026-10-04T14:00:00+00:00'; });
  return datos;
}

test.describe('lo que falta leer, en vivo', () => {
  test('la pestaña Mensajes con el número y la campanita con el puntito; los avisos del chat no cuentan en la campanita', async ({ page }) => {
    const datos = datosBase();
    datos.avisos.push(avisoNuevo(1, { tipo: 'chat', url: '#chat' }));
    datos.avisos.forEach(a => { if (a.tipo !== 'chat') a.leido_en = '2026-10-04T14:00:00+00:00'; });
    const e = await abrir(page, { datos });
    await expect(numeroMensajes(page)).toHaveText('1');
    await expect(page.locator('#barra-ninera [data-tab="mensajes"]')).toContainText('sin leer');
    // El único aviso sin leer es el del chat: ya está en el número de Mensajes.
    await expect(puntito(page)).toBeHidden();
    await expect(page.locator('#inicio-campanita')).toHaveAttribute('aria-label', 'Avisos');
    verificarLimpio(e);
  });

  test('llega un mensaje del equipo por Realtime: el número sube solo, también desde otra pestaña', async ({ page }) => {
    const e = await abrir(page);
    await expect(numeroMensajes(page)).toHaveText('1');
    await expect.poll(() => canalesContadores(page)).toBe(1);
    await page.locator('#barra-ninera [data-tab="guia"]').click();
    await expect(page.locator('h1')).toHaveText('Guía');
    const fila = mensajeNuevo(1);
    e.db.chat_mensajes.push(fila);
    expect(e.emitirRealtime('chat_mensajes', 'INSERT', fila)).toBeGreaterThan(0);
    await expect(numeroMensajes(page)).toHaveText('2');
    // Un mensaje de otra niñera no le llega (Realtime aplica la RLS y el filtro del canal).
    const ajena = mensajeNuevo(2, { ninera_id: ID.nCarla });
    e.db.chat_mensajes.push(ajena);
    expect(e.emitirRealtime('chat_mensajes', 'INSERT', ajena)).toBe(0);
    verificarLimpio(e);
  });

  test('llega un aviso: aparece el puntito sin recargar; al leer los avisos y el chat, se apagan', async ({ page }) => {
    const e = await abrir(page, { datos: todoLeido(datosBase()) });
    await expect(page.locator('#inicio-campanita')).toBeVisible();
    await expect.poll(() => canalesContadores(page)).toBe(1);
    await expect(puntito(page)).toBeHidden();
    await expect(numeroMensajes(page)).toBeHidden();
    const aviso = avisoNuevo(1);
    e.db.avisos.push(aviso);
    e.emitirRealtime('avisos', 'INSERT', aviso);
    await expect(puntito(page)).toBeVisible();
    await expect(page.locator('#inicio-campanita')).toHaveAttribute('aria-label', 'Avisos, tienes avisos sin leer');
    const mensaje = mensajeNuevo(1);
    e.db.chat_mensajes.push(mensaje);
    e.emitirRealtime('chat_mensajes', 'INSERT', mensaje);
    await expect(numeroMensajes(page)).toHaveText('1');

    // Abrir los avisos los marca leídos: al volver, sin puntito.
    await page.locator('#inicio-campanita').click();
    await expect(page.locator('#avisos-lista .aviso-item')).toHaveCount(2);
    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(puntito(page)).toBeHidden();
    // Abrir el chat lo marca leído: el número se va estando en el chat.
    await page.locator('#barra-ninera [data-tab="mensajes"]').click();
    await expect(page.locator('#chat-hilo .chat-msg').first()).toBeVisible();
    await expect(numeroMensajes(page)).toBeHidden();
    verificarLimpio(e);
  });

  test('al volver a la app se vuelve a contar (en el iPhone Realtime se corta con la pantalla apagada)', async ({ page }) => {
    const e = await abrir(page, { datos: todoLeido(datosBase()) });
    await expect.poll(() => canalesContadores(page)).toBe(1);
    // Llegó con la pantalla apagada: no vino por el canal.
    e.db.chat_mensajes.push(mensajeNuevo(1));
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(numeroMensajes(page)).toHaveText('1');
    verificarLimpio(e);
  });

  test('sin conexión al contar: la barra y la campanita igual, sin número ni puntito', async ({ page }) => {
    const e = await abrir(page);
    await page.route(/\/rest\/v1\/(chat_mensajes|avisos)/, r => r.abort('failed'));
    await page.evaluate(() => { chatNineraSinMigrar = null; return renderInicio(); });
    await expect(page.locator('h1')).toHaveText('¡Hola, Ana!');
    await expect(page.locator('#barra-ninera [data-tab="mensajes"]')).toBeVisible();
    await expect(page.locator('#inicio-campanita')).toBeVisible();
    await page.waitForTimeout(300);
    await expect(numeroMensajes(page)).toBeHidden();
    await expect(puntito(page)).toBeHidden();
    verificarLimpio(e, { ignorar: [/Failed to load resource|ERR_FAILED|Failed to fetch/] });
  });

  test('cerrar sesión quita el canal; al volver a entrar hay uno solo, con el filtro de su ficha', async ({ page }) => {
    const e = await abrir(page);
    await expect.poll(() => canalesContadores(page)).toBe(1);
    await page.evaluate(() => cerrarSesionNinera());
    await expect(page.locator('#login-celular')).toBeVisible();
    await expect.poll(() => page.evaluate(() => sbn.getChannels().filter(c => c.topic === 'realtime:contadores-ninera').length)).toBe(0);
    await expect(page.locator('#barra-ninera')).toBeHidden();
    await page.fill('#login-celular', '098000001');
    await page.fill('#login-pass', 'clave-ficticia-1');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.locator('h1')).toHaveText('¡Hola, Ana!');
    await expect.poll(() => canalesContadores(page)).toBe(1);
    const filtros = await page.evaluate(() => sbn.getChannels().filter(c => c.topic === 'realtime:contadores-ninera')
      .flatMap(c => (c.bindings.postgres_changes || []).map(b => `${b.filter.table}:${b.filter.filter}`)));
    expect(filtros.sort()).toEqual([`avisos:para_ninera_id=eq.${ID.nAna}`, `chat_mensajes:ninera_id=eq.${ID.nAna}`]);
    verificarLimpio(e);
  });
});

// El Perfil de Carla: completó el perfil (Ambos, Pocitos y Carrasco), mandó una foto y hace traslados.
const filaPerfil = (page, titulo) => page.locator('.fila-perfil', { has: page.locator('.fila-titulo', { hasText: new RegExp(`^${titulo}$`) }) });
async function abrirPerfil(page, opciones = {}) {
  const e = await abrir(page, { ninera: ID.nCarla, ...opciones });
  await expect(page.locator('h1')).toContainText('Hola');
  await page.locator('#barra-ninera [data-tab="perfil"]').click();
  await expect(page.locator('h1')).toHaveText('Perfil');
  await expect(page.locator('.perfil-grupo').first()).toBeVisible();
  return e;
}

test.describe('Perfil', () => {
  test('tarjeta con las iniciales, nombre y celular; Mi trabajo, Papeles y Cuenta con su estado', async ({ page }) => {
    const datos = datosBase();
    Object.assign(datos.ninieras.find(n => n.id === ID.nCarla), { cuenta_bancaria: ['Banco Ficticio caja de ahorro 0001234567', 'Banco Inventado 0007654321'], rcp_presencial: true });
    const e = await abrirPerfil(page, { datos });
    await expect(page.locator('.perfil-yo .avatar')).toHaveText('CE');
    await expect(page.locator('.perfil-yo')).toContainText('Carla Ejemplo');
    await expect(page.locator('.perfil-yo')).toContainText('098000003');
    await expect(page.locator('.perfil-grupo-titulo')).toHaveText(['Tu trabajo', 'Tus papeles', 'Tu cuenta']);
    await expect(filaPerfil(page, 'Servicios').locator('small')).toHaveText('Ambos');
    await expect(filaPerfil(page, 'Zonas').locator('small')).toHaveText('Pocitos, Carrasco');
    await expect(filaPerfil(page, 'Cobro').locator('small')).toHaveText('Banco Ficticio caja de ahorro 0001234567 y 1 más');
    // La guía de Carla está firmada (simulador: firma por defecto de las que tienen app).
    await expect(filaPerfil(page, 'Guía').locator('small')).toHaveText(/^Firmada hasta el \d\d\/\d\d\/\d{4}$/);
    await expect(filaPerfil(page, 'Guía')).toContainText('Al día');
    await expect(filaPerfil(page, 'RCP')).toContainText('Hiciste el curso');
    await expect(filaPerfil(page, 'Carsitting')).toBeVisible();
    await expect(filaPerfil(page, 'Cerrar sesión')).toBeVisible();
    // Nada de plata.
    const html = await page.locator('#app').innerHTML();
    expect(html).not.toMatch(/\$\d/);
    expect(html).not.toMatch(/\bpago/i);
    verificarLimpio(e);
  });

  test('con la foto aprobada la muestra; si no carga, las iniciales', async ({ page }) => {
    const datos = datosBase();
    datos.ninieras.find(n => n.id === ID.nCarla).foto = 'https://ejemplo.test/carla.jpg';
    const e = await abrirPerfil(page, { datos });
    // El simulador responde 404 a ejemplo.test: la foto no carga y quedan las iniciales.
    await expect(page.locator('.perfil-yo .avatar')).toHaveText('CE');
    await expect(page.locator('.perfil-yo .avatar')).toBeVisible();
    await expect(page.locator('.perfil-yo img')).toBeHidden();
    verificarLimpio(e, { ignorar: [/status of 404/] });
  });

  test('una que solo hace sittings no tiene la fila del carsitting; sin respuesta del RCP, "Sin responder"', async ({ page }) => {
    const datos = datosBase();
    Object.assign(datos.ninieras.find(n => n.id === ID.nCarla), { tipo: 'Niñera', rcp_presencial: null, cuenta_bancaria: [] });
    const e = await abrirPerfil(page, { datos });
    await expect(filaPerfil(page, 'Carsitting')).toHaveCount(0);
    await expect(filaPerfil(page, 'RCP').locator('small')).toHaveText('Sin responder');
    await expect(filaPerfil(page, 'Cobro').locator('small')).toHaveText('Sin cargar');
    await expect(filaPerfil(page, 'Servicios').locator('small')).toHaveText('Sittings');
    verificarLimpio(e);
  });

  test('la guía sin firmar dice qué falta, sin "Al día"; tocarla abre la guía', async ({ page }) => {
    const datos = datosBase();
    datos.guia_firmas = [];
    const e = await abrirPerfil(page, { datos });
    await expect(filaPerfil(page, 'Guía')).not.toContainText('Al día');
    await expect(filaPerfil(page, 'Guía')).toContainText('Pendiente');
    await filaPerfil(page, 'Guía').click();
    await expect(page.locator('h1')).toHaveText('Guía');
    verificarLimpio(e);
  });

  test('cada fila abre su pantalla, sin barra, y "Volver" vuelve al Perfil', async ({ page }) => {
    const e = await abrirPerfil(page);
    for (const [fila, titulo, hash] of [['Servicios', 'Servicios', '#perfil/servicios'], ['Zonas', 'Zonas', '#perfil/zonas'],
      ['Cobro', 'Cobro', '#perfil/cobro'], ['RCP', 'Curso de RCP', '#perfil/rcp']]) {
      await filaPerfil(page, fila).click();
      await expect(page.locator('h1')).toHaveText(titulo);
      await expect(page).toHaveURL(new RegExp(`${hash}$`));
      await expect(page.locator('#barra-ninera')).toBeHidden();
      await page.getByRole('button', { name: 'Volver' }).click();
      await expect(page.locator('h1')).toHaveText('Perfil');
      await expect(page.locator('#barra-ninera')).toBeVisible();
    }
    await page.locator('.perfil-yo').click();
    await expect(page.locator('h1')).toHaveText('Tu foto');
    await page.getByRole('button', { name: 'Volver' }).click();
    await filaPerfil(page, 'Carsitting').click();
    await expect(page).toHaveURL(/#carsitting$/);
    expect(e.escrituras.filter(w => w.tabla === 'rpc/ninera_guardar_perfil')).toEqual([]);
    verificarLimpio(e);
  });

  test('un push con la app abierta en el Perfil (solo cambia el hash) lleva a su pantalla', async ({ page }) => {
    const e = await abrirPerfil(page);
    await page.evaluate(() => { location.hash = '#chat'; });
    await expect(page.locator('h1')).toHaveText("Equipo de Parents' Break");
    await page.locator('#barra-ninera [data-tab="perfil"]').click();
    await expect(page.locator('h1')).toHaveText('Perfil');
    await page.evaluate(() => { location.hash = '#mis-avisos'; });
    await expect(page.locator('h1')).toHaveText('Avisos');
    verificarLimpio(e);
  });

  test('nombre de 40 letras y celular largo a 375 px: nada se sale del ancho', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    const datos = datosBase();
    Object.assign(datos.ninieras.find(n => n.id === ID.nCarla), { nombre: 'María Guadalupe Fernández de los Santos Ferreira', telefono: '+598 99 123 456 interno 12' });
    const e = await abrirPerfil(page, { datos, notch: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    const salen = await page.locator('.perfil-yo *, .fila-perfil *').evaluateAll(els => els.filter(el => el.getBoundingClientRect().right > 375 - 15).length);
    expect(salen).toBe(0);
    await expect(page.locator('.perfil-yo .avatar')).toHaveText('MG');
    verificarLimpio(e);
  });

  test('si no puede leer el perfil: el aviso con "Reintentar" y "Cerrar sesión" a mano', async ({ page }) => {
    const e = await abrir(page, { ninera: ID.nCarla });
    await expect(page.locator('h1')).toContainText('Hola');
    e.fallar = p => (p.tabla === 'rpc/ninera_mi_perfil' ? 'red' : undefined);
    await page.locator('#barra-ninera [data-tab="perfil"]').click();
    await expect(page.locator('#app')).toContainText('No pudimos abrir tu perfil. Revisa tu conexión a internet y vuelve a intentar.');
    await expect(filaPerfil(page, 'Cerrar sesión')).toBeVisible();
    e.fallar = null;
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(filaPerfil(page, 'Servicios')).toBeVisible();
    verificarLimpio(e, { ignorar: [/status of [45]\d\d/, /Failed to load resource|ERR_FAILED|Failed to fetch/, /\[ninera_mi_perfil\]/] });
  });

  test('base sin la migración del perfil: la tarjeta con el nombre de la cuenta y solo Cuenta', async ({ page }) => {
    const e = await abrir(page, { baseSinMigrar: true });
    await expect(page.locator('h1')).toContainText('Hola');
    await page.locator('#barra-ninera [data-tab="perfil"]').click();
    await expect(page.locator('h1')).toHaveText('Perfil');
    await expect(page.locator('.perfil-grupo-titulo')).toHaveText(['Tu cuenta']);
    await expect(filaPerfil(page, 'Cerrar sesión')).toBeVisible();
    verificarLimpio(e, { ignorar: [/status of 404/] });
  });
});
