import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const types = { '.mjs':'text/javascript; charset=utf-8', '.html':'text/html; charset=utf-8', '.htm':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.gif':'image/gif', '.ico':'image/x-icon', '.webp':'image/webp', '.mp3':'audio/mpeg', '.ogg':'audio/ogg', '.wav':'audio/wav', '.mp4':'video/mp4', '.woff':'font/woff', '.woff2':'font/woff2', '.ttf':'font/ttf', '.otf':'font/otf', '.zip':'application/zip', '.obj':'text/plain; charset=utf-8', '.wasm':'application/wasm', '.json':'application/json; charset=utf-8' };
export function createSiteServer(directory) {
    const root = resolve(directory);
    return createServer(async (req, res) => {
        try {
            if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
            const url = new URL(req.url, 'http://localhost');
            let path = resolve(root, '.' + decodeURIComponent(url.pathname));
            if (path !== root && !path.startsWith(root + sep)) { res.writeHead(403); return res.end(); }
            const info = await stat(path);
            if (info.isDirectory()) {
                if (!url.pathname.endsWith('/')) { res.writeHead(301, { Location: url.pathname + '/' + url.search }); return res.end(); }
                path = resolve(path, 'index.html');
            }
            const data = await readFile(path);
            res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream', 'Content-Length': data.length, 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer', 'Cache-Control':'no-cache' });
            res.end(req.method === 'HEAD' ? undefined : data);
        } catch { res.writeHead(404, { 'Content-Type':'text/plain; charset=utf-8' }); res.end('页面不存在'); }
    });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const directory = fileURLToPath(new URL('../dist/', import.meta.url));
    const host = process.env.HOST || '127.0.0.1';
    const port = Number(process.env.PORT || 4173);
    const server = createSiteServer(directory);
    server.on('error', error => { console.error(error.message); process.exitCode = 1; });
    server.listen(port, host, () => console.log(`祝福工作台：http://${host}:${port}`));
}
