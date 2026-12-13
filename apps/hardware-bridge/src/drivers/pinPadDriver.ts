import crypto from 'crypto';
import { PeripheralStatus } from '@asteriscosiete/shared-types';

export interface PinPadChargeRequest {
  amountVes: number;
  transactionRef: string;
}

export interface PinPadChargeResponse {
  approved: boolean;
  approvalCode: string;
  cardLast4: string;
  cardBrand: string;
  terminalRef: string;
}

/**
 * Adaptador local para PIN Pad Bancario Homologado (USB/Serial/REST local).
 * Cumplimiento PCI-DSS: el PIN Pad cifra PIN y datos EMV/NFC internamente y retorna
 * únicamente el resultado de aprobación, franquicia y últimos 4 dígitos.
 */
export class PinPadDriver {
  private status: PeripheralStatus = 'ONLINE';

  constructor(
    private readonly endpoint = 'http://localhost:9200/pinpad',
    private readonly simulate = true
  ) {}

  getStatus(): PeripheralStatus {
    return this.status;
  }

  async charge(req: PinPadChargeRequest): Promise<PinPadChargeResponse> {
    this.status = 'BUSY';
    try {
      if (this.simulate) {
        await new Promise((r) => setTimeout(r, 900));
        return {
          approved: true,
          approvalCode: `PP${crypto.randomInt(100000, 999999)}`,
          cardLast4: String(crypto.randomInt(1000, 9999)),
          cardBrand: 'MAESTRO_DEBITO',
          terminalRef: `PPTERM-${req.transactionRef}`,
        };
      }

      const response = await fetch(`${this.endpoint}/sale`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Math.round(req.amountVes * 100), // céntimos
          reference: req.transactionRef,
          currency: 'VES',
        }),
      });
      if (!response.ok) {
        throw new Error(`PIN Pad respondió HTTP ${response.status}`);
      }
      return (await response.json()) as PinPadChargeResponse;
    } finally {
      this.status = 'ONLINE';
    }
  }
}
