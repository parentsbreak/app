// App de niñeras (fase 1, etapa 2, 27/10/2026): "Completa esto una sola vez" y el Perfil
// (ninera/js/perfil.js; antes "Mi perfil", desde el rediseño del 23/11/2026 una pantalla por parte). La niñera elige qué servicios hace, sus zonas, sus datos bancarios y,
// si quiere, una foto que queda como "foto propuesta" (la aprueba una admin). Todo contra el
// simulador (tests/support/app.js y rpc-ninera.js): Ana (la niñera por defecto) todavía no lo
// completó; Carla ya lo completó y mandó una foto.
const { test, expect } = require('@playwright/test');
const { abrirAppNinera, verificarLimpio } = require('./support/app');
const { ID, datosBase } = require('./support/datos');

const TITULO_PRIMERA = 'Completa esto una sola vez';
const SIN_ZONA = 'Elige al menos una zona.';
const FALLA_FOTO = 'No pudimos subir tu foto. Revisa tu conexión a internet y vuelve a intentar.';
const FALLA_GUARDAR = 'No pudimos guardar tu perfil. Revisa tu conexión a internet y vuelve a intentar.';
const DEMASIADAS_CUENTAS = 'Puedes cargar hasta 10 cuentas.';
const LISTO = '¡Listo! Tu perfil quedó guardado.';
const AVISO_AUTO = 'Pronto vas a poder cargar los datos del auto desde aquí.';
const RUTA_FOTO_ANA = `fotos/${ID.nAna}/propuesta.jpg`;
// Chromium anota en consola toda respuesta 4xx/5xx simulada y todo pedido cortado.
const RUIDO = [/status of [45]\d\d/, /Failed to load resource|ERR_FAILED|Failed to fetch/, /\[perfil\]|\[ninera_mi_perfil\]|\[ninera_zonas_disponibles\]/];

// Abre la app sin PushManager: desde la etapa 9 los avisos son obligatorios y sin esto saldría su
// pantalla; un celular que no puede recibirlos pasa de largo. Estos tests miran el perfil.
async function abrir(page, opciones = {}) {
  await page.addInitScript(() => { delete window.PushManager; });
  return abrirAppNinera(page, opciones);
}
function rpcs(e, nombre) {
  return e.escrituras.filter(w => w.tabla === `rpc/${nombre}`).map(w => w.cuerpo);
}
function subidas(e) {
  return e.escrituras.filter(w => w.tabla.startsWith('/storage/v1/'));
}
const radio = (page, nombre) => page.getByRole('radio', { name: nombre, exact: true });
const zona = (page, nombre) => page.locator(`.perfil-zona[value="${nombre}"]`);
// Un PNG de 300×200 hecho con un canvas del navegador (nada de archivos reales).
async function pngFicticio(page) {
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 300; c.height = 200;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#757CBB'; ctx.fillRect(0, 0, 300, 200);
    return c.toDataURL('image/png');
  });
  return { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(dataUrl.split(',')[1], 'base64') };
}
// Una cuenta por renglón (27/10/2026): el panel guarda cada elemento de cuenta_bancaria como una
// cuenta aparte y Por pagar muestra cada una con su "Copiar".
const CUENTA_ANA = 'Banco Ficticio caja de ahorro 0001234567';
const CUENTA_ESCRITA = `  ${CUENTA_ANA}  \n\n`;
// Completa el formulario de Ana: Ambos, Pocitos y una cuenta (con espacios y renglones en blanco).
async function completarAna(page) {
  await radio(page, 'Ambos').check();
  await zona(page, 'Pocitos').check();
  await page.fill('#perfil-cuenta', CUENTA_ESCRITA);
}

test.describe('primer ingreso: "Completa esto una sola vez"', () => {
  test('Ana entra por primera vez: servicios, zonas y datos bancarios; sin zona no guarda', async ({ page }) => {
    const e = await abrir(page);
    await expect(page.locator('h1')).toHaveText(TITULO_PRIMERA);
    expect(new URL(page.url()).hash).toBe('#perfil');
    await expect(page.locator('#app')).toContainText('¿Qué servicios realizas?');
    for (const n of ['Sittings', 'Carsittings', 'Ambos']) await expect(radio(page, n)).toBeVisible();
    // Precargado desde su ficha: tipo 'Niñera' = Sittings, y su cuenta.
    await expect(radio(page, 'Sittings')).toBeChecked();
    await expect(page.locator('#app')).toContainText('Zonas donde puedes tomar servicios');
    expect(await page.locator('.perfil-zona').evaluateAll(cs => cs.map(c => [c.value, c.checked])))
      .toEqual([['Pocitos', false], ['Carrasco', false], ['Punta del Este', false]]);
    await expect(page.locator('#app')).toContainText('Datos bancarios para pagarte');
    await expect(page.locator('#app')).toContainText('Una cuenta por renglón: banco, tipo y número (por ejemplo: BROU caja de ahorro 001234567).');
    await expect(page.locator('#perfil-cuenta')).toHaveValue('0099887766');
    await expect(page.locator('#app')).toContainText('Tu foto (opcional)');
    await expect(page.locator('#app')).toContainText('La ve el equipo y, si la aprueban, pasa a tu perfil.');
    await expect(page.locator('#app')).not.toContainText('Foto enviada');
    // Sin "Volver": la primera vez se completa.
    await expect(page.getByRole('button', { name: 'Volver' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText(SIN_ZONA);
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([]);
    expect(subidas(e)).toEqual([]);
    verificarLimpio(e);
  });

  // Diego, 29/10/2026: la pantalla sale a TODAS la primera vez (perfil_app_en vacío), no solo a las
  // que no tienen zona. En producción casi todas ya tienen zona cargada desde el panel, y así cada una
  // confirma una vez sus servicios y su cuenta.
  test('con zona cargada desde el panel pero sin perfil en la app: igual sale la primera vez, precargada', async ({ page }) => {
    const datos = datosBase();
    datos.ninieras.find(n => n.id === ID.nAna).zona = 'Pocitos';
    const e = await abrir(page, { datos });
    await expect(page.locator('h1')).toHaveText(TITULO_PRIMERA);
    await expect(zona(page, 'Pocitos')).toBeChecked();
    await expect(zona(page, 'Carrasco')).not.toBeChecked();
    await expect(page.locator('#perfil-cuenta')).toHaveValue('0099887766');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#proximos-sittings')).toBeVisible();
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([
      { p_tipo: 'Niñera', p_zonas: ['Pocitos'], p_cuenta: ['0099887766'], p_foto_ruta: null },
    ]);
    verificarLimpio(e);
  });

  test('Ambos + Pocitos + una cuenta: guarda y va al inicio; el aviso del auto con Carsittings o Ambos', async ({ page }) => {
    const e = await abrir(page);
    await expect(page.locator('h1')).toHaveText(TITULO_PRIMERA);
    await expect(page.getByText(AVISO_AUTO)).toBeHidden();
    await radio(page, 'Carsittings').check();
    await expect(page.getByText(AVISO_AUTO)).toBeVisible();
    await radio(page, 'Sittings').check();
    await expect(page.getByText(AVISO_AUTO)).toBeHidden();
    await completarAna(page);
    await expect(page.getByText(AVISO_AUTO)).toBeVisible();

    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('.toast')).toHaveText(LISTO);
    await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
    expect(new URL(page.url()).hash).toBe('#inicio');
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([
      { p_tipo: 'Ambas', p_zonas: ['Pocitos'], p_cuenta: [CUENTA_ANA], p_foto_ruta: null },
    ]);
    expect(subidas(e)).toEqual([]);
    const ana = e.db.ninieras.find(n => n.id === ID.nAna);
    expect([ana.tipo, ana.zona, ana.cuenta_bancaria]).toEqual(['Ambas', 'Pocitos', [CUENTA_ANA]]);
    verificarLimpio(e);
  });

  test('con una foto: la sube a su carpeta (siempre la misma ruta) y la RPC lleva esa ruta', async ({ page }) => {
    const e = await abrir(page);
    await completarAna(page);
    await page.setInputFiles('#perfil-foto', await pngFicticio(page));
    await expect(page.locator('#perfil-foto-previa')).toBeVisible();
    expect(await page.locator('#perfil-foto-previa').getAttribute('src')).toMatch(/^blob:/);

    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
    const subida = subidas(e);
    expect(subida.map(s => [s.tabla, s.metodo])).toEqual([[`/storage/v1/object/ninieras-privado/${RUTA_FOTO_ANA}`, 'POST']]);
    // Sube con su tipo real (27/10/2026). supabase-js manda un File como multipart: el tipo que
    // guarda Storage es el de la parte del archivo, que el simulador anota en el cuerpo.
    expect(subida[0].cuerpo).toMatch(/Content-Type: image\/png/i);
    expect(subida[0].cuerpo).not.toMatch(/Content-Type: image\/jpeg/i);
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([
      { p_tipo: 'Ambas', p_zonas: ['Pocitos'], p_cuenta: [CUENTA_ANA], p_foto_ruta: RUTA_FOTO_ANA },
    ]);
    // Primero la foto, después el perfil.
    const orden = e.escrituras.map(w => w.tabla);
    expect(orden.indexOf(`/storage/v1/object/ninieras-privado/${RUTA_FOTO_ANA}`)).toBeLessThan(orden.indexOf('rpc/ninera_guardar_perfil'));
    expect(e.db.ninieras.find(n => n.id === ID.nAna).foto_propuesta_ruta).toBe(RUTA_FOTO_ANA);
    verificarLimpio(e);
  });

  test('una foto que no es JPG, PNG ni WEBP (HEIC sin convertir): avisa, no sube nada ni guarda el perfil', async ({ page }) => {
    const e = await abrir(page);
    await completarAna(page);
    await page.setInputFiles('#perfil-foto', { name: 'foto.heic', mimeType: 'image/heic', buffer: Buffer.from('heic ficticio') });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText('La foto tiene que ser JPG o PNG.');
    expect(subidas(e)).toEqual([]);
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([]);
    await expect(radio(page, 'Ambos')).toBeChecked();
    await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled();
    verificarLimpio(e);
  });

  test('si falla subir la foto: avisa, no guarda el perfil y el formulario sigue con lo escrito', async ({ page }) => {
    const e = await abrir(page);
    await completarAna(page);
    await page.setInputFiles('#perfil-foto', await pngFicticio(page));
    e.fallar = p => (p.tabla.startsWith('/storage/v1/') ? 'red' : undefined);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText(FALLA_FOTO);
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([]);
    expect(new URL(page.url()).hash).toBe('#perfil');
    await expect(radio(page, 'Ambos')).toBeChecked();
    await expect(zona(page, 'Pocitos')).toBeChecked();
    await expect(page.locator('#perfil-cuenta')).toHaveValue(CUENTA_ESCRITA);
    await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled();
    expect(e.db.ninieras.find(n => n.id === ID.nAna).zona).toBeNull();

    // Vuelve la conexión: el segundo intento sube la misma foto y guarda.
    e.fallar = null;
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
    expect(subidas(e)).toHaveLength(1);
    expect(rpcs(e, 'ninera_guardar_perfil').map(c => c.p_foto_ruta)).toEqual([RUTA_FOTO_ANA]);
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('si falla guardar el perfil: avisa y el formulario sigue con lo escrito', async ({ page }) => {
    const e = await abrir(page);
    await completarAna(page);
    e.fallar = p => (p.tabla === 'rpc/ninera_guardar_perfil' ? { status: 500, message: 'falla simulada' } : undefined);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText(FALLA_GUARDAR);
    await expect(page.locator('.toast')).toHaveCount(0);
    expect(new URL(page.url()).hash).toBe('#perfil');
    await expect(radio(page, 'Ambos')).toBeChecked();
    await expect(zona(page, 'Pocitos')).toBeChecked();
    await expect(page.locator('#perfil-cuenta')).toHaveValue(CUENTA_ESCRITA);
    expect(e.db.ninieras.find(n => n.id === ID.nAna).zona).toBeNull();

    // Sin conexión, el mismo aviso.
    e.fallar = p => (p.tabla === 'rpc/ninera_guardar_perfil' ? 'red' : undefined);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText(FALLA_GUARDAR);
    await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled();

    e.fallar = null;
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
    expect(rpcs(e, 'ninera_guardar_perfil')).toHaveLength(1);
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('más de 10 cuentas: la base las rechaza y el aviso lo dice (no habla de la conexión)', async ({ page }) => {
    const e = await abrir(page);
    await completarAna(page);
    const once = Array.from({ length: 11 }, (_, i) => `Banco Ficticio caja de ahorro 00000000${String(i + 1).padStart(2, '0')}`);
    await page.fill('#perfil-cuenta', once.join('\n'));
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText(DEMASIADAS_CUENTAS);
    await expect(page.locator('.toast')).toHaveCount(0);
    expect(new URL(page.url()).hash).toBe('#perfil');
    expect(rpcs(e, 'ninera_guardar_perfil')).toHaveLength(1);
    expect(e.db.ninieras.find(n => n.id === ID.nAna).zona).toBeNull();
    await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled();

    // 10 cuentas y renglones en blanco: el tope cuenta solo los renglones con texto.
    await page.fill('#perfil-cuenta', once.slice(0, 10).join('\n\n') + '\n  \n');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('.toast')).toHaveText(LISTO);
    expect(e.db.ninieras.find(n => n.id === ID.nAna).cuenta_bancaria).toEqual(once.slice(0, 10));
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('doble toque en "Guardar" con la base lenta: una sola subida y una sola RPC', async ({ page }) => {
    const e = await abrir(page);
    await completarAna(page);
    await page.setInputFiles('#perfil-foto', await pngFicticio(page));
    e.demoraEscrituras = 400;
    await page.evaluate(() => { const b = document.getElementById('perfil-guardar'); b.click(); b.click(); });
    await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
    expect(subidas(e)).toHaveLength(1);
    expect(rpcs(e, 'ninera_guardar_perfil')).toHaveLength(1);
    verificarLimpio(e);
  });

  test('si no puede leer el perfil al entrar: el error de siempre con "Reintentar"', async ({ page }) => {
    const e = await abrir(page);
    e.fallar = p => (p.tabla === 'rpc/ninera_mi_perfil' ? 'red' : undefined);
    await page.reload();
    await expect(page.locator('#pantalla-error')).toContainText('No pudimos cargar tus pedidos.');
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('si no puede leer las zonas al entrar: el mismo error', async ({ page }) => {
    const e = await abrir(page);
    e.fallar = p => (p.tabla === 'rpc/ninera_zonas_disponibles' ? { status: 500 } : undefined);
    await page.reload();
    await expect(page.locator('#pantalla-error')).toContainText('No pudimos cargar tus pedidos.');
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('después de "Seguir sin avisos", la primera vez sigue al perfil', async ({ page }) => {
    // Permiso bloqueado a propósito (no depende del valor por defecto de Chromium): salen los pasos.
    await page.addInitScript(() => {
      if (!window.Notification) window.Notification = {}; // el motor de Safari de los tests no trae avisos
      if (!window.PushManager) window.PushManager = {};
      Object.defineProperty(Notification, 'permission', { get: () => 'denied', configurable: true });
    });
    const e = await abrirAppNinera(page);
    await expect(page.locator('#app')).toContainText('Los avisos están bloqueados');
    await page.getByRole('button', { name: 'Seguir sin avisos' }).click();
    await expect(page.locator('h1')).toHaveText(TITULO_PRIMERA);
    verificarLimpio(e);
  });
});

// Desde el rediseño (23/11/2026), "Mi perfil" es la pestaña Perfil: cada fila abre una pantalla chica que guarda solo
// lo suyo con ninera_guardar_perfil y manda lo demás como estaba.
const filaPerfil = (page, titulo) => page.locator('.fila-perfil', { has: page.locator('.fila-titulo', { hasText: new RegExp(`^${titulo}$`) }) });
async function abrirEdicion(page, fila, opciones = {}) {
  const e = await abrir(page, { ninera: ID.nCarla, ...opciones });
  await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
  if (opciones.antes) opciones.antes(e);
  await page.locator('#barra-ninera [data-tab="perfil"]').click();
  await expect(page.locator('h1')).toHaveText('Perfil');
  await filaPerfil(page, fila).click();
  await expect(page.locator('#perfil-guardar')).toBeVisible();
  return e;
}
const carla = e => e.db.ninieras.find(n => n.id === ID.nCarla);

test.describe('Perfil: editar cada parte', () => {
  // Dos cuentas: un renglón cada una, de ida (textarea) y de vuelta (RPC).
  const CUENTAS_CARLA = ['Banco Ficticio caja de ahorro 0001234567', 'Banco Inventado cuenta corriente 0007654321'];
  const conCuentas = e => { carla(e).cuenta_bancaria = CUENTAS_CARLA; };

  test('Servicios: precargado; guardar manda las zonas y la cuenta como estaban y vuelve al Perfil', async ({ page }) => {
    const e = await abrirEdicion(page, 'Servicios', { antes: conCuentas });
    await expect(page.locator('h1')).toHaveText('Servicios');
    await expect(radio(page, 'Ambos')).toBeChecked();
    await expect(page.getByText(AVISO_AUTO)).toBeVisible();
    await radio(page, 'Sittings').check();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('.toast')).toHaveText(LISTO);
    await expect(page.locator('h1')).toHaveText('Perfil');
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([
      { p_tipo: 'Niñera', p_zonas: ['Pocitos', 'Carrasco'], p_cuenta: CUENTAS_CARLA, p_foto_ruta: null },
    ]);
    await expect(filaPerfil(page, 'Servicios').locator('small')).toHaveText('Sittings');
    // Sin foto nueva, la propuesta de antes queda.
    expect(carla(e).foto_propuesta_ruta).toBe(`fotos/${ID.nCarla}/propuesta.jpg`);
    verificarLimpio(e);
  });

  test('Zonas: una escrita a mano en el panel (sin tildes ni mayúsculas) sale marcada; sacar Carrasco guarda solo Pocitos', async ({ page }) => {
    const e = await abrirEdicion(page, 'Zonas', { antes: e => { carla(e).zona = 'pocitos/CARRASCO'; } });
    await expect(page.locator('h1')).toHaveText('Zonas');
    expect(await page.locator('.perfil-zona').evaluateAll(cs => cs.map(c => [c.value, c.checked])))
      .toEqual([['Pocitos', true], ['Carrasco', true], ['Punta del Este', false]]);
    await zona(page, 'Carrasco').uncheck();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('h1')).toHaveText('Perfil');
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([{ p_tipo: 'Ambas', p_zonas: ['Pocitos'], p_cuenta: [], p_foto_ruta: null }]);
    await expect(filaPerfil(page, 'Zonas').locator('small')).toHaveText('Pocitos');
    verificarLimpio(e);
  });

  test('Zonas: sin ninguna marcada no guarda', async ({ page }) => {
    const e = await abrirEdicion(page, 'Zonas');
    await zona(page, 'Pocitos').uncheck();
    await zona(page, 'Carrasco').uncheck();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText(SIN_ZONA);
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([]);
    verificarLimpio(e);
  });

  test('una zona del panel que no es un grupo ("Centro viejo"): guardar Servicios manda solo los grupos y no falla', async ({ page }) => {
    const e = await abrirEdicion(page, 'Servicios', { antes: e => { carla(e).zona = 'Pocitos/Centro viejo/pocitos'; } });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('.toast')).toHaveText(LISTO);
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([{ p_tipo: 'Ambas', p_zonas: ['Pocitos'], p_cuenta: [], p_foto_ruta: null }]);
    verificarLimpio(e);
  });

  test('sin ninguna zona que sirva, Servicios avisa que elija una en Zonas y no llama a la base', async ({ page }) => {
    const e = await abrirEdicion(page, 'Servicios', { antes: e => { carla(e).zona = 'Centro viejo'; } });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText('Antes elige al menos una zona en Zonas.');
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([]);
    verificarLimpio(e);
  });

  test('zonasParaGuardarNinera: solo los grupos, con su nombre, sin repetir y en orden', async ({ page }) => {
    const e = await abrir(page, { ninera: ID.nCarla });
    await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
    const grupos = [{ nombre: 'Pocitos' }, { nombre: 'Carrasco' }, { nombre: 'Punta del Este' }];
    const casos = await page.evaluate(g => [
      zonasParaGuardarNinera('Carrasco/Pocitos', g),
      zonasParaGuardarNinera(' punta del este / POCITOS /pocitos', g),
      zonasParaGuardarNinera('Centro viejo', g),
      zonasParaGuardarNinera('', g),
      zonasParaGuardarNinera(null, g),
    ], grupos);
    expect(casos).toEqual([['Carrasco', 'Pocitos'], ['Punta del Este', 'Pocitos'], [], [], []]);
    verificarLimpio(e);
  });

  test('Cobro: una cuenta por renglón, sin blancos de más; manda servicios y zonas como estaban', async ({ page }) => {
    const e = await abrirEdicion(page, 'Cobro', { antes: conCuentas });
    await expect(page.locator('h1')).toHaveText('Cobro');
    await expect(page.locator('#perfil-cuenta')).toHaveValue(CUENTAS_CARLA.join('\n'));
    await page.fill('#perfil-cuenta', CUENTA_ESCRITA);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('h1')).toHaveText('Perfil');
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([{ p_tipo: 'Ambas', p_zonas: ['Pocitos', 'Carrasco'], p_cuenta: [CUENTA_ANA], p_foto_ruta: null }]);
    expect(carla(e).cuenta_bancaria).toEqual([CUENTA_ANA]);
    verificarLimpio(e);
  });

  test('Cobro: más de 10 cuentas lo dice; si la base falla, lo escrito queda para reintentar', async ({ page }) => {
    const e = await abrirEdicion(page, 'Cobro');
    const once = Array.from({ length: 11 }, (_, i) => `Banco Ficticio ${i + 1}`).join('\n');
    await page.fill('#perfil-cuenta', once);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText(DEMASIADAS_CUENTAS);
    e.fallar = p => (p.tabla === 'rpc/ninera_guardar_perfil' ? 'red' : undefined);
    await page.fill('#perfil-cuenta', CUENTA_ANA);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText(FALLA_GUARDAR);
    await expect(page.locator('h1')).toHaveText('Cobro');
    await expect(page.locator('#perfil-cuenta')).toHaveValue(CUENTA_ANA);
    e.fallar = null;
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('h1')).toHaveText('Perfil');
    expect(carla(e).cuenta_bancaria).toEqual([CUENTA_ANA]);
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('doble toque en Guardar: una sola llamada', async ({ page }) => {
    const e = await abrirEdicion(page, 'Cobro');
    e.demoraEscrituras = 400;
    await page.fill('#perfil-cuenta', CUENTA_ANA);
    await page.getByRole('button', { name: 'Guardar' }).dblclick();
    await expect(page.locator('h1')).toHaveText('Perfil');
    expect(rpcs(e, 'ninera_guardar_perfil')).toHaveLength(1);
    verificarLimpio(e);
  });

  test('Tu foto: la sube a su ruta y la manda como propuesta; sin elegir, lo pide; si falla la subida, lo dice', async ({ page }) => {
    const e = await abrir(page, { ninera: ID.nCarla });
    await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
    await page.locator('#barra-ninera [data-tab="perfil"]').click();
    await page.locator('.perfil-yo').click();
    await expect(page.locator('h1')).toHaveText('Tu foto');
    await expect(page.locator('#app')).toContainText('Foto enviada el 02/10, el equipo la va a revisar.');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText('Elige una foto.');
    await page.setInputFiles('#perfil-foto', await pngFicticio(page));
    await expect(page.locator('#perfil-foto-previa')).toBeVisible();
    e.fallar = p => (p.tabla.startsWith('/storage/v1/') ? 'red' : undefined);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#perfil-error')).toHaveText(FALLA_FOTO);
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([]);
    e.fallar = null;
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('h1')).toHaveText('Perfil');
    expect(subidas(e).map(s => s.tabla)).toEqual([`/storage/v1/object/ninieras-privado/fotos/${ID.nCarla}/propuesta.jpg`]);
    expect(rpcs(e, 'ninera_guardar_perfil')).toEqual([{ p_tipo: 'Ambas', p_zonas: ['Pocitos', 'Carrasco'], p_cuenta: [], p_foto_ruta: `fotos/${ID.nCarla}/propuesta.jpg` }]);
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('base sin la migración: el inicio de siempre, sin la pantalla de la primera vez', async ({ page }) => {
    const e = await abrir(page, { baseSinMigrar: true });
    await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
    expect(new URL(page.url()).hash).toBe('#inicio');
    await expect(page.locator('#barra-ninera [data-tab="perfil"]')).toBeVisible();
    await expect(page.locator('#app')).not.toContainText(TITULO_PRIMERA);
    verificarLimpio(e, { ignorar: RUIDO });
  });
});

test.describe('perfil: datos raros, celular y textos', () => {
  test('datos tramposos en la cuenta y en el nombre de una zona: se muestran como texto y se guardan tal cual', async ({ page }) => {
    const ZONA_RARA = `Zona "O'Hara" <b>`;
    const CUENTA_RARA = '</textarea><img src=x onerror="window.__xss=1">';
    const e = await abrir(page);
    e.db.zona_grupos.push({ id: '70000000-0000-4000-8000-000000000099', nombre: ZONA_RARA, zonas: [], orden: 4, fuera_de_montevideo: false, created_at: '2026-09-01T00:00:00Z' });
    e.db.ninieras.find(n => n.id === ID.nAna).cuenta_bancaria = [CUENTA_RARA];
    await page.reload();
    await expect(page.locator('h1')).toHaveText(TITULO_PRIMERA);
    await expect(page.locator('#perfil-cuenta')).toHaveValue(CUENTA_RARA);
    await expect(page.getByText(ZONA_RARA, { exact: true })).toBeVisible();
    await page.locator('.perfil-zona').last().check();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
    expect(rpcs(e, 'ninera_guardar_perfil')[0]).toMatchObject({ p_zonas: [ZONA_RARA], p_cuenta: [CUENTA_RARA] });
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    verificarLimpio(e);
  });

  test('a 390 px: sin scroll horizontal, casillas de 24 px y renglones para el dedo (captura)', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrir(page);
    await expect(page.locator('h1')).toHaveText(TITULO_PRIMERA);
    await radio(page, 'Ambos').check();
    await page.setInputFiles('#perfil-foto', await pngFicticio(page));
    await expect(page.locator('#perfil-foto-previa')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const tamanos = await page.locator('input[type=radio], input[type=checkbox]').evaluateAll(cs => cs.map(c => {
      const r = c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)];
    }));
    expect(tamanos).toHaveLength(6);
    for (const [w, h] of tamanos) { expect(w).toBeGreaterThanOrEqual(24); expect(h).toBeGreaterThanOrEqual(24); }
    const renglones = await page.locator('label.radio, label.chk').evaluateAll(ls => ls.map(l => l.getBoundingClientRect().height));
    for (const h of renglones) expect(h).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: testInfo.outputPath('ninera-perfil-390.png'), fullPage: true, animations: 'disabled' });
    await page.setViewportSize({ width: 1280, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
    await page.screenshot({ path: testInfo.outputPath('ninera-perfil-1280.png'), fullPage: true, animations: 'disabled' });
    verificarLimpio(e);
  });

  test('ni la primera vez, ni el inicio, ni el Perfil y sus pantallas muestran montos ni "pago" / "pagos"', async ({ page }) => {
    const e = await abrir(page);
    await expect(page.locator('h1')).toHaveText(TITULO_PRIMERA);
    const htmls = [await page.locator('#app').innerHTML()];
    await completarAna(page);
    await page.setInputFiles('#perfil-foto', await pngFicticio(page));
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#app')).toContainText('No tienes pedidos por ahora.');
    htmls.push(await page.locator('#app').innerHTML());
    await page.locator('#barra-ninera [data-tab="perfil"]').click();
    await expect(page.locator('h1')).toHaveText('Perfil');
    htmls.push(await page.locator('#app').innerHTML());
    await filaPerfil(page, 'Cobro').click();
    await expect(page.locator('#perfil-cuenta')).toBeVisible();
    htmls.push(await page.locator('#app').innerHTML());
    await page.getByRole('button', { name: 'Volver' }).click();
    await page.locator('.perfil-yo').click();
    await expect(page.locator('#app')).toContainText('Foto enviada el');
    htmls.push(await page.locator('#app').innerHTML());
    expect(htmls[0]).toContain('Datos bancarios para pagarte');
    expect(htmls[3]).toContain('Datos bancarios para pagarte');
    // Sin \b al final (27/10/2026): también agarra "pagos"; "pagarte" no tiene la "o".
    for (const h of htmls) {
      expect(h).not.toMatch(/\$\d/);
      expect(h).not.toMatch(/\bpago/i);
    }
    verificarLimpio(e);
  });
});
