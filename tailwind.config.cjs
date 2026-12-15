/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#3730a3',
        cream: '#f2f4f8',
        gold: '#4f46e5',
        ink: '#18181b',
        mist: '#e9edf4',
        cobalt: '#4f46e5',
        coral: '#dc5f5f',
        lavender: '#e9edff',
        mint: '#e7f7f0',
        peach: '#fff7ed',
        sky: '#f0f7ff',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 16px 40px rgba(24, 24, 27, 0.09)',
        soft: '0 1px 2px rgba(24, 24, 27, 0.04), 0 8px 24px rgba(24, 24, 27, 0.035)',
      },
    },
  },
  plugins: [],
}
