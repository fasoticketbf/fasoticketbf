/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'festival': {
          'black': '#000000',
          'yellow': '#FFD700',
          'red': '#E63946',
          'dark': '#1A1A1A',
          'gray': '#2D2D2D',
        }
      },
      fontFamily: {
        'sans': ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}