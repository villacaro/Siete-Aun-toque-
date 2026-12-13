import crypto from 'crypto';
import {
  ServiceProviderCode,
  ServiceQuoteRequest,
  ServiceQuoteResponse,
} from '@asteriscosiete/shared-types';
import { providerHealth } from '../../resilience/providerHealth';

export interface ServiceExecuteInput {
  transactionId: string;
  idempotencyKey: string;
  providerCode: ServiceProviderCode;
  accountOrPhone: string;
  amountUsd: number;
  amountVes: number;
  quoteId?: string;
}

export interface ServiceExecuteResult {
  success: boolean;
  providerTxId: string;
  confirmationMessage: string;
  executedAt: string;
}

const PHONE_PREFIX_RULES: Partial<Record<ServiceProviderCode, RegExp>> = {
  MOVISTAR: /^(0414|0424)\d{7}$/,
  DIGITEL: /^(0412)\d{7}$/,
  MOVILNET: /^(0416|0426)\d{7}$/,
};

/**
 * Adaptador desacoplado para el Agregador de Recargas y Servicios de Venezuela
 * (Movistar, Digitel, Movilnet, SimpleTV, Inter, Fibra Óptica, Servicios Públicos).
 * Integra Circuit Breaker para degradación selectiva en caso de caída de una operadora.
 */
export class ServicesAggregatorAdapter {
  async quote(req: ServiceQuoteRequest, bcvRate: number): Promise<ServiceQuoteResponse> {
    if (!providerHealth.isAvailable(req.providerCode)) {
      throw new Error(`El proveedor ${req.providerCode} se encuentra temporalmente fuera de servicio.`);
    }

    const cleanAccount = req.accountOrPhone.replace(/[\s-]/g, '');
    const regex = PHONE_PREFIX_RULES[req.providerCode];
    if (regex && !regex.test(cleanAccount)) {
      throw new Error(
        `Número inválido para ${req.providerCode}. Verifique el prefijo (ej. 0414/0424 Movistar, 0412 Digitel, 0416/0426 Movilnet).`
      );
    }

    if (!regex && cleanAccount.length < 6) {
      throw new Error(`Número de contrato o suscriptor inválido para ${req.providerCode}.`);
    }

    const isPostpaidUtility = ['SIMPLETV', 'INTER', 'FIBRA_OPTICA', 'CORPOELEC', 'HIDROCAPITAL'].includes(
      req.providerCode
    );
    const debtUsd = isPostpaidUtility ? Number((12 + (cleanAccount.charCodeAt(cleanAccount.length - 1) % 25)).toFixed(2)) : undefined;

    providerHealth.recordSuccess(req.providerCode);

    return {
      quoteId: `QT-${req.providerCode}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      providerCode: req.providerCode,
      accountOrPhone: cleanAccount,
      customerName: isPostpaidUtility ? `Titular Contrato ***${cleanAccount.slice(-4)}` : undefined,
      debtAmountUsd: debtUsd,
      debtAmountVes: debtUsd ? Number((debtUsd * bcvRate).toFixed(2)) : undefined,
      suggestedAmountsUsd: isPostpaidUtility && debtUsd ? [debtUsd, debtUsd * 2] : [2, 5, 10, 20],
      minAmountUsd: 1,
      maxAmountUsd: 200,
      validUntil: new Date(Date.now() + 300_000).toISOString(),
    };
  }

  async execute(input: ServiceExecuteInput): Promise<ServiceExecuteResult> {
    if (!providerHealth.isAvailable(input.providerCode)) {
      throw new Error(`Proveedor ${input.providerCode} no disponible en este momento.`);
    }

    try {
      // En producción: POST ${env.servicesAggregatorUrl}/services/execute
      // enviando `transaction_id: input.transactionId` e `Idempotency-Key: input.idempotencyKey`
      const providerTxId = `SRV-${input.providerCode}-${crypto.randomInt(10000000, 99999999)}`;
      providerHealth.recordSuccess(input.providerCode);

      return {
        success: true,
        providerTxId,
        confirmationMessage: `Operación exitosa en ${input.providerCode} para ${input.accountOrPhone}. Ref: ${providerTxId}`,
        executedAt: new Date().toISOString(),
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de comunicación con agregador';
      providerHealth.recordFailure(input.providerCode, msg);
      throw err;
    }
  }
}
