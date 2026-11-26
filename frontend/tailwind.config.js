/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#D92D20',
          50: '#FEF3F2',
        },
        text: {
          strong: '#101828',
          secondary: '#475467',
          muted: '#98A2B3',
        },
        border: {
          DEFAULT: '#EAECF0',
          strong: '#98A2B3',
        },
        surface: {
          soft: '#F9FAFB',
          bot: '#F2F4F7',
        },
        info: {
          DEFAULT: '#1570EF',
          bg: '#EFF8FF',
        },
        success: {
          DEFAULT: '#12B76A',
          bg: '#ECFDF3',
        },
        warning: {
          DEFAULT: '#B54708',
          bg: '#FFFAEB',
        },
      },
      borderRadius: {
        btn: '14px',
        card: '14px',
        bubble: '16px',
        chip: '20px',
        input: '22px',
        logo: '20px',
      },
      fontSize: {
        h1: ['28px', { lineHeight: '34px', fontWeight: '700' }],
        'screen-title': ['18px', { lineHeight: '22px', fontWeight: '700' }],
        body: ['16px', { lineHeight: '24px', fontWeight: '400' }],
        bubble: ['15px', { lineHeight: '21px', fontWeight: '400' }],
        'row-label': ['15px', { lineHeight: '18px', fontWeight: '600' }],
        support: ['13px', { lineHeight: '19px', fontWeight: '400' }],
        mini: ['12px', { lineHeight: '15px', fontWeight: '400' }],
        badge: ['11px', { lineHeight: '13px', fontWeight: '600' }],
      },
    },
  },
  plugins: [],
};
