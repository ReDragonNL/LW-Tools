/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      animation: {
        'text-shadow-pulse': 'text-shadow-pulse 4s ease-in-out infinite',
        'icon-glow': 'icon-glow 4s ease-in-out infinite',
        'animated-bg': 'animated-bg 10s linear infinite',
        'slideInRight': 'slideInRight 0.5s ease-out forwards',
      },
      keyframes: {
        'text-shadow-pulse': {
          '0%, 100%': { 'text-shadow': '0 0 5px rgba(255, 255, 255, 0.2), 0 0 10px rgba(255, 100, 100, 0.2)' },
          '50%': { 'text-shadow': '0 0 10px rgba(255, 255, 255, 0.4), 0 0 20px rgba(255, 100, 100, 0.4)' },
        },
        'icon-glow': {
            '0%, 100%': { 'box-shadow': '0 0 5px rgba(239, 68, 68, 0.3), 0 0 10px rgba(239, 68, 68, 0.2), inset 0 0 4px rgba(239, 68, 68, 0.2)' },
            '50%': { 'box-shadow': '0 0 15px rgba(239, 68, 68, 0.6), 0 0 25px rgba(239, 68, 68, 0.4), inset 0 0 8px rgba(239, 68, 68, 0.4)' },
        },
        'animated-bg': {
            'from': { 'background-position': '0% 50%' },
            'to': { 'background-position': '200% 50%' },
        },
        slideInRight: {
          '0%': { transform: 'translateX(100%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        }
      }
    },
  },
  plugins: [],
}
