import crypto from 'crypto';
import { PaymentAdapter, PaymentChargeInput, PaymentChargeResult } from './PaymentAdapter';

/**
 * Adaptador PCI-Compliant para Tarjeta Presente (PIN Pad Bancario Homologado).
 * El Kiosco envía el cobro al Hardware Bridge local (localhost:9100), el PIN Pad
 * autoriza directamente con la red adquirente y devuelve SOLO el código de aprobación
 * y los últimos 4 dígitos. Nunca transita PAN completo ni CVV por el backend.
 */
export class PinPadAdapter implements PaymentAdapter {
  readonly method = 'PINPAD_CARD' as const;

  async charge(input: PaymentChargeInput): Promise<PaymentChargeResult> {
    const approvalCode = input.metadata?.pinPadApprovalCode as string | undefined;
    const cardLast4 = input.metadata?.cardLast4 as string | undefined;
    const cardBrand = (input.metadata?.cardBrand as string | undefined) || 'DEBITO_VE';
    const terminalRef = input.metadata?.terminalRef as string | undefined;

    if (!approvalCode) {
      return {
        status: 'FAILED',
        provider: 'PINPAD_HOMOLOGADO_PCI',
        providerOrderId: `PP-ERR-${Date.now()}`,
        errorMessage: 'Falta autorización del PIN Pad físico local.',
      };
    }

    return {
      status: 'APPROVED',
      provider: 'PINPAD_HOMOLOGADO_PCI',
      providerOrderId: terminalRef || `PP-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      approvalCode,
      bankReference: terminalRef || `PPREF-${crypto.randomInt(100000, 999999)}`,
      cardLast4: cardLast4 ? cardLast4.slice(-4) : '****',
      cardBrand,
    };
  }
}
