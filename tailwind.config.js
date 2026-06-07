/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        primary: '#6C63FF',
        'primary-dark': '#5A52E0',
        'primary-light': '#8B84FF',
        success: '#22C55E',
        warning: '#F59E0B',
        danger: '#EF4444',
        info: '#3B82F6',
        'bg-light': '#F8F8FF',
        'bg-dark': '#0F0F14',
        surface: '#1A1A2E',
      },
      borderRadius: {
        '2xl': '16px',
      },
      fontSize: {
        hero: '28px',
        title: '20px',
        body: '16px',
        label: '14px',
        caption: '12px',
      },
    },
  },
  plugins: [],
};
