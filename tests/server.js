// A tiny web server for the tests: serves the app's files as-is, the way
// GitHub Pages does. (Python's built-in server drops connections when several
// tests load pages at once, which made tests fail at random.)
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const port = Number(process.argv[2]) || 8765;
const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.webp': 'image/webp',
    '.md': 'text/plain; charset=utf-8'
};

http.createServer((req, res) => {
    let file = path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (file.endsWith('/')) file += 'index.html';
    const full = path.join(root, file);
    if (!full.startsWith(root)) {
        res.writeHead(403).end();
        return;
    }
    fs.readFile(full, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
            return;
        }
        res.writeHead(200, { 'Content-Type': types[path.extname(full)] || 'application/octet-stream' });
        res.end(data);
    });
}).listen(port, () => console.log(`Serving ${root} at http://localhost:${port}/`));
