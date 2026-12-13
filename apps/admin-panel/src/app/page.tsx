'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Activity,
  DollarSign,
  Printer,
  CreditCard,
  Sliders,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  KioskHeartbeatPayload,
  KioskModuleKey,
  ProviderHealthStatus,
  ServiceProviderCode,
  SOCKET_EVENTS,
} from '@asteriscosiete/shared-types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface StationRow {
  stationId: string;
  name: string;
  rif: string;
  state: string;
  enabledModules: Record<KioskModuleKey, boolean>;
}

interface ReconciliationReport {
  totalTransactions: number;
  totalUsd: number;
  totalVes: number;
  byMethod: Record<string, { count: number; totalUsd: number; totalVes: number }>;
  byProvider: Record<string, { count: number; totalUsd: number; totalVes: number }>;
}

export default function AdminBackofficePage() {
  const [bcvRate, setBcvRate] = useState<number>(52.45);
  const [bcvInput, setBcvInput] = useState<string>('52.45');
  const [stations, setStations] = useState<StationRow[]>([]);
  const [kiosks, setKiosks] = useState<KioskHeartbeatPayload[]>([]);
  const [providerHealth, setProviderHealth] = useState<
    Record<ServiceProviderCode, ProviderHealthStatus>
  >({} as Record<ServiceProviderCode, ProviderHealthStatus>);
  const [reconciliation, setReconciliation] = useState<ReconciliationReport | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [overviewRes, reconRes] = await Promise.all([
        fetch(`${API_BASE}/api/v1/admin/overview`).then((r) => r.json()),
        fetch(`${API_BASE}/api/v1/admin/reconciliation`).then((r) => r.json()),
      ]);
      setBcvRate(overviewRes.bcv.rate);
      setBcvInput(String(overviewRes.bcv.rate));
      setStations(overviewRes.stations || []);
      setKiosks(overviewRes.kiosks || []);
      setProviderHealth(overviewRes.providerHealth || {});
      setReconciliation(reconRes);
    } catch (err) {
      console.error('Error cargando Backoffice:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
    const socket = io(API_BASE);
    socket.on('connect', () => {
      socket.emit(SOCKET_EVENTS.ADMIN_SUBSCRIBE);
    });
    socket.on(SOCKET_EVENTS.ADMIN_KIOSK_TELEMETRY, (hb: KioskHeartbeatPayload) => {
      setKiosks((prev) => {
        const exists = prev.some((k) => k.kioskId === hb.kioskId);
        return exists
          ? prev.map((k) => (k.kioskId === hb.kioskId ? { ...k, ...hb } : k))
          : [...prev, hb];
      });
    });
    return () => {
      socket.disconnect();
    };
  }, [loadData]);

  const handleUpdateBcv = async () => {
    const rate = Number(bcvInput);
    if (!Number.isFinite(rate) || rate <= 0) return;
    await fetch(`${API_BASE}/api/v1/admin/bcv-rate`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rate }),
    });
    setBcvRate(rate);
  };

  const handleToggleModule = async (stationId: string, mod: KioskModuleKey, current: boolean) => {
    const res = await fetch(`${API_BASE}/api/v1/admin/stations/${stationId}/modules`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [mod]: !current }),
    });
    const updated = (await res.json()) as StationRow;
    setStations((prev) => prev.map((s) => (s.stationId === stationId ? updated : s)));
  };

  const handleToggleProviderHealth = async (code: ServiceProviderCode) => {
    const current = providerHealth[code] || 'HEALTHY';
    const next: ProviderHealthStatus = current === 'DOWN' ? 'HEALTHY' : 'DOWN';
    const res = await fetch(`${API_BASE}/api/v1/admin/providers/${code}/health`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    const data = await res.json();
    setProviderHealth(data.providerHealth);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white">
            AsteriscoSiete *7 — Backoffice Centralizado
          </h1>
          <p className="text-sm text-slate-400">
            Monitoreo en tiempo real (Heartbeat), gestión remota de estaciones y conciliación multipago
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-2">
            <DollarSign className="h-5 w-5 text-emerald-400" />
            <span className="text-xs font-bold uppercase text-emerald-300">Tasa BCV:</span>
            <input
              type="number"
              step="0.01"
              value={bcvInput}
              onChange={(e) => setBcvInput(e.target.value)}
              className="w-24 rounded-lg bg-slate-900 px-2 py-1 text-right font-mono font-bold text-white"
            />
            <button
              type="button"
              onClick={handleUpdateBcv}
              className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-black text-slate-950"
            >
              Difundir
            </button>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-bold text-slate-200"
          >
            <RefreshCw className="h-4 w-4" />
            Actualizar
          </button>
        </div>
      </header>

      {/* Monitoreo de Kioscos en Vivo */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
          <Activity className="h-5 w-5 text-cyan-400" />
          <h2>Telemetría de Kioscos por Estación (Tiempo Real)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
              <tr>
                <th className="py-3">Terminal</th>
                <th className="py-3">Estación</th>
                <th className="py-3">Estado</th>
                <th className="py-3">Papel 80mm</th>
                <th className="py-3">PIN Pad</th>
                <th className="py-3">Señal 4G</th>
                <th className="py-3">Último Heartbeat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {kiosks.map((k) => (
                <tr key={k.kioskId}>
                  <td className="py-3 font-mono font-bold text-white">{k.kioskId}</td>
                  <td className="py-3 text-slate-300">{k.stationId}</td>
                  <td className="py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        k.online
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-red-500/20 text-red-300'
                      }`}
                    >
                      {k.online ? 'ONLINE' : 'OFFLINE'}
                    </span>
                  </td>
                  <td className="py-3">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Printer className="h-4 w-4 text-slate-400" />
                      <span
                        className={
                          k.printerPaperLevel === 'OK'
                            ? 'text-emerald-400'
                            : k.printerPaperLevel === 'LOW'
                              ? 'text-amber-400'
                              : 'text-red-400'
                        }
                      >
                        {k.printerPaperLevel}
                      </span>
                    </span>
                  </td>
                  <td className="py-3">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                      <CreditCard className="h-4 w-4" />
                      {k.pinPadStatus}
                    </span>
                  </td>
                  <td className="py-3 font-mono text-slate-300">
                    {k.signalStrengthDbm ? `${k.signalStrengthDbm} dBm` : 'N/A'}
                  </td>
                  <td className="py-3 text-xs text-slate-400">
                    {new Date(k.timestamp).toLocaleTimeString('es-VE')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Gestión Remota de Módulos + Tolerancia a Fallos por Proveedor */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          <div className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
            <Sliders className="h-5 w-5 text-amber-400" />
            <h2>Módulos Activos por Estación (Push WebSocket)</h2>
          </div>
          <div className="space-y-4">
            {stations.map((st) => (
              <div key={st.stationId} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="font-bold text-white">{st.name}</div>
                <div className="mb-3 text-xs text-slate-400">
                  {st.stationId} • RIF {st.rif} • {st.state}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['FUEL', 'SERVICES', 'ENTERTAINMENT', 'WALLET'] as KioskModuleKey[]).map(
                    (mod) => {
                      const active = st.enabledModules[mod];
                      return (
                        <button
                          key={mod}
                          type="button"
                          onClick={() => handleToggleModule(st.stationId, mod, active)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-black ${
                            active
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-400 line-through'
                          }`}
                        >
                          {mod}: {active ? 'ON' : 'OFF'}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          <div className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
            <ShieldAlert className="h-5 w-5 text-rose-400" />
            <h2>Circuit Breaker de Operadoras (Degradación Selectiva)</h2>
          </div>
          <p className="mb-4 text-xs text-slate-400">
            Al marcar una operadora como DOWN, solo ese botón se deshabilita automáticamente en todos los kioscos sin afectar el resto.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {(Object.keys(providerHealth) as ServiceProviderCode[]).map((code) => {
              const status = providerHealth[code];
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleToggleProviderHealth(code)}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-xs font-bold ${
                    status === 'DOWN'
                      ? 'border-red-500/60 bg-red-950/50 text-red-200'
                      : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                  }`}
                >
                  <span>{code}</span>
                  <span>{status}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Conciliación Financiera */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="mb-4 text-lg font-bold text-white">
          Conciliación Financiera (Tasa BCV Vigente: Bs. {bcvRate.toFixed(2)})
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-slate-950 p-4">
            <div className="text-xs uppercase text-slate-400">Transacciones Completadas</div>
            <div className="mt-1 text-3xl font-black text-white">
              {reconciliation?.totalTransactions ?? 0}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950 p-4">
            <div className="text-xs uppercase text-slate-400">Volumen Total USD</div>
            <div className="mt-1 text-3xl font-black text-emerald-400">
              ${(reconciliation?.totalUsd ?? 0).toFixed(2)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950 p-4">
            <div className="text-xs uppercase text-slate-400">Volumen Total VES</div>
            <div className="mt-1 text-3xl font-black text-amber-400">
              Bs. {(reconciliation?.totalVes ?? 0).toFixed(2)}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
