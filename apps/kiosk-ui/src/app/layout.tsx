import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AsteriscoSiete *7 | Kiosco Multiservicio',
  description: 'Terminal táctil de autoservicio para estaciones de servicio en Venezuela',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-kiosk-bg text-white antialiased">
        {/* Contenedor vertical optimizado para 1080x1920 px en modo Kiosco */}
        <div className="mx-auto flex min-h-screen w-full max-w-[1080px] flex-col border-x border-slate-800/80 bg-kiosk-bg shadow-2xl">
          {children}
        </div>
      </body>
    </html>
  );
}
