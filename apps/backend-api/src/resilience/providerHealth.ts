import { ProviderHealthStatus, ServiceProviderCode } from '@asteriscosiete/shared-types';

interface CircuitState {
  status: ProviderHealthStatus;
  consecutiveFailures: number;
  openedAt?: number;
  lastError?: string;
}

type HealthChangeListener = (snapshot: Record<ServiceProviderCode, ProviderHealthStatus>) => void;

const ALL_PROVIDERS: ServiceProviderCode[] = [
  'MOVISTAR',
  'DIGITEL',
  'MOVILNET',
  'SIMPLETV',
  'INTER',
  'FIBRA_OPTICA',
  'CORPOELEC',
  'HIDROCAPITAL',
];

/**
 * Circuit Breaker por proveedor externo.
 * Si cae la conexión con una operadora (ej. Movistar), cambia su estado a DOWN y dispara
 * una difusión WebSocket para deshabilitar SOLO ese botón en la UI de los kioscos.
 */
class ProviderHealthMonitor {
  private readonly circuits = new Map<ServiceProviderCode, CircuitState>();
  private readonly listeners = new Set<HealthChangeListener>();
  private readonly failureThreshold = 3;
  private readonly recoveryWindowMs = 60_000;

  constructor() {
    for (const code of ALL_PROVIDERS) {
      this.circuits.set(code, { status: 'HEALTHY', consecutiveFailures: 0 });
    }
  }

  onChange(listener: HealthChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  getSnapshot(): Record<ServiceProviderCode, ProviderHealthStatus> {
    const out = {} as Record<ServiceProviderCode, ProviderHealthStatus>;
    for (const [code, state] of this.circuits.entries()) {
      if (state.status === 'DOWN' && state.openedAt && Date.now() - state.openedAt > this.recoveryWindowMs) {
        state.status = 'DEGRADED';
      }
      out[code] = state.status;
    }
    return out;
  }

  isAvailable(code: ServiceProviderCode): boolean {
    const snap = this.getSnapshot();
    return snap[code] !== 'DOWN';
  }

  recordSuccess(code: ServiceProviderCode): void {
    const state = this.circuits.get(code);
    if (!state) return;
    const changed = state.status !== 'HEALTHY';
    state.status = 'HEALTHY';
    state.consecutiveFailures = 0;
    state.openedAt = undefined;
    state.lastError = undefined;
    if (changed) this.notify();
  }

  recordFailure(code: ServiceProviderCode, errorMsg: string): void {
    const state = this.circuits.get(code);
    if (!state) return;
    state.consecutiveFailures += 1;
    state.lastError = errorMsg;

    const prevStatus = state.status;
    if (state.consecutiveFailures >= this.failureThreshold) {
      state.status = 'DOWN';
      state.openedAt = Date.now();
    } else if (state.consecutiveFailures >= 1) {
      state.status = 'DEGRADED';
    }

    if (prevStatus !== state.status) {
      this.notify();
    }
  }

  forceStatus(code: ServiceProviderCode, status: ProviderHealthStatus): void {
    const state = this.circuits.get(code);
    if (!state) return;
    state.status = status;
    state.consecutiveFailures = status === 'DOWN' ? this.failureThreshold : 0;
    state.openedAt = status === 'DOWN' ? Date.now() : undefined;
    this.notify();
  }
}

export const providerHealth = new ProviderHealthMonitor();
