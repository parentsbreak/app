// Pone en index.html, ninera/index.html y familia/index.html la versión de cada archivo (js/core.js?v=1a2b3c4d, sale del contenido).
// Por qué (27/12/2026): GitHub Pages deja cada archivo 10 minutos en la caché del celular. Recién publicada una versión,
// se podían mezclar archivos viejos y nuevos y la app quedaba en "Cargando…". Con otra dirección, baja el nuevo.
//   npm run versionar     después de tocar js/, ninera/ o familia/, y para resolver un conflicto en esas líneas
// tests/estatico.spec.js falla si quedó sin correr.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const RAIZ = path.resolve(__dirname, '..');
const PAGINAS = ['index.html', 'ninera/index.html', 'familia/index.html'];

// Dos ramas que tocan js/ chocan siempre acá (las líneas van juntas). Si los dos lados difieren solo en la versión, queda uno;
// si hay otra diferencia (una sumó un archivo), se resuelve a mano.
function sinConflictosDeVersion(html, pagina) {
  const sinVersion = t => t.replace(/\?v=\w*/g, '');
  const limpio = html.replace(/^<{7} .*\r?\n([^]*?)(?:^\|{7} .*\r?\n[^]*?)?^={7}\r?\n([^]*?)^>{7} .*\r?\n/gm,
    (todo, uno, otro) => (sinVersion(uno) === sinVersion(otro) ? uno : todo));
  if (/^(<{7}|>{7}) /m.test(limpio)) throw new Error(`${pagina}: hay un conflicto que no es solo de versiones. Resolvelo a mano y volvé a correr "npm run versionar".`);
  return limpio;
}

function conVersiones(pagina) {
  const carpeta = path.dirname(path.join(RAIZ, pagina));
  return sinConflictosDeVersion(fs.readFileSync(path.join(RAIZ, pagina), 'utf8'), pagina)
    .replace(/((?:script src|stylesheet" href)=")((?:\.\.\/)?(?:js\/[\w-]+\.js|estilos\.css))(?:\?v=\w*)?"/g, (_, antes, archivo) => {
      const texto = fs.readFileSync(path.join(carpeta, archivo), 'utf8').replace(/\r\n/g, '\n'); // en Windows, git puede cambiar los renglones
      const version = crypto.createHash('sha256').update(texto).digest('hex').slice(0, 8);
      return `${antes}${archivo}?v=${version}"`;
    });
}
module.exports = { PAGINAS, conVersiones, sinConflictosDeVersion };

if (require.main === module) {
  // Primero todas y después escribir: si una tiene un conflicto a mano, no queda una hecha y otra no.
  const listas = PAGINAS.map(p => [p, conVersiones(p)]);
  for (const [p, html] of listas) fs.writeFileSync(path.join(RAIZ, p), html);
}
