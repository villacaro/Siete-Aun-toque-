/**
 * *siete (AsteriscoSiete) — Servidor Producción Linux / DigitalOcean / Local
 * Cero dependencias externas (Node.js >= 18).
 * - Kiosco POS (/), App Móvil (/movil), Videos MP4 con Range 206, Docs PDF/HTML
 * - Sistema de Super Usuario (/admin-usuarios) + Acceso Privado (/acceso)
 * - Control de Visto + Presencia EN VIVO en tiempo real (/api/auth/ping)
 * - APIs en vivo (/api/sync, /api/stations, /api/arrejuntao/results, /health)
 */
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = parseInt(process.env.PORT || '3077', 10);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = __dirname;
const KIOSK_FILE = path.join(ROOT_DIR, 'demo', 'kiosco-demo.html');
const MOBILE_FILE = path.join(ROOT_DIR, 'demo', 'app-movil', 'index.html');
const FASE1_FILE = path.join(ROOT_DIR, 'aplicacion-primera-fase', 'index.html');
const FASE1_ADMIN_FILE = path.join(ROOT_DIR, 'aplicacion-primera-fase', 'admin.html');
const ESTUDIO_FILE = path.join(ROOT_DIR, 'estudio-arrejuntao', 'index.html');
const ACCESS_FILE = path.join(ROOT_DIR, 'demo', 'acceso-presentacion.html');
const ADMIN_USERS_FILE = path.join(ROOT_DIR, 'demo', 'admin-usuarios.html');
const PDVSA_FILE = path.join(ROOT_DIR, 'demo', 'vista-pdvsa.html');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STATE_FILE = path.join(DATA_DIR, 'runtime-state.json');
const AUTH_DB_FILE = path.join(DATA_DIR, 'auth-db.json');
const AUTH_SECRET_FILE = path.join(DATA_DIR, 'auth-secret.txt');

const SESSION_COOKIE = 'siete_session';
const ONLINE_WINDOW_MS = 45_000; // 45s para considerar "EN VIVO AHORA"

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

fs.mkdirSync(DATA_DIR, { recursive: true });

// ============================================================================
// SEGURIDAD: HASH SCRYPT + COOKIE FIRMADA HMAC-SHA256 + BASE PERSISTENTE
// ============================================================================
function loadOrCreateSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  try {
    if (fs.existsSync(AUTH_SECRET_FILE)) {
      const s = fs.readFileSync(AUTH_SECRET_FILE, 'utf8').trim();
      if (s.length >= 32) return s;
    }
  } catch {}
  const secret = crypto.randomBytes(32).toString('hex');
  try { fs.writeFileSync(AUTH_SECRET_FILE, secret, { encoding: 'utf8', mode: 0o600 }); } catch {}
  return secret;
}

const SESSION_SECRET = loadOrCreateSecret();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

// Cifrado AES-256-GCM solo para que el Super Usuario pueda consultar con 👁️ la clave asignada a un invitado
function encryptGuestHint(plain) {
  const key = crypto.createHash('sha256').update(SESSION_SECRET).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptGuestHint(blob) {
  if (!blob || !blob.includes(':')) return '';
  try {
    const [ivHex, tagHex, encHex] = blob.split(':');
    const key = crypto.createHash('sha256').update(SESSION_SECRET).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

function signSessionToken(payloadObj) {
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payloadB64, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const obj = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (obj.exp && Date.now() > obj.exp) return null;
    return obj;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

function loadAuthDb() {
  try {
    if (fs.existsSync(AUTH_DB_FILE)) {
      const db = JSON.parse(fs.readFileSync(AUTH_DB_FILE, 'utf8'));
      db.users = Array.isArray(db.users) ? db.users : [];
      db.logs = Array.isArray(db.logs) ? db.logs : [];
      db.settings = { protectVideo: false, ...(db.settings || {}) };
      if (!db.superadmin || !db.superadmin.passwordHash) {
        db.superadmin = {
          id: 'superadmin',
          username: 'superadmin',
          name: 'Super Usuario *siete',
          role: 'SUPERADMIN',
          passwordHash: hashPassword(process.env.SUPERADMIN_PASSWORD || 'Siete2026*')
        };
      }
      return db;
    }
  } catch (err) {
    console.warn('[*siete] Error leyendo auth-db.json, inicializando nuevo:', err.message);
  }
  const fresh = {
    superadmin: {
      id: 'superadmin',
      username: 'superadmin',
      name: 'Super Usuario *siete',
      role: 'SUPERADMIN',
      passwordHash: hashPassword(process.env.SUPERADMIN_PASSWORD || 'Siete2026*')
    },
    settings: {
      protectVideo: false
    },
    users: [],
    logs: []
  };
  saveAuthDb(fresh);
  return fresh;
}

function saveAuthDb(db) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(AUTH_DB_FILE, JSON.stringify(db, null, 2), 'utf8');
  } catch (err) {
    console.warn('[*siete] Error guardando auth-db.json:', err.message);
  }
}

const authDb = loadAuthDb();

function addAuditLog(username, name, action) {
  authDb.logs.unshift({
    ts: new Date().toISOString(),
    username,
    name: name || username,
    action
  });
  if (authDb.logs.length > 120) authDb.logs.length = 120;
  saveAuthDb(authDb);
}

function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  const sess = verifySessionToken(cookies[SESSION_COOKIE]);
  if (!sess) return null;

  if (sess.role === 'SUPERADMIN' && sess.uid === 'superadmin') {
    return {
      id: 'superadmin',
      username: authDb.superadmin.username,
      name: authDb.superadmin.name,
      role: 'SUPERADMIN',
      active: true,
      canSeeDocs: true,
      canSeeVideo: true
    };
  }

  const u = authDb.users.find((x) => x.id === sess.uid);
  if (!u) return null;
  if (!u.active) return null;
  if (u.expiresAt && Date.now() > new Date(u.expiresAt).getTime()) return null;
  if (sess.ver && u.tokenVersion && sess.ver !== u.tokenVersion) return null;
  return u;
}

function isProtectedPath(pathname) {
  if (pathname === '/docs/Presentacion_Inversionistas_AsteriscoSiete.html') return 'DOCS';
  if (pathname === '/pdvsa' || pathname === '/pdvsa/') return 'PDVSA';
  if (pathname.startsWith('/docs/') && pathname.toLowerCase().endsWith('.pdf')) return 'DOCS';
  if (
    authDb.settings.protectVideo &&
    (pathname === '/docs/Video_Explicativo_AsteriscoSiete.html' ||
      (pathname.startsWith('/docs/') && pathname.toLowerCase().endsWith('.mp4')))
  ) {
    return 'VIDEO';
  }
  return null;
}

function serializeUserForAdmin(u) {
  const now = Date.now();
  const hbMs = u.lastHeartbeatAt ? new Date(u.lastHeartbeatAt).getTime() : 0;
  const isOnlineNow = Boolean(u.active && hbMs && now - hbMs <= ONLINE_WINDOW_MS);
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    role: u.role || 'INVESTOR',
    active: Boolean(u.active),
    createdAt: u.createdAt,
    expiresAt: u.expiresAt || null,
    canSeeDocs: u.canSeeDocs !== false,
    canSeePdvsa: u.canSeePdvsa !== false,
    canSeeVideo: u.canSeeVideo !== false,
    viewedPresentation: Boolean(u.viewedPresentation),
    firstViewedAt: u.firstViewedAt || null,
    lastViewedAt: u.lastViewedAt || null,
    viewCount: u.viewCount || 0,
    accessCount: u.accessCount || 0,
    lastAccessAt: u.lastAccessAt || null,
    lastHeartbeatAt: u.lastHeartbeatAt || null,
    isOnlineNow,
    currentPage: u.currentPage || null,
    currentSlide: u.currentSlide || null,
    maxSlideSeen: u.maxSlideSeen || 0,
    guestKey: u.passwordEnc ? decryptGuestHint(u.passwordEnc) : ''
  };
}

// ============================================================================
// ESTADO RUNTIME KIOSCO / APP MÓVIL / SEMÁFOROS
// ============================================================================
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
  stationOverrides: {},
  v1Orders: [],
  v1FraudLogs: [],
  v1TreasuryMovements: [],
  v1Clients: [
    {
      name: 'Carolina Del C Villalobos',
      ci: 'V-8098897',
      phone: '0414-4523610',
      email: 'carolina.villalobos7@gmail.com',
      createdAt: '2026-12-27T12:00:00.000Z'
    }
  ],
  v1BankConfig: {
    bank: '0102 · Banco de Venezuela',
    bankCode: '0102',
    accountType: 'VES',
    accountNumber: '01020105570000595829',
    rif: 'V08098897',
    pagoMovilCi: '8098897',
    phone: '0414-4523610',
    holder: 'Carolina Del C Villalobos',
    bdvDesc: 'BANCO DE VENEZUELA (0102) VES · 01020105570000595829',
    bdvCommInPct: 1.5,
    bdvCommOutPct: 0.3,
    bancamigaDesc: 'BANCAMIGA (0172) PAGO MÓVIL',
    bancamigaPhone: '',
    bancamigaRif: 'V08098897',
    bancamigaCommInPct: 1.5,
    bancamigaCommOutPct: 0.3,
    interbankInPct: 0.3,
    interbankOutPct: 0.3,
    fixedFeeBs: 0
  }
};

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      return {
        ...defaultState,
        ...parsed,
        stationOverrides: parsed.stationOverrides || {},
        v1Orders: Array.isArray(parsed.v1Orders) ? parsed.v1Orders : [],
        v1FraudLogs: Array.isArray(parsed.v1FraudLogs) ? parsed.v1FraudLogs : [],
        v1TreasuryMovements: Array.isArray(parsed.v1TreasuryMovements) ? parsed.v1TreasuryMovements : [],
        v1Clients: Array.isArray(parsed.v1Clients) && parsed.v1Clients.length ? parsed.v1Clients : defaultState.v1Clients,
        v1BankConfig: { ...defaultState.v1BankConfig, ...(parsed.v1BankConfig || {}) },
        estudioDraws: Array.isArray(parsed.estudioDraws) ? parsed.estudioDraws : []
      };
    }
  } catch (err) {
    console.warn('[*siete] No se pudo cargar estado previo:', err.message);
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
// Normalizar tickets existentes de EL ARREJUNTAO al Sorteo 11:00 PM del 28/12/2026
(function migrateTicketsToTargetDraw() {
  let touched = false;
  (syncState.v1Orders || []).forEach((o) => {
    if (o.category === 'EL ARREJUNTAO' && (o.drawDate !== '2026-12-28' || o.drawHour !== '11:00 PM')) {
      o.drawDate = '2026-12-28';
      o.drawHour = '11:00 PM';
      o.title = 'EL ARREJUNTAO (11:00 PM · 28/12/2026)';
      if (Array.isArray(o.plays)) {
        o.plays = o.plays.map((p) => ({ ...p, drawHour: '11:00 PM', drawDate: '2026-12-28' }));
      }
      touched = true;
    }
  });
  if (touched) saveState(syncState);
})();
const resultsCache = new Map();
const v1SseClients = new Set();

function broadcastV1Event(eventName, data = {}) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify({ ...data, ts: Date.now() })}\n\n`;
  for (const clientRes of Array.from(v1SseClients)) {
    try {
      clientRes.write(frame);
    } catch {
      v1SseClients.delete(clientRes);
    }
  }
}

function nowHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ============================================================================
// ESCUDO ANTIFRAUDE PAGO MÓVIL / TRANSFERENCIA (NIVEL 1)
// ============================================================================
const FAKE_REF_PATTERNS = new Set([
  '000000', '111111', '222222', '333333', '444444', '555555', '666666', '777777', '888888', '999999',
  '123456', '654321', '012345', '543210', '987654', '1234567', '12345678', '123456789', '00000000'
]);

const EDITOR_SIGNATURES = [
  { key: 'adobe photoshop', label: 'Adobe Photoshop' },
  { key: 'photoshop', label: 'Photoshop' },
  { key: 'picsart', label: 'PicsArt' },
  { key: 'canva', label: 'Canva' },
  { key: 'pixellab', label: 'PixelLab' },
  { key: 'snapseed', label: 'Snapseed' },
  { key: 'gimp', label: 'GIMP' },
  { key: 'photopea', label: 'Photopea' },
  { key: 'capcut', label: 'CapCut' },
  { key: 'illustrator', label: 'Adobe Illustrator' },
  { key: 'lightroom', label: 'Lightroom' },
  { key: 'inshot', label: 'InShot' },
  { key: 'remini', label: 'Remini' },
  { key: 'paint.net', label: 'Paint.NET' },
  { key: 'figma', label: 'Figma' },
  { key: 'affinity', label: 'Affinity Photo' },
  { key: 'coreldraw', label: 'CorelDRAW' }
];

function hammingDistanceHex(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== hexB.length) return 999;
  let dist = 0;
  for (let i = 0; i < hexA.length; i++) {
    let x = parseInt(hexA[i], 16) ^ parseInt(hexB[i], 16);
    while (x) {
      dist += x & 1;
      x >>= 1;
    }
  }
  return dist;
}

function inspectReceiptImage(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.includes('base64,')) {
    return { hasImage: false, sha256: null, byteLength: 0, editors: [] };
  }
  try {
    const b64 = dataUrl.slice(dataUrl.indexOf('base64,') + 7);
    const buf = Buffer.from(b64, 'base64');
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const headLatin = buf.slice(0, Math.min(buf.length, 65536)).toString('latin1').toLowerCase();
    const tailLatin = buf.length > 65536 ? buf.slice(-16384).toString('latin1').toLowerCase() : '';
    const sample = headLatin + tailLatin;
    const editors = [];
    for (const sig of EDITOR_SIGNATURES) {
      if (sample.includes(sig.key) && !editors.includes(sig.label)) {
        editors.push(sig.label);
      }
    }
    return { hasImage: true, sha256, byteLength: buf.length, editors };
  } catch {
    return { hasImage: false, sha256: null, byteLength: 0, editors: [] };
  }
}

function formatVeDateParts(ms) {
  const veMs = Number(ms) - 4 * 3600 * 1000;
  const d = new Date(veMs);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return {
    isoDate: `${yyyy}-${mm}-${dd}`,
    hhmm: `${hh}:${mi}`,
    hhmmss: `${hh}:${mi}:${ss}`,
    display: `${dd}/${mm}/${yyyy} ${hh}:${mi}:${ss}`
  };
}

function analyzePaymentFraud(payload, existingOrders) {
  const flags = [];
  let score = 0;
  let blocked = false;
  let blockReason = '';

  const nowMs = Date.now();
  const betVe = formatVeDateParts(nowMs);
  const rawRef = String(payload.ref || '').trim();
  const cleanRef = rawRef.replace(/\D/g, '');
  const refLast6 = cleanRef.slice(-6);
  const dHash = String(payload.imageDHash || '').trim().toLowerCase();
  const imgW = Number(payload.imageWidth || 0);
  const imgH = Number(payload.imageHeight || 0);
  const imgInfo = inspectReceiptImage(payload.screenshotDataUrl);

  // 1. Validación básica de referencia (solo bloquea si es vacía/inválida o patrón 000000 / 123456)
  if (cleanRef.length < 6 || cleanRef.length > 16) {
    blocked = true;
    blockReason = 'Número de referencia inválido: debe tener entre 6 y 16 dígitos numéricos reales del banco.';
  } else if (/^(\d)\1+$/.test(cleanRef) || FAKE_REF_PATTERNS.has(cleanRef) || FAKE_REF_PATTERNS.has(refLast6)) {
    blocked = true;
    blockReason = `Referencia rechazada por patrón genérico (#${cleanRef}). Ingresa la referencia real de tu banco.`;
  }

  // 2. Regla estricta de 3 minutos (máximo 5 minutos) entre el pago y la apuesta (Hora VE UTC-4)
  //    Si cumple <= 5 min y 0 alertas -> Aprobado automático; si excede 5 min u otra alerta -> En verificación (aprobación manual).
  const payDateRaw = String(payload.paymentDate || '').trim();
  const payTimeRaw = String(payload.paymentTime || '').trim();
  const fileLastMod = Number(payload.fileLastModified || 0);

  let paymentTimeIso = '';
  let diffSeconds = null;
  let fileDiffSeconds = null;
  let timeStatus = 'OVER_5M'; // EXACT (<=3m) | NEAR (<=5m) | OVER_5M (>5m) | WRONG_DAY | FUTURE
  let timeLabel = `⏳ Sin hora de pago verificada — Requiere aprobación manual`;
  let requiresManual = false;

  if (/^\d{4}-\d{2}-\d{2}$/.test(payDateRaw) && /^\d{2}:\d{2}(:\d{2})?$/.test(payTimeRaw)) {
    const timeFull = payTimeRaw.length === 5 ? `${payTimeRaw}:00` : payTimeRaw;
    const payMs = Date.parse(`${payDateRaw}T${timeFull}-04:00`);
    if (!Number.isNaN(payMs)) {
      paymentTimeIso = new Date(payMs).toISOString();
      diffSeconds = Math.round((nowMs - payMs) / 1000);
      const absSec = Math.abs(diffSeconds);
      const absMin = Math.floor(absSec / 60);
      const remSec = absSec % 60;
      const deltaTxt = absMin > 0 ? `${absMin}m ${remSec}s` : `${absSec}s`;

      if (payDateRaw !== betVe.isoDate) {
        timeStatus = 'WRONG_DAY';
        timeLabel = `🚨 Día distinto (${payDateRaw} vs ${betVe.isoDate}) — Aprobación manual`;
        requiresManual = true;
        score += 60;
        flags.push(`Fecha del pago (${payDateRaw}) no coincide con el día de la apuesta (${betVe.isoDate}) — Requiere aprobación manual`);
      } else if (diffSeconds < -120) {
        timeStatus = 'FUTURE';
        timeLabel = `⚠️ Hora del pago adelantada (+${deltaTxt}) — Aprobación manual`;
        requiresManual = true;
        score += 30;
        flags.push(`Hora del pago (${payTimeRaw}) está adelantada respecto a la apuesta (${betVe.hhmm}) — Requiere aprobación manual`);
      } else if (absSec <= 180) {
        timeStatus = 'EXACT';
        timeLabel = `✅ Dentro de 3 min (Δ ${deltaTxt} · mismo día VE)`;
      } else if (absSec <= 300) {
        timeStatus = 'NEAR';
        timeLabel = `🟢 Dentro del máximo 5 min (Δ ${deltaTxt} · mismo día VE)`;
      } else {
        timeStatus = 'OVER_5M';
        timeLabel = `⏳ Excede 5 min (Δ ${Math.round(absSec / 60)} min) — En verificación (aprobación manual)`;
        requiresManual = true;
        score += 35;
        flags.push(`El pago excede el máximo de 5 minutos respecto a la apuesta (${payTimeRaw} vs ${betVe.hhmm}, Δ ${Math.round(absSec / 60)} min) — Aprobación manual`);
      }
    } else {
      requiresManual = true;
    }
  } else {
    requiresManual = true;
  }

  if (fileLastMod > 0) {
    fileDiffSeconds = Math.round((nowMs - fileLastMod) / 1000);
    const fileVe = formatVeDateParts(fileLastMod);
    if (fileVe.isoDate !== betVe.isoDate) {
      requiresManual = true;
      score += 35;
      flags.push(`La captura fue tomada otro día (${fileVe.display} VE) — Aprobación manual`);
    } else if (fileDiffSeconds > 300) {
      requiresManual = true;
      score += 25;
      flags.push(`La captura tiene ${Math.round(fileDiffSeconds / 60)} min de antigüedad (máx. 5 min · ${fileVe.hhmm} VE) — Aprobación manual`);
    }
  }

  // 3. Revisión de Referencia / Comprobante repetido — NUNCA rechaza automáticamente el pago;
  //    siempre lo recibe en PENDIENTE y levanta alerta clara para decisión en el Panel Administrativo.
  let alertReason = '';
  const dupRef = (existingOrders || []).find((o) => {
    if (o.status === 'RECHAZADO') return false;
    const oClean = String(o.ref || '').replace(/\D/g, '');
    if (!oClean) return false;
    return oClean === cleanRef || (oClean.length >= 6 && oClean.slice(-6) === refLast6);
  });
  if (dupRef) {
    const dupDiffSec = Math.abs(Math.round((nowMs - Date.parse(dupRef.createdAt || nowMs)) / 1000));
    score += 70;
    alertReason = `Referencia #${cleanRef} ya registrada en ticket ${dupRef.id} (${dupRef.customerName}, hace ${dupDiffSec < 120 ? dupDiffSec + ' seg' : Math.round(dupDiffSec / 60) + ' min'})`;
    flags.push(`🚨 ${alertReason}`);
  }

  if (imgInfo.hasImage) {
    const dupExact = (existingOrders || []).find(
      (o) => o.status !== 'RECHAZADO' && o.fraudCheck && o.fraudCheck.imageSha256 && o.fraudCheck.imageSha256 === imgInfo.sha256
    );
    if (dupExact) {
      score += 65;
      const msg = `Mismo archivo de captura ya enviado en ticket ${dupExact.id}`;
      if (!alertReason) alertReason = msg;
      flags.push(`🚨 ${msg}`);
    } else if (dHash && dHash.length === 16) {
      // Solo aviso suave si la imagen es casi idéntica (<=2 bits); dos recibos reales del mismo banco NO deben bloquearse
      const dupVisual = (existingOrders || []).find((o) => {
        if (o.status === 'RECHAZADO') return false;
        const prevHash = o.fraudCheck && o.fraudCheck.imageDHash;
        return prevHash && prevHash.length === 16 && hammingDistanceHex(prevHash, dHash) <= 2;
      });
      if (dupVisual) {
        score += 20;
        flags.push(`Aviso: captura visualmente muy parecida al ticket ${dupVisual.id} (verificar monto y hora en recibo)`);
      }
    }
  }

  // 4. Análisis forense de posible montaje / edición (solo alerta en Admin, nunca rechaza al cliente)
  if (imgInfo.editors.length > 0) {
    score += 65;
    const msg = `Posible montaje: metadatos de edición detectados (${imgInfo.editors.join(', ')})`;
    if (!alertReason) alertReason = msg;
    flags.push(`🚨 ${msg}`);
  }
  if (!imgInfo.hasImage) {
    score += 30;
    flags.push('Enviado sin captura del comprobante (verificar referencia directo en BDV)');
  } else {
    if (imgInfo.byteLength < 10000) {
      score += 20;
      flags.push(`Archivo liviano (${Math.round(imgInfo.byteLength / 1024)} KB)`);
    }
    if ((imgW > 0 && imgW < 220) || (imgH > 0 && imgH < 220)) {
      score += 20;
      flags.push(`Captura recortada o pequeña (${imgW}×${imgH}px)`);
    }
  }
  if (!String(payload.senderBank || '').trim()) {
    score += 10;
    flags.push('No especificó banco emisor');
  }
  if (!String(payload.senderPhone || '').replace(/\D/g, '')) {
    score += 10;
    flags.push('No especificó teléfono de origen');
  }

  const level = blocked || score >= 60 ? 'HIGH' : score >= 25 ? 'MEDIUM' : 'LOW';
  const finalRequiresManual = Boolean(requiresManual || flags.length > 0 || score > 0);
  return {
    blocked,
    blockReason,
    alertReason,
    requiresManual: finalRequiresManual,
    level,
    score: Math.min(100, score),
    flags,
    cleanRef,
    betTimeVe: betVe.display,
    paymentDate: payDateRaw || betVe.isoDate,
    paymentTime: payTimeRaw || betVe.hhmm,
    paymentTimeIso,
    diffSeconds,
    fileLastModified: fileLastMod || null,
    fileTimeVe: fileLastMod > 0 ? formatVeDateParts(fileLastMod).display : '',
    fileDiffSeconds,
    timeStatus,
    timeLabel,
    imageSha256: imgInfo.sha256,
    imageDHash: dHash || null,
    editors: imgInfo.editors,
    byteLength: imgInfo.byteLength
  };
}

function sendJson(res, status, obj, extraHeaders = {}) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size < maxBytes) chunks.push(chunk);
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
    req.on('timeout', () => req.destroy(new Error('Timeout')));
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

// ============================================================================
// SERVIDOR HTTP PRINCIPAL
// ============================================================================
const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(parsedUrl.pathname);

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      return res.end();
    }

    // Health check
    if (pathname === '/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, app: 'asteriscosiete-kioskos', uptimeSec: Math.round(process.uptime()) });
    }

    // --- AUTENTICACIÓN (SUPER USUARIO E INVITADOS) ---
    if (pathname === '/api/auth/me' && req.method === 'GET') {
      const user = getAuthenticatedUser(req);
      if (!user) return sendJson(res, 200, { authenticated: false });
      return sendJson(res, 200, {
        authenticated: true,
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role || 'INVESTOR',
          canSeeDocs: user.canSeeDocs !== false,
          canSeeVideo: user.canSeeVideo !== false
        }
      });
    }

    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const { username, password } = await readJsonBody(req);
      const uNorm = String(username || '').trim().toLowerCase();
      const pStr = String(password || '');

      // 1. Verificar Super Usuario (acepta "superadmin" o "admin" como alias)
      if (uNorm === authDb.superadmin.username.toLowerCase() || uNorm === 'admin') {
        if (!verifyPassword(pStr, authDb.superadmin.passwordHash)) {
          return sendJson(res, 401, { ok: false, error: 'Contraseña de Super Usuario incorrecta.' });
        }
        const token = signSessionToken({
          uid: 'superadmin',
          role: 'SUPERADMIN',
          exp: Date.now() + 7 * 86400_000
        });
        addAuditLog(authDb.superadmin.username, authDb.superadmin.name, 'Inició sesión (Super Usuario)');
        return sendJson(
          res,
          200,
          {
            ok: true,
            user: {
              id: 'superadmin',
              username: authDb.superadmin.username,
              name: authDb.superadmin.name,
              role: 'SUPERADMIN'
            }
          },
          { 'Set-Cookie': `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800` }
        );
      }

      // 2. Verificar usuario invitado
      const u = authDb.users.find((x) => x.username.toLowerCase() === uNorm);
      if (!u || !verifyPassword(pStr, u.passwordHash)) {
        return sendJson(res, 401, { ok: false, error: 'Usuario o contraseña incorrectos.' });
      }
      if (!u.active) {
        return sendJson(res, 403, { ok: false, error: 'Este acceso está suspendido. Contacta al administrador de *siete.' });
      }
      if (u.expiresAt && Date.now() > new Date(u.expiresAt).getTime()) {
        return sendJson(res, 403, { ok: false, error: 'Tu acceso temporal ha vencido. Solicita renovación al administrador.' });
      }

      u.accessCount = (u.accessCount || 0) + 1;
      u.lastAccessAt = new Date().toISOString();
      u.lastHeartbeatAt = new Date().toISOString();
      saveAuthDb(authDb);
      addAuditLog(u.username, u.name, 'Inició sesión en Sala Privada');

      const token = signSessionToken({
        uid: u.id,
        role: u.role || 'INVESTOR',
        ver: u.tokenVersion || 1,
        exp: Date.now() + 7 * 86400_000
      });
      return sendJson(
        res,
        200,
        { ok: true, user: { id: u.id, username: u.username, name: u.name, role: u.role || 'INVESTOR' } },
        { 'Set-Cookie': `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800` }
      );
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      const user = getAuthenticatedUser(req);
      if (user && user.role !== 'SUPERADMIN') {
        const rec = authDb.users.find((x) => x.id === user.id);
        if (rec) {
          rec.lastHeartbeatAt = null;
          saveAuthDb(authDb);
        }
      }
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` }
      );
    }

    // Heartbeat en tiempo real desde la Presentación (marca VISTO + EN VIVO AHORA + lámina)
    if (pathname === '/api/auth/ping' && req.method === 'POST') {
      const user = getAuthenticatedUser(req);
      if (!user) return sendJson(res, 401, { ok: false, error: 'Sesión no válida o revocada' });
      const payload = await readJsonBody(req);
      if (user.role !== 'SUPERADMIN') {
        const rec = authDb.users.find((x) => x.id === user.id);
        if (rec) {
          const nowIso = new Date().toISOString();
          const firstTime = !rec.viewedPresentation;
          rec.viewedPresentation = true;
          if (!rec.firstViewedAt) rec.firstViewedAt = nowIso;
          rec.lastViewedAt = nowIso;
          rec.lastHeartbeatAt = nowIso;
          if (payload.page) rec.currentPage = String(payload.page).slice(0, 80);
          const sl = parseInt(payload.slide || 0, 10);
          if (sl > 0) {
            rec.currentSlide = sl;
            if (sl > (rec.maxSlideSeen || 0)) rec.maxSlideSeen = sl;
          }
          if (payload.event === 'open') {
            rec.viewCount = (rec.viewCount || 0) + 1;
            addAuditLog(rec.username, rec.name, firstTime ? 'Abrió la Presentación por primera vez (VISTO)' : 'Volvió a abrir la Presentación');
          } else {
            saveAuthDb(authDb);
          }
        }
      }
      return sendJson(res, 200, { ok: true, role: user.role, name: user.name });
    }

    // --- PANEL SUPER USUARIO (/api/admin/*) ---
    if (pathname.startsWith('/api/admin/')) {
      const actor = getAuthenticatedUser(req);
      if (!actor || actor.role !== 'SUPERADMIN') {
        return sendJson(res, 403, { ok: false, error: 'Acceso restringido al Super Usuario.' });
      }

      if (pathname === '/api/admin/users' && req.method === 'GET') {
        return sendJson(res, 200, {
          ok: true,
          superadmin: { username: authDb.superadmin.username, name: authDb.superadmin.name },
          settings: authDb.settings,
          users: authDb.users.map(serializeUserForAdmin),
          logs: authDb.logs.slice(0, 40)
        });
      }

      if (pathname === '/api/admin/users' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim();
        const username = String(body.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
        const password = String(body.password || '').trim();
        const expiryDays = parseInt(body.expiryDays || 0, 10);

        if (!name || !username || password.length < 4) {
          return sendJson(res, 400, { ok: false, error: 'Nombre, usuario y contraseña (mín. 4 caracteres) son obligatorios.' });
        }
        if (username === 'superadmin' || username === 'admin' || authDb.users.some((x) => x.username.toLowerCase() === username)) {
          return sendJson(res, 409, { ok: false, error: `El usuario "${username}" ya existe.` });
        }

        const newUser = {
          id: 'u_' + crypto.randomBytes(6).toString('hex'),
          name,
          username,
          role: 'INVESTOR',
          passwordHash: hashPassword(password),
          passwordEnc: encryptGuestHint(password),
          tokenVersion: 1,
          active: true,
          createdAt: new Date().toISOString(),
          expiresAt: expiryDays > 0 ? new Date(Date.now() + expiryDays * 86400_000).toISOString() : null,
          canSeeDocs: body.canSeeDocs !== false,
          canSeePdvsa: body.canSeePdvsa !== false,
          canSeeVideo: body.canSeeVideo !== false,
          viewedPresentation: false,
          firstViewedAt: null,
          lastViewedAt: null,
          viewCount: 0,
          accessCount: 0,
          lastAccessAt: null,
          lastHeartbeatAt: null,
          currentPage: null,
          currentSlide: null,
          maxSlideSeen: 0
        };
        authDb.users.unshift(newUser);
        addAuditLog('superadmin', authDb.superadmin.name, `Creó usuario @${username} (${name})`);
        return sendJson(res, 201, { ok: true, user: serializeUserForAdmin(newUser) });
      }

      const userIdMatch = /^\/api\/admin\/users\/([a-zA-Z0-9_-]+)$/.exec(pathname);
      if (userIdMatch) {
        const targetId = userIdMatch[1];
        const idx = authDb.users.findIndex((x) => x.id === targetId);
        if (idx === -1) return sendJson(res, 404, { ok: false, error: 'Usuario no encontrado.' });
        const target = authDb.users[idx];

        if (req.method === 'PATCH') {
          const body = await readJsonBody(req);
          if (typeof body.active === 'boolean') {
            target.active = body.active;
            if (!body.active) {
              target.tokenVersion = (target.tokenVersion || 1) + 1;
              target.lastHeartbeatAt = null;
            }
            addAuditLog('superadmin', authDb.superadmin.name, `${body.active ? 'Activó' : 'Suspendió'} acceso a @${target.username}`);
          }
          if (typeof body.password === 'string' && body.password.trim().length >= 4) {
            target.passwordHash = hashPassword(body.password.trim());
            target.passwordEnc = encryptGuestHint(body.password.trim());
            target.tokenVersion = (target.tokenVersion || 1) + 1;
            addAuditLog('superadmin', authDb.superadmin.name, `Cambió clave de @${target.username}`);
          }
          if (typeof body.expiryDays === 'number') {
            target.expiresAt = body.expiryDays > 0 ? new Date(Date.now() + body.expiryDays * 86400_000).toISOString() : null;
          }
          saveAuthDb(authDb);
          return sendJson(res, 200, { ok: true, user: serializeUserForAdmin(target) });
        }

        if (req.method === 'DELETE') {
          authDb.users.splice(idx, 1);
          addAuditLog('superadmin', authDb.superadmin.name, `Eliminó usuario @${target.username}`);
          return sendJson(res, 200, { ok: true });
        }
      }

      if (pathname === '/api/admin/settings' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (typeof body.protectVideo === 'boolean') authDb.settings.protectVideo = body.protectVideo;
        saveAuthDb(authDb);
        return sendJson(res, 200, { ok: true, settings: authDb.settings });
      }

      if (pathname === '/api/admin/password' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (!verifyPassword(String(body.currentPassword || ''), authDb.superadmin.passwordHash)) {
          return sendJson(res, 400, { ok: false, error: 'La contraseña actual no coincide.' });
        }
        const np = String(body.newPassword || '').trim();
        if (np.length < 6) {
          return sendJson(res, 400, { ok: false, error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
        }
        authDb.superadmin.passwordHash = hashPassword(np);
        addAuditLog('superadmin', authDb.superadmin.name, 'Actualizó la contraseña del Super Usuario');
        return sendJson(res, 200, { ok: true });
      }
    }

    // --- RESULTADOS OFICIALES EL ARREJUNTAO ---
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

    // --- SINCRONIZACIÓN KIOSCO POS <-> APP MÓVIL ---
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

    // --- API PRIMERA FASE v1.0 (TESORERÍA, MONITOR, CLIENTES Y ÓRDENES ADMIN) ---
    if (pathname === '/api/v1/config' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        bcvRate: syncState.bcvRate,
        bankConfig: syncState.v1BankConfig || defaultState.v1BankConfig
      });
    }

    if (pathname === '/api/v1/config' && req.method === 'POST') {
      const user = getAuthenticatedUser(req);
      if (!user || user.role !== 'SUPERADMIN') return sendJson(res, 403, { ok: false, error: 'Requiere sesión de Administrador.' });
      const body = await readJsonBody(req);
      if (typeof body.bcvRate === 'number' && body.bcvRate > 0) syncState.bcvRate = body.bcvRate;
      if (body.bankConfig && typeof body.bankConfig === 'object') {
        const prev = syncState.v1BankConfig || defaultState.v1BankConfig;
        const bc = body.bankConfig;
        syncState.v1BankConfig = {
          ...prev,
          bank: String(bc.bank ?? prev.bank).trim(),
          bankCode: String(bc.bankCode ?? prev.bankCode).trim(),
          accountType: String(bc.accountType ?? prev.accountType).trim(),
          accountNumber: String(bc.accountNumber ?? prev.accountNumber).trim(),
          rif: String(bc.rif ?? prev.rif).trim(),
          pagoMovilCi: String(bc.pagoMovilCi ?? prev.pagoMovilCi).trim(),
          phone: String(bc.phone ?? prev.phone).trim(),
          holder: String(bc.holder ?? prev.holder).trim(),
          bdvDesc: String(bc.bdvDesc ?? prev.bdvDesc).trim(),
          bdvCommInPct: Number(bc.bdvCommInPct ?? prev.bdvCommInPct) || 0,
          bdvCommOutPct: Number(bc.bdvCommOutPct ?? prev.bdvCommOutPct) || 0,
          bancamigaDesc: String(bc.bancamigaDesc ?? prev.bancamigaDesc).trim(),
          bancamigaPhone: String(bc.bancamigaPhone ?? prev.bancamigaPhone).trim(),
          bancamigaRif: String(bc.bancamigaRif ?? prev.bancamigaRif).trim(),
          bancamigaCommInPct: Number(bc.bancamigaCommInPct ?? prev.bancamigaCommInPct) || 0,
          bancamigaCommOutPct: Number(bc.bancamigaCommOutPct ?? prev.bancamigaCommOutPct) || 0,
          interbankInPct: Number(bc.interbankInPct ?? prev.interbankInPct) || 0,
          interbankOutPct: Number(bc.interbankOutPct ?? prev.interbankOutPct) || 0,
          fixedFeeBs: Number(bc.fixedFeeBs ?? prev.fixedFeeBs) || 0
        };
      }
      saveState(syncState);
      return sendJson(res, 200, { ok: true, bcvRate: syncState.bcvRate, bankConfig: syncState.v1BankConfig });
    }

    if (pathname === '/api/v1/clients/register' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const phone = String(body.phone || '').trim();
      const name = String(body.fullName || body.name || '').trim();
      if (name || email || phone) {
        syncState.v1Clients = syncState.v1Clients || [];
        const exists = syncState.v1Clients.find((c) => (email && c.email === email) || (phone && c.phone === phone));
        if (!exists) {
          syncState.v1Clients.unshift({
            name: name || email || phone,
            ci: String(body.documentId || body.ci || 'N/D'),
            phone,
            email,
            googleVerified: Boolean(body.googleVerified),
            createdAt: new Date().toISOString()
          });
          saveState(syncState);
          broadcastV1Event('client_registered', { name: name || email || phone });
        }
      }
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/v1/stream' && req.method === 'GET') {
      const user = getAuthenticatedUser(req);
      if (!user || user.role !== 'SUPERADMIN') {
        return sendJson(res, 403, { ok: false, error: 'Requiere sesión de Administrador.' });
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, ts: Date.now() })}\n\n`);
      v1SseClients.add(res);
      const hb = setInterval(() => {
        try { res.write(': ping\n\n'); } catch { clearInterval(hb); v1SseClients.delete(res); }
      }, 25000);
      req.on('close', () => {
        clearInterval(hb);
        v1SseClients.delete(res);
      });
      return;
    }

    if (pathname === '/api/v1/orders' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      const fraud = analyzePaymentFraud(payload, syncState.v1Orders || []);
      if (fraud.blocked) {
        syncState.v1FraudLogs = [
          {
            id: `BLK-${Date.now().toString().slice(-6)}`,
            createdAt: new Date().toISOString(),
            customerName: String(payload.customerName || 'Usuario *siete'),
            customerPhone: String(payload.senderPhone || payload.customerPhone || ''),
            senderBank: String(payload.senderBank || ''),
            ref: String(payload.ref || ''),
            amountBs: Number(payload.amountBs || 0),
            reason: fraud.blockReason
          },
          ...(syncState.v1FraudLogs || [])
        ].slice(0, 100);
        saveState(syncState);
        return sendJson(res, 409, { ok: false, blocked: true, error: fraud.blockReason, fraudCheck: fraud });
      }

      const round2 = (n) => Number((Math.round((Number(n) || 0) * 100) / 100).toFixed(2));
      const isArj = String(payload.category || 'EL ARREJUNTAO') === 'EL ARREJUNTAO';
      const orderDrawHour = isArj ? String(payload.drawHour || '11:00 PM').trim() : '';
      const orderDrawDate = isArj ? String(payload.drawDate || '2026-12-28').trim() : '';
      const fmtIsoVeDate = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso);
      const cleanPlays = Array.isArray(payload.plays)
        ? payload.plays.slice(0, 120).map((p) => ({
            number: String(p.number ?? '').trim(),
            game: String(p.game ?? '').trim(),
            drawHour: String(p.drawHour || orderDrawHour || '').trim(),
            drawDate: String(p.drawDate || orderDrawDate || '').trim(),
            amountBs: round2(p.amountBs)
          }))
        : [];
      const playsSumCents = cleanPlays.reduce((acc, p) => acc + Math.round(p.amountBs * 100), 0);
      const exactAmountBs = cleanPlays.length > 0 && playsSumCents > 0
        ? Number((playsSumCents / 100).toFixed(2))
        : round2(payload.amountBs);

      const autoApprove = !fraud.requiresManual && fraud.level === 'LOW' && fraud.flags.length === 0;
      const orderStatus = autoApprove ? 'APROBADO' : 'PENDIENTE';
      const verificationMessage = autoApprove
        ? `✅ Pago validado en tiempo real (dentro de 3 a 5 min de la apuesta). Ticket aprobado.`
        : `⏳ En verificación: tu pago excede el rango de 3 minutos (máximo 5 min) respecto a la apuesta o requiere revisión. Quedó registrado para aprobación manual del administrador.`;

      const id = String(payload.id || payload.folio || `ORD-${Date.now()}`);
      const order = {
        id,
        category: String(payload.category || 'EL ARREJUNTAO'),
        modeLabel: String(payload.modeLabel || payload.category || 'Animalito'),
        drawHour: orderDrawHour,
        drawDate: orderDrawDate,
        title: isArj
          ? `EL ARREJUNTAO (${orderDrawHour} · ${fmtIsoVeDate(orderDrawDate)})`
          : String(payload.title || 'Operación *siete v1.0'),
        detail: String(payload.playSummary || payload.detail || ''),
        playValue: String(payload.playSummary || payload.detail || ''),
        plays: cleanPlays,
        totalPlays: cleanPlays.length || Number(payload.totalPlays || 1) || 1,
        unitBs: round2(payload.unitBs || (cleanPlays.length ? cleanPlays[0].amountBs : exactAmountBs)),
        amountBs: exactAmountBs,
        prizeBs: round2(payload.prizeBs),
        method: String(payload.method || 'Pago Móvil'),
        ref: fraud.cleanRef || String(payload.ref || ''),
        senderBank: String(payload.senderBank || ''),
        senderPhone: String(payload.senderPhone || ''),
        customerName: String(payload.customerName || 'Usuario *siete'),
        customerEmail: String(payload.customerEmail || ''),
        customerPhone: String(payload.customerPhone || ''),
        screenshotDataUrl: typeof payload.screenshotDataUrl === 'string' && payload.screenshotDataUrl.length < 1_800_000 ? payload.screenshotDataUrl : null,
        fraudCheck: {
          level: fraud.level,
          score: fraud.score,
          flags: fraud.flags,
          requiresManual: fraud.requiresManual,
          betTimeVe: fraud.betTimeVe,
          paymentDate: fraud.paymentDate,
          paymentTime: fraud.paymentTime,
          diffSeconds: fraud.diffSeconds,
          fileTimeVe: fraud.fileTimeVe,
          fileDiffSeconds: fraud.fileDiffSeconds,
          timeStatus: fraud.timeStatus,
          timeLabel: fraud.timeLabel,
          imageSha256: fraud.imageSha256,
          imageDHash: fraud.imageDHash,
          editors: fraud.editors
        },
        approvalMode: autoApprove ? 'AUTO_TIME_WINDOW' : 'MANUAL_REQUIRED',
        verificationMessage,
        status: orderStatus,
        createdAt: new Date().toISOString()
      };
      // Si se aprobó automáticamente dentro de los 3–5 min, conciliar de una vez en el Libro Bancario
      if (autoApprove) {
        syncState.v1TreasuryMovements = syncState.v1TreasuryMovements || [];
        const cfg = syncState.v1BankConfig || defaultState.v1BankConfig;
        const isPm = String(order.method || '').toLowerCase().includes('móvil') || String(order.method || '').toLowerCase().includes('movil');
        const commPct = isPm ? Number(cfg.bdvCommInPct ?? 1.5) : 0;
        const grossBs = Number(order.amountBs || 0);
        const commBs = Number(((grossBs * commPct) / 100 + Number(cfg.fixedFeeBs || 0)).toFixed(2));
        const netBs = Number((grossBs - commBs).toFixed(2));
        syncState.v1TreasuryMovements.unshift({
          id: `MOV-${Date.now().toString().slice(-6)}`,
          orderId: order.id,
          date: order.createdAt,
          type: 'INGRESO',
          procedure: `INGRESO · ${order.category} (Auto ≤5m)`,
          bank: cfg.bank || 'Banco de Venezuela (0102)',
          channel: isPm ? 'Pago Móvil (Con comisión)' : 'Transferencia Bancaria',
          holder: order.customerName,
          ci: order.customerPhone || '',
          ref: order.ref || order.id,
          concept: `${order.title} · ${order.detail}`,
          grossBs,
          commPct,
          commBs,
          netBs
        });
      }
      if (fraud.level === 'HIGH' && fraud.alertReason) {
        syncState.v1FraudLogs = [
          {
            id: `ALR-${Date.now().toString().slice(-6)}`,
            createdAt: order.createdAt,
            customerName: order.customerName,
            customerPhone: order.senderPhone || order.customerPhone,
            senderBank: order.senderBank,
            ref: order.ref,
            amountBs: order.amountBs,
            reason: `Alerta en ticket ${order.id}: ${fraud.alertReason}`
          },
          ...(syncState.v1FraudLogs || [])
        ].slice(0, 100);
      }
      syncState.v1Orders = [order, ...(syncState.v1Orders || []).filter((o) => o.id !== id)].slice(0, 300);
      // Registrar cliente si es nuevo
      syncState.v1Clients = syncState.v1Clients || [];
      if (order.customerName && !syncState.v1Clients.some((c) => c.name.toLowerCase() === order.customerName.toLowerCase())) {
        syncState.v1Clients.unshift({
          name: order.customerName,
          ci: 'N/D',
          phone: order.senderPhone || order.customerPhone,
          email: order.customerEmail,
          createdAt: order.createdAt
        });
      }
      saveState(syncState);
      broadcastV1Event('order_created', {
        id: order.id,
        customerName: order.customerName,
        amountBs: order.amountBs,
        totalPlays: order.totalPlays,
        category: order.category
      });
      return sendJson(res, 201, { ok: true, order, fraudCheck: order.fraudCheck });
    }

    if (pathname === '/api/v1/orders' && req.method === 'GET') {
      const user = getAuthenticatedUser(req);
      if (!user || user.role !== 'SUPERADMIN') return sendJson(res, 403, { ok: false, error: 'Requiere sesión de Administrador.' });
      return sendJson(res, 200, {
        ok: true,
        orders: syncState.v1Orders || [],
        fraudLogs: syncState.v1FraudLogs || [],
        movements: syncState.v1TreasuryMovements || [],
        clients: syncState.v1Clients || [],
        bcvRate: syncState.bcvRate,
        bankConfig: syncState.v1BankConfig || defaultState.v1BankConfig,
        stationOverridesCount: Object.keys(syncState.stationOverrides || {}).length
      });
    }

    if (pathname.startsWith('/api/v1/orders/') && req.method === 'PATCH') {
      const user = getAuthenticatedUser(req);
      if (!user || user.role !== 'SUPERADMIN') return sendJson(res, 403, { ok: false, error: 'Requiere sesión de Administrador.' });
      const targetId = decodeURIComponent(pathname.slice('/api/v1/orders/'.length));
      const body = await readJsonBody(req);
      const ord = (syncState.v1Orders || []).find((o) => o.id === targetId);
      if (!ord) return sendJson(res, 404, { ok: false, error: 'Orden no encontrada.' });
      if (['PENDIENTE', 'APROBADO', 'RECHAZADO'].includes(body.status)) {
        ord.status = body.status;
        ord.reviewedAt = new Date().toISOString();
        ord.reviewedBy = user.name || 'Administrador';
        if (body.status === 'RECHAZADO') {
          syncState.v1TreasuryMovements = (syncState.v1TreasuryMovements || []).filter((m) => m.orderId !== ord.id);
        }
        // Al aprobar, conciliar automáticamente en el Libro Bancario si aún no existe
        if (body.status === 'APROBADO') {
          syncState.v1TreasuryMovements = syncState.v1TreasuryMovements || [];
          if (!syncState.v1TreasuryMovements.some((m) => m.orderId === ord.id)) {
            const cfg = syncState.v1BankConfig || defaultState.v1BankConfig;
            const isPm = String(ord.method || '').toLowerCase().includes('móvil') || String(ord.method || '').toLowerCase().includes('movil');
            const commPct = isPm ? Number(cfg.bdvCommInPct ?? 1.5) : 0;
            const grossBs = Number(ord.amountBs || 0);
            const commBs = Number(((grossBs * commPct) / 100 + Number(cfg.fixedFeeBs || 0)).toFixed(2));
            const netBs = Number((grossBs - commBs).toFixed(2));
            syncState.v1TreasuryMovements.unshift({
              id: `MOV-${Date.now().toString().slice(-6)}`,
              orderId: ord.id,
              date: new Date().toISOString(),
              type: 'INGRESO',
              procedure: `INGRESO · ${ord.category}`,
              bank: cfg.bank || 'Banco de Venezuela (0102)',
              channel: isPm ? 'Pago Móvil (Con comisión)' : 'Transferencia Bancaria',
              holder: ord.customerName,
              ci: ord.customerPhone || '',
              ref: ord.ref || ord.id,
              concept: `${ord.title} · ${ord.detail}`,
              grossBs,
              commPct,
              commBs,
              netBs
            });
          }
        }
      }
      saveState(syncState);
      broadcastV1Event('order_updated', { id: ord.id, status: ord.status });
      return sendJson(res, 200, { ok: true, order: ord, movements: syncState.v1TreasuryMovements || [] });
    }

    if (pathname === '/api/v1/treasury' && req.method === 'POST') {
      const user = getAuthenticatedUser(req);
      if (!user || user.role !== 'SUPERADMIN') return sendJson(res, 403, { ok: false, error: 'Requiere sesión de Administrador.' });
      const body = await readJsonBody(req);
      const grossBs = Number(body.grossBs || 0);
      if (grossBs <= 0) return sendJson(res, 400, { ok: false, error: 'El monto bruto debe ser mayor a 0.' });
      const commPct = Number(body.commPct || 0);
      const fixedFee = Number((syncState.v1BankConfig || defaultState.v1BankConfig).fixedFeeBs || 0);
      const commBs = Number(((grossBs * commPct) / 100 + fixedFee).toFixed(2));
      const isOut = String(body.type || 'INGRESO').toUpperCase() === 'EGRESO';
      const netBs = Number((isOut ? grossBs + commBs : grossBs - commBs).toFixed(2));
      const mov = {
        id: `MOV-${Date.now().toString().slice(-6)}`,
        date: new Date().toISOString(),
        type: isOut ? 'EGRESO' : 'INGRESO',
        procedure: String(body.procedure || (isOut ? 'EGRESO · Pago Premio / Retiro' : 'INGRESO · Acreditar Recarga')),
        bank: String(body.bank || 'Banco de Venezuela (0102)'),
        channel: String(body.channel || 'Pago Móvil (Con comisión)'),
        holder: String(body.holder || 'Operación interna'),
        ci: String(body.ci || ''),
        phone: String(body.phone || ''),
        ref: String(body.ref || ''),
        concept: String(body.concept || ''),
        grossBs,
        commPct,
        commBs,
        netBs
      };
      syncState.v1TreasuryMovements = [mov, ...(syncState.v1TreasuryMovements || [])].slice(0, 500);
      saveState(syncState);
      broadcastV1Event('treasury_updated', { id: mov.id });
      return sendJson(res, 201, { ok: true, movement: mov, movements: syncState.v1TreasuryMovements });
    }

    // --- SEMÁFOROS Y ESTACIONES (24 ESTADOS) ---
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

    // --- ESTUDIO GENERADOR DE VIDEO EL ARREJUNTAO (/estudio) ---
    const TALENTO_DATA_FILE = path.join(DATA_DIR, 'talento-arrejuntao.jpg');
    const TALENTO_STATIC_FILE = path.join(ROOT_DIR, 'estudio-arrejuntao', 'talento-arrejuntao.jpg');
    const AI_CONFIG_FILE = path.join(DATA_DIR, 'ai-config.json');

    function getStudioGeminiKey() {
      if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
        return process.env.GEMINI_API_KEY.trim();
      }
      try {
        if (fs.existsSync(AI_CONFIG_FILE)) {
          const parsed = JSON.parse(fs.readFileSync(AI_CONFIG_FILE, 'utf8'));
          if (parsed && parsed.geminiApiKey) return String(parsed.geminiApiKey).trim();
        }
      } catch {}
      return '';
    }

    function postHttpsJson(urlStr, payloadObj, extraHeaders = {}) {
      return new Promise((resolve, reject) => {
        const body = Buffer.from(JSON.stringify(payloadObj), 'utf8');
        const u = new URL(urlStr);
        const reqOut = https.request(
          {
            hostname: u.hostname,
            path: u.pathname + u.search,
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': body.length,
              ...extraHeaders
            },
            timeout: 25000
          },
          (resp) => {
            const chunks = [];
            resp.on('data', (c) => chunks.push(c));
            resp.on('end', () => {
              const txt = Buffer.concat(chunks).toString('utf8');
              try {
                resolve({ status: resp.statusCode || 500, json: JSON.parse(txt) });
              } catch {
                resolve({ status: resp.statusCode || 500, text: txt });
              }
            });
          }
        );
        reqOut.on('error', reject);
        reqOut.on('timeout', () => reqOut.destroy(new Error('Timeout IA')));
        reqOut.write(body);
        reqOut.end();
      });
    }

    if (pathname === '/api/estudio/ai-status' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, hasGeminiKey: Boolean(getStudioGeminiKey()) });
    }

    if (pathname === '/api/estudio/ai-key' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const key = String(body.apiKey || '').trim();
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(AI_CONFIG_FILE, JSON.stringify({ geminiApiKey: key }, null, 2), { encoding: 'utf8', mode: 0o600 });
      return sendJson(res, 200, { ok: true, hasGeminiKey: Boolean(key) });
    }

    if (pathname === '/api/estudio/ai-analyze' && req.method === 'POST') {
      const body = await readJsonBody(req, 10 * 1024 * 1024);
      const frames = Array.isArray(body.frames) ? body.frames.slice(0, 6) : [];
      const apiKey = getStudioGeminiKey();
      if (!apiKey) {
        return sendJson(res, 200, { ok: false, fallbackOcr: true, reason: 'Sin clave Gemini configurada; usando OCR local integrado.' });
      }
      if (!frames.length) {
        return sendJson(res, 400, { ok: false, error: 'No se recibieron fotogramas del video.' });
      }
      try {
        const parts = [
          {
            text:
              'Eres un Agente IA Presentador oficial de la lotería venezolana "El Arrejuntao (Lotería de Cojedes)". ' +
              'Analiza los fotogramas de este video oficial del sorteo (presta especial atención al tablero final de RESULTADOS) ' +
              'y extrae con máxima precisión TODOS los resultados visibles. ' +
              'Devuelve ÚNICAMENTE un objeto JSON válido (sin markdown, sin texto extra) con estas claves exactas:\n' +
              '{\n' +
              '  "hour": "ej. 7:00 PM o 11:00 PM",\n' +
              '  "date": "YYYY-MM-DD (convierte DD/MM/YYYY a YYYY-MM-DD)",\n' +
              '  "drawNumber": "ej. 0001",\n' +
              '  "tripleA": "3 dígitos exactos o vacío",\n' +
              '  "tripleB": "3 dígitos exactos o vacío",\n' +
              '  "tripleSigno": "3 dígitos exactos o vacío",\n' +
              '  "signo": "código de 3 letras: ARI, TAU, GEM, CAN, LEO, VIR, LIB, ESC, SAG, CAP, ACU o PIS",\n' +
              '  "arrimao": "4 dígitos exactos o vacío",\n' +
              '  "pegadito": "5 dígitos exactos o vacío",\n' +
              '  "animalNum": "2 dígitos ej. 68 o 05 o 00",\n' +
              '  "animalName": "nombre en MAYÚSCULAS ej. JAGUAR",\n' +
              '  "presenterScript": {\n' +
              '    "intro": "saludo corto y natural de presentadora venezolana",\n' +
              '    "tripleA": "frase anunciando Triple A",\n' +
              '    "tripleB": "frase anunciando Triple B",\n' +
              '    "tripleSigno": "frase anunciando Triple + Signo",\n' +
              '    "arrimao": "frase anunciando El Arrimao",\n' +
              '    "pegadito": "frase anunciando El Pegadito",\n' +
              '    "animalito": "frase anunciando el Animalito ganador",\n' +
              '    "resumen": "cierre breve resumiendo los resultados"\n' +
              '  }\n' +
              '}'
          }
        ];
        for (const fUrl of frames) {
          const idx = String(fUrl || '').indexOf('base64,');
          if (idx > 0) {
            const mime = String(fUrl).slice(5, idx - 1).split(';')[0] || 'image/jpeg';
            parts.push({ inlineData: { mimeType: mime, data: String(fUrl).slice(idx + 7) } });
          }
        }

        const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
        let parsedResult = null;
        let lastErr = '';
        for (const mdl of models) {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const resp = await postHttpsJson(url, {
            contents: [{ role: 'user', parts }],
            generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
          });
          const rawTxt = resp?.json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (resp.status === 200 && rawTxt) {
            const cleanJson = rawTxt.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
            parsedResult = JSON.parse(cleanJson);
            break;
          }
          lastErr = resp?.json?.error?.message || `HTTP ${resp.status}`;
        }
        if (parsedResult) {
          return sendJson(res, 200, { ok: true, engine: 'GEMINI_VISION', result: parsedResult });
        }
        return sendJson(res, 200, { ok: false, fallbackOcr: true, reason: lastErr || 'Gemini no devolvió JSON' });
      } catch (err) {
        return sendJson(res, 200, { ok: false, fallbackOcr: true, reason: err.message });
      }
    }

    if (pathname === '/api/estudio/talento' && req.method === 'GET') {
      if (fs.existsSync(TALENTO_DATA_FILE)) return serveStaticFile(req, res, TALENTO_DATA_FILE);
      if (fs.existsSync(TALENTO_STATIC_FILE)) return serveStaticFile(req, res, TALENTO_STATIC_FILE);
      return sendJson(res, 404, { ok: false });
    }
    if (pathname === '/api/estudio/talento' && req.method === 'POST') {
      const body = await readJsonBody(req, 6 * 1024 * 1024);
      const dataUrl = String(body.dataUrl || '');
      const idx = dataUrl.indexOf('base64,');
      if (idx < 0) return sendJson(res, 400, { ok: false, error: 'Imagen inválida' });
      const buf = Buffer.from(dataUrl.slice(idx + 7), 'base64');
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(TALENTO_DATA_FILE, buf);
      return sendJson(res, 200, { ok: true, bytes: buf.length });
    }
    if (pathname === '/api/estudio/draws' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, draws: syncState.estudioDraws || [] });
    }
    if (pathname === '/api/estudio/draws' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const entry = {
        hour: String(body.hour || '11:00 PM').trim(),
        date: String(body.date || todayISO()).trim(),
        drawNumber: String(body.drawNumber || '').trim(),
        tripleA: String(body.tripleA || '').trim(),
        tripleB: String(body.tripleB || '').trim(),
        tripleSigno: String(body.tripleSigno || '').trim(),
        signo: String(body.signo || '').trim(),
        arrimao: String(body.arrimao || '').trim(),
        pegadito: String(body.pegadito || '').trim(),
        animalNum: String(body.animalNum || '').trim(),
        animalName: String(body.animalName || '').trim(),
        publishedAt: new Date().toISOString()
      };
      syncState.estudioDraws = [entry, ...(syncState.estudioDraws || [])].slice(0, 40);
      saveState(syncState);
      return sendJson(res, 201, { ok: true, draw: entry, draws: syncState.estudioDraws });
    }

    // --- RUTAS PRINCIPALES ---
    if (pathname === '/' || pathname === '/index.html') {
      return serveStaticFile(req, res, KIOSK_FILE);
    }
    if (pathname === '/movil' || pathname === '/movil/' || pathname === '/app-movil' || pathname === '/app-movil/') {
      return serveStaticFile(req, res, MOBILE_FILE);
    }
    if (
      pathname === '/primera-fase' ||
      pathname === '/primera-fase/' ||
      pathname === '/v1' ||
      pathname === '/v1/' ||
      pathname === '/aplicacion-primera-fase' ||
      pathname === '/aplicacion-primera-fase/'
    ) {
      return serveStaticFile(req, res, FASE1_FILE);
    }
    if (
      pathname === '/primera-fase/admin' ||
      pathname === '/primera-fase/admin/' ||
      pathname === '/v1/admin' ||
      pathname === '/v1/admin/' ||
      pathname === '/admin-v1' ||
      pathname === '/admin-primera-fase'
    ) {
      return serveStaticFile(req, res, FASE1_ADMIN_FILE);
    }
    if (
      pathname === '/estudio' ||
      pathname === '/estudio/' ||
      pathname === '/estudio-video' ||
      pathname === '/estudio-video/'
    ) {
      return serveStaticFile(req, res, ESTUDIO_FILE);
    }
    if (pathname === '/acceso' || pathname === '/login') {
      return serveStaticFile(req, res, ACCESS_FILE);
    }
    if (pathname === '/admin-usuarios' || pathname === '/admin' || pathname === '/superadmin') {
      return serveStaticFile(req, res, ADMIN_USERS_FILE);
    }

    // --- PROTECCIÓN SERVIDOR DE LA PRESENTACIÓN, VISTA PDVSA Y DOCUMENTOS ---
    const guard = isProtectedPath(pathname);
    if (guard) {
      const user = getAuthenticatedUser(req);
      const allowed =
        user &&
        (user.role === 'SUPERADMIN' ||
          (guard === 'DOCS' && user.canSeeDocs !== false) ||
          (guard === 'PDVSA' && user.canSeePdvsa !== false) ||
          (guard === 'VIDEO' && user.canSeeVideo !== false));

      if (!allowed) {
        res.writeHead(302, { Location: `/acceso?next=${encodeURIComponent(req.url || pathname)}` });
        return res.end();
      }

      if (pathname === '/pdvsa' || pathname === '/pdvsa/') {
        return serveStaticFile(req, res, PDVSA_FILE);
      }

      // Registrar descarga/vista de PDF en auditoría
      if (user.role !== 'SUPERADMIN' && pathname.toLowerCase().endsWith('.pdf')) {
        const rec = authDb.users.find((x) => x.id === user.id);
        if (rec) {
          rec.viewedPresentation = true;
          if (!rec.firstViewedAt) rec.firstViewedAt = new Date().toISOString();
          rec.lastViewedAt = new Date().toISOString();
          rec.lastHeartbeatAt = new Date().toISOString();
          addAuditLog(rec.username, rec.name, `Abrió documento ${path.basename(pathname)}`);
        }
      }
    }

    // Archivos estáticos seguros dentro de demo/, docs/ y aplicacion-primera-fase/
    const rel = pathname.replace(/^\/+/, '');
    const safePath = path.resolve(ROOT_DIR, rel);
    const allowedDemo = path.resolve(ROOT_DIR, 'demo') + path.sep;
    const allowedDocs = path.resolve(ROOT_DIR, 'docs') + path.sep;
    const allowedFase1 = path.resolve(ROOT_DIR, 'aplicacion-primera-fase') + path.sep;
    const allowedEstudio = path.resolve(ROOT_DIR, 'estudio-arrejuntao') + path.sep;
    if (!safePath.startsWith(allowedDemo) && !safePath.startsWith(allowedDocs) && !safePath.startsWith(allowedFase1) && !safePath.startsWith(allowedEstudio)) {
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
  console.log(`  Kiosco POS:        http://localhost:${PORT}/`);
  console.log(`  App Movil:         http://localhost:${PORT}/movil`);
  console.log(`  Primera Fase v1.0: http://localhost:${PORT}/primera-fase`);
  console.log(`  Admin v1.0:        http://localhost:${PORT}/primera-fase/admin`);
  console.log(`  Estudio Video:     http://localhost:${PORT}/estudio`);
  console.log(`  Panel SuperAdmin:  http://localhost:${PORT}/admin-usuarios`);
  console.log(`  Acceso Privado:    http://localhost:${PORT}/acceso`);
});
