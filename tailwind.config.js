/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        kiwi: {
          green: '#00FF66',
          dark: '#0A0D14',
        },
        outstation: {
          saffron: '#FF6B00',
          magenta: '#FF1E8E',
          cyan: '#00F0FF',
          gold: '#FFD700',
        },
      },
      fontFamily: {
        display: ['"Outfit"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
