// Sirve la app tal cual está en el repo, pero apuntando a la beta: cambia la dirección y la clave de Supabase al
// vuelo. Si algún archivo todavía nombra a producción, no lo entrega.
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const PUERTO = Number(process.env.PUERTO_BETA || 4180);
const beta = JSON.parse(fs.readFileSync(path.join(RAIZ, '.beta', 'beta.json'), 'utf8'));
if (!/^http:\/\/127\.0\.0\.1:/.test(beta.url)) throw new Error('La beta solo puede apuntar a esta compu.');
const REF_PROD = 'wvewzamdohrpfhpccvcz';
const TIPOS = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const PUBLICADO = /^\/($|index\.html$|manifest\.json$|sw\.js$|logo\.png$|[\w-]+\.png$|(js|vendor|img|ninera|familia|splash)\/)/;

function responder(res, codigo, tipo, cuerpo) {
  res.writeHead(codigo, { 'Content-Type': `${tipo}; charset=utf-8`, 'Cache-Control': 'no-store' });
  res.end(cuerpo);
}
http.createServer((req, res) => {
  const ruta = path.posix.normalize(decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!PUBLICADO.test(ruta)) return responder(res, 404, 'text/plain', 'No encontrado');
  const ext = path.extname(ruta) || '.html';
  fs.readFile(path.join(RAIZ, ruta.endsWith('/') ? `${ruta}index.html` : ruta), (error, contenido) => {
    if (error) return responder(res, 404, 'text/plain', 'No encontrado');
    if (ext !== '.js' && ext !== '.html') return responder(res, 200, TIPOS[ext] || 'application/octet-stream', contenido);
    const texto = contenido.toString('utf8').replaceAll(`https://${REF_PROD}.supabase.co`, beta.url)
      .replace(/(const SUPABASE_KEY = ')[^']+/, `$1${beta.clave}`);
    if (texto.includes(REF_PROD)) return responder(res, 500, 'text/plain', `${ruta} todavía nombra a producción`);
    return responder(res, 200, TIPOS[ext], texto);
  });
}).listen(PUERTO, '127.0.0.1', () => console.log(`Beta en http://localhost:${PUERTO} (panel) y http://localhost:${PUERTO}/ninera/ (niñeras) y /familia/ (madres)`));
