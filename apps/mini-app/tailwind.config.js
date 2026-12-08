/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        alabaster: '#F7F3EE',
        sand: '#EFE9E1',
        'sand-border': '#EAE2D8',
        surface: '#FFFFFF',
        crimson: {
          DEFAULT: '#C8102E',
          hover: '#A50D26',
          tint: '#FDF2F4',
        },
        amber: {
          gold: '#E59A24',
        },
        charcoal: '#1A1614',
        espresso: '#6E655F',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 6px 20px rgba(28, 22, 18, 0.05)',
        'soft-lg': '0 14px 34px rgba(28, 22, 18, 0.10)',
        crimson: '0 8px 18px rgba(200, 16, 46, 0.35)',
        nav: '0 -4px 20px rgba(0, 0, 0, 0.04)',
      },
    },
  },
  plugins: [],
};
