// Tiny local server for trying Thornwall Tactics in a browser.
// Serves only the game/ folder; the game itself needs no network.
//
//   node serve.ts        then open http://localhost:8080

import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'game');
const portNumber = Number(process.env.PORT ?? 8080);

const mimeByExtension: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((request, response) => {
  const asked = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  const relative = asked === '/' ? 'index.html' : asked.replace(/^\/+/, '');
  const target = path.resolve(gameDir, relative);
  if (!target.startsWith(gameDir + path.sep) && target !== gameDir) {
    response.writeHead(403).end('outside the game folder');
    return;
  }
  fs.readFile(target, (readError, bytes) => {
    if (readError) {
      response.writeHead(404).end('not found');
      return;
    }
    const type = mimeByExtension[path.extname(target)] ?? 'application/octet-stream';
    response.writeHead(200, { 'content-type': type }).end(bytes);
  });
});

server.listen(portNumber, () => {
  console.log(`Thornwall Tactics at http://localhost:${portNumber}`);
});
