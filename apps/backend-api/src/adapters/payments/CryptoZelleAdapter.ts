import crypto from 'crypto';
import { PaymentAdapter, PaymentChargeInput, PaymentChargeResult } from './PaymentAdapter';

/**
 * Adaptador para pagos en Cripto (USDT TRC20 / Binance Pay) y Zelle.
 */
export class CryptoUsdtAdapter implements PaymentAdapter {
  readonly method = 'CRYPTO_USDT' as const;

  async charge(input: PaymentChargeInput): Promise<PaymentChargeResult> {
    const txHash = input.metadata?.usdtTxHash as string | undefined;
    const providerOrderId = `USDT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    if (txHash && txHash.length >= 10) {
      return {
        status: 'APPROVED',
        provider: 'BINANCE_PAY_USDT',
        providerOrderId,
        approvalCode: `USDT${crypto.randomInt(100000, 999999)}`,
        bankReference: txHash,
      };
    }

    return {
      status: 'AWAITING_PAYMENT',
      provider: 'BINANCE_PAY_USDT',
      providerOrderId,
      instructions: {
        concept: `USDT ${input.amountUsd.toFixed(2)} - Ref ${providerOrderId}`,
        qrData: `binancepay://pay?order=${providerOrderId}&amount=${input.amountUsd.toFixed(2)}&currency=USDT`,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      },
    };
  }
}

export class ZelleAdapter implements PaymentAdapter {
  readonly method = 'ZELLE' as const;

  async charge(input: PaymentChargeInput): Promise<PaymentChargeResult> {
    const zelleConfirmation = input.metadata?.zelleReference as string | undefined;
    const providerOrderId = `ZLL-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    if (zelleConfirmation && zelleConfirmation.trim().length >= 6) {
      return {
        status: 'APPROVED',
        provider: 'ZELLE_VERIFY_VE',
        providerOrderId,
        approvalCode: `ZLL${crypto.randomInt(100000, 999999)}`,
        bankReference: zelleConfirmation.trim().toUpperCase(),
      };
    }

    return {
      status: 'AWAITING_PAYMENT',
      provider: 'ZELLE_VERIFY_VE',
      providerOrderId,
      instructions: {
        concept: `pagos@asteriscosiete.com | Monto $${input.amountUsd.toFixed(2)} | Ref ${providerOrderId}`,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      },
    };
  }
}
