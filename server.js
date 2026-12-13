/**
 * *siete (AsteriscoSiete) — Servidor Producción Linux / DigitalOcean / Local
 * Cero dependencias externas (Node.js >= 18).
 * Sirve Kiosco POS (/), App Móvil (/movil), Videos MP4 con Range 206, Docs PDF/HTML
 * y APIs en vivo (/api/sync, /api/stations, /api/arrejuntao/results, /health).
 */
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.PORT || '3077', 10);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = __dirname;
const KIOSK_FILE = path.join(ROOT_DIR, 'demo', 'kiosco-demo.html');
const MOBILE_FILE = path.join(ROOT_DIR, 'demo', 'app-movil', 'index.html');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STATE_FILE = path.join(DATA_DIR, 'runtime-state.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8'
};

const defaultState = {
  bcvRate: 52.45,
  kioskLinked: false,
  userName: 'Carlos Mendoza',
  phone: '+58 412-555-4821',
  balanceBs: 14025.4,
  tickets: [
    {
      id: 'ARJ-882104',
      time: 'Hoy 08:25',
      category: 'EL ARREJUNTAO',
      title: 'EL ARREJUNTAO (01:00 PM)',
      detail: '05 León + 12 Caballo',
      amountBs: 100.0,
      prizeBs: 12000.0,
      method: 'Billetera *7'
    }
  ],
  stationOverrides: {}
};

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      return { ...defaultState, ...parsed, stationOverrides: parsed.stationOverrides || {} };
    }
  } catch (err) {
    console.warn('[*siete] No se pudo cargar estado previo, usando por defecto:', err.message);
  }
  return JSON.parse(JSON.stringify(defaultState));
}

function saveState(st) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(st, null, 2), 'utf8');
  } catch (err) {
    console.warn('[*siete] Aviso al guardar estado:', err.message);
  }
}

const syncState = loadState();
const resultsCache = new Map();

function nowHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function sendJson(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size < 1024 * 1024) chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function fetchHttps(urlStr) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      urlStr,
      { headers: { 'User-Agent': 'AsteriscoSiete-Kiosco/1.0' }, timeout: 8000 },
      (resp) => {
        const chunks = [];
        resp.on('data', (c) => chunks.push(c));
        resp.on('end', () => {
          if (resp.statusCode >= 200 && resp.statusCode < 300) {
            resolve(Buffer.concat(chunks));
          } else {
            reject(new Error(`HTTP ${resp.statusCode}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('Timeout'));
    });
  });
}

function serveStaticFile(req, res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 Not Found');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const total = stat.size;
    const isMedia = ext === '.mp4' || ext === '.mp3' || ext === '.wav';
    const cacheControl = isMedia ? 'public, max-age=3600' : 'no-store';

    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        let start = m[1] ? parseInt(m[1], 10) : 0;
        let end = m[2] ? parseInt(m[2], 10) : total - 1;
        if (isNaN(start) || start < 0) start = 0;
        if (isNaN(end) || end >= total) end = total - 1;
        if (start > end || start >= total) {
          res.writeHead(416, { 'Content-Range': `bytes */${total}` });
          return res.end();
        }
        const chunkLen = end - start + 1;
        res.writeHead(206, {
          'Content-Type': contentType,
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkLen,
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': cacheControl
        });
        const stream = fs.createReadStream(filePath, { start, end });
        stream.on('error', () => res.end());
        return stream.pipe(res);
      }
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': total,
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': cacheControl
    });
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => res.end());
    stream.pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(parsedUrl.pathname);

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      return res.end();
    }

    // Health check para DigitalOcean App Platform / Load Balancer
    if (pathname === '/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, app: 'asteriscosiete-kioskos', uptimeSec: Math.round(process.uptime()) });
    }

    // Resultados oficiales en vivo EL ARREJUNTAO
    if (pathname === '/api/arrejuntao/results' && req.method === 'GET') {
      const dateParam = /^\d{4}-\d{2}-\d{2}$/.test(parsedUrl.searchParams.get('date') || '')
        ? parsedUrl.searchParams.get('date')
        : todayISO();
      const cached = resultsCache.get(dateParam);
      if (cached && Date.now() - cached.ts < 60_000) {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': cached.buf.length,
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store'
        });
        return res.end(cached.buf);
      }
      try {
        const apiUrl = `https://backend.serviciosintegradostriple7.com/api/v1/products/el-arrejuntao/results/?date=${dateParam}`;
        const buf = await fetchHttps(apiUrl);
        resultsCache.set(dateParam, { ts: Date.now(), buf });
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': buf.length,
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store'
        });
        return res.end(buf);
      } catch {
        return sendJson(res, 502, { error: 'No se pudo consultar resultados oficiales', draws: [] });
      }
    }

    // Sincronización Kiosco POS <-> App Móvil
    if (pathname === '/api/sync' && req.method === 'GET') {
      return sendJson(res, 200, syncState);
    }

    if (pathname === '/api/sync/link' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      if (typeof payload.linked !== 'undefined') syncState.kioskLinked = Boolean(payload.linked);
      if (typeof payload.bcvRate === 'number' && payload.bcvRate > 0) syncState.bcvRate = payload.bcvRate;
      saveState(syncState);
      return sendJson(res, 200, syncState);
    }

    if (pathname === '/api/sync/tx' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      if (typeof payload.newBalanceBs === 'number') syncState.balanceBs = payload.newBalanceBs;
      if (payload.ticket && typeof payload.ticket === 'object') {
        syncState.tickets = [payload.ticket, ...(syncState.tickets || []).slice(0, 24)];
      }
      saveState(syncState);
      return sendJson(res, 200, syncState);
    }

    // Semáforos y disponibilidad de combustible (24 Estados)
    if (pathname === '/api/stations' && req.method === 'GET') {
      return sendJson(res, 200, { overrides: syncState.stationOverrides, serverTime: nowHHMM() });
    }

    if (pathname === '/api/stations/update' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      if (payload.code) {
        syncState.stationOverrides[String(payload.code)] = {
          traffic: String(payload.traffic || 'GREEN'),
          carsInQueue: parseInt(payload.carsInQueue || 0, 10),
          waitMin: parseInt(payload.waitMin || 0, 10),
          g91: Boolean(payload.g91),
          super97: Boolean(payload.super97),
          gasoil: Boolean(payload.gasoil),
          updatedBy: payload.updatedBy ? String(payload.updatedBy) : 'Operador',
          updatedAt: nowHHMM()
        };
        saveState(syncState);
      }
      return sendJson(res, 200, { ok: true, overrides: syncState.stationOverrides });
    }

    // Rutas principales
    if (pathname === '/' || pathname === '/index.html') {
      return serveStaticFile(req, res, KIOSK_FILE);
    }
    if (pathname === '/movil' || pathname === '/movil/' || pathname === '/app-movil' || pathname === '/app-movil/') {
      return serveStaticFile(req, res, MOBILE_FILE);
    }

    // Archivos estáticos seguros dentro de demo/ y docs/
    const rel = pathname.replace(/^\/+/, '');
    const safePath = path.resolve(ROOT_DIR, rel);
    const allowedDemo = path.resolve(ROOT_DIR, 'demo') + path.sep;
    const allowedDocs = path.resolve(ROOT_DIR, 'docs') + path.sep;
    if (!safePath.startsWith(allowedDemo) && !safePath.startsWith(allowedDocs)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('403 Forbidden');
    }

    return serveStaticFile(req, res, safePath);
  } catch (err) {
    console.error('[*siete] Error:', err);
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('500 Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[*siete] Servidor activo en http://${HOST}:${PORT}`);
  console.log(`  Kiosco POS:     http://localhost:${PORT}/`);
  console.log(`  App Movil:      http://localhost:${PORT}/movil`);
  console.log(`  Video Oficial:  http://localhost:${PORT}/docs/Video_Explicativo_AsteriscoSiete.html`);
  console.log(`  Inversionistas: http://localhost:${PORT}/docs/Presentacion_Inversionistas_AsteriscoSiete.html`);
});
