// Capa 1: chequeos estáticos, sin navegador. Corren en segundos.
const { test, expect } = require('@playwright/test');
const { execFileSync } = require('child_process');
const path = require('path');
const { RAIZ, leer, ORDEN_SCRIPTS, ORDEN_SCRIPTS_NINERA, ORDEN_SCRIPTS_FAMILIA, TODOS_LOS_SCRIPTS, scriptsDeIndex, scriptsDeIndexPuerta, declaracionesTopLevel, funcionesLlamadasPorHandlers, emojisPorArchivo } = require('./support/fuentes');

test.describe('estático', () => {
  for (const archivo of [...TODOS_LOS_SCRIPTS, 'sw.js', 'ninera/sw.js', 'familia/sw.js']) {
    test(`node --check ${archivo}`, () => {
      execFileSync(process.execPath, ['--check', path.join(RAIZ, archivo)], { stdio: 'pipe' });
    });
  }

  test('manifest.json es JSON válido', () => {
    const m = JSON.parse(leer('manifest.json'));
    expect(m.start_url).toBe('./');
    // El de la app de niñeras (fase 1): ./ es su carpeta, ninera/.
    const n = JSON.parse(leer('ninera/manifest.json'));
    expect(n.start_url).toBe('./');
    expect(JSON.parse(leer('familia/manifest.json'))).toMatchObject({ start_url: './', scope: './' });
  });

  test('los handlers inline reciben los datos con argJs(), nunca entre comillas a mano', () => {
    // 05/10/2026: onclick="f('${nombre}')" se rompía con D'Alessandro y dejaba inyectar código.
    // El dato va como onclick="f(${argJs(nombre)})" (ver comun.js, "Escape de datos").
    const malos = [];
    for (const archivo of TODOS_LOS_SCRIPTS) {
      leer(archivo).split('\n').forEach((l, i) => {
        for (const m of l.matchAll(/\bon[a-z]+=(["'])(.*?)\1/g)) {
          if (/\\?'\$\{|"\$\{/.test(m[2]) || (m[1] === "'" && m[2].includes('${'))) malos.push(`${archivo}:${i + 1}: ${m[0].slice(0, 90)}`);
        }
      });
    }
    expect(malos).toEqual([]);
  });

  test('todo botón que escribe en la base pasa por conGuardado (sin doble toque)', () => {
    // 05/10/2026: un doble toque en Guardar disparaba dos inserts. Las funciones de abajo
    // escriben en la base; un <button> que las llama tiene que hacerlo con
    // conGuardado(this, ()=>...). Login y contraseñas manejan su botón por su cuenta.
    // Vale para las dos puertas (panel y app de niñeras).
    const ESCRIBEN = /^(guardar\w*|add(Asignacion|Contrato|Familia|FechaMarketing|Intake|Ninera)|contratar|crear(FamiliaRapida|NineraRapida|SolicitudDesdeTicket|FamiliaDesdeTicket)|registrar(ExcepcionFija|SittingFijoDeHoy|PasskeyDispositivo)|confirmar(Ninera|ReemplazoFijoHoy)|cambiarNineraAsignacionFija|cancelarSolicitud|marcar(GrupoResuelto|ContactadaRiesgo|Pendiente|TodoPendiente)|resolverCambioTelefono|repetirTemporadaAnterior|descartarIntake|eliminar\w+|reactivarRegistroDesdeAgenda|terminarFijoDesde|accion(AsignarBarrioAZona|CrearZonaConBarrio)|cambiarEstadoPoolEnrique|procesarExtractoConciliacion|confirmarConciliacion|activarPushNotificaciones|crearCuentaDesdeInvitacion|cerrarSesionFamilia|activarAvisosNinera|activarAvisosDesdePantalla|reintentarAvisosNinera|abrirInvitacionApp|enviarMensaje\w*|enviarPedidoApp|armarPedidoWhatsApp|descartarPedidoWhatsApp)$/;
    const PROPIOS = new Set(['guardarNuevaContrasena']);
    const malos = [];
    for (const archivo of TODOS_LOS_SCRIPTS) {
      leer(archivo).split('\n').forEach((l, i) => {
        for (const m of l.matchAll(/<button\b[^<>]*?\bonclick="([^"]*)"/g)) {
          const llamadas = [...m[1].matchAll(/(?<![\w.])([A-Za-z_]\w*)\(/g)].map(x => x[1]);
          const escribe = llamadas.filter(n => ESCRIBEN.test(n) && !PROPIOS.has(n));
          if (escribe.length && !m[1].startsWith('conGuardado(this, ()=>')) malos.push(`${archivo}:${i + 1}: ${escribe.join(', ')}`);
        }
      });
    }
    expect(malos).toEqual([]);
  });

  test('index.html carga los scripts en el orden acordado (bootstrap.js último)', () => {
    expect(scriptsDeIndex()).toEqual(ORDEN_SCRIPTS);
    expect(ORDEN_SCRIPTS[0]).toBe('js/comun.js');
    expect(leer('index.html')).not.toMatch(/type=["']module["']/);
  });

  test('ninera/index.html y familia/index.html cargan los scripts en el orden acordado (arranque.js último)', () => {
    // Fase 1 (26/10/2026): la app de niñeras comparte js/comun.js con el panel y suma sus
    // propios archivos; supabase-js va antes que todo, como en index.html.
    // La app de madres (familia/, 27/12/2026) sigue el mismo patrón.
    for (const [puerta, orden] of [['ninera', ORDEN_SCRIPTS_NINERA], ['familia', ORDEN_SCRIPTS_FAMILIA]]) {
      expect(scriptsDeIndexPuerta(puerta)).toEqual(orden);
      const html = leer(`${puerta}/index.html`);
      expect(html).toContain('<script src="../vendor/supabase-js-2.117.2.umd.js"></script>');
      expect(html.indexOf('<script src="../vendor/supabase-js-2.117.2.umd.js"')).toBeLessThan(html.indexOf('<script src="../js/comun.js'));
      expect(html).not.toMatch(/type=["']module["']/);
    }
  });

  test('cada archivo se pide con la versión de su contenido (npm run versionar)', () => {
    const { PAGINAS, conVersiones } = require('../scripts/versionar');
    for (const p of PAGINAS) expect(leer(p), `${p}: falta correr "npm run versionar"`).toBe(conVersiones(p));
    // Todo script u hoja de estilo propio lleva versión, salvo vendor/ (la tiene en el nombre).
    for (const p of PAGINAS) {
      const propios = [...leer(p).matchAll(/<(?:script\b[^>]*\ssrc|link\b[^>]*rel="stylesheet"[^>]*\shref)="([^"]+)"/g)].map(m => m[1]).filter(u => !/^https:|vendor\//.test(u));
      expect(propios.length).toBeGreaterThan(5);
      expect(propios.filter(u => !/\?v=[0-9a-f]{8}$/.test(u)), p).toEqual([]);
    }
  });

  test('versionar resuelve un conflicto que es solo de versiones y no toca otro', () => {
    const { sinConflictosDeVersion } = require('../scripts/versionar');
    const choque = (a, b) => `<p>\n<<<<<<< HEAD\n${a}\n=======\n${b}\n>>>>>>> origin/main\n</p>\n`;
    const uno = '<script src="js/core.js?v=11111111"></script>\n<script src="js/auth.js?v=22222222"></script>';
    expect(sinConflictosDeVersion(choque(uno, uno.replace('11111111', '33333333')), 'x')).toBe(`<p>\n${uno}\n</p>\n`);
    expect(() => sinConflictosDeVersion(choque(uno, `${uno}\n<script src="js/nuevo.js"></script>`), 'x')).toThrow('a mano');
  });

  test('ninguna función o variable global está definida dos veces', () => {
    const porNombre = new Map();
    for (const d of declaracionesTopLevel()) {
      if (!porNombre.has(d.nombre)) porNombre.set(d.nombre, []);
      porNombre.get(d.nombre).push(`${d.archivo}:${d.linea}`);
    }
    const duplicadas = [...porNombre].filter(([, lugares]) => lugares.length > 1).map(([n, l]) => `${n} -> ${l.join(', ')}`);
    expect(duplicadas).toEqual([]);
  });

  test('apps de niñeras y de madres: toda función que llama un handler inline está declarada en sus scripts', () => {
    // 26/10/2026: el panel lo controla en el navegador (humo.spec.js); la app de niñeras, acá sin
    // abrirla. Un onclick que llama una función de otro archivo del panel (o mal escrita) no
    // existe en /ninera/ y el botón no hace nada, sin error a la vista.
    for (const orden of [ORDEN_SCRIPTS_NINERA, ORDEN_SCRIPTS_FAMILIA]) {
      const declaradas = new Set(declaracionesTopLevel(orden).map(d => d.nombre));
      const llamadas = [...funcionesLlamadasPorHandlers(orden)];
      expect(llamadas.length).toBeGreaterThan(0);
      const faltan = llamadas.filter(([n]) => !declaradas.has(n)).map(([n, donde]) => `${n} (${donde})`);
      expect(faltan).toEqual([]);
    }
  });

  test('no se agregan emojis nuevos (los que ya existían quedan, ✕ ✓ ★ permitidos)', () => {
    // Lista congelada el 04/10/2026. Si un cambio saca uno de estos, actualizar acá.
    expect(emojisPorArchivo()).toEqual({
      'js/familias.js': '💛',
      'js/ninieras.js': '🎂💛☺',
      'js/postulantes.js': '⚠',
    });
  });

  test('la guía (ninera/guia/contenido.json): 11 módulos, 49 lecciones, b2 en Bebés, los dibujos y nada que se ejecute', () => {
    // Etapa 4 (02/11/2026): sale de docs/fase1/guia-original.html con scripts/guia-desde-html.mjs (14 módulos
    // menos inicio, ficha y recibidas; b2 se mueve de Protocolos a Bebés, no se borra). Etapa 12 (03/11/2026): los
    // juegos del kit van en `juegos` de las cuatro lecciones de actividades (los monta ninera/js/juegos.js), con el
    // "Para jugar acá" del original; el HTML sigue sin el kit.
    const guia = JSON.parse(leer('ninera/guia/contenido.json'));
    expect(guia.version).toBe('2026.12');
    expect(guia.modulos.map(m => m.id)).toEqual(['protocolos', 'auxilios', 'recien', 'bebes', 'toddlers', 'preescolares',
      'escolar', 'preteens', 'autismo', 'tdah', 'discapacidad']);
    expect(guia.modulos.filter(m => m.obligatorio).map(m => m.id)).toEqual(['protocolos', 'auxilios']);
    const lecciones = guia.modulos.flatMap(m => m.lecciones);
    expect(lecciones).toHaveLength(49);
    expect(new Set(lecciones.map(l => l.id)).size).toBe(49);
    expect(guia.modulos.find(m => m.id === 'bebes').lecciones[1].id).toBe('b2');
    expect(guia.modulos.find(m => m.id === 'protocolos').lecciones.map(l => l.id)).not.toContain('b2');
    for (const m of guia.modulos) {
      expect(m.nombre && m.grupo && m.edad, m.id).toBeTruthy();
      // El repaso son tarjetas (la situación y qué hacer), nunca opción múltiple (Paulina, 28/12/2026).
      expect(m.repaso.length, m.id).toBeGreaterThan(0);
      for (const t of m.repaso) {
        expect(Object.keys(t), m.id).toEqual(['situacion', 'hacer']);
        expect(t.situacion && t.hacer && !/[<>]/.test(t.situacion + t.hacer), m.id).toBeTruthy();
      }
    }
    // Cada dibujo existe, dice qué muestra y es una imagen quieta (nada que se ejecute).
    for (const l of lecciones) {
      const fotos = [...l.html.matchAll(/<img ([^>]*)>/g)].map(x => x[1]);
      for (const f of fotos) expect(f, l.id).toMatch(/^src="guia\/dibujos\/[a-z-]+\.svg" alt="[^"]{10,}" width="\d+" height="\d+" loading="lazy"$/);
      const archivos = [...fotos.map(f => /dibujos\/([a-z-]+)/.exec(f)[1]), ...(l.dibujo ? [`i-${l.dibujo}`] : [])];
      for (const a of archivos) expect(leer(`ninera/guia/dibujos/${a}.svg`), a).not.toMatch(/<script|\son[a-z]+\s*=|href=/i);
    }
    for (const l of lecciones) {
      expect(l.titulo && l.html, l.id).toBeTruthy();
      expect(l.html, l.id).not.toMatch(/<script|<iframe|<form|<input|<button|\son[a-z]+\s*=|javascript:|style=|class="kit"/);
      expect(l.html, l.id).not.toMatch(/<script|<iframe|\son[a-z]+\s*=|javascript:/i);
      for (const [, href] of l.html.matchAll(/href="([^"]*)"/g)) expect(href, l.id).toMatch(/^https:\/\//);
      expect((l.html.match(/<a /g) || []).length, l.id).toBe((l.html.match(/target="_blank" rel="noopener"/g) || []).length);
      // "Para jugar acá" solo donde hay juegos.
      expect(/Para jugar acá/.test(l.html), l.id).toBe(!!l.juegos);
    }
    const conJuegos = Object.fromEntries(lecciones.filter(l => l.juegos).map(l => [l.id, l.juegos]));
    expect(conJuegos).toEqual({
      'act-t': ['emociones'],
      'act-p': ['tesoro', 'emociones', 'laberinto', 'bingo', 'diario'],
      'act-s': ['tesoro', 'bingo', 'sopa', 'laberinto', 'tateti', 'diario'],
      'act-y': ['tateti', 'sopa'],
    });
  });

  test('las lecciones obligatorias de la base son las de Protocolos y RCP del JSON', () => {
    // La base no lee el JSON: app_config 'guia'.lecciones_obligatorias (schema.sql y la última migración que la cambia) tiene que coincidir.
    const guia = JSON.parse(leer('ninera/guia/contenido.json'));
    const delJson = guia.modulos.filter(m => m.obligatorio).flatMap(m => m.lecciones.map(l => l.id)).sort();
    for (const archivo of ['supabase/schema.sql', 'supabase/migraciones/20270104_guia_sin_repasos.sql']) {
      const lista = /'lecciones_obligatorias', jsonb_build_array\(([^)]*)\)/.exec(leer(archivo));
      expect(lista, archivo).not.toBeNull();
      expect([...lista[1].matchAll(/'([^']+)'/g)].map(m => m[1]).sort(), archivo).toEqual(delJson);
    }
  });

  test('ninguna fecha se saca con toISOString().slice(0,10) (es UTC: de noche da mañana)', () => {
    // 05/10/2026: todayISO() hacía eso y a partir de las 21:00 proponía la fecha de mañana.
    // Única excepción: el id de la notificación del extracto, que no se muestra (cambiarlo
    // haría reaparecer avisos ya leídos).
    const usos = [];
    for (const archivo of TODOS_LOS_SCRIPTS) {
      leer(archivo).split('\n').forEach((l, i) => {
        if (/toISOString\(\)\.slice\(0, ?10\)/.test(l) && !l.includes("id: 'extracto:'")) usos.push(`${archivo}:${i + 1}`);
      });
    }
    expect(usos).toEqual([]);
  });

  test('supabase-js se sirve desde el repo, con la versión y el archivo fijados', () => {
    // 05/10/2026 (E4): antes venía de jsdelivr y si el CDN fallaba la app quedaba en blanco.
    // Es el dist/umd/supabase.js de @supabase/supabase-js@2.117.2 publicado en npm.
    const html = leer('index.html');
    expect(html).toContain('<script src="vendor/supabase-js-2.117.2.umd.js"></script>');
    expect(html).not.toMatch(/cdn\.jsdelivr\.net/);
    const sha = require('crypto').createHash('sha256').update(require('fs').readFileSync(path.join(RAIZ, 'vendor/supabase-js-2.117.2.umd.js'))).digest('hex');
    expect(sha).toBe('59d39487c3589843b410322d8a3d562ce022aba1e5ccb16898ef3fb2a0da2ecd');
    // Va antes que core.js (que crea el cliente).
    expect(html.indexOf('vendor/supabase-js')).toBeLessThan(html.indexOf('js/core.js'));
  });

  test('Cropper.js (acomodar la foto del CV) se sirve desde el repo, con el archivo fijado y sin cargarse al arrancar', () => {
    // dist/cropper.min.js de cropperjs@1.6.2 publicado en npm (MIT).
    const sha = require('crypto').createHash('sha256').update(require('fs').readFileSync(path.join(RAIZ, 'vendor/cropper-1.6.2.min.js'))).digest('hex');
    expect(sha).toBe('6290a3fa581b17ccf4692cf3ec617a74ae65de88d9140c72d492ae9b47707efb');
    expect(leer('index.html')).not.toContain('vendor/cropper');
    expect(leer('js/ninieras.js')).toContain("src: 'vendor/cropper-1.6.2.min.js'");
  });

  test('temporada.html sigue redirigiendo al formulario de temporada (está en uso)', () => {
    const html = leer('temporada.html');
    expect(html).toContain("location.replace('https://parentsbreak.pages.dev/temporada' + location.search)");
  });
});

// Nadie ve un mensaje técnico (Diego, 27/12/2026): a Paulina le apareció "violates foreign key constraint". El `.message` de
// un error solo se usa para reconocerlo o anotarlo; lo que se muestra sale de motivoError() (comun.js).
test('ningún mensaje técnico de error llega a la pantalla', () => {
  const PERMITIDO = [
    /\.test\([^)]*\.message\b/g,             // reconocerlo
    /switch\(\w+\?\.message\)/g,
    /\.message ?=== ?'/g,
    /ERRORES_(INVITACION|PEDIDO|MENSAJE)\[error\.message\]/g,
    /console\.\w+\(.*$/g,                    // anotarlo
    /const (motivo|msg) = .*$/g,             // se reconoce en los renglones de abajo, nunca se muestra (control de más abajo)
    /\/\/.*$/g,
  ];
  const fallas = [];
  for (const archivo of TODOS_LOS_SCRIPTS.filter(a => !/comun\.js$/.test(a))) {
    leer(archivo).split('\n').forEach((linea, i) => {
      const resto = PERMITIDO.reduce((t, re) => t.replace(re, ''), linea);
      const crudo = /\.message\b/.test(resto)
        // El error entero pegado a un texto: 'No se pudo: '+error, ${err}
        || /\+ ?\(?(error|err|e|e[0-9])\)?(?![\w.(?[]| \?)|\$\{(error|err|e[0-9]?)\}|String\((error|err|e[0-9]?)\)/.test(resto);
      if (crudo) fallas.push(`${archivo}:${i + 1} ${linea.trim().slice(0, 140)}`);
    });
  }
  expect(fallas, 'usá motivoError(error), nunca error.message').toEqual([]);
});

// Pantallas de inicio del iPhone (15/10/2026): cada <link> apunta a un PNG que existe y que
// mide exactamente lo que dice su media query (si no coincide, iOS lo ignora y muestra blanco).
test('pantallas de inicio del iPhone: archivos presentes y del tamaño justo', () => {
  const fs = require('fs');
  const path = require('path');
  const raiz = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  const links = [...html.matchAll(/<link rel="apple-touch-startup-image" href="([^"]+)" media="\(device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\) and \(orientation: portrait\)">/g)];
  expect(links.length).toBe(13);
  for (const [, href, w, h, r] of links) {
    const png = fs.readFileSync(path.join(raiz, href));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], href).toEqual([w * r, h * r]);
  }
});
