import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5f7fb',
          100: '#e6ecf5',
          500: '#3650c2',
          600: '#2a3f9c',
          700: '#1f2f75',
        },
      },
      fontFamily: {
        sans: ['system-ui', 'Segoe UI', 'Noto Sans Arabic', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [
    // Logical-property utilities so code stays direction-neutral.
    plugin(({ addUtilities }) => {
      addUtilities({
        '.ms-1': { marginInlineStart: '0.25rem' },
        '.ms-2': { marginInlineStart: '0.5rem' },
        '.ms-3': { marginInlineStart: '0.75rem' },
        '.ms-4': { marginInlineStart: '1rem' },
        '.ms-auto': { marginInlineStart: 'auto' },
        '.me-1': { marginInlineEnd: '0.25rem' },
        '.me-2': { marginInlineEnd: '0.5rem' },
        '.me-3': { marginInlineEnd: '0.75rem' },
        '.me-4': { marginInlineEnd: '1rem' },
        '.me-auto': { marginInlineEnd: 'auto' },
        '.ps-1': { paddingInlineStart: '0.25rem' },
        '.ps-2': { paddingInlineStart: '0.5rem' },
        '.ps-3': { paddingInlineStart: '0.75rem' },
        '.ps-4': { paddingInlineStart: '1rem' },
        '.pe-1': { paddingInlineEnd: '0.25rem' },
        '.pe-2': { paddingInlineEnd: '0.5rem' },
        '.pe-3': { paddingInlineEnd: '0.75rem' },
        '.pe-4': { paddingInlineEnd: '1rem' },
        '.text-start': { textAlign: 'start' },
        '.text-end': { textAlign: 'end' },
      });
    }),
  ],
};
export default config;
