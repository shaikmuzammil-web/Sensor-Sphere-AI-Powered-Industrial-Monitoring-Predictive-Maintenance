/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        industrial: {
          950: '#070a0f',
          900: '#0b0f17',
          850: '#111722',
          800: '#161f30',
          700: '#1e293b',
          600: '#334155',
          500: '#475569',
        },
        status: {
          normal: '#10b981', // Emerald 500
          warning: '#f59e0b', // Amber 500
          critical: '#ef4444', // Red 500
          fault: '#eab308', // Yellow 500
          offline: '#64748b', // Slate 500
          cyan: '#06b6d4',
          blue: '#3b82f6',
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
