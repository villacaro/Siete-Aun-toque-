import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { KioskModuleKey, ServiceProviderCode } from '@asteriscosiete/shared-types';
import { requireIdempotency } from '../middlewares/idempotency';
import { verifyHmacWebhook } from '../middlewares/hmacWebhook';
import { qrSessionService } from '../services/qrSessionService';
import { transactionService } from '../services/transactionService';
import { operationsState } from '../services/bcvRateService';
import { providerHealth } from '../resilience/providerHealth';
import { KioskSocketGateway } from '../sockets/kioskGateway';
import { createAuthRouter } from './authRoutes';

const paymentMethodEnum = z.enum([
  'PAGO_MOVIL_C2P',
  'PINPAD_CARD',
  'WALLET_BALANCE',
  'CRYPTO_USDT',
  'ZELLE',
]);

const serviceProviderEnum = z.enum([
  'MOVISTAR',
  'DIGITEL',
  'MOVILNET',
  'SIMPLETV',
  'INTER',
  'FIBRA_OPTICA',
  'CORPOELEC',
  'HIDROCAPITAL',
]);

export function createApiRouter(gateway: KioskSocketGateway): Router {
  const router = Router();

  // ==========================================================================
  // 0. REGISTRO, LOGIN Y VALIDACIÓN CON GOOGLE (APP MÓVIL *SIETE)
  // ==========================================================================
  router.use('/auth', createAuthRouter());

  // ==========================================================================
  // 1. SESIONES QR DINÁMICAS (BIDIRECCIONAL KIOSCO <-> APP MÓVIL)
  // ==========================================================================
  router.post('/qr-sessions', async (req: Request, res: Response) => {
    const schema = z.object({
      kioskId: z.string().min(2),
      stationId: z.string().min(2),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', details: parsed.error.flatten() });
      return;
    }
    const session = await qrSessionService.createKioskQrSession(
      parsed.data.kioskId,
      parsed.data.stationId
    );
    res.status(201).json(session);
  });

  // Invocado por la App Móvil al escanear el QR dinámico en la pantalla del kiosco
  router.post('/qr-sessions/claim', async (req: Request, res: Response) => {
    const schema = z.object({
      sessionId: z.string().uuid(),
      nonce: z.string().optional(),
      userId: z.string().default('usr-demo-001'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', details: parsed.error.flatten() });
      return;
    }

    try {
      const { kioskId, event } = await qrSessionService.claimQrSessionFromMobile(parsed.data);
      // Notificar inmediatamente al kiosco vía WebSocket
      gateway.emitSessionAuthenticated(kioskId, event);
      res.json({ linked: true, kioskId, user: event.user });
    } catch (err) {
      res.status(400).json({
        error: 'QR_CLAIM_FAILED',
        message: err instanceof Error ? err.message : 'Error vinculando sesión QR',
      });
    }
  });

  // Flujo inverso: el escáner 2D del kiosco lee el QR de la billetera del usuario (2 segundos)
  router.post('/qr-sessions/express-pay', async (req: Request, res: Response) => {
    const schema = z.object({
      rawQrContent: z.string().min(4),
      kioskId: z.string().min(2),
      stationId: z.string().min(2),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', details: parsed.error.flatten() });
      return;
    }

    const authEvent = await qrSessionService.validateExpressWalletQr(parsed.data);
    gateway.emitSessionAuthenticated(parsed.data.kioskId, authEvent);
    res.json(authEvent);
  });

  // ==========================================================================
  // 2. MÓDULO 1: PAGO DE COMBUSTIBLE (GASOLINA / GASOIL)
  // ==========================================================================
  router.post('/fuel/pay', requireIdempotency, async (req: Request, res: Response) => {
    const schema = z.object({
      stationId: z.string().min(2),
      kioskId: z.string().min(2),
      pumpNumber: z.number().int().min(1).max(24),
      fuelType: z.enum(['GASOLINA_91', 'GASOLINA_95', 'GASOIL_DIESEL']),
      amountUsd: z.number().positive().max(500),
      paymentMethod: paymentMethodEnum,
      userId: z.string().optional(),
      paymentMetadata: z.record(z.unknown()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', details: parsed.error.flatten() });
      return;
    }

    try {
      const result = await transactionService.payFuel({
        ...parsed.data,
        idempotencyKey: req.header('Idempotency-Key')!,
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(422).json({
        error: 'FUEL_PAYMENT_FAILED',
        message: err instanceof Error ? err.message : 'No se pudo procesar el pago de combustible',
      });
    }
  });

  // ==========================================================================
  // 3. MÓDULO 2: RECARGAS TELEFÓNICAS Y SERVICIOS (QUOTE + EXECUTE IDEMPOTENTE)
  // ==========================================================================
  router.post('/services/quote', async (req: Request, res: Response) => {
    const schema = z.object({
      providerCode: serviceProviderEnum,
      accountOrPhone: z.string().min(6).max(32),
      documentId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', details: parsed.error.flatten() });
      return;
    }

    try {
      const quote = await transactionService.quoteService(
        parsed.data.providerCode,
        parsed.data.accountOrPhone,
        parsed.data.documentId
      );
      res.json(quote);
    } catch (err) {
      res.status(422).json({
        error: 'SERVICE_QUOTE_FAILED',
        message: err instanceof Error ? err.message : 'Error validando cuenta/número',
      });
    }
  });

  router.post('/services/execute', requireIdempotency, async (req: Request, res: Response) => {
    const schema = z.object({
      stationId: z.string().min(2),
      kioskId: z.string().min(2),
      providerCode: serviceProviderEnum,
      accountOrPhone: z.string().min(6).max(32),
      amountUsd: z.number().positive().max(300),
      paymentMethod: paymentMethodEnum,
      quoteId: z.string().optional(),
      userId: z.string().optional(),
      paymentMetadata: z.record(z.unknown()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', details: parsed.error.flatten() });
      return;
    }

    try {
      const result = await transactionService.executeService({
        ...parsed.data,
        idempotencyKey: req.header('Idempotency-Key')!,
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(422).json({
        error: 'SERVICE_EXECUTION_FAILED',
        message: err instanceof Error ? err.message : 'Error ejecutando recarga/servicio',
      });
    }
  });

  // ==========================================================================
  // 4. MÓDULO 3: ENTRETENIMIENTO Y JUEGOS
  // ==========================================================================
  router.get('/entertainment/catalog', async (_req: Request, res: Response) => {
    const catalog = await transactionService.getEntertainmentCatalog();
    res.json(catalog);
  });

  router.post('/entertainment/tickets', requireIdempotency, async (req: Request, res: Response) => {
    const schema = z.object({
      stationId: z.string().min(2),
      kioskId: z.string().min(2),
      gameCode: z.string().min(2),
      selections: z.array(z.string()).optional(),
      amountUsd: z.number().positive().max(100),
      paymentMethod: paymentMethodEnum,
      userId: z.string().optional(),
      paymentMetadata: z.record(z.unknown()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', details: parsed.error.flatten() });
      return;
    }

    try {
      const result = await transactionService.purchaseEntertainmentTicket({
        ...parsed.data,
        idempotencyKey: req.header('Idempotency-Key')!,
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(422).json({
        error: 'ENTERTAINMENT_TICKET_FAILED',
        message: err instanceof Error ? err.message : 'Error emitiendo jugada',
      });
    }
  });

  // ==========================================================================
  // 5. WEBHOOKS BANCARIOS ENTRANTES (FIRMADOS HMAC-SHA256)
  // ==========================================================================
  router.post(
    '/payments/webhooks/:provider',
    verifyHmacWebhook(),
    async (req: Request, res: Response) => {
      const schema = z.object({
        providerOrderId: z.string().min(3),
        bankReference: z.string().min(4),
        approvalCode: z.string().optional(),
        status: z.enum(['APPROVED', 'REJECTED']),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_WEBHOOK_PAYLOAD', details: parsed.error.flatten() });
        return;
      }

      if (parsed.data.status !== 'APPROVED') {
        res.json({ received: true, action: 'IGNORED_NON_APPROVED' });
        return;
      }

      try {
        const tx = await transactionService.confirmPaymentFromWebhook(parsed.data);
        res.json({ received: true, transactionId: tx.id, status: tx.status });
      } catch (err) {
        res.status(404).json({
          error: 'WEBHOOK_ORDER_NOT_FOUND',
          message: err instanceof Error ? err.message : 'Orden no encontrada',
        });
      }
    }
  );

  // ==========================================================================
  // 6. PANEL ADMINISTRATIVO (BACKOFFICE CENTRALIZADO)
  // ==========================================================================
  router.get('/admin/overview', (_req: Request, res: Response) => {
    res.json({
      bcv: operationsState.getBcvRate(),
      stations: operationsState.listStations(),
      kiosks: operationsState.listKiosks(),
      providerHealth: providerHealth.getSnapshot(),
    });
  });

  router.patch('/admin/stations/:stationId/modules', (req: Request, res: Response) => {
    const schema = z.object({
      FUEL: z.boolean().optional(),
      SERVICES: z.boolean().optional(),
      ENTERTAINMENT: z.boolean().optional(),
      WALLET: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_MODULES_PATCH' });
      return;
    }

    const updated = operationsState.updateStationModules(
      req.params.stationId,
      parsed.data as Partial<Record<KioskModuleKey, boolean>>
    );
    gateway.broadcastStationConfig(req.params.stationId);
    res.json(updated);
  });

  router.put('/admin/bcv-rate', (req: Request, res: Response) => {
    const schema = z.object({ rate: z.number().positive() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_BCV_RATE' });
      return;
    }

    const updated = operationsState.setBcvRate(parsed.data.rate);
    gateway.broadcastAllStationConfigs();
    res.json(updated);
  });

  router.patch('/admin/providers/:providerCode/health', (req: Request, res: Response) => {
    const schema = z.object({ status: z.enum(['HEALTHY', 'DEGRADED', 'DOWN']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_HEALTH_STATUS' });
      return;
    }

    providerHealth.forceStatus(req.params.providerCode as ServiceProviderCode, parsed.data.status);
    res.json({ providerHealth: providerHealth.getSnapshot() });
  });

  router.get('/admin/reconciliation', (req: Request, res: Response) => {
    const stationId = typeof req.query.stationId === 'string' ? req.query.stationId : undefined;
    res.json(transactionService.getReconciliationReport(stationId));
  });

  return router;
}
