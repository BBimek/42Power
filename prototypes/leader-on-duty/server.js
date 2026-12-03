// Zero-dependency web server for the "Leader on Duty" onboarding game.
// Serves the game from ./public, game content from ./content,
// and a small login + content-save API for the admin view.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..'); // repository root (for .env)
const PUBLIC_DIR = path.join(HERE, 'public');
const CONTENT_DIR = path.join(HERE, 'content');

// Load KEY=VALUE pairs from .env without overriding real environment variables.
function loadEnv(file) {
  if (!fs.existsSync(file)) return false;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return true;
}
if (!loadEnv(path.join(ROOT, '.env'))) {
  console.warn('No .env found. Run "make setup" (copies .env.example to .env).');
}

const PORT = Number(process.env.PORT || 8080);
const USERS = [
  { user: process.env.APP_ADMIN_USER, password: process.env.APP_ADMIN_PASSWORD, role: 'admin' },
  { user: process.env.APP_PLAYER_USER, password: process.env.APP_PLAYER_PASSWORD, role: 'player' },
].filter((u) => u.user && u.password);
const sessions = new Map(); // token -> { user, role }

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

// Resolve a request path inside a base folder; returns null on path traversal.
function safeJoin(base, reqPath) {
  const full = path.normalize(path.join(base, decodeURIComponent(reqPath)));
  return full.startsWith(base + path.sep) || full === base ? full : null;
}

function serveFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, { error: 'Not found' });
    send(res, 200, data, TYPES[path.extname(file)] || 'application/octet-stream');
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 2e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

function auth(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  return sessions.get(token);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'POST' && url.pathname === '/api/login') {
      const { user, password } = await readBody(req);
      const found = USERS.find((u) => u.user === user && u.password === password);
      if (!found) return send(res, 401, { error: 'Invalid username or password' });
      const token = crypto.randomBytes(24).toString('hex');
      sessions.set(token, { user: found.user, role: found.role });
      return send(res, 200, { token, user: found.user, role: found.role });
    }
    // Admin: overwrite one JSON content file (validated as JSON first).
    if (req.method === 'PUT' && url.pathname.startsWith('/api/content/')) {
      const session = auth(req);
      if (!session || session.role !== 'admin') return send(res, 403, { error: 'Admin login required' });
      const file = safeJoin(CONTENT_DIR, url.pathname.slice('/api/content/'.length));
      if (!file || !file.endsWith('.json')) return send(res, 400, { error: 'Invalid file' });
      const body = await readBody(req);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(body, null, 2) + '\n');
      return send(res, 200, { ok: true });
    }
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
    if (url.pathname.startsWith('/content/')) {
      const file = safeJoin(CONTENT_DIR, url.pathname.slice('/content/'.length));
      return file ? serveFile(res, file) : send(res, 400, { error: 'Invalid path' });
    }
    const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const file = safeJoin(PUBLIC_DIR, rel);
    return file ? serveFile(res, file) : send(res, 400, { error: 'Invalid path' });
  } catch (err) {
    return send(res, 400, { error: String(err.message || err) });
  }
});

server.listen(PORT, () => {
  console.log(`Leader on Duty is running at http://localhost:${PORT}`);
  console.log(`Users configured: ${USERS.map((u) => `${u.user} (${u.role})`).join(', ') || 'none'}`);
});
