/** @type {import('tailwindcss').Config} */

// Cores sempre resolvidas pelos tokens de index.css (temas claro/escuro).
const token = (name) => `rgb(var(--${name}-rgb) / <alpha-value>)`;

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        app: {
          bg: token('bg-primary'),
          panel: token('bg-secondary'),
          card: token('bg-elevated'),
          tertiary: token('bg-tertiary'),
          hover: token('bg-hover'),
          line: token('border-primary'),
          ink: {
            50: token('text-primary'),
            300: token('text-secondary'),
            400: token('text-secondary'),
            500: token('text-tertiary'),
            text: token('text-primary'),
            primary: token('text-primary'),
          },
          accent: token('accent-blue'),
          coral: token('accent-rose'),
          emerald: token('accent-emerald'),
          amber: token('accent-amber'),
          blue: token('accent-blue'),
        }
      },
      borderRadius: {
        none: '0',
        sm: '2px',
        DEFAULT: '2px',
        md: '3px',
        lg: '3px',
        xl: '4px',
        '2xl': '5px',
        '3xl': '6px',
        full: '9999px',
      },
      boxShadow: {
        glow: 'none',
        card: 'var(--shadow-card)',
        '2xl': 'var(--shadow-lg)',
      }
    },
  },
  plugins: [],
}
