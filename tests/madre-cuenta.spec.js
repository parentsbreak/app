// App de madres (familia/, 27/12/2026): el link del equipo, entrar con el celular, la cuenta dada de baja y cerrar sesión.
const { test, expect } = require('@playwright/test');
const { abrirAppFamilia, verificarLimpio } = require('./support/app');

const TOKEN = 'a'.repeat(64);
const LINK = { consulta: `?i=${TOKEN}` };
const FUNCION = '/functions/v1/familia-cuenta';
const LOGIN = '/auth/v1/token';
const cuentaDe = (alGuardar, bienvenida = { nombre: 'Lucía', celular_mascarado: '••• 011', es_reset: false }) =>
  ({ 'familia-cuenta': c => c.password === undefined ? { json: bienvenida } : alGuardar(c) });
const creada = () => ({ json: { celular: '59899100011' } });
const de = (e, tabla) => e.escrituras.filter(w => w.tabla === tabla);
const error = page => page.locator('#cuenta-error');
const HTTP = { ignorar: [/Failed to load resource/] }; // el navegador anota en consola toda respuesta 4xx o 5xx
const guardar = page => page.locator('#link-btn').click();

test.describe('app de madres: el link', () => {
  test('crea la contraseña, entra sola y el link sale de la dirección', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false, ...LINK, funciones: cuentaDe(creada) });
    await expect(page.getByRole('heading', { name: 'Hola, Lucía' })).toBeFocused();
    await expect(page.locator('main')).toContainText('terminado en 011');
    await page.getByLabel('Tu contraseña').fill('contraseña inventada');
    await guardar(page);
    await expect(page.getByRole('button', { name: 'Pedir una niñera' })).toBeVisible();
    expect(new URL(page.url()).search).toBe('');
    expect(de(e, FUNCION).map(w => JSON.parse(w.cuerpo))).toEqual([{ token: TOKEN }, { token: TOKEN, password: 'contraseña inventada' }]);
    expect(de(e, LOGIN)[0].cuerpo).toMatchObject({ email: '59899100011@familias.parentsbreak.invalid', password: 'contraseña inventada' });
    // Su sesión va aparte: ni la del panel ni la de la app de niñeras.
    expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('sb-')))).toEqual(['sb-familia-auth']);
    verificarLimpio(e);
  });

  test('un link para cambiar la contraseña lo dice', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false, ...LINK, funciones: cuentaDe(creada, { nombre: 'Lucía', celular_mascarado: '••• 011', es_reset: true }) });
    await expect(page.locator('main')).toContainText('Elegí una contraseña nueva.');
    await expect(page.locator('#link-btn')).toHaveText('Guardar y entrar');
    verificarLimpio(e);
  });

  test('corta, solo espacios o larguísima: avisa sin llamar a la función', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false, ...LINK, funciones: cuentaDe(creada) });
    for (const [clave, aviso] of [['1234567', 'muy corta'], [' '.repeat(12), 'muy corta'], ['ñ'.repeat(37), 'demasiado larga']]) {
      await page.getByLabel('Tu contraseña').fill(clave);
      await guardar(page);
      await expect(error(page)).toContainText(aviso);
    }
    expect(de(e, FUNCION)).toHaveLength(1);
    verificarLimpio(e);
  });

  test('"Ver" muestra la contraseña y la vuelve a tapar', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false, ...LINK, funciones: cuentaDe(creada) });
    await page.getByRole('button', { name: 'Ver la contraseña' }).click();
    await expect(page.locator('#link-pass')).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Ocultar la contraseña' }).click();
    await expect(page.locator('#link-pass')).toHaveAttribute('type', 'password');
    verificarLimpio(e);
  });

  test('doble toque: guarda una sola vez', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false, ...LINK, funciones: cuentaDe(async () => { await new Promise(r => setTimeout(r, 300)); return creada(); }) });
    await page.getByLabel('Tu contraseña').fill('inventada1');
    await page.evaluate(() => { const b = document.getElementById('link-btn'); b.click(); b.click(); });
    await expect(page.getByRole('button', { name: 'Pedir una niñera' })).toBeVisible();
    expect(de(e, FUNCION)).toHaveLength(2);
    verificarLimpio(e);
  });

  for (const [codigo, status, texto, entra] of [['vencido', 410, 'Este link ya no sirve', true], ['no_existe', 404, 'Este link no es válido', true],
    ['token', 400, 'Fijate que esté completo', true], ['inactiva', 403, 'Tu cuenta no está activa', false]]) {
    test(`link ${codigo}: lo explica ${entra ? 'y deja entrar con el celular' : 'sin ofrecer entrar'}`, async ({ page }) => {
      const e = await abrirAppFamilia(page, { sesion: false, ...LINK, funciones: { 'familia-cuenta': () => ({ status, json: { error: codigo } }) } });
      await expect(page.locator('main')).toContainText(texto);
      await expect(page.locator('main')).not.toContainText(codigo);
      const boton = page.getByRole('button', { name: 'Entrar con mi celular' });
      await expect(boton).toHaveCount(entra ? 1 : 0);
      if (entra) {
        await boton.click();
        await expect(page.getByLabel('Tu celular')).toBeVisible();
        expect(new URL(page.url()).search).toBe('');
      }
      verificarLimpio(e, HTTP);
    });
  }

  test('el celular ya está en otra cuenta: lo dice al guardar', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false, ...LINK, funciones: cuentaDe(() => ({ status: 409, json: { error: 'celular_en_uso' } })) });
    await page.getByLabel('Tu contraseña').fill('inventada1');
    await guardar(page);
    await expect(page.locator('main')).toContainText('Tu celular ya figura en otra cuenta');
    expect(de(e, LOGIN)).toEqual([]);
    verificarLimpio(e, HTTP);
  });

  test('una falla al guardar deja lo escrito y se puede reintentar', async ({ page }) => {
    let veces = 0;
    const e = await abrirAppFamilia(page, { sesion: false, ...LINK, funciones: cuentaDe(() => ++veces === 1 ? { status: 500, json: { error: 'interno' } } : creada()) });
    await page.getByLabel('Tu contraseña').fill('inventada1');
    await guardar(page);
    await expect(error(page)).toContainText('No pudimos terminar');
    await expect(error(page)).not.toContainText('interno');
    await expect(page.locator('#link-pass')).toHaveValue('inventada1');
    await guardar(page);
    await expect(page.getByRole('button', { name: 'Pedir una niñera' })).toBeVisible();
    verificarLimpio(e, HTTP);
  });

  test('sin conexión al abrir el link: habla de la conexión y deja reintentar', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false });
    await page.route(`**${FUNCION}`, r => r.abort('failed'));
    await page.goto(`/familia/${LINK.consulta}`);
    await expect(page.locator('main')).toContainText('Revisá tu conexión');
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    verificarLimpio(e, HTTP);
  });

  test('la contraseña se guardó pero no pudo entrar: lo aclara en el ingreso', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false, ...LINK, funciones: cuentaDe(creada), fallar: p => p.tabla === LOGIN ? 'red' : undefined });
    await page.getByLabel('Tu contraseña').fill('inventada1');
    await guardar(page);
    await expect(error(page)).toContainText('Tu contraseña quedó guardada.');
    await expect(page.getByLabel('Tu celular')).toBeVisible();
    verificarLimpio(e, HTTP);
  });

  test('un nombre con código no se ejecuta', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false, ...LINK, funciones: cuentaDe(creada, { nombre: '<img src=x onerror="window.mal=1">', celular_mascarado: '<b>', es_reset: false }) });
    await expect(page.locator('h1')).toContainText('<img');
    expect(await page.evaluate(() => window.mal)).toBeUndefined();
    verificarLimpio(e);
  });
});

test.describe('app de madres: entrar', () => {
  const completar = async (page, celular = '099 100 011', clave = 'inventada1') => {
    await page.getByLabel('Tu celular').fill(celular);
    await page.locator('#entrar-pass').fill(clave);
    await page.locator('#entrar-pass').press('Enter');
  };

  test('entra con el celular escrito como quiera', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false });
    await completar(page, '+598 099 100 011');
    await expect(page.getByRole('heading', { name: 'Hola, Lucía' })).toBeVisible();
    expect(de(e, LOGIN)[0].cuerpo.email).toBe('59899100011@familias.parentsbreak.invalid');
    verificarLimpio(e);
  });

  test('cada error dice qué pasó, y se puede volver a probar', async ({ page }) => {
    let falla;
    const e = await abrirAppFamilia(page, { sesion: false, fallar: p => p.tabla === LOGIN ? falla : undefined });
    await completar(page, '123');
    await expect(error(page)).toHaveText('Revisá el número de celular.');
    await expect(page.getByLabel('Tu celular')).toBeFocused();
    await completar(page, '099100011', '');
    await expect(error(page)).toHaveText('Escribí tu contraseña.');
    for (const [f, texto] of [[{ status: 400, message: 'Invalid login credentials' }, 'no coinciden'], [{ status: 429 }, 'Esperá un minuto'], ['red', 'Revisá tu conexión']]) {
      falla = f;
      await completar(page);
      await expect(error(page)).toContainText(texto);
      await expect(page.locator('#entrar-btn')).toBeEnabled();
      await expect(page.locator('#entrar-pass')).toBeFocused();
    }
    verificarLimpio(e, { ignorar: [/Failed to load resource/, /Failed to fetch/] });
  });

  test('olvidó la contraseña: pide un link por WhatsApp', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false });
    await page.getByRole('button', { name: 'Olvidé mi contraseña' }).click();
    await expect(page.locator('#entrar-olvide')).toContainText('Pedinos un link nuevo por WhatsApp');
    verificarLimpio(e);
  });

  test('con la sesión guardada va directo al inicio, y cerrar sesión cierra solo este celular', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await expect(page.getByRole('heading', { name: 'Hola, Lucía' })).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByLabel('Tu celular')).toBeVisible();
    expect(de(e, '/auth/v1/logout')[0].params).toBe('?scope=local');
    expect(await page.evaluate(() => localStorage.getItem('sb-familia-auth'))).toBeNull();
    verificarLimpio(e);
  });

  test('sin conexión también cierra la sesión de este celular, sin un aviso falso', async ({ page }) => {
    const e = await abrirAppFamilia(page, { fallar: p => p.tabla === '/auth/v1/logout' ? 'red' : undefined });
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByLabel('Tu celular')).toBeVisible();
    await expect(page.locator('.toast')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('sb-familia-auth'))).toBeNull();
    verificarLimpio(e, { ignorar: [/Failed to load resource/, /Failed to fetch/] });
  });

  test('si la sesión quedó guardada, avisa y sigue adentro', async ({ page }) => {
    // Vencida y sin conexión: supabase-js reintenta 30 segundos y devuelve el error sin sacarla. Acá, solo ese resultado.
    const e = await abrirAppFamilia(page);
    await page.evaluate(() => { sbf.auth.signOut = async () => ({ error: new Error('sin conexión') }); });
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.locator('.toast.bad')).toContainText('No pudimos cerrar la sesión');
    await expect(page.getByRole('heading', { name: 'Hola, Lucía' })).toBeVisible();
    verificarLimpio(e);
  });

  test('si la sesión se cierra en otra pestaña, vuelve al ingreso', async ({ page }) => {
    const e = await abrirAppFamilia(page);
    await page.evaluate(() => { sbf.auth.signOut({ scope: 'local' }); });
    await expect(page.getByLabel('Tu celular')).toBeVisible();
    verificarLimpio(e);
  });

  test('una sesión metida en la dirección no entra', async ({ page }) => {
    const e = await abrirAppFamilia(page, { sesion: false });
    await page.goto('/familia/#access_token=a.b.c&refresh_token=x&expires_in=3600&token_type=bearer');
    await page.reload();
    await expect(page.getByLabel('Tu celular')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('sb-familia-auth'))).toBeNull();
    verificarLimpio(e);
  });

  test('una cuenta dada de baja no entra', async ({ page }) => {
    const e = await abrirAppFamilia(page, { activa: false });
    await expect(page.getByRole('heading', { name: 'Tu cuenta no está activa' })).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByLabel('Tu celular')).toBeVisible();
    verificarLimpio(e);
  });

  test('si la base falla al entrar, no dice que la cuenta esté de baja', async ({ page }) => {
    const e = await abrirAppFamilia(page, { fallar: p => p.tabla === 'rpc/familia_activar_app' ? { status: 500, message: 'detalle técnico' } : undefined });
    await expect(page.getByRole('heading', { name: 'No pudimos abrir la app' })).toBeVisible();
    await expect(page.locator('main')).not.toContainText('detalle técnico');
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    verificarLimpio(e, { ignorar: [/Failed to load resource/, /familia_activar_app/] });
  });
});

test('app de madres: en cada medida nada se sale de costado y todo se toca con el dedo', async ({ browser }) => {
  const pantallas = [['Entrá a tu cuenta', { sesion: false }], ['Hola, Lucía', { sesion: false, ...LINK, funciones: cuentaDe(creada) }],
    ['Hola, Lucía', {}], ['Tu cuenta no está activa', { activa: false }]];
  for (const [titulo, opciones] of pantallas) {
    // Una página nueva por pantalla: si no, la sesión de la anterior quedaba guardada y se medía otra.
    const page = await browser.newPage();
    await abrirAppFamilia(page, opciones);
    await expect(page.locator('h1')).toHaveText(titulo);
    for (const [ancho, alto] of [[320, 568], [390, 844], [768, 1024], [1280, 800]]) {
      await page.setViewportSize({ width: ancho, height: alto });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${titulo}, ${ancho}px`).toBeLessThanOrEqual(0);
      const chicos = await page.locator('button:visible, input:visible').evaluateAll(els => els.filter(b => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map(b => b.textContent || b.id));
      expect(chicos, `${titulo}, ${ancho}px`).toEqual([]);
    }
    await page.close();
  }
});
