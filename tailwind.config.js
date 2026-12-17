/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        'mono-crt': ['"VT323"', 'monospace'],
      },
    },
  },
  plugins: [],
}
