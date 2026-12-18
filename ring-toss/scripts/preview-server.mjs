#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');
const port = Number(process.env.PORT || process.argv[2] || 8765);
const host = '127.0.0.1';

// 忽略终端挂断信号与标准流断开异常，确保会话关闭后常驻守护进程不退出
process.on('SIGHUP', () => {});
process.stdout?.on?.('error', () => {});
process.stderr?.on?.('error', () => {});

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  try {
    const rawUrl = new URL(req.url || '/', `http://${host}:${port}`);
    let pathname = decodeURIComponent(rawUrl.pathname);

    if (pathname.endsWith('/')) {
      pathname += 'index.html';
    }

    const resolved = path.resolve(repoRoot, '.' + pathname);
    if (!resolved.startsWith(repoRoot)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
      res.writeHead(301, { Location: rawUrl.pathname + '/' });
      res.end();
      return;
    }

    if (!fs.existsSync(resolved)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const stat = fs.statSync(resolved);
    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Cache-Control': 'no-store'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(resolved);
    stream.on('error', () => {
      if (!res.headersSent) res.writeHead(500);
      res.destroy();
    });
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  } catch (err) {
    res.writeHead(500);
    res.end(String(err));
  }
});

server.listen(port, host, () => {
  console.log(`Neon Ring Toss preview server listening at http://${host}:${port}/ring-toss/`);
});
