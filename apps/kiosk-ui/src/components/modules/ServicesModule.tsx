'use client';

import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Smartphone, AlertOctagon } from 'lucide-react';
import {
  LinkedMobileUser,
  PaymentMethod,
  ProviderHealthStatus,
  ServiceProviderCode,
  ServiceQuoteResponse,
  ThermalReceiptPayload,
} from '@asteriscosiete/shared-types';
import { createIdempotencyKey, kioskApiFetch, KIOSK_IDENTITY } from '@/lib/apiClient';
import { useHardwareBridge } from '@/hooks/useHardwareBridge';
import { NumericKeypad } from '@/components/NumericKeypad';
import { MultiPaymentCheckout } from '@/components/MultiPaymentCheckout';

interface ServicesModuleProps {
  bcvRate: number;
  providerHealth: Record<ServiceProviderCode, ProviderHealthStatus>;
  linkedUser: LinkedMobileUser | null;
  sessionJwt: string | null;
  onRequireQrLogin: () => void;
  onBackHome: () => void;
}

const PROVIDERS: Array<{ code: ServiceProviderCode; label: string; group: string; accent: string }> = [
  { code: 'MOVISTAR', label: 'MOVISTAR', group: 'Telefonía', accent: 'border-sky-400' },
  { code: 'DIGITEL', label: 'DIGITEL', group: 'Telefonía', accent: 'border-rose-400' },
  { code: 'MOVILNET', label: 'MOVILNET', group: 'Telefonía', accent: 'border-orange-400' },
  { code: 'SIMPLETV', label: 'SIMPLETV', group: 'TV Satelital', accent: 'border-cyan-400' },
  { code: 'INTER', label: 'INTER', group: 'TV / Internet', accent: 'border-blue-400' },
  { code: 'FIBRA_OPTICA', label: 'FIBRA ÓPTICA', group: 'Internet', accent: 'border-violet-400' },
  { code: 'CORPOELEC', label: 'CORPOELEC', group: 'Servicio Público', accent: 'border-amber-400' },
  { code: 'HIDROCAPITAL', label: 'HIDROCAPITAL', group: 'Servicio Público', accent: 'border-teal-400' },
];

export function ServicesModule({
  bcvRate,
  providerHealth,
  linkedUser,
  sessionJwt,
  onRequireQrLogin,
  onBackHome,
}: ServicesModuleProps) {
  const { printThermalReceipt } = useHardwareBridge();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [provider, setProvider] = useState<ServiceProviderCode>('MOVISTAR');
  const [accountOrPhone, setAccountOrPhone] = useState('');
  const [quote, setQuote] = useState<ServiceQuoteResponse | null>(null);
  const [amountUsd, setAmountUsd] = useState<number>(5);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => createIdempotencyKey());
  const [receipt, setReceipt] = useState<ThermalReceiptPayload | null>(null);

  const handleValidateAccount = async () => {
    setError(null);
    setLoadingQuote(true);
    try {
      const q = await kioskApiFetch<ServiceQuoteResponse>('/services/quote', {
        method: 'POST',
        body: { providerCode: provider, accountOrPhone },
      });
      setQuote(q);
      setAmountUsd(q.debtAmountUsd || q.suggestedAmountsUsd[0] || 5);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo validar el número/contrato');
    } finally {
      setLoadingQuote(false);
    }
  };

  const handleExecutePayment = async (
    paymentMethod: PaymentMethod,
    paymentMetadata?: Record<string, unknown>
  ) => {
    const res = await kioskApiFetch<{ receipt?: ThermalReceiptPayload }>('/services/execute', {
      method: 'POST',
      idempotencyKey,
      sessionJwt,
      body: {
        stationId: KIOSK_IDENTITY.stationId,
        kioskId: KIOSK_IDENTITY.kioskId,
        providerCode: provider,
        accountOrPhone,
        amountUsd,
        paymentMethod,
        quoteId: quote?.quoteId,
        userId: linkedUser?.userId,
        paymentMetadata,
      },
    });
    if (res.receipt) {
      setReceipt(res.receipt);
      await printThermalReceipt(res.receipt);
    }
    setStep(4);
  };

  return (
    <div className="flex flex-1 flex-col px-6 py-6">
      <div className="mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={step === 1 || step === 4 ? onBackHome : () => setStep((s) => (s - 1) as 1 | 2)}
          className="kiosk-btn flex items-center gap-2 border-2 border-slate-700 bg-kiosk-surface px-5 py-3 text-lg text-white"
        >
          <ArrowLeft className="h-6 w-6" />
          {step === 1 || step === 4 ? 'Inicio' : 'Atrás'}
        </button>
        <div className="flex items-center gap-3 text-2xl font-black text-cyan-400">
          <Smartphone className="h-8 w-8" />
          <span>SERVICIOS Y RECARGAS • PASO {Math.min(step, 3)} DE 3</span>
        </div>
      </div>

      {/* PASO 1: Selección de Operadora con Degradación Selectiva Automática */}
      {step === 1 && (
        <div className="grid grid-cols-2 gap-4">
          {PROVIDERS.map((p) => {
            const health = providerHealth[p.code] || 'HEALTHY';
            const isDown = health === 'DOWN';

            return (
              <button
                key={p.code}
                type="button"
                disabled={isDown}
                onClick={() => {
                  setProvider(p.code);
                  setAccountOrPhone('');
                  setError(null);
                  setStep(2);
                }}
                className={`kiosk-btn flex min-h-[145px] flex-col justify-between border-4 p-6 text-left ${
                  isDown
                    ? 'border-red-900 bg-slate-900/60 opacity-45'
                    : `${p.accent} bg-kiosk-surface`
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold uppercase text-slate-300">{p.group}</span>
                  {isDown && (
                    <span className="flex items-center gap-1 rounded-full bg-red-600 px-3 py-1 text-xs font-black text-white">
                      <AlertOctagon className="h-4 w-4" />
                      SIN CONEXIÓN
                    </span>
                  )}
                </div>
                <div className="text-3xl font-black text-white">{p.label}</div>
              </button>
            );
          })}
        </div>
      )}

      {/* PASO 2: Teclado Numérico Gigante + Validación Previa */}
      {step === 2 && (
        <div className="flex flex-1 flex-col justify-between gap-5">
          <div>
            <h3 className="text-2xl font-black text-white">
              INGRESA EL NÚMERO O CONTRATO ({provider})
            </h3>
            <div className="mt-4 rounded-3xl border-4 border-cyan-400 bg-slate-950 px-6 py-5 text-center font-mono text-5xl font-black tracking-widest text-kiosk-accent">
              {accountOrPhone || '0414...'}
            </div>
            {error && (
              <div className="mt-3 rounded-2xl border-2 border-red-500 bg-red-950/60 p-3 text-center text-lg font-bold text-red-200">
                {error}
              </div>
            )}
          </div>

          <NumericKeypad value={accountOrPhone} maxLength={16} onChange={setAccountOrPhone} />

          <button
            type="button"
            disabled={accountOrPhone.length < 6 || loadingQuote}
            onClick={handleValidateAccount}
            className="kiosk-btn w-full bg-kiosk-accent py-6 text-2xl text-slate-950"
          >
            {loadingQuote ? 'VALIDANDO CON OPERADORA...' : 'VALIDAR NÚMERO Y CONTINUAR'}
          </button>
        </div>
      )}

      {/* PASO 3: Monto sugerido + Checkout Multipago */}
      {step === 3 && quote && (
        <div className="space-y-6">
          <div className="rounded-3xl border-2 border-cyan-500/60 bg-kiosk-surface p-5">
            <div className="text-sm font-bold uppercase text-cyan-300">Validación Confirmada</div>
            <div className="mt-1 text-2xl font-black text-white">
              {quote.providerCode} • {quote.accountOrPhone}
            </div>
            {quote.customerName && (
              <div className="text-lg font-semibold text-slate-300">{quote.customerName}</div>
            )}
            <div className="mt-4 space-y-3">
              <div className="relative flex items-center">
                <span className="absolute left-4 text-xl font-black text-kiosk-accent">Bs.</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step={10}
                  value={Number((amountUsd * bcvRate).toFixed(2))}
                  onChange={(e) => {
                    const bs = parseFloat(e.target.value);
                    if (!Number.isNaN(bs) && bs > 0) {
                      setAmountUsd(Number((bs / bcvRate).toFixed(2)));
                    }
                  }}
                  placeholder="Colocar monto en Bs."
                  className="w-full rounded-2xl border-2 border-slate-600 bg-slate-950 py-3.5 pl-14 pr-4 font-mono text-2xl font-black text-white focus:border-kiosk-accent focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-4 gap-3">
                {quote.suggestedAmountsUsd.map((usd) => (
                  <button
                    key={usd}
                    type="button"
                    onClick={() => setAmountUsd(usd)}
                    className={`kiosk-btn border-2 py-3 text-lg ${
                      Math.abs(amountUsd - usd) < 0.05
                        ? 'border-kiosk-accent bg-kiosk-accent text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-white'
                    }`}
                  >
                    Bs. {(usd * bcvRate).toFixed(0)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <MultiPaymentCheckout
            amountUsd={amountUsd}
            bcvRate={bcvRate}
            linkedUser={linkedUser}
            onRequireQrLogin={onRequireQrLogin}
            onConfirmPayment={handleExecutePayment}
          />
        </div>
      )}

      {/* RECIBO EXITOSO */}
      {step === 4 && (
        <div className="flex flex-1 flex-col items-center justify-center rounded-[2rem] border-4 border-emerald-400 bg-kiosk-surface p-8 text-center">
          <CheckCircle2 className="h-20 w-20 text-emerald-400" />
          <h3 className="mt-4 text-4xl font-black text-white">¡RECARGA / PAGO EXITOSO!</h3>
          <p className="mt-2 text-xl text-emerald-200">
            {provider} • {accountOrPhone} • ${amountUsd.toFixed(2)} USD
          </p>
          {receipt && (
            <div className="mt-6 w-full max-w-md space-y-2 rounded-2xl bg-slate-900 p-5 text-left text-lg">
              {receipt.lines.map((line) => (
                <div key={line.label} className="flex justify-between">
                  <span className="text-slate-400">{line.label}:</span>
                  <span className="font-bold text-white">{line.value}</span>
                </div>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={onBackHome}
            className="kiosk-btn mt-8 w-full max-w-md bg-kiosk-accent py-5 text-2xl text-slate-950"
          >
            VOLVER AL INICIO
          </button>
        </div>
      )}
    </div>
  );
}
