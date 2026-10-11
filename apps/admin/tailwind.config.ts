import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#18364C',
          dark: '#102433',
          light: '#234a66',
        },
        paper: '#F6F7F8',
        white: '#FFFFFF',
        charcoal: '#26343D',
        muted: '#6E7B84',
        border: '#E4E8EA',
        status: {
          success: '#2E7D32',
          warning: '#ED6C02',
          danger: '#D32F2F',
        },
      },
      fontFamily: {
        sans: ['var(--font-be-vietnam-pro)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
