/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      fontFamily: {
        sans: ['"Noto Sans SC"', 'system-ui', 'sans-serif'],
        display: ['"DM Sans"', '"Noto Sans SC"', 'sans-serif'],
      },
      colors: {
        stone: {
          50: '#F8F7F4',
        },
        teal: {
          600: '#0D9488',
          700: '#0F766E',
        }
      }
    },
  },
  plugins: [],
};
