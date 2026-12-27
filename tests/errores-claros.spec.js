// Nadie ve un mensaje técnico (27/12/2026): cada error que puede devolver la base, el ingreso, los archivos o el navegador
// se muestra en palabras simples. Que ningún archivo muestre el `.message` lo controla estatico.spec.js.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, verificarLimpio } = require('./support/app');

const FK = (que) => `${que} table "asignaciones" violates foreign key constraint "asignaciones_familia_id_fkey"`;
const CASOS = [
  ['dato que ya no existe (el de Paulina)', { code: '23503', message: FK('insert or update on') }, /ya no existe o no terminó de guardarse/],
  ['borrar algo que otros usan', { code: '23503', message: FK('update or delete on') }, /dependen de este/],
  ['repetido', { code: '23505', message: 'duplicate key value violates unique constraint "x"' }, /ya hay uno igual/],
  ['falta un dato', { code: '23502', message: 'null value in column "x" violates not-null constraint' }, /falta completar/],
  ['dato inválido', { code: '22P02', message: 'invalid input syntax for type uuid: "x"' }, /no es válido/],
  ['sin permiso', { code: '42501', message: 'new row violates row-level security policy' }, /no tiene permiso/],
  ['guardia de una función', { code: 'P0001', message: 'no_autorizada' }, /no tiene permiso/],
  ['regla sin texto propio', { code: 'P0001', message: 'version_invalida' }, /probá de nuevo y avisale a Diego/],
  ['tardó demasiado', { code: '57014', message: 'canceling statement due to statement timeout' }, /tardando demasiado/],
  ['base sin migrar', { code: 'PGRST204', message: "Could not find the 'x' column in the schema cache" }, /falta actualizar la base/],
  ['no está más', { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }, /no se encontró/],
  ['sesión vencida', { code: 'PGRST303', message: 'JWT expired' }, /se venció tu sesión/],
  ['sesión inválida', { status: 403, code: 'bad_jwt', message: 'invalid JWT: unable to parse or verify signature' }, /se venció tu sesión/],
  ['sesión ya cerrada', { name: 'AuthSessionMissingError', status: 400, message: 'Auth session missing!' }, /se venció tu sesión/],
  ['contraseña igual', { status: 422, code: 'same_password', message: 'New password should be different from the old password.' }, /distinta de la anterior/],
  ['muchos intentos', { status: 429, message: 'Request rate limit reached' }, /muchos intentos/],
  ['archivo grande', { statusCode: '413', message: 'The object exceeded the maximum allowed size' }, /demasiado grande/],
  ['archivo de otro tipo', { statusCode: '415', message: 'mime type text/plain is not supported' }, /tipo de archivo/],
  ['Face ID cancelado', { name: 'NotAllowedError', message: 'The operation either timed out or was not allowed.' }, /se canceló/],
  ['sin internet', { message: 'TypeError: Failed to fetch' }, /revisá tu conexión/i],
  ['sin internet en el iPhone', { message: 'TypeError: Load failed' }, /revisá tu conexión/i],
  ['código con nombre raro', { code: 'constructor', message: 'toString' }, /avisale a Diego/],
  ['sin nada', null, /avisale a Diego/],
];

test('cada error se dice en palabras simples, en el aviso y en el cartel', async ({ page }) => {
  const e = await abrirApp(page);
  const vistos = await page.evaluate(casos => casos.map(([, err]) => [motivoError(err), textoErrorBase(err)]), CASOS);
  CASOS.forEach(([nombre, err, esperado], i) => {
    for (const texto of vistos[i]) {
      expect(texto, nombre).toMatch(esperado);
      if (err) expect(texto, nombre).not.toContain(err.message);
      expect(texto, nombre).not.toMatch(/constraint|violates|column|JWT|undefined|null|fetch|_/i);
    }
    expect(vistos[i][0], `${nombre}: va en el medio de una frase`).not.toMatch(/\.$/);
  });
  // Lo que escribimos nosotros sí se muestra.
  expect(await page.evaluate(() => [textoErrorBase('El fijo ya no existe.'), motivoError(errorClaro('No se pudo leer el precio.'))]))
    .toEqual(['El fijo ya no existe.', 'No se pudo leer el precio']);
  verificarLimpio(e);
});

test('el aviso al eliminar una niñera con datos que dependen de ella, sin una palabra técnica', async ({ page }) => {
  const e = await abrirApp(page);
  await irAModulo(page, 'ninieras');
  e.fallar = ({ tabla, metodo }) => tabla === 'ninieras' && metodo === 'DELETE' ? { code: '23503', message: FK('update or delete on') } : undefined;
  await page.locator('#ninierasgrid [aria-label^="Eliminar"], #ninierasgrid [title^="Eliminar"]').first().click();
  await page.locator('button', { hasText: /^Eliminar/ }).last().click();
  await expect(page.locator('.toaststack .toast.bad')).toHaveText('No se pudo eliminar: hay otros datos cargados que dependen de este');
  verificarLimpio(e, { ignorar: [/Failed to load resource/] });
});

test('una falla del código atajada no se muestra, pero queda anotada para Diego', async ({ page }) => {
  const e = await abrirApp(page);
  const r = await page.evaluate(() => {
    const anotados = [], antes = window.registrarError;
    window.registrarError = (...a) => { anotados.push(a); };
    let texto; try { null.x; } catch (err) { texto = motivoError(err); }
    motivoError({ code: '23505', message: 'de la base: ya lo anota fetchConRegistro' });
    window.registrarError = antes;
    return { texto, anotados };
  });
  expect(r.texto).toBe('probá de nuevo y avisale a Diego si sigue pasando');
  expect(r.anotados).toHaveLength(1);
  expect(r.anotados[0].slice(0, 3)).toEqual(['pantalla', 'atajado', 'TypeError']);
  verificarLimpio(e);
});

test('un motivo nuestro no se vuelve genérico: el saldo a favor que borró otra admin', async ({ page }) => {
  const e = await abrirApp(page);
  await page.evaluate(() => registrarAplicacionAjustes([{ id: '00000000-0000-4000-8000-000000000abc', monto: -100 }], [], 'cobrado'));
  await expect(page.locator('.toaststack .toast.bad')).toContainText('no se pudo descontar el saldo a favor (no se encontró el ajuste)');
  verificarLimpio(e);
});
