import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/* base './' = Electron file:// 都載到 assets;
   GitHub Pages 部署用 CI 傳入嘅 --base=/{repo}/ 覆蓋,互唔影響 */
export default defineConfig({
  base: './',
  plugins: [react()],
})
