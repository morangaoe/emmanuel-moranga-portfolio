// "white" means ink and "black" means paper. Both flip with the theme, see src/index.css.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        white: token('ink'),
        black: token('paper'),
        neutral: Object.fromEntries([100, 200, 300, 400, 500, 600].map((n) => [n, token(`n${n}`)])),
      },
    },
  },
  plugins: [],
};
