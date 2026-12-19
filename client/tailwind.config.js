/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
        mono: ['"Manrope"', 'sans-serif'],
      },
      colors: {
        primary: '#1E3A8A',
        'primary-dark': '#17408B',
        accent: '#3B82F6',
        support: '#7C3AED',
        surface: '#FFFFFF',
        'surface-soft': '#F8FAFC',
        text: '#0F172A',
        'text-secondary': '#64748B',
        success: '#15803D',
        warning: '#B45309',
        error: '#DC2626',
      },
      spacing: {
        0.5: '2px',
        1: '4px',
        1.5: '6px',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out forwards',
        'slide-up': 'slideUp 0.3s ease-out forwards',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}