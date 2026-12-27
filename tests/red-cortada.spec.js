// Ningún test llega a internet (27/12/2026). El simulador responde en la pestaña del test; una pestaña nueva
// (un ticket, una firma) no pasa por ahí y hasta esta fecha llegaba a la base real. Ahora la frena el proxy
// de playwright.config.js. Las direcciones de acá son inventadas.
const { test, expect } = require('@playwright/test');

for (const url of ['https://proyecto-inventado.supabase.co/rest/v1/', 'https://example.com/', 'http://example.com/']) {
  test(`una pestaña nueva no llega a ${url}`, async ({ page, context }) => {
    await page.goto('/tests/support/vacia.html');
    const fallo = context.waitForEvent('requestfailed', r => r.url() === url);
    await page.evaluate(u => { window.open(u); }, url);
    expect((await fallo).failure().errorText).toBeTruthy();
  });
}
