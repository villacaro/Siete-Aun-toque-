import { EventEmitter } from 'events';
import { PeripheralStatus } from '@asteriscosiete/shared-types';

/**
 * Driver de Lector Escáner QR 2D Omnidireccional (USB HID / Puerto Serial COM).
 * Emite eventos 'scan' cada vez que el usuario acerca el QR de su billetera móvil.
 */
export class QrScanner2DDriver extends EventEmitter {
  private status: PeripheralStatus = 'ONLINE';

  getStatus(): PeripheralStatus {
    return this.status;
  }

  emitSimulatedScan(rawQrContent: string): void {
    this.emit('scan', {
      rawQrContent,
      scannedAt: new Date().toISOString(),
    });
  }
}
