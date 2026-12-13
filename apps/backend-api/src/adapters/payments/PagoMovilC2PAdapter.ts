import crypto from 'crypto';
import { PaymentAdapter, PaymentChargeInput, PaymentChargeResult } from './PaymentAdapter';

/**
 * Adaptador de Pago Móvil C2P / Validación Automática en Venezuela.
 * - Si el cliente provee clave dinámica C2P (otp + banco + teléfono + cédula), valida sincrónicamente.
 * - Si elige P2C (Pago Móvil tradicional con QR), genera orden temporal y espera confirmación por Webhook HMAC.
 */
export class PagoMovilC2PAdapter implements PaymentAdapter {
  readonly method = 'PAGO_MOVIL_C2P' as const;

  async charge(input: PaymentChargeInput): Promise<PaymentChargeResult> {
    const providerOrderId = `PM-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const c2pOtp = input.metadata?.c2pOtp as string | undefined;
    const customerPhone = input.metadata?.customerPhone as string | undefined;
    const customerBank = input.metadata?.customerBank as string | undefined;

    // Flujo 1: C2P inmediato con token OTP bancario del cliente
    if (c2pOtp && customerPhone && customerBank) {
      // En producción: POST ${env.pagoMovilApiUrl}/c2p/debit con Idempotency-Key
      const approvalCode = `C2P${crypto.randomInt(100000, 999999)}`;
      return {
        status: 'APPROVED',
        provider: 'BANCARIBE_C2P_GATEWAY',
        providerOrderId,
        approvalCode,
        bankReference: `00${crypto.randomInt(10000000, 99999999)}`,
      };
    }

    // Flujo 2: Orden QR / P2C esperando confirmación bancaria en tiempo real vía Webhook
    const expiresAt = new Date(Date.now() + 180_000).toISOString();
    const merchantBank = '0114'; // Bancaribe (ejemplo)
    const merchantPhone = '04129990077';
    const merchantRif = 'J401234567';
    const qrData = JSON.stringify({
      type: 'PAGO_MOVIL_VE',
      orderId: providerOrderId,
      bank: merchantBank,
      phone: merchantPhone,
      rif: merchantRif,
      amountVes: Number(input.amountVes.toFixed(2)),
      txId: input.transactionId,
    });

    return {
      status: 'AWAITING_PAYMENT',
      provider: 'BANCARIBE_P2C_WEBHOOK',
      providerOrderId,
      instructions: {
        bankCode: merchantBank,
        phone: merchantPhone,
        rif: merchantRif,
        concept: `AS7-${input.transactionId.slice(0, 8).toUpperCase()}`,
        qrData,
        expiresAt,
      },
    };
  }
}
