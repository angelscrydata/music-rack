// Tiny static server for music rack. No dependencies.
// Serves the rack and its tools on http://localhost:5190 (localhost counts as secure, so the mic works).
// If that port is busy, it tries the next one up.
const http = require('http');
const fs = require('fs');
const path = require('path');

const START = Number(process.env.PORT) || 5190;
const ROOT = __dirname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT + path.sep) || path.basename(file).startsWith('.')) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

function listen(port) {
  server.once('error', err => {
    if (err.code === 'EADDRINUSE' && port < START + 20) {
      console.log(`port ${port} is busy, trying ${port + 1}`);
      listen(port + 1);
    } else {
      console.error(err.message);
      process.exit(1);
    }
  });
  server.listen(port, '127.0.0.1');
}
server.on('listening', () => console.log(`music rack → http://localhost:${server.address().port}`));
listen(START);
