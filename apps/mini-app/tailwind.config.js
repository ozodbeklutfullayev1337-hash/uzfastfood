/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FAF5EE',
        alabaster: '#F8F2EA',
        surface: '#FFFFFF',
        'surface-soft': '#FFFDF9',
        brand: {
          DEFAULT: '#F26522',
          light: '#FF7A33',
          dark: '#D94E0F',
          tint: '#FFF5EF',
        },
        peach: {
          DEFAULT: '#F3E8DC',
          border: '#EFE3D5',
          text: '#8C4A27',
        },
        espresso: '#1E1916',
        'warm-gray': '#7A6F67',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        warm: '0 8px 24px rgba(139, 69, 19, 0.06)',
        'warm-lg': '0 14px 36px rgba(139, 69, 19, 0.10)',
        orange: '0 10px 24px -4px rgba(242, 101, 34, 0.35)',
        dock: '0 -4px 20px rgba(0, 0, 0, 0.05)',
      },
    },
  },
  plugins: [],
};
