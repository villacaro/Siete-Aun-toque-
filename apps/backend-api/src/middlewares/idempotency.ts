import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { cache } from '../lib/redis';

const IDEMPOTENCY_TTL_SECONDS = 60 * 60 * 24; // 24 horas
const LOCK_TTL_SECONDS = 30;

interface CachedIdempotentResponse {
  requestHash: string;
  statusCode: number;
  body: unknown;
}

/**
 * Middleware de Idempotencia Estricta (obligatorio en todas las operaciones financieras y recargas).
 * Protege contra cargos duplicados cuando un kiosco reintenta por latencia o microcortes 4G LTE.
 */
export function requireIdempotency(req: Request, res: Response, next: NextFunction): void {
  const rawKey = req.header('Idempotency-Key');

  if (!rawKey || rawKey.trim().length < 8 || rawKey.length > 128) {
    res.status(400).json({
      error: 'IDEMPOTENCY_KEY_REQUIRED',
      message: 'Toda operación financiera o de recarga requiere una cabecera Idempotency-Key (UUID v4).',
    });
    return;
  }

  const key = rawKey.trim();
  const routeKey = `${req.method}:${req.baseUrl}${req.path}`;
  const cacheKey = `idem:resp:${routeKey}:${key}`;
  const lockKey = `idem:lock:${routeKey}:${key}`;

  const requestHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(req.body ?? {}))
    .digest('hex');

  (async () => {
    // 1. Verificar si ya existe una respuesta procesada para esta llave
    const cachedRaw = await cache.get(cacheKey);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as CachedIdempotentResponse;
      if (cached.requestHash !== requestHash) {
        res.status(422).json({
          error: 'IDEMPOTENCY_PAYLOAD_MISMATCH',
          message: 'La Idempotency-Key ya fue usada con un payload distinto.',
        });
        return;
      }
      res.setHeader('X-Idempotent-Replay', 'true');
      res.status(cached.statusCode).json(cached.body);
      return;
    }

    // 2. Adquirir lock distribuido en Redis para evitar ejecuciones concurrentes
    const acquired = await cache.setNxEx(lockKey, LOCK_TTL_SECONDS, requestHash);
    if (!acquired) {
      res.status(409).json({
        error: 'IDEMPOTENCY_IN_PROGRESS',
        message: 'La transacción con esta Idempotency-Key está siendo procesada. Reintente en unos segundos.',
      });
      return;
    }

    // 3. Interceptar res.json para persistir la respuesta atómicamente
    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const statusCode = res.statusCode || 200;
      if (statusCode < 500) {
        const record: CachedIdempotentResponse = { requestHash, statusCode, body };
        cache.setEx(cacheKey, IDEMPOTENCY_TTL_SECONDS, JSON.stringify(record)).catch((err) => {
          console.error('[Idempotency] Error guardando respuesta:', err);
        });
      }
      cache.del(lockKey).catch(() => undefined);
      return originalJson(body);
    }) as Response['json'];

    res.on('close', () => {
      if (!res.writableEnded) {
        cache.del(lockKey).catch(() => undefined);
      }
    });

    next();
  })().catch(next);
}
