// CV automático de la niñera (01/11/2026): la pantalla "CV de [nombre]" (vista previa y las 7 líneas, precargadas
// desde la ficha), "Guardar y generar CV" (PNG de 1080×1920 a ninieras-fotos/cv/, cv_url, cv_generado_en,
// cv_datos y cv_generado_con), "Compartir" / "Descargar", el aviso de CV viejo, lo que nunca puede aparecer en el
// CV (teléfono, mail, zona, salud, cuenta, notas) y el CV en "Perfiles para la madre". Contra el simulador, con
// datos inventados: hoy es domingo 04/10/2026; Ana Ficticia nació el 10/03/2005 (21 años).
const { test, expect } = require('@playwright/test');
const { abrirApp, irAModulo, esperarQuieta, verificarLimpio, REF_PROD } = require('./support/app');
const { datosBase, datosEleccion, ID } = require('./support/datos');

const RUIDO = [/status of [45]\d\d/, /Failed to load resource|ERR_FAILED|Failed to fetch/, /\[Supabase\]/, /\[CV\]/];
const FOTOS = `https://${REF_PROD}.supabase.co/storage/v1/object/public/ninieras-fotos/`;
const FOTO = FOTOS + 'fotos/ana.jpg';
const SUBIDA = /^\/storage\/v1\/object\/ninieras-fotos\/cv\/[0-9a-f-]{36}\.png$/;
// Datos de la ficha que nunca pueden llegar al CV (lo ven las madres).
const PROHIBIDOS = ['098000001', '097000001', 'ana.ficticia', 'Pocitos', 'Asma', '0099887766', 'Nota interna', 'Comentario interno', 'Muestra'];

const modal = page => page.locator('#editmodal');
const estadoCv = page => page.locator('#cv-estado');
const botonGenerar = page => modal(page).locator('button', { hasText: 'Guardar y generar CV' });
const toasts = page => page.locator('.toaststack .toast');
const subidas = e => e.escrituras.filter(w => w.metodo === 'POST' && SUBIDA.test(w.tabla));
const borradosFotos = e => e.escrituras.filter(w => w.tabla === '/storage/v1/object/ninieras-fotos' && w.metodo === 'DELETE');
const parches = e => e.escrituras.filter(w => w.tabla === 'ninieras' && w.metodo === 'PATCH');
const ana = e => e.db.ninieras.find(n => n.id === ID.nAna);

function datosCv() {
  const d = datosBase();
  Object.assign(d.candidatas.find(c => c.id === ID.cIntake), {
    estado: 'contratada', fecha_nacimiento: '2005-03-10', universidad: 'Estudiante de Psicología', experiencia: 'Cuidó primos',
    cambia_panales: 'Si', idiomas: 'Inglés', primeros_auxilios: 'Curso de RCP.', capacitacion_extra: null,
    patologias: 'Asma leve inventada', mail: 'ana.ficticia@ejemplo.test', comentarios: 'Comentario interno inventado',
    notas_ficha: { experiencia: 'Dos años con mellizos' }, // lo corregido en la entrevista gana
  });
  Object.assign(d.ninieras.find(n => n.id === ID.nAna), { candidata_id: ID.cIntake, zona: 'Pocitos', notas: 'Nota interna inventada', foto: FOTO });
  return d;
}
// Lo que se dibuja en el lienzo del CV (cada vez que se vuelve a dibujar arranca de cero), lo que se comparte y
// lo que se descarga. compartir: true = el aparato puede compartir archivos; false = no tiene "Compartir".
async function espiar(page, { compartir = true } = {}) {
  await page.addInitScript(puede => {
    window.__cv = { textos: [], imagenes: [] };
    const P = CanvasRenderingContext2D.prototype;
    const delCv = ctx => ctx.canvas && ctx.canvas.id === 'cv-lienzo';
    const limpiar = P.clearRect;
    P.clearRect = function () { if (delCv(this)) window.__cv = { textos: [], imagenes: [] }; return limpiar.apply(this, arguments); };
    const texto = P.fillText;
    P.fillText = function (t, x, y) { if (delCv(this)) window.__cv.textos.push({ t, x, y, font: this.font }); return texto.apply(this, arguments); };
    const imagen = P.drawImage;
    P.drawImage = function (img) { if (delCv(this)) window.__cv.imagenes.push(img.src || ''); return imagen.apply(this, arguments); };
    window.__compartido = [];
    if (puede) {
      navigator.canShare = () => true;
      navigator.share = async d => { window.__compartido.push(d.files.map(f => ({ name: f.name, type: f.type, size: f.size }))); };
    } else {
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined });
      Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    }
  }, compartir);
}
async function abrirCv(page, opciones = {}) {
  await espiar(page, opciones);
  const e = await abrirApp(page, { datos: opciones.datos || datosCv(), ...(opciones.baseSinMigrar ? { baseSinMigrar: opciones.baseSinMigrar } : {}) });
  if (opciones.antes) opciones.antes(e);
  await irAModulo(page, 'ninieras');
  await page.locator('#ninieras-body .smallbtn', { hasText: /^CV$/ }).first().click();
  await expect(modal(page).locator('h2')).toHaveText('CV de Ana Ficticia');
  await expect(estadoCv(page)).not.toContainText('Dibujando');
  return e;
}
const dibujado = page => page.evaluate(() => window.__cv);
const campo = (page, key) => page.locator('#cv-' + key);
// El PNG subido (dentro del multipart de supabase-js): ancho y alto del encabezado IHDR.
function medidasPng(bytes) {
  const i = bytes.indexOf(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (i < 0) return null;
  return { ancho: bytes.readUInt32BE(i + 16), alto: bytes.readUInt32BE(i + 20) };
}

test.describe('Pantalla "CV de [nombre]"', () => {
  test('se abre desde la lista y la ficha, precargada desde la ficha, con la edad calculada y sin datos internos', async ({ page }) => {
    const e = await abrirCv(page);
    await expect(estadoCv(page)).toHaveText('Así va a quedar.');
    await expect(modal(page)).toContainText('Precargado con la ficha');
    // Con fecha de nacimiento, la edad sale sola y no se edita.
    await expect(campo(page, 'edad')).toHaveCount(0);
    await expect(modal(page).locator('.cv-fija')).toContainText('21 años');
    await expect(campo(page, 'estudios')).toHaveValue('Estudiante de Psicología');
    await expect(campo(page, 'experiencia')).toHaveValue('Dos años con mellizos');
    await expect(campo(page, 'panales')).toHaveValue('Cambia pañales');
    await expect(campo(page, 'idiomas')).toHaveValue('Inglés');
    await expect(campo(page, 'certificaciones')).toHaveValue('Curso de RCP');
    await expect(campo(page, 'diferenciales')).toHaveValue('');
    const d = await dibujado(page);
    expect(d.imagenes).toEqual([expect.stringContaining('img/cv/fondo-cv.png'), FOTO]);
    // El nombre va letra por letra (las letras juntadas), en uno o dos renglones.
    const nombre = d.textos.filter(t => t.font.includes('League Spartan'));
    const renglones = [...new Set(nombre.map(t => t.y))].map(y => nombre.filter(t => t.y === y).map(t => t.t).join(''));
    expect(renglones.join(' ')).toBe('ANA FICTICIA');
    expect(nombre[0].font).toBe('800 97px "CV League Spartan"');
    // Cada letra a la derecha de la anterior, un poco más junta que el ancho de la letra sola.
    expect(nombre.slice(1, 3).every((t, i) => t.x > nombre[i].x)).toBe(true);
    expect(d.textos.filter(t => t.font.includes('Arimo')).map(t => t.t).join(' '))
      .toBe('21 años Estudiante de Psicología Dos años con mellizos Cambia pañales Inglés Curso de RCP');
    const visible = await modal(page).textContent();
    for (const p of PROHIBIDOS) expect(visible).not.toContain(p);
    // Abrirla no escribe nada.
    expect(e.escrituras.filter(w => !w.tabla.startsWith('/auth/'))).toEqual([]);
    // Desde la ficha: el botón de la fila "CV" abre la misma pantalla.
    await page.evaluate(() => cerrarModal());
    await page.evaluate(id => verNinera(id), ID.nAna);
    await modal(page).locator('.fichadl button', { hasText: 'Generar el CV' }).click();
    await expect(modal(page).locator('h2')).toHaveText('CV de Ana Ficticia');
    verificarLimpio(e);
  });

  test('pañales "No", primeros auxilios "no", sin fecha de nacimiento y edad vieja: la precarga deja vacías y la edad a mano', async ({ page }) => {
    const d = datosCv();
    Object.assign(d.candidatas.find(c => c.id === ID.cIntake), { fecha_nacimiento: null, edad: '22', cambia_panales: 'No', primeros_auxilios: 'no', capacitacion_extra: 'Taller de juegos inventado' });
    const e = await abrirCv(page, { datos: d });
    await expect(campo(page, 'edad')).toHaveValue('22 años');
    await expect(campo(page, 'panales')).toHaveValue('');
    await expect(campo(page, 'certificaciones')).toHaveValue('Taller de juegos inventado');
    verificarLimpio(e);
  });

  test('lo que se escribe se dibuja enseguida; una línea vacía no va y no deja hueco', async ({ page }) => {
    const e = await abrirCv(page);
    await campo(page, 'idiomas').fill('');
    await campo(page, 'diferenciales').fill('Le encanta leer cuentos');
    await expect.poll(async () => (await dibujado(page)).textos.map(t => t.t).join(' ')).toContain('Le encanta leer cuentos');
    const datos = (await dibujado(page)).textos.filter(t => t.font.includes('Arimo'));
    expect(datos.map(t => t.t).join(' ')).not.toContain('Inglés');
    // Renglones seguidos: siempre la misma distancia entre bases, sin saltos.
    const pasos = datos.slice(1).map((t, i) => Math.round(t.y - datos[i].y));
    expect(new Set(pasos).size).toBe(1);
    verificarLimpio(e);
  });

  test('tamaño de la letra: 7 líneas a 74,5 px; 3 líneas cortas crecen; el CV de referencia (6 que llenan) queda en 74,5', async ({ page }) => {
    const d = datosCv();
    d.ninieras.find(n => n.id === ID.nAna).cv_datos = { estudios: 'Psicología', experiencia: 'Dos años', panales: '', idiomas: '', certificaciones: '', diferenciales: '' };
    const e = await abrirCv(page, { datos: d });
    // El tamaño de la letra de los datos (Chrome escribe el peso 700 como "bold").
    const fuente = async () => (await dibujado(page)).textos.find(t => t.font.includes('Arimo')).font.match(/([\d.]+)px/)[1];
    expect(await fuente()).toBe('111.8'); // 3 líneas (edad, estudios, experiencia): +50%
    await campo(page, 'panales').fill('Cambia pañales');
    await campo(page, 'idiomas').fill('Inglés');
    await campo(page, 'certificaciones').fill('RCP');
    await campo(page, 'diferenciales').fill('Cocina');
    await expect.poll(fuente).toBe('74.5'); // 7 líneas
    // Seis líneas largas como las del CV de referencia: ya llenan la tarjeta y no crecen.
    await campo(page, 'estudios').fill('Estudiante de Medicina en la universidad');
    await campo(page, 'experiencia').fill('Experiencia previa cuidando niños de entre 1-10 años');
    await campo(page, 'idiomas').fill('Habla Inglés');
    await campo(page, 'certificaciones').fill('Realizó un curso de RCP y tres de primeros auxilios');
    await campo(page, 'diferenciales').fill('');
    await expect.poll(async () => (await dibujado(page)).textos.map(t => t.t).join(' ')).toContain('primeros auxilios');
    expect(await fuente()).toBe('74.5');
    verificarLimpio(e);
  });

  test('nombre largo: se achica desde 97 px hasta entrar en dos renglones; una palabra que no entra ni chica avisa', async ({ page }) => {
    const d = datosCv();
    d.ninieras.find(n => n.id === ID.nAna).nombre = 'Ana Ficticia Inventadísima';
    await espiar(page);
    const e = await abrirApp(page, { datos: d });
    await irAModulo(page, 'ninieras');
    await page.evaluate(id => abrirCvNinera(id), ID.nAna);
    await expect(estadoCv(page)).toHaveText('Así va a quedar.');
    const nombre = (await dibujado(page)).textos.filter(t => t.font.includes('League Spartan'));
    expect(new Set(nombre.map(t => t.y)).size).toBe(2);
    expect(Number(nombre[0].font.match(/([\d.]+)px/)[1])).toBeLessThan(97);
    await page.evaluate(() => cerrarModal());
    await page.evaluate(id => { nineraPorId(id).nombre = 'Anaanaanaanaanaanaanaana Ficticia'; abrirCvNinera(id); }, ID.nAna);
    await expect(estadoCv(page)).toHaveText('El nombre no entra en dos renglones: acortalo desde Editar.');
    verificarLimpio(e);
  });

  test('sin foto no se dibuja el círculo', async ({ page }) => {
    const d = datosCv();
    d.ninieras.find(n => n.id === ID.nAna).foto = '';
    const e = await abrirCv(page, { datos: d });
    await expect(estadoCv(page)).toHaveText('Así va a quedar.');
    expect((await dibujado(page)).imagenes).toEqual([expect.stringContaining('img/cv/fondo-cv.png')]);
    verificarLimpio(e);
  });

  test('foto que existe pero no carga: aviso y nada se sube', async ({ page }) => {
    const e = await abrirCv(page, { antes: e => { e.fallar = ({ tabla, metodo }) => metodo === 'GET' && tabla.includes('/fotos/ana.jpg') ? { status: 500 } : null; } });
    await expect(estadoCv(page)).toHaveText('No se pudo cargar la foto de Ana Ficticia. Revisá tu conexión o volvé a subirla desde Editar.');
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toContainText('No se pudo cargar la foto');
    expect(subidas(e)).toEqual([]);
    expect(parches(e)).toEqual([]);
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('escape: un nombre y unas líneas tramposas se muestran como texto y no ejecutan nada', async ({ page }) => {
    const d = datosCv();
    const trampa = `"><img src=x onerror="window.__xss=1">'); window.__xss=2; ('`;
    Object.assign(d.ninieras.find(n => n.id === ID.nAna), { nombre: 'Ana <b>' + trampa, cv_datos: { estudios: trampa, experiencia: '</textarea><script>window.__xss=3</script>' } });
    await espiar(page);
    const e = await abrirApp(page, { datos: d });
    await irAModulo(page, 'ninieras');
    await page.evaluate(id => abrirCvNinera(id), ID.nAna);
    await expect(estadoCv(page)).not.toContainText('Dibujando');
    await expect(modal(page).locator('h2')).toHaveText('CV de Ana <b>' + trampa);
    await expect(campo(page, 'estudios')).toHaveValue(trampa);
    await expect(campo(page, 'experiencia')).toHaveValue('</textarea><script>window.__xss=3</script>');
    await campo(page, 'idiomas').fill('Inglés');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    verificarLimpio(e);
  });

  test('cerrar con cambios sin guardar pregunta antes', async ({ page }) => {
    const e = await abrirCv(page);
    await campo(page, 'diferenciales').fill('Algo nuevo');
    await modal(page).locator('.modal-close').click();
    await expect(page.locator('.confirmoverlay:not(#editmodal)')).toContainText('Tenés cambios sin guardar');
    verificarLimpio(e);
  });

  test('390 px: vista previa arriba, campos debajo, sin scroll de costado', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const e = await abrirCv(page);
    const lienzo = await page.locator('#cv-lienzo').boundingBox();
    const primero = await campo(page, 'estudios').boundingBox();
    expect(lienzo.y).toBeLessThan(primero.y);
    expect(lienzo.width).toBeLessThanOrEqual(230);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.screenshot({ path: test.info().outputPath('cv-390.png'), animations: 'disabled' });
    verificarLimpio(e);
  });

  test('1280 px: vista previa al costado de los campos', async ({ page }) => {
    const e = await abrirCv(page);
    const lienzo = await page.locator('#cv-lienzo').boundingBox();
    const primero = await campo(page, 'estudios').boundingBox();
    expect(lienzo.x + lienzo.width).toBeLessThanOrEqual(primero.x);
    await page.screenshot({ path: test.info().outputPath('cv-1280.png'), animations: 'disabled' });
    verificarLimpio(e);
  });
});

test.describe('"Guardar y generar CV"', () => {
  test('sube el PNG de 1080×1920 con nombre al azar, guarda link, fecha, líneas y con qué se dibujó, y queda para compartir', async ({ page }) => {
    const e = await abrirCv(page);
    await campo(page, 'diferenciales').fill('Le encanta leer cuentos');
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toHaveText('CV listo.');
    expect(subidas(e)).toHaveLength(1);
    expect(medidasPng(subidas(e)[0].bytes)).toEqual({ ancho: 1080, alto: 1920 });
    const url = `https://${REF_PROD}.supabase.co/storage/v1/object/public/ninieras-fotos/${subidas(e)[0].tabla.split('/ninieras-fotos/')[1]}`;
    expect(parches(e)).toHaveLength(1);
    const lineas = ['21 años', 'Estudiante de Psicología', 'Dos años con mellizos', 'Cambia pañales', 'Inglés', 'Curso de RCP', 'Le encanta leer cuentos'];
    expect(parches(e)[0].cuerpo).toEqual({
      // Con fecha de nacimiento, la edad no se guarda: se calcula al dibujar.
      cv_datos: { estudios: 'Estudiante de Psicología', experiencia: 'Dos años con mellizos', panales: 'Cambia pañales', idiomas: 'Inglés', certificaciones: 'Curso de RCP', diferenciales: 'Le encanta leer cuentos' },
      cv_url: url, cv_generado_en: '2026-10-04',
      cv_generado_con: { nombre: 'Ana Ficticia', foto: FOTO, lineas },
    });
    expect(parches(e)[0].params).toMatchObject({ id: 'eq.' + ID.nAna });
    // Nunca un dato interno en lo que se guarda ni en lo dibujado.
    const guardado = JSON.stringify(parches(e)[0].cuerpo);
    const dibujo = (await dibujado(page)).textos.map(t => t.t).join(' ');
    for (const p of PROHIBIDOS) { expect(guardado).not.toContain(p); expect(dibujo).not.toContain(p); }
    // La misma pantalla, ahora con el CV listo para compartir.
    await expect(modal(page)).toContainText('CV generado el 04/10/2026.');
    await expect(modal(page).locator('.cv-viejo')).toHaveCount(0);
    const compartir = page.locator('#cv-compartir');
    await expect(compartir).toHaveText('Compartir');
    await compartir.click();
    await expect.poll(() => page.evaluate(() => window.__compartido)).toEqual([[{ name: 'CV Ana Ficticia.png', type: 'image/png', size: expect.any(Number) }]]);
    // La ficha muestra "Ver el CV" y la lista no marca nada.
    await page.evaluate(() => cerrarModal());
    await page.evaluate(id => verNinera(id), ID.nAna);
    await expect(modal(page).locator('.fichadl button', { hasText: 'Ver el CV' })).toBeVisible();
    await expect(modal(page).locator('.cv-viejo')).toHaveCount(0);
    verificarLimpio(e);
  });

  test('sin "Compartir" en el aparato: "Descargar" baja el archivo', async ({ page }) => {
    const d = datosCv();
    Object.assign(d.ninieras.find(n => n.id === ID.nAna), {
      cv_url: FOTOS + 'cv/00000000-0000-4000-8000-0000000000aa.png', cv_generado_en: '2026-10-01',
      cv_datos: { estudios: 'Psicología' }, cv_generado_con: { nombre: 'Ana Ficticia', foto: FOTO, lineas: ['21 años', 'Psicología'] },
    });
    const e = await abrirCv(page, { datos: d, compartir: false });
    await expect(modal(page)).toContainText('CV generado el 01/10/2026.');
    const boton = page.locator('#cv-compartir');
    await expect(boton).toHaveText('Descargar');
    const [descarga] = await Promise.all([page.waitForEvent('download'), boton.click()]);
    expect(descarga.suggestedFilename()).toBe('CV Ana Ficticia.png');
    verificarLimpio(e);
  });

  test('volver a generar borra el CV anterior del bucket', async ({ page }) => {
    const d = datosCv();
    const anterior = 'cv/00000000-0000-4000-8000-0000000000aa.png';
    Object.assign(d.ninieras.find(n => n.id === ID.nAna), {
      cv_url: FOTOS + anterior, cv_generado_en: '2026-10-01',
      cv_datos: { estudios: 'Psicología' }, cv_generado_con: { nombre: 'Ana Ficticia', foto: FOTO, lineas: ['21 años', 'Psicología'] },
    });
    const e = await abrirCv(page, { datos: d });
    await expect(campo(page, 'estudios')).toHaveValue('Psicología'); // lo guardado, no la precarga
    await campo(page, 'experiencia').fill('Dos años');
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toHaveText('CV listo.');
    expect(borradosFotos(e).map(w => JSON.parse(w.cuerpo))).toEqual([{ prefixes: [anterior] }]);
    expect(ana(e).cv_url).not.toContain(anterior);
    verificarLimpio(e);
  });

  test('doble toque: una sola subida y un solo guardado', async ({ page }) => {
    const e = await abrirCv(page);
    e.demoraEscrituras = 400;
    await botonGenerar(page).dblclick();
    await expect(toasts(page).last()).toHaveText('CV listo.');
    expect(subidas(e)).toHaveLength(1);
    expect(parches(e)).toHaveLength(1);
    verificarLimpio(e);
  });

  test('falla la subida: aviso, no se guarda nada y lo escrito queda', async ({ page }) => {
    const e = await abrirCv(page);
    await campo(page, 'diferenciales').fill('Le encanta leer cuentos');
    e.fallar = ({ tabla, metodo }) => metodo === 'POST' && tabla.includes('/ninieras-fotos/cv/') ? 'red' : null;
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toContainText('No se pudo subir el CV');
    await expect(toasts(page).last()).toContainText('No se guardó nada.');
    expect(parches(e)).toEqual([]);
    await expect(campo(page, 'diferenciales')).toHaveValue('Le encanta leer cuentos');
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('falla guardar en la base: se borra la imagen subida, aviso y no queda como generado', async ({ page }) => {
    const e = await abrirCv(page);
    e.fallar = ({ tabla, metodo }) => tabla === 'ninieras' && metodo === 'PATCH' ? { status: 500, message: 'se cayó' } : null;
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toContainText('No se pudo guardar el CV: probá de nuevo y avisale a Diego si sigue pasando. No se guardó nada.');
    expect(subidas(e)).toHaveLength(1);
    const subida = subidas(e)[0].tabla.split('/ninieras-fotos/')[1];
    expect(borradosFotos(e).map(w => JSON.parse(w.cuerpo))).toEqual([{ prefixes: [subida] }]);
    expect(ana(e).cv_url).toBeNull();
    await expect(page.locator('#cv-compartir')).toHaveCount(0);
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('base sin la migración del CV: la pantalla anda con la precarga y al generar avisa que falta actualizar la base', async ({ page }) => {
    const e = await abrirCv(page, { baseSinMigrar: 'cv' });
    await expect(campo(page, 'estudios')).toHaveValue('Estudiante de Psicología');
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toHaveText('Falta actualizar la base para el CV nuevo: avisale a Diego. No se guardó nada.');
    expect(borradosFotos(e)).toHaveLength(1);
    expect(ana(e).cv_url).toBeNull();
    verificarLimpio(e, { ignorar: RUIDO });
  });
});

// 29/12/2026: recortada al centro, a varias fotos verticales les cortaba la cabeza.
test.describe('"Acomodar la foto"', () => {
  const acomodar = async page => {
    await modal(page).locator('button', { hasText: 'Acomodar la foto' }).click();
    await expect(page.locator('#cv-encuadre[data-listo]')).toBeVisible();
    return page.locator('.cv-recorte');
  };
  const arrastrar = async (page, dx, dy) => {
    const c = await page.locator('.cv-recorte').boundingBox();
    const x = c.x + c.width / 2, y = c.y + c.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 5 }); await page.mouse.up();
  };
  // Una foto vertical de 100×200: arriba roja, abajo azul. Centrada, el círculo muestra mitad y mitad.
  const vertical = async page => Buffer.from(await page.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 100, height: 200 }), x = c.getContext('2d');
    x.fillStyle = '#f00'; x.fillRect(0, 0, 100, 100); x.fillStyle = '#00f'; x.fillRect(0, 100, 100, 100);
    return c.toDataURL('image/png').split(',')[1];
  }), 'base64');
  const abrir = async (page, extra = {}, opciones = {}) => {
    const d = datosCv();
    Object.assign(d.ninieras.find(n => n.id === ID.nAna), extra);
    await page.goto('about:blank');
    const imagen = await vertical(page);
    return abrirCv(page, { datos: d, ...opciones, antes: e => { e.imagenStorage = imagen; opciones.antes?.(e); } });
  };
  // El color en el centro del círculo, un poco abajo (y = 64 + 189 + 60).
  const color = page => page.locator('#cv-lienzo').evaluate(c => [...c.getContext('2d').getImageData(792, 313, 1, 1).data].slice(0, 3));

  test('se arrastra hasta la cabeza, se ve en el CV y se guarda; al reabrir sigue igual', async ({ page }) => {
    const e = await abrir(page);
    expect(await color(page)).toEqual([0, 0, 255]);
    await acomodar(page);
    await arrastrar(page, 0, 250);
    await modal(page).locator('button', { hasText: 'Listo' }).click();
    await expect.poll(() => color(page)).toEqual([255, 0, 0]);
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toHaveText('CV listo.');
    expect(parches(e)[0].cuerpo.cv_datos.encuadre).toEqual({ foto: FOTO, x: 0, y: 0, lado: 1 });
    expect(parches(e)[0].cuerpo.foto).toBeUndefined(); // la foto de la ficha no se toca
    await expect(modal(page).locator('.cv-viejo')).toHaveCount(0);
    await expect.poll(() => color(page)).toEqual([255, 0, 0]);
    // Abrir y cerrar sin mover no la cambia.
    await acomodar(page);
    await modal(page).locator('button', { hasText: 'Listo' }).click();
    await expect.poll(() => color(page)).toEqual([255, 0, 0]);
    verificarLimpio(e);
  });

  test('se agranda con la barra; "Centrar" vuelve a como estaba y no guarda encuadre', async ({ page }) => {
    const e = await abrir(page);
    await acomodar(page);
    await page.locator('.cv-zoom input').fill('2');
    expect((await page.evaluate(() => encuadreCv)).lado).toBeCloseTo(0.5, 2);
    await arrastrar(page, 0, 600);
    await modal(page).locator('button', { hasText: 'Listo' }).click();
    await expect.poll(() => color(page)).toEqual([255, 0, 0]);
    await acomodar(page);
    await expect(page.locator('.cv-zoom input')).toHaveValue('2');
    await modal(page).locator('button', { hasText: 'Centrar' }).click();
    await expect.poll(() => color(page)).toEqual([0, 0, 255]);
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toHaveText('CV listo.');
    expect(parches(e)[0].cuerpo.cv_datos).not.toHaveProperty('encuadre');
    verificarLimpio(e);
  });

  test('mover la foto cuenta como cambio sin guardar', async ({ page }) => {
    const e = await abrir(page);
    await acomodar(page);
    await arrastrar(page, 0, 40);
    await modal(page).locator('.modal-close').click();
    await expect(page.locator('.confirmoverlay:not(#editmodal)')).toContainText('Tenés cambios sin guardar');
    verificarLimpio(e);
  });

  test('un encuadre de otra foto no se usa; sin foto no hay botón', async ({ page }) => {
    const e = await abrir(page, { cv_datos: { estudios: 'Psicología', encuadre: { foto: FOTOS + 'fotos/vieja.jpg', x: 0, y: 0, lado: 1 } } });
    expect(await color(page)).toEqual([0, 0, 255]);
    await page.evaluate(id => { nineraPorId(id).foto = ''; return abrirCvNinera(id); }, ID.nAna);
    await expect(modal(page).locator('button', { hasText: 'Acomodar la foto' })).toHaveCount(0);
    verificarLimpio(e);
  });

  test('si no carga el componente avisa, y se puede reintentar', async ({ page }) => {
    const e = await abrir(page);
    await page.route('**/vendor/cropper-*.min.js', r => r.abort());
    await modal(page).locator('button', { hasText: 'Acomodar la foto' }).click();
    await expect(toasts(page).last()).toHaveText('No se pudo abrir la foto. Revisá tu conexión y probá de nuevo.');
    await page.unroute('**/vendor/cropper-*.min.js');
    await acomodar(page);
    verificarLimpio(e, { ignorar: RUIDO });
  });

  for (const ancho of [375, 390, 768, 1280]) test(`${ancho} px: entra sin deslizar al costado`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    const e = await abrir(page);
    await acomodar(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
    await page.screenshot({ path: test.info().outputPath(`encuadre-${ancho}.png`), animations: 'disabled' });
    verificarLimpio(e);
  });
});

// 29/12/2026 (Paulina): "Ningun otro / no" salía impreso en el CV.
test.describe('Respuestas sin contenido', () => {
  test('qué se saca y qué queda', async ({ page }) => {
    const e = await abrirApp(page, { datos: datosCv() });
    await irAModulo(page, 'ninieras');
    const vacias = ['Ningun otro / no', 'Ningún otro / No', 'Ninguno.', 'ninguna', 'No', 'no, ninguno', 'Nada', 'No tengo', 'No tengo experiencia', '-', '--', 'n/a', 'N/A', 'Otra / No', 'Si', 'ninguno/no', '.', '', null, 'No por el momento', 'Por el momento no', 'Ninguno (por ahora)', 'No, gracias', 'No cuento con experiencia', 'Sin experiencia previa', 'n/c', 'S/D'];
    expect(await page.evaluate(v => v.map(t => contenidoCv(t)), vacias)).toEqual(vacias.map(() => ''));
    const quedan = {
      'Portugués / No': 'Portugués',
      'Portugués / No\nPadre habla solo portugués': 'Portugués / Padre habla solo portugués',
      'Ingles/No': 'Ingles',
      // Recortar el "No" de adelante daría vuelta lo que dijo.
      'Inglés / No Hablo francés': 'Inglés / No Hablo francés',
      'Liceo\nNo Terminado': 'Liceo No Terminado',
      'UCU/Medicina': 'UCU/Medicina',
      'Estudio, no trabajo': 'Estudio, no trabajo',
      'Inglés / CAE': 'Inglés / CAE',
      'UCU / Medicina': 'UCU / Medicina',
      'Otra / Magisterio': 'Magisterio',
      '1-10 años': '1-10 años',
      'No tengo problema con perros': 'No tengo problema con perros',
      'No fuma': 'No fuma',
      'No tengo experiencia formal, pero cuido de hermanas y primos.': 'No tengo experiencia formal, pero cuido de hermanas y primos.',
      'No estoy estudiando pero comienzo en octubre': 'No estoy estudiando pero comienzo en octubre',
      'Nada muy bien y enseña natación': 'Nada muy bien y enseña natación',
      'Sin horarios fijos': 'Sin horarios fijos',
      'Noruego': 'Noruego',
      'Dos años\ncon mellizos': 'Dos años con mellizos',
    };
    expect(await page.evaluate(v => v.map(t => contenidoCv(t)), Object.keys(quedan))).toEqual(Object.values(quedan));
    verificarLimpio(e);
  });

  test('"Sí" con tilde vale igual que "Si"', async ({ page }) => {
    const d = datosCv();
    Object.assign(d.candidatas.find(c => c.id === ID.cIntake), { cambia_panales: 'Sí', primeros_auxilios: 'Sí' });
    const e = await abrirCv(page, { datos: d });
    await expect(campo(page, 'panales')).toHaveValue('Cambia pañales');
    await expect(campo(page, 'certificaciones')).toHaveValue('Hizo un curso de primeros auxilios');
    verificarLimpio(e);
  });

  test('en la precarga y al escribir: no se dibuja ni se guarda, en ninguna línea', async ({ page }) => {
    const d = datosCv();
    Object.assign(d.candidatas.find(c => c.id === ID.cIntake), { idiomas: 'Ningún otro / No', universidad: 'Ninguno.', primeros_auxilios: 'No', capacitacion_extra: 'Nada' });
    const e = await abrirCv(page, { datos: d });
    for (const k of ['idiomas', 'estudios', 'certificaciones']) await expect(campo(page, k)).toHaveValue('');
    await campo(page, 'diferenciales').fill('ninguno');
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toHaveText('CV listo.');
    expect(parches(e)[0].cuerpo.cv_generado_con.lineas).toEqual(['21 años', 'Dos años con mellizos', 'Cambia pañales']);
    expect(parches(e)[0].cuerpo.cv_datos.diferenciales).toBe('');
    verificarLimpio(e);
  });

  test('un CV ya generado con "Ningun otro / no": queda viejo, no se comparte, y al generarlo sale sin eso', async ({ page }) => {
    const d = datosCv();
    Object.assign(d.ninieras.find(n => n.id === ID.nAna), {
      cv_url: FOTOS + 'cv/00000000-0000-4000-8000-0000000000aa.png', cv_generado_en: '2026-10-01', cv_datos: { estudios: 'Psicología', idiomas: 'Ningun otro / no' },
      cv_generado_con: { nombre: 'Ana Ficticia', foto: FOTO, lineas: ['21 años', 'Psicología', 'Ningun otro / no'] },
    });
    const e = await abrirCv(page, { datos: d });
    await expect(modal(page).locator('.cv-viejo')).toBeVisible();
    await expect(page.locator('#cv-compartir')).toHaveCount(0);
    await expect(campo(page, 'idiomas')).toHaveValue('');
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toHaveText('CV listo.');
    expect(parches(e)[0].cuerpo.cv_generado_con.lineas).toEqual(['21 años', 'Psicología']);
    await expect(modal(page).locator('.cv-viejo')).toHaveCount(0);
    verificarLimpio(e);
  });
});

// 29/12/2026 (Paulina): "no hay que cortar, que ocupe las páginas que sea necesario".
test.describe('CV en más de una página', () => {
  const LARGO = 'Encargada de grupos inventados en un centro educativo ficticio de primera infancia. ';
  // Los textos que se dibujan en cada lienzo, sin las letras del nombre.
  const espiarPaginas = page => page.addInitScript(() => {
    const P = CanvasRenderingContext2D.prototype, limpiar = P.clearRect, texto = P.fillText;
    P.clearRect = function () { this.canvas.__textos = []; return limpiar.apply(this, arguments); };
    P.fillText = function (t, x, y) { if (this.font.includes('Arimo')) this.canvas.__textos?.push({ t, y, font: this.font }); return texto.apply(this, arguments); };
  });
  const paginas = page => page.locator('.cv-vista canvas').evaluateAll(cs => cs.map(c => c.__textos));
  const abrirLargo = async (page, veces = 5, opciones = {}) => {
    const d = opciones.datos || datosCv();
    d.ninieras.find(n => n.id === ID.nAna).cv_datos = { estudios: 'Psicología', experiencia: LARGO.repeat(veces), idiomas: 'Inglés' };
    await espiarPaginas(page);
    return abrirCv(page, { ...opciones, datos: d });
  };

  test('lo que no entra sigue en otra página, sin perder nada; "Siguiente" la muestra', async ({ page }) => {
    const e = await abrirLargo(page);
    await expect(estadoCv(page)).toHaveText('Así va a quedar, en 2 páginas.');
    const ps = await paginas(page);
    expect(ps).toHaveLength(2);
    expect(ps.flat().map(t => t.t).join(' ')).toBe(`21 años Psicología ${LARGO.repeat(5).trim()} Inglés`);
    for (const p of ps) expect(Math.max(...p.map(t => t.y))).toBeLessThanOrEqual(1700); // no pisa la nube
    expect(new Set(ps.flat().map(t => t.font)).size).toBe(1);
    const lienzos = page.locator('.cv-vista canvas');
    await expect(lienzos.nth(0)).toBeVisible();
    await expect(lienzos.nth(1)).toBeHidden();
    await expect(page.locator('#cv-paginas')).toContainText('1 de 2');
    await page.locator('#cv-paginas button', { hasText: 'Siguiente' }).click();
    await expect(lienzos.nth(0)).toBeHidden();
    await expect(lienzos.nth(1)).toBeVisible();
    // Al acortar vuelve a una sola, igual que siempre.
    await campo(page, 'experiencia').fill('Dos años');
    await expect(estadoCv(page)).toHaveText('Así va a quedar.');
    await expect(lienzos).toHaveCount(1);
    await expect(lienzos.first()).toBeVisible();
    await expect(page.locator('#cv-paginas')).toBeHidden();
    verificarLimpio(e);
  });

  test('muy largo: las páginas que hagan falta', async ({ page }) => {
    const e = await abrirLargo(page, 60);
    const ps = await paginas(page);
    expect(ps.length).toBeGreaterThan(10);
    expect(ps.flat().map(t => t.t).join(' ')).toBe(`21 años Psicología ${LARGO.repeat(60).trim()} Inglés`);
    verificarLimpio(e);
  });

  test('generar sube una imagen por página y "Compartir" las manda todas; al regenerar se borran las anteriores', async ({ page }) => {
    const e = await abrirLargo(page);
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toHaveText('CV listo.');
    expect(subidas(e)).toHaveLength(2);
    for (const s of subidas(e)) expect(medidasPng(s.bytes)).toEqual({ ancho: 1080, alto: 1920 });
    const links = subidas(e).map(s => FOTOS + s.tabla.split('/ninieras-fotos/')[1]);
    const { cv_url, cv_generado_con } = parches(e)[0].cuerpo;
    expect([cv_url, ...cv_generado_con.paginas].sort()).toEqual([...links].sort());
    await expect(modal(page).locator('.cv-viejo')).toHaveCount(0);
    await expect(modal(page).locator('#cv-listo a')).toHaveText(['Ver página 1', 'Ver página 2']);
    // Los botones de abajo de la vista previa entran sin deslizar (1280×900).
    const abajo = await modal(page).locator('#cv-listo a').last().evaluate(a => a.getBoundingClientRect().bottom - document.querySelector('#editmodal .confirmbox').getBoundingClientRect().bottom);
    expect(abajo).toBeLessThanOrEqual(0);
    await page.locator('#cv-compartir').click();
    await expect.poll(() => page.evaluate(() => window.__compartido.map(l => l.map(f => f.name)))).toEqual([['CV Ana Ficticia 1.png', 'CV Ana Ficticia 2.png']]);
    await campo(page, 'experiencia').fill('Dos años');
    await botonGenerar(page).click();
    await expect.poll(() => parches(e).length).toBe(2);
    await expect.poll(() => borradosFotos(e).length).toBe(1);
    expect(JSON.parse(borradosFotos(e)[0].cuerpo).prefixes.map(p => FOTOS + p).sort()).toEqual([...links].sort());
    expect(parches(e)[1].cuerpo.cv_generado_con).not.toHaveProperty('paginas');
    verificarLimpio(e);
  });

  test('si falla subir una página, se borra la otra y no se guarda nada', async ({ page }) => {
    const e = await abrirLargo(page);
    let n = 0;
    e.fallar = ({ tabla, metodo }) => metodo === 'POST' && tabla.includes('/ninieras-fotos/cv/') && ++n === 2 ? 'red' : null;
    await botonGenerar(page).click();
    await expect(toasts(page).last()).toContainText('No se guardó nada.');
    expect(parches(e)).toEqual([]);
    expect(borradosFotos(e)).toHaveLength(1);
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('ya generado: al abrir se bajan todas las páginas; sin "Compartir", "Descargar" las baja', async ({ page }) => {
    const d = datosCv();
    const e = await abrirLargo(page, 5, { datos: d, compartir: false, antes: e => {
      const n = ana(e);
      Object.assign(n, { cv_url: FOTOS + 'cv/00000000-0000-4000-8000-0000000000aa.png', cv_generado_en: '2026-10-01',
        cv_generado_con: { nombre: n.nombre, foto: FOTO, lineas: ['21 años', 'Psicología', LARGO.repeat(5).trim(), 'Inglés'], paginas: [FOTOS + 'cv/00000000-0000-4000-8000-0000000000bb.png'] } });
    } });
    const boton = page.locator('#cv-compartir');
    await expect(boton).toHaveText('Descargar');
    const bajadas = [];
    page.on('download', x => bajadas.push(x.suggestedFilename()));
    await boton.click();
    await expect.poll(() => bajadas.sort()).toEqual(['CV Ana Ficticia 1.png', 'CV Ana Ficticia 2.png']);
    verificarLimpio(e);
  });

  // Lo encontró la revisión: los lienzos extra eran compartidos y la pantalla nueva mostraba el CV de la anterior.
  for (const generar of [false, true]) test(`el CV de otra que termina tarde no se mete en la pantalla abierta (${generar ? 'generando' : 'dibujando'})`, async ({ page }) => {
    const d = datosCv();
    const otra = d.ninieras.find(n => n.id === ID.nBruno);
    Object.assign(otra, { foto: '', cv_datos: { experiencia: 'Texto de la otra niñera inventada. '.repeat(15) } });
    d.ninieras.find(n => n.id === ID.nAna).cv_datos = { experiencia: LARGO.repeat(5) };
    await espiarPaginas(page);
    const e = await abrirApp(page, { datos: d });
    await irAModulo(page, 'ninieras');
    // La foto de Ana queda bajando hasta que se la suelta.
    await page.evaluate(() => { const real = cargarFotoCv; window.__suelta = null; const espera = new Promise(ok => { window.__suelta = ok; }); window.cargarFotoCv = async u => { await espera; return real(u); }; });
    await page.evaluate(([ana, bruno, generar]) => { abrirCvNinera(ana); if (generar) generarCv(ana); cerrarModal(); abrirCvNinera(bruno); }, [ID.nAna, ID.nBruno, generar]);
    await expect(estadoCv(page)).toContainText('páginas');
    const antes = await paginas(page);
    if (generar) e.fallar = ({ metodo, tabla }) => metodo === 'POST' && tabla.includes('/cv/') ? 'red' : null;
    await page.evaluate(() => window.__suelta());
    if (generar) await expect(toasts(page).last()).toContainText('No se pudo subir el CV');
    else await page.waitForTimeout(400);
    expect(await paginas(page)).toEqual(antes);
    await expect(page.locator('#cv-lienzo')).toHaveCount(1);
    verificarLimpio(e, { ignorar: RUIDO });
  });

  test('los cuadros crecen con lo escrito: no queda texto tapado', async ({ page }) => {
    const e = await abrirLargo(page);
    const tapado = () => campo(page, 'experiencia').evaluate(t => t.scrollHeight - t.clientHeight);
    expect(await tapado()).toBeLessThanOrEqual(0);
    const antes = (await campo(page, 'experiencia').boundingBox()).height;
    await campo(page, 'experiencia').fill(LARGO.repeat(8));
    expect(await tapado()).toBeLessThanOrEqual(0);
    expect((await campo(page, 'experiencia').boundingBox()).height).toBeGreaterThan(antes);
    await page.setViewportSize({ width: 375, height: 800 });
    await expect.poll(tapado).toBeLessThanOrEqual(0);
    verificarLimpio(e);
  });

  for (const ancho of [375, 390, 768, 1280]) test(`${ancho} px: entra sin deslizar al costado`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    const e = await abrirLargo(page);
    await page.locator('#cv-paginas button', { hasText: 'Siguiente' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(ancho);
    await page.screenshot({ path: test.info().outputPath(`paginas-${ancho}.png`), animations: 'disabled' });
    verificarLimpio(e);
  });
});

// 29/12/2026: completar el CV mirando la ficha, sin salir.
test.describe('"Ver su ficha" desde el CV', () => {
  const boton = page => page.locator('#cv-ver-ficha');
  const ficha = page => page.locator('#cv-ficha');

  test('compu: al lado de los campos, con lo del formulario y las notas; lo escrito no se pierde ni se guarda nada', async ({ page }) => {
    const e = await abrirCv(page);
    await campo(page, 'diferenciales').fill('Le encanta leer cuentos');
    await expect(ficha(page)).toBeHidden();
    await boton(page).click();
    for (const t of ['21 años', 'Dos años con mellizos', 'Curso de RCP', 'Pocitos', 'Nota interna inventada']) await expect(ficha(page)).toContainText(t);
    await expect(ficha(page)).not.toContainText('0099887766'); // la cuenta no hace falta para el CV
    const c = await campo(page, 'estudios').boundingBox(), f = await ficha(page).boundingBox(), v = await page.locator('#cv-lienzo').boundingBox();
    expect(v.x + v.width).toBeLessThanOrEqual(c.x);
    expect(c.x + c.width).toBeLessThanOrEqual(f.x);
    // Se sigue escribiendo con la ficha a la vista, y la ficha no entra en el CV.
    await campo(page, 'idiomas').fill('Inglés y francés');
    await expect.poll(async () => (await dibujado(page)).textos.map(t => t.t).join(' ')).toContain('francés');
    expect((await dibujado(page)).textos.map(t => t.t).join(' ')).not.toContain('Nota interna');
    await boton(page).click();
    await expect(ficha(page)).toBeHidden();
    await expect(boton(page)).toHaveText('Ver su ficha');
    await expect(campo(page, 'diferenciales')).toHaveValue('Le encanta leer cuentos');
    expect(parches(e)).toEqual([]);
    verificarLimpio(e);
  });

  test('celular: la ficha en lugar de los campos; "Cerrar la ficha" sigue a la vista y vuelve a donde estaba', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    const e = await abrirCv(page);
    await campo(page, 'diferenciales').fill('Le encanta leer cuentos');
    const caja = modal(page).locator('.confirmbox');
    await boton(page).click();
    await expect(ficha(page)).toBeVisible();
    await expect(campo(page, 'diferenciales')).toBeHidden();
    await caja.evaluate(b => { b.scrollTop = b.scrollHeight; });
    await expect(boton(page)).toBeInViewport({ ratio: 1 });
    // A todo el ancho: el texto de la ficha no asoma al costado del botón (29/12/2026).
    expect((await boton(page).boundingBox()).width).toBeGreaterThanOrEqual((await ficha(page).boundingBox()).width - 1);
    await boton(page).click();
    await expect(campo(page, 'diferenciales')).toHaveValue('Le encanta leer cuentos');
    expect((await campo(page, 'diferenciales').boundingBox()).height).toBeGreaterThan(40);
    verificarLimpio(e);
  });

  test('si se abre mientras carga "Acomodar la foto", el recorte no se arma escondido', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    const e = await abrirCv(page);
    let soltar; const espera = new Promise(ok => { soltar = ok; });
    await page.route('**/vendor/cropper-*.min.js', async r => { await espera; await r.continue(); });
    const acomodar = modal(page).locator('#cv-encuadre button');
    await acomodar.click();
    await boton(page).click();
    soltar();
    await expect.poll(() => page.evaluate(() => typeof Cropper)).toBe('function');
    await boton(page).click();
    await expect(page.locator('.cv-recorte')).toHaveCount(0);
    await expect(acomodar).toBeEnabled();
    await acomodar.click();
    await expect(page.locator('.cropper-container')).toHaveCSS('width', '260px');
    verificarLimpio(e);
  });

  test('escape: datos tramposos en la ficha se ven como texto', async ({ page }) => {
    const d = datosCv();
    d.ninieras.find(n => n.id === ID.nAna).notas = '<img src=x onerror="window.__xss=1">';
    const e = await abrirCv(page, { datos: d });
    await boton(page).click();
    await expect(ficha(page)).toContainText('<img src=x');
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    verificarLimpio(e);
  });

  for (const ancho of [375, 390, 768, 1280]) test(`${ancho} px: entra sin deslizar al costado`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    const e = await abrirCv(page);
    await boton(page).click();
    const caja = modal(page).locator('.confirmbox');
    expect(await caja.evaluate(b => b.scrollWidth - b.clientWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: test.info().outputPath(`ficha-${ancho}.png`), animations: 'disabled' });
    verificarLimpio(e);
  });
});

test.describe('CV viejo', () => {
  const generado = (extra = {}) => ({
    cv_url: FOTOS + 'cv/00000000-0000-4000-8000-0000000000aa.png', cv_generado_en: '2026-10-01',
    cv_datos: { estudios: 'Psicología' }, cv_generado_con: { nombre: 'Ana Ficticia', foto: FOTO, lineas: ['21 años', 'Psicología'] }, ...extra,
  });
  for (const [caso, cambio, motivo] of [
    ['cambió la foto', { foto: FOTOS + 'fotos/otra.jpg' }, 'cambió la foto'],
    ['cambió el nombre', { nombre: 'Ana María Ficticia' }, 'cambió el nombre'],
    ['cumplió años', { cv_generado_con: { nombre: 'Ana Ficticia', foto: FOTO, lineas: ['20 años', 'Psicología'] } }, 'cumplió años'],
  ]) {
    test(`${caso}: aviso en la ficha y en la pantalla del CV, sin "Compartir" hasta generarlo de nuevo`, async ({ page }) => {
      const d = datosCv();
      Object.assign(d.ninieras.find(n => n.id === ID.nAna), generado(), cambio);
      await espiar(page);
      const e = await abrirApp(page, { datos: d });
      await irAModulo(page, 'ninieras');
      await page.evaluate(id => verNinera(id), ID.nAna);
      await expect(modal(page).locator('.cv-viejo')).toHaveText(`El CV quedó viejo (${motivo}): generalo de nuevo.`);
      await modal(page).locator('.fichadl button', { hasText: 'Ver el CV' }).click();
      await expect(modal(page).locator('.cv-viejo')).toHaveText(`El CV quedó viejo (${motivo}): generalo de nuevo.`);
      await expect(page.locator('#cv-compartir')).toHaveCount(0);
      await botonGenerar(page).click();
      await expect(toasts(page).last()).toHaveText('CV listo.');
      await expect(modal(page).locator('.cv-viejo')).toHaveCount(0);
      await expect(page.locator('#cv-compartir')).toHaveText('Compartir');
      verificarLimpio(e);
    });
  }

  test('al día: sin aviso y con "Compartir"', async ({ page }) => {
    const d = datosCv();
    Object.assign(d.ninieras.find(n => n.id === ID.nAna), generado());
    const e = await abrirCv(page, { datos: d });
    await expect(modal(page).locator('.cv-viejo')).toHaveCount(0);
    await expect(page.locator('#cv-compartir')).toHaveText('Compartir');
    verificarLimpio(e);
  });

  test('CV de Canva (solo la fecha): avisa si cumplió años después, como antes', async ({ page }) => {
    const d = datosCv();
    d.ninieras.find(n => n.id === ID.nAna).cv_generado_en = '2025-01-01';
    const e = await abrirApp(page, { datos: d });
    await irAModulo(page, 'ninieras');
    await page.evaluate(id => verNinera(id), ID.nAna);
    await expect(modal(page).locator('.cv-viejo')).toHaveText('El CV quedó viejo (cumplió años): generalo de nuevo.');
    verificarLimpio(e);
  });
});

test.describe('"Perfiles para la madre" con el CV de la app', () => {
  // datosEleccion: sPendiente de Familia (práctica); "Niñera (práctica)" y Lola dijeron "Puedo", ninguna fue a esa casa.
  test('la nueva con CV de la app se comparte de un toque; la de Canva se adjunta a mano; sin CV, el aviso', async ({ page }) => {
    const d = datosEleccion();
    Object.assign(d.ninieras.find(n => n.id === ID.nLola), { cv_url: FOTOS + 'cv/00000000-0000-4000-8000-0000000000bb.png', cv_generado_en: '2026-10-01',
      cv_generado_con: { paginas: [FOTOS + 'cv/00000000-0000-4000-8000-0000000000cc.png'] } }); // dos páginas
    d.ninieras.find(n => n.id === ID.nPractica).cv_generado_en = '2026-09-02'; // CV de Canva
    Object.assign(d.solicitud_ninieras.find(x => x.id === ID.snPendMia), { estado: 'acepto', respondido_en: '2026-10-04T14:10:00.000Z' });
    await espiar(page);
    const e = await abrirApp(page, { datos: d });
    await page.locator(`#dash-pedidos .pedido-curso[data-solicitud="${ID.sPendiente}"]`).locator('button', { hasText: 'Perfiles para la madre' }).click();
    await expect(modal(page).locator('.perfiles-madre')).toBeVisible();
    for (const n of ['Niñera (práctica)', 'Lola (práctica)', 'Mía (práctica)']) await modal(page).locator('.perfiles-fila', { hasText: n }).locator('input').check();
    const boton = page.locator('#perfiles-compartir-cv');
    await expect(boton).toHaveText('Compartir el CV de Lola (práctica)');
    await expect(page.locator('#perfiles-cv > .helper')).toHaveText('Adjuntá en WhatsApp el CV de Niñera (práctica).');
    await expect(page.locator('#perfiles-cv .warnbox')).toHaveText('Mía (práctica) todavía no tiene CV: generalo desde su ficha.');
    await expect.poll(async () => { await boton.click(); return page.evaluate(() => window.__compartido.length); }).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.__compartido[0])).toEqual([1, 2].map(i => ({ name: `CV Lola (práctica) ${i}.png`, type: 'image/png', size: expect.any(Number) })));
    // Compartir no escribe nada.
    expect(e.escrituras.filter(w => !w.tabla.startsWith('/auth/'))).toEqual([]);
    verificarLimpio(e);
  });
});
