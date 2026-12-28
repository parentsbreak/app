// App de madres: los avisos al celular (28/12/2026). El permiso y la suscripción son de mentira. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirAppFamilia, verificarLimpio, USUARIO_FAMILIA } = require('./support/app');

const RUIDO = { ignorar: [/Failed to load resource|ERR_FAILED|Failed to fetch|\[avisos\]/] };
const fila = page => page.getByRole('button', { name: /Recibir avisos en el celular/ });
const activar = page => page.getByRole('button', { name: 'Activar avisos' });
const ENDPOINT = 'https://push.ejemplo.test/uno';

// instalada: abierta desde la pantalla de inicio (en el iPhone, sin eso no hay avisos). permiso: el que hay al abrir; responde: lo que contesta al pedirlo; suscripta: este celular ya tenía una.
async function fingir(page, { permiso = 'default', responde = 'granted', suscripta = false, instalada = true } = {}) {
  await page.addInitScript(({ permiso, responde, suscripta, instalada, ENDPOINT }) => {
    const sub = { endpoint: ENDPOINT, toJSON: () => ({ endpoint: ENDPOINT, keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: async () => { actual = null; window.__bajas = (window.__bajas || 0) + 1; return true; } };
    let actual = suscripta ? sub : null;
    const reg = { scope: new URL('/familia/', location.href).href, active: { state: 'activated' }, pushManager: { getSubscription: async () => actual, subscribe: async () => (actual = sub) } };
    navigator.serviceWorker.register = async () => reg;
    navigator.serviceWorker.getRegistration = async () => reg;
    if (!window.PushManager) window.PushManager = {};
    if (!window.Notification) window.Notification = {};
    window.__permiso = permiso;
    Object.defineProperty(Notification, 'permission', { get: () => window.__permiso, configurable: true });
    Notification.requestPermission = async () => (window.__permiso = responde);
    if (instalada) Object.defineProperty(navigator, 'standalone', { get: () => true });
  }, { permiso, responde, suscripta, instalada, ENDPOINT });
}
const guardadas = e => e.db.push_subscriptions || [];

test('los activa desde el inicio: queda guardado a su nombre y la fila se va', async ({ page }) => {
  await fingir(page);
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  await activar(page).click();
  await expect(page.getByRole('button', { name: 'Pedir una niñera' })).toBeVisible();
  await expect(fila(page)).toHaveCount(0);
  await expect(page.locator('.toaststack')).toContainText('Avisos activados.');
  expect(e.escrituras.filter(w => w.tabla === 'push_subscriptions').map(w => w.cuerpo)).toEqual([expect.objectContaining({ endpoint: ENDPOINT, user_id: USUARIO_FAMILIA.id })]);
  verificarLimpio(e);
});

test('si la base no lo guarda, lo dice y se puede reintentar', async ({ page }) => {
  await fingir(page);
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  e.fallar = ({ tabla }) => tabla === 'push_subscriptions' ? { status: 500, message: 'boom' } : undefined;
  await activar(page).click();
  await expect(page.locator('#avisos-error')).toContainText('No pudimos activarlos. Revisá tu conexión');
  expect(await page.evaluate(() => window.__bajas)).toBe(1);
  e.fallar = null;
  await activar(page).click();
  await expect(fila(page)).toHaveCount(0);
  verificarLimpio(e, RUIDO);
});

test('si dice que no, muestra cómo activarlos desde los ajustes', async ({ page }) => {
  await fingir(page, { responde: 'denied' });
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  await activar(page).click();
  await expect(page.locator('main')).toContainText('Están bloqueados en este celular');
  await page.getByRole('button', { name: 'Ya los activé' }).click();
  await expect(page.locator('#avisos-error')).toHaveText('Los avisos siguen apagados.');
  expect(guardadas(e)).toHaveLength(0);
  verificarLimpio(e);
});

test('suscripto pero sin guardar en la base (cambió la contraseña, o era de otra cuenta): se le ofrece de nuevo', async ({ page }) => {
  await fingir(page, { permiso: 'granted', suscripta: true });
  const e = await abrirAppFamilia(page);
  await fila(page).click();
  await activar(page).click();
  await expect(fila(page)).toHaveCount(0);
  expect(guardadas(e)).toHaveLength(1);
  // Al cerrar sesión, este celular deja de recibirlos.
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.locator('#entrar-celular')).toBeVisible();
  expect(guardadas(e)).toHaveLength(0);
  expect(await page.evaluate(() => window.__bajas)).toBe(1);
  verificarLimpio(e);
});

test('ya activados: la fila no aparece, y tampoco si la base no contesta', async ({ page }) => {
  await fingir(page, { permiso: 'granted', suscripta: true });
  const e = await abrirAppFamilia(page);
  await expect(fila(page)).toBeVisible();
  for (const respuesta of [{ json: [{ id: 's1' }] }, { status: 500, json: { message: 'x' } }]) {
    await page.route(/push_subscriptions/, r => r.fulfill(respuesta));
    await page.reload();
    await expect(page.getByRole('button', { name: /Mensajes con el equipo/ })).toBeVisible();
    await expect(fila(page)).toHaveCount(0);
  }
  verificarLimpio(e, RUIDO);
});

test('tocar el aviso de un mensaje abre la conversación, y volver lleva al inicio', async ({ page }) => {
  const e = await abrirAppFamilia(page, { consulta: '?ir=mensajes', mensajes: [{ id: 'e1', de: 'admin', mio: false, autor: 'Admin Inventada', texto: 'Hola', creado_en: '2026-10-04T14:00:00Z', leido: false }] });
  await expect(page.locator('#msjs')).toContainText('Hola');
  expect(new URL(page.url()).search).toBe('');
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(page.getByRole('button', { name: 'Pedir una niñera' })).toBeVisible();
  verificarLimpio(e);
});

test.describe('en el iPhone', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', viewport: { width: 390, height: 844 } });
  test('en Safari explica cómo ponerla en la pantalla de inicio', async ({ page }) => {
    await fingir(page, { instalada: false });
    const e = await abrirAppFamilia(page);
    await fila(page).click();
    await expect(page.locator('main li')).toHaveCount(5);
    await expect(activar(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    verificarLimpio(e);
  });
  test('desde el ícono se activan', async ({ page }) => {
    await fingir(page);
    const e = await abrirAppFamilia(page);
    await fila(page).click();
    await activar(page).click();
    await expect(fila(page)).toHaveCount(0);
    verificarLimpio(e);
  });
});
