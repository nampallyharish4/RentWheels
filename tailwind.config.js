/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fff3ef',
          100: '#ffe4db',
          200: '#ffc4b0',
          300: '#ff9b7b',
          400: '#ff6d42',
          500: '#ff4d1c',
          600: '#ea4312',
          700: '#c8350b',
          800: '#a32b0d',
          900: '#842610',
          950: '#481005',
        },
        secondary: {
          50: '#f7f7f8',
          100: '#efeff1',
          200: '#e2e3e6',
          300: '#c9ccd1',
          400: '#9498a1',
          500: '#646973',
          600: '#464a52',
          700: '#2e3137',
          800: '#1b1d21',
          900: '#111315',
          950: '#090a0c',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        display: ['"Barlow Condensed"', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(17, 19, 21, 0.06), 0 1px 2px rgba(17, 19, 21, 0.04)',
        'card-hover': '0 12px 24px -8px rgba(17, 19, 21, 0.14)',
      },
      animation: {
        'fade-in': 'fadeIn 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-up': 'slideUp 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-right': 'slideRight 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(16px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideRight: {
          '0%': { transform: 'translateX(-16px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};