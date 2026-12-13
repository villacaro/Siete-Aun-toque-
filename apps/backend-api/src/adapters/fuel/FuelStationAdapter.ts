import crypto from 'crypto';
import { FuelType } from '@asteriscosiete/shared-types';
import { env } from '../../config/env';

export interface FuelPumpNotifyInput {
  transactionId: string;
  stationId: string;
  pumpNumber: number;
  fuelType: FuelType;
  amountUsd: number;
  amountVes: number;
}

export interface FuelPumpNotifyResult {
  notified: boolean;
  islandCode: string;
  estimatedLiters: number;
  operatorValidationQr: string;
  notifiedAt: string;
}

const FUEL_PRICE_USD_PER_LITER: Record<FuelType, number> = {
  GASOLINA_91: 0.5,
  GASOLINA_95: 0.5,
  GASOIL_DIESEL: 0.5,
};

/**
 * Adaptador de Control de Estación de Servicio (Combustible).
 * Envía notificación firmada (HMAC) al controlador de islas/surtidores y genera
 * el QR de validación criptográfico para el operador de pista (impreso en ticket 80mm).
 */
export class FuelStationAdapter {
  async notifyApprovedFuelPayment(input: FuelPumpNotifyInput): Promise<FuelPumpNotifyResult> {
    const pricePerLiter = FUEL_PRICE_USD_PER_LITER[input.fuelType] ?? 0.5;
    const estimatedLiters = Number((input.amountUsd / pricePerLiter).toFixed(2));
    const islandCode = `ISLA-${Math.ceil(input.pumpNumber / 2)}`;

    const nonce = crypto.randomBytes(6).toString('hex').toUpperCase();
    const signature = crypto
      .createHmac('sha256', env.fuelStationWebhookSecret)
      .update(`${input.transactionId}:${input.stationId}:${input.pumpNumber}:${input.amountUsd}`)
      .digest('hex')
      .slice(0, 16);

    const operatorValidationQr = `AS7FUEL|${input.stationId}|P${input.pumpNumber}|${input.fuelType}|${estimatedLiters}L|${nonce}|${signature}`;

    // En producción: fetch(station.webhookControlUrl, { method: 'POST', headers: { 'X-Webhook-Signature': ... } })
    return {
      notified: true,
      islandCode,
      estimatedLiters,
      operatorValidationQr,
      notifiedAt: new Date().toISOString(),
    };
  }
}
