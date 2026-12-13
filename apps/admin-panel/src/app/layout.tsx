import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AsteriscoSiete *7 | Backoffice Administrativo',
  description: 'Monitoreo en tiempo real, gestión remota de módulos y conciliación financiera',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
