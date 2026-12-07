/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        paper: 'var(--bg)',
        surface: 'var(--surface)',
        'surface-alt': 'var(--surface-alt)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        tea: 'var(--primary)',
        'tea-fg': 'var(--primary-fg)',
        turmeric: 'var(--accent)',
        terracotta: 'var(--alert)',
        hairline: 'var(--border)',
        'tenant-accent': 'var(--tenant-accent)',
      },
      fontFamily: {
        display: ['"Space Grotesk"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        control: '10px',
      },
      boxShadow: {
        paper: '0 1px 3px rgba(15, 23, 42, 0.04), 0 8px 24px -10px rgba(15, 23, 42, 0.07)',
        'paper-lg': '0 10px 30px -8px rgba(15, 23, 42, 0.10), 0 24px 48px -16px rgba(45, 79, 163, 0.14)',
      },
    },
  },
  plugins: [],
};
