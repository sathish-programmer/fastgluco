import colors from 'tailwindcss/colors';

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // One accent across the console: the user app's blue. Indigo classes resolve to the same blue
        // so older screens that used indigo for primary actions match the rest.
        indigo: colors.blue,
        primary: {
          DEFAULT: '#2563EB', // Blue (same as the user app)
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
      // Flatter, calmer surfaces: big "pill" radii collapse to the 12px card radius.
      borderRadius: {
        '2xl': '0.75rem',
        '3xl': '0.75rem',
      },
      // Heavy weights read as shouting at admin density; cap them.
      fontWeight: {
        extrabold: '600',
        black: '700',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
