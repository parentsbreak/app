// Beta (27/12/2026): un Supabase completo (base, cuentas, permisos, archivos y Realtime) que se levanta en Docker con
// la estructura de supabase/schema.sql y los datos inventados de los tests, y después se borra. No hay un proyecto de
// prueba aparte: el plan gratis deja dos y los dos están en uso (decisión del 27/12/2026).
//   node beta/levantar.mjs        borra lo anterior y levanta una beta nueva
//   node beta/levantar.mjs bajar  la apaga y borra sus datos
// Las Edge Functions no están: los push y el ticket de WhatsApp se prueban con sus tests de Deno.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CARPETA = path.join(RAIZ, '.beta');
const CLI = 'supabase@3.8.0';
const REF_PROD = 'wvewzamdohrpfhpccvcz';
const SIN_USO = 'studio,imgproxy,logflare,vector,mailpit,postgres-meta,supavisor,edge-runtime';

function supabase(args, opciones = {}) {
  return spawnSync('npx', ['--yes', CLI, ...args, '--workdir', CARPETA], {
    // Las imágenes salen de Docker Hub, las oficiales de Supabase.
    env: { SUPABASE_INTERNAL_IMAGE_REGISTRY: 'docker.io', DO_NOT_TRACK: '1', ...process.env }, encoding: 'utf8', ...opciones,
  });
}

fs.mkdirSync(path.join(CARPETA, 'supabase', 'migrations'), { recursive: true });
fs.copyFileSync(path.join(RAIZ, 'beta', 'config.jsonc'), path.join(CARPETA, 'supabase', 'config.jsonc'));
supabase(['stop', '--no-backup'], { stdio: 'inherit' });
if (process.argv[2] === 'bajar') process.exit(0);

// El cron de la base llama a las Edge Functions de producción por su dirección: acá apunta a la propia beta.
const esquema = fs.readFileSync(path.join(RAIZ, 'supabase', 'schema.sql'), 'utf8')
  .replaceAll(`https://${REF_PROD}.supabase.co`, 'http://kong:8000');
if (esquema.includes(REF_PROD)) { console.error('schema.sql nombra a producción de otra forma: no se levanta la beta.'); process.exit(1); }
fs.writeFileSync(path.join(CARPETA, 'supabase', 'migrations', '20260101000000_estructura.sql'), esquema);

const inicio = supabase(['start', '-x', SIN_USO], { stdio: 'inherit' });
if (inicio.status !== 0) { console.error('No se pudo levantar la beta. ¿Está prendido Docker?'); process.exit(1); }
const estado = supabase(['status', '-o', 'env']);
const valor = clave => (estado.stdout.match(new RegExp(`^${clave}="?([^"\\n]+)"?$`, 'm')) || [])[1];
const beta = { url: valor('API_URL'), clave: valor('PUBLISHABLE_KEY'), secreta: valor('SECRET_KEY') };
if (!beta.clave || !beta.secreta || !/^http:\/\/127\.0\.0\.1:\d+$/.test(beta.url || '')) {
  console.error('La beta levantó pero no dijo su dirección o sus claves.', estado.stderr); process.exit(1);
}
fs.writeFileSync(path.join(CARPETA, 'beta.json'), JSON.stringify(beta, null, 2));
const { sembrar } = await import('./datos.js').then(m => m.default);
await sembrar(beta);
console.log('Beta lista. Para abrirla en esta compu: node beta/servidor.js');
