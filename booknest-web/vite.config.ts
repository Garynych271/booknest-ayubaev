import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  if (command === 'serve' && !env.VITE_API_TARGET) throw new Error('Set VITE_API_TARGET in booknest-web/.env')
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
  server: { proxy: { '/api': { target: env.VITE_API_TARGET, changeOrigin: true } } },
  }
})
