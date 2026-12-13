import {
  KioskConfigBroadcast,
  KioskHeartbeatPayload,
  KioskModuleKey,
} from '@asteriscosiete/shared-types';
import { env } from '../config/env';
import { providerHealth } from '../resilience/providerHealth';

export interface StationState {
  stationId: string;
  name: string;
  rif: string;
  state: string;
  enabledModules: Record<KioskModuleKey, boolean>;
}

/**
 * Servicio central de configuración operativa (Tasa BCV oficial, módulos remotos por estación
 * y telemetría/heartbeat de kioscos en tiempo real).
 */
class OperationsStateService {
  private bcvRate = env.defaultBcvRate;
  private bcvUpdatedAt = new Date().toISOString();

  private readonly stations = new Map<string, StationState>([
    [
      'EDS-CCS-LAS-MERCEDES',
      {
        stationId: 'EDS-CCS-LAS-MERCEDES',
        name: 'E/S Las Mercedes - AsteriscoSiete',
        rif: 'J-40123456-7',
        state: 'Miranda',
        enabledModules: {
          FUEL: true,
          SERVICES: true,
          ENTERTAINMENT: true,
          WALLET: true,
        },
      },
    ],
    [
      'EDS-VAL-NAGUANAGUA',
      {
        stationId: 'EDS-VAL-NAGUANAGUA',
        name: 'E/S Naguanagua Norte - AsteriscoSiete',
        rif: 'J-40987654-3',
        state: 'Carabobo',
        enabledModules: {
          FUEL: true,
          SERVICES: true,
          ENTERTAINMENT: true,
          WALLET: true,
        },
      },
    ],
  ]);

  private readonly kioskTelemetry = new Map<string, KioskHeartbeatPayload>([
    [
      'KIOSK-CCS-001',
      {
        kioskId: 'KIOSK-CCS-001',
        stationId: 'EDS-CCS-LAS-MERCEDES',
        online: true,
        printerPaperLevel: 'OK',
        pinPadStatus: 'ONLINE',
        scannerStatus: 'ONLINE',
        signalStrengthDbm: -68,
        appVersion: '1.0.0',
        timestamp: new Date().toISOString(),
      },
    ],
    [
      'KIOSK-VAL-002',
      {
        kioskId: 'KIOSK-VAL-002',
        stationId: 'EDS-VAL-NAGUANAGUA',
        online: true,
        printerPaperLevel: 'LOW',
        pinPadStatus: 'ONLINE',
        scannerStatus: 'ONLINE',
        signalStrengthDbm: -79,
        appVersion: '1.0.0',
        timestamp: new Date().toISOString(),
      },
    ],
  ]);

  getBcvRate(): { rate: number; updatedAt: string } {
    return { rate: this.bcvRate, updatedAt: this.bcvUpdatedAt };
  }

  setBcvRate(newRate: number): { rate: number; updatedAt: string } {
    if (!Number.isFinite(newRate) || newRate <= 0) {
      throw new Error('Tasa BCV inválida.');
    }
    this.bcvRate = Number(newRate.toFixed(4));
    this.bcvUpdatedAt = new Date().toISOString();
    return this.getBcvRate();
  }

  getStation(stationId: string): StationState {
    return (
      this.stations.get(stationId) || {
        stationId,
        name: `Estación ${stationId}`,
        rif: 'J-40123456-7',
        state: 'Venezuela',
        enabledModules: { FUEL: true, SERVICES: true, ENTERTAINMENT: true, WALLET: true },
      }
    );
  }

  listStations(): StationState[] {
    return Array.from(this.stations.values());
  }

  updateStationModules(
    stationId: string,
    patch: Partial<Record<KioskModuleKey, boolean>>
  ): StationState {
    const station = this.getStation(stationId);
    const updated: StationState = {
      ...station,
      enabledModules: { ...station.enabledModules, ...patch },
    };
    this.stations.set(stationId, updated);
    return updated;
  }

  getKioskConfigBroadcast(stationId: string): KioskConfigBroadcast {
    const station = this.getStation(stationId);
    return {
      stationId: station.stationId,
      bcvRate: this.bcvRate,
      bcvUpdatedAt: this.bcvUpdatedAt,
      enabledModules: station.enabledModules,
      providerHealth: providerHealth.getSnapshot(),
    };
  }

  recordHeartbeat(payload: KioskHeartbeatPayload): void {
    this.kioskTelemetry.set(payload.kioskId, {
      ...payload,
      online: true,
      timestamp: new Date().toISOString(),
    });
  }

  markKioskOffline(kioskId: string): void {
    const existing = this.kioskTelemetry.get(kioskId);
    if (existing) {
      this.kioskTelemetry.set(kioskId, {
        ...existing,
        online: false,
        timestamp: new Date().toISOString(),
      });
    }
  }

  listKiosks(): KioskHeartbeatPayload[] {
    return Array.from(this.kioskTelemetry.values());
  }
}

export const operationsState = new OperationsStateService();
