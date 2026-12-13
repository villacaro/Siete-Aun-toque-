'use client';

import React, { useCallback, useState } from 'react';
import { Timer } from 'lucide-react';
import { KioskModuleKey } from '@asteriscosiete/shared-types';
import { useKioskSocket } from '@/hooks/useKioskSocket';
import { useInactivityReset } from '@/hooks/useInactivityReset';
import { TopStatusBar } from '@/components/TopStatusBar';
import { ServiceHub } from '@/components/ServiceHub';
import { QrSyncModal } from '@/components/QrSyncModal';
import { FuelModule } from '@/components/modules/FuelModule';
import { ServicesModule } from '@/components/modules/ServicesModule';
import { EntertainmentModule } from '@/components/modules/EntertainmentModule';
import { WalletModule } from '@/components/modules/WalletModule';

export default function KioskHomePage() {
  const {
    connected,
    config,
    qrSession,
    linkedUser,
    sessionJwt,
    requestDynamicQr,
    clearLinkedSession,
    applyAuthenticatedSession,
  } = useKioskSocket();

  const [activeModule, setActiveModule] = useState<KioskModuleKey | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const resetKioskToIdle = useCallback(() => {
    setActiveModule(null);
    setQrModalOpen(false);
    clearLinkedSession();
  }, [clearLinkedSession]);

  // Auto-reset por inactividad a los 15 segundos siempre que haya sesión o módulo abierto
  const isUserActive = activeModule !== null || qrModalOpen || linkedUser !== null;
  const { secondsLeft, showWarning } = useInactivityReset({
    enabled: isUserActive,
    timeoutSeconds: 15,
    onTimeout: resetKioskToIdle,
  });

  const handleOpenQrSync = () => {
    setQrModalOpen(true);
    requestDynamicQr();
  };

  return (
    <main className="relative flex min-h-screen flex-col bg-kiosk-bg">
      <TopStatusBar
        connected={connected}
        bcvRate={config.bcvRate}
        linkedUser={linkedUser}
        onOpenQrSync={handleOpenQrSync}
        onLogoutUser={resetKioskToIdle}
      />

      {/* Aviso visual de auto-reset a los 15 segundos por inactividad */}
      {showWarning && (
        <div className="flex items-center justify-center gap-3 bg-amber-500 px-6 py-3 text-xl font-black text-slate-950">
          <Timer className="h-7 w-7 animate-bounce" />
          <span>
            ¿Sigues ahí? Reiniciando pantalla por seguridad en {secondsLeft}s... (Toca para continuar)
          </span>
        </div>
      )}

      {/* Contenido modular */}
      {activeModule === null && (
        <ServiceHub
          enabledModules={config.enabledModules}
          onSelectModule={(mod) => setActiveModule(mod)}
        />
      )}

      {activeModule === 'FUEL' && (
        <FuelModule
          bcvRate={config.bcvRate}
          linkedUser={linkedUser}
          sessionJwt={sessionJwt}
          onRequireQrLogin={handleOpenQrSync}
          onBackHome={() => setActiveModule(null)}
        />
      )}

      {activeModule === 'SERVICES' && (
        <ServicesModule
          bcvRate={config.bcvRate}
          providerHealth={config.providerHealth}
          linkedUser={linkedUser}
          sessionJwt={sessionJwt}
          onRequireQrLogin={handleOpenQrSync}
          onBackHome={() => setActiveModule(null)}
        />
      )}

      {activeModule === 'ENTERTAINMENT' && (
        <EntertainmentModule
          bcvRate={config.bcvRate}
          linkedUser={linkedUser}
          sessionJwt={sessionJwt}
          onRequireQrLogin={handleOpenQrSync}
          onBackHome={() => setActiveModule(null)}
        />
      )}

      {activeModule === 'WALLET' && (
        <WalletModule
          linkedUser={linkedUser}
          onOpenQrSync={handleOpenQrSync}
          onNavigateModule={(mod) => setActiveModule(mod)}
          onBackHome={() => setActiveModule(null)}
        />
      )}

      <QrSyncModal
        open={qrModalOpen}
        qrSession={qrSession}
        onRequestQr={requestDynamicQr}
        onAuthenticated={applyAuthenticatedSession}
        onClose={() => setQrModalOpen(false)}
      />
    </main>
  );
}
