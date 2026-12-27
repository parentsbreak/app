// Horarios que pasan la medianoche (26/12/2026). El caso real: un fijo de todos los días de 20:00 a 03:00. Dos
// fallas: "Editar horarios futuros" no lo aceptaba, y el aviso de doble reserva nunca saltaba con un horario así.
// Hoy en los tests = domingo 04/10/2026. Ana tiene el fijo de lunes y miércoles de 16 a 19 en Familia Prueba Uno y,
// el lunes 05/10, un sitting de 22:00 a 02:00 en Familia Prueba Tres (datos.js).
const path = require('path');
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio } = require('./support/app');
const { datosBase, sitting, ID } = require('./support/datos');

const LUNES = '2026-10-05';
const escrituras = (e, tabla, metodo) => e.escrituras.filter(w => w.tabla === tabla && w.metodo === metodo);
const poner = (page, id, hora) => page.evaluate(([i, h]) => setHoraSelect(i, h), [id, hora]);
const sinSittings = () => { const d = datosBase(); d.sittings_traslados = []; return d; };
const conFijo = (hi, hf) => { const d = sinSittings(); Object.assign(d.asignaciones[0], { hora_inicio: hi, hora_fin: hf }); return d; };
const aviso = page => page.locator('.confirmoverlay .confirmmsg');

async function abrirFijo(page, fecha = LUNES) {
  await irAModulo(page, 'agenda');
  await page.evaluate(async f => { agendaAncla = f; await cargarAgendaSolicitudes(); }, fecha);
  await esperarQuieta(page);
  await page.evaluate(([id, f]) => abrirModalSolicitud(`asig:${id}@${f}`), [ID.aFijo, fecha]);
  await expect(page.locator('#editmodal')).toBeVisible();
}
async function editarHorario(page, hi, hf) {
  await page.locator('#agenda-fija-edit-toggle').click();
  await page.fill('#agenda-fija-edit-desde', '2026-10-12');
  await poner(page, 'agenda-fija-edit-hi', hi);
  await poner(page, 'agenda-fija-edit-hf', hf);
}
const guardarHorario = page => page.locator('#editmodal button', { hasText: 'Guardar horario/días desde esa fecha' });

test.describe('editar el horario de un fijo', () => {
  test('de 20:00 a 03:00: pide la casilla y con ella se guarda', async ({ page }) => {
    const e = await abrirApp(page, { datos: sinSittings() });
    await abrirFijo(page);
    await expect(page.locator('#agenda-fija-edit-cruza')).not.toBeChecked();
    await editarHorario(page, '20:00', '03:00');
    await guardarHorario(page).click();
    await expect(page.locator('#agenda-fija-edit-warn')).toContainText('marcá "Termina al día siguiente"');
    expect(e.escrituras).toEqual([]);
    await page.locator('#agenda-fija-edit-cruza').check();
    await guardarHorario(page).dblclick(); // doble toque: un solo fijo nuevo
    await expect(page.locator('.toaststack .toast').last()).toContainText('de 20:00 a 03:00 del día siguiente');
    expect(escrituras(e, 'asignaciones', 'POST')).toHaveLength(1);
    expect(escrituras(e, 'asignaciones', 'POST')[0].cuerpo).toMatchObject({ dias: ['L', 'X'], hora_inicio: '20:00', hora_fin: '03:00', vigente_desde: '2026-10-12' });
    expect(escrituras(e, 'asignaciones', 'PATCH')[0].cuerpo).toEqual({ vigente_hasta: '2026-10-11' });
    verificarLimpio(e);
  });

  test('la casilla mal marcada (16 a 19) avisa y no guarda', async ({ page }) => {
    const e = await abrirApp(page, { datos: sinSittings() });
    await abrirFijo(page);
    await editarHorario(page, '16:00', '19:00');
    await page.locator('#agenda-fija-edit-cruza').check();
    await guardarHorario(page).click();
    await expect(page.locator('#agenda-fija-edit-warn')).toContainText('serían más de 24 horas');
    expect(e.escrituras).toEqual([]);
    verificarLimpio(e);
  });

  test('si la base falla, lo dice y no cierra', async ({ page }) => {
    const e = await abrirApp(page, { datos: sinSittings() });
    await abrirFijo(page);
    await editarHorario(page, '20:00', '03:00');
    await page.locator('#agenda-fija-edit-cruza').check();
    e.fallar = ({ tabla, metodo }) => (tabla === 'asignaciones' && metodo === 'POST' ? { status: 500, message: 'falla simulada' } : undefined);
    await guardarHorario(page).click();
    await expect(page.locator('#agenda-fija-edit-warn .warnbox')).toContainText('probá de nuevo y avisale a Diego si sigue pasando');
    await expect(page.locator('.toaststack .toast', { hasText: 'el fijo va de' })).toHaveCount(0);
    expect(escrituras(e, 'asignaciones', 'PATCH')).toEqual([]);
  });

  test('un fijo que ya cruza trae las casillas marcadas, y el día se registra con sus 7 horas', async ({ page }) => {
    const e = await abrirApp(page, { datos: conFijo('20:00:00', '03:00:00') });
    await abrirFijo(page);
    await expect(page.locator('#agenda-fija-edit-cruza')).toBeChecked();
    await expect(page.locator('#agenda-fija-cruza')).toBeChecked();
    await page.locator('#editmodal button', { hasText: 'Registrar sitting de este día' }).click();
    await expect(page.locator('#editmodal')).toHaveCount(0);
    // 7 h a $380 de cobro y $250 de pago
    expect([].concat(escrituras(e, 'sittings_traslados', 'POST')[0].cuerpo)[0]).toMatchObject({ termina_dia_siguiente: true, cobro_familia: 2660, pago_ninera: 1750 });
    verificarLimpio(e);
  });

  test('el reemplazo de un fijo que cruza también trae la casilla marcada', async ({ page }) => {
    const e = await abrirApp(page, { datos: conFijo('20:00:00', '03:00:00') });
    await abrirFijo(page);
    await page.evaluate(id => mostrarExcepcionAsignacionFija(id), `asig:${ID.aFijo}@${LUNES}`);
    await page.evaluate(id => mostrarReemplazoFijoHoy(id), `asig:${ID.aFijo}@${LUNES}`);
    await expect(page.locator('#agenda-fija-rcruza')).toBeChecked();
    verificarLimpio(e);
  });

  test('390 px: la casilla entra en la pantalla', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrirApp(page, { datos: sinSittings() });
    await abrirFijo(page);
    await editarHorario(page, '20:00', '03:00');
    await page.locator('#agenda-fija-edit-cruza').check();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    if (process.env.CAPTURAS) await page.screenshot({ path: path.join(process.env.CAPTURAS, 'fijo-medianoche-390.png') });
    verificarLimpio(e);
  });
});

test('ficha de la familia: un fijo de 20:00 a 03:00 se crea con la casilla', async ({ page }) => {
  const e = await abrirApp(page, { datos: sinSittings() });
  await irAModulo(page, 'familias');
  await page.evaluate(id => verFamilia(id), ID.fDos);
  await page.fill(`#asig-nombre-${ID.fDos}`, 'Carla Ejemplo');
  await page.locator(`#asig-dias-${ID.fDos} .daybtn`, { hasText: 'V' }).click();
  await poner(page, `asig-horaini-${ID.fDos}`, '20:00');
  await poner(page, `asig-horafin-${ID.fDos}`, '03:00');
  const asignar = page.locator('#editmodal button', { hasText: '+ Asignar niñera' });
  await asignar.click();
  await expect(page.locator('.toaststack .toast').last()).toContainText('marcá "Termina al día siguiente"');
  expect(e.escrituras).toEqual([]);
  await page.locator(`#asig-cruza-${ID.fDos}`).check();
  await asignar.click();
  await expect(page.locator('#editmodal .asigtable')).toContainText('Carla Ejemplo');
  expect(escrituras(e, 'asignaciones', 'POST')[0].cuerpo).toMatchObject({ dias: ['V'], hora_inicio: '20:00', hora_fin: '03:00' });
  verificarLimpio(e);
});

test.describe('aviso de doble reserva', () => {
  test('al editar el fijo a 20:00 a 03:00 avisa del sitting de 22:00 a 02:00; cancelar no guarda', async ({ page }) => {
    const e = await abrirApp(page);
    await abrirFijo(page, '2026-10-07'); // el miércoles: el lunes ya tiene su registro
    await editarHorario(page, '20:00', '03:00');
    await page.locator('#agenda-fija-edit-cruza').check();
    await guardarHorario(page).click();
    await expect(aviso(page)).toContainText('Ana Ficticia ya está comprometida con Familia Prueba Tres');
    await expect(aviso(page)).toContainText('de 22:00 a 02:00');
    await page.locator('.confirmoverlay button', { hasText: 'Cancelar' }).click();
    expect(e.escrituras).toEqual([]);
    verificarLimpio(e);
  });

  test('rangosSolapan contra la cuenta minuto a minuto (cada media hora, los tres días)', async ({ page }) => {
    await abrirApp(page);
    const malos = await page.evaluate(() => {
      const hhmm = m => `${String(Math.floor(m/60)).padStart(2, '0')}:${String(m%60).padStart(2, '0')}`;
      const ocupa = (i, f, dif) => { const s = new Set(); for (let m = i; ;) { s.add(m + dif*1440); m += 30; if (m % 1440 === f % 1440) break; } return s; };
      const mal = [];
      for (let i1 = 0; i1 < 1440; i1 += 90) for (let f1 = 0; f1 < 1440; f1 += 90)
        for (let i2 = 0; i2 < 1440; i2 += 120) for (let f2 = 30; f2 < 1440; f2 += 120)
          for (const dif of [-1, 0, 1]) {
            const a = ocupa(i1, f1, 0), b = ocupa(i2, f2, dif);
            const pisa = [...b].some(x => a.has(x));
            if (rangosSolapan(hhmm(i1), hhmm(f1), hhmm(i2), hhmm(f2), dif) !== pisa) mal.push([hhmm(i1), hhmm(f1), hhmm(i2), hhmm(f2), dif]);
          }
      return mal.slice(0, 5);
    });
    expect(malos).toEqual([]);
  });

  const CASOS = [
    ['el mismo día, 23 a 23:30', LUNES, '23:00', '23:30', null, 'Familia Prueba Uno'],
    ['la madrugada siguiente, 01 a 05', '2026-10-06', '01:00', '05:00', LUNES, 'Familia Prueba Uno'],
    ['la noche anterior hasta después de que empieza', '2026-10-04', '22:00', '20:30', LUNES, 'Familia Prueba Uno'],
    ['la madrugada siguiente, cuando ya terminó', '2026-10-06', '03:00', '05:00', null, null],
    ['el mismo día, antes de que empiece', LUNES, '16:00', '20:00', null, null],
    ['otro día', '2026-10-09', '23:00', '23:30', null, null],
  ];
  for (const [nombre, fecha, hi, hf, fechaChoque, familia] of CASOS) {
    test(`contra un fijo de 20:00 a 03:00 (lunes y miércoles): ${nombre}`, async ({ page }) => {
      const e = await abrirApp(page, { datos: conFijo('20:00:00', '03:00:00') });
      const db = await page.evaluate(a => chequearDobleReservaDB('Ana Ficticia', ...a), [fecha, hi, hf]);
      expect(db && { familia: db.familia_nombre, fecha: db.fecha ?? null }).toEqual(familia && { familia, fecha: fechaChoque });
      // Lo mismo con lo que ya está en la Agenda, sin ir a la base.
      await irAModulo(page, 'agenda');
      await page.evaluate(async () => { agendaAncla = '2026-10-04'; await cargarAgendaSolicitudes(); });
      const agenda = await page.evaluate(a => chequearDobleReservaAgenda('Ana Ficticia', ...a)?.familia_nombre ?? null, [fecha, hi, hf]);
      expect(agenda).toBe(familia);
      verificarLimpio(e);
    });
  }

  test('un fijo nuevo contra fijos y sittings de los días de al lado', async ({ page }) => {
    const d = conFijo('20:00:00', '03:00:00'); // Ana, lunes y miércoles
    d.sittings_traslados = [sitting('70000000-0000-4000-8000-000000000091', '2026-10-11', { ninera_id: ID.nCarla, ninera_nombre: 'Carla Ejemplo', familia_nombre: 'Familia Prueba Dos', hora_inicio: '01:00:00', hora_fin: '04:00:00' })];
    const e = await abrirApp(page, { datos: d });
    const choca = (n, ...a) => page.evaluate(([x, y]) => chequearFijoNuevoContraTodo(x, ...y).then(c => c && c.familia_nombre), [n, a]);
    expect(await choca('Ana Ficticia', ['M'], '02:00', '06:00')).toBe('Familia Prueba Uno'); // martes de madrugada
    expect(await choca('Ana Ficticia', ['D'], '22:00', '21:00')).toBe('Familia Prueba Uno'); // domingo que llega al lunes a las 21
    expect(await choca('Ana Ficticia', ['M'], '03:00', '06:00')).toBeNull();
    expect(await choca('Ana Ficticia', ['V'], '20:00', '03:00')).toBeNull();
    expect(await choca('Carla Ejemplo', ['S'], '20:00', '03:00')).toBe('Familia Prueba Dos'); // sábado contra el domingo a la 1
    expect(await choca('Carla Ejemplo', ['S'], '20:00', '01:00')).toBeNull();
    verificarLimpio(e);
  });

  test('un solo aviso con el día correcto cuando el choque es con el día anterior', async ({ page }) => {
    const e = await abrirApp(page, { datos: conFijo('20:00:00', '03:00:00') });
    await page.evaluate(async () => {
      const c = await chequearDobleReservaDB('Ana Ficticia', '2026-10-06', '01:00', '05:00');
      avisarSiDobleReserva(c && { fecha: '2026-10-06', ...c }, 'Ana Ficticia', 'Asignar igual');
    });
    await expect(aviso(page)).toContainText('lunes, 5 de octubre');
    verificarLimpio(e);
  });
});
