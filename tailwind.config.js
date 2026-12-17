/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Almarai', 'Inter', 'system-ui', 'sans-serif'] },
      colors: {
        bl: '#0A84FF', gr: '#30D158', or: '#FF9F0A', rd: '#FF453A',
        pu: '#BF5AF2', dp: '#5E5CE6', gold: '#E3C9A8',
      },
      borderRadius: { xl2: '22px' },
    },
  },
  plugins: [],
}
