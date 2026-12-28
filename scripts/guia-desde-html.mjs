// Arma ninera/guia/contenido.json desde docs/fase1/guia-original.html (la guía de Paulina; desde el 28/12/2026, con
// los cambios que pidió ella al probar la app: protocolos por categorías, dibujos y repasos sin opción múltiple). Se corre cada
// vez que cambia la fuente:
//   node scripts/guia-desde-html.mjs
// Sin dependencias: el HTML de la guía es nuestro y regular, alcanza con expresiones regulares.
// - Módulos: los <section class="module ..."> menos "inicio", "ficha" (pasa a ser el formulario de la
//   etapa 8) y "recibidas" (de las admins).
// - Lecciones: <details class="lesson" data-id>: título (summary > b), subtítulo (summary > small) y el
//   HTML de .lbody sin el botón "Ya lo leí" (lo pone la app). Los juegos (<div class="kit" data-games>) salen
//   del HTML y quedan en `juegos` (los nombres, en orden): la app los monta debajo del texto, como el original,
//   con el "Para jugar acá" que los anuncia (etapa 12, 03/11/2026; ninera/js/juegos.js).
// - La lección "Higiene y cambio de pañales" (b2) pasa de Protocolos a Bebés, en segundo lugar.
// - data-dibujo: el ícono de la lección (ninera/guia/dibujos/i-<nombre>.svg). Un módulo con íconos se muestra en botones.
// - Repaso: el <dl class="repaso"> del módulo, una tarjeta por situación (<dt>) con qué hacer (<dd>). Sin respuestas para elegir.
// - Los dibujos de adentro van como <img src="guia/dibujos/..."> con su texto alternativo.
// - Los links externos se abren aparte (target="_blank" rel="noopener").
// Si la versión del contenido cambia, también cambia app_config 'guia'.version_vigente (migración).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FUENTE = path.join(RAIZ, 'docs/fase1/guia-original.html');
const DESTINO = path.join(RAIZ, 'ninera/guia/contenido.json');
const VERSION = '2026.12';
const FUERA = ['inicio', 'ficha', 'recibidas'];
const OBLIGATORIOS = ['protocolos', 'auxilios'];

const html = fs.readFileSync(FUENTE, 'utf8');
const sinEspacios = t => t.replace(/\s+/g, ' ').trim();
const atributo = (tag, nombre) => (new RegExp(`${nombre}="([^"]*)"`).exec(tag) || [])[1] ?? '';

function limpiarLeccion(cuerpo) {
  return cuerpo
    .replace(/\s*<button class="mark"[^>]*>[\s\S]*?<\/button>/g, '')
    // El kit lo monta la app (juegos.js) con los nombres de `juegos`.
    .replace(/\s*<div class="kit"[^>]*><\/div>/g, '')
    .replace(/<a href="(https:\/\/[^"]+)"(?![^>]*target=)/g, '<a href="$1" target="_blank" rel="noopener"')
    .trim();
}

// Los juegos del kit de la lección ({juegos: ['tesoro', ...]}), o nada si no tiene.
function juegosDe(cuerpo) {
  const kit = /<div class="kit" data-games="([^"]+)"><\/div>/.exec(cuerpo);
  return kit ? { juegos: kit[1].split(',').map(j => j.trim()) } : {};
}

const modulos = [];
for (const bloque of html.split(/(?=<section class="module)/).slice(1)) {
  const tag = /^<section[^>]*>/.exec(bloque)[0];
  const id = atributo(tag, 'id');
  if (FUERA.includes(id)) continue;
  const cuerpo = bloque.slice(0, bloque.indexOf('</section>'));
  const intro = (/<div class="mhead">[\s\S]*?<p>([\s\S]*?)<\/p>/.exec(cuerpo) || [])[1] || '';
  const lecciones = [...cuerpo.matchAll(/<details class="lesson" data-id="([^"]+)"(?: data-dibujo="([a-z-]+)")?>\s*<summary>([\s\S]*?)<\/summary>\s*<div class="lbody">([\s\S]*?)<\/div><\/details>/g)]
    .map(([, lid, dibujo, summary, lbody]) => ({
      id: lid,
      titulo: sinEspacios((/<b>([\s\S]*?)<\/b>/.exec(summary) || [])[1] || ''),
      subtitulo: sinEspacios((/<small>([\s\S]*?)<\/small>/.exec(summary) || [])[1] || ''),
      ...(dibujo ? { dibujo } : {}),
      html: limpiarLeccion(lbody),
      ...juegosDe(lbody),
    }));
  modulos.push({
    id,
    nombre: atributo(tag, 'data-name'),
    grupo: atributo(tag, 'data-group'),
    edad: atributo(tag, 'data-age'),
    obligatorio: OBLIGATORIOS.includes(id),
    intro: sinEspacios(intro),
    lecciones,
    repaso: [...cuerpo.matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)].map(([, situacion, hacer]) => ({ situacion: sinEspacios(situacion), hacer: sinEspacios(hacer) })),
  });
}

// b2 a Bebés, en segundo lugar.
const protocolos = modulos.find(m => m.id === 'protocolos');
const bebes = modulos.find(m => m.id === 'bebes');
const iB2 = protocolos.lecciones.findIndex(l => l.id === 'b2');
if (iB2 < 0) throw new Error('No encontré la lección b2 en Protocolos');
const [b2] = protocolos.lecciones.splice(iB2, 1);
bebes.lecciones.splice(1, 0, b2);

fs.mkdirSync(path.dirname(DESTINO), { recursive: true });
fs.writeFileSync(DESTINO, JSON.stringify({ version: VERSION, modulos }, null, 2) + '\n');
const total = modulos.reduce((s, m) => s + m.lecciones.length, 0);
console.log(`${DESTINO}: ${modulos.length} módulos, ${total} lecciones`);
