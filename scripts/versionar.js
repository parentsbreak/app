// Pone en index.html y ninera/index.html la versión de cada archivo (js/core.js?v=1a2b3c4d, sale del contenido).
// Por qué (27/12/2026): GitHub Pages deja cada archivo 10 minutos en la caché del celular. Recién publicada una versión,
// se podían mezclar archivos viejos y nuevos y la app quedaba en "Cargando…". Con otra dirección, baja el nuevo.
//   npm run versionar     después de tocar js/, ninera/js/ o ninera/estilos.css, y para resolver un conflicto en esas líneas
// tests/estatico.spec.js falla si quedó sin correr.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const RAIZ = path.resolve(__dirname, '..');
const PAGINAS = ['index.html', 'ninera/index.html'];

function conVersiones(pagina) {
  const carpeta = path.dirname(path.join(RAIZ, pagina));
  return fs.readFileSync(path.join(RAIZ, pagina), 'utf8')
    .replace(/((?:script src|stylesheet" href)=")((?:\.\.\/)?(?:js\/[\w-]+\.js|estilos\.css))(?:\?v=\w*)?"/g, (_, antes, archivo) => {
      const version = crypto.createHash('sha256').update(fs.readFileSync(path.join(carpeta, archivo))).digest('hex').slice(0, 8);
      return `${antes}${archivo}?v=${version}"`;
    });
}
module.exports = { PAGINAS, conVersiones };

if (require.main === module) {
  for (const p of PAGINAS) fs.writeFileSync(path.join(RAIZ, p), conVersiones(p));
}
