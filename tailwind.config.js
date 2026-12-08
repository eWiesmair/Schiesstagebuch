/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/index.html', './src/views/**/*.html', './src/js/**/*.js'],
  darkMode: 'class',
  // hover:-Stile nur auf Geräten mit Maus: auf dem Handy bleibt sonst nach dem Antippen
  // ein goldener Rahmen an einer einzelnen Karte hängen
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        condensed: ['"Barlow Condensed"', 'Oswald', '"Arial Narrow"', 'sans-serif'],
      },
      colors: {
        tactical: {
          950: '#0D0F13',
          900: '#13171D',
          850: '#191E26',
          800: '#212731',
          700: '#2D3542',
        },
        gold: {
          300: '#F0CA7A',
          400: '#E2B862',
          500: '#D8B46E',
          600: '#B5893C',
        }
      }
    }
  }
};
