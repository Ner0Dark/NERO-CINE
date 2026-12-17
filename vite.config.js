import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Transpila recursos modernos para WebViews de Smart TVs mais antigas.
  build: { target: 'es2017' },
  server: { port: 5200, open: true }
});
