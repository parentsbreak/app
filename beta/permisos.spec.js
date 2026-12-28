// Quién ve y toca qué, preguntándole a la base de verdad con cada cuenta (sin pantalla). Es lo que separa a una niñera
// de la plata, de las familias y de las otras niñeras. Una tabla sin filas no prueba nada: que ninguna política quede
// abierta de más lo controla supabase/pruebas/catalogo_seguridad.sql, tabla por tabla.
const { test, expect } = require('@playwright/test');
const { pedir, entrar, exigir, CUENTAS, CLAVE_CUENTAS } = require('./datos');
const { ID } = require('../tests/support/datos');
const beta = require('../.beta/beta.json');

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
// Las que una niñera lee directo, y solo lo suyo (RLS por ninera_actual).
const PROPIAS = { avisos: 'para_ninera_id', chat_mensajes: 'ninera_id', guia_firmas: 'ninera_id', push_subscriptions: 'user_id' };
// Lo más delicado: tiene que tener filas, para que "no ve nada" quiera decir algo.
const CON_DATOS = ['familias', 'hijos_familia', 'ninieras', 'sittings_traslados', 'solicitudes', 'asignaciones', 'candidatas', 'gastos_generales',
  'gastos_extra', 'ajustes_saldo', 'precios_ninera_familia', 'app_secrets', 'usuarias_autorizadas', 'chat_mensajes', 'guia_firmas', 'familia_cuentas',
  'familia_invitaciones', 'pedidos_familia', 'familia_mensajes'];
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

test('el sitting que pasa la medianoche lo ve su niñera y nadie más, y al cerrarlo se van los datos de la familia', async () => {
  const anoche = new Date(Date.now() - 24 * 3600e3).toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' });
  const fila = { id: crypto.randomUUID(), tipo: 'sitting', fecha: anoche, hora_inicio: '22:00', hora_fin: '23:59', termina_dia_siguiente: true, estado: 'confirmado',
    familia_id: ID.fUno, familia_nombre: 'Familia Prueba Uno', ninera_id: ID.nCarla, ninera_nombre: 'Carla Inventada' };
  await exigir(beta, '/rest/v1/sittings_traslados', { metodo: 'POST', cuerpo: fila });
  const ve = async cuenta => (await (await como(cuenta))('/rest/v1/rpc/ninera_mis_sittings', { metodo: 'POST', cuerpo: {} }));
  try {
    expect((await ve(CUENTAS.carla)).json.map(s => s.id)).toContain(fila.id);
    for (const otra of [CUENTAS.admin, CUENTAS.sinAcceso, CUENTAS.madreUno]) expect((await ve(otra)).json).toEqual([]);
    expect((await ve(null)).status).toBe(401);
    // La ficha de la familia y la dirección: solo hasta que cierra el sitting (28/12/2026).
    const rpc = async (nombre, cuerpo) => (await como(CUENTAS.carla))(`/rest/v1/rpc/${nombre}`, { metodo: 'POST', cuerpo });
    // "Se extiende" (28/12/2026): la niñera del sitting sí; una cuenta que no es la suya, no.
    expect((await rpc('ninera_extender_sitting', { p_sitting_id: fila.id, p_minutos: 30 })).status).toBe(200);
    for (const otra of [CUENTAS.admin, CUENTAS.sinAcceso, CUENTAS.madreUno]) expect((await (await como(otra))('/rest/v1/rpc/ninera_extender_sitting', { metodo: 'POST', cuerpo: { p_sitting_id: fila.id, p_minutos: 30 } })).status).toBe(400);
    expect((await rpc('ninera_guardar_ficha_familia', { p_sitting_id: fila.id, p_datos: { alergias: 'Sofía: maní' } })).status).toBe(200);
    expect((await rpc('ninera_ficha_familia', { p_sitting_id: fila.id })).json).toHaveLength(1);
    await exigir(beta, '/rest/v1/sitting_cierres', { metodo: 'POST', cuerpo: { sitting_id: fila.id, ninera_id: ID.nCarla, hora_fin: '23:59' } });
    expect((await ve(CUENTAS.carla)).json.map(s => s.id)).not.toContain(fila.id);
    expect((await rpc('ninera_ficha_familia', { p_sitting_id: fila.id })).json).toEqual([]);
    expect((await rpc('ninera_guardar_ficha_familia', { p_sitting_id: fila.id, p_datos: {} })).status).toBe(400);
  } finally {
    await exigir(beta, `/rest/v1/fichas_familia?sitting_id=eq.${fila.id}`, { metodo: 'DELETE' });
    await exigir(beta, `/rest/v1/sitting_cierres?sitting_id=eq.${fila.id}`, { metodo: 'DELETE' });
    await exigir(beta, `/rest/v1/sittings_traslados?id=eq.${fila.id}`, { metodo: 'DELETE' });
  }
});

// Lo mismo para quien no es admin: ni una fila cambiada, borrada o sumada, tabla por tabla.
async function noPuedeEscribir(cuenta) {
  const base = await como(cuenta);
  // Con una copia de cada fila: la cambia, la borra e intenta sumar otra. La tabla tiene que quedar igual.
  for (const t of CON_DATOS) {
    const antes = await exigir(beta, `/rest/v1/${t}?select=*`);
    const [columna, valor] = Object.entries(antes[0]).find(([, v]) => typeof v === 'string');
    const filtro = `${columna}=eq.${encodeURIComponent(valor)}`;
    const nueva = { ...antes[0], ...(antes[0].id ? { id: crypto.randomUUID() } : {}) };
    for (const opciones of [{ metodo: 'PATCH', cuerpo: antes[0] }, { metodo: 'DELETE' }]) {
      const r = await base(`/rest/v1/${t}?${filtro}`, { ...opciones, cabeceras: { Prefer: 'return=representation' } });
      expect([200, 401, 403], `${opciones.metodo} en ${t}: ${r.status}`).toContain(r.status);
      if (r.status === 200) expect(r.json, `${opciones.metodo} en ${t}`).toEqual([]);
    }
    // Sin pedir la fila de vuelta: si no, el rechazo podría ser por no poder leerla y no por no poder escribirla.
    const alta = await base(`/rest/v1/${t}`, { metodo: 'POST', cuerpo: nueva, cabeceras: { Prefer: 'return=minimal' } });
    expect([401, 403], `POST en ${t}: ${alta.status}`).toContain(alta.status);
    expect(await exigir(beta, `/rest/v1/${t}?select=*`), t).toEqual(antes);
  }
  expect((await base('/rest/v1/usuarias_autorizadas', { metodo: 'POST', cuerpo: { user_id: cuenta.id, rol: 'duena' } })).status).toBeGreaterThanOrEqual(400);
  expect((await base('/rest/v1/rpc/enviar_pedido_app', { metodo: 'POST', cuerpo: { p_solicitud_id: ID.sUno, p_envios: [] } })).json.message).toBe('no_autorizada');
}
test('una niñera no puede escribir en las tablas ni usar lo de las administradoras', () => noPuedeEscribir(CUENTAS.carla));

test('una familia es solo la suya: no ve ninguna tabla, no escribe y no usa lo de las niñeras', async () => {
  const rpc = async (base, nombre, cuerpo = {}) => (await base(`/rest/v1/rpc/${nombre}`, { metodo: 'POST', cuerpo })).json;
  const uno = await como(CUENTAS.madreUno), dos = await como(CUENTAS.madreDos);
  expect(await rpc(uno, 'familia_actual')).toBe(ID.fUno);
  expect(await rpc(dos, 'familia_actual')).toBe(ID.fDos);
  expect(await tablasQueVe(uno)).toEqual({});
  await noPuedeEscribir(CUENTAS.madreUno);
  // La cuenta de la otra familia, pasando su id.
  const [otra] = await exigir(beta, `/rest/v1/familia_cuentas?familia_id=eq.${ID.fDos}&select=id`);
  // Solo con las columnas que una admin puede escribir: acá frena la política y no el permiso por columna.
  const alta = await uno('/rest/v1/familia_cuentas', { metodo: 'POST', cuerpo: { familia_id: ID.fDos, nombre: 'X', celular: '59899100019' }, cabeceras: { Prefer: 'return=minimal' } });
  expect([alta.status, alta.json.message]).toEqual([403, expect.stringContaining('row-level security')]);
  const cambio = await uno(`/rest/v1/familia_cuentas?id=eq.${otra.id}`, { metodo: 'PATCH', cuerpo: { nombre: 'X' }, cabeceras: { Prefer: 'return=representation' } });
  expect([cambio.status, cambio.json]).toEqual([200, []]);
  expect((await rpc(uno, 'crear_invitacion_familia', { p_cuenta_id: otra.id })).message).toBe('no_autorizada');
  expect((await rpc(uno, 'ninera_enviar_mensaje', { p_texto: 'Hola' })).message).toBe('no_autorizada');
  expect(await rpc(uno, 'ninera_mis_sittings')).toEqual([]);
  for (const quien of [CUENTAS.admin, CUENTAS.carla, CUENTAS.sinAcceso]) expect(await rpc(await como(quien), 'familia_actual')).toBeNull();
  expect((await (await como(null))('/rest/v1/rpc/familia_actual', { metodo: 'POST', cuerpo: {} })).status).toBe(401);
});

test('una familia pide y cancela solo lo suyo, y su inicio no trae nada de otra ni de más', async () => {
  const llamar = async (cuenta, nombre, cuerpo = {}) => (await (await como(cuenta))(`/rest/v1/rpc/${nombre}`, { metodo: 'POST', cuerpo })).json;
  const [ajeno] = await exigir(beta, `/rest/v1/pedidos_familia?familia_id=eq.${ID.fDos}&select=id`);
  expect((await llamar(CUENTAS.madreUno, 'familia_cancelar_pedido', { p_id: ajeno.id })).message).toBe('no_existe');
  const inicio = await llamar(CUENTAS.madreUno, 'familia_inicio');
  expect(Object.keys(inicio).sort()).toEqual(['chicos', 'conocidas', 'hoy', 'pedidos', 'proximos', 'ultimo']);
  expect(inicio.pedidos).toEqual([]);
  expect((await llamar(CUENTAS.madreDos, 'familia_inicio')).pedidos.map(p => p.id)).toEqual([ajeno.id]);
  const p_pedido = { tipo: 'puntual', fecha: '2099-01-01', hora_inicio: '20:00', hora_fin: '23:00', chicos: inicio.chicos.map(c => c.id) };
  expect((await llamar(CUENTAS.madreUno, 'familia_pedir', { p_id: crypto.randomUUID(), p_pedido })).message).toBe('fecha');
  for (const quien of [CUENTAS.admin, CUENTAS.carla, CUENTAS.sinAcceso]) {
    expect(await llamar(quien, 'familia_inicio')).toBeNull();
    expect((await llamar(quien, 'familia_pedir', { p_id: crypto.randomUUID(), p_pedido })).message).toBe('no_autorizada');
  }
  for (const nombre of ['familia_conocidas', 'nombre_de_pila']) expect((await (await como(CUENTAS.madreUno))(`/rest/v1/rpc/${nombre}`, { metodo: 'POST', cuerpo: nombre === 'nombre_de_pila' ? { p_nombre: 'X' } : { p_familia_id: ID.fDos } })).status).toBe(403);
});

test('una madre guarda y ve solo los avisos de su celular, y lo que escribe el equipo le encola uno', async () => {
  const uno = await como(CUENTAS.madreUno), cabeceras = { Prefer: 'return=minimal' }, ruta = '/rest/v1/push_subscriptions';
  const cuerpo = { usuario: 'x', endpoint: 'https://push.invalid/madre', p256dh: 'x', auth_key: 'x', user_id: CUENTAS.madreUno.id };
  expect((await uno(ruta, { metodo: 'POST', cuerpo, cabeceras })).status).toBe(201);
  // Ni como si fuera de una admin (sin cuenta de niñera ni de familia) ni a nombre de otra familia.
  for (const user_id of [null, CUENTAS.madreDos.id]) expect((await uno(ruta, { metodo: 'POST', cuerpo: { ...cuerpo, endpoint: 'https://push.invalid/otro', user_id }, cabeceras })).status).toBe(403);
  expect((await uno(`${ruta}?select=endpoint`)).json).toEqual([{ endpoint: cuerpo.endpoint }]);
  expect((await (await como(CUENTAS.madreDos))(`${ruta}?select=endpoint`)).json).toEqual([]);
  expect((await uno(`${ruta}?endpoint=eq.${encodeURIComponent(cuerpo.endpoint)}`, { metodo: 'DELETE', cabeceras })).status).toBe(204);
  expect((await (await como(CUENTAS.admin))('/rest/v1/familia_mensajes', { metodo: 'POST', cuerpo: { familia_id: ID.fDos, autor: 'Admin', texto: 'Para la Dos' }, cabeceras })).status).toBe(201);
  expect(await exigir(beta, `/rest/v1/avisos?para_familia_id=eq.${ID.fDos}&select=tipo,cuerpo,url&order=creado_en.desc&limit=1`)).toEqual([{ tipo: 'chat', cuerpo: 'Admin: Para la Dos', url: '?ir=mensajes' }]);
  for (const quien of [CUENTAS.madreDos, CUENTAS.admin, CUENTAS.carla]) expect((await (await como(quien))('/rest/v1/avisos?para_familia_id=not.is.null&select=id')).json).toEqual([]);
  await exigir(beta, `/rest/v1/familia_mensajes?texto=eq.${encodeURIComponent('Para la Dos')}`, { metodo: 'DELETE' });
});

test('cada familia tiene su conversación con el equipo, y la admin contesta sin tocar lo que escribió la madre', async () => {
  const llamar = async (cuenta, nombre, cuerpo = {}) => (await (await como(cuenta))(`/rest/v1/rpc/${nombre}`, { metodo: 'POST', cuerpo })).json;
  const p_id = crypto.randomUUID();
  expect(await llamar(CUENTAS.madreUno, 'familia_enviar_mensaje', { p_id, p_texto: 'Hola' })).toMatchObject({ id: p_id, mio: true, autor: 'Madre', texto: 'Hola' });
  const textos = async cuenta => (await llamar(cuenta, 'familia_mensajes_leer')).map(m => m.texto);
  expect(await textos(CUENTAS.madreUno)).toEqual(['Hola']);
  expect(await textos(CUENTAS.madreDos)).toEqual(['Solo para la Dos']);
  expect((await llamar(CUENTAS.madreDos, 'familia_enviar_mensaje', { p_id, p_texto: 'Hola' })).message).toBe('id_repetido');
  const admin = await como(CUENTAS.admin), ruta = '/rest/v1/familia_mensajes', cabeceras = { Prefer: 'return=minimal' };
  const nuevo = { familia_id: ID.fUno, autor: 'Admin', texto: 'Buenas' };
  expect((await admin(ruta, { metodo: 'POST', cuerpo: { ...nuevo, de: 'familia' }, cabeceras })).status).toBe(403);
  expect((await admin(`${ruta}?id=eq.${p_id}`, { metodo: 'PATCH', cuerpo: { texto: 'X' }, cabeceras })).status).toBe(403);
  expect((await admin(ruta, { metodo: 'POST', cuerpo: nuevo, cabeceras })).status).toBe(201);
  expect(await textos(CUENTAS.madreUno)).toEqual(['Hola', 'Buenas']);
  for (const quien of [CUENTAS.admin, CUENTAS.carla, CUENTAS.sinAcceso]) {
    expect(await llamar(quien, 'familia_mensajes_leer')).toBeNull();
    expect((await llamar(quien, 'familia_enviar_mensaje', { p_id: crypto.randomUUID(), p_texto: 'x' })).message).toBe('no_autorizada');
  }
  expect((await (await como(null))('/rest/v1/rpc/familia_mensajes_leer', { metodo: 'POST', cuerpo: {} })).status).toBe(401);
  await exigir(beta, `${ruta}?familia_id=eq.${ID.fUno}`, { metodo: 'DELETE' });
});

test('dar de baja a un adulto o corregir su celular le corta el acceso con la sesión abierta, y borrarlo borra su cuenta', async () => {
  const mail = '59899100013@familias.parentsbreak.invalid';
  const user = await exigir(beta, '/auth/v1/admin/users', { metodo: 'POST', cuerpo: { email: mail, password: CLAVE_CUENTAS, email_confirm: true } });
  const fila = { id: crypto.randomUUID(), familia_id: ID.fUno, nombre: 'Padre Uno', celular: '59899100013', user_id: user.id };
  await exigir(beta, '/rest/v1/familia_cuentas', { metodo: 'POST', cuerpo: fila });
  const [admin, padre] = [await como(CUENTAS.admin), await como({ email: mail })];
  const suFamilia = async () => (await padre('/rest/v1/rpc/familia_actual', { metodo: 'POST', cuerpo: {} })).json;
  expect(await suFamilia()).toBe(ID.fUno);
  const ruta = `/rest/v1/familia_cuentas?id=eq.${fila.id}`;
  expect((await admin(ruta, { metodo: 'PATCH', cuerpo: { user_id: null } })).status).toBe(403);
  expect((await admin(ruta, { metodo: 'PATCH', cuerpo: { activa: false } })).status).toBe(204);
  expect(await suFamilia()).toBeNull();
  expect((await admin(ruta, { metodo: 'PATCH', cuerpo: { activa: true } })).status).toBe(204);
  expect(await suFamilia()).toBe(ID.fUno);
  const entrarConLaClave = () => pedir(beta, '/auth/v1/token?grant_type=password', { metodo: 'POST', clave: beta.clave, cuerpo: { email: mail, password: CLAVE_CUENTAS } });
  expect((await entrarConLaClave()).status).toBe(200);
  // El celular estaba mal: corregirlo corta el acceso de quien entró con el equivocado y borra esa cuenta.
  expect((await admin(ruta, { metodo: 'PATCH', cuerpo: { celular: '59899100014' } })).status).toBe(204);
  expect(await suFamilia()).toBeNull();
  expect((await entrarConLaClave()).status).toBe(400);
  // Borrar el adulto borra también la cuenta nueva.
  const nueva = await exigir(beta, '/auth/v1/admin/users', { metodo: 'POST', cuerpo: { email: mail, password: CLAVE_CUENTAS, email_confirm: true } });
  await exigir(beta, ruta, { metodo: 'PATCH', cuerpo: { user_id: nueva.id } });
  expect((await admin(ruta, { metodo: 'DELETE' })).status).toBe(204);
  expect((await entrarConLaClave()).status).toBe(400);
});

test('solo el servidor libera el celular de una familia, y nunca el de quien ya tiene su ficha', async () => {
  const mail = '59899100015@familias.parentsbreak.invalid';
  const crear = () => pedir(beta, '/auth/v1/admin/users', { metodo: 'POST', cuerpo: { email: mail, password: CLAVE_CUENTAS, email_confirm: true } });
  const liberar = (quien, p_mail) => quien('/rest/v1/rpc/liberar_mail_familia', { metodo: 'POST', cuerpo: { p_mail, p_cuenta: null } });
  const servidor = (ruta, opciones) => pedir(beta, ruta, opciones);
  expect((await crear()).status).toBe(200);
  for (const cuenta of [null, CUENTAS.madreUno, CUENTAS.carla, CUENTAS.admin]) expect([401, 403]).toContain((await liberar(await como(cuenta), mail)).status);
  expect((await crear()).status).toBe(422);
  expect((await liberar(servidor, mail)).json).toBe(true);
  // Quedó libre de verdad: Auth deja crearla otra vez.
  expect((await crear()).status).toBe(200);
  expect((await liberar(servidor, mail)).json).toBe(true);
  expect((await liberar(servidor, CUENTAS.madreUno.email)).json).toBe(false);
  await entrar(beta, CUENTAS.madreUno);
});

test('una niñera sube su foto propuesta y no puede tocar la de otra', async () => {
  const carla = await como(CUENTAS.carla);
  const subir = ruta => carla(`/storage/v1/object/ninieras-privado/${ruta}`, { metodo: 'POST', cuerpo: PNG, cabeceras: { 'Content-Type': 'image/png' } });
  expect((await subir(`fotos/${ID.nCarla}/propuesta.jpg`)).status).toBe(200);
  expect((await subir(`fotos/${ID.nPractica}/propuesta.jpg`)).status).toBeGreaterThanOrEqual(400);
  const practica = await como(CUENTAS.practica);
  expect((await practica(`/storage/v1/object/authenticated/ninieras-privado/fotos/${ID.nCarla}/propuesta.jpg`)).status).toBeGreaterThanOrEqual(400);
});

// Contra Auth de verdad (27/12/2026): acá se ve si la base puede borrar una cuenta y qué se va con ella.
test('eliminar una niñera borra su cuenta y sus avisos, y nadie más que el servidor puede liberar un celular', async () => {
  const mail = '59899555001@ninieras.parentsbreak.invalid';
  const crear = () => exigir(beta, '/auth/v1/admin/users', { metodo: 'POST', cuerpo: { email: mail, password: CLAVE_CUENTAS, email_confirm: true } });
  const liberar = quien => quien('/rest/v1/rpc/liberar_mail_ninera', { metodo: 'POST', cuerpo: { p_mail: mail, p_cuenta: null } });
  const ficha = { id: crypto.randomUUID(), nombre: 'Prueba Ficticia', telefono: '099 555 001', activa: true, user_id: (await crear()).id };
  await exigir(beta, '/rest/v1/ninieras', { metodo: 'POST', cuerpo: ficha });
  await exigir(beta, '/rest/v1/push_subscriptions', { metodo: 'POST', cuerpo: { usuario: mail, endpoint: 'https://push.invalid/prueba', p256dh: 'x', auth_key: 'x', user_id: ficha.user_id } });
  const sesion = await entrar(beta, { email: mail });
  const admin = await como(CUENTAS.admin);
  for (const quien of [await como(null), await como(CUENTAS.carla), admin]) expect([401, 403]).toContain((await liberar(quien)).status);
  expect((await admin(`/rest/v1/ninieras?id=eq.${ficha.id}`, { metodo: 'DELETE' })).status).toBe(204);
  const renovar = await pedir(beta, '/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', clave: beta.clave, cuerpo: { refresh_token: sesion.refresh_token } });
  expect(renovar.status).toBe(400);
  expect(await exigir(beta, `/rest/v1/push_subscriptions?user_id=eq.${ficha.user_id}`)).toEqual([]);
  // El celular queda libre, y el servidor también libera una cuenta que quedó sin ficha.
  await crear();
  expect(await exigir(beta, '/rest/v1/rpc/liberar_mail_ninera', { metodo: 'POST', cuerpo: { p_mail: mail, p_cuenta: null } })).toBe(true);
  expect((await pedir(beta, '/auth/v1/token?grant_type=password', { metodo: 'POST', clave: beta.clave, cuerpo: { email: mail, password: CLAVE_CUENTAS } })).status).toBe(400);
});

// Prueba la configuración de la beta (beta/config.jsonc). En producción se apaga en el panel de Supabase.
test('nadie se puede registrar por su cuenta', async () => {
  const r = await pedir(beta, '/auth/v1/signup', { metodo: 'POST', clave: beta.clave, cuerpo: { email: 'nueva@ejemplo.test', password: 'otra-clave-1' } });
  expect(r.status).toBeGreaterThanOrEqual(400);
});
