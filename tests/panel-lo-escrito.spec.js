// 27/12/2026: que el panel no pierda ni pise lo escrito. El mensaje de "Perfiles para la madre" al tildar otra
// niñera, la dirección que justo cargó otra admin, la copia a mano (portapapeles que falla) encima de una ficha a
// medio llenar, el chat de la ficha sin mandar, los filtros del historial de Sittings y la entrevista de cero que
// falla a la mitad (reintentar creaba otra candidata). Datos inventados.
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio } = require('./support/app');
const { datosBase, datosEleccion, ID } = require('./support/datos');

const RUIDO = /status of [45]\d\d|Failed to load resource/;
const escrituras = (e, tabla, metodo) => e.escrituras.filter(w => w.tabla === tabla && w.metodo === metodo);
const toasts = page => page.locator('.toaststack .toast');

test.describe('"Perfiles para la madre": tildar no pisa lo escrito', () => {
  const texto = page => page.locator('#mensaje-madre-texto');
  const lola = page => page.locator('#editmodal .perfiles-fila', { hasText: 'Lola (práctica)' }).locator('input');
  const practica = page => page.locator('#editmodal .perfiles-fila', { hasText: 'Niñera (práctica)' }).locator('input');
  async function abrir(page) {
    const e = await abrirApp(page, { datos: datosEleccion() });
    await page.evaluate(id => abrirPerfilesMadre(id), ID.sPendiente);
    await expect(page.locator('#editmodal .perfiles-madre')).toBeVisible();
    return e;
  }
  test('cambia solo la lista: el saludo y el final escritos a mano quedan, también al vaciarla', async ({ page }) => {
    const e = await abrir(page);
    for (const c of [practica(page), lola(page)]) if (await c.isChecked()) await c.uncheck();
    await texto(page).fill('Buenas, mirá:\n[niñeras]\nBeso $&');
    await practica(page).check();
    await expect(texto(page)).toHaveValue(/^Buenas, mirá:\n- Niñera \(práctica\)[^\n]*\nBeso \$&$/);
    await lola(page).check();
    await expect(texto(page)).toHaveValue(/^Buenas, mirá:\n- Niñera \(práctica\)[^\n]*\n- Lola \(práctica\) \(te paso su CV\)\nBeso \$&$/);
    await practica(page).uncheck();
    await lola(page).uncheck();
    await expect(texto(page)).toHaveValue('Buenas, mirá:\n[niñeras]\nBeso $&');
    verificarLimpio(e);
  });
  test('si tocó la lista misma, pregunta antes de armar todo de nuevo', async ({ page }) => {
    const e = await abrir(page);
    await texto(page).fill('Te mando a Mica, la de siempre');
    await lola(page).click();
    await expect(page.locator('.confirmmsg')).toContainText('Cambiaste la lista de niñeras a mano.');
    await page.locator('#confirm-no').click();
    await expect(texto(page)).toHaveValue('Te mando a Mica, la de siempre');
    await expect(lola(page)).not.toBeChecked(); // la casilla dice lo mismo que el mensaje
    await lola(page).click();
    await page.locator('#confirm-si').click();
    await expect(texto(page)).toHaveValue(/^¡Hola /);
    verificarLimpio(e);
  });
});

test.describe('la dirección que faltaba', () => {
  test('"Asignar": otra admin cargó una distinta: no la pisa, la muestra y al segundo toque asigna', async ({ page }) => {
    const d = datosEleccion();
    const fam = d.familias.find(f => f.id === ID.fPractica);
    fam.direccion = null;
    const e = await abrirApp(page, { datos: d });
    await page.evaluate(([s, sn]) => abrirAsignarPedido(s, sn), [ID.sPendiente, ID.snPendLola]);
    await page.fill('#agenda-asignar-direccion', 'Calle Nueva 45');
    e.db.familias.find(f => f.id === ID.fPractica).direccion = 'Calle Otra 9';
    await page.locator('#pedido-asignar-btn').click();
    await expect(page.locator('#agenda-asignar-warn')).toContainText('Alguien más ya cargó la dirección de la familia: "Calle Otra 9"');
    expect(e.escrituras).toEqual([]);
    await expect(page.locator('#agenda-asignar-direccion')).toHaveValue('Calle Otra 9');
    await page.locator('#pedido-asignar-btn').click();
    await expect(page.locator('#editmodal .mensaje-madre')).toBeVisible();
    expect(escrituras(e, 'familias', 'PATCH')).toEqual([]);
    expect(e.db.familias.find(f => f.id === ID.fPractica).direccion).toBe('Calle Otra 9');
    verificarLimpio(e);
  });
  test('la cargan justo entre la lectura y el guardado: tampoco se pisa', async ({ page }) => {
    const d = datosBase();
    d.familias.find(f => f.id === ID.fDos).direccion = '';
    const e = await abrirApp(page, { datos: d });
    e.fallar = ({ tabla, metodo }) => { if (tabla === 'familias' && metodo === 'PATCH') e.db.familias.find(f => f.id === ID.fDos).direccion = 'Calle Otra 9'; return null; };
    expect(await page.evaluate(id => guardarDireccionSiFalta(id, 'Calle Mía 1'), ID.fDos)).toEqual({ otra: 'Calle Otra 9' });
    expect(e.db.familias.find(f => f.id === ID.fDos).direccion).toBe('Calle Otra 9');
    verificarLimpio(e);
  });
});

test('copiar a mano se abre encima: la ficha y lo escrito siguen, con todos los renglones', async ({ page }) => {
  const e = await abrirApp(page);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('sin permiso'));
    abrirModal('<input id="a-medias">');
  });
  await page.fill('#a-medias', 'sin guardar');
  await page.evaluate(() => copiarAlPortapapeles('uno\ndos'));
  await expect(page.locator('#copiar-a-mano')).toHaveValue('uno\ndos');
  await page.locator('#copia-a-mano .modal-close').click();
  await expect(page.locator('#copia-a-mano')).toHaveCount(0);
  await expect(page.locator('#a-medias')).toHaveValue('sin guardar');
  verificarLimpio(e);
});

test('chat de la ficha: lo que quedó sin mandar vuelve al abrirla, y mandado ya no', async ({ page }) => {
  const d = datosBase();
  d.ninieras.find(n => n.id === ID.nAna).user_id = ID.uNinera;
  const e = await abrirApp(page, { datos: d });
  await irAModulo(page, 'ninieras');
  const campo = page.locator('#vn-chat-texto');
  const abrir = async id => { await page.evaluate(i => abrirFichaNineraCuandoCargue(i), id); await expect(page.locator('#vn-chat')).toBeVisible(); };
  const cerrar = async () => { await page.locator('#editmodal .modal-close').click(); await expect(page.locator('#editmodal')).toHaveCount(0); };
  await abrir(ID.nAna);
  await campo.fill('Hola Ana, te');
  await cerrar();
  await abrir(ID.nCarla);
  await expect(campo).toHaveValue(''); // es de Ana, no de Carla
  await cerrar();
  await abrir(ID.nAna);
  await expect(campo).toHaveValue('Hola Ana, te');
  await page.locator('#vn-chat button', { hasText: 'Enviar' }).click();
  await expect(campo).toHaveValue('');
  await cerrar();
  await abrir(ID.nAna);
  await expect(campo).toHaveValue('');
  verificarLimpio(e);
});

test('chat de la ficha: cerrarla y reabrirla mientras se manda no deja el mensaje para mandarlo dos veces; si falla, vuelve', async ({ page }) => {
  const d = datosBase();
  d.ninieras.find(n => n.id === ID.nAna).user_id = ID.uNinera;
  const e = await abrirApp(page, { datos: d });
  await irAModulo(page, 'ninieras');
  const campo = page.locator('#vn-chat-texto');
  const abrir = async () => { await page.evaluate(i => abrirFichaNineraCuandoCargue(i), ID.nAna); await expect(page.locator('#vn-chat')).toBeVisible(); };
  const cerrar = async () => { await page.locator('#editmodal .modal-close').click(); await expect(page.locator('#editmodal')).toHaveCount(0); };
  e.demoraEscrituras = 1500;
  await abrir();
  await campo.fill('Hola Ana');
  await page.locator('#vn-chat button', { hasText: 'Enviar' }).click();
  await expect(campo).toHaveValue('');
  await cerrar();
  await abrir();
  await expect(campo).toHaveValue('');
  await campo.fill('Hola Anabella, y otra cosa');
  await expect(toasts(page).filter({ hasText: 'Mensaje enviado' })).toBeVisible();
  await expect(campo).toHaveValue('Hola Anabella, y otra cosa');
  e.demoraEscrituras = 600;
  e.fallar = ({ tabla, metodo }) => tabla === 'chat_mensajes' && metodo === 'POST' ? { status: 500, message: 'se cayó' } : null;
  await page.locator('#vn-chat button', { hasText: 'Enviar' }).click();
  await campo.fill('algo más');
  await cerrar();
  await expect(toasts(page).filter({ hasText: 'No se pudo enviar' })).toBeVisible();
  await abrir();
  await expect(campo).toHaveValue('Hola Anabella, y otra cosa\nalgo más');
  expect(e.db.chat_mensajes.filter(m => m.ninera_id === ID.nAna && m.texto === 'Hola Ana')).toHaveLength(1);
  verificarLimpio(e, { ignorar: [RUIDO] });
});

test('Sittings: un cambio de otro lado trae lo nuevo sin borrar los filtros del historial', async ({ page }) => {
  const e = await abrirApp(page);
  await irAModulo(page, 'sittings');
  await page.selectOption('#sithist-tipo', 'traslado');
  await page.selectOption('#sithist-periodo', 'custom');
  await page.fill('#sithist-desde', '2026-09-01');
  await page.fill('#sithist-hasta', '2026-09-30');
  const filas = page.locator('#sithist-lista tbody tr');
  await expect(filas).toHaveCount(1);
  const base = e.db.sittings_traslados.find(r => r.tipo === 'traslado');
  const nuevo = { ...base, id: '70000000-0000-4000-8000-0000000000e1', fecha: '2026-09-20' };
  e.db.sittings_traslados.push(nuevo);
  await expect.poll(() => e.emitirRealtime('sittings_traslados', 'INSERT', nuevo)).toBeGreaterThan(0);
  await expect(filas).toHaveCount(2);
  await expect(page.locator('#sithist-tipo')).toHaveValue('traslado');
  await expect(page.locator('#sithist-periodo')).toHaveValue('custom');
  await expect(page.locator('#sithist-desde')).toHaveValue('2026-09-01');
  verificarLimpio(e);
});

test('entrevista de cero: si falla la entrevista, reintentar no crea otra candidata', async ({ page }) => {
  const e = await abrirApp(page);
  await irAModulo(page, 'rrhh');
  await page.locator('[data-rrhhtab="entrevista"]').click();
  await esperarQuieta(page);
  await page.fill('#f-nombre', 'Ana Nueva Ficticia');
  await page.evaluate(() => COMPETENCIAS.forEach(c => document.querySelector(`[data-score="${c.key}:4"]`).click()));
  e.fallar = ({ tabla, metodo }) => tabla === 'entrevistas' && metodo === 'POST' ? { status: 500, message: 'se cayó' } : null;
  await page.locator('#btnGuardar').click();
  await expect(page.locator('#warnArea')).not.toBeEmpty();
  e.fallar = null;
  await page.fill('#f-nombre', 'Ana Corregida Ficticia');
  await page.locator('#btnGuardar').click();
  await expect(toasts(page).filter({ hasText: 'Candidata guardada' })).toBeVisible();
  expect(e.db.candidatas.filter(c => /Ficticia$/.test(c.nombre) && /Nueva|Corregida/.test(c.nombre)).map(c => c.nombre)).toEqual(['Ana Corregida Ficticia']);
  expect(e.db.entrevistas.filter(x => x.candidata_id === e.db.candidatas.find(c => c.nombre === 'Ana Corregida Ficticia').id)).toHaveLength(1);
  verificarLimpio(e, { ignorar: [RUIDO] });
});
