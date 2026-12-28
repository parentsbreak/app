// Los datos de la beta: los mismos inventados de los tests (tests/support/datos.js), escritos de verdad en la base. Si
// el simulador inventa una columna que la base no tiene, falla acá.
const { datosPedidos, ID } = require('../tests/support/datos');

const CLAVE_CUENTAS = 'clave-inventada-1';
const CUENTAS = {
  admin: { id: 'a0000000-0000-4000-8000-000000000001', email: 'admin@ejemplo.test' },
  desarrollo: { id: 'a0000000-0000-4000-8000-000000000002', email: 'desarrollo@ejemplo.test' },
  sinAcceso: { id: 'a0000000-0000-4000-8000-000000000003', email: 'sinacceso@ejemplo.test' },
  practica: { id: ID.uPractica, email: '59899000091@ninieras.parentsbreak.invalid', celular: '099 000 091' },
  carla: { id: ID.uCarla, email: '59898000003@ninieras.parentsbreak.invalid', celular: '098 000 003' },
  // Una por familia, para probar que ninguna llega a la otra.
  madreUno: { id: 'a0000000-0000-4000-8000-000000000011', email: '59899100011@familias.parentsbreak.invalid', celular: '099 100 011' },
  madreDos: { id: 'a0000000-0000-4000-8000-000000000012', email: '59899100012@familias.parentsbreak.invalid' },
};
// En el orden que piden las claves foráneas. Lo que no está no hace falta para el recorrido.
const TABLAS = ['zona_grupos', 'familias', 'hijos_familia', 'ninieras', 'asignaciones', 'solicitudes', 'sittings_traslados', 'app_config',
  'tarifas_traslado_config', 'gastos_generales', 'gastos_fijos', 'candidatas', 'chat_mensajes'];

// Pide a la base de la beta. Sin sesión va con la clave secreta, que se salta los permisos: solo para sembrar y revisar.
async function pedir(beta, ruta, { metodo = 'GET', cuerpo, sesion, clave = beta.secreta, cabeceras = {} } = {}) {
  const r = await fetch(beta.url + ruta, {
    method: metodo,
    headers: { apikey: clave, 'Content-Type': 'application/json', ...(sesion ? { Authorization: `Bearer ${sesion}` } : {}), ...cabeceras },
    body: cuerpo === undefined ? undefined : typeof cuerpo === 'string' || Buffer.isBuffer(cuerpo) ? cuerpo : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  let json = null;
  try { json = texto ? JSON.parse(texto) : null; } catch { json = texto; }
  return { status: r.status, json };
}
async function exigir(beta, ruta, opciones) {
  const r = await pedir(beta, ruta, opciones);
  if (r.status >= 300) throw new Error(`Beta: ${ruta} respondió ${r.status}: ${JSON.stringify(r.json)}`);
  return r.json;
}
async function entrar(beta, cuenta) {
  return exigir(beta, '/auth/v1/token?grant_type=password', { metodo: 'POST', clave: beta.clave, cuerpo: { email: cuenta.email, password: CLAVE_CUENTAS } });
}

// Hoy en Montevideo más n días, como la app.
function dia(n) {
  const [a, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(new Date()).split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

async function sembrar(beta) {
  for (const c of Object.values(CUENTAS)) {
    await exigir(beta, '/auth/v1/admin/users', { metodo: 'POST', cuerpo: { id: c.id, email: c.email, password: CLAVE_CUENTAS, email_confirm: true } });
  }
  // De a una: en un mismo pedido todas las filas tienen que traer las mismas columnas, y las de los tests no las traen.
  const insertar = async (tabla, filas) => {
    for (const f of filas) await exigir(beta, `/rest/v1/${tabla}`, { metodo: 'POST', cuerpo: f, cabeceras: { Prefer: 'resolution=merge-duplicates' } });
  };
  await insertar('usuarias_autorizadas', [{ user_id: CUENTAS.admin.id, rol: 'duena' }, { user_id: CUENTAS.desarrollo.id, rol: 'desarrollo' }]);
  const datos = datosPedidos();
  // El pedido del recorrido es para dentro de cinco días (la base usa la hora real) y con su cobro, como lo deja la app.
  Object.assign(datos.solicitudes.find(s => s.id === ID.sPractica), { fecha: dia(5), cobro_familia: 1140 });
  for (const n of datos.ninieras) if (n.user_id) Object.assign(n, { app_activada_en: new Date().toISOString(), perfil_app_en: new Date().toISOString() });
  for (const tabla of TABLAS) await insertar(tabla, datos[tabla]);
  await insertar('familia_cuentas', [
    { familia_id: ID.fUno, nombre: 'Madre Uno', celular: '59899100011', user_id: CUENTAS.madreUno.id },
    { familia_id: ID.fDos, nombre: 'Madre Dos', celular: '59899100012', user_id: CUENTAS.madreDos.id }]);
  await insertar('pedidos_familia', [{ id: crypto.randomUUID(), familia_id: ID.fDos, tipo: 'fijo', fecha: dia(9), dias: ['L'], hora_inicio: '16:00', hora_fin: '19:00', chicos: [], nota: 'Inventada', huella: 'inventada' }]);
  await insertar('familia_mensajes', [{ familia_id: ID.fDos, autor: 'Prueba', texto: 'Solo para la Dos' }]);
  await insertar('familia_fichas', [{ familia_id: ID.fDos, datos: { salud: 'Solo de la Dos' } }]);
  for (const c of await exigir(beta, '/rest/v1/familia_cuentas?select=id')) await insertar('familia_invitaciones', [{ cuenta_id: c.id, token: `inventado-${c.id}`, vence_en: `${dia(7)}T00:00:00Z` }]);
  await insertar('chat_mensajes', [{ ninera_id: ID.nPractica, de: 'admin', autor: 'Prueba', texto: 'Hola' }]);
  await insertar('gastos_extra', [{ sitting_id: datos.sittings_traslados[0].id, concepto: 'Boleto', monto: 100, pagado_por: 'ninera', comprobante: 'inventado.jpg' }]);
  await insertar('ajustes_saldo', [{ sujeto: 'familia', familia_id: ID.fUno, nombre: 'Familia Prueba Uno', monto: 100, motivo: 'Inventado' }]);
  await insertar('precios_ninera_familia', [{ familia_id: ID.fUno, ninera_id: ID.nCarla, pago_hora: 300 }]);
  await insertar('app_secrets', [{ clave: 'inventado', valor: 'inventado' }]);
  const [guia] = await exigir(beta, '/rest/v1/app_config?id=eq.guia&select=valor');
  await insertar('guia_firmas', [{ ninera_id: ID.nPractica, version: guia.valor.version_vigente, nombre: 'Niñera (práctica)', firma_ruta: `firmas/${ID.nPractica}/${dia(0)}.png` }]);
}

module.exports = { sembrar, pedir, exigir, entrar, CUENTAS, CLAVE_CUENTAS };
