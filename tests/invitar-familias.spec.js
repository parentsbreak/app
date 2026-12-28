// La app en la ficha de la familia (28/12/2026): quién entra, el link y cortarle el acceso. Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, verificarLimpio } = require('./support/app');
const { ID } = require('./support/datos');

const RUIDO = { ignorar: [/Failed to load resource|\[Supabase\]/] };
const TOKEN = 'token-inventado-para-la-prueba';
const enDias = n => new Date(Date.parse('2026-10-04T15:00:00Z') + n * 864e5).toISOString();
const cuenta = (cambios = {}) => ({ id: 'c1', familia_id: ID.fUno, nombre: 'Lucía Prueba', celular: '59899000001', activa: true, user_id: null, app_activada_en: null, creada_en: enDias(-3), ...cambios });
const invitacion = (cambios = {}) => ({ id: 'i1', cuenta_id: 'c1', creada_en: enDias(-1), vence_en: enDias(6), usada_en: null, reemplazada_en: null, ...cambios });
const ficha = page => page.locator('#fam-app');
const boton = (page, name) => ficha(page).getByRole('button', { name, exact: true });
const adulto = page => page.locator('#adulto-overlay');
const confirmar = (page, name) => page.locator('.confirmoverlay').last().getByRole('button', { name, exact: true }).click();
const toast = page => page.locator('.toast').last();

async function abrir(page, cuentas = [], opciones = {}) {
  const { invitaciones = [], push = [], abierta = true, ...resto } = opciones;
  const e = await abrirApp(page, { ...resto, datos: { familia_mensajes: [], pedidos_familia: [], familia_cuentas: cuentas, familia_invitaciones: invitaciones, push_subscriptions: push } });
  if (abierta) await page.evaluate(() => { APP_FAMILIAS_ABIERTA = true; });
  await irAModulo(page, 'familias');
  await page.evaluate(id => abrirFichaCuandoCargue('familia', id), ID.fUno);
  await expect(page.locator('#editmodal h2').first()).toBeVisible();
  return e;
}

test('suma a la madre con el celular de la ficha y le arma el link', async ({ page }) => {
  const e = await abrir(page);
  await expect(ficha(page)).toContainText('Todavía no entra nadie');
  await boton(page, '+ Sumar a alguien').click();
  await expect(page.locator('#adulto-celular')).toHaveValue('099000001');
  await adulto(page).getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('#adulto-warn')).toContainText('Poné el nombre');
  await page.locator('#adulto-nombre').fill('  Lucía   Prueba ');
  await page.locator('#adulto-celular').fill('2400 1234');
  await adulto(page).getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('#adulto-warn')).toContainText('Poné un celular uruguayo');
  await page.locator('#adulto-celular').fill('+598 98 000 111');
  await page.evaluate(() => { const b = [...document.querySelectorAll('#adulto-overlay button')].pop(); b.click(); b.click(); });
  await expect(adulto(page)).toHaveCount(0);
  const altas = e.escrituras.filter(w => w.tabla === 'familia_cuentas');
  expect(altas.map(w => w.cuerpo)).toEqual([{ familia_id: ID.fUno, nombre: 'Lucía Prueba', celular: '59898000111' }]);
  // La base pone 'activa' por defecto.
  e.db.familia_cuentas[0].activa = true;
  await page.evaluate(id => pintarAppFamilia(id), ID.fUno);
  await expect(ficha(page)).toContainText('Lucía Prueba, 098000111');
  await expect(ficha(page)).toContainText('Sin invitar');

  e.rpc.crear_invitacion_familia = (cuerpo, db) => {
    db.familia_invitaciones.push(invitacion({ cuenta_id: cuerpo.p_cuenta_id }));
    return [{ token: TOKEN, vence_en: enDias(7), es_reset: false }];
  };
  await boton(page, 'Invitar a la app').click();
  const modal = page.locator('#invitar-overlay');
  const link = await page.evaluate(t => `${new URL('familia/', location.href).href}?i=${t}`, TOKEN);
  expect(link).toMatch(/\/familia\/\?i=/);
  await expect(modal.locator('#invitar-mensaje')).toContainText(`¡Hola Lucía! Ahora también podés pedir niñera`);
  await expect(modal.locator('#invitar-mensaje')).toContainText(link);
  await expect(modal.getByRole('link', { name: 'Abrir WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/59898000111\?text=/);
  await expect(ficha(page)).toContainText('Link creado el');
  verificarLimpio(e);
});

test('un link vigente pregunta antes de crear otro; uno vencido no', async ({ page }) => {
  const e = await abrir(page, [cuenta(), cuenta({ id: 'c2', nombre: 'Martín', celular: '59899000002' })], {
    // La primera es la vieja: vale la última, no el orden en que llegan.
    invitaciones: [invitacion({ id: 'i0', creada_en: enDias(-9), vence_en: enDias(-2), reemplazada_en: enDias(-1) }), invitacion(), invitacion({ id: 'i2', cuenta_id: 'c2', vence_en: enDias(-1), creada_en: enDias(-8) })] });
  e.rpc.crear_invitacion_familia = () => [{ token: TOKEN, vence_en: enDias(7), es_reset: false }];
  await expect(ficha(page)).toContainText('Link vencido el');
  await boton(page, 'Mandar otro link').click();
  await confirmar(page, 'Cancelar');
  expect(e.escrituras.filter(w => w.tabla.startsWith('rpc/crear_inv'))).toHaveLength(0);
  await boton(page, 'Invitar a la app').click();
  await expect(page.locator('#invitar-mensaje')).toContainText('¡Hola Martín!');
  verificarLimpio(e);
});

test('con cuenta: dice si le llegan avisos y el link es para la contraseña', async ({ page }) => {
  const e = await abrir(page, [cuenta({ user_id: 'u1', app_activada_en: enDias(-2) })], { push: [{ id: 'p1', user_id: 'u1' }] });
  await expect(ficha(page)).toContainText('con avisos');
  await expect(boton(page, 'Quitar')).toHaveCount(0);
  e.rpc.crear_invitacion_familia = () => [{ token: TOKEN, vence_en: enDias(7), es_reset: true }];
  await boton(page, 'Link para cambiar la contraseña').click();
  await expect(page.locator('#invitar-mensaje')).toContainText('crear una contraseña nueva');
  verificarLimpio(e);
});

test('corregir el celular de quien ya entra avisa que pierde la cuenta', async ({ page }) => {
  const e = await abrir(page, [cuenta({ user_id: 'u1' })]);
  await boton(page, 'Corregir').click();
  await page.locator('#adulto-celular').fill('098 000 111');
  await adulto(page).getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.confirmoverlay').last()).toContainText('su cuenta se borra');
  await confirmar(page, 'Cancelar');
  expect(e.db.familia_cuentas[0].celular).toBe('59899000001');
  await adulto(page).getByRole('button', { name: 'Guardar' }).click();
  await confirmar(page, 'Cambiar el celular');
  await expect(ficha(page)).toContainText('098000111');
  verificarLimpio(e);
});

test('si otra admin lo cambió no se pisa', async ({ page }) => {
  const e = await abrir(page, [cuenta()]);
  await boton(page, 'Corregir').click();
  e.db.familia_cuentas[0].nombre = 'Lucía Otra';
  await page.locator('#adulto-nombre').fill('Lucía Mía');
  await adulto(page).getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('#adulto-warn')).toContainText('Alguien más lo cambió');
  expect(e.db.familia_cuentas[0].nombre).toBe('Lucía Otra');
  verificarLimpio(e);
});

test('un celular de otra familia dice de quién es', async ({ page }) => {
  const e = await abrir(page, [cuenta({ familia_id: ID.fDos, nombre: 'Carla' })]);
  e.fallar = ({ tabla, metodo }) => tabla === 'familia_cuentas' && metodo === 'POST' && { status: 409, code: '23505', message: 'duplicate key' };
  await boton(page, '+ Sumar a alguien').click();
  await page.locator('#adulto-nombre').fill('Lucía');
  await adulto(page).getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('#adulto-warn')).toContainText('es el de Carla, en Familia Prueba Dos');
  await expect(page.locator('#adulto-nombre')).toHaveValue('Lucía');
  verificarLimpio(e, RUIDO);
});

test('cortar el acceso, devolverlo y quitar', async ({ page }) => {
  const e = await abrir(page, [cuenta({ user_id: 'u1' })]);
  await boton(page, 'Cortar el acceso').click();
  await confirmar(page, 'Cortar el acceso');
  await expect(ficha(page)).toContainText('No puede entrar');
  await expect(boton(page, 'Link para cambiar la contraseña')).toHaveCount(0);
  await boton(page, 'Volver a darle acceso').click();
  await expect(ficha(page)).toContainText('Creó su cuenta');
  await boton(page, 'Cortar el acceso').click();
  await confirmar(page, 'Cortar el acceso');
  await boton(page, 'Quitar').click();
  await expect(page.locator('.confirmoverlay').last()).toContainText('Su cuenta se borra para siempre');
  await confirmar(page, 'Quitar');
  await expect(ficha(page)).toContainText('Todavía no entra nadie');
  expect(e.db.familia_cuentas).toHaveLength(0);
  verificarLimpio(e);
});

test('no quita a quien justo creó su cuenta', async ({ page }) => {
  const e = await abrir(page, [cuenta()], { invitaciones: [invitacion()] });
  await boton(page, 'Quitar').click();
  await expect(page.locator('.confirmoverlay').last()).toContainText('deja de servir');
  e.db.familia_cuentas[0].user_id = 'u1';
  await confirmar(page, 'Quitar');
  await expect(toast(page)).toContainText('cambió recién');
  expect(e.db.familia_cuentas).toHaveLength(1);
  verificarLimpio(e);
});

test('cada falla se dice en palabras simples y no da por hecho nada', async ({ page }) => {
  const e = await abrir(page, [cuenta({ user_id: 'u1' })]);
  e.fallar = ({ tabla }) => (tabla === 'familia_cuentas' || tabla.includes('crear_invitacion')) && 'red';
  await boton(page, 'Link para cambiar la contraseña').click();
  await expect(toast(page)).toContainText('revisá la conexión');
  await boton(page, 'Cortar el acceso').click();
  await confirmar(page, 'Cortar el acceso');
  await expect(toast(page)).toContainText('No se pudo guardar');
  await expect(toast(page)).not.toContainText('fetch');
  expect(e.db.familia_cuentas[0].activa).toBe(true);
  verificarLimpio(e, RUIDO);
});

test('si no se pudo leer, Reintentar', async ({ page }) => {
  const ruta = '**/rest/v1/familia_cuentas*';
  const e = await abrir(page, [cuenta()]);
  await expect(ficha(page)).toContainText('Lucía Prueba');
  await page.route(ruta, r => r.fulfill({ status: 400, json: { code: 'XX000', message: 'boom' } }));
  await page.evaluate(id => pintarAppFamilia(id), ID.fUno);
  await expect(ficha(page)).toContainText('No se pudo leer quién entra');
  await page.unroute(ruta);
  await boton(page, 'Reintentar').click();
  await expect(ficha(page)).toContainText('Lucía Prueba');
  verificarLimpio(e, RUIDO);
});

test('base sin migrar: la ficha anda y no ofrece la app', async ({ page }) => {
  const e = await abrir(page, [], { tablasSinMigrar: ['familia_cuentas'] });
  await page.evaluate(id => pintarAppFamilia(id), ID.fUno);
  await expect(ficha(page)).toBeEmpty();
  verificarLimpio(e, RUIDO);
});

test('hasta que salga la app no se ofrece invitar, salvo a quien ya está sumado', async ({ page }) => {
  const ruta = '**/rest/v1/familia_cuentas*';
  const e = await abrir(page, [], { abierta: false });
  const pintar = () => page.evaluate(id => pintarAppFamilia(id), ID.fUno);
  await pintar();
  await expect(ficha(page)).toBeEmpty();
  await page.route(ruta, r => r.fulfill({ status: 400, json: { code: 'XX000', message: 'boom' } }));
  await pintar();
  // Sin poder leer no se sabe si hay alguien sumado: se dice.
  await expect(boton(page, 'Reintentar')).toBeVisible();
  await page.unroute(ruta);
  e.db.familia_cuentas.push(cuenta({ user_id: 'u1' }));
  await pintar();
  await expect(boton(page, 'Cortar el acceso')).toBeVisible();
  verificarLimpio(e, RUIDO);
});

test('eliminar una familia con la app dice que también se borra su acceso', async ({ page }) => {
  const e = await abrir(page, [cuenta({ user_id: 'u1' })]);
  await page.evaluate(id => { eliminarFamilia(id); }, ID.fUno);
  await expect(page.locator('.confirmoverlay').last()).toContainText('Lo que ya está en la Agenda queda');
  await confirmar(page, 'Cancelar');
  verificarLimpio(e);
});

test('un nombre con código se ve como texto, y a 390 no se sale de la pantalla', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const e = await abrir(page, [cuenta({ nombre: `<img src=x onerror="window.__x=1">'${'L'.repeat(40)}`, user_id: 'u1' })]);
  await expect(ficha(page)).toContainText('<img src=x');
  expect(await page.evaluate(() => window.__x)).toBeUndefined();
  expect(await ficha(page).evaluate(c => c.scrollWidth <= c.clientWidth)).toBe(true);
  await boton(page, 'Corregir').click();
  await expect(page.locator('#adulto-nombre')).toHaveValue(/<img src=x/);
  verificarLimpio(e);
});

test('sin adultos pero con mensajes, o si no se pudo leer, eliminar la familia avisa igual', async ({ page }) => {
  const e = await abrir(page);
  const aviso = page.locator('.confirmoverlay').last();
  await page.evaluate(id => { eliminarFamilia(id); }, ID.fUno);
  await expect(aviso).toContainText('¿Eliminar esta familia?');
  await expect(aviso).not.toContainText('la app');
  await confirmar(page, 'Cancelar');
  await page.route('**/rest/v1/pedidos_familia*', r => r.fulfill({ status: 400, body: '' }));
  await page.evaluate(id => { eliminarFamilia(id); }, ID.fUno);
  await expect(aviso).toContainText('También se borra lo que tenga en la app');
  await confirmar(page, 'Cancelar');
  await page.unroute('**/rest/v1/pedidos_familia*');
  e.db.familia_mensajes.push({ id: 'm1', familia_id: ID.fUno });
  await page.evaluate(id => { eliminarFamilia(id); }, ID.fUno);
  await expect(aviso).toContainText('También se borra lo que tenga en la app');
  verificarLimpio(e, RUIDO);
});

test('si creó su cuenta mientras se corregía el celular, no se la borra', async ({ page }) => {
  const e = await abrir(page, [cuenta()]);
  await boton(page, 'Corregir').click();
  e.db.familia_cuentas[0].user_id = 'u1';
  await page.locator('#adulto-celular').fill('098 000 111');
  await adulto(page).getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('#adulto-warn')).toContainText('Alguien más lo cambió');
  expect(e.db.familia_cuentas[0].celular).toBe('59899000001');
  verificarLimpio(e);
});
