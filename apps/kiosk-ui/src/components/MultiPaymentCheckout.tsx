'use client';

import React, { useState } from 'react';
import { CreditCard, Smartphone, Wallet, Coins, Loader2 } from 'lucide-react';
import { LinkedMobileUser, PaymentMethod } from '@asteriscosiete/shared-types';
import { useHardwareBridge } from '@/hooks/useHardwareBridge';

interface MultiPaymentCheckoutProps {
  amountUsd: number;
  bcvRate: number;
  linkedUser: LinkedMobileUser | null;
  onRequireQrLogin: () => void;
  onConfirmPayment: (
    method: PaymentMethod,
    paymentMetadata?: Record<string, unknown>
  ) => Promise<void>;
}

export function MultiPaymentCheckout({
  amountUsd,
  bcvRate,
  linkedUser,
  onRequireQrLogin,
  onConfirmPayment,
}: MultiPaymentCheckoutProps) {
  const { chargeOnPinPad } = useHardwareBridge();
  const [selected, setSelected] = useState<PaymentMethod | null>(null);
  const [processing, setProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Campos C2P rápidos
  const [c2pPhone, setC2pPhone] = useState('04125551234');
  const [c2pBank, setC2pBank] = useState('0102');
  const [c2pOtp, setC2pOtp] = useState('');

  const amountVes = Number((amountUsd * bcvRate).toFixed(2));

  const execute = async (method: PaymentMethod) => {
    setError(null);
    setProcessing(true);
    try {
      if (method === 'PINPAD_CARD') {
        setStatusMessage('Inserte o acerque su tarjeta (NFC) en el PIN Pad bancario...');
        const pinPadRes = await chargeOnPinPad({
          amountVes,
          transactionRef: `K-${Date.now()}`,
        });
        if (!pinPadRes.approved) {
          throw new Error('Transacción declinada en el PIN Pad.');
        }
        await onConfirmPayment('PINPAD_CARD', {
          pinPadApprovalCode: pinPadRes.approvalCode,
          cardLast4: pinPadRes.cardLast4,
          cardBrand: pinPadRes.cardBrand,
          terminalRef: pinPadRes.terminalRef,
        });
        return;
      }

      if (method === 'WALLET_BALANCE') {
        if (!linkedUser) {
          onRequireQrLogin();
          return;
        }
        setStatusMessage('Debitando saldo de tu Billetera AsteriscoSiete...');
        await onConfirmPayment('WALLET_BALANCE');
        return;
      }

      if (method === 'PAGO_MOVIL_C2P') {
        setStatusMessage(
          c2pOtp
            ? 'Validando clave dinámica C2P con el banco...'
            : 'Generando orden de Pago Móvil QR...'
        );
        await onConfirmPayment('PAGO_MOVIL_C2P', {
          customerPhone: c2pPhone,
          customerBank: c2pBank,
          c2pOtp: c2pOtp || undefined,
        });
        return;
      }

      if (method === 'CRYPTO_USDT') {
        setStatusMessage('Validando orden USDT...');
        await onConfirmPayment('CRYPTO_USDT', { usdtTxHash: `TRC20-${Date.now()}` });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error procesando el pago');
    } finally {
      setProcessing(false);
      setStatusMessage(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Resumen de monto en doble moneda */}
      <div className="flex items-center justify-between rounded-3xl border-2 border-kiosk-accent bg-amber-950/30 p-6">
        <div>
          <div className="text-sm font-bold uppercase tracking-wider text-amber-300">
            Total a Pagar (Ref. BCV)
          </div>
          <div className="text-5xl font-black text-white">${amountUsd.toFixed(2)} USD</div>
        </div>
        <div className="text-right">
          <div className="text-sm font-bold uppercase tracking-wider text-slate-300">
            Equivalente Bolívares
          </div>
          <div className="text-4xl font-black text-kiosk-accent">Bs. {amountVes.toFixed(2)}</div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border-2 border-red-500 bg-red-950/70 p-4 text-center text-lg font-bold text-red-200">
          {error}
        </div>
      )}

      {processing && (
        <div className="flex items-center justify-center gap-4 rounded-2xl border-2 border-kiosk-cyan bg-cyan-950/50 p-5 text-xl font-bold text-cyan-200">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span>{statusMessage || 'Procesando operación de forma segura...'}</span>
        </div>
      )}

      {/* Botones grandes de método de pago */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <button
          type="button"
          disabled={processing}
          onClick={() => execute('PINPAD_CARD')}
          className="kiosk-btn flex items-center gap-4 border-4 border-emerald-400 bg-emerald-950/40 p-6 text-left"
        >
          <CreditCard className="h-12 w-12 text-emerald-400" />
          <div>
            <div className="text-2xl font-black text-white">TARJETA / NFC</div>
            <div className="text-base font-semibold text-emerald-200">PIN Pad Bancario Físico</div>
          </div>
        </button>

        <button
          type="button"
          disabled={processing}
          onClick={() => setSelected('PAGO_MOVIL_C2P')}
          className={`kiosk-btn flex items-center gap-4 border-4 p-6 text-left ${
            selected === 'PAGO_MOVIL_C2P'
              ? 'border-kiosk-accent bg-amber-950/50'
              : 'border-cyan-400 bg-cyan-950/40'
          }`}
        >
          <Smartphone className="h-12 w-12 text-cyan-400" />
          <div>
            <div className="text-2xl font-black text-white">PAGO MÓVIL C2P</div>
            <div className="text-base font-semibold text-cyan-200">Validación Automática</div>
          </div>
        </button>

        <button
          type="button"
          disabled={processing}
          onClick={() => execute('WALLET_BALANCE')}
          className="kiosk-btn flex items-center gap-4 border-4 border-kiosk-accent bg-yellow-950/30 p-6 text-left"
        >
          <Wallet className="h-12 w-12 text-kiosk-accent" />
          <div>
            <div className="text-2xl font-black text-white">BILLETERA APP *7</div>
            <div className="text-base font-semibold text-yellow-200">
              {linkedUser
                ? `Saldo: $${linkedUser.walletBalanceUsd.toFixed(2)} USD`
                : 'Toca para vincular con QR'}
            </div>
          </div>
        </button>

        <button
          type="button"
          disabled={processing}
          onClick={() => execute('CRYPTO_USDT')}
          className="kiosk-btn flex items-center gap-4 border-4 border-fuchsia-400 bg-fuchsia-950/40 p-6 text-left"
        >
          <Coins className="h-12 w-12 text-fuchsia-400" />
          <div>
            <div className="text-2xl font-black text-white">USDT / ZELLE</div>
            <div className="text-base font-semibold text-fuchsia-200">Confirmación Digital</div>
          </div>
        </button>
      </div>

      {/* Subpanel rápido Pago Móvil C2P */}
      {selected === 'PAGO_MOVIL_C2P' && (
        <div className="rounded-3xl border-2 border-cyan-400 bg-kiosk-surfaceAlt p-6">
          <h4 className="text-xl font-black text-white">DATOS PAGO MÓVIL C2P</h4>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <input
              type="text"
              value={c2pBank}
              onChange={(e) => setC2pBank(e.target.value)}
              placeholder="Banco (ej. 0102)"
              className="rounded-2xl border-2 border-slate-600 bg-slate-900 px-4 py-4 text-xl font-bold text-white"
            />
            <input
              type="text"
              value={c2pPhone}
              onChange={(e) => setC2pPhone(e.target.value)}
              placeholder="Teléfono 0412..."
              className="rounded-2xl border-2 border-slate-600 bg-slate-900 px-4 py-4 text-xl font-bold text-white"
            />
            <input
              type="text"
              value={c2pOtp}
              onChange={(e) => setC2pOtp(e.target.value)}
              placeholder="Clave C2P (opcional)"
              className="rounded-2xl border-2 border-slate-600 bg-slate-900 px-4 py-4 text-xl font-bold text-white"
            />
          </div>
          <button
            type="button"
            disabled={processing}
            onClick={() => execute('PAGO_MOVIL_C2P')}
            className="kiosk-btn mt-4 w-full bg-kiosk-accent py-5 text-2xl text-slate-950"
          >
            {c2pOtp ? 'CONFIRMAR PAGO MÓVIL C2P' : 'GENERAR QR DE PAGO MÓVIL'}
          </button>
        </div>
      )}
    </div>
  );
}
