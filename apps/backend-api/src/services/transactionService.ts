import crypto from 'crypto';
import {
  FuelType,
  PaymentConfirmedEvent,
  PaymentMethod,
  ServiceProviderCode,
  ThermalReceiptPayload,
  TransactionCategory,
  TransactionStatus,
} from '@asteriscosiete/shared-types';
import { PaymentAdapterRegistry, PaymentChargeResult } from '../adapters/payments/PaymentAdapter';
import { PagoMovilC2PAdapter } from '../adapters/payments/PagoMovilC2PAdapter';
import { PinPadAdapter } from '../adapters/payments/PinPadAdapter';
import { WalletAdapter } from '../adapters/payments/WalletAdapter';
import { CryptoUsdtAdapter, ZelleAdapter } from '../adapters/payments/CryptoZelleAdapter';
import { ServicesAggregatorAdapter } from '../adapters/services/ServicesAggregatorAdapter';
import { EntertainmentAdapter } from '../adapters/entertainment/EntertainmentAdapter';
import { FuelStationAdapter } from '../adapters/fuel/FuelStationAdapter';
import { operationsState } from './bcvRateService';

export interface StoredTransaction {
  id: string;
  externalReference: string;
  idempotencyKey: string;
  stationId: string;
  kioskId: string;
  userId?: string;
  category: TransactionCategory;
  paymentMethod: PaymentMethod;
  providerName: string;
  providerOrderId?: string;
  status: TransactionStatus;
  amountUsd: number;
  amountVes: number;
  bcvRateApplied: number;
  approvalCode?: string;
  bankReference?: string;
  receipt?: ThermalReceiptPayload;
  createdAt: string;
  completedAt?: string;
  details?: Record<string, unknown>;
}

/**
 * Orquestador central de transacciones multipago y conciliación financiera.
 */
export class TransactionService {
  private readonly paymentRegistry = new PaymentAdapterRegistry();
  private readonly servicesAdapter = new ServicesAggregatorAdapter();
  private readonly entertainmentAdapter = new EntertainmentAdapter();
  private readonly fuelAdapter = new FuelStationAdapter();

  private readonly transactions = new Map<string, StoredTransaction>();
  private readonly orderToTxId = new Map<string, string>();
  private onPaymentConfirmedCallback?: (kioskId: string, event: PaymentConfirmedEvent) => void;

  constructor() {
    this.paymentRegistry.register(new PagoMovilC2PAdapter());
    this.paymentRegistry.register(new PinPadAdapter());
    this.paymentRegistry.register(new WalletAdapter());
    this.paymentRegistry.register(new CryptoUsdtAdapter());
    this.paymentRegistry.register(new ZelleAdapter());
  }

  onPaymentConfirmed(cb: (kioskId: string, event: PaymentConfirmedEvent) => void): void {
    this.onPaymentConfirmedCallback = cb;
  }

  private buildExternalReference(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `AS7-${datePart}-${crypto.randomInt(100000, 999999)}`;
  }

  private async processPayment(params: {
    transactionId: string;
    idempotencyKey: string;
    stationId: string;
    kioskId: string;
    amountUsd: number;
    amountVes: number;
    bcvRate: number;
    paymentMethod: PaymentMethod;
    userId?: string;
    paymentMetadata?: Record<string, unknown>;
  }): Promise<PaymentChargeResult> {
    const adapter = this.paymentRegistry.get(params.paymentMethod);
    return adapter.charge({
      transactionId: params.transactionId,
      idempotencyKey: params.idempotencyKey,
      stationId: params.stationId,
      kioskId: params.kioskId,
      amountUsd: params.amountUsd,
      amountVes: params.amountVes,
      bcvRate: params.bcvRate,
      userId: params.userId,
      metadata: params.paymentMetadata,
    });
  }

  async payFuel(input: {
    idempotencyKey: string;
    stationId: string;
    kioskId: string;
    pumpNumber: number;
    fuelType: FuelType;
    amountUsd: number;
    paymentMethod: PaymentMethod;
    userId?: string;
    paymentMetadata?: Record<string, unknown>;
  }) {
    const { rate: bcvRate } = operationsState.getBcvRate();
    const station = operationsState.getStation(input.stationId);
    const amountVes = Number((input.amountUsd * bcvRate).toFixed(2));
    const transactionId = crypto.randomUUID();
    const externalReference = this.buildExternalReference();

    const charge = await this.processPayment({
      transactionId,
      idempotencyKey: input.idempotencyKey,
      stationId: input.stationId,
      kioskId: input.kioskId,
      amountUsd: input.amountUsd,
      amountVes,
      bcvRate,
      paymentMethod: input.paymentMethod,
      userId: input.userId,
      paymentMetadata: input.paymentMetadata,
    });

    if (charge.status === 'FAILED') {
      throw new Error(charge.errorMessage || 'Pago rechazado por el proveedor.');
    }

    let dispatch = undefined;
    let receipt: ThermalReceiptPayload | undefined = undefined;

    if (charge.status === 'APPROVED') {
      dispatch = await this.fuelAdapter.notifyApprovedFuelPayment({
        transactionId,
        stationId: input.stationId,
        pumpNumber: input.pumpNumber,
        fuelType: input.fuelType,
        amountUsd: input.amountUsd,
        amountVes,
      });

      receipt = {
        transactionId,
        stationName: station.name,
        stationRif: station.rif,
        kioskId: input.kioskId,
        timestamp: new Date().toISOString(),
        category: 'FUEL',
        title: 'COMPROBANTE DE COMBUSTIBLE',
        lines: [
          { label: 'Referencia', value: externalReference },
          { label: 'Isla / Surtidor', value: `${dispatch.islandCode} / Surtidor #${input.pumpNumber}` },
          { label: 'Combustible', value: input.fuelType.replace('_', ' ') },
          { label: 'Litros Aprox.', value: `${dispatch.estimatedLiters} L` },
          { label: 'Aprobación', value: charge.approvalCode || 'OK' },
        ],
        totalUsd: input.amountUsd,
        totalVes: amountVes,
        bcvRate,
        paymentMethod: input.paymentMethod,
        approvalCode: charge.approvalCode,
        qrValidationPayload: dispatch.operatorValidationQr,
        operatorNote: 'PRESENTE ESTE QR AL OPERADOR DE PISTA PARA DESPACHO',
      };
    }

    const tx: StoredTransaction = {
      id: transactionId,
      externalReference,
      idempotencyKey: input.idempotencyKey,
      stationId: input.stationId,
      kioskId: input.kioskId,
      userId: input.userId,
      category: 'FUEL',
      paymentMethod: input.paymentMethod,
      providerName: 'COMBUSTIBLE_ESTACION',
      providerOrderId: charge.providerOrderId,
      status: charge.status === 'APPROVED' ? 'COMPLETED' : 'AWAITING_PAYMENT',
      amountUsd: input.amountUsd,
      amountVes,
      bcvRateApplied: bcvRate,
      approvalCode: charge.approvalCode,
      bankReference: charge.bankReference,
      receipt,
      createdAt: new Date().toISOString(),
      completedAt: charge.status === 'APPROVED' ? new Date().toISOString() : undefined,
      details: { pumpNumber: input.pumpNumber, fuelType: input.fuelType, dispatch },
    };

    this.transactions.set(tx.id, tx);
    this.orderToTxId.set(charge.providerOrderId, tx.id);

    return { transaction: tx, payment: charge, dispatch, receipt };
  }

  async quoteService(providerCode: ServiceProviderCode, accountOrPhone: string, documentId?: string) {
    const { rate } = operationsState.getBcvRate();
    return this.servicesAdapter.quote({ providerCode, accountOrPhone, documentId }, rate);
  }

  async executeService(input: {
    idempotencyKey: string;
    stationId: string;
    kioskId: string;
    providerCode: ServiceProviderCode;
    accountOrPhone: string;
    amountUsd: number;
    paymentMethod: PaymentMethod;
    quoteId?: string;
    userId?: string;
    paymentMetadata?: Record<string, unknown>;
  }) {
    const { rate: bcvRate } = operationsState.getBcvRate();
    const station = operationsState.getStation(input.stationId);
    const amountVes = Number((input.amountUsd * bcvRate).toFixed(2));
    const transactionId = crypto.randomUUID();
    const externalReference = this.buildExternalReference();

    const charge = await this.processPayment({
      transactionId,
      idempotencyKey: input.idempotencyKey,
      stationId: input.stationId,
      kioskId: input.kioskId,
      amountUsd: input.amountUsd,
      amountVes,
      bcvRate,
      paymentMethod: input.paymentMethod,
      userId: input.userId,
      paymentMetadata: input.paymentMetadata,
    });

    if (charge.status === 'FAILED') {
      throw new Error(charge.errorMessage || 'Pago rechazado.');
    }

    let execution = undefined;
    let receipt: ThermalReceiptPayload | undefined = undefined;

    if (charge.status === 'APPROVED') {
      execution = await this.servicesAdapter.execute({
        transactionId,
        idempotencyKey: input.idempotencyKey,
        providerCode: input.providerCode,
        accountOrPhone: input.accountOrPhone,
        amountUsd: input.amountUsd,
        amountVes,
        quoteId: input.quoteId,
      });

      receipt = {
        transactionId,
        stationName: station.name,
        stationRif: station.rif,
        kioskId: input.kioskId,
        timestamp: new Date().toISOString(),
        category: ['MOVISTAR', 'DIGITEL', 'MOVILNET'].includes(input.providerCode)
          ? 'MOBILE_RECHARGE'
          : 'UTILITY_BILL',
        title: `RECIBO ${input.providerCode}`,
        lines: [
          { label: 'Referencia', value: externalReference },
          { label: 'Operadora', value: input.providerCode },
          { label: 'Número / Contrato', value: input.accountOrPhone },
          { label: 'Ref. Proveedor', value: execution.providerTxId },
        ],
        totalUsd: input.amountUsd,
        totalVes: amountVes,
        bcvRate,
        paymentMethod: input.paymentMethod,
        approvalCode: charge.approvalCode,
        qrValidationPayload: `AS7SRV|${transactionId}|${execution.providerTxId}`,
      };
    }

    const tx: StoredTransaction = {
      id: transactionId,
      externalReference,
      idempotencyKey: input.idempotencyKey,
      stationId: input.stationId,
      kioskId: input.kioskId,
      userId: input.userId,
      category: ['MOVISTAR', 'DIGITEL', 'MOVILNET'].includes(input.providerCode)
        ? 'MOBILE_RECHARGE'
        : 'UTILITY_BILL',
      paymentMethod: input.paymentMethod,
      providerName: input.providerCode,
      providerOrderId: charge.providerOrderId,
      status: charge.status === 'APPROVED' ? 'COMPLETED' : 'AWAITING_PAYMENT',
      amountUsd: input.amountUsd,
      amountVes,
      bcvRateApplied: bcvRate,
      approvalCode: charge.approvalCode,
      bankReference: charge.bankReference,
      receipt,
      createdAt: new Date().toISOString(),
      completedAt: charge.status === 'APPROVED' ? new Date().toISOString() : undefined,
      details: { providerCode: input.providerCode, accountOrPhone: input.accountOrPhone, execution },
    };

    this.transactions.set(tx.id, tx);
    this.orderToTxId.set(charge.providerOrderId, tx.id);

    return { transaction: tx, payment: charge, execution, receipt };
  }

  async getEntertainmentCatalog() {
    return this.entertainmentAdapter.getCatalog();
  }

  async purchaseEntertainmentTicket(input: {
    idempotencyKey: string;
    stationId: string;
    kioskId: string;
    gameCode: string;
    selections?: string[];
    amountUsd: number;
    paymentMethod: PaymentMethod;
    userId?: string;
    paymentMetadata?: Record<string, unknown>;
  }) {
    const { rate: bcvRate } = operationsState.getBcvRate();
    const station = operationsState.getStation(input.stationId);
    const amountVes = Number((input.amountUsd * bcvRate).toFixed(2));
    const transactionId = crypto.randomUUID();
    const externalReference = this.buildExternalReference();

    const charge = await this.processPayment({
      transactionId,
      idempotencyKey: input.idempotencyKey,
      stationId: input.stationId,
      kioskId: input.kioskId,
      amountUsd: input.amountUsd,
      amountVes,
      bcvRate,
      paymentMethod: input.paymentMethod,
      userId: input.userId,
      paymentMetadata: input.paymentMetadata,
    });

    if (charge.status === 'FAILED') {
      throw new Error(charge.errorMessage || 'Pago rechazado.');
    }

    const ticket = await this.entertainmentAdapter.issueTicket({
      transactionId,
      gameCode: input.gameCode,
      selections: input.selections,
      userId: input.userId,
    });

    const receipt: ThermalReceiptPayload = {
      transactionId,
      stationName: station.name,
      stationRif: station.rif,
      kioskId: input.kioskId,
      timestamp: new Date().toISOString(),
      category: 'ENTERTAINMENT',
      title: `TICKET ${ticket.gameTitle.toUpperCase()}`,
      lines: [
        { label: 'Ticket', value: ticket.ticketCode },
        { label: 'Jugada', value: ticket.selections.join(' - ') },
        { label: 'Sorteo', value: ticket.drawSchedule },
        { label: 'En App Móvil', value: ticket.transferredToApp ? 'SINCRONIZADO' : 'ESCANEE QR' },
      ],
      totalUsd: input.amountUsd,
      totalVes: amountVes,
      bcvRate,
      paymentMethod: input.paymentMethod,
      approvalCode: charge.approvalCode,
      qrValidationPayload: ticket.transferQrPayload,
      operatorNote: 'ESCANEE CON SU APP ASTERISCOSIETE PARA GUARDAR SU JUGADA',
    };

    const tx: StoredTransaction = {
      id: transactionId,
      externalReference,
      idempotencyKey: input.idempotencyKey,
      stationId: input.stationId,
      kioskId: input.kioskId,
      userId: input.userId,
      category: 'ENTERTAINMENT',
      paymentMethod: input.paymentMethod,
      providerName: input.gameCode,
      providerOrderId: charge.providerOrderId,
      status: charge.status === 'APPROVED' ? 'COMPLETED' : 'AWAITING_PAYMENT',
      amountUsd: input.amountUsd,
      amountVes,
      bcvRateApplied: bcvRate,
      approvalCode: charge.approvalCode,
      bankReference: charge.bankReference,
      receipt,
      createdAt: new Date().toISOString(),
      completedAt: charge.status === 'APPROVED' ? new Date().toISOString() : undefined,
      details: { ticket },
    };

    this.transactions.set(tx.id, tx);
    this.orderToTxId.set(charge.providerOrderId, tx.id);

    return { transaction: tx, payment: charge, ticket, receipt };
  }

  /**
   * Procesa confirmación asíncrona vía Webhook firmado HMAC (ej. Pago Móvil C2P / USDT).
   */
  async confirmPaymentFromWebhook(params: {
    providerOrderId: string;
    bankReference: string;
    approvalCode?: string;
  }) {
    const txId = this.orderToTxId.get(params.providerOrderId);
    if (!txId) {
      throw new Error(`Orden de pago no encontrada: ${params.providerOrderId}`);
    }
    const tx = this.transactions.get(txId)!;
    if (tx.status === 'COMPLETED') {
      return tx;
    }

    tx.status = 'COMPLETED';
    tx.bankReference = params.bankReference;
    tx.approvalCode = params.approvalCode || `WH${crypto.randomInt(100000, 999999)}`;
    tx.completedAt = new Date().toISOString();

    let receiptQrData = `AS7OK|${tx.id}|${tx.approvalCode}`;
    if (tx.category === 'FUEL' && tx.details) {
      const dispatch = await this.fuelAdapter.notifyApprovedFuelPayment({
        transactionId: tx.id,
        stationId: tx.stationId,
        pumpNumber: Number(tx.details.pumpNumber || 1),
        fuelType: (tx.details.fuelType as FuelType) || 'GASOLINA_95',
        amountUsd: tx.amountUsd,
        amountVes: tx.amountVes,
      });
      receiptQrData = dispatch.operatorValidationQr;
      tx.details.dispatch = dispatch;
    }

    if (this.onPaymentConfirmedCallback) {
      this.onPaymentConfirmedCallback(tx.kioskId, {
        transactionId: tx.id,
        reference: tx.externalReference,
        status: 'COMPLETED',
        amountUsd: tx.amountUsd,
        amountVes: tx.amountVes,
        receiptQrData,
        pumpNumber: tx.details?.pumpNumber as number | undefined,
        fuelType: tx.details?.fuelType as FuelType | undefined,
      });
    }

    return tx;
  }

  getReconciliationReport(stationId?: string) {
    const txs = Array.from(this.transactions.values()).filter(
      (t) => (!stationId || t.stationId === stationId) && t.status === 'COMPLETED'
    );

    const byMethod: Record<string, { count: number; totalUsd: number; totalVes: number }> = {};
    const byProvider: Record<string, { count: number; totalUsd: number; totalVes: number }> = {};
    let totalUsd = 0;
    let totalVes = 0;

    for (const tx of txs) {
      totalUsd += tx.amountUsd;
      totalVes += tx.amountVes;

      byMethod[tx.paymentMethod] ??= { count: 0, totalUsd: 0, totalVes: 0 };
      byMethod[tx.paymentMethod].count += 1;
      byMethod[tx.paymentMethod].totalUsd = Number((byMethod[tx.paymentMethod].totalUsd + tx.amountUsd).toFixed(2));
      byMethod[tx.paymentMethod].totalVes = Number((byMethod[tx.paymentMethod].totalVes + tx.amountVes).toFixed(2));

      byProvider[tx.providerName] ??= { count: 0, totalUsd: 0, totalVes: 0 };
      byProvider[tx.providerName].count += 1;
      byProvider[tx.providerName].totalUsd = Number((byProvider[tx.providerName].totalUsd + tx.amountUsd).toFixed(2));
      byProvider[tx.providerName].totalVes = Number((byProvider[tx.providerName].totalVes + tx.amountVes).toFixed(2));
    }

    return {
      generatedAt: new Date().toISOString(),
      stationId: stationId || 'ALL_STATIONS',
      totalTransactions: txs.length,
      totalUsd: Number(totalUsd.toFixed(2)),
      totalVes: Number(totalVes.toFixed(2)),
      byMethod,
      byProvider,
      recentTransactions: txs.slice(-25).reverse(),
    };
  }
}

export const transactionService = new TransactionService();
