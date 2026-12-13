import crypto from 'crypto';
import { PaymentAdapter, PaymentChargeInput, PaymentChargeResult } from './PaymentAdapter';

export interface WalletAccountState {
  userId: string;
  fullName: string;
  phoneMasked: string;
  balanceUsd: number;
  balanceVes: number;
  preferDigitalReceipt: boolean;
}

/**
 * Almacén de billeteras de demostración (en producción opera en transacción ACID de PostgreSQL
 * sobre MobileUser + WalletLedgerEntry).
 */
export const demoWalletStore = new Map<string, WalletAccountState>([
  [
    'usr-demo-001',
    {
      userId: 'usr-demo-001',
      fullName: 'Carlos Mendoza',
      phoneMasked: '+58 412-***-4821',
      balanceUsd: 125.5,
      balanceVes: 6582.48,
      preferDigitalReceipt: true,
    },
  ],
  [
    'usr-demo-002',
    {
      userId: 'usr-demo-002',
      fullName: 'María Fernanda Pérez',
      phoneMasked: '+58 414-***-9034',
      balanceUsd: 48.0,
      balanceVes: 2517.6,
      preferDigitalReceipt: true,
    },
  ],
]);

/**
 * Adaptador de Billetera Interna AsteriscoSiete (débito directo del usuario vinculado vía QR).
 */
export class WalletAdapter implements PaymentAdapter {
  readonly method = 'WALLET_BALANCE' as const;

  async charge(input: PaymentChargeInput): Promise<PaymentChargeResult> {
    if (!input.userId) {
      return {
        status: 'FAILED',
        provider: 'ASTERISCOSIETE_WALLET',
        providerOrderId: `WLT-ERR-${Date.now()}`,
        errorMessage: 'Debe vincular su App Móvil (escanear QR) para pagar con Billetera.',
      };
    }

    const wallet = demoWalletStore.get(input.userId);
    if (!wallet) {
      return {
        status: 'FAILED',
        provider: 'ASTERISCOSIETE_WALLET',
        providerOrderId: `WLT-404-${Date.now()}`,
        errorMessage: 'Cuenta de billetera no encontrada.',
      };
    }

    if (wallet.balanceUsd < input.amountUsd) {
      return {
        status: 'FAILED',
        provider: 'ASTERISCOSIETE_WALLET',
        providerOrderId: `WLT-INSUFF-${Date.now()}`,
        errorMessage: `Saldo insuficiente. Disponible: $${wallet.balanceUsd.toFixed(2)} USD.`,
      };
    }

    wallet.balanceUsd = Number((wallet.balanceUsd - input.amountUsd).toFixed(2));
    wallet.balanceVes = Number((wallet.balanceUsd * input.bcvRate).toFixed(2));

    return {
      status: 'APPROVED',
      provider: 'ASTERISCOSIETE_WALLET',
      providerOrderId: `WLT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      approvalCode: `WLT${crypto.randomInt(100000, 999999)}`,
      bankReference: `LEDGER-${input.transactionId.slice(0, 8).toUpperCase()}`,
    };
  }
}
