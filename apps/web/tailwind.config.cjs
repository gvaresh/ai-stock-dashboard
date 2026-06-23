/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: {
          deep:    '#060C16',
          primary: '#0A1220',
          surface: '#0F1A2E',
          card:    '#111E33',
        },
        accent: { DEFAULT: '#00C4FF', dim: 'rgba(0,196,255,0.12)' },
        bull:   { DEFAULT: '#10D98C', dim: 'rgba(16,217,140,0.12)' },
        bear:   { DEFAULT: '#F7445A', dim: 'rgba(247,68,90,0.12)' },
        warn:   { DEFAULT: '#F5A623', dim: 'rgba(245,166,35,0.12)' },
        purple: { DEFAULT: '#9B7FFF', dim: 'rgba(155,127,255,0.12)' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      borderRadius: {
        sm: '4px', DEFAULT: '8px', lg: '12px', xl: '16px',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease both',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        shimmer: 'shimmer 2s infinite linear',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        pulseGlow: { '0%,100%': { boxShadow: '0 0 4px rgba(0,196,255,0.25)' }, '50%': { boxShadow: '0 0 16px rgba(0,196,255,0.4)' } },
        shimmer: { '0%': { backgroundPosition: '-1000px 0' }, '100%': { backgroundPosition: '1000px 0' } },
      },
    },
  },
  plugins: [],
};
