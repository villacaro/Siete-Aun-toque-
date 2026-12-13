import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        kiosk: {
          bg: '#070B14',
          surface: '#111827',
          surfaceAlt: '#1B253B',
          accent: '#FACC15', // Amarillo alto contraste solar
          emerald: '#10B981',
          cyan: '#06B6D4',
          danger: '#EF4444',
        },
      },
    },
  },
  plugins: [],
};

export default config;
