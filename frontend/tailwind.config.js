/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        quant: {
          bg: '#070A11',
          panel: '#0D111D',
          card: '#131826',
          border: 'rgba(255, 255, 255, 0.08)',
          hover: '#1A2133',
          accent: '#06B6D4',
          emerald: '#10B981',
          crimson: '#F43F5E',
          amber: '#F59E0B',
          purple: '#8B5CF6'
        },
        corporate: {
          bg: '#F8FAFC',
          panel: '#FFFFFF',
          card: '#F1F5F9',
          border: '#E2E8F0',
          hover: '#E2E8F0',
          text: '#0F172A',
          subtext: '#64748B',
          accent: '#3B82F6',
          emerald: '#059669',
          crimson: '#E11D48',
          amber: '#D97706',
          purple: '#7C3AED'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace']
      },
      boxShadow: {
        'glow-emerald': '0 0 20px -5px rgba(16, 185, 129, 0.3)',
        'glow-crimson': '0 0 20px -5px rgba(244, 63, 94, 0.3)',
        'glow-cyan': '0 0 20px -5px rgba(6, 182, 212, 0.3)',
        'soft-luxury': '0 10px 30px -10px rgba(0, 0, 0, 0.05)'
      }
    },
  },
  plugins: [],
}
