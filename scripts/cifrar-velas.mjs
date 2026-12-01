#!/usr/bin/env node
// Cifra una invitación "19 velas" y la deja lista para publicar.
//   node scripts/cifrar-velas.mjs tulipan
//
// Lee  privado/velas-<nombre>/contenido.json            (privado/ nunca se sube)
// Crea v/<nombre>/datos.enc  = IV (12 bytes) + AES-128-GCM(contenido)
//      v/<nombre>/index.html (si no existe)
// La clave (privado/velas-<nombre>/clave.txt) se reutiliza y solo viaja en el #fragmento del link.

import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { randomBytes, createCipheriv } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nombre = process.argv[2];
if (!nombre || !/^[a-z0-9-]+$/.test(nombre)) {
  console.error('Uso: node scripts/cifrar-velas.mjs <nombre>');
  process.exit(2);
}
const privado = path.join(RAIZ, 'privado', `velas-${nombre}`);
const publico = path.join(RAIZ, 'v', nombre);
const existe = (p) => access(p).then(() => true, () => false);

const contenido = JSON.parse(await readFile(path.join(privado, 'contenido.json'), 'utf8'));
const defaults = JSON.parse(await readFile(path.join(RAIZ, 'config', 'defaults.json'), 'utf8'));
const base = defaults.base_url.replace(/\/+$/, '');

const errores = [];
if (!contenido.para) errores.push('falta "para"');
if (!/^\d{4}-\d{2}-\d{2}$/.test(contenido.fecha || '')) errores.push('"fecha" debe ser AAAA-MM-DD');
const dia = Number((contenido.fecha || '').slice(8, 10));
if (!Array.isArray(contenido.notas) || contenido.notas.length !== dia) {
  errores.push(`"notas" debe tener exactamente ${dia} notas (una por día hasta el ${dia}); tiene ${contenido.notas?.length ?? 0}`);
}
if (errores.length) { console.error(`✗ ${errores.join('\n✗ ')}`); process.exit(1); }

const archivoClave = path.join(privado, 'clave.txt');
let clave;
if (await existe(archivoClave)) clave = Buffer.from((await readFile(archivoClave, 'utf8')).trim(), 'base64url');
else { clave = randomBytes(16); await writeFile(archivoClave, `${clave.toString('base64url')}\n`); }

// Las cartas escritas a mano van como foto: "imagen" se incrusta como data URL antes de cifrar.
for (const carta of contenido.cartas || []) {
  if (carta && typeof carta === 'object' && carta.imagen && !carta.imagen.startsWith('data:')) {
    const bytes = await readFile(path.join(privado, carta.imagen));
    carta.imagen = `data:image/jpeg;base64,${bytes.toString('base64')}`;
  }
}

const iv = randomBytes(12);
const c = createCipheriv('aes-128-gcm', clave, iv);
const cifrado = Buffer.concat([iv, c.update(Buffer.from(JSON.stringify(contenido))), c.final(), c.getAuthTag()]);

await mkdir(publico, { recursive: true });
await writeFile(path.join(publico, 'datos.enc'), cifrado);
if (!(await existe(path.join(publico, 'index.html')))) {
  await writeFile(path.join(publico, 'index.html'), `<!doctype html>
<html lang="es-CO">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <meta name="referrer" content="no-referrer">
  <title>Tienes una carta 💌</title>
  <meta name="description" content="Ábrela con calma">
  <meta property="og:title" content="Tienes una carta 💌">
  <meta property="og:description" content="Ábrela con calma">
  <meta property="og:image" content="${base}/og.png">
  <meta name="theme-color" content="#1A0B0E">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E🕯️%3C/text%3E%3C/svg%3E">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,400;1,500;1,600&family=Jost:wght@300;400;500&display=swap">
  <link rel="stylesheet" href="../../assets/velas.css">
  <script src="../../assets/velas.js" defer></script>
</head>
<body>
  <div class="ambiente" aria-hidden="true"></div>
  <main id="app"></main>
  <noscript><p style="color:#fff;text-align:center;padding:2rem">Esta carta necesita JavaScript.</p></noscript>
</body>
</html>
`);
}
const link = `${base}/v/${nombre}/#${clave.toString('base64url')}`;
await writeFile(path.join(privado, 'link.txt'), `${link}\n`);
console.log(`✓ v/${nombre}/datos.enc (${cifrado.length} bytes cifrados)`);
console.log(`  Link con clave (NO lo publiques): privado/velas-${nombre}/link.txt`);
