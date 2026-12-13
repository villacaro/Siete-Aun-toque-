import crypto from 'crypto';
import {
  KioskQrSessionPayload,
  KioskSessionAuthenticatedEvent,
  LinkedMobileUser,
} from '@asteriscosiete/shared-types';
import { cache } from '../lib/redis';
import { signKioskSessionJwt } from '../lib/jwt';
import { demoWalletStore } from '../adapters/payments/WalletAdapter';

const QR_SESSION_TTL_SECONDS = 120; // Requisito: TTL 120 segundos en Redis

interface StoredQrSession {
  sessionId: string;
  nonce: string;
  kioskId: string;
  stationId: string;
  status: 'PENDING' | 'AUTHENTICATED';
  expiresAt: string;
  userId?: string;
}

/**
 * Gestión de sesiones QR dinámicas (Redis TTL 120s) y validación de QR de Billetera Express (2 seg).
 */
export class QrSessionService {
  async createKioskQrSession(kioskId: string, stationId: string): Promise<KioskQrSessionPayload> {
    const sessionId = crypto.randomUUID();
    const nonce = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + QR_SESSION_TTL_SECONDS * 1000).toISOString();

    const record: StoredQrSession = {
      sessionId,
      nonce,
      kioskId,
      stationId,
      status: 'PENDING',
      expiresAt,
    };

    await cache.setEx(`qr:session:${sessionId}`, QR_SESSION_TTL_SECONDS, JSON.stringify(record));

    const qrPayload = JSON.stringify({
      v: 1,
      type: 'ASTERISCOSIETE_KIOSK_LOGIN',
      sessionId,
      nonce,
      kioskId,
      stationId,
      exp: expiresAt,
    });

    return {
      sessionId,
      kioskId,
      stationId,
      qrPayload,
      expiresAt,
      ttlSeconds: QR_SESSION_TTL_SECONDS,
    };
  }

  /**
   * Llamado por la App Móvil cuando el usuario escanea el QR dinámico en la pantalla del kiosco.
   */
  async claimQrSessionFromMobile(params: {
    sessionId: string;
    nonce?: string;
    userId: string;
  }): Promise<{ kioskId: string; event: KioskSessionAuthenticatedEvent }> {
    const raw = await cache.get(`qr:session:${params.sessionId}`);
    if (!raw) {
      throw new Error('La sesión QR expiró (TTL 120s) o no existe. Genere un nuevo código en el kiosco.');
    }

    const session = JSON.parse(raw) as StoredQrSession;
    if (session.status !== 'PENDING') {
      throw new Error('Este código QR ya fue utilizado.');
    }
    if (params.nonce && session.nonce !== params.nonce) {
      throw new Error('Nonce de sesión QR inválido.');
    }

    const wallet = demoWalletStore.get(params.userId) ?? demoWalletStore.get('usr-demo-001')!;
    const user: LinkedMobileUser = {
      userId: wallet.userId,
      fullName: wallet.fullName,
      phoneMasked: wallet.phoneMasked,
      walletBalanceUsd: wallet.balanceUsd,
      walletBalanceVes: wallet.balanceVes,
      preferDigitalReceipt: wallet.preferDigitalReceipt,
    };

    session.status = 'AUTHENTICATED';
    session.userId = user.userId;
    await cache.setEx(`qr:session:${session.sessionId}`, 60, JSON.stringify(session));

    const { token: kioskSessionJwt, expiresAt } = signKioskSessionJwt({
      sub: user.userId,
      kioskId: session.kioskId,
      stationId: session.stationId,
      sessionId: session.sessionId,
    });

    return {
      kioskId: session.kioskId,
      event: {
        sessionId: session.sessionId,
        kioskSessionJwt,
        expiresAt,
        user,
      },
    };
  }

  /**
   * Flujo inverso: el kiosco lee el QR de la billetera del usuario mediante el escáner 2D
   * para autenticar y autorizar un pago express en ~2 segundos.
   */
  async validateExpressWalletQr(params: {
    rawQrContent: string;
    kioskId: string;
    stationId: string;
  }): Promise<KioskSessionAuthenticatedEvent> {
    let userId = 'usr-demo-001';
    try {
      const parsed = JSON.parse(params.rawQrContent) as { userId?: string; type?: string };
      if (parsed.userId && demoWalletStore.has(parsed.userId)) {
        userId = parsed.userId;
      }
    } catch {
      // Soporta formato compacto: AS7WLT:usr-demo-001:<totp>
      if (params.rawQrContent.startsWith('AS7WLT:')) {
        const parts = params.rawQrContent.split(':');
        if (parts[1] && demoWalletStore.has(parts[1])) {
          userId = parts[1];
        }
      }
    }

    const wallet = demoWalletStore.get(userId)!;
    const sessionId = crypto.randomUUID();
    const { token: kioskSessionJwt, expiresAt } = signKioskSessionJwt({
      sub: wallet.userId,
      kioskId: params.kioskId,
      stationId: params.stationId,
      sessionId,
    });

    return {
      sessionId,
      kioskSessionJwt,
      expiresAt,
      user: {
        userId: wallet.userId,
        fullName: wallet.fullName,
        phoneMasked: wallet.phoneMasked,
        walletBalanceUsd: wallet.balanceUsd,
        walletBalanceVes: wallet.balanceVes,
        preferDigitalReceipt: wallet.preferDigitalReceipt,
      },
    };
  }
}

export const qrSessionService = new QrSessionService();
