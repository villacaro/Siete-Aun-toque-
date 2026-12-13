import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';

export interface RawBodyRequest extends Request {
  rawBody?: string;
}

/**
 * Verificación de firma HMAC-SHA256 para todos los Webhooks entrantes
 * (bancos Pago Móvil C2P, agregadores de servicios, controladores de estación).
 * Incluye validación de ventana temporal para mitigar ataques replay.
 */
export function verifyHmacWebhook(secretOverride?: string) {
  return (req: RawBodyRequest, res: Response, next: NextFunction): void => {
    const signature = req.header('X-Webhook-Signature');
    const timestampHeader = req.header('X-Webhook-Timestamp');

    if (!signature || !timestampHeader) {
      res.status(401).json({
        error: 'WEBHOOK_SIGNATURE_MISSING',
        message: 'Faltan cabeceras X-Webhook-Signature o X-Webhook-Timestamp.',
      });
      return;
    }

    const timestampSec = Number(timestampHeader);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(timestampSec) || Math.abs(nowSec - timestampSec) > env.webhookMaxSkewSeconds) {
      res.status(401).json({
        error: 'WEBHOOK_TIMESTAMP_EXPIRED',
        message: 'Timestamp del webhook fuera de la ventana permitida.',
      });
      return;
    }

    const payload = req.rawBody ?? JSON.stringify(req.body ?? {});
    const signedContent = `${timestampHeader}.${payload}`;
    const secret = secretOverride || env.webhookHmacSecret;

    const expectedHex = crypto
      .createHmac('sha256', secret)
      .update(signedContent)
      .digest('hex');

    const providedHex = signature.replace(/^sha256=/i, '').trim();

    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const providedBuf = Buffer.from(providedHex, 'hex');

    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      res.status(401).json({
        error: 'WEBHOOK_SIGNATURE_INVALID',
        message: 'Firma HMAC inválida.',
      });
      return;
    }

    next();
  };
}
