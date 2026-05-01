import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 狀態色 — 與 StateMap 共用
        status: {
          empty: '#1f2937',
          planned: '#3b82f6',
          in_progress: '#eab308',
          stable: '#22c55e',
          needs_attention: '#ef4444',
        },
      },
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'PingFang TC',
          'Microsoft JhengHei',
          'Noto Sans TC',
          'Roboto',
          'sans-serif',
        ],
        serif: [
          'PingFang TC',
          'Microsoft JhengHei',
          'Noto Serif TC',
          'Georgia',
          'serif',
        ],
      },
    },
  },
  plugins: [],
}

export default config
