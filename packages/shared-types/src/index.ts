export type KioskModuleKey = 'FUEL' | 'SERVICES' | 'ENTERTAINMENT' | 'WALLET';

export type PaymentMethod =
  | 'PAGO_MOVIL_C2P'
  | 'PINPAD_CARD'
  | 'WALLET_BALANCE'
  | 'CRYPTO_USDT'
  | 'ZELLE';

export type TransactionCategory =
  | 'FUEL'
  | 'MOBILE_RECHARGE'
  | 'UTILITY_BILL'
  | 'ENTERTAINMENT'
  | 'WALLET_TOPUP';

export type TransactionStatus =
  | 'PENDING'
  | 'AWAITING_PAYMENT'
  | 'APPROVED'
  | 'COMPLETED'
  | 'FAILED'
  | 'REVERSED'
  | 'EXPIRED';

export type FuelType = 'GASOLINA_91' | 'GASOLINA_95' | 'GASOIL_DIESEL';

export type ServiceProviderCode =
  | 'MOVISTAR'
  | 'DIGITEL'
  | 'MOVILNET'
  | 'SIMPLETV'
  | 'INTER'
  | 'FIBRA_OPTICA'
  | 'CORPOELEC'
  | 'HIDROCAPITAL';

export type ProviderHealthStatus = 'HEALTHY' | 'DEGRADED' | 'DOWN';

export type PaperLevel = 'OK' | 'LOW' | 'EMPTY' | 'ERROR';
export type PeripheralStatus = 'ONLINE' | 'OFFLINE' | 'BUSY' | 'ERROR';

export interface LinkedMobileUser {
  userId: string;
  fullName: string;
  phoneMasked: string;
  walletBalanceUsd: number;
  walletBalanceVes: number;
  preferDigitalReceipt: boolean;
}

export interface KioskQrSessionPayload {
  sessionId: string;
  kioskId: string;
  stationId: string;
  qrPayload: string;
  expiresAt: string;
  ttlSeconds: number;
}

export interface KioskSessionAuthenticatedEvent {
  sessionId: string;
  kioskSessionJwt: string;
  expiresAt: string;
  user: LinkedMobileUser;
}

export interface KioskHeartbeatPayload {
  kioskId: string;
  stationId: string;
  online: boolean;
  printerPaperLevel: PaperLevel;
  pinPadStatus: PeripheralStatus;
  scannerStatus: PeripheralStatus;
  signalStrengthDbm?: number;
  appVersion: string;
  timestamp: string;
}

export interface KioskConfigBroadcast {
  stationId: string;
  bcvRate: number;
  bcvUpdatedAt: string;
  enabledModules: Record<KioskModuleKey, boolean>;
  providerHealth: Record<ServiceProviderCode, ProviderHealthStatus>;
}

export interface PaymentConfirmedEvent {
  transactionId: string;
  reference: string;
  status: TransactionStatus;
  amountUsd: number;
  amountVes: number;
  receiptQrData: string;
  pumpNumber?: number;
  fuelType?: FuelType;
}

export interface ServiceQuoteRequest {
  providerCode: ServiceProviderCode;
  accountOrPhone: string;
  documentId?: string;
}

export interface ServiceQuoteResponse {
  quoteId: string;
  providerCode: ServiceProviderCode;
  accountOrPhone: string;
  customerName?: string;
  debtAmountVes?: number;
  debtAmountUsd?: number;
  suggestedAmountsUsd: number[];
  minAmountUsd: number;
  maxAmountUsd: number;
  validUntil: string;
}

export interface ThermalReceiptPayload {
  transactionId: string;
  stationName: string;
  stationRif: string;
  kioskId: string;
  timestamp: string;
  category: TransactionCategory;
  title: string;
  lines: Array<{ label: string; value: string }>;
  totalUsd: number;
  totalVes: number;
  bcvRate: number;
  paymentMethod: PaymentMethod;
  approvalCode?: string;
  qrValidationPayload: string;
  operatorNote?: string;
}

export const SOCKET_EVENTS = {
  // Kiosco <-> Backend
  KIOSK_REGISTER: 'kiosk:register',
  KIOSK_HEARTBEAT: 'kiosk:heartbeat',
  KIOSK_QR_REQUEST: 'kiosk:qr:request',
  KIOSK_QR_CREATED: 'kiosk:qr:created',
  KIOSK_SESSION_AUTHENTICATED: 'kiosk:session:authenticated',
  KIOSK_SESSION_TERMINATED: 'kiosk:session:terminated',
  KIOSK_PAYMENT_CONFIRMED: 'kiosk:payment:confirmed',
  KIOSK_CONFIG_UPDATED: 'kiosk:config:updated',
  // Admin <-> Backend
  ADMIN_SUBSCRIBE: 'admin:subscribe',
  ADMIN_KIOSK_TELEMETRY: 'admin:kiosk:telemetry',
  ADMIN_CONFIG_BROADCAST: 'admin:config:broadcast',
} as const;
