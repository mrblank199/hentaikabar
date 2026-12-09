/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--hk-bg-rgb) / <alpha-value>)',
        card: 'rgb(var(--hk-card-rgb) / <alpha-value>)',
        pink: '#D938B8',
        gold: '#F59E0B',
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Myanmar', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
