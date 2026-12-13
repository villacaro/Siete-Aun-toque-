import { Server, Socket } from 'socket.io';
import {
  KioskHeartbeatPayload,
  KioskSessionAuthenticatedEvent,
  PaymentConfirmedEvent,
  SOCKET_EVENTS,
} from '@asteriscosiete/shared-types';
import { operationsState } from '../services/bcvRateService';
import { qrSessionService } from '../services/qrSessionService';
import { providerHealth } from '../resilience/providerHealth';
import { transactionService } from '../services/transactionService';

/**
 * Gateway WebSocket (Socket.io) para sincronización en tiempo real:
 * - Handshake de QR dinámico (Kiosco <-> App Móvil)
 * - Heartbeats de kioscos hacia Backoffice Admin
 * - Difusión instantánea de cambios en Tasa BCV, módulos activos y salud de proveedores
 * - Notificación de pagos aprobados vía Webhook bancario (C2P / USDT)
 */
export class KioskSocketGateway {
  private readonly socketToKiosk = new Map<string, { kioskId: string; stationId: string }>();

  constructor(private readonly io: Server) {
    this.bindEvents();

    // Si cambia la salud de algún proveedor externo (Circuit Breaker), notificar a todos los kioscos
    providerHealth.onChange(() => {
      this.broadcastAllStationConfigs();
    });

    // Cuando un webhook confirma un Pago Móvil C2P, despertar inmediatamente la pantalla del kiosco
    transactionService.onPaymentConfirmed((kioskId, event) => {
      this.emitPaymentConfirmed(kioskId, event);
    });
  }

  private bindEvents(): void {
    this.io.on('connection', (socket: Socket) => {
      // 1. Registro del terminal Kiosco
      socket.on(
        SOCKET_EVENTS.KIOSK_REGISTER,
        (payload: { kioskId: string; stationId: string; appVersion?: string }) => {
          const { kioskId, stationId } = payload;
          this.socketToKiosk.set(socket.id, { kioskId, stationId });
          socket.join(`kiosk:${kioskId}`);
          socket.join(`station:${stationId}`);

          // Enviar inmediatamente configuración vigente (tasa BCV, módulos activos, salud proveedores)
          const config = operationsState.getKioskConfigBroadcast(stationId);
          socket.emit(SOCKET_EVENTS.KIOSK_CONFIG_UPDATED, config);
        }
      );

      // 2. Heartbeat periódico del kiosco (estado impresora 80mm, PIN Pad, escáner 2D, señal 4G)
      socket.on(SOCKET_EVENTS.KIOSK_HEARTBEAT, (heartbeat: KioskHeartbeatPayload) => {
        operationsState.recordHeartbeat(heartbeat);
        this.io.to('admin:telemetry').emit(SOCKET_EVENTS.ADMIN_KIOSK_TELEMETRY, heartbeat);
      });

      // 3. Solicitud de nuevo QR dinámico (TTL 120s en Redis)
      socket.on(
        SOCKET_EVENTS.KIOSK_QR_REQUEST,
        async (payload: { kioskId: string; stationId: string }) => {
          try {
            const qrSession = await qrSessionService.createKioskQrSession(
              payload.kioskId,
              payload.stationId
            );
            socket.emit(SOCKET_EVENTS.KIOSK_QR_CREATED, qrSession);
          } catch (err) {
            socket.emit('kiosk:error', {
              message: err instanceof Error ? err.message : 'Error generando sesión QR',
            });
          }
        }
      );

      // 4. Suscripción del Panel Administrativo Web
      socket.on(SOCKET_EVENTS.ADMIN_SUBSCRIBE, () => {
        socket.join('admin:telemetry');
      });

      socket.on('disconnect', () => {
        const meta = this.socketToKiosk.get(socket.id);
        if (meta) {
          operationsState.markKioskOffline(meta.kioskId);
          this.socketToKiosk.delete(socket.id);
          this.io.to('admin:telemetry').emit(SOCKET_EVENTS.ADMIN_KIOSK_TELEMETRY, {
            kioskId: meta.kioskId,
            stationId: meta.stationId,
            online: false,
            timestamp: new Date().toISOString(),
          });
        }
      });
    });
  }

  emitSessionAuthenticated(kioskId: string, event: KioskSessionAuthenticatedEvent): void {
    this.io.to(`kiosk:${kioskId}`).emit(SOCKET_EVENTS.KIOSK_SESSION_AUTHENTICATED, event);
  }

  emitPaymentConfirmed(kioskId: string, event: PaymentConfirmedEvent): void {
    this.io.to(`kiosk:${kioskId}`).emit(SOCKET_EVENTS.KIOSK_PAYMENT_CONFIRMED, event);
  }

  broadcastStationConfig(stationId: string): void {
    const config = operationsState.getKioskConfigBroadcast(stationId);
    this.io.to(`station:${stationId}`).emit(SOCKET_EVENTS.KIOSK_CONFIG_UPDATED, config);
    this.io.to('admin:telemetry').emit(SOCKET_EVENTS.ADMIN_CONFIG_BROADCAST, config);
  }

  broadcastAllStationConfigs(): void {
    for (const station of operationsState.listStations()) {
      this.broadcastStationConfig(station.stationId);
    }
  }
}
