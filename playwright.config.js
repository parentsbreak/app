// Configuración de las pruebas automáticas (Playwright).
// - Los tests nunca hablan con la base real: tests/support/app.js intercepta todo lo que va
//   a Supabase y responde con datos ficticios. Si algo se escapa sin mock, el test falla.
// - Zona horaria de Montevideo y locale es-UY, como en los teléfonos de Paulina y Delfina.
const { defineConfig, devices } = require('@playwright/test');

const PUERTO = Number(process.env.PUERTO_TESTS || 4173);

// Lo que corre también en el motor de Safari (27/12/2026): las apps de niñeras y de madres, que se usan
// desde el iPhone, y lo básico del panel. Va aparte de la suite completa, que sigue en Chromium.
const EN_SAFARI = /((?:ninera|familia)-[\w-]+|arranque|humo|login-alcanzable|modo-claro|red-cortada)\.spec\.js$/;

module.exports = defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    timezoneId: 'America/Montevideo',
    locale: 'es-UY',
    // sw.js no intercepta pedidos (no tiene listener de fetch), así que dejarlo registrar no
    // afecta las simulaciones. Hace falta: Notificaciones espera a navigator.serviceWorker.ready.
    serviceWorkers: 'allow',
    // Red cortada (27/12/2026): lo que no está simulado sale por un proxy que no existe, en cualquier pestaña.
    // page.route cubre solo la primera: los tests que abrían un ticket en otra llegaban a la base real.
    proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost' },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    actionTimeout: 10_000,
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    { name: 'iphone', testMatch: EN_SAFARI,
      // Con el service worker andando, en WebKit los pedidos no pasan por page.route y nada queda simulado.
      use: { ...devices['iPhone 13'], serviceWorkers: 'block' } },
  ],
  webServer: {
    command: 'node tests/support/servidor.js',
    url: `http://localhost:${PUERTO}/index.html`,
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
  },
});
