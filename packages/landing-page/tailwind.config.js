/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#FF8200',      // Primary orange (matches mobile app)
        accent: '#164473',       // Accent blue (matches mobile app)
        background: '#FFFFFF',
        surface: '#F5F5F5',
        error: '#B00020',
        success: '#4CAF50',
        warning: '#FF9800',
        'text-primary': '#212121',
        'text-secondary': '#757575',
        'text-disabled': '#BDBDBD',
        border: '#E0E0E0',
      },
      fontFamily: {
        sans: ['Raleway', 'sans-serif'],
      },
      borderRadius: {
        'card': '12px',
        'button': '16px',
      },
    },
  },
  plugins: [],
}

