import { PaymentMethod } from '@asteriscosiete/shared-types';

export interface PaymentChargeInput {
  transactionId: string;
  idempotencyKey: string;
  stationId: string;
  kioskId: string;
  amountUsd: number;
  amountVes: number;
  bcvRate: number;
  userId?: string;
  metadata?: Record<string, unknown>;
}

export interface PaymentChargeResult {
  status: 'APPROVED' | 'AWAITING_PAYMENT' | 'FAILED';
  provider: string;
  providerOrderId: string;
  approvalCode?: string;
  bankReference?: string;
  cardLast4?: string;
  cardBrand?: string;
  /** Datos para mostrar en pantalla del kiosco cuando el pago es asíncrono (ej. Pago Móvil C2P / USDT) */
  instructions?: {
    bankCode?: string;
    phone?: string;
    rif?: string;
    concept?: string;
    qrData?: string;
    expiresAt?: string;
  };
  errorMessage?: string;
}

export interface PaymentAdapter {
  readonly method: PaymentMethod;
  charge(input: PaymentChargeInput): Promise<PaymentChargeResult>;
}

export class PaymentAdapterRegistry {
  private readonly adapters = new Map<PaymentMethod, PaymentAdapter>();

  register(adapter: PaymentAdapter): void {
    this.adapters.set(adapter.method, adapter);
  }

  get(method: PaymentMethod): PaymentAdapter {
    const adapter = this.adapters.get(method);
    if (!adapter) {
      throw new Error(`No existe adaptador de pago registrado para el método: ${method}`);
    }
    return adapter;
  }
}
