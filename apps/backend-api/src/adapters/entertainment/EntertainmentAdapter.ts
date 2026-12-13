import crypto from 'crypto';

export interface LotteryAnimalItem {
  code: string;
  name: string;
  emoji: string;
}

export interface EntertainmentGameItem {
  gameCode: string;
  title: string;
  subtitle: string;
  category: 'LOTERIA_ARREJUNTAO' | 'SORTEO_RAPIDO' | 'JUEGO_INSTANTANEO' | 'RECARGA_ENTRETENIMIENTO';
  priceUsd: number;
  minSelections?: number;
  maxSelections?: number;
  multiplierText?: string;
  drawSchedules: string[];
  badge: string;
  featured?: boolean;
}

export interface IssuedEntertainmentTicket {
  ticketCode: string;
  gameCode: string;
  gameTitle: string;
  modality: string;
  selections: string[];
  drawSchedule: string;
  multiplier: number;
  potentialPrizeUsd: number;
  transferQrPayload: string;
  transferredToApp: boolean;
  issuedAt: string;
}

export const ARREJUNTAO_ANIMALITOS: LotteryAnimalItem[] = [
  { code: '00', name: 'Ballena', emoji: '🐋' },
  { code: '0', name: 'Delfín', emoji: '🐬' },
  { code: '01', name: 'Carnero', emoji: '🐏' },
  { code: '02', name: 'Toro', emoji: '🐂' },
  { code: '03', name: 'Ciempiés', emoji: '🐛' },
  { code: '04', name: 'Alacrán', emoji: '🦂' },
  { code: '05', name: 'León', emoji: '🦁' },
  { code: '06', name: 'Rana', emoji: '🐸' },
  { code: '07', name: 'Perico', emoji: '🦜' },
  { code: '08', name: 'Ratón', emoji: '🐭' },
  { code: '09', name: 'Águila', emoji: '🦅' },
  { code: '10', name: 'Tigre', emoji: '🐯' },
  { code: '11', name: 'Gato', emoji: '🐱' },
  { code: '12', name: 'Caballo', emoji: '🐴' },
  { code: '13', name: 'Mono', emoji: '🐒' },
  { code: '14', name: 'Paloma', emoji: '🕊️' },
  { code: '15', name: 'Zorro', emoji: '🦊' },
  { code: '16', name: 'Oso', emoji: '🐻' },
  { code: '17', name: 'Pavo', emoji: '🦃' },
  { code: '18', name: 'Burro', emoji: '🫏' },
  { code: '19', name: 'Chivo', emoji: '🐐' },
  { code: '20', name: 'Cochino', emoji: '🐷' },
  { code: '21', name: 'Gallo', emoji: '🐓' },
  { code: '22', name: 'Camello', emoji: '🐪' },
  { code: '23', name: 'Cebra', emoji: '🦓' },
  { code: '24', name: 'Iguana', emoji: '🦎' },
  { code: '25', name: 'Gallina', emoji: '🐔' },
  { code: '26', name: 'Vaca', emoji: '🐄' },
  { code: '27', name: 'Perro', emoji: '🐕' },
  { code: '28', name: 'Zamuro', emoji: '🦅' },
  { code: '29', name: 'Elefante', emoji: '🐘' },
  { code: '30', name: 'Caimán', emoji: '🐊' },
  { code: '31', name: 'Lapa', emoji: '🦫' },
  { code: '32', name: 'Ardilla', emoji: '🐿️' },
  { code: '33', name: 'Pescado', emoji: '🐟' },
  { code: '34', name: 'Venado', emoji: '🦌' },
  { code: '35', name: 'Jirafa', emoji: '🦒' },
  { code: '36', name: 'Culebra', emoji: '🐍' },
];

const CATALOG: EntertainmentGameItem[] = [
  {
    gameCode: 'EL_ARREJUNTAO_ANIMALITOS',
    title: 'EL ARREJUNTAO — Animalitos',
    subtitle: 'Combina de 1 a 3 animalitos en un solo ticket • Multiplica hasta x450 tu apuesta',
    category: 'LOTERIA_ARREJUNTAO',
    priceUsd: 2,
    minSelections: 1,
    maxSelections: 3,
    multiplierText: '1 = x30 • 2 = x120 • 3 = x450',
    drawSchedules: ['10:00 AM', '12:00 PM', '01:00 PM', '04:00 PM', '06:00 PM', '07:00 PM'],
    badge: 'PRODUCTO ESTRELLA',
    featured: true,
  },
  {
    gameCode: 'EL_ARREJUNTAO_TRIPLE',
    title: 'EL ARREJUNTAO — Triple Zodiacal',
    subtitle: 'Arma tu triple (000–999) + Signo Zodiacal • Premio explosivo hasta x600',
    category: 'LOTERIA_ARREJUNTAO',
    priceUsd: 3,
    minSelections: 1,
    maxSelections: 2,
    multiplierText: 'Triple x500 • Triple + Signo x600',
    drawSchedules: ['01:00 PM', '04:30 PM', '07:30 PM'],
    badge: 'PREMIO x600',
    featured: true,
  },
  {
    gameCode: 'RASPA_COMBUSTIBLE',
    title: 'Raspa & Tanquea *7',
    subtitle: 'Juego instantáneo en pantalla con bonos directos de gasolina a tu billetera',
    category: 'JUEGO_INSTANTANEO',
    priceUsd: 1,
    multiplierText: 'Hasta $50 en Combustible',
    drawSchedules: ['Inmediato'],
    badge: 'EN PANTALLA',
  },
  {
    gameCode: 'RECARGA_GAMING_PASS',
    title: 'Saldo Streaming & Gaming',
    subtitle: 'Recarga inmediata de saldo para plataformas de entretenimiento digital',
    category: 'RECARGA_ENTRETENIMIENTO',
    priceUsd: 5,
    drawSchedules: ['Inmediato'],
    badge: 'INSTANTÁNEO',
  },
];

/**
 * Adaptador de Plataforma de Entretenimiento y Apuestas de Lotería (Producto EL ARREJUNTAO).
 */
export class EntertainmentAdapter {
  async getCatalog(): Promise<{ items: EntertainmentGameItem[]; animalitos: LotteryAnimalItem[] }> {
    return { items: CATALOG, animalitos: ARREJUNTAO_ANIMALITOS };
  }

  private computeMultiplier(gameCode: string, selectionCount: number): number {
    if (gameCode === 'EL_ARREJUNTAO_ANIMALITOS') {
      if (selectionCount >= 3) return 450;
      if (selectionCount === 2) return 120;
      return 30;
    }
    if (gameCode === 'EL_ARREJUNTAO_TRIPLE') {
      return selectionCount >= 2 ? 600 : 500;
    }
    return 10;
  }

  async issueTicket(params: {
    transactionId: string;
    gameCode: string;
    selections?: string[];
    drawSchedule?: string;
    amountUsd?: number;
    userId?: string;
  }): Promise<IssuedEntertainmentTicket> {
    const game = CATALOG.find((g) => g.gameCode === params.gameCode);
    if (!game) {
      throw new Error(`Producto de lotería/entretenimiento no encontrado: ${params.gameCode}`);
    }

    const ticketCode = `ARJ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const selections =
      params.selections && params.selections.length > 0
        ? params.selections
        : ['05 León', '10 Tigre'];

    const multiplier = this.computeMultiplier(game.gameCode, selections.length);
    const betUsd = params.amountUsd ?? game.priceUsd;
    const potentialPrizeUsd = Number((betUsd * multiplier).toFixed(2));
    const drawSchedule = params.drawSchedule || game.drawSchedules[0] || '01:00 PM';

    const modality =
      game.gameCode === 'EL_ARREJUNTAO_ANIMALITOS'
        ? selections.length === 3
          ? 'SÚPER ARREJUNTAO (3)'
          : selections.length === 2
            ? 'ARREJUNTAO DOBLE (2)'
            : 'DIRECTO (1)'
        : game.title;

    const transferQrPayload = JSON.stringify({
      type: 'ASTERISCOSIETE_EL_ARREJUNTAO_TICKET',
      ticketCode,
      gameCode: game.gameCode,
      modality,
      selections,
      drawSchedule,
      potentialPrizeUsd,
      txId: params.transactionId,
    });

    return {
      ticketCode,
      gameCode: game.gameCode,
      gameTitle: game.title,
      modality,
      selections,
      drawSchedule,
      multiplier,
      potentialPrizeUsd,
      transferQrPayload,
      transferredToApp: Boolean(params.userId),
      issuedAt: new Date().toISOString(),
    };
  }
}
