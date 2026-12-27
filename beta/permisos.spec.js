// Quién ve y toca qué, preguntándole a la base de verdad con cada cuenta (sin pantalla). Es lo que separa a una niñera
// de la plata, de las familias y de las otras niñeras. Una tabla sin filas no prueba nada: que ninguna política quede
// abierta de más lo controla supabase/pruebas/catalogo_seguridad.sql, tabla por tabla.
const { test, expect } = require('@playwright/test');
const { pedir, entrar, exigir, CUENTAS } = require('./datos');
const { ID } = require('../tests/support/datos');
const beta = require('../.beta/beta.json');

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
// Las que una niñera lee directo, y solo lo suyo (RLS por ninera_actual).
const PROPIAS = { avisos: 'para_ninera_id', chat_mensajes: 'ninera_id', guia_firmas: 'ninera_id', push_subscriptions: 'user_id' };
// Lo más delicado: tiene que tener filas, para que "no ve nada" quiera decir algo.
const CON_DATOS = ['familias', 'hijos_familia', 'ninieras', 'sittings_traslados', 'solicitudes', 'asignaciones', 'candidatas', 'gastos_generales',
  'gastos_extra', 'ajustes_saldo', 'precios_ninera_familia', 'app_secrets', 'usuarias_autorizadas', 'chat_mensajes', 'guia_firmas'];
let tablas;
test.beforeAll(async () => {
  tablas = Object.keys((await exigir(beta, '/rest/v1/')).definitions);
  expect(tablas.length).toBeGreaterThan(40);
  for (const t of CON_DATOS) expect((await exigir(beta, `/rest/v1/${t}?select=*&limit=1`)).length, t).toBe(1);
});
const como = async cuenta => {
  const sesion = cuenta ? (await entrar(beta, cuenta)).access_token : undefined;
  return (ruta, opciones = {}) => pedir(beta, ruta, { clave: beta.clave, sesion, ...opciones });
};
async function tablasQueVe(base) {
  const vistas = {};
  for (const t of tablas) {
    const r = await base(`/rest/v1/${t}?select=*&limit=1000`);
    expect([200, 401, 403], `${t} respondió ${r.status}`).toContain(r.status);
    if (r.status === 200 && r.json.length) vistas[t] = r.json;
  }
  return vistas;
}

test('sin cuenta, y con una cuenta sin acceso, no se ve ninguna fila', async () => {
  expect(await tablasQueVe(await como(null))).toEqual({});
  expect(await tablasQueVe(await como(CUENTAS.sinAcceso))).toEqual({});
});

test('una niñera solo ve lo suyo', async () => {
  const vistas = await tablasQueVe(await como(CUENTAS.carla));
  expect(Object.keys(vistas)).toContain('chat_mensajes');
  for (const [tabla, filas] of Object.entries(vistas)) {
    expect(PROPIAS, `una niñera no tiene por qué leer ${tabla}`).toHaveProperty(tabla);
    for (const f of filas) expect([ID.nCarla, ID.uCarla]).toContain(f[PROPIAS[tabla]]);
  }
});

test('una niñera no puede escribir en las tablas ni usar lo de las administradoras', async () => {
  const carla = await como(CUENTAS.carla);
  // Con una copia de cada fila: la cambia, la borra e intenta sumar otra. La tabla tiene que quedar igual.
  for (const t of CON_DATOS) {
    const antes = await exigir(beta, `/rest/v1/${t}?select=*`);
    const [columna, valor] = Object.entries(antes[0]).find(([, v]) => typeof v === 'string');
    const filtro = `${columna}=eq.${encodeURIComponent(valor)}`;
    const nueva = { ...antes[0], ...(antes[0].id ? { id: crypto.randomUUID() } : {}) };
    for (const opciones of [{ metodo: 'PATCH', cuerpo: antes[0] }, { metodo: 'DELETE' }]) {
      const r = await carla(`/rest/v1/${t}?${filtro}`, { ...opciones, cabeceras: { Prefer: 'return=representation' } });
      expect([200, 401, 403], `${opciones.metodo} en ${t}: ${r.status}`).toContain(r.status);
      if (r.status === 200) expect(r.json, `${opciones.metodo} en ${t}`).toEqual([]);
    }
    // Sin pedir la fila de vuelta: si no, el rechazo podría ser por no poder leerla y no por no poder escribirla.
    const alta = await carla(`/rest/v1/${t}`, { metodo: 'POST', cuerpo: nueva, cabeceras: { Prefer: 'return=minimal' } });
    expect([401, 403], `POST en ${t}: ${alta.status}`).toContain(alta.status);
    expect(await exigir(beta, `/rest/v1/${t}?select=*`), t).toEqual(antes);
  }
  expect((await carla('/rest/v1/usuarias_autorizadas', { metodo: 'POST', cuerpo: { user_id: ID.uCarla, rol: 'duena' } })).status).toBeGreaterThanOrEqual(400);
  expect((await carla('/rest/v1/rpc/enviar_pedido_app', { metodo: 'POST', cuerpo: { p_solicitud_id: ID.sUno, p_envios: [] } })).json.message).toBe('no_autorizada');
});

test('una niñera sube su foto propuesta y no puede tocar la de otra', async () => {
  const carla = await como(CUENTAS.carla);
  const subir = ruta => carla(`/storage/v1/object/ninieras-privado/${ruta}`, { metodo: 'POST', cuerpo: PNG, cabeceras: { 'Content-Type': 'image/png' } });
  expect((await subir(`fotos/${ID.nCarla}/propuesta.jpg`)).status).toBe(200);
  expect((await subir(`fotos/${ID.nPractica}/propuesta.jpg`)).status).toBeGreaterThanOrEqual(400);
  const practica = await como(CUENTAS.practica);
  expect((await practica(`/storage/v1/object/authenticated/ninieras-privado/fotos/${ID.nCarla}/propuesta.jpg`)).status).toBeGreaterThanOrEqual(400);
});

// Prueba la configuración de la beta (beta/config.jsonc). En producción se apaga en el panel de Supabase.
test('nadie se puede registrar por su cuenta', async () => {
  const r = await pedir(beta, '/auth/v1/signup', { metodo: 'POST', clave: beta.clave, cuerpo: { email: 'nueva@ejemplo.test', password: 'otra-clave-1' } });
  expect(r.status).toBeGreaterThanOrEqual(400);
});
