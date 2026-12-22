#!/usr/bin/env node
// Publica la web: build limpio en dist/, solo con lo que usa, y cambio completo de la carpeta del VPS.
//
//   npm run deploy               publica
//   npm run deploy -- --dry-run  build, subida a una carpeta provisional y comprobación; no toca la web publicada
//
// 1. Comprueba tipos y construye en dist/ (nunca en build/).
// 2. Copia de public/ solo lo de PUBLIC; lo demás se queda fuera y se lista.
// 3. Sube dist/ a una carpeta provisional junto a la publicada y comprueba el md5 de cada fichero.
// 4. Cambia una carpeta por otra y prueba la web. Si falla, vuelve la anterior; si va bien, se borra.
//
// Variables de entorno: DEPLOY_HOST (alias de ~/.ssh/config o usuario@host), DEPLOY_DIR, DEPLOY_URL y DEPLOY_OWNER.
// La autenticación es la de ssh; aquí no hay contraseñas.

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const HOST = process.env.DEPLOY_HOST || 'vps';
const DIR = process.env.DEPLOY_DIR || '/var/www/sevilla360.mappuzzle.xyz';
const URL_WEB = (process.env.DEPLOY_URL || 'https://sevilla360.mappuzzle.xyz').replace(/\/$/, '');
const OWNER = process.env.DEPLOY_OWNER || 'www-data:www-data';
const DRY = process.argv.includes('--dry-run');

/** Lo que la web usa de public/ */
const PUBLIC = [
  '360photo-v2/color', '360photo-v2/bn', '360photo-v2/original', '360photo-v2/hoy',
  'doc', 'info', 'hotspots.json', 'compartir-1866-hoy.jpg',
  'favicon.ico', 'logo192.png', 'logo512.png', 'manifest.json', 'robots.txt',
];

if (!/^(\/[\w-][\w.-]*){3,}$/.test(DIR)) throw new Error(`DEPLOY_DIR no válido: ${DIR}`);
if (!/^[\w.-]+:[\w.-]+$/.test(OWNER)) throw new Error(`DEPLOY_OWNER no válido: ${OWNER}`);
if (HOST.startsWith('-')) throw new Error(`DEPLOY_HOST no válido: ${HOST}`);

const NEW = posix.join(posix.dirname(DIR), `.${posix.basename(DIR)}.nueva`);
const OLD = posix.join(posix.dirname(DIR), `.${posix.basename(DIR)}.anterior`);

/** Ejecuta un guion en el VPS; input es texto o un proceso cuya salida se le envía. */
const remote = (script, input) => new Promise((ok, fail) => {
  const ssh = spawn('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', HOST, `set -e; ${script}`], { stdio: ['pipe', 'pipe', 'inherit'] });
  let out = '';
  let source = 0;
  ssh.stdout.on('data', (d) => { out += d; });
  ssh.stdin.on('error', () => {});
  ssh.on('error', fail);
  if (input?.stdout) {
    source = new Promise((r) => input.on('close', r));
    input.on('error', fail);
    input.stdout.pipe(ssh.stdin);
  } else ssh.stdin.end(input ?? '');
  ssh.on('close', async (code) => {
    const sent = await source;
    if (code || sent) fail(new Error(`falló en el VPS (ssh ${code}, envío ${sent})\n${out}`));
    else ok(out.trim());
  });
});

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

async function makeDist() {
  const tsc = spawnSync(process.execPath, [join(ROOT, 'node_modules/typescript/bin/tsc'), '--noEmit'], { cwd: ROOT, stdio: 'inherit' });
  if (tsc.status !== 0) throw new Error('hay errores de tipos');
  const missing = PUBLIC.filter((p) => !existsSync(join(ROOT, 'public', p)));
  if (missing.length) throw new Error(`faltan en public/: ${missing.join(', ')}`);
  await build({ root: ROOT, logLevel: 'warn', build: { outDir: DIST, emptyOutDir: true, copyPublicDir: false } });
  for (const p of PUBLIC) cpSync(join(ROOT, 'public', p), join(DIST, p), { recursive: true });
  const used = new Set(PUBLIC.map((p) => p.split('/')[0]));
  console.log('  fuera de public/:', readdirSync(join(ROOT, 'public')).filter((p) => !used.has(p)).join(', ') || 'nada');
}

/** La web publicada tiene que servir este mismo build. */
async function check() {
  const get = async (path) => {
    const r = await fetch(`${URL_WEB}/${path}`, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`${r.status} en ${path || '/'}`);
    return Buffer.from(await r.arrayBuffer());
  };
  const assets = readdirSync(join(DIST, 'assets')).map((f) => `assets/${f}`);
  const html = (await get('')).toString();
  const script = assets.find((f) => f.endsWith('.js') && readFileSync(join(DIST, 'index.html'), 'utf8').includes(f));
  if (!html.includes(script)) throw new Error('la portada no es la de este build');
  const tiles = PUBLIC.filter((p) => p.startsWith('360photo-v2/')).map((p) => `${p}/1/f0_0.jpg`);
  const fresh = `?deploy=${Date.now()}`;
  for (const f of [...assets, ...tiles, 'hotspots.json', 'doc/aboutES.md', 'doc/aboutEN.md', 'compartir-1866-hoy.jpg', 'sw.js']) {
    // El tamaño distingue el fichero de una página de error servida con 200
    if ((await get(f + fresh)).length !== statSync(join(DIST, f)).size) throw new Error(`${f} no coincide`);
  }
}

async function main() {
  const start = Date.now();
  console.log('1/4 Build en dist/');
  await makeDist();
  const files = walk(DIST);
  const size = files.reduce((n, f) => n + statSync(f).size, 0);

  console.log(`2/4 Subida de ${files.length} ficheros (${(size / 1048576).toFixed(0)} MB) a ${HOST}:${NEW}`);
  // Si un despliegue anterior se cortó a mitad del cambio, la web publicada es la de OLD
  await remote(`if [ ! -d '${DIR}' ] && [ -d '${OLD}' ]; then mv '${OLD}' '${DIR}'; fi; test -d '${DIR}'; rm -rf '${NEW}'; mkdir '${NEW}'`);
  await remote(`tar -xzf - -C '${NEW}' --no-same-owner`, spawn('tar', ['-czf', '-', '.'], { cwd: DIST, stdio: ['ignore', 'pipe', 'inherit'] }));

  console.log('3/4 Comprobación de los ficheros subidos');
  const sums = files.map((f) => `${createHash('md5').update(readFileSync(f)).digest('hex')}  ./${relative(DIST, f).replaceAll('\\', '/')}\n`).join('');
  const count = await remote(`cd '${NEW}'; md5sum -c --quiet - >&2; chown -R ${OWNER} .; find . -type d -exec chmod 755 {} +; find . -type f -exec chmod 644 {} +; find . -type f | wc -l`, sums);
  if (Number(count) !== files.length) throw new Error(`hay ${count} ficheros en el VPS y deberían ser ${files.length}`);

  if (DRY) {
    await remote(`rm -rf '${NEW}'`);
    console.log(`✓ Ensayo correcto en ${((Date.now() - start) / 1000).toFixed(0)} s. La web publicada no se ha tocado.`);
    return;
  }

  console.log('4/4 Cambio de versión y prueba de la web');
  await remote(`rm -rf '${OLD}'; mv '${DIR}' '${OLD}'; mv '${NEW}' '${DIR}' || { mv '${OLD}' '${DIR}'; exit 1; }`);
  try {
    await check();
  } catch (error) {
    await remote(`mv '${DIR}' '${NEW}'; mv '${OLD}' '${DIR}'; rm -rf '${NEW}'`);
    throw new Error(`la web nueva no pasa la prueba (${error.message}); se ha restaurado la anterior`);
  }
  await remote(`rm -rf '${OLD}'`);
  console.log(`✓ Publicada en ${URL_WEB} en ${((Date.now() - start) / 1000).toFixed(0)} s`);
}

main().catch((error) => {
  console.error(`✗ Despliegue cancelado: ${error.message}`);
  process.exit(1);
});
