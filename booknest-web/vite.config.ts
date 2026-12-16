import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
  plugins: [
    react(),
    {
      name: 'booknest-react-devtools',
      transformIndexHtml(html) {
        return process.env.BOOKNEST_REACT_DEVTOOLS === '1'
          ? html.replace('<head>', '<head><script src="http://127.0.0.1:8097"></script>')
          : html;
      },
    },
  ],
  server: env.VITE_API_TARGET ? { proxy: { '/api': { target: env.VITE_API_TARGET, changeOrigin: true } } } : undefined,
  }
})
