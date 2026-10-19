/**
 * Serves the UX prototype over HTTP so it can be opened on a phone on the same
 * network, which a `file://` page cannot do.
 *
 * Run it with `npm run prototype`, or double-click `abrir-prototipo.cmd`.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 5500);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

/**
 * Addresses to type on a phone, home network first.
 *
 * A machine often has several: VPNs and virtual adapters answer before the
 * Wi-Fi card, and those are the ones a phone cannot reach, so the usual home
 * ranges are ranked ahead of them.
 */
function lanAddresses() {
  const rank = (address) => {
    if (address.startsWith('192.168.')) return 0;
    if (address.startsWith('10.')) return 1;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) return 2;

    return 3;
  };

  return Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter((address) => address.family === 'IPv4' && !address.internal)
    .map((address) => address.address)
    .sort((left, right) => rank(left) - rank(right));
}

const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://local').pathname);
  const file = join(ROOT, normalize(path === '/' ? '/index.html' : path));

  // normalize() resolves any '..' first, so this keeps the server inside ROOT.
  if (!file.startsWith(ROOT)) {
    response.writeHead(403).end('forbidden');

    return;
  }

  try {
    const body = await readFile(file);

    response.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    response.end(body);
  } catch {
    response.writeHead(404).end('not found');
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `A porta ${PORT} já está em uso. Rode com outra: PORT=5501 npm run prototype`,
    );
    process.exit(1);
  }

  throw error;
});

server.listen(PORT, '0.0.0.0', () => {
  const [lan, ...others] = lanAddresses();

  console.log('\n  Protótipo de UX do Mercadô\n');
  console.log(`  Neste computador:  http://localhost:${PORT}`);

  if (lan) console.log(`  No celular:        http://${lan}:${PORT}`);
  for (const other of others) {
    console.log(`  (ou, por outra rede) http://${other}:${PORT}`);
  }

  console.log('\n  Ctrl+C para parar.\n');
});
