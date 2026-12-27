// Pruebas contra la beta (Supabase de verdad en Docker, ver levantar.mjs). Van aparte de la suite de siempre.
const { defineConfig, devices } = require('@playwright/test');

const PUERTO = Number(process.env.PUERTO_BETA || 4180);
module.exports = defineConfig({
  testDir: '.',
  outputDir: '../test-results/beta',
  // Todas usan la misma base: de a una y en orden.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]] : [['list']],
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PUERTO}`,
    timezoneId: 'America/Montevideo',
    locale: 'es-UY',
    // Nada sale a internet: lo que no es de esta compu va a un proxy que no existe.
    proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    actionTimeout: 10_000,
  },
  webServer: { command: 'node beta/servidor.js', cwd: '..', url: `http://localhost:${PUERTO}/index.html`, reuseExistingServer: false },
});
