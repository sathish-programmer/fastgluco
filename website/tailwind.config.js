/** @type {import('tailwindcss').Config} */
export default {
  // The site has a single light theme. Without this, Tailwind's default `media` strategy applied the
  // few stray `dark:` classes for visitors whose OS is in dark mode (navy card with dark text).
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563EB', // Blue
          light: '#DBEAFE',
          dark: '#1D4ED8',
        },
        secondary: {
          DEFAULT: '#14B8A6', // Teal
          light: '#CCFBF1',
          dark: '#0F766E',
        },
        cardBg: '#F8FAFC',
        success: '#22C55E',
        warning: '#F97316',
        danger: '#EF4444',
      },
    },
  },
  plugins: [],
}
